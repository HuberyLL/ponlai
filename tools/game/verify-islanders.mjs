// Checks an islander's body: its attributes and abilities, its states and its health, asserted.
//
// It plays the simulation headless in node on the island of tools/game/game-fixture.mjs and asserts
// what the rules of the body promise (packages/game/sim: attributes.ts, abilities.ts, states.ts,
// health.ts and the states content registers). Run it after a change to them; it is part of `npm
// run check`. The rest of the rules are tools/game/verify-game.mjs; to read what happens to the
// islanders over days of play instead, use tools/game/play-game.mjs.
//
// Usage:
//   node tools/game/verify-islanders.mjs
//
// Options: none.
//
// What it asserts, in order:
// - The islanders' lives: the starting three, ages that run a year a game day, lifespans drawn by
//   Gompertz's law, the walking speed by athletics and a slower pace at the ends of life, a death
//   noted in the record, ids never reused.
// - Their names: a new game's own names those the create page offers (sim/Sim.ts `startingNames`),
//   ordinary ones of the game's language, none twice;
//   the names a player gives (the player's, the island's, each islander's) taken as given, the rest
//   of the game as without them, kept in the save; empty, too long or someone else's refused,
//   naming which (`checkNames`).
// - The attributes: drawn from the game's seed and the islander's id round each sex's mean, whole and
//   0..100, the sexes overlapping; scaled by age in whole years, the abilities worked out again on a
//   birthday.
// - The states and health (on the island with its palms, in the air of the comfort band): hunger and
//   thirst as states (events as they start and end) that slow walking and work, then harm health at
//   their rates, scaled by constitution, which scales recovery too and nothing else; recovery up to
//   the top; ill below its line; death at 0 health of the harm that took the last of it (the larger
//   of two at once), kept with the dead, in the event and in the record; old age its own cause; a
//   loaded game finding the states without starting any.
// - Energy and sleep: energy falling awake, tired below its line, harm at 0 and death by
//   exhaustion with nothing making one sleep; sleeping on the ground where one stands until rested,
//   at its rate as deep as the sleep is, a chilled body at CHILLED_REST of it and a cold one at
//   COLD_REST (who can fall asleep and how deep a sleep is: tools/game/verify-sleep.mjs); the stand-in
//   agent sleeping about once a day (not always at night: its waking and sleeping make a day
//   shorter than the clock's) and never tired; with eating or sleeping left out of its options, it
//   does the next thing instead (puts down the coconut it may not eat, sleeps, eats, or rests with
//   no work set).
// - The air and the body temperature: the island's air from the seed and the time, continuous (each
//   second compared with the next, the seams at midnight and at the coldest and warmest hours
//   crossed), coldest at sunrise and warmest after noon, over sixty days below the bearable range
//   at its coldest and never above it, its coldest air settling a body above the line where the
//   cold harms, its swing narrowed by the sky's share about the same mean; the body temperature held
//   within the range, and outside it settling at its balance (half a degree off normal a degree
//   outside, the cold and the heat mirrored) with its time constant, going and coming back alike; a
//   degree or two outside, chilled or heated, slowed a little and never harmed; cold and hot as
//   states that slow, then harm and kill by their own causes far outside the range, constitution
//   changing how long, not the range;
//   keeping warm costing satiety and keeping cool hydration.
//
// Output: on stdout a line per part with what it measured, then `verify-islanders: all checks
// passed` with the count of assertions. A failed assertion prints node's assertion error on stderr.
//
// GPU lock and browser: neither. Cost: seconds, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every assertion holds; 1 an assertion failed or an error. Arguments are ignored.
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { CALLED, NAME_MOST, checkNames, newGame, loadGame, startingNames } from '../../packages/game/sim/Sim.ts';
import { ATTRIBUTES, MEANS, PEAK, ageing, attributeNow, drawAttributes } from '../../packages/game/sim/attributes.ts';
import { abilitiesOf } from '../../packages/game/sim/abilities.ts';
import { HEALTH_MAX, OLD_AGE, RECOVERY_PER_DAY, harmFactor, recoveryFactor } from '../../packages/game/sim/health.ts';
import { HUNGRY_WALK, HUNGRY_WORK, STARVING_HARM } from '../../packages/game/sim/content/food.ts';
import { HYDRATION_HEAT, HYDRATION_PER_DAY, PARCHED_HARM } from '../../packages/game/sim/content/water.ts';
import { ILL_ABILITY, ILL_BELOW } from '../../packages/game/sim/content/condition.ts';
import { DEEP_AFTER, ENERGY_PER_DAY, EXHAUSTED_HARM, SLEEP_PER_DAY, TIRED_WALK, TIRED_WORK } from '../../packages/game/sim/content/sleep.ts';
import { act, perceive } from '../../packages/game/sim/agent.ts';
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { CRITICAL_NEED, NEED_MAX } from '../../packages/game/sim/needs.ts';
import { AIR_MEAN, AIR_SWING, BEARABLE, COLDEST_HOUR, WARMEST_HOUR, BODY_LIMITS, COMFORT_HIGH, COMFORT_LOW, DAY_SPREAD, BALANCE_PER_DEGREE, NORMAL_BODY, SETTLE_HOURS, SKY_SWING, balanceOf, islandAir } from '../../packages/game/sim/warmth.ts';
import { CHILLED_BELOW, CHILLED_REST, COLD_REST, HEATED_ABOVE, MILD_WORK, COLD_BELOW, COLD_FINE, COLD_WORK, EXPOSURE_HARM, FREEZING_BELOW, HEATSTROKE_ABOVE, HOT_ABOVE, HOT_WALK, HOT_WORK } from '../../packages/game/sim/content/condition.ts';
import { SATIETY_COLD, SATIETY_PER_DAY } from '../../packages/game/sim/content/food.ts';
import { SECONDS_PER_GAME_DAY, SECONDS_PER_YEAR, WALK_SPEED } from '../../packages/game/sim/types.ts';
import { ageOf, drawLifespan } from '../../packages/game/sim/life.ts';
import { Session } from '../../packages/game/Session.ts';
import { HOUR, farthestOpen, input, without } from './game-fixture.mjs';

// the page's island without its palms, where nothing answers hunger or thirst and both needs hold
// (needs.ts `answeredNeeds`): the bodies here stand for days with no agent, and their stories are
// about something else than eating and drinking; hunger, thirst and their falls in the cold and the
// heat are played on the island itself
const dry = { ...input, resources: input.resources.filter( ( r ) => r.kind !== 'palm' ) };

// the islanders' lives: the starting three, a year a game day, lifespans by Gompertz's law, the
// walking speed by athletics and age, a death noted, ids never reused
{

	// the starting three: a man, a woman and one of either, grown, named by sex
	for ( let seed = 1; seed <= 20; seed ++ ) {

		const sim = newGame( dry, { seed } );
		const [ a, b, c ] = sim.state.villagers;
		assert.deepEqual( [ a.sex, b.sex ], [ 'male', 'female' ], 'a man and a woman' );
		assert.ok( c.sex === 'male' || c.sex === 'female' );
		for ( const v of sim.state.villagers ) {

			assert.ok( sim.age( v ) >= 20 && sim.age( v ) <= 35, `${ v.name } is grown (${ sim.age( v ).toFixed( 1 ) })` );
			assert.ok( v.lifespan > sim.age( v ), 'and lives on' );

		}
		assert.equal( new Set( sim.state.villagers.map( ( v ) => v.name ) ).size, 3, 'three names' );

	}
	const sim = newGame( dry, { seed: 9 } );
	const v = sim.state.villagers[ 0 ], age0 = sim.age( v );
	sim.step( SECONDS_PER_GAME_DAY );
	assert.ok( Math.abs( sim.age( v ) - age0 - 1 ) < 1e-9, 'a game day is a year' );
	assert.deepEqual( newGame( dry, { bodies: [ { sex: 'female', age: 6 }, { sex: 'male', age: 80 } ] } ).state.villagers.map( ( u ) => [ u.sex, Math.round( ageOf( u, 0 ) ) ] ), [ [ 'female', 6 ], [ 'male', 80 ] ], 'a new game with the bodies asked for' );

	// lifespans: Gompertz's law, a man's drawn at 20 averaging about 82, a woman's about 88, none
	// before the age drawn at
	const draws = { male: [], female: [] }, rng = { rng: 12345 };
	for ( const sex of [ 'male', 'female' ] ) for ( let k = 0; k < 20000; k ++ ) draws[ sex ].push( drawLifespan( rng, sex, 20 ) );
	const mean = ( xs ) => xs.reduce( ( s, x ) => s + x, 0 ) / xs.length;
	const [ man, woman ] = [ mean( draws.male ), mean( draws.female ) ];
	assert.ok( man > 81 && man < 83 && woman > 87 && woman < 89, `mean lifespans at 20: ${ man.toFixed( 1 ) }, ${ woman.toFixed( 1 ) }` );
	assert.ok( Math.min( ...draws.male, ...draws.female ) >= 20, 'none dies before the age it was drawn at' );
	for ( let k = 0; k < 1000; k ++ ) assert.ok( drawLifespan( rng, 'male', 95 ) >= 95 );

	// the walking speed: an ordinary adult's times athletics against its peak, scaled by age (the old
	// and the young walk slower)
	const pace = ( age, athletics = PEAK ) => {

		const g = newGame( dry, { seed: 4, bodies: [ { sex: 'male', age } ] } );
		const u = g.state.villagers[ 0 ], from = { ...u.pos };
		u.attributes.athletics = athletics;
		g.walkTo( u.id, farthestOpen( g.grid, u.pos ) );
		g.step( 10 );
		return Math.hypot( u.pos.x - from.x, u.pos.z - from.z ) / 10;

	};
	assert.ok( Math.abs( pace( 30 ) - WALK_SPEED ) < 1e-9, 'an ordinary adult at their peak walks at the walking speed' );
	assert.ok( Math.abs( pace( 30, 70 ) - WALK_SPEED * 70 / PEAK ) < 1e-9 && Math.abs( pace( 30, 30 ) - WALK_SPEED * 30 / PEAK ) < 1e-9, 'athletics scales it' );
	assert.ok( pace( 85 ) < 0.8 * WALK_SPEED && pace( 4 ) < 0.8 * WALK_SPEED, 'the old and a small child slower' );

	// a death: the islander leaves the roll for the list of the dead at its lifespan, the record
	// notes it at the tick it died at and names it, and a newcomer takes a new id
	const session = new Session( dry, null ), record = session.record;
	session.install( sim );
	const dying = sim.state.villagers[ 1 ];
	dying.lifespan = sim.age( dying ) + 0.5;
	for ( let t = 0; t < 2; t ++ ) {

		sim.step( 12 * HOUR );
		session.look();

	}
	assert.equal( sim.villager( dying.id ), undefined, 'the dead leave the roll' );
	assert.equal( sim.population(), 2 );
	const dead = sim.state.systems.life.dead[ 0 ];
	assert.equal( dead.id, dying.id );
	assert.ok( Math.abs( ( dead.died - dead.born ) / SECONDS_PER_YEAR - dying.lifespan ) < 2 / SECONDS_PER_YEAR, 'at its lifespan' );
	assert.equal( sim.nameOf( dying.id ), dying.name, 'still named' );
	const noted = record.entries.filter( ( e ) => e.kind === 'died' );
	assert.equal( noted.length, 1, 'the record notes the death once' );
	assert.equal( noted[ 0 ].who, dying.id );
	assert.equal( noted[ 0 ].text, String( Math.floor( dying.lifespan ) ) );
	assert.equal( noted[ 0 ].tick, dead.died, 'at the tick it died' );
	const id = sim.addIslander();
	assert.ok( id !== dying.id && ! sim.state.villagers.slice( 0, - 1 ).some( ( u ) => u.id === id ), 'a newcomer takes an id never used' );
	const loaded = loadGame( sim.save(), dry );
	sim.step( 2 * HOUR );
	loaded.step( 2 * HOUR );
	assert.equal( loaded.save(), sim.save(), 'a game with its dead loads back and plays on the same' );
	console.log( `lives: the starting three grown, a year a game day; mean lifespans at 20 of ${ man.toFixed( 1 ) } (men) and ${ woman.toFixed( 1 ) } (women); a slower pace young and old; a death noted and named` );

	// names: those a new game takes by itself are those the create page offers; those the player
	// gives are theirs, the rest of the game drawn as without them; empty, too long or someone
	// else's refused, naming which
	for ( const options of [ {}, { seed: 9 }, { language: 'en' }, { bodies: [ { sex: 'female' }, { sex: 'female' }, {}, {} ] } ] ) {

		assert.deepEqual( newGame( dry, options ).state.villagers.map( ( u ) => u.name ), startingNames( options ), `the names offered are the new game's own (${ JSON.stringify( options ) })` );

	}
	// (ordinary names of the game's language, and nobody's twice however many come)
	for ( const [ language, ordinary ] of [ [ 'zh-CN', /^\p{Script=Han}{2}\d*$/u ], [ 'en', /^[A-Z][a-z]+\d*$/ ] ] ) {

		const crowd = newGame( dry, { language } );
		for ( let i = 0; i < 20; i ++ ) crowd.addIslander( { sex: i % 2 ? 'male' : 'female' } );
		const all = crowd.state.villagers.map( ( u ) => u.name );
		assert.ok( all.every( ( name ) => ordinary.test( name ) ) && new Set( all ).size === all.length, `names of the game's language, none twice (${ all.join( ', ' ) })` );

	}
	const given = { player: '老周', island: '小岛', cast: [ '阿甲', '阿乙', '阿丙' ] };
	assert.equal( checkNames( given ), null, 'names that can be taken' );
	const own = newGame( dry ), named = newGame( dry, { names: { player: given.player, island: given.island }, cast: given.cast } );
	assert.deepEqual( named.state.villagers.map( ( u ) => u.name ), given.cast, 'each islander has the name given' );
	assert.deepEqual( [ named.state.systems.names.player, named.state.systems.names.island, named.state.systems.names.people ], [ given.player, given.island, CALLED.people ], 'the player and the island too' );
	const rest = ( g ) => JSON.stringify( g.state.villagers.map( ( { name, ...u } ) => u ) );
	assert.equal( rest( named ), rest( own ), 'and the rest of the game is as without them' );
	assert.equal( loadGame( named.save(), dry ).state.villagers[ 2 ].name, given.cast[ 2 ], 'kept in the save' );
	for ( const [ change, which, why ] of [
		[ { player: '' }, 'player', 'empty' ], [ { island: '' }, 'island', 'empty' ], [ { cast: [ '阿甲', '', '阿丙' ] }, 1, 'empty' ],
		[ { island: '长'.repeat( NAME_MOST + 1 ) }, 'island', 'long' ], [ { cast: [ '阿甲', '阿乙', '长'.repeat( NAME_MOST + 1 ) ] }, 2, 'long' ],
		[ { cast: [ '阿甲', '阿甲', '阿丙' ] }, 1, 'taken' ], [ { player: '阿丙' }, 2, 'taken' ], [ { cast: [ '老周', '阿乙', '阿丙' ] }, 0, 'taken' ],
	] ) assert.deepEqual( checkNames( { ...given, ...change } ), { which, why }, `refused: ${ JSON.stringify( change ) }` );
	assert.equal( checkNames( { ...given, island: '长'.repeat( NAME_MOST ) } ), null, `${ NAME_MOST } characters can be taken` );
	assert.equal( checkNames( { ...given, island: given.cast[ 0 ] } ), null, 'the island may share a person\'s name' );
	console.log( `names: a new game's own offered as they come; the player's taken as given, the game otherwise the same; empty, over ${ NAME_MOST } characters or someone else's refused` );

}

// attributes: drawn once from the game's seed and the islander's id round its sex's mean, whole,
// 0..100, the sexes overlapping; what one is now is its peak scaled by its age in whole years, and
// the abilities move on birthdays only
{

	assert.deepEqual( drawAttributes( 3, 'v2', 'female' ), drawAttributes( 3, 'v2', 'female' ), 'a function of the seed and the id' );
	assert.notDeepEqual( drawAttributes( 3, 'v2', 'female' ), drawAttributes( 3, 'v3', 'female' ), 'each its own' );
	const stats = {};
	for ( const sex of [ 'male', 'female' ] ) {

		const all = Array.from( { length: 4000 }, ( _, i ) => drawAttributes( 9, `v${ i }`, sex ) );
		for ( const a of ATTRIBUTES ) {

			const xs = all.map( ( d ) => d[ a ] ), mean = xs.reduce( ( x, y ) => x + y, 0 ) / xs.length;
			const sd = Math.sqrt( xs.reduce( ( x, y ) => x + ( y - mean ) ** 2, 0 ) / xs.length );
			assert.ok( xs.every( ( x ) => Number.isInteger( x ) && x >= 0 && x <= 100 ), 'whole, 0..100' );
			assert.ok( Math.abs( mean - MEANS[ sex ][ a ] ) < 0.6 && Math.abs( sd - 10 ) < 0.6, `${ sex } ${ a }: mean ${ mean.toFixed( 1 ) }, spread ${ sd.toFixed( 1 ) }` );
			stats[ `${ sex } ${ a }` ] = { mean, min: Math.min( ...xs ), max: Math.max( ...xs ) };

		}

	}
	assert.ok( stats[ 'male strength' ].mean > stats[ 'female strength' ].mean && stats[ 'female dexterity' ].mean > stats[ 'male dexterity' ].mean, 'men stronger, women defter, on average' );
	assert.ok( stats[ 'male strength' ].min < stats[ 'female strength' ].max, 'their ranges overlap' );
	const sim = newGame( dry, { seed: 8, bodies: [ { sex: 'male', age: 69.5 } ] } );
	const v = sim.state.villagers[ 0 ];
	assert.deepEqual( v.attributes, drawAttributes( 8, v.id, 'male' ), 'a body\'s peaks are its draw' );
	assert.equal( attributeNow( v, 'strength', 0 ), v.attributes.strength * ageing( 'strength', 69 ), 'now: the peak scaled by the age in whole years' );
	const before = sim.ability( v, 'strength' );
	sim.step( 0.5 * SECONDS_PER_YEAR - 1 );
	assert.equal( sim.ability( v, 'strength' ), before, 'unchanged within a year of age' );
	sim.step( 1 );
	assert.equal( sim.ability( v, 'strength' ), attributeNow( v, 'strength', sim.state.systems.clock.tick ) / PEAK, 'worked out again on the birthday' );
	assert.ok( sim.ability( v, 'strength' ) < before, 'weaker at 70' );
	console.log( `attributes: drawn by sex round their means, spread 10 (men's strength ${ stats[ 'male strength' ].mean.toFixed( 1 ) }, women's ${ stats[ 'female strength' ].mean.toFixed( 1 ) }), scaled by age at birthdays` );

}

// the states and health: a need past its line is a state (an event as it starts and ends) that
// slows walking and work; at 0 it harms health at its rate, scaled by constitution; nothing harming,
// health comes back; low health is ill; health at 0 is death, of the harm that took the last of it
{

	// a game run on with everyone kept rested and watered (sleep's and thirst's own checks are
	// below), an hour at a time
	const rested = ( sim, ticks ) => {

		for ( let left = ticks; left > 0; left -= HOUR ) {

			for ( const u of sim.state.villagers ) u.needs.energy = u.needs.hydration = NEED_MAX;
			sim.step( Math.min( HOUR, left ) );

		}

	};
	// one islander of a given constitution, standing, with no agent, in the air of the comfort band
	// (the night's chill is the warmth's story, below)
	const one = ( constitution, seed = 21 ) => {

		const sim = newGame( input, { seed, bodies: [ { sex: 'male', age: 30 } ] } );
		const v = sim.state.villagers[ 0 ];
		v.attributes.constitution = constitution;
		sim.airOverride = 25;
		return { sim, v, events: () => sim.take() };

	};
	const { sim, v, events } = one( PEAK );
	const walk = sim.ability( v, 'walk' ), fine = sim.ability( v, 'dexterity' );
	sim.take();
	v.needs.satiety = 21;
	rested( sim, HOUR );
	const started = events().filter( ( e ) => e.kind === 'state' );
	assert.deepEqual( started.map( ( e ) => [ e.state, e.on ] ), [ [ 'hungry', true ] ], 'hungry starts, an event' );
	assert.deepEqual( sim.statesOf( v ).map( ( st ) => st.id ), [ 'hungry' ] );
	assert.ok( Math.abs( sim.ability( v, 'walk' ) - walk * HUNGRY_WALK ) < 1e-12 && Math.abs( sim.ability( v, 'dexterity' ) - fine * HUNGRY_WORK ) < 1e-12, 'hunger slows walking and work' );
	assert.equal( v.health, HEALTH_MAX, 'and harms nothing above an empty stomach' );
	v.needs.satiety = 0;
	rested( sim, 6 * HOUR );
	assert.ok( Math.abs( v.health - ( HEALTH_MAX - STARVING_HARM / 4 ) ) < 1e-6, `an empty stomach takes ${ STARVING_HARM } of health a day (${ v.health.toFixed( 3 ) } after 6 h)` );
	v.needs.satiety = 100;
	rested( sim, 1 );
	assert.deepEqual( events().filter( ( e ) => e.kind === 'state' ).map( ( e ) => [ e.state, e.on ] ), [ [ 'hungry', false ] ], 'fed, hunger ends, an event' );
	assert.equal( sim.ability( v, 'walk' ), walk, 'and walking is as before' );
	const low = v.health;
	rested( sim, 6 * HOUR - 1 );
	assert.ok( Math.abs( v.health - ( low + RECOVERY_PER_DAY * ( 6 * HOUR - 1 ) / SECONDS_PER_GAME_DAY ) ) < 1e-6, 'nothing harming, health comes back at its rate' );
	rested( sim, 24 * HOUR );
	assert.equal( v.health, HEALTH_MAX, 'up to the top, no further' );

	// constitution scales harm and recovery, and nothing else
	const rate = ( c ) => {

		const o = one( c );
		o.v.needs.satiety = 0;
		rested( o.sim, 6 * HOUR );
		const harmed = HEALTH_MAX - o.v.health;
		o.v.needs.satiety = 100;
		rested( o.sim, 1 );
		const from = o.v.health;
		rested( o.sim, 6 * HOUR );
		return { harmed: harmed * 4, healed: ( o.v.health - from ) * 4, satiety: o.v.needs.satiety };

	};
	const frail = rate( 30 ), hardy = rate( 70 );
	assert.ok( Math.abs( frail.harmed - STARVING_HARM * harmFactor( 30 ) ) < 1e-3 && Math.abs( hardy.harmed - STARVING_HARM * harmFactor( 70 ) ) < 1e-3, `harm a day: ${ frail.harmed.toFixed( 2 ) } at constitution 30, ${ hardy.harmed.toFixed( 2 ) } at 70` );
	assert.ok( Math.abs( frail.healed - RECOVERY_PER_DAY * recoveryFactor( 30 ) ) < 1e-3 && Math.abs( hardy.healed - RECOVERY_PER_DAY * recoveryFactor( 70 ) ) < 1e-3, 'recovery a day, the other way round' );
	assert.equal( frail.satiety, hardy.satiety, 'the needs fall alike whatever the constitution' );

	// ill below its line: every ability scaled
	v.needs.satiety = 100;
	rested( sim, 1 );
	v.health = ILL_BELOW - 1;
	const before = abilitiesOf( v, sim.state.systems.clock.tick, [] );
	rested( sim, 1 );
	assert.deepEqual( sim.statesOf( v ).map( ( st ) => st.id ), [ 'ill' ], 'low health is ill' );
	assert.ok( Math.abs( sim.ability( v, 'strength' ) - before.strength * ILL_ABILITY ) < 1e-12, 'which slows everything' );

	// death: of the harm that took the last of it, kept on the list of the dead, an event and a
	// record entry with the cause; thirst's chain as hunger's
	const death = ( set, keep = () => {} ) => {

		const o = one( PEAK );
		const session = new Session( input, null );
		session.install( o.sim );
		set( o.v );
		let ticks = 0;
		while ( o.sim.population() > 0 && ticks < 20 * 24 * HOUR ) {

			keep( o.v );
			o.v.needs.energy = NEED_MAX;
			o.sim.step( 60 );
			ticks += 60;
			session.look();

		}
		const dead = o.sim.state.systems.life.dead[ 0 ];
		const entry = session.record.entries.find( ( e ) => e.kind === 'died' );
		return { days: ticks / 86400, cause: dead?.cause, entry };

	};
	const starved = death( ( u ) => {

		u.needs.satiety = 0;
		u.lifespan = 1000;

	}, ( u ) => {

		u.needs.hydration = 100;

	} );
	assert.equal( starved.cause, 'starvation', 'an empty stomach kills by starvation' );
	assert.ok( Math.abs( starved.days - HEALTH_MAX / STARVING_HARM ) < 0.01, `in ${ starved.days.toFixed( 2 ) } days` );
	assert.equal( starved.entry.cause, 'starvation', 'the record notes the cause' );
	const parched = death( ( u ) => {

		u.needs.hydration = 0;
		u.lifespan = 1000;

	}, ( u ) => {

		u.needs.satiety = 100;

	} );
	assert.equal( parched.cause, 'dehydration', 'no water kills by dehydration' );
	assert.ok( Math.abs( parched.days - HEALTH_MAX / PARCHED_HARM ) < 0.01, `in ${ parched.days.toFixed( 2 ) } days` );
	const both = death( ( u ) => {

		u.needs.satiety = 0;
		u.needs.hydration = 0;
		u.lifespan = 1000;

	}, ( u ) => {

		u.needs.satiety = 0;

	} );
	assert.equal( both.cause, 'dehydration', 'two harms at once: the larger is the cause' );
	assert.ok( Math.abs( both.days - HEALTH_MAX / ( STARVING_HARM + PARCHED_HARM ) ) < 0.01, 'and they add' );
	const old = death( ( u ) => {

		u.lifespan = 30.5;

	}, ( u ) => {

		u.needs.satiety = u.needs.hydration = 100;

	} );
	assert.equal( old.cause, OLD_AGE, 'old age, its own cause' );

	// a loaded game finds the states afresh and starts none of them
	const o = one( PEAK );
	o.v.needs.satiety = 5;
	rested( o.sim, 1 );
	const loaded = loadGame( o.sim.save(), input );
	// (the fixed air is the check's, not the save's)
	loaded.airOverride = o.sim.airOverride;
	assert.deepEqual( loaded.statesOf( loaded.state.villagers[ 0 ] ).map( ( st ) => st.id ), [ 'hungry' ], 'a loaded game finds the states' );
	rested( loaded, HOUR );
	rested( o.sim, HOUR );
	assert.equal( loaded.take().filter( ( e ) => e.kind === 'state' ).length, 0, 'and starts none' );
	assert.equal( loaded.save(), o.sim.save(), 'it plays on as the original' );
	assert.equal( loaded.ability( loaded.state.villagers[ 0 ], 'walk' ), o.sim.ability( o.v, 'walk' ), 'its abilities worked out alike' );
	console.log( `health: hunger and thirst as states that slow, then harm (${ STARVING_HARM } and ${ PARCHED_HARM } a day, by constitution ${ frail.harmed.toFixed( 1 ) } to ${ hardy.harmed.toFixed( 1 ) } for hunger); recovery; ill below ${ ILL_BELOW }; deaths by starvation in ${ starved.days.toFixed( 1 ) } days, dehydration in ${ parched.days.toFixed( 1 ) }, both at once of the larger, old age` );

}

// energy and sleep: energy falls awake; tired below its line slows walking and work; at 0 it harms
// health like an empty stomach, and kills by exhaustion; nothing makes one sleep; sleeping on the
// ground, wherever one stands, gives it back until rested; the stand-in sleeps about once a day
{

	// in the air of the comfort band: how the cold takes from sleep is below
	const sim = newGame( dry, { seed: 31, bodies: [ { sex: 'female', age: 30 } ] } );
	const v = sim.state.villagers[ 0 ];
	v.attributes.constitution = PEAK;
	v.lifespan = 1000;
	sim.airOverride = 25;
	const walk = sim.ability( v, 'walk' ), heavy = sim.ability( v, 'strength' );
	sim.step( HOUR );
	assert.ok( Math.abs( NEED_MAX - v.needs.energy - ENERGY_PER_DAY / 24 ) < 1e-9, 'energy falls awake at its rate' );
	v.needs.energy = CRITICAL_NEED + 0.5;
	sim.take();
	sim.step( HOUR );
	assert.deepEqual( sim.take().filter( ( e ) => e.kind === 'state' ).map( ( e ) => [ e.state, e.on ] ), [ [ 'tired', true ] ], 'tired starts below the line' );
	assert.ok( Math.abs( sim.ability( v, 'walk' ) - walk * TIRED_WALK ) < 1e-12 && Math.abs( sim.ability( v, 'strength' ) - heavy * TIRED_WORK ) < 1e-12, 'and slows walking and work' );
	v.needs.energy = 0;
	const health = v.health;
	sim.step( 6 * HOUR );
	assert.equal( v.needs.energy, 0, 'awake, nothing makes one sleep' );
	assert.ok( Math.abs( health - v.health - EXHAUSTED_HARM / 4 ) < 1e-6, 'no energy left harms health at its rate' );

	// asleep where it stands: energy back at its rate, as deep as the sleep is (the first hour of the
	// first cycle a third of it: tools/game/verify-sleep.mjs has the rules of depth), until rested,
	// then awake
	const at = { ...v.pos };
	assert.deepEqual( act( sim, v.id, [ { tool: 'do', args: { action: 'sleep' } } ] ), [ { ok: true, value: 'under way' } ], 'sleep anywhere: the ground is where one stands' );
	assert.deepEqual( v.action.call.args, { action: 'sleep', place: 'ground' } );
	sim.step( HOUR );
	assert.ok( Math.abs( v.needs.energy - SLEEP_PER_DAY / 24 * HOUR / 2 / DEEP_AFTER ) < 0.01, `asleep, energy comes back ${ SLEEP_PER_DAY / 24 } an hour deep asleep, a third of it in the first hour` );
	let slept = HOUR;
	while ( v.action ) {

		sim.step( 1 );
		slept ++;

	}
	assert.deepEqual( v.last.result, { ok: true, value: 'woke rested' }, 'awake once rested' );
	assert.equal( v.needs.energy, NEED_MAX );
	assert.ok( Math.abs( slept - NEED_MAX / SLEEP_PER_DAY * 86400 - DEEP_AFTER / 2 ) <= 60, `${ ( slept / HOUR ).toFixed( 1 ) } h from empty to full` );
	assert.deepEqual( v.pos, at, 'where it lay down' );

	// a cold body rests less: chilled a degree below the bearable range, cold six below it, deep sleep
	// gives back its share of what it would
	for ( const [ below, state, share ] of [ [ 1, 'chilled', CHILLED_REST ], [ 6, 'cold', COLD_REST ] ] ) {

		const g = newGame( dry, { seed: 31, bodies: [ { sex: 'female', age: 30 } ] } ), u = g.state.villagers[ 0 ];
		g.airOverride = BEARABLE.low - below;
		u.temperature = balanceOf( g.airOverride, BEARABLE );
		u.needs.energy = 25;
		g.step( 1 );
		assert.deepEqual( g.statesOf( u ).map( ( st ) => st.id ), [ state ], `${ below } °C below the range: ${ state }` );
		act( g, u.id, [ { tool: 'do', args: { action: 'sleep' } } ] );
		g.step( DEEP_AFTER );
		const from = u.needs.energy;
		g.step( HOUR );
		assert.ok( Math.abs( u.needs.energy - from - SLEEP_PER_DAY * share / 24 ) < 1e-6, `${ state }, energy comes back ${ SLEEP_PER_DAY * share / 24 } an hour` );

	}

	// exhaustion kills like hunger, by its own cause
	const tired = newGame( dry, { seed: 31, bodies: [ { sex: 'female', age: 30 } ] } ), u = tired.state.villagers[ 0 ];
	u.attributes.constitution = PEAK;
	u.lifespan = 1000;
	u.needs.energy = 0;
	let days = 0;
	while ( tired.population() > 0 ) {

		tired.step( 60 );
		days += 60 / 86400;

	}
	assert.equal( tired.state.systems.life.dead[ 0 ].cause, 'exhaustion', 'no sleep at all kills by exhaustion' );
	assert.ok( Math.abs( days - HEALTH_MAX / EXHAUSTED_HARM ) < 0.01, `in ${ days.toFixed( 2 ) } days` );

	// the stand-in sleeps about once a day and never gets tired (when it sleeps drifts: its cycle of
	// waking and sleeping is shorter than a day)
	const game = newGame( dry, { seed: 2 } );
	game.agent = new StandInAgent();
	let lowest = NEED_MAX, nights = 0;
	for ( let t = 0; t < 4 * 24 * HOUR; t ++ ) {

		game.step( 1 );
		for ( const w of game.state.villagers ) lowest = Math.min( lowest, w.needs.energy );
		for ( const e of game.take() ) if ( e.kind === 'began' && e.call.args?.action === 'sleep' ) nights ++;

	}
	assert.ok( nights >= 3 * game.population() && lowest > CRITICAL_NEED, `the stand-in sleeps (${ nights } sleeps in 4 days for ${ game.population() }), energy never below ${ lowest.toFixed( 1 ) }` );
	console.log( `energy: falls ${ ENERGY_PER_DAY / 24 } an hour awake; tired, then harmed and dead of exhaustion in ${ days.toFixed( 1 ) } days without sleep; asleep on the ground ${ ( slept / HOUR ).toFixed( 1 ) } h from empty to full, chilled ${ CHILLED_REST } and cold ${ COLD_REST } of its rate; the stand-in sleeps about once a day, energy at least ${ lowest.toFixed( 0 ) }` );

}

// the stand-in with something left out of what it can do does the next thing instead: without eating
// and picking, it still sleeps, or puts its food down; without sleeping, it still eats
{

	const chooses = ( left, set ) => {

		const sim = newGame( input, { seed: 3, bodies: [ { sex: 'male', age: 30 } ] } );
		const [ a ] = sim.state.villagers;
		set( a );
		return without( ( c ) => left.includes( c.does ) ).choose( perceive( sim, a ), a.id ).id.split( ' ' )[ 0 ];

	};
	const hungry = ( a ) => {

		a.needs.satiety = 10;
		a.bag = { coconut: 1 };

	};
	const noFood = [ 'consume', 'harvest', 'approach', 'explore' ];
	assert.equal( chooses( [], hungry ), 'consume', 'hungry with a coconut: it eats' );
	assert.equal( chooses( noFood, hungry ), 'unload', 'without eating or going for food: it puts down what no work needs' );
	assert.equal( chooses( noFood, ( a ) => ( hungry( a ), a.needs.energy = 10 ) ), 'doze', 'without eating, tired: it sleeps' );
	assert.equal( chooses( [ 'doze' ], ( a ) => ( hungry( a ), a.needs.energy = 10 ) ), 'consume', 'without sleeping: it eats' );
	assert.equal( chooses( [ 'doze' ], ( a ) => ( a.needs.energy = 10 ) ), 'repose', 'without sleeping, tired and fed, with no work set: it rests' );
	console.log( 'stand-in with something left out: without eating it puts its food down or sleeps, without sleeping it eats or rests' );

}

// the air and the body temperature: the island's air from the seed and the time, continuous, coldest
// at sunrise and warmest after noon, within the bearable range on every day; the body temperature
// unmoved within the range, drifting outside it by how far, the cold and the heat mirrored, back
// toward normal within it; cold and hot as states that slow, then harm and kill; keeping warm and
// keeping cool each cost a need
{

	// the island's air over sixty days of seed 4: each minute, the second before it and the second
	// after, so every seam between its stretches (midnight, the coldest hour, the warmest: each a
	// whole minute) is crossed; and its extremes
	let low = Infinity, high = - Infinity, jump = 0, seam = 0, coldest = 0, warmest = 0;
	const means = new Set(), seams = new Set( [ 0, COLDEST_HOUR * HOUR, WARMEST_HOUR * HOUR ] );
	for ( let t = 60; t < 60 * 86400; t += 60 ) {

		// the second before a seam is the last of one stretch, the second at it the first of the next
		const a = islandAir( 4, t ), before = islandAir( 4, t - 1 ), after = islandAir( 4, t + 1 );
		jump = Math.max( jump, Math.abs( a - before ), Math.abs( after - a ) );
		if ( seams.has( t % 86400 ) ) seam = Math.max( seam, Math.abs( a - before ) );
		if ( a < low ) [ low, coldest ] = [ a, t % 86400 ];
		if ( a > high ) [ high, warmest ] = [ a, t % 86400 ];
		if ( t % 86400 === 0 ) means.add( islandAir( 4, t + 10 * HOUR ).toFixed( 3 ) );

	}
	assert.ok( seam < 0.001, `continuous across midnight, the coldest hour and the warmest (at most ${ seam.toExponential( 1 ) } °C a second at a seam)` );
	assert.ok( jump < 0.001, `continuous, across days too (at most ${ jump.toExponential( 1 ) } °C a second)` );
	assert.ok( low >= AIR_MEAN - DAY_SPREAD - AIR_SWING / 2 - 1e-9 && high <= AIR_MEAN + DAY_SPREAD + AIR_SWING / 2 + 1e-9, `within the island's range (${ low.toFixed( 1 ) } to ${ high.toFixed( 1 ) } °C)` );
	assert.ok( high < BEARABLE.high, 'no day too hot to bear' );
	assert.ok( low < BEARABLE.low && balanceOf( low, BEARABLE ) > FREEZING_BELOW, `the nights below the bearable range, a body with nothing on settling at ${ balanceOf( low, BEARABLE ).toFixed( 2 ) } °C at the coldest, above the line where the cold harms` );
	assert.ok( coldest === 6 * HOUR && warmest === 14 * HOUR, 'coldest at sunrise, warmest at two' );
	assert.ok( means.size > 50, 'each day its own' );
	assert.equal( islandAir( 4, 12345 ), islandAir( 4, 12345 ), 'a function of the seed and the time' );
	// a sky's share of the swing narrows it about the same mean: half its share off the coldest and the warmest
	const fair = SKY_SWING.fair, narrowed = ( 1 - fair ) * AIR_SWING / 2;
	assert.ok( Math.abs( islandAir( 4, 30 * 86400 + COLDEST_HOUR * HOUR, fair ) - islandAir( 4, 30 * 86400 + COLDEST_HOUR * HOUR ) - narrowed ) < 1e-9, `under fair cloud the dawn ${ narrowed.toFixed( 2 ) } °C warmer` );
	assert.ok( Math.abs( islandAir( 4, 30 * 86400 + WARMEST_HOUR * HOUR ) - islandAir( 4, 30 * 86400 + WARMEST_HOUR * HOUR, fair ) - narrowed ) < 1e-9, 'and the afternoon as much cooler' );
	assert.equal( SKY_SWING.clear, 1, 'a clear sky keeps the whole swing' );

	// one islander in a fixed air, kept fed, watered and rested
	const body = ( air, constitution = PEAK ) => {

		const sim = newGame( input, { seed: 41, bodies: [ { sex: 'male', age: 30 } ] } );
		const v = sim.state.villagers[ 0 ];
		v.attributes.constitution = constitution;
		v.lifespan = 1000;
		sim.airOverride = air;
		const run = ( ticks ) => {

			for ( let left = ticks; left > 0; left -= 60 ) {

				v.needs.satiety = NEED_MAX;
				v.needs.hydration = NEED_MAX;
				v.needs.energy = NEED_MAX;
				sim.step( Math.min( 60, left ) );

			}

		};
		return { sim, v, run };

	};
	const within = body( BEARABLE.low + 1 );
	within.run( 6 * HOUR );
	assert.equal( within.v.temperature, NORMAL_BODY, 'within the bearable range the body temperature holds' );
	// outside the range the body settles at its balance with its time constant, the cold and the heat mirrored
	const settled = ( air, hours, from = NORMAL_BODY ) => {

		const o = body( air );
		o.v.temperature = from;
		o.run( hours * HOUR );
		return o;

	};
	const settle = ( from, to, hours ) => to + ( from - to ) * Math.exp( - hours / SETTLE_HOURS );
	assert.equal( balanceOf( BEARABLE.low - 4, BEARABLE ), NORMAL_BODY - 4 * BALANCE_PER_DEGREE, 'four degrees below it the balance is four times its step off normal' );
	assert.equal( balanceOf( BEARABLE.high + 4, BEARABLE ), NORMAL_BODY + 4 * BALANCE_PER_DEGREE, 'four above it, as far the other way' );
	for ( const air of [ BEARABLE.low - 4, BEARABLE.high + 4 ] ) {

		const o = settled( air, SETTLE_HOURS ), to = balanceOf( air, BEARABLE );
		assert.ok( Math.abs( o.v.temperature - settle( NORMAL_BODY, to, SETTLE_HOURS ) ) < 1e-6, `at ${ air } °C it goes a time constant's way to its balance in ${ SETTLE_HOURS } h (${ o.v.temperature.toFixed( 3 ) } °C)` );

	}
	const back = settled( 20, 2, 33 );
	assert.ok( Math.abs( back.v.temperature - settle( 33, NORMAL_BODY, 2 ) ) < 1e-6, 'back within the range, it comes back toward normal by the same rule' );
	// a degree or two outside the range: chilled or heated, slowed a little, never harmed
	for ( const [ air, state ] of [ [ BEARABLE.low - 1, 'chilled' ], [ BEARABLE.low - 2, 'chilled' ], [ BEARABLE.high + 1, 'heated' ], [ BEARABLE.high + 2, 'heated' ] ] ) {

		const o = settled( air, 10 * 24 );
		assert.ok( Math.abs( o.v.temperature - balanceOf( air, BEARABLE ) ) < 1e-6, `at ${ air } °C it stays at its balance, ${ balanceOf( air, BEARABLE ) } °C, for ten days` );
		assert.deepEqual( o.sim.statesOf( o.v ).map( ( st ) => st.id ), [ state ], `${ state }, and nothing worse` );
		assert.equal( o.v.health, HEALTH_MAX, 'unharmed' );
		assert.ok( Math.abs( o.sim.ability( o.v, 'strength' ) / body( 20 ).sim.ability( body( 20 ).v, 'strength' ) - MILD_WORK ) < 1e-9, 'working a little slower' );

	}
	assert.ok( balanceOf( BEARABLE.low - 1, BEARABLE ) < CHILLED_BELOW && balanceOf( BEARABLE.high + 1, BEARABLE ) > HEATED_ABOVE, 'a degree outside is enough to feel it' );

	// the states, both ends, and their deaths
	const exposure = ( air, constitution = PEAK ) => {

		const o = body( air, constitution );
		const walk = o.sim.ability( o.v, 'walk' ), fine = o.sim.ability( o.v, 'dexterity' ), heavy = o.sim.ability( o.v, 'strength' );
		const seen = {};
		let hours = 0;
		while ( o.sim.population() > 0 ) {

			o.run( 60 );
			hours += 60 / HOUR;
			for ( const st of o.sim.statesOf( o.v ) ) {

				if ( seen[ st.id ] ) continue;
				seen[ st.id ] = { at: hours, temperature: o.v.temperature, walk: o.sim.ability( o.v, 'walk' ) / walk, fine: o.sim.ability( o.v, 'dexterity' ) / fine, heavy: o.sim.ability( o.v, 'strength' ) / heavy };

			}
			if ( seen.harm === undefined && o.v.health < HEALTH_MAX ) seen.harm = { at: hours, temperature: o.v.temperature };

		}
		return { seen, hours, cause: o.sim.state.systems.life.dead[ 0 ].cause };

	};
	// twenty degrees outside the range: the balance is past the lines where the cold and the heat harm.
	// A state is seen within a minute of its line, which the body crosses at its rate there
	const COLD_AIR = BEARABLE.low - 20, HOT_AIR = BEARABLE.high + 20;
	const cold = exposure( COLD_AIR ), hot = exposure( HOT_AIR );
	const slack = ( air, line ) => Math.abs( balanceOf( air, BEARABLE ) - line ) / ( SETTLE_HOURS * HOUR ) * 60 + 1e-9;
	assert.ok( cold.seen.chilled.temperature < CHILLED_BELOW && cold.seen.chilled.at < cold.seen.cold.at, 'chilled first' );
	assert.ok( cold.seen.cold.temperature < COLD_BELOW && cold.seen.cold.temperature > COLD_BELOW - slack( COLD_AIR, COLD_BELOW ), 'cold starts below its line' );
	assert.ok( Math.abs( cold.seen.cold.heavy - COLD_WORK ) < 1e-9 && Math.abs( cold.seen.cold.fine - COLD_FINE ) < 1e-9 && cold.seen.cold.walk === 1, 'and slows work, fine work the most' );
	assert.ok( cold.seen.harm.temperature < FREEZING_BELOW + slack( COLD_AIR, FREEZING_BELOW ), 'harm starts below the freezing line' );
	assert.equal( cold.cause, 'cold', 'the cold kills by the cold' );
	assert.ok( hot.seen.heated.temperature > HEATED_ABOVE && hot.seen.heated.at < hot.seen.hot.at, 'heated first' );
	assert.ok( hot.seen.hot.temperature > HOT_ABOVE && hot.seen.hot.temperature < HOT_ABOVE + slack( HOT_AIR, HOT_ABOVE ), 'hot starts above its line' );
	assert.ok( Math.abs( hot.seen.hot.heavy - HOT_WORK ) < 1e-9 && Math.abs( hot.seen.hot.walk - HOT_WALK ) < 1e-9, 'and slows work and walking' );
	assert.ok( hot.seen.harm.temperature > HEATSTROKE_ABOVE - slack( HOT_AIR, HEATSTROKE_ABOVE ), 'harm starts above the heatstroke line' );
	assert.equal( hot.cause, 'heat', 'the heat kills by the heat' );
	const balance = balanceOf( COLD_AIR, BEARABLE );
	const expected = SETTLE_HOURS * Math.log( ( NORMAL_BODY - balance ) / ( FREEZING_BELOW - balance ) ) + 24 * HEALTH_MAX / EXPOSURE_HARM;
	assert.ok( Math.abs( cold.hours - expected ) < 0.1, `twenty degrees below the range, dead of cold in ${ cold.hours.toFixed( 1 ) } h` );
	const frail = exposure( COLD_AIR, 30 ), hardy = exposure( COLD_AIR, 70 );
	assert.equal( frail.seen.cold.at, hardy.seen.cold.at, 'constitution changes neither the bearable range nor the balance' );
	assert.ok( frail.hours < cold.hours && cold.hours < hardy.hours, `but how long the harm takes (${ frail.hours.toFixed( 0 ) }, ${ cold.hours.toFixed( 0 ) } and ${ hardy.hours.toFixed( 0 ) } h at constitution 30, 50 and 70)` );

	// keeping warm costs satiety; keeping cool costs hydration
	const fall = ( air, need ) => {

		const o = body( air );
		o.v.needs[ need ] = 90;
		o.sim.step( HOUR );
		return 90 - o.v.needs[ need ];

	};
	assert.ok( Math.abs( fall( 25, 'satiety' ) - SATIETY_PER_DAY / 24 ) < 1e-9, 'in the comfort band, satiety falls at its rate' );
	assert.ok( Math.abs( fall( COMFORT_LOW - 10, 'satiety' ) - SATIETY_PER_DAY / 24 * ( 1 + 10 * SATIETY_COLD ) ) < 1e-9, 'ten degrees below it, faster by its cold cost' );
	assert.ok( Math.abs( fall( COMFORT_HIGH + 5, 'satiety' ) - SATIETY_PER_DAY / 24 ) < 1e-9, 'heat costs it nothing' );
	assert.ok( Math.abs( fall( 25, 'hydration' ) - HYDRATION_PER_DAY / 24 ) < 1e-9, 'in the comfort band, hydration falls at its rate' );
	assert.ok( Math.abs( fall( COMFORT_HIGH + 10, 'hydration' ) - HYDRATION_PER_DAY / 24 * ( 1 + 10 * HYDRATION_HEAT ) ) < 1e-9, 'ten degrees above it, faster by its heat cost, as satiety below it' );
	assert.ok( Math.abs( fall( COMFORT_LOW - 10, 'hydration' ) - HYDRATION_PER_DAY / 24 ) < 1e-9, 'cold costs it nothing' );
	console.log( `warmth: the island's air ${ low.toFixed( 1 ) } to ${ high.toFixed( 1 ) } °C over sixty days, continuous, its nights below the bearable ${ BEARABLE.low } to ${ BEARABLE.high } and never cold enough to harm; the body temperature held within it, settling at a balance outside it the same both ways; a degree or two outside chilled or heated and unharmed; far outside cold and hot slow, then kill (at ${ COLD_AIR } °C in ${ cold.hours.toFixed( 0 ) } h, at ${ HOT_AIR } °C in ${ hot.hours.toFixed( 0 ) } h; constitution 30 to 70: ${ frail.hours.toFixed( 0 ) } to ${ hardy.hours.toFixed( 0 ) } h); keeping warm and cool each cost a need` );

}

console.log( `verify-islanders: all checks passed (${ assertions() } assertions)` );
