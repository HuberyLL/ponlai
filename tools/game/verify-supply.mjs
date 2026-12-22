// Checks the supply system, the campfire, the cold, and ten days of a fire kept by the player.
//
// It plays the simulation headless in node and judges what happens against what was written down
// before: buildings that run on a supply (packages/game/sim/supply.ts), the option that feeds them
// (content/feed.ts), a building marked to be fed (marks.ts), the campfire and its fuel
// (content/campfire.ts, fuel.ts, the fuel each item gives in gather.ts and fell.ts), its warmth in
// the air (warmth.ts `airAt`) and the stand-in's turning to it in the cold (standin.ts). Run it after
// a change to any of them; it is part of `npm run check`.
//
// Usage:
//   node tools/game/verify-supply.mjs [--faults]
//
// What it checks, each a failure when broken (the name in brackets is the expectation's):
// a. The core knows no campfire: a facility of the check's own (a lamp running on `charge`, a supply
//    of its own, given by a cell of its own) registered here alone. Built, it holds none and does not
//    run (built empty). Fed what a bag carries, pieces go in while a whole one fits and the rest
//    stay in the bag; the start is an event once (fed). Full to within less than a piece, the option
//    is closed and refused with its reason (full). While it runs it adds its degrees to the air at
//    its middle, less in a straight line to none at its radius (warms); it uses its rate an hour
//    (uses); it stops when it holds none, an event once, and then warms nothing (stops). Shown to
//    anyone wherever they are: running, what it holds and the most, what it lacks when empty, that
//    it warms (shows). Marked to be fed, the mark ends by itself once it is as full as it gets
//    (mark ends); an option whose definition does not let the player mark it is refused a mark (not
//    for marking). A kind that runs on nothing is not fed and holds nothing. The registry refuses an
//    item giving a supply nobody registered and a kind that warms without running on one.
// b. The campfire's numbers: built empty from its stones; a branch keeps it lit FUEL_PER_HOUR's share
//    (forty minutes), a log ten hours and more (a night), a full fire FUEL_MOST / FUEL_PER_HOUR hours
//    (burns); beside it (where an islander stands at it) the air is five degrees warmer and more
//    (beside), and the air there (warmth.ts `airAt`) is warmer by as much than away from it.
// c. The cold: a night of 16 °C, three islanders in sight of a lit campfire and out of its warmth,
//    left to themselves: an hour into the night and at its end each stands where the air (warmth.ts
//    `airAt`, the fire's warmth in it) is within
//    what a body with nothing on bears (to the fire), and each body, cold at the start, warms out of
//    the chilled state in the night (warmed); without the fire, all are chilled (chilled).
// d. Fed by the stand-in: a campfire built empty and marked to be fed, nothing else to do: the
//    islanders bring what burns and the mark ends by itself within the day, the fire lit (fed by
//    hand).
// e. Ten days on the page's world, the player's part played by a script: a chest and a campfire
//    placed at the start; whenever the fire is built and holds less than a few hours of fuel it is
//    marked to be fed. Nobody dies but of old age (alive); the fire is built and lit within the first
//    day and, once lit, is out at most a few hours at a time (kept lit). The same seed plays the same
//    game twice, byte for byte (same seed), and a game saved at three points of the first three days
//    and loaded ends those days as the game never saved (same).
//
// Planted faults (with `--faults`): each expectation is shown to fail. The story is played again with one fault made
// by hand or an agent that breaks it, and must be reported by its own expectation, or the tool
// fails.
//
// Output: on stdout a line per story with what it measured, a line for the planted faults, then
// `verify-supply: all checks passed` with the count of assertions. A broken expectation prints the
// story and what broke on stderr.
//
// GPU lock and browser: neither. Cost: some 30 s, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every expectation holds; 1 one failed or an error.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { newGame, loadGame } from '../../packages/game/sim/Sim.ts';
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { buildingKind, register } from '../../packages/game/sim/registry.ts';
import { isMarked, mark, markRefusal } from '../../packages/game/sim/marks.ts';
import { isRunning, storedOf, supplyShows, warmthAt } from '../../packages/game/sim/supply.ts';
import { BEARABLE, airAt } from '../../packages/game/sim/warmth.ts';
import { CHILLED_BELOW } from '../../packages/game/sim/content/condition.ts';
import { act, perceive } from '../../packages/game/sim/agent.ts';
import { statesOf } from '../../packages/game/sim/states.ts';
import { FUEL_MOST, FUEL_PER_HOUR, WARMTH, WARMTH_RADIUS } from '../../packages/game/sim/content/campfire.ts';
import { BRANCH_FUEL } from '../../packages/game/sim/content/gather.ts';
import { LOG_FUEL } from '../../packages/game/sim/content/fell.ts';
import { OLD_AGE } from '../../packages/game/sim/health.ts';
import { SECONDS_PER_GAME_DAY } from '../../packages/game/sim/types.ts';
import { FAULTS_TOO } from './planted-faults.mjs';
import { HOUR, input, placeFirst, run, supply, without } from './game-fixture.mjs';

const DAY = SECONDS_PER_GAME_DAY;
/** e: the days played, the fuel below which the script marks the fire (game hours of burning), and
 * the longest the fire may stay out once lit (hours) */
const DAYS = 10, LOW = 3, OUT = 4;
/** c: the night's air (°C) */
const NIGHT_AIR = 16;
/** c: the body temperature each islander starts the night at (°C): cold, as after a night in the open */
const COLD_START = 35;
assert.ok( NIGHT_AIR < BEARABLE.low, 'the night is below what a body with nothing on bears' );

// content of the check's own: a lamp running on charge, which a cell gives
const LAMP = { perHour: 3, most: 9, degrees: 6, radius: 3, cell: 2 };
register( {
	supplies: [ { id: 'charge' } ],
	items: [ { id: 'cell', weight: 0.5, uses: {}, supplies: { charge: LAMP.cell } } ],
	buildings: [ { id: 'lamp', radius: 0.4, work: { heavy: 60, fine: 0 }, materials: { stone: 1 },
		runs: { supply: 'charge', perHour: LAMP.perHour, most: LAMP.most }, warms: { degrees: LAMP.degrees, radius: LAMP.radius }, lights: { radius: 5 } } ],
} );

const found = ( list, check ) => list.some( ( f ) => f.check === check );
function kept( story, list ) {

	for ( const f of list ) console.error( `verify-supply: ${ story }: ${ f.check }: ${ f.text }` );
	assert.deepEqual( list.map( ( f ) => f.check ), [], `${ story }: every expectation holds` );

}
const planted = [];
function caught( story, check, list ) {

	assert.ok( found( list, check ), `the planted fault for "${ story }: ${ check }" fails it (found: ${ list.map( ( f ) => `${ f.check }: ${ f.text }` ).join( '; ' ) || 'nothing' })` );
	planted.push( `${ story } ${ check }` );

}
const near = ( a, b, within = 1e-9 ) => Math.abs( a - b ) <= within;

/** A game with nobody thinking, the first islander's needs full; a building of a kind placed near it,
 * its materials brought and built by it, who then stands at it. */
function builtNear( kind, sim = newGame( input, { seed: 1 } ) ) {

	const v = sim.state.villagers[ 0 ];
	for ( const need of Object.keys( v.needs ) ) sim.setNeed( v.id, need, 100 );
	const at = placeFirst( sim, kind, ( x, z ) => Math.hypot( x - v.pos.x, z - v.pos.z ) );
	supply( sim, at.id );
	assert.equal( run( sim, { tool: 'go', args: { place: at.id } } ).ok, true );
	assert.deepEqual( run( sim, { tool: 'do', args: { action: 'build' } } ), { ok: true, value: `built ${ at.id }` } );
	sim.take();
	return { sim, v, b: sim.state.buildings.find( ( x ) => x.id === at.id ) };

}

/** Step a game `n` ticks, its events kept. */
function step( sim, n, events = [] ) {

	for ( let t = 0; t < n; t ++ ) {

		sim.step( 1 );
		events.push( ...sim.take() );

	}
	return events;

}

// ------------------------------------------------------------------ a: the core knows no campfire

function storyA( { fault = {} } = {} ) {

	const list = [], { sim, v, b } = builtNear( 'lamp' );
	if ( fault.lit ) b.stored = 1;
	if ( storedOf( b ) !== 0 || isRunning( b ) || warmthAt( sim, b ) !== 0 ) list.push( { check: 'built empty', text: `holds ${ storedOf( b ) }, ${ isRunning( b ) ? 'running' : 'out' }, warms ${ warmthAt( sim, b ) }` } );
	const shown = ( s ) => perceive( sim, s ).seen.find( ( x ) => x.place === b.id )?.shows;
	// shown to one far off too
	const far = sim.state.villagers[ 2 ];
	far.pos = { x: b.x + 60, z: b.z + 60 };
	if ( fault.shown ) b.stored = 0.05;
	const empty = shown( far );
	if ( JSON.stringify( empty ) !== JSON.stringify( { running: false, supply: 'charge', stored: 0, most: LAMP.most, lacks: 'charge', warms: true } ) ) list.push( { check: 'shows', text: `empty, shown as ${ JSON.stringify( empty ) }` } );
	// fed: four whole cells of six fit in nine
	v.bag = { cell: 6 };
	const events = [];
	const fed = run( sim, { tool: 'do', args: { action: 'feed', place: b.id } } );
	events.push( ...sim.take() );
	if ( fault.leak ) b.stored += 0.5;
	const starts = events.filter( ( e ) => e.kind === 'started' && e.building === b.id );
	if ( ! fed.ok || storedOf( b ) !== 4 * LAMP.cell || v.bag.cell !== 2 || starts.length !== 1 || starts[ 0 ].supply !== 'charge' ) list.push( { check: 'fed', text: `${ JSON.stringify( fed ) }, holds ${ storedOf( b ) }, the bag ${ JSON.stringify( v.bag ) }, ${ starts.length } starts` } );
	// full to within less than a piece: closed, refused, nothing in
	const again = run( sim, { tool: 'do', args: { action: 'feed', place: b.id } } );
	if ( fault.open ) b.stored -= 1;
	if ( again.ok || markRefusal( sim, b.id, 'feed' ) === null || v.bag.cell !== 2 ) list.push( { check: 'full', text: `fed again: ${ JSON.stringify( again ) }, a mark ${ markRefusal( sim, b.id, 'feed' ) ?? 'taken' }` } );
	// warmth: its degrees at its middle, half at half its radius, none at it
	if ( fault.warm ) builtNear( 'lamp', sim ).b.stored = 2;
	const at = ( d ) => warmthAt( sim, { x: b.x + d, z: b.z } );
	if ( ! near( at( 0 ), LAMP.degrees ) || ! near( at( LAMP.radius / 2 ), LAMP.degrees / 2 ) || at( LAMP.radius ) !== 0 ) list.push( { check: 'warms', text: `${ at( 0 ) }, ${ at( LAMP.radius / 2 ) }, ${ at( LAMP.radius ) } degrees at its middle, half its radius and its radius` } );
	const running = shown( far );
	if ( running.running !== true || running.stored !== 8 || running.lacks !== undefined ) list.push( { check: 'shows', text: `fed, shown as ${ JSON.stringify( running ) }` } );
	// uses its rate an hour
	const before = storedOf( b );
	step( sim, HOUR, events );
	if ( fault.slow ) b.stored += 0.01;
	if ( ! near( before - storedOf( b ), LAMP.perHour, 1e-9 ) ) list.push( { check: 'uses', text: `used ${ before - storedOf( b ) } in an hour, ${ LAMP.perHour } said` } );
	// stops when it holds none, once, then warms nothing
	step( sim, 2 * HOUR, events );
	if ( fault.restart ) b.stored = 0.001;
	step( sim, HOUR, events );
	const stops = events.filter( ( e ) => e.kind === 'stopped' && e.building === b.id );
	const lasted = stops.length ? stops[ 0 ].tick - starts[ 0 ]?.tick : NaN;
	if ( stops.length !== 1 || ! near( lasted, 8 / LAMP.perHour * HOUR, 2 ) || isRunning( b ) || at( 0 ) !== 0 ) list.push( { check: 'stops', text: `${ stops.length } stops, after ${ ( lasted / HOUR ).toFixed( 3 ) } h; ${ isRunning( b ) ? 'running' : 'out' }, ${ at( 0 ) } degrees` } );
	// marked to be fed: the mark ends by itself once it is as full as it gets
	if ( mark( sim, b.id, 'feed' ) !== null ) list.push( { check: 'mark ends', text: 'the empty lamp could not be marked' } );
	v.bag = { cell: 9 };
	run( sim, { tool: 'do', args: { action: 'feed', place: b.id } } );
	if ( fault.stuck ) b.stored = 7;
	const after = step( sim, 2 );
	const ended = after.find( ( e ) => e.kind === 'unmarked' && e.place === b.id && e.done );
	if ( ! ended || isMarked( sim, b.id, 'feed' ) ) list.push( { check: 'mark ends', text: `holds ${ storedOf( b ) }, ${ ended ? 'ended' : 'still marked' }` } );
	// an option not for marking: refused; one its definition lets the player mark: taken
	const unregister = register( { options: [ { id: 'glow', at: 'lamp', marked: fault.markable === true, make: () => ( { open: () => true, start: () => ( { ok: false, reason: 'not played' } ) } ) } ] } );
	const other = builtNear( 'lamp', sim ).b;
	const refusedMark = mark( sim, other.id, 'glow' );
	unregister();
	if ( refusedMark === null ) list.push( { check: 'not for marking', text: `${ other.id } marked for an option not for marking` } );
	// a kind that runs on nothing: not fed, holds nothing
	const chest = builtNear( 'chest' );
	chest.v.bag = { cell: 2 };
	const refused = run( chest.sim, { tool: 'do', args: { action: 'feed', place: chest.b.id } } );
	if ( refused.ok || chest.b.stored !== undefined || chest.v.bag.cell !== 2 ) list.push( { check: 'fed', text: `a chest fed: ${ JSON.stringify( refused ) }` } );
	// the registry refuses an unknown supply, and warmth with nothing to run on
	assert.throws( () => register( { items: [ { id: 'rock2', weight: 1, uses: {}, supplies: { steam: 1 } } ] } ), 'an item giving a supply nobody registered' );
	assert.throws( () => register( { buildings: [ { id: 'stove2', radius: 0.4, work: { heavy: 60, fine: 0 }, materials: {}, warms: { degrees: 1, radius: 1 } } ] } ), 'a kind that warms on nothing' );
	return { list, text: `a lamp of the check's own fed 4 cells of 6 (${ 4 * LAMP.cell } of ${ LAMP.most } charge), lit for ${ ( lasted / HOUR ).toFixed( 2 ) } h, ${ LAMP.degrees }° at its middle; its mark ended once full` };

}

// ------------------------------------------------------------------ b: the campfire's numbers

function storyB( { fault = {} } = {} ) {

	const list = [], { sim, v, b } = builtNear( 'campfire' );
	if ( storedOf( b ) !== 0 || isRunning( b ) || JSON.stringify( buildingKind( 'campfire' ).materials ) !== '{"stone":3}' ) list.push( { check: 'built empty', text: `holds ${ storedOf( b ) }, made of ${ JSON.stringify( buildingKind( 'campfire' ).materials ) }` } );
	// how long a piece keeps it lit
	const burn = ( bag ) => {

		v.bag = bag;
		run( sim, { tool: 'do', args: { action: 'feed', place: b.id } } );
		if ( fault.fast ) b.stored -= 0.5;
		let t = 0;
		for ( ; isRunning( b ) && t < 2 * DAY; t ++ ) sim.step( 1 );
		sim.take();
		return t / HOUR;

	};
	const branch = burn( { branch: 1 } ), log = burn( { log: 1 } ), full = burn( { log: 2 } );
	const want = ( fuel ) => fuel / FUEL_PER_HOUR;
	if ( ! near( branch, want( BRANCH_FUEL ), 2 / HOUR ) || ! near( log, want( LOG_FUEL ), 2 / HOUR ) || log < 10 || ! near( full, want( FUEL_MOST ), 2 / HOUR ) || 2 * LOG_FUEL !== FUEL_MOST ) list.push( { check: 'burns', text: `a branch ${ branch.toFixed( 3 ) } h, a log ${ log.toFixed( 3 ) } h, full ${ full.toFixed( 3 ) } h` } );
	// beside it: where one stands at it
	v.bag = { log: 1 };
	run( sim, { tool: 'do', args: { action: 'feed', place: b.id } } );
	if ( fault.cold ) b.stored = 0;
	const beside = warmthAt( sim, v.pos ), d = Math.hypot( v.pos.x - b.x, v.pos.z - b.z );
	const inAir = airAt( sim, v.pos ) - airAt( sim, { x: b.x + WARMTH_RADIUS + 1, z: b.z } );
	if ( beside < 5 || ! near( inAir, beside, 1e-9 ) || ! near( beside, isRunning( b ) ? WARMTH * ( 1 - d / WARMTH_RADIUS ) : 0, 1e-9 ) ) list.push( { check: 'beside', text: `${ beside.toFixed( 2 ) } degrees ${ d.toFixed( 2 ) } m from its middle, ${ inAir.toFixed( 2 ) } more in the air than away from it` } );
	return { list, text: `built empty of 3 stones; a branch burns ${ ( branch * 60 ).toFixed( 0 ) } min, a log ${ log.toFixed( 1 ) } h, full ${ full.toFixed( 1 ) } h; ${ beside.toFixed( 1 ) } degrees warmer ${ d.toFixed( 1 ) } m from it` };

}

// ------------------------------------------------------------------ c: a cold night by the fire

/** an agent like the stand-in that does not know a fire warms */
class Unknowing extends StandInAgent {

	choose( p, who ) {

		return super.choose( { ...p, seen: p.seen.map( ( s ) => s.shows?.warms ? { ...s, shows: { ...s.shows, warms: undefined } } : s ) }, who );

	}

}

function storyC( { agent = new StandInAgent(), lit = true, air = NIGHT_AIR, warmless = false } = {} ) {

	const list = [], { sim, b } = builtNear( 'campfire' );
	// (a fault: the kind declares no warmth)
	const kind = buildingKind( 'campfire' ), warms = kind.warms;
	if ( warmless ) delete kind.warms;
	if ( lit ) b.stored = FUEL_MOST;
	for ( const v of sim.state.villagers ) for ( const need of Object.keys( v.needs ) ) sim.setNeed( v.id, need, 100 );
	for ( const v of sim.state.villagers ) v.temperature = COLD_START;
	// (each starts out of the fire's warmth and in sight of it, 10 m and more away: it stands where
	// the first of them woke, with the others beside)
	const { grid } = sim;
	for ( const [ n, v ] of sim.state.villagers.entries() ) {

		let best = - 1, err = Infinity;
		for ( let k = 0; k < grid.open.length; k ++ ) {

			if ( ! grid.open[ k ] || grid.region[ k ] !== grid.main ) continue;
			const e = Math.abs( Math.hypot( grid.centreX( k ) - b.x, grid.centreZ( k ) - b.z ) - ( 10 + n ) );
			if ( e < err ) [ best, err ] = [ k, e ];

		}
		const at = grid.centreOf( best );
		Object.assign( v, { pos: { ...at }, prev: { ...at }, path: null, action: null } );

	}
	sim.agent = agent;
	sim.airOverride = air;
	// the warmest each body got in the night, and who stood in the cold an hour into it (one who
	// does not know the fire warms may come by it later for something else)
	const warmest = new Map(), cold = () => sim.state.villagers.filter( ( v ) => airAt( sim, v.pos ) < BEARABLE.low );
	let early = [];
	for ( let t = 0; t < 10 * HOUR; t ++ ) {

		sim.step( 1 );
		sim.take();
		if ( t === HOUR ) early = cold();
		for ( const v of sim.state.villagers ) warmest.set( v.id, Math.max( warmest.get( v.id ) ?? - Infinity, v.temperature ) );

	}
	if ( warmless ) kind.warms = warms;
	const chilled = sim.state.villagers.filter( ( v ) => statesOf( v ).some( ( s ) => s.id === 'chilled' || s.id === 'cold' ) );
	// by the fire: where the air it adds brings the night within what a body with nothing on bears
	const late = cold(), out = [ ...early.map( ( v ) => `${ v.id } away from it an hour into the night` ), ...late.map( ( v ) => `${ v.id } ${ Math.hypot( v.pos.x - b.x, v.pos.z - b.z ).toFixed( 1 ) } m from it at the end` ) ];
	if ( lit && out.length ) list.push( { check: 'to the fire', text: out.join( ', ' ) } );
	const cool = [ ...warmest ].filter( ( [ , t ] ) => t < CHILLED_BELOW );
	if ( lit && cool.length ) list.push( { check: 'warmed', text: `${ cool.map( ( [ id, t ] ) => `${ id } at ${ t.toFixed( 2 ) } °C at most` ).join( ', ' ) } by the fire` } );
	if ( ! lit && chilled.length !== sim.state.villagers.length ) list.push( { check: 'chilled', text: `without a fire at ${ air } °C only ${ chilled.length } chilled` } );
	return { list, text: lit ? `ten hours at ${ NIGHT_AIR } °C: all three by the fire within the hour and at the end, where the air is ${ Math.min( ...sim.state.villagers.map( ( v ) => airAt( sim, v.pos ) ) ).toFixed( 1 ) } °C and more; each body warmed from ${ COLD_START } to ${ Math.min( ...warmest.values() ).toFixed( 2 ) } °C and more (${ chilled.length } chilled at the end)` : `ten hours at ${ NIGHT_AIR } °C without a fire: all three chilled` };

}

// ------------------------------------------------------------------ d: fed by the stand-in

/** an agent like the stand-in that does not see what a marked building wants */
class Wantless extends StandInAgent {

	choose( p, who ) {

		return super.choose( { ...p, work: p.work.filter( ( w ) => ! w.wants ), can: p.can.map( ( { asked, ...c } ) => c ) }, who );

	}

}

function storyD( { agent = new StandInAgent() } = {} ) {

	const list = [], { sim, b } = builtNear( 'campfire' );
	sim.agent = agent;
	assert.equal( mark( sim, b.id, 'feed' ), null );
	// (played until the mark ends, or a day)
	const events = [];
	let ended;
	for ( let t = 0; t < DAY && ! ended; t ++ ) ended = step( sim, 1, events ).find( ( e ) => e.kind === 'unmarked' && e.place === b.id && e.done );
	const fed = events.filter( ( e ) => e.kind === 'outcome' && e.outcome === 'done' && e.call.args?.action === 'feed' );
	if ( ! ended || ! isRunning( b ) ) list.push( { check: 'fed by hand', text: `${ fed.length } feeds, the mark ${ ended ? 'ended' : 'still there' }, ${ isRunning( b ) ? 'lit' : 'out' }` } );
	return { list, text: `marked empty: ${ fed.map( ( e ) => String( e.result?.value ).replace( / in campfire\d+/, '' ) ).join( '; ' ) }; the mark ended at ${ ended ? ( ended.tick / HOUR ).toFixed( 1 ) + ' h' : 'never' }` };

}

// ------------------------------------------------------------------ e: ten days, the fire kept

/** A new game of the page's world with a chest and a campfire placed near the start. */
function tenDayGame( agent ) {

	const sim = newGame( input, { seed: 1 } );
	sim.agent = agent;
	const v = sim.state.villagers[ 0 ], near = ( x, z ) => Math.hypot( x - v.pos.x, z - v.pos.z );
	placeFirst( sim, 'chest', near );
	const fire = placeFirst( sim, 'campfire', near );
	sim.take();
	return { sim, fire: fire.id };

}

/** The player's part: the fire marked to be fed whenever built, unmarked and low. */
function keep( sim, id ) {

	const b = sim.state.buildings.find( ( x ) => x.id === id );
	if ( b && storedOf( b ) < LOW * FUEL_PER_HOUR && ! isMarked( sim, id, 'feed' ) && markRefusal( sim, id, 'feed' ) === null ) mark( sim, id, 'feed' );

}

function storyE( { agent = () => new StandInAgent(), player = keep } = {} ) {

	const list = [], { sim, fire } = tenDayGame( agent() );
	const events = [];
	let out = 0, longest = 0, built = null, lit = null;
	for ( let t = 1; t <= DAYS * DAY; t ++ ) {

		player( sim, fire );
		sim.step( 1 );
		const now = sim.take();
		events.push( ...now.filter( ( e ) => e.kind !== 'outcome' && e.kind !== 'began' ) );
		const b = sim.state.buildings.find( ( x ) => x.id === fire );
		if ( built === null && now.some( ( e ) => e.kind === 'built' && e.building === fire ) ) built = t;
		if ( lit === null && now.some( ( e ) => e.kind === 'started' && e.building === fire ) ) lit = t;
		// out once lit: from its first start
		if ( lit !== null && ! isRunning( b ) ) longest = Math.max( longest, ++ out );
		else out = 0;

	}
	const died = events.filter( ( e ) => e.kind === 'died' && e.cause !== OLD_AGE ), aged = events.filter( ( e ) => e.kind === 'died' && e.cause === OLD_AGE );
	if ( died.length ) list.push( { check: 'alive', text: died.map( ( e ) => `${ e.who } of ${ e.cause } at day ${ ( e.tick / DAY + 1 ).toFixed( 1 ) }` ).join( ', ' ) } );
	if ( built === null || lit === null || lit > DAY || longest > OUT * HOUR ) list.push( { check: 'kept lit', text: `built ${ built === null ? 'never' : `at ${ ( built / HOUR ).toFixed( 1 ) } h` }, lit ${ lit === null ? 'never' : `at ${ ( lit / HOUR ).toFixed( 1 ) } h` }, out ${ ( longest / HOUR ).toFixed( 1 ) } h at most` } );
	const count = ( kind ) => events.filter( ( e ) => e.kind === kind && e.building === fire ).length;
	return { list, text: `${ DAYS } days: the fire built at ${ built === null ? 'never' : ( built / HOUR ).toFixed( 1 ) + ' h' }, lit ${ count( 'started' ) } times, out ${ count( 'stopped' ) } times, ${ ( longest / HOUR ).toFixed( 1 ) } h at most; ${ died.length } died of anything but old age, ${ aged.length } of old age (a game day is a year), ${ sim.state.villagers.length } alive` };

}

/** e, the same: the same seed twice, and saved at three points and loaded. */
function storyESame( { nudge } = {} ) {

	const list = [], days = 3;
	const play = ( sim, fire, from, to, events ) => {

		for ( let t = from; t < to; t ++ ) {

			keep( sim, fire );
			sim.step( 1 );
			events.push( ...sim.take() );

		}

	};
	const whole = tenDayGame( new StandInAgent() ), wholeEvents = [];
	play( whole.sim, whole.fire, 0, days * DAY, wholeEvents );
	const twice = tenDayGame( new StandInAgent() ), twiceEvents = [];
	play( twice.sim, twice.fire, 0, days * DAY, twiceEvents );
	if ( twice.sim.save() !== whole.sim.save() || JSON.stringify( twiceEvents ) !== JSON.stringify( wholeEvents ) ) list.push( { check: 'same seed', text: 'the same seed played otherwise' } );
	for ( const at of [ 0.5, 1.3, 2.7 ].map( ( d ) => Math.round( d * DAY ) ) ) {

		const { sim, fire } = tenDayGame( new StandInAgent() ), events = [];
		play( sim, fire, 0, at, events );
		const loaded = loadGame( sim.save(), input );
		loaded.agent = new StandInAgent();
		if ( nudge ) nudge( loaded );
		play( loaded, fire, at, days * DAY, events );
		if ( loaded.save() !== whole.sim.save() || JSON.stringify( events ) !== JSON.stringify( wholeEvents ) ) {

			const i = events.findIndex( ( e, k ) => JSON.stringify( e ) !== JSON.stringify( wholeEvents[ k ] ) );
			list.push( { check: 'same', text: `saved at day ${ ( at / DAY + 1 ).toFixed( 1 ) }, it ended otherwise${ i < 0 ? '' : `: ${ JSON.stringify( events[ i ] ) } where the game never saved had ${ JSON.stringify( wholeEvents[ i ] ) }` }` } );

		}

	}
	return { list, text: `${ days } days played twice from one seed, and saved and loaded at three points: each the same, byte for byte` };

}

// ------------------------------------------------------------------ the stories

for ( const [ story, tell ] of [ [ 'a', storyA ], [ 'b', storyB ], [ 'c', storyC ], [ 'c unlit', () => storyC( { lit: false } ) ], [ 'd', storyD ], [ 'e', storyE ], [ 'e same', storyESame ] ] ) {

	const result = tell();
	kept( story, result.list );
	console.log( `${ story }: ${ result.text }` );

}

// ------------------------------------------------------------------ planted faults

if ( FAULTS_TOO ) {

	caught( 'a', 'built empty', storyA( { fault: { lit: true } } ).list );
	caught( 'a', 'shows', storyA( { fault: { shown: true } } ).list );
	caught( 'a', 'fed', storyA( { fault: { leak: true } } ).list );
	caught( 'a', 'full', storyA( { fault: { open: true } } ).list );
	caught( 'a', 'warms', storyA( { fault: { warm: true } } ).list );
	caught( 'a', 'uses', storyA( { fault: { slow: true } } ).list );
	caught( 'a', 'stops', storyA( { fault: { restart: true } } ).list );
	caught( 'a', 'mark ends', storyA( { fault: { stuck: true } } ).list );
	caught( 'a', 'not for marking', storyA( { fault: { markable: true } } ).list );
	caught( 'b', 'burns', storyB( { fault: { fast: true } } ).list );
	caught( 'b', 'beside', storyB( { fault: { cold: true } } ).list );
	caught( 'c', 'to the fire', storyC( { agent: new Unknowing() } ).list );
	caught( 'c', 'warmed', storyC( { warmless: true } ).list );
	caught( 'c unlit', 'chilled', storyC( { lit: false, air: BEARABLE.low + 5 } ).list );
	caught( 'd', 'fed by hand', storyD( { agent: new Wantless() } ).list );
	caught( 'e', 'kept lit', storyE( { player: () => {} } ).list );
	caught( 'e', 'alive', storyE( { agent: () => without( ( c ) => c.does === 'consume' ) } ).list );
	// (the loaded game's agent answers nothing once, so that islander is asked again a game minute
	// later, then chooses as before: the game, not its save, differs)
	caught( 'e same', 'same', storyESame( { nudge: ( sim ) => {

		const agent = sim.agent;
		let once = true;
		sim.agent = { choose: ( p, who ) => once ? ( once = false, { id: 'unload nothing' } ) : agent.choose( p, who ) };

	} } ).list );
	console.log( `planted faults: each caught by its own expectation (${ planted.join( ', ' ) })` );

}

console.log( `verify-supply: all checks passed (${ assertions() } assertions)` );
