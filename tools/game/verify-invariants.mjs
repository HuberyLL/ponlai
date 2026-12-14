// Checks what holds at every tick of any game of the islanders, over many random games.
//
// The stories (tools/game/play-game.mjs) show what happens to someone set up one way; this tries
// the ways no one set up. It starts games from a seed with random islanders (sex, age, attributes,
// needs, body temperature, health and lifespan drawn from the whole of their ranges), some in a
// fixed air from far below to far above what a body bears, lets the stand-in agent play them, and
// after every tick checks the rules that hold whatever happens. Run it after a change to the
// islanders' rules (packages/game/sim); it is part of `npm run check` at its default size.
//
// Usage:
//   node tools/game/verify-invariants.mjs [--games 4] [--days 1] [--seed 1]
//
// Options:
//   --games N   random games to play (default 4)
//   --days D    game days each plays (default 1)
//   --seed S    the seed the games are drawn from (default 1); a failure names the game's own seed
//
// What it checks, after every tick, for every islander alive (the names are the failure's):
// - range: each need within 0..NEED_MAX, health within 0..HEALTH_MAX, the body temperature within
//   BODY_LIMITS, each attribute whole within 0..ATTRIBUTE_MAX, each ability finite and at least
//   ABILITY_MIN.
// - states: the states the simulation holds are those the body is in, found afresh (states.ts).
// - abilities: the abilities the simulation holds are those worked out afresh from the body, its
//   age and its states (abilities.ts).
// - alive: no one alive has health 0 or has reached their lifespan.
// - dead: everyone who died this tick has a cause: old age at their lifespan, else health 0 and
//   the cause of a harm a registered state declares.
// - harm: health fell only if some state's harm held for the body as the tick harmed it (its needs
//   fallen and its temperature moved in the air: needs.ts, warmth.ts), and rose only if none held.
// And every ROUND_TRIP and at the end, round trip: the game saved, loaded and saved again is the
// same bytes. At
// each game's end, same seed: the game played again from its seed ends in the same save, with the
// same events.
//
// Planted faults: before the games, each check is shown to fail. A short game is played and, after
// a tick, one fault is made by hand (a need above its top, a body changed with its states left as
// they were, an attribute changed with its abilities left, health 0 left alive, a death without a
// cause, health lost with nothing harming, a value a load replaces, a replay that drifts); each
// must be reported by its own check, or the tool fails.
//
// Output: on stdout a line for the planted faults, a line per game (its seed, islanders, deaths by
// cause, ticks checked), then `verify-invariants: all checks passed` with the count of assertions.
// A broken rule prints the check's name, the game's seed, the tick and the islander on stderr.
//
// GPU lock and browser: neither. Cost: a few seconds at the default size, CPU only (Node 22.18+
// strips the imported TypeScript); longer runs (--games 50 --days 6) take minutes.
//
// Exit codes: 0 every check holds; 1 a check failed or an error; 2 a bad option.
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { newGame, loadGame } from '../../packages/game/sim/Sim.ts';
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { ATTRIBUTES, ATTRIBUTE_MAX } from '../../packages/game/sim/attributes.ts';
import { ABILITIES, ABILITY_MIN, abilitiesOf } from '../../packages/game/sim/abilities.ts';
import { statesOf, sameStates } from '../../packages/game/sim/states.ts';
import { HEALTH_MAX, OLD_AGE } from '../../packages/game/sim/health.ts';
import { NEED_MAX, fallNeeds } from '../../packages/game/sim/needs.ts';
import { BODY_LIMITS, airAt, bearableRange, stepTemperature } from '../../packages/game/sim/warmth.ts';
import { states } from '../../packages/game/sim/registry.ts';
import { ageOf } from '../../packages/game/sim/life.ts';
import { SECONDS_PER_GAME_DAY } from '../../packages/game/sim/types.ts';
import { HOUR, input } from './game-fixture.mjs';

// how often a game is saved, loaded and saved again (game seconds): a load builds the island's grid,
// which is most of the tool's time
const ROUND_TRIP = 8 * HOUR;
const USAGE = 'usage: node tools/game/verify-invariants.mjs [--games 4] [--days 1] [--seed 1] (see the header)';

const options = { games: 4, days: 1, seed: 1 };
for ( let i = 2; i < process.argv.length; i ++ ) {

	const arg = process.argv[ i ], key = arg.replace( /^--/, '' ), x = Number( process.argv[ ++ i ] );
	if ( ! ( key in options ) || ! ( x > 0 ) || ( key !== 'days' && ! Number.isInteger( x ) ) ) {

		console.error( `verify-invariants: bad option ${ arg } ${ process.argv[ i ] ?? '' }\n${ USAGE }` );
		process.exit( 2 );

	}
	options[ key ] = x;

}

// ------------------------------------------------------------------ random games

/** A seeded stream of numbers in [0, 1) (mulberry32): the games are the same on every run. */
function stream( seed ) {

	let a = seed >>> 0;
	return () => {

		a = ( a + 0x6D2B79F5 ) >>> 0;
		let t = Math.imul( a ^ ( a >>> 15 ), 1 | a );
		t = ( t + Math.imul( t ^ ( t >>> 7 ), 61 | t ) ) ^ t;
		return ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296;

	};

}

/** A game's set-up from its seed: one to four islanders with every number of their bodies drawn
 * from its whole range, and an air fixed far from the bearable one in half the games. */
function setupOf( seed ) {

	const r = stream( seed ), between = ( a, b ) => a + ( b - a ) * r();
	const bodies = Array.from( { length: 1 + Math.floor( r() * 4 ) }, () => {

		const age = between( 16, 85 );
		return {
			sex: r() < 0.5 ? 'male' : 'female', age,
			attributes: Object.fromEntries( ATTRIBUTES.map( ( a ) => [ a, Math.floor( r() * ( ATTRIBUTE_MAX + 1 ) ) ] ) ),
			needs: r(), temperature: between( BODY_LIMITS.low + 4, BODY_LIMITS.high - 2 ), health: between( 5, HEALTH_MAX ),
			// some reach their lifespan within the game
			lifespan: r() < 0.3 ? age + between( 0.2, 3 ) : null,
		};

	} );
	return { seed, bodies, air: r() < 0.5 ? null : between( - 10, 50 ), startHour: Math.floor( r() * 24 ) };

}

/** A new game of a set-up, its bodies as drawn (each need a share of its top), the stand-in playing. */
function start( setup ) {

	const sim = newGame( input, { seed: setup.seed, startHour: setup.startHour, bodies: setup.bodies.map( ( b ) => ( { sex: b.sex, age: b.age } ) ) } );
	sim.state.villagers.forEach( ( v, i ) => {

		const b = setup.bodies[ i ];
		Object.assign( v.attributes, b.attributes );
		for ( const need of Object.keys( v.needs ) ) v.needs[ need ] = NEED_MAX * ( ( b.needs * ( need.length + 7 ) ) % 1 );
		v.temperature = b.temperature;
		v.health = b.health;
		if ( b.lifespan !== null ) v.lifespan = b.lifespan;

	} );
	sim.airOverride = setup.air;
	sim.knowStates();
	sim.agent = new StandInAgent();
	return sim;

}

// ------------------------------------------------------------------ the checks

const harmHeld = ( v ) => states().some( ( s ) => s.harm && s.holds( v ) && s.harm.while( v ) );
const HARM_CAUSES = new Set( states().filter( ( s ) => s.harm ).map( ( s ) => s.harm.cause ) );

/** What each islander is before a tick: its health, a copy of its body, and whether a harm holds for
 * the body as the tick will harm it (its needs fallen and its temperature moved, on a copy). */
function before( sim ) {

	return new Map( sim.state.villagers.map( ( v ) => {

		// what the tick's first steps change, copied
		const copy = { ...v, needs: { ...v.needs } }, air = airAt( sim, v.pos );
		fallNeeds( copy.needs, air );
		stepTemperature( copy, air, bearableRange( sim, copy ) );
		return [ v.id, { health: v.health, body: v, harmed: harmHeld( copy ), age: null } ];

	} ) );

}

/** The broken rules after a tick, by check: [ { check, who, text } ]. */
function inspect( sim, was, deadBefore ) {

	const found = [], tick = sim.state.systems.clock.tick;
	const broken = ( check, who, text ) => found.push( { check, who, text } );
	for ( const v of sim.state.villagers ) {

		for ( const [ need, x ] of Object.entries( v.needs ) ) if ( ! ( x >= 0 && x <= NEED_MAX ) ) broken( 'range', v.id, `${ need } ${ x }` );
		if ( ! ( v.health >= 0 && v.health <= HEALTH_MAX ) ) broken( 'range', v.id, `health ${ v.health }` );
		if ( ! ( v.temperature >= BODY_LIMITS.low && v.temperature <= BODY_LIMITS.high ) ) broken( 'range', v.id, `temperature ${ v.temperature }` );
		for ( const a of ATTRIBUTES ) if ( ! ( Number.isInteger( v.attributes[ a ] ) && v.attributes[ a ] >= 0 && v.attributes[ a ] <= ATTRIBUTE_MAX ) ) broken( 'range', v.id, `${ a } ${ v.attributes[ a ] }` );
		const fresh = statesOf( v );
		if ( ! sameStates( sim.statesOf( v ), fresh ) ) broken( 'states', v.id, `held [${ sim.statesOf( v ).map( ( s ) => s.id ) }], the body's [${ fresh.map( ( s ) => s.id ) }]` );
		const abilities = abilitiesOf( v, tick, fresh.map( ( s ) => s.effects ?? {} ) );
		for ( const a of ABILITIES ) {

			const held = sim.ability( v, a );
			if ( ! ( Number.isFinite( held ) && held >= ABILITY_MIN ) ) broken( 'range', v.id, `ability ${ a } ${ held }` );
			if ( held !== abilities[ a ] ) broken( 'abilities', v.id, `${ a } held ${ held }, afresh ${ abilities[ a ] }` );

		}
		if ( v.health <= 0 ) broken( 'alive', v.id, 'alive at health 0' );
		if ( ageOf( v, tick ) >= v.lifespan ) broken( 'alive', v.id, `alive at ${ ageOf( v, tick ).toFixed( 3 ) }, past the lifespan ${ v.lifespan }` );
		const w = was.get( v.id );
		if ( w && v.health < w.health && ! w.harmed ) broken( 'harm', v.id, `health fell ${ w.health } -> ${ v.health } with nothing harming` );
		if ( w && v.health > w.health && w.harmed ) broken( 'harm', v.id, `health rose ${ w.health } -> ${ v.health } while harmed` );

	}
	for ( const d of sim.state.systems.life.dead.slice( deadBefore ) ) {

		const body = was.get( d.id )?.body;
		if ( typeof d.cause !== 'string' || d.cause === '' ) broken( 'dead', d.id, `died without a cause (${ d.cause })` );
		else if ( ! body ) broken( 'dead', d.id, 'died, not having lived the tick before' );
		else if ( d.cause === OLD_AGE ? ageOf( body, tick ) < body.lifespan : ! ( body.health <= 0 && HARM_CAUSES.has( d.cause ) ) ) broken( 'dead', d.id, `died of ${ d.cause } at health ${ body.health }, age ${ ageOf( body, tick ).toFixed( 3 ) } of ${ body.lifespan }` );

	}
	return found;

}

/** The save loaded and saved again differs from the save: the round trip's broken rule, or none. */
function roundTrip( sim ) {

	const saved = sim.save();
	return loadGame( saved, input ).save() === saved ? [] : [ { check: 'round trip', who: null, text: 'saved, loaded and saved again differs' } ];

}

/** Plays a game, checking after every tick (unless `check` is false: a replay); `fault( sim, tick )`
 * may break something by hand (the planted faults), and says whether it did. Returns what broke
 * first, and the game's end: its save and events. */
function play( setup, days, fault = null, check = true ) {

	const sim = start( setup ), end = Math.round( days * SECONDS_PER_GAME_DAY );
	const events = [];
	sim.take();
	for ( let t = 1; t <= end; t ++ ) {

		const was = check ? before( sim ) : null, deadBefore = sim.state.systems.life.dead.length;
		sim.step( 1 );
		const faulted = fault ? fault( sim, t ) : false;
		for ( const e of sim.take() ) events.push( JSON.stringify( e ) );
		// with no one left the game stops, checked or not
		if ( ! check ) {

			if ( sim.state.villagers.length === 0 ) break;
			continue;

		}
		const found = inspect( sim, was, deadBefore );
		if ( t % ROUND_TRIP === 0 || t === end || faulted ) found.push( ...roundTrip( sim ) );
		if ( found.length ) return { sim, tick: t, found, events };
		if ( sim.state.villagers.length === 0 ) return { sim, tick: t, found: check ? roundTrip( sim ) : [], events };

	}
	return { sim, tick: sim.state.systems.clock.tick, found: [], events };

}

/** The same seed played again ends in the same save and events; else the broken rule. */
function sameSeed( setup, days, first, drift = null ) {

	const again = play( setup, days, drift, false );
	return again.sim.save() === first.sim.save() && again.events.join( '\n' ) === first.events.join( '\n' ) ? [] : [ { check: 'same seed', who: null, text: 'played again from its seed, it ended otherwise' } ];

}

// ------------------------------------------------------------------ planted faults

{

	// a short game of two grown islanders in an ordinary air, a fault made at the tick named
	const setup = { seed: 11, startHour: 8, air: null, bodies: [ 30, 40 ].map( ( age ) => ( { sex: 'male', age, attributes: { strength: 50, dexterity: 50, constitution: 50, athletics: 50 }, needs: 0.9, temperature: 37, health: HEALTH_MAX, lifespan: null } ) ) };
	const at = ( tick, make ) => ( sim, t ) => {

		if ( t !== tick ) return false;
		make( sim, sim.state.villagers[ 0 ] );
		return true;

	};
	const faults = {
		range: at( 5, ( sim, v ) => v.needs[ Object.keys( v.needs )[ 0 ] ] = NEED_MAX + 1 ),
		states: at( 5, ( sim, v ) => {

			for ( const need of Object.keys( v.needs ) ) v.needs[ need ] = 0;

		} ),
		abilities: at( 5, ( sim, v ) => v.attributes.athletics = v.attributes.athletics + 10 ),
		alive: at( 5, ( sim, v ) => {

			v.health = 0;
			sim.knowStates();

		} ),
		dead: at( 5, ( sim, v ) => sim.state.systems.life.dead.push( { id: v.id, name: v.name, sex: v.sex, born: v.born, died: sim.state.systems.clock.tick } ) ),
		harm: at( 5, ( sim, v ) => v.health -= 1 ),
		'round trip': at( 5, ( sim, v ) => v.attributes = { strength: 'strong' } ),
	};
	const caught = [];
	for ( const [ check, fault ] of Object.entries( faults ) ) {

		const run = play( setup, 0.01, fault );
		assert.ok( run.found.some( ( f ) => f.check === check ), `the planted fault for "${ check }" fails it (found: ${ run.found.map( ( f ) => f.check ).join( ', ' ) || 'nothing' })` );
		caught.push( check );

	}
	const clean = play( setup, 0.02 );
	assert.deepEqual( clean.found, [], 'the same game without a fault breaks nothing' );
	const drift = at( 30, ( sim, v ) => v.needs[ Object.keys( v.needs )[ 0 ] ] -= 1e-6 );
	assert.equal( sameSeed( setup, 0.02, clean, drift )[ 0 ]?.check, 'same seed', 'the planted fault for "same seed" fails it' );
	assert.deepEqual( sameSeed( setup, 0.02, clean ), [], 'and without it, the replay is the same' );
	caught.push( 'same seed' );
	console.log( `planted faults: each caught by its own check (${ caught.join( ', ' ) })` );

}

// ------------------------------------------------------------------ the games

const draw = stream( options.seed );
let checked = 0;
for ( let g = 0; g < options.games; g ++ ) {

	const setup = setupOf( Math.floor( draw() * 2 ** 31 ) );
	const run = play( setup, options.days );
	const failed = [ ...run.found, ...( run.found.length ? [] : sameSeed( setup, options.days, run ) ) ];
	for ( const f of failed ) console.error( `verify-invariants: ${ f.check } broken in game ${ setup.seed } at tick ${ run.tick }${ f.who ? `, ${ f.who }` : '' }: ${ f.text }` );
	assert.deepEqual( failed.map( ( f ) => f.check ), [], `game ${ setup.seed }: every check holds at every tick` );
	checked += run.tick;
	const causes = {};
	for ( const d of run.sim.state.systems.life.dead ) causes[ d.cause ] = ( causes[ d.cause ] ?? 0 ) + 1;
	const air = setup.air === null ? 'the island\'s air' : `air ${ setup.air.toFixed( 1 ) } °C`;
	console.log( `game ${ setup.seed }: ${ setup.bodies.length } islanders aged ${ setup.bodies.map( ( b ) => Math.floor( b.age ) ).join( ', ' ) }, ${ air }; ${ run.tick } ticks; deaths ${ Object.entries( causes ).map( ( [ c, n ] ) => `${ c } ${ n }` ).join( ', ' ) || 'none' }` );

}
console.log( `verify-invariants: all checks passed (${ assertions() } assertions, ${ checked } ticks of ${ options.games } games)` );
