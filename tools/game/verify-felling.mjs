// Checks felling, the stone axe and the bed as stories played by the stand-in.
//
// It plays the simulation headless in node, three islanders thought for by the stand-in agent
// (packages/game/sim/standin.ts), and judges what happens against what was written down before:
// the ways of taking that need a tool and break it (packages/game/sim/resources.ts, content/fell.ts),
// making by hand (content/craft.ts), the tool a mark needs in the work known to everyone (work.ts),
// a felled tree growing back through its sizes, how many axes the islanders get for the marks, and
// the bed (content/bed.ts) with the stand-in's earlier rising from one. Run it after a change to any
// of them, or to the stand-in; it is part of `npm run check`, on the page's world and on seed 2
// small. Gathering, marks, sites and nights on the ground: tools/game/verify-gathering.mjs.
//
// Usage:
//   node tools/game/verify-felling.mjs [--world 2:small]
//
// Options:
//   --world SEED:SIZE   play the island's stories (a, a chests, b, e, f, g) on this world instead,
//                       and nothing else; by default every story and the planted faults run on the
//                       page's world (seed 1 medium). A story the island cannot play (too few pines
//                       in reach, or too little wood for a bed) says so and passes. One world a
//                       process, a few seconds to build it.
//
// The stories and what each expects, written before they were run (a story's failure names the
// expectation it broke):
// a. From nothing on the shore: a bed placed, and the pines and the clumps nearest it that give its
//    logs and culms between them marked; nothing in any chest, no chest. Within two days an axe
//    is made by hand from a branch and a stone (axe), the pine felled and culms taken (felled), the
//    bed built (bed), and the first night after it is built someone sleeps in it (asleep in it). The
//    logs and culms not built in lie in piles, none carried at a day's end and none in a chest
//    (heavy stays). No more axes are made than the marks or the islanders, whichever are fewer,
//    and those that break (axes). Over the ten days nobody is
//    critical and nobody loops (as verify-gathering's: a refused call repeated, walks with nothing
//    done between, what was taken put back), and the bed is slept in every night from its first.
//    Again with two chests built beside the bed, so that the work, the drinks kept in the bag and the
//    chests' stock compete for the day: the same holds (a chests).
// b. Nothing marked: a bed placed and two days played. No tree or clump is felled, no axe is made
//    (unmarked stay), and the site still lacks all its logs and culms, shown in the work known to
//    everyone (waits); nobody critical, no loop.
// c. The axe breaks about as often as said: a way of the check's own that takes a unit a tick with
//    the pine's chance of breaking its tool, taken unit by unit with a new axe each time one breaks,
//    on seeds 1 to 5: the units an axe lasted average within a fifth of 1 / that chance (about ten
//    trees). Each break spends the axe from the bag and is an event, with the outcome saying so
//    (breaks).
// d. Regrowth of a pine felled by hand: nothing to fell at once; back as a sapling of the first size
//    after a regrowth period, each next size after another, grown after the last, the view handed
//    each size; a sapling refuses `fell` (regrow). A game saved and loaded while it grows ends the
//    same as one never saved (same). A body, a pile or a building's site on its ground at the
//    sapling's time keeps it from standing until the ground is clear, nothing ever under it (never
//    under). A clump's culm comes back after its own period (regrow).
// e. Sharing the axes: as many are got as there are marks needing one that nobody is on and people
//    to use them, nobody else picking up a thing for them. Each played two days, nobody critical,
//    no loop:
//    - one mark (a pine), nothing else: one axe made (axes), the pine felled (felled), and nobody
//      but its maker gathers or takes a branch or a stone (nobody else);
//    - two marks (two pines): two axes made by two islanders who fell them, the third making and
//      felling nothing (axes, felled, nobody else);
//    - three marks (the three pines nearest the start of four logs or more, each some two hours'
//      felling) and a chest built holding an axe: two axes made, three islanders felling (axes,
//      felled);
//    - an axe broken in the middle of a clump (the clump nearest the start with four culms or more
//      marked alone, the feller's axe taken from its bag after its second culm): one more axe made,
//      two in all, and the clump felled (axes, felled);
//    - the maker hungry midway (one pine marked, its maker's satiety set to 40 as it first carries
//      what the axe is made of): one axe made in all, the pine felled (axes, felled);
//    - night midway (one pine marked at 19:40 of the first day): one axe made in all, the pine
//      felled by the second day's end (axes, felled).
// f. No stone on hand: every outcrop emptied, a pine marked, two days. No axe is made, the mark
//    stays (unmarked stay keeps its trees whole: here, the pine), nobody critical, no loop; and
//    nobody gathers a branch for an axe it cannot make (for nothing).
// g. A site short of one of its kinds: a bed placed and only the clumps nearest it that give its
//    culms marked, two days. Its culms are brought though nothing gives its logs, for which it
//    still waits (brought); nobody critical, no loop.
//
// Planted faults: each expectation is shown to fail. The story is played again with one fault made by
// hand or an agent that breaks it (an agent that never drinks, one that never makes anything, one that never sleeps in a
// bed, one that keeps logs in its bag, one that repeats a refused craft, one that believes in a pile
// of stone it cannot find, one blind to the others, one that sees nobody in sight, one that knows
// only the first mark needing an axe, one that never finds an axe in a chest, axes lost from bags
// without breaking, a pine taken by hand while unmarked, a way that breaks its tool twice as often,
// an axe kept after it broke, a size step skipped, a loaded game's generator nudged, a sapling
// stood under a pile, one that sees only the first kind a site lacks), and must be reported by its
// own expectation, or the tool fails.
//
// Output: on stdout a line per story and world with what it measured, a line for the planted faults,
// then `verify-felling: all checks passed` with the count of assertions. A broken expectation prints
// the story, the world and what broke on stderr.
//
// GPU lock and browser: neither. Cost: some 60 s on the default world, CPU only (Node 22.18+ strips
// the imported TypeScript); some 20 s for each world named.
//
// Exit codes: 0 every expectation holds; 1 one failed or an error; 2 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { newGame, loadGame } from '../../packages/game/sim/Sim.ts';
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { buildingKind, register, yieldOf } from '../../packages/game/sim/registry.ts';
import { reachable } from '../../packages/game/sim/resources.ts';
import { act } from '../../packages/game/sim/agent.ts';
import { mark } from '../../packages/game/sim/marks.ts';
import { BED_CULMS, BED_LOGS } from '../../packages/game/sim/content/bed.ts';
import { CULM_REGROW, PINE_REGROW, PINE_SIZES, lengthsOf, logsOf } from '../../packages/game/sim/content/fell.ts';
import { SECONDS_PER_GAME_DAY } from '../../packages/game/sim/types.ts';
import { OLD_AGE } from '../../packages/game/sim/health.ts';
import { HOUR, placeFirst, run, supply, worldInput } from './game-steps.mjs';

const DAY = SECONDS_PER_GAME_DAY;
const USAGE = 'usage: node tools/game/verify-felling.mjs [--world 2:small] (see the header)';
/** a call refused this many times in a row by one islander is a loop, and so are this many walks in
 * a row with nothing done between them (verify-gathering's) */
const LOOP = 3, WANDER = 6;
/** the days the stories play: the work done within DAYS, the long story's nights within NIGHTS */
const DAYS = 2, NIGHTS = 10;
/** units taken a seed in the breaking story, the seeds, and the share of the mean it may be off */
const UNITS = 800, SEEDS = [ 1, 2, 3, 4, 5 ], WITHIN = 0.2;

// content of the check's own: chips cut from a palm a tick each with the pine's chance of breaking
// the axe (on a kind nothing else takes from, and only where marked), and the same at twice the
// chance for its fault
const FELL = yieldOf( 'pine', 'fell' );
register( {
	items: [ { id: 'chip', weight: 0.001, uses: {} } ],
	yields: [
		{ id: 'chop', of: 'palm', item: 'chip', each: 1, work: 1, ability: 'strength', tool: 'axe', breaks: FELL.breaks, own: false, from: 'bears', most: 1e9, regrow: 1e9 },
		{ id: 'hack', of: 'palm', item: 'chip', each: 1, work: 1, ability: 'strength', tool: 'axe', breaks: 2 * FELL.breaks, own: false, from: 'bears', most: 1e9, regrow: 1e9 },
	],
} );
/** what an axe is made of */
const MATERIALS = [ 'branch', 'stone' ];

let world = null;
for ( let i = 2; i < process.argv.length; i ++ ) {

	const arg = process.argv[ i ], value = process.argv[ ++ i ] ?? '';
	const [ seed, size ] = value.split( ':' );
	if ( arg !== '--world' || world || ! ( Number.isInteger( Number( seed ) ) && Number( seed ) > 0 ) || ! [ 'small', 'medium', 'large' ].includes( size ) ) {

		console.error( `verify-felling: bad option ${ arg } ${ value }\n${ USAGE }` );
		process.exit( 2 );

	}
	world = { name: `${ seed } ${ size }`, seed: Number( seed ), size };

}
// the world played: the one named, else the page's (the fixture's, built on import)
const input = world ? worldInput( world.seed, world.size ) : ( await import( './game-fixture.mjs' ) ).input;
const name = world ? world.name : '1 medium';

// ------------------------------------------------------------------ playing and judging

/** A new game of the world's three islanders, the stand-in (or `agent`) thinking for them. */
function game( agent = new StandInAgent() ) {

	const sim = newGame( input, { seed: 1 } );
	sim.agent = agent;
	return sim;

}

/** Plays `seconds` of a game a tick at a time; `fault( sim, t )` may break something by hand after a
 * tick. Returns its events. */
function play( sim, seconds, { fault = null, events = [] } = {} ) {

	for ( let t = 1; t <= seconds; t ++ ) {

		sim.step( 1 );
		events.push( ...sim.take() );
		if ( fault ) fault( sim, t );

	}
	return events;

}

/** The items of a kind in bags, buildings and piles. */
function heldIn( sim ) {

	const sum = ( list, item ) => list.reduce( ( n, h ) => n + ( h[ item ] ?? 0 ), 0 );
	return ( item ) => ( {
		bags: sum( sim.state.villagers.map( ( v ) => v.bag ), item ),
		chests: sum( sim.state.buildings.filter( ( b ) => b.kind === 'chest' ).map( ( b ) => b.items ), item ),
		piles: sum( sim.state.piles.map( ( p ) => p.items ), item ),
	} );

}

/** The expectations every story keeps: nobody critical, no loop (as verify-gathering's). */
function always( events ) {

	const found = [];
	const need = events.find( ( e ) => e.kind === 'need' );
	if ( need ) found.push( { check: 'critical', text: `${ need.who }'s ${ need.need } at its line at ${ ( need.tick / HOUR ).toFixed( 1 ) } h` } );
	const died = events.find( ( e ) => e.kind === 'died' && e.cause !== OLD_AGE );
	if ( died ) found.push( { check: 'critical', text: `${ died.who } died of ${ died.cause } at ${ ( died.tick / HOUR ).toFixed( 1 ) } h` } );
	const last = new Map();
	for ( const e of events ) {

		if ( e.kind !== 'outcome' ) continue;
		const call = JSON.stringify( e.call ), was = last.get( e.who ) ?? { call: '', refused: 0, took: null, walks: 0 };
		const refused = e.outcome === 'refused' ? ( was.call === call ? was.refused + 1 : 1 ) : 0;
		if ( refused === LOOP ) found.push( { check: 'loop', text: `${ e.who } refused ${ LOOP } times: ${ call }` } );
		const walks = e.call.tool === 'go' ? was.walks + 1 : e.call.tool === 'say' ? was.walks : 0;
		if ( walks === WANDER ) found.push( { check: 'loop', text: `${ e.who } walked ${ WANDER } times in a row with nothing done, the last to ${ e.call.args?.place } at ${ ( e.tick / HOUR ).toFixed( 1 ) } h` } );
		const a = e.call.args ?? {};
		if ( e.outcome === 'done' && e.call.tool === 'do' && a.action === 'put' && was.took && was.took.place === a.place && was.took.item === a.item ) found.push( { check: 'loop', text: `${ e.who } put back the ${ a.item } it took at ${ a.place }` } );
		const took = e.outcome === 'done' && e.call.tool === 'do' && a.action === 'take' ? { place: a.place, item: a.item } : e.outcome === 'done' ? null : was.took;
		last.set( e.who, { call, refused, took, walks } );

	}
	return found;

}

/** No more axes made than `most` and those that broke. */
function axesWithin( events, most ) {

	const made = events.filter( ( e ) => e.kind === 'outcome' && e.outcome === 'done' && e.call.args?.action === 'craft' ).length;
	const broke = events.filter( ( e ) => e.kind === 'broke' ).length;
	return { made, broke, ok: made <= broke + most };

}

const found = ( list, check ) => list.some( ( f ) => f.check === check );
function kept( story, list ) {

	for ( const f of list ) console.error( `verify-felling: ${ story } on ${ name }: ${ f.check }: ${ f.text }` );
	assert.deepEqual( list.map( ( f ) => f.check ), [], `${ story } on ${ name }: every expectation holds` );

}
const planted = [];
function caught( story, check, list ) {

	assert.ok( found( list, check ), `the planted fault for "${ story }: ${ check }" fails it (found: ${ list.map( ( f ) => `${ f.check }: ${ f.text }` ).join( '; ' ) || 'nothing' })` );
	planted.push( `${ story } ${ check }` );

}

const hourOf = ( sim, tick ) => ( sim.state.systems.clock.startHour + tick / HOUR ) % 24;
const at = ( sim, tick ) => `day ${ Math.floor( ( sim.state.systems.clock.startHour * HOUR + tick ) / DAY ) + 1} ${ hourOf( sim, tick ).toFixed( 1 ) } h`;

/** The reachable pines or clumps that give at least `least` logs or culms, nearest a point first. */
function nearest( sim, kind, p, least = 1 ) {

	const y = yieldOf( kind, 'fell' );
	return sim.resources.list
		.filter( ( r ) => r.kind === kind && reachable( sim, r ) && sim.resources.available( r, y ) * ( kind === 'pine' ? logsOf( r.size ) : lengthsOf( r.size ) ) >= least )
		.sort( ( a, b ) => Math.hypot( a.x - p.x, a.z - p.z ) - Math.hypot( b.x - p.x, b.z - p.z ) || ( a.id < b.id ? - 1 : 1 ) );

}

/** The nearest pines or clumps to a point that give `need` logs or culms between them, at least
 * `least` of them; null where the island's reachable ones give fewer. */
function enough( sim, kind, p, need, least = 1 ) {

	const y = yieldOf( kind, 'fell' ), list = [];
	let total = 0;
	for ( const r of nearest( sim, kind, p ) ) {

		if ( total >= need && list.length >= least ) break;
		list.push( r );
		total += sim.resources.available( r, y ) * ( kind === 'pine' ? logsOf( r.size ) : lengthsOf( r.size ) );

	}
	return total >= need && list.length >= least ? list : null;

}

// ------------------------------------------------------------------ a: from nothing to a bed slept in

function storyA( { agent, fault, days = NIGHTS, chests = 0 } = {} ) {

	const sim = game( agent );
	const bed = placeFirst( sim, 'bed' );
	// (chests built beside it: placed, and their work done with their branches in them)
	for ( let n = 0; n < chests; n ++ ) {

		const { id } = placeFirst( sim );
		sim.state.buildings.find( ( b ) => b.id === id ).worked = buildingKind( 'chest' ).work;

	}
	const pines = enough( sim, 'pine', bed, BED_LOGS ), clumps = enough( sim, 'bamboo', bed, BED_CULMS );
	if ( ! pines || ! clumps ) return { list: [], text: `the island's pines or clumps give fewer than the bed's ${ BED_LOGS } logs and ${ BED_CULMS } culms` };
	for ( const r of [ ...pines, ...clumps ] ) assert.equal( mark( sim, r.id ), null );
	const list = [], events = [], people = sim.state.villagers.length;
	const heavy = [];
	const held = heldIn( sim );
	for ( let d = 0; d < days; d ++ ) {

		play( sim, DAY, { fault, events } );
		for ( const item of [ 'log', 'culm' ] ) {

			const h = held( item );
			if ( h.bags > 0 || h.chests > 0 ) heavy.push( `day ${ d + 1 }: ${ item } ${ JSON.stringify( h ) }` );

		}

	}
	list.push( ...always( events ) );
	const by = DAYS * DAY;
	const made = events.find( ( e ) => e.kind === 'outcome' && e.outcome === 'done' && e.call.args?.action === 'craft' );
	if ( ! made || made.tick > by ) list.push( { check: 'axe', text: made ? `made at ${ at( sim, made.tick ) }` : 'no axe made' } );
	// (the last of the marked pines and clumps first felled from)
	const last = ( rs ) => {

		const firsts = rs.map( ( r ) => events.find( ( e ) => e.kind === 'gathered' && e.place === r.id ) );
		return firsts.some( ( e ) => ! e ) ? undefined : firsts.reduce( ( a, e ) => e.tick > a.tick ? e : a );

	};
	const felled = last( pines ), culms = last( clumps );
	if ( ! felled || felled.tick > by || ! culms || culms.tick > by ) list.push( { check: 'felled', text: `the pines ${ felled ? at( sim, felled.tick ) : 'not all' }, the clumps ${ culms ? at( sim, culms.tick ) : 'not all' }` } );
	const built = events.find( ( e ) => e.kind === 'built' && e.building === bed.id );
	if ( ! built || built.tick > by ) list.push( { check: 'bed', text: built ? `built at ${ at( sim, built.tick ) }` : `not built; it holds ${ JSON.stringify( sim.state.buildings.find( ( b ) => b.id === bed.id ).items ) }` } );
	if ( heavy.length ) list.push( { check: 'heavy stays', text: heavy.join( '; ' ) } );
	const most = Math.min( pines.length + clumps.length, people );
	const axes = axesWithin( events, most );
	if ( ! axes.ok ) list.push( { check: 'axes', text: `${ axes.made } made, ${ axes.broke } broke, at most ${ most } wanted` } );
	// the nights in the bed: from the first after it was built, someone sleeps in it each night
	const inBed = events.filter( ( e ) => e.kind === 'began' && e.call?.args?.action === 'sleep' && e.call.args.place === bed.id );
	let nights = 0;
	const missed = [];
	if ( built ) {

		for ( let n = 0; n < days; n ++ ) {

			// the night from 20:00 of day n + 1 to the morning
			const from = n * DAY + ( 20 - sim.state.systems.clock.startHour ) * HOUR, to = from + 10 * HOUR;
			if ( from < built.tick ) continue;
			if ( inBed.some( ( e ) => e.tick >= from && e.tick < to ) ) nights ++;
			else missed.push( n + 1 );

		}
		if ( missed.length || nights === 0 ) list.push( { check: 'asleep in it', text: `slept in on ${ nights } nights; not on the nights of day ${ missed.join( ', ' ) || 'none after it was built' }` } );

	}
	const sleepers = [ ...new Set( inBed.map( ( e ) => e.who ) ) ];
	return { list, sim, events, text: `axe ${ made ? at( sim, made.tick ) : 'never' }, ${ pines.length } pines (${ pines.map( ( r ) => logsOf( r.size ) ).join( ' + ' ) } logs) by ${ felled ? at( sim, felled.tick ) : 'never' }, ${ clumps.length } clumps by ${ culms ? at( sim, culms.tick ) : 'never' }, bed ${ built ? at( sim, built.tick ) : 'never' }, slept in on ${ nights } nights by ${ sleepers.join( ', ' ) || 'nobody' }; ${ axes.made } axes made, ${ axes.broke } broke` };

}

// ------------------------------------------------------------------ b: nothing marked

function storyB( { fault } = {} ) {

	const sim = game();
	const bed = placeFirst( sim, 'bed' );
	const trees = sim.resources.list.filter( ( r ) => r.kind === 'pine' || r.kind === 'bamboo' );
	const events = play( sim, DAYS * DAY, { fault } );
	const list = always( events );
	const taken = trees.filter( ( r ) => sim.resources.amounts[ r.id ] !== undefined );
	const fells = events.filter( ( e ) => e.kind === 'began' && e.call?.args?.action === 'fell' ).length;
	const made = events.filter( ( e ) => e.kind === 'outcome' && e.call.args?.action === 'craft' && e.outcome === 'done' ).length;
	if ( taken.length || fells || made ) list.push( { check: 'unmarked stay', text: `${ taken.length } trees taken from (${ taken.slice( 0, 3 ).map( ( r ) => r.id ).join( ', ' ) }), ${ fells } fells begun, ${ made } axes made` } );
	const site = sim.state.buildings.find( ( b ) => b.id === bed.id );
	const needs = Object.fromEntries( Object.entries( { log: BED_LOGS, culm: BED_CULMS } ).map( ( [ k, n ] ) => [ k, n - ( site.items[ k ] ?? 0 ) ] ) );
	if ( needs.log !== BED_LOGS || needs.culm !== BED_CULMS ) list.push( { check: 'waits', text: `the site holds ${ JSON.stringify( site.items ) }` } );
	return { list, text: `${ trees.length } pines and clumps, none taken; the bed's site waits for ${ BED_LOGS } logs and ${ BED_CULMS } culms` };

}

// ------------------------------------------------------------------ g: one kind of two

function storyG( { agent } = {} ) {

	const sim = game( agent );
	const bed = placeFirst( sim, 'bed' ), clumps = enough( sim, 'bamboo', bed, BED_CULMS );
	if ( ! clumps ) return { list: [], text: 'too few culms in reach: not played' };
	for ( const r of clumps ) assert.equal( mark( sim, r.id, 'fell' ), null );
	const list = always( play( sim, DAYS * DAY ) );
	const items = sim.state.buildings.find( ( b ) => b.id === bed.id ).items;
	if ( ( items.culm ?? 0 ) !== BED_CULMS || ( items.log ?? 0 ) !== 0 ) list.push( { check: 'brought', text: `the site holds ${ JSON.stringify( items ) }` } );
	return { list, text: `the bed's site holds its ${ BED_CULMS } culms and waits for ${ BED_LOGS } logs` };

}

// ------------------------------------------------------------------ c: how often the axe breaks

function storyC( { way = 'chop', keep = false } = {} ) {

	const list = [], lasted = [];
	for ( const seed of SEEDS ) {

		const sim = newGame( input, { seed } );
		const v = sim.state.villagers[ 0 ];
		const pine = sim.resources.list.filter( ( r ) => r.kind === 'palm' && reachable( sim, r ) ).sort( ( a, b ) => Math.hypot( a.x - v.pos.x, a.z - v.pos.z ) - Math.hypot( b.x - v.pos.x, b.z - v.pos.z ) )[ 0 ];
		assert.equal( mark( sim, pine.id, way ), null );
		assert.equal( run( sim, { tool: 'go', args: { place: pine.id } } ).ok, true );
		sim.take();
		v.bag = { axe: 1 };
		let units = 0;
		for ( let u = 0; u < UNITS; u ++ ) {

			for ( const need of Object.keys( v.needs ) ) sim.setNeed( v.id, need, 100 );
			const result = run( sim, { tool: 'do', args: { action: way, place: pine.id, count: 1 } } );
			units ++;
			const broke = sim.take().filter( ( e ) => e.kind === 'broke' );
			if ( broke.length ) {

				if ( keep ) v.bag.axe = 1;
				if ( v.bag.axe || broke[ 0 ].who !== v.id || broke[ 0 ].item !== 'axe' || ! String( result.value ).endsWith( 'the axe broke' ) ) list.push( { check: 'breaks', text: `a break left ${ v.bag.axe ?? 0 } axes in the bag, said "${ result.value }"` } );
				lasted.push( units );
				units = 0;
				v.bag = { axe: 1 };

			}
			v.bag.chip = 0;

		}

	}
	const mean = lasted.reduce( ( a, b ) => a + b, 0 ) / Math.max( 1, lasted.length ), want = 1 / FELL.breaks;
	if ( Math.abs( mean - want ) > WITHIN * want ) list.push( { check: 'breaks', text: `an axe lasted ${ mean.toFixed( 2 ) } units on average, ${ want } said` } );
	return { list, text: `${ lasted.length } axes broke in ${ UNITS * SEEDS.length } units over seeds ${ SEEDS.join( ', ' ) }: ${ mean.toFixed( 2 ) } units each, ${ want } said` };

}

// ------------------------------------------------------------------ d: a felled pine grows back

/** whether a body, a pile or a building stands on blocked ground */
function under( sim ) {

	const blocked = ( x, z ) => ! sim.grid.openAt( x, z );
	return sim.state.villagers.some( ( v ) => blocked( v.pos.x, v.pos.z ) ) || sim.state.piles.some( ( p ) => blocked( p.x, p.z ) );

}

/** A pine felled by the first islander with an axe, the others standing by: the game, the pine,
 * the felling's tick. */
function felledPine() {

	const sim = newGame( input, { seed: 1 } );
	// (none of them dies of old age while it grows)
	for ( const u of sim.state.villagers ) u.lifespan = 1000;
	const v = sim.state.villagers[ 0 ];
	const pine = nearest( sim, 'pine', v.pos )[ 0 ];
	assert.equal( mark( sim, pine.id ), null );
	assert.equal( run( sim, { tool: 'go', args: { place: pine.id } } ).ok, true );
	v.bag = { axe: 1 };
	for ( const need of Object.keys( v.needs ) ) sim.setNeed( v.id, need, 100 );
	const felled = run( sim, { tool: 'do', args: { action: 'fell', place: pine.id } } );
	assert.equal( felled.ok, true, `the pine is felled (${ JSON.stringify( felled ) })` );
	sim.take();
	return { sim, v, pine, tick: sim.state.systems.clock.tick };

}

/** Keeps the islanders fed and rested while the game steps `n` ticks, an hour at a time. */
function wait( sim, _v, n, each = () => {} ) {

	for ( let done = 0; done < n; ) {

		const step = Math.min( HOUR, n - done );
		for ( const u of sim.state.villagers ) for ( const need of Object.keys( u.needs ) ) sim.setNeed( u.id, need, 100 );
		sim.step( step );
		done += step;
		each( sim );

	}
	sim.take();

}

function storyD( { skip, nudge, stood } = {} ) {

	const list = [], text = [];
	// the sizes, each after its period, and a sapling refusing the axe
	{

		const { sim, v, pine, tick } = felledPine();
		const y = FELL, sizes = [];
		const expect = ( want, label ) => {

			const size = sim.resources.amounts[ pine.id ]?.size, shown = sim.resources.sizeAll()[ pine.id ];
			if ( size !== want || shown !== want ) list.push( { check: 'regrow', text: `${ label }: size ${ size }, shown ${ shown }, ${ want } expected` } );

		};
		if ( sim.resources.available( pine, y ) !== 0 ) list.push( { check: 'regrow', text: 'something to fell at once' } );
		for ( let n = 0; n < PINE_SIZES.length; n ++ ) {

			wait( sim, v, tick + ( n + 1 ) * PINE_REGROW - 1 - sim.state.systems.clock.tick );
			if ( n === 0 && sim.resources.left( pine.id ) !== 0 ) list.push( { check: 'regrow', text: 'a sapling before its time' } );
			sim.step( 1 );
			expect( PINE_SIZES[ n ], `after ${ n + 1 } periods` );
			if ( skip && n === 0 ) delete sim.resources.amounts[ pine.id ].size;
			sizes.push( sim.resources.amounts[ pine.id ]?.size );
			if ( sim.resources.available( pine, y ) !== 0 ) list.push( { check: 'regrow', text: `fellable at size ${ sim.resources.amounts[ pine.id ]?.size }` } );
			if ( n === 0 ) {

				// a sapling refuses the axe
				v.pos = { ...v.pos };
				const r = act( sim, v.id, [ { tool: 'do', args: { action: 'fell', place: pine.id } } ] )[ 0 ];
				if ( r.ok ) list.push( { check: 'regrow', text: 'a sapling was felled' } );
				v.action = null;
				sim.take();

			}

		}
		wait( sim, v, tick + ( PINE_SIZES.length + 1 ) * PINE_REGROW - sim.state.systems.clock.tick );
		if ( sim.resources.amounts[ pine.id ] !== undefined || sim.resources.available( pine, y ) !== 1 || pine.id in sim.resources.sizeAll() ) list.push( { check: 'regrow', text: `not grown after ${ PINE_SIZES.length + 1 } periods: ${ JSON.stringify( sim.resources.amounts[ pine.id ] ) }` } );
		text.push( `a felled pine came back at ${ sizes.join( ', ' ) } a period apart and was grown after ${ ( ( PINE_SIZES.length + 1 ) * PINE_REGROW / DAY ).toFixed( 0 ) } days` );

	}
	// saved and loaded while it grows: the same as never saved
	{

		const { sim, v, tick } = felledPine();
		wait( sim, v, tick + 2 * PINE_REGROW + HOUR - sim.state.systems.clock.tick );
		const loaded = loadGame( sim.save(), input );
		if ( nudge ) nudge( loaded );
		const lv = loaded.state.villagers[ 0 ];
		wait( sim, v, 2 * PINE_REGROW );
		wait( loaded, lv, 2 * PINE_REGROW );
		if ( loaded.save() !== sim.save() ) list.push( { check: 'same', text: 'saved while growing, it ended otherwise' } );
		text.push( 'saved at the second size, the same as never saved' );

	}
	// a body, a pile and a building's site on its ground at the sapling's time
	for ( const what of [ 'a body', 'a pile', 'a site' ] ) {

		const { sim, v, pine, tick } = felledPine();
		const block = pine.blocks[ 0 ], cell = sim.grid.centreOf( sim.grid.indexAt( block.x, block.z ) );
		const reach = { ...v.pos };
		wait( sim, v, tick + PINE_REGROW - HOUR - sim.state.systems.clock.tick );
		if ( what === 'a body' ) act( sim, v.id, [ { tool: 'wait', args: { seconds: 4 * HOUR } } ] );
		if ( what === 'a body' ) v.pos = { ...cell }, v.prev = { ...cell };
		if ( what === 'a pile' ) {

			v.pos = { ...cell };
			v.prev = { ...cell };
			v.bag = { stone: 1 };
			assert.equal( run( sim, { tool: 'do', args: { action: 'put', place: 'ground', item: 'stone' } } ).ok, true );
			v.pos = { ...reach };
			v.prev = { ...reach };

		}
		if ( what === 'a site' ) assert.equal( sim.placeBlueprint( 'chest', cell.x, cell.z ), null, 'a chest placed on the felled pine\'s ground' );
		let stoodUnder = false;
		wait( sim, v, 2 * HOUR, ( s ) => {

			if ( stood ) stood( s, pine );
			if ( under( s ) ) stoodUnder = true;

		} );
		if ( stoodUnder || sim.resources.left( pine.id ) !== 0 ) list.push( { check: 'never under', text: `it stood with ${ what } on its ground` } );
		// the ground cleared: it stands
		if ( what === 'a body' ) v.action = null, v.pos = { ...reach }, v.prev = { ...reach };
		if ( what === 'a pile' ) sim.state.piles = sim.state.piles.filter( ( p ) => sim.grid.indexAt( p.x, p.z ) !== sim.grid.indexAt( cell.x, cell.z ) ), sim.reground();
		if ( what === 'a site' ) sim.state.buildings.pop(), sim.reground();
		wait( sim, v, HOUR );
		if ( sim.resources.left( pine.id ) !== 1 ) list.push( { check: 'never under', text: `it did not stand once ${ what } was gone` } );

	}
	text.push( 'a body, a pile and a site on its ground each kept it waiting, standing once clear' );
	// a clump's culm comes back after its period
	{

		const sim = newGame( input, { seed: 1 } );
		const v = sim.state.villagers[ 0 ];
		const clump = nearest( sim, 'bamboo', v.pos )[ 0 ];
		const y = yieldOf( 'bamboo', 'fell' );
		assert.equal( mark( sim, clump.id ), null );
		assert.equal( run( sim, { tool: 'go', args: { place: clump.id } } ).ok, true );
		v.bag = { axe: 1 };
		const before = sim.resources.available( clump, y );
		assert.equal( run( sim, { tool: 'do', args: { action: 'fell', place: clump.id } } ).ok, true );
		const tick = sim.state.systems.clock.tick;
		if ( sim.resources.available( clump, y ) !== before - 1 ) list.push( { check: 'regrow', text: `a culm felled left ${ sim.resources.available( clump, y ) } of ${ before }` } );
		v.pos = { ...v.pos };
		wait( sim, v, tick + CULM_REGROW - sim.state.systems.clock.tick );
		if ( sim.resources.available( clump, y ) !== before ) list.push( { check: 'regrow', text: `a culm not back after its period: ${ sim.resources.available( clump, y ) } of ${ before }` } );
		text.push( `a clump's culm back after ${ ( CULM_REGROW / HOUR ).toFixed( 0 ) } h` );

	}
	return { list, text: text.join( '; ' ) };

}

// ------------------------------------------------------------------ e: sharing the axes

/** The axes made, by whom; who felled; and who other than the makers gathered or took what an axe
 * is made of. */
function shares( events ) {

	const made = events.filter( ( e ) => e.kind === 'outcome' && e.outcome === 'done' && e.call.args?.action === 'craft' ).map( ( e ) => e.who );
	const fellers = [ ...new Set( events.filter( ( e ) => e.kind === 'gathered' && e.action === 'fell' ).map( ( e ) => e.who ) ) ].sort();
	const pickers = [ ...new Set( events.filter( ( e ) => ( e.kind === 'gathered' && MATERIALS.includes( e.item ) ) || ( e.kind === 'outcome' && e.outcome === 'done' && e.call.args?.action === 'take' && MATERIALS.includes( e.call.args.item ) ) ).map( ( e ) => e.who ) ) ];
	return { made, fellers, others: pickers.filter( ( id ) => ! made.includes( id ) ) };

}

/** A built chest holding an axe (the agent left out meanwhile). */
function chestWithAxe( sim ) {

	const thinker = sim.agent;
	sim.agent = null;
	const chest = placeFirst( sim );
	supply( sim, chest.id );
	assert.equal( run( sim, { tool: 'go', args: { place: chest.id } } ).ok, true );
	assert.deepEqual( run( sim, { tool: 'do', args: { action: 'build' } } ), { ok: true, value: `built ${ chest.id }` } );
	sim.state.buildings.find( ( b ) => b.id === chest.id ).items.axe = 1;
	sim.take();
	sim.agent = thinker;

}

const SHARES = [ 'one mark', 'two marks', 'three marks', 'broken', 'hungry', 'night' ];

function storyE( kind, { agent } = {} ) {

	const sim = game( agent );
	const start = sim.state.villagers[ 0 ].pos;
	let marked = [], fault = null, expect;
	const fellAt = ( list ) => {

		for ( const r of list ) assert.equal( mark( sim, r.id ), null );
		marked = list;

	};
	if ( kind === 'one mark' || kind === 'hungry' ) {

		const pine = nearest( sim, 'pine', start )[ 0 ];
		if ( ! pine ) return { list: [], text: 'no pine the islanders can reach' };
		fellAt( [ pine ] );
		expect = { made: 1, fellers: 1 };
		if ( kind === 'hungry' ) {

			let done = false;
			fault = ( s ) => {

				const v = ! done && s.state.villagers.find( ( u ) => MATERIALS.some( ( m ) => u.bag[ m ] ) );
				if ( v ) {

					s.setNeed( v.id, 'satiety', 40 );
					done = true;

				}

			};

		}

	} else if ( kind === 'two marks' ) {

		const pines = nearest( sim, 'pine', start ).slice( 0, 2 );
		if ( pines.length < 2 ) return { list: [], text: 'fewer than two pines the islanders can reach' };
		fellAt( pines );
		expect = { made: 2, fellers: 2 };

	} else if ( kind === 'three marks' ) {

		chestWithAxe( sim );
		const pines = nearest( sim, 'pine', start, BED_LOGS ).slice( 0, 3 );
		if ( pines.length < 3 ) return { list: [], text: `fewer than three pines of ${ BED_LOGS } logs the islanders can reach` };
		fellAt( pines );
		expect = { made: Math.min( marked.length, sim.state.villagers.length ) - 1, fellers: Math.min( marked.length, sim.state.villagers.length ) };

	} else if ( kind === 'broken' ) {

		const clump = nearest( sim, 'bamboo', start ).find( ( r ) => sim.resources.available( r, yieldOf( 'bamboo', 'fell' ) ) >= 4 );
		if ( ! clump ) return { list: [], text: 'no clump of four culms the islanders can reach' };
		fellAt( [ clump ] );
		expect = { made: 2, fellers: 1 };
		let culms = 0;
		fault = ( s, t, events ) => {

			const felled = events.filter( ( e ) => e.kind === 'gathered' && e.place === clump.id );
			if ( felled.length === culms ) return;
			culms = felled.length;
			if ( culms === 2 ) for ( const v of s.state.villagers ) delete v.bag.axe;

		};

	} else {

		// night: marked at 19:40 of the first day
		const pine = nearest( sim, 'pine', start )[ 0 ];
		if ( ! pine ) return { list: [], text: 'no pine the islanders can reach' };
		const at1940 = Math.round( ( 19 + 40 / 60 - sim.state.systems.clock.startHour ) * HOUR );
		fault = ( s, t ) => t === at1940 && fellAt( [ pine ] );
		expect = { made: 1, fellers: 1 };

	}
	const events = [];
	play( sim, DAYS * DAY, { fault: fault && ( ( s, t ) => fault( s, t, events ) ), events } );
	const list = always( events );
	const { made, fellers, others } = shares( events );
	const left = marked.filter( ( r ) => ! events.some( ( e ) => e.kind === 'unmarked' && e.place === r.id && e.done ) );
	if ( made.length !== expect.made ) list.push( { check: 'axes', text: `${ made.length } axes made (${ made.join( ', ' ) }), ${ expect.made } said` } );
	if ( left.length || fellers.length !== expect.fellers ) list.push( { check: 'felled', text: `${ left.length } of ${ marked.length } marks left; felled by ${ fellers.join( ', ' ) || 'nobody' }, ${ expect.fellers } islanders said` } );
	if ( ( kind === 'one mark' || kind === 'two marks' ) && others.length ) list.push( { check: 'nobody else', text: `${ others.join( ', ' ) } picked up what an axe is made of without making one` } );
	return { list, text: `${ marked.length } marks: ${ made.length } axes made by ${ made.join( ', ' ) || 'nobody' }, felled by ${ fellers.join( ', ' ) }${ others.length ? `, materials picked up by ${ others.join( ', ' ) } too` : '' }` };

}

// ------------------------------------------------------------------ f: no stone on hand

function storyF( { agent } = {} ) {

	const sim = game( agent );
	const stone = yieldOf( 'stone', 'gather' );
	for ( const r of sim.resources.list ) if ( r.kind === 'stone' ) sim.resources.amounts[ r.id ] = { left: 0, bears: {}, next: { [ stone.id ]: 1e12 } };
	sim.reground();
	const pine = nearest( sim, 'pine', sim.state.villagers[ 0 ].pos )[ 0 ];
	if ( ! pine ) return { list: [], text: 'no pine the islanders can reach' };
	assert.equal( mark( sim, pine.id ), null );
	const events = play( sim, DAYS * DAY );
	const list = always( events );
	const made = events.filter( ( e ) => e.kind === 'outcome' && e.call.args?.action === 'craft' && e.outcome === 'done' ).length;
	if ( made || sim.resources.amounts[ pine.id ] !== undefined ) list.push( { check: 'unmarked stay', text: `${ made } axes made with no stone, the pine ${ JSON.stringify( sim.resources.amounts[ pine.id ] ) }` } );
	if ( ! sim.state.systems.marks.list.some( ( m ) => m.place === pine.id ) ) list.push( { check: 'unmarked stay', text: 'the mark is gone' } );
	const branches = events.filter( ( e ) => e.kind === 'gathered' && e.item === 'branch' ).reduce( ( n, e ) => n + e.count, 0 );
	if ( branches > 0 ) list.push( { check: 'for nothing', text: `${ branches } branches gathered for an axe that cannot be made` } );
	return { list, text: `no stone on the island: no axe made, the pine whole and marked, ${ branches } branches gathered` };

}

// ------------------------------------------------------------------ faults' agents

/** makes nothing by hand */
class Unhanded extends StandInAgent {

	think( p, who ) {

		return super.think( { ...p, crafts: [] }, who );

	}

}

/** never sees a bed */
class Grounded extends StandInAgent {

	think( p, who ) {

		return super.think( { ...p, seen: p.seen.map( ( s ) => s.offers ? { ...s, offers: s.offers.filter( ( o ) => o !== 'sleep' ) } : s ) }, who );

	}

}

/** blind to the others: who carries an axe, makes one or gets ready to, and who stands in sight */
class Alone extends StandInAgent {

	think( p, who ) {

		return super.think( { ...p, seen: p.seen.filter( ( s ) => s.kind !== 'person' ), work: p.work.map( ( w ) => w.tool ? { ...w, tool: { ...w.tool, by: [] } } : w ) }, who );

	}

}

/** sees nobody in sight: each takes itself for the first to get an axe */
class Unseeing extends StandInAgent {

	think( p, who ) {

		return super.think( { ...p, seen: p.seen.filter( ( s ) => s.kind !== 'person' ) }, who );

	}

}

/** knows only the first mark that needs a tool */
class OneMark extends StandInAgent {

	think( p, who ) {

		const first = p.work.find( ( w ) => w.tool );
		return super.think( { ...p, work: p.work.filter( ( w ) => ! w.tool || w === first ) }, who );

	}

}

/** never finds an axe in a chest */
class NoLook extends StandInAgent {

	think( p, who ) {

		return super.think( { ...p, seen: p.seen.map( ( s ) => s.kind === 'chest' && s.shows?.items?.axe ? { ...s, shows: { ...s.shows, items: { ...s.shows.items, axe: 0 } } } : s ) }, who );

	}

}

/** believes a stone lies in a pile it cannot find */
class Hopeful extends StandInAgent {

	think( p, who ) {

		return super.think( { ...p, seen: [ ...p.seen, { place: 'pile999', kind: 'pile', shows: { items: { stone: 1 } } } ] }, who );

	}

}

/** sees only the first kind a site lacks */
class OneKind extends StandInAgent {

	think( p, who ) {

		return super.think( { ...p, work: p.work.map( ( w ) => w.needs && Object.keys( w.needs ).length > 1 ? { ...w, needs: Object.fromEntries( Object.entries( w.needs ).slice( 0, 1 ) ) } : w ) }, who );

	}

}

/** tries to make an axe whatever it lacks */
class Eager extends StandInAgent {

	think( p, who ) {

		const mark = p.work.find( ( w ) => w.tool );
		if ( mark && ! p.body.bag.axe && p.time.hour >= 8 && p.time.hour < 18 ) return [ { tool: 'do', args: { action: 'craft', place: 'ground', item: 'axe' } } ];
		return super.think( p, who );

	}

}

// ------------------------------------------------------------------ the island's stories

const stories = [ [ 'a', () => storyA() ], [ 'a chests', () => storyA( { chests: 2 } ) ], [ 'b', () => storyB() ], ...SHARES.map( ( kind ) => [ `e ${ kind }`, () => storyE( kind ) ] ), [ 'f', () => storyF() ], [ 'g', () => storyG() ] ];
for ( const [ story, tell ] of stories ) {

	const result = tell();
	console.log( `${ story } on ${ name }: ${ result.text }` );
	kept( story, result.list );

}
if ( world ) {

	console.log( `verify-felling: all checks passed on ${ name } (${ assertions() } assertions)` );
	process.exit( 0 );

}
for ( const [ story, tell ] of [ [ 'c', () => storyC() ], [ 'd', () => storyD() ] ] ) {

	const result = tell();
	console.log( `${ story } on ${ name }: ${ result.text }` );
	kept( story, result.list );

}

// ------------------------------------------------------------------ planted faults

{

	caught( 'a', 'axe', storyA( { agent: new Unhanded(), days: DAYS } ).list );
	caught( 'a', 'asleep in it', storyA( { agent: new Grounded(), days: 4 } ).list );
	caught( 'a', 'heavy stays', storyA( { days: DAYS, fault: ( sim, t ) => t === DAY - 10 && ( sim.state.villagers[ 0 ].bag.log = 1 ) } ).list );
	caught( 'a', 'critical', storyA( { days: 1, fault: ( sim, t ) => t === 100 && sim.setNeed( 'v1', 'satiety', 10 ) } ).list );
	caught( 'a chests', 'critical', storyA( { chests: 2, days: DAYS, agent: new StandInAgent( ( _who, call ) => call.tool === 'use' && call.args?.item === 'coconut' ) } ).list );
	caught( 'a', 'axes', storyA( { days: DAYS, fault: ( sim, t ) => t % HOUR === 0 && sim.state.villagers.forEach( ( v ) => delete v.bag.axe ) } ).list );
	caught( 'b', 'unmarked stay', storyB( { fault: ( sim, t ) => t === 100 && ( sim.resources.amounts[ sim.resources.list.find( ( r ) => r.kind === 'pine' ).id ] = { left: 0, bears: {}, next: {} } ) } ).list );
	caught( 'b', 'waits', storyB( { fault: ( sim, t ) => t === 100 && ( sim.state.buildings[ 0 ].items.log = 1 ) } ).list );
	caught( 'c', 'breaks', storyC( { way: 'hack' } ).list );
	caught( 'c', 'breaks', storyC( { keep: true } ).list );
	caught( 'd', 'regrow', storyD( { skip: true } ).list );
	caught( 'd', 'same', storyD( { nudge: ( sim ) => sim.state.systems.rng.state += 1 } ).list );
	caught( 'd', 'never under', storyD( { stood: ( sim, r ) => {

		const a = sim.resources.amounts[ r.id ];
		if ( a && a.left === 0 ) {

			a.left = 1;
			sim.reground();

		}

	} } ).list );
	caught( 'e one mark', 'axes', storyE( 'one mark', { agent: new Alone() } ).list );
	caught( 'e one mark', 'nobody else', storyE( 'one mark', { agent: new Unseeing() } ).list );
	caught( 'e two marks', 'axes', storyE( 'two marks', { agent: new OneMark() } ).list );
	caught( 'e two marks', 'felled', storyE( 'two marks', { agent: new OneMark() } ).list );
	caught( 'e three marks', 'axes', storyE( 'three marks', { agent: new NoLook() } ).list );
	caught( 'e broken', 'felled', storyE( 'broken', { agent: new Unhanded() } ).list );
	caught( 'e hungry', 'axes', storyE( 'hungry', { agent: new Alone() } ).list );
	caught( 'e night', 'axes', storyE( 'night', { agent: new Alone() } ).list );
	caught( 'f', 'loop', storyF( { agent: new Eager() } ).list );
	caught( 'f', 'for nothing', storyF( { agent: new Hopeful() } ).list );
	caught( 'g', 'brought', storyG( { agent: new OneKind() } ).list );
	console.log( `planted faults: each reported by its own expectation (${ planted.join( '; ' ) })` );

}

console.log( `verify-felling: all checks passed (${ assertions() } assertions)` );
