// Checks gathering, the player's marks and the sites' materials as stories played by the stand-in.
//
// It plays the simulation headless in node, three islanders thought for by the stand-in agent
// (packages/game/sim/standin.ts), and judges what happens against what was written down before:
// gathering from the land's resources (packages/game/sim/resources.ts, the ways of taking in
// content/gather.ts), the player's marks (marks.ts, through ../Session.ts), the work known to
// everyone (work.ts: sites, what is on its way to them, marks, piles to carry in), the piles known
// beyond sight (piles.ts), the materials a site takes before it is worked on (buildings.ts,
// content/build.ts, content/chest.ts) and the islanders' nights (content/sleep.ts). Run it after a
// change to any of them, or to the stand-in; it is part of `npm run check`, on the page's world and
// on seed 2 small. The rest of the rules are tools/game/verify-game.mjs; what holds at every tick,
// tools/game/verify-invariants.mjs.
//
// Usage:
//   node tools/game/verify-gathering.mjs [--world 2:small]
//
// Options:
//   --world SEED:SIZE   play the island's stories (a, b, c, f's emptied target, g to k, m to o) on
//                       this world instead, and nothing else; by default every story and the
//                       planted faults run on the page's world (seed 1 medium). Seed 2 small is worth
//                       a run of its own: its five shrubs bear fewer branches than two chests take;
//                       and a large world (3 large), so the thirst stories play on all three sizes.
//                       One world a process, a few seconds to build it.
//
// The stories and what each expects, written before they were run (a story's failure names the
// expectation it broke):
// a. A chest placed on a new island, nothing marked: the islanders gather branches, fill the site
//    and build it within the first day (built); where the island's shrubs bear fewer than a chest
//    takes, they take all there is and build it as soon as enough have grown back, by the day the
//    shortfall over the shrubs says (built). Nobody's need falls to its critical line, and nobody
//    dies but of old age (critical); the branches add up (the gathered = built into the chest + held
//    anywhere: adds up); nobody repeats a refused call, walks again and again with nothing done
//    between, or puts back what it just took (loop).
// b. A chest built and the outcrop nearest the start marked: within the day the outcrop's pieces
//    are gone and its blocks stand (blocks stay), the mark ends by itself (mark ends), and the
//    stones, heavy, all lie in piles beside the outcrop, none in the chest, none carried (heavy
//    stays), their count three a piece and their weight the stones' (adds up); nobody critical, no
//    loop. Again with a second chest beside the first, the first full, and the shrub nearest the
//    start marked: the branches, light, all go into the chests, none lying or carried at the day's
//    end (stored), the second taking them (next chest), and nobody walks between the two (loop).
// c. Two chests placed and an outcrop marked, three islanders: each first turns to a different
//    piece of work, the first chest, the second and the mark (divide); the mark ends within the day
//    and both chests are built within it, or where the shrubs bear fewer branches than two chests
//    take, by the day the shortfall says (done); nobody critical, no loop.
// d. Story c saved at three points (mid-walk and mid-take among them), loaded and played on to the
//    day's end: the same bytes and the same events as the game never saved (same).
// e. Regrowth, the islanders left to themselves: a shrub picked bare bears again one branch a day
//    and is whole in six (regrow); an outcrop's piece comes back after its days; a block taken by a
//    way of the check's own stands again only once no body, pile or building is on its ground, and
//    blocks the ground then, walks finding their ways round it (never under).
// f. An emptied target and work nothing can be done for: a marked outcrop emptied while islanders
//    walk to it, and a site that needs an item no resource gives: once emptied, nobody starts a call
//    that names it (a walk already under way ends as it would: let go); the site is left as it is
//    and the islanders go on with their own stock (let go); nobody loops, nobody goes critical.
// g. A wall of the check's own that takes six stones, placed with six stones lying more than twice
//    the sight away from it and from the islanders: they fetch them from there, gather none and
//    build it within the day (from piles); nobody critical, no loop.
// h. A chest built and twelve branches lying by a shrub: within the day all twelve are carried
//    into it (hauled). Again with room in the chest for five only: it ends full, the rest lying,
//    none carried, and no branch is put down on the ground (no round); nobody critical, no loop.
// i. A chest placed and fifteen of its twenty branches on their way in an islander's bag from far
//    off: the other two gather at most twice the five it lacks (their shares rounded up) before the
//    work begins (only what lacks).
// j. Ten days with a chest to build and an outcrop and a shrub marked: each islander sleeps every
//    night, going to bed between 20:00 and 23:00 and up between 04:30 and 07:30, and never sleeps by
//    day (night); nobody critical, no loop.
// Thirst (content/water.ts: coconuts picked from the palms; the stand-in drinking):
// k. Ten ordinary days on game seeds 1 to 3, each without a chest and with two built: nobody's
//    hunger or thirst at its line and no loop (critical, loop), about three drinks an islander a day
//    and the lowest hydration after the first evening about 50; nobody walks to a palm someone else
//    is on while a palm it knows bears and nobody is on it (shared palm).
// m. A palm picked bare (no agent): nothing at once, a coconut back after its ripening time and not
//    before, each next after another, whole after six and no longer kept (regrow).
// n. The island without its palms, ten days with two chests: hydration holds where it started,
//    nobody is harmed and no call names a coconut (critical, harms nobody), no loop.
// o. Two days hot from 10:00 to 18:00 (38 °C) against two mild ones (25 °C): the water lost is the
//    mild days' times the heat's cost over the hot hours, within a hundredth (hot); nobody
//    critical, no loop.
// The marks through the session: set and cleared with their events, refused with a reason for an
// unknown resource, a kind nothing can be taken from yet (one of the check's own), a way its kind lacks, a mark
// already there, one not there, and arguments that are not texts.
//
// Planted faults: each expectation is shown to fail. The story is played again with one fault made
// by hand or an agent that breaks it (an agent that never drinks, one blind to who is on a palm, a
// coconut ripened too soon, thirst falling on a world without palms, a hot day's air ignored, a
// branch lost from a bag, an agent that only waits, a need set
// below its line, an agent that repeats a refused call, one that walks to and fro, a block taken, a
// stone lost from a pile, a mark that never ends, a branch kept in a bag, the second chest full too,
// one that stores stones in the chest, one that knows only the piles in sight, one that never
// carries a pile in, one to which every pile is to carry in, one that does not count what is on its
// way, one that sleeps by the old rule (below 30 at any hour, until rested), one that sends everyone
// to the first piece of work, a loaded game's generator nudged, one that keeps going back to the
// emptied target, a branch borne again too soon, a block stood up under a body), and must be
// reported by its own expectation, or the tool fails.
//
// Output: on stdout a line per story and world with what it measured (hours, counts, trips), a line
// for the planted faults, then `verify-gathering: all checks passed` with the count of assertions. A
// broken expectation prints the story, the world and what broke on stderr.
//
// GPU lock and browser: neither. Cost: some 30 s on the default world, CPU only (Node 22.18+ strips
// the imported TypeScript); some 10 s for each world named.
//
// Exit codes: 0 every expectation holds; 1 one failed or an error; 2 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { newGame, loadGame } from '../../packages/game/sim/Sim.ts';
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { register, yieldOf, yieldsOf } from '../../packages/game/sim/registry.ts';
import { weightOf } from '../../packages/game/sim/items.ts';
import { nearestResources, reachable } from '../../packages/game/sim/resources.ts';
import { dropAt } from '../../packages/game/sim/piles.ts';
import { SIGHT, act } from '../../packages/game/sim/agent.ts';
import { endSpent, mark } from '../../packages/game/sim/marks.ts';
import { CHEST_BRANCHES, CHEST_WORK } from '../../packages/game/sim/content/chest.ts';
import { BRANCHES_PER_SHRUB, BRANCH_REGROW, PIECE_REGROW, STONES_PER_PIECE, STONE_WEIGHT } from '../../packages/game/sim/content/gather.ts';
import { COCONUTS_PER_PALM, COCONUT_REGROW, COCONUT_WATER, HYDRATION_HEAT } from '../../packages/game/sim/content/water.ts';
import { COMFORT_HIGH } from '../../packages/game/sim/warmth.ts';
import { SECONDS_PER_GAME_DAY } from '../../packages/game/sim/types.ts';
import { OLD_AGE } from '../../packages/game/sim/health.ts';
import { Session } from '../../packages/game/Session.ts';
import { HOUR, farthestOpen, placeFirst, run, supply, worldInput } from './game-steps.mjs';

const DAY = SECONDS_PER_GAME_DAY;
const USAGE = 'usage: node tools/game/verify-gathering.mjs [--worlds 2:small,7:large] (see the header)';
/** a call refused this many times in a row by one islander is a loop, and so are this many walks in
 * a row with nothing done between them */
const LOOP = 3, WANDER = 6;
/** a wall of the check's own takes WALL_STONES; LYING_BRANCHES lie about, a chest with room for
 * ROOM_BRANCHES of them; a site lacks LACK branches while the rest are on their way */
const WALL_STONES = 6, LYING_BRANCHES = 12, ROOM_BRANCHES = 5, LACK = 5;
/** the days of the night story, and when a night's sleep starts and ends (hours of the day) */
const NIGHTS = 10, BED_FROM = 20, BED_TO = 23, WAKE_FROM = 4.5, WAKE_TO = 7.5;

// content of the check's own that changes nothing else: a wall of stones, and sand (a light item
// nobody takes out of a chest)
register( {
	items: [ { id: 'sand', weight: 5, uses: {} } ],
	buildings: [ { id: 'wall', radius: 0.5, work: 600, materials: { stone: WALL_STONES } } ],
} );

let world = null;
for ( let i = 2; i < process.argv.length; i ++ ) {

	const arg = process.argv[ i ], value = process.argv[ ++ i ] ?? '';
	const [ seed, size ] = value.split( ':' );
	if ( arg !== '--world' || world || ! ( Number.isInteger( Number( seed ) ) && Number( seed ) > 0 ) || ! [ 'small', 'medium', 'large' ].includes( size ) ) {

		console.error( `verify-gathering: bad option ${ arg } ${ value }\n${ USAGE }` );
		process.exit( 2 );

	}
	world = { name: `${ seed } ${ size }`, seed: Number( seed ), size };

}
// the world played: the one named, else the page's (the fixture's, built on import)
const input = world ? worldInput( world.seed, world.size ) : ( await import( './game-fixture.mjs' ) ).input;
const name = world ? world.name : '1 medium';

// ------------------------------------------------------------------ playing and judging

/** A new game of the world's three islanders, the stand-in (or `agent`) thinking for them. */
function game( world, agent = new StandInAgent() ) {

	const sim = newGame( world, { seed: 1 } );
	sim.agent = agent;
	return sim;

}

/** Plays `seconds` of a game a tick at a time; `fault( sim, t )` may break something by hand after a
 * tick, and `stop( sim )` end it early. Returns its events (each tagged with its tick). */
function play( sim, seconds, { fault = null, stop = null, events = [] } = {} ) {

	for ( let t = 1; t <= seconds; t ++ ) {

		sim.step( 1 );
		if ( fault ) fault( sim, t );
		events.push( ...sim.take() );
		if ( stop && stop( sim ) ) break;

	}
	return events;

}

/** The items of a kind held anywhere: in bags, buildings and piles. */
function held( sim, item ) {

	let n = 0;
	for ( const h of [ ...sim.state.villagers.map( ( v ) => v.bag ), ...sim.state.buildings.map( ( b ) => b.items ), ...sim.state.piles.map( ( p ) => p.items ) ] ) n += h[ item ] ?? 0;
	return n;

}

/** The expectations every story keeps: nobody critical, no loop. */
function always( events ) {

	const found = [];
	const need = events.find( ( e ) => e.kind === 'need' );
	if ( need ) found.push( { check: 'critical', text: `${ need.who }'s ${ need.need } at its line at ${ ( need.tick / HOUR ).toFixed( 1 ) } h` } );
	// (a game day is a year: a long story may see someone die of old age)
	const died = events.find( ( e ) => e.kind === 'died' && e.cause !== OLD_AGE );
	if ( died ) found.push( { check: 'critical', text: `${ died.who } died of ${ died.cause } at ${ ( died.tick / HOUR ).toFixed( 1 ) } h` } );
	// a call refused LOOP times in a row, WANDER walks in a row, or what was just taken put back where
	// it came from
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

const found = ( list, check ) => list.some( ( f ) => f.check === check );
/** asserts a story kept every expectation, printing what broke */
function kept( story, world, list ) {

	for ( const f of list ) console.error( `verify-gathering: ${ story } on ${ world }: ${ f.check }: ${ f.text }` );
	assert.deepEqual( list.map( ( f ) => f.check ), [], `${ story } on ${ world }: every expectation holds` );

}
/** asserts a planted fault was reported by its own expectation */
const planted = [];
function caught( story, check, list ) {

	assert.ok( found( list, check ), `the planted fault for "${ story }: ${ check }" fails it (found: ${ list.map( ( f ) => f.check ).join( ', ' ) || 'nothing' })` );
	planted.push( `${ story } ${ check }` );

}

// ------------------------------------------------------------------ a: a chest on a new island

/** The branches the reachable shrubs bear now and how many shrubs bear them. */
function branchesOn( sim ) {

	let bear = 0, shrubs = 0;
	for ( const r of sim.resources.list ) {

		const y = yieldOf( r.kind, 'gather' );
		if ( ! y || y.item !== 'branch' || ! reachable( sim, r ) ) continue;
		bear += sim.resources.available( r, y );
		shrubs ++;

	}
	return { bear, shrubs };

}

function storyA( world, { agent, fault } = {} ) {

	const sim = game( world, agent );
	const { bear, shrubs } = branchesOn( sim );
	// the day it is built by: the first, or the one by which the shortfall has grown back (a branch a
	// shrub a day, each starting from its first take)
	const days = bear >= CHEST_BRANCHES ? 1 : 1 + Math.ceil( ( CHEST_BRANCHES - bear ) / Math.max( 1, shrubs ) );
	const site = placeFirst( sim );
	const events = play( sim, days * DAY, { fault } );
	const list = always( events );
	const built = events.find( ( e ) => e.kind === 'built' && e.building === site.id );
	if ( ! built ) list.push( { check: 'built', text: `not built in ${ days } day(s); it holds ${ JSON.stringify( sim.state.buildings[ 0 ].items ) }` } );
	const gathered = events.filter( ( e ) => e.kind === 'gathered' && e.item === 'branch' ).reduce( ( n, e ) => n + e.count, 0 );
	const used = events.filter( ( e ) => e.kind === 'built' ).reduce( ( n, e ) => n + ( e.used?.branch ?? 0 ), 0 );
	if ( gathered !== used + held( sim, 'branch' ) ) list.push( { check: 'adds up', text: `${ gathered } branches gathered, ${ used } built in, ${ held( sim, 'branch' ) } held` } );
	return { list, text: `${ bear } branches on ${ shrubs } shrubs, ${ gathered } gathered, built at ${ built ? ( built.tick / HOUR ).toFixed( 1 ) + ' h' : 'never' } (by day ${ days })` };

}

/** an agent that only waits */
const idle = { think: () => [ { tool: 'wait', args: { seconds: 1800 } } ] };
/** an agent that walks between the shore and the first piece of work, doing nothing */
const wanderer = { think: ( p ) => [ { tool: 'go', args: { place: p.last?.call.args?.place === 'shore' ? p.work[ 0 ]?.place ?? 'chest1' : 'shore' } } ] };
/** an agent that asks for the first building's work wherever it stands, again and again */
const stubborn = { think: ( p ) => [ { tool: 'do', args: { action: 'build', place: p.work[ 0 ]?.place ?? 'chest1' } } ] };

// ------------------------------------------------------------------ b: an outcrop marked

/** The resource nearest the start that gives an item (stone: an outcrop with pieces; branch: a
 * shrub), with its way and distance. */
function nearestSource( sim, item ) {

	const start = sim.state.villagers[ 0 ].pos;
	let best = null;
	for ( const r of sim.resources.list ) {

		const y = yieldOf( r.kind, 'gather' );
		if ( ! y || y.item !== item || sim.resources.available( r, y ) === 0 || ! reachable( sim, r ) ) continue;
		const d = Math.hypot( r.x - start.x, r.z - start.z );
		if ( ! best || d < best.d ) best = { r, y, d };

	}
	return best;

}
const nearestOutcrop = ( sim ) => nearestSource( sim, 'stone' );

/** A chest placed, given its materials and built by the first islander, who stands at it after (the
 * agent left out meanwhile, the others standing). */
function builtChest( sim ) {

	const agent = sim.agent;
	sim.agent = null;
	const at = placeFirst( sim );
	supply( sim, at.id );
	assert.equal( run( sim, { tool: 'go', args: { place: at.id } } ).ok, true );
	assert.deepEqual( run( sim, { tool: 'do', args: { action: 'build' } } ), { ok: true, value: `built ${ at.id }` } );
	sim.take();
	sim.agent = agent;
	return at;

}

/** how far from a resource's middle its blocks reach (m) */
const spread = ( r ) => ( r.blocks ?? [] ).reduce( ( m, b ) => Math.max( m, Math.hypot( b.x - r.x, b.z - r.z ) + b.r ), 0 );
/** what lies beside a resource: within this of its blocks (m), its reach and the cells a heap
 * spreads over */
const BESIDE = 2.5;

function storyB( world, { fault, end, full = false, agent } = {} ) {

	const sim = game( world, agent );
	builtChest( sim );
	// a second chest beside the first, the first filled with fish; a shrub marked
	if ( full ) {

		builtChest( sim );
		sim.state.buildings[ 0 ].items = { fish: 100 };

	}
	const item = full ? 'branch' : 'stone';
	const { r, y, d } = nearestSource( sim, item );
	const units = sim.resources.available( r, y ), floor = full ? 0 : sim.resources.floor( r, y );
	assert.equal( mark( sim, r.id ), null );
	const events = play( sim, DAY, { fault: fault && ( ( s, t ) => fault( s, t, r ) ) } );
	if ( end ) end( sim, r );
	const list = always( events );
	if ( ! full ) {

		if ( sim.resources.available( r, y ) !== 0 || sim.resources.left( r.id ) !== floor || floor === 0 ) list.push( { check: 'blocks stay', text: `${ sim.resources.left( r.id ) } units left, the blocks' ${ floor }` } );
		for ( const b of r.blocks ?? [] ) if ( sim.grid.openAt( b.x, b.z ) ) list.push( { check: 'blocks stay', text: `the ground under a block of ${ r.id } is open` } );

	}
	const ended = events.find( ( e ) => e.kind === 'unmarked' && e.place === r.id && e.done );
	if ( ! ended || sim.state.systems.marks.list.length > 0 ) list.push( { check: 'mark ends', text: ended ? 'marked again' : 'no end' } );
	const gathered = events.filter( ( e ) => e.kind === 'gathered' && e.item === item ).reduce( ( n, e ) => n + e.count, 0 );
	const carried = sim.state.villagers.reduce( ( n, v ) => n + ( v.bag[ item ] ?? 0 ), 0 );
	const inChest = sim.state.buildings.reduce( ( n, b ) => n + ( b.items[ item ] ?? 0 ), 0 );
	const piles = sim.state.piles.filter( ( p ) => p.items[ item ] );
	const lying = piles.reduce( ( n, p ) => n + p.items[ item ], 0 );
	if ( gathered !== units * y.each || inChest + lying + carried !== gathered || weightOf( { [ item ]: gathered } ) !== gathered * ( full ? 1 : STONE_WEIGHT ) ) list.push( { check: 'adds up', text: `${ units } units, ${ gathered } gathered, ${ inChest } in chests, ${ lying } lying, ${ carried } carried` } );
	if ( full ) {

		// light: all in the chests, the second taking what the first has no room for
		if ( carried > 0 || lying > 0 ) list.push( { check: 'stored', text: `${ carried } carried, ${ lying } lying` } );
		if ( ! sim.state.buildings[ 1 ].items.branch ) list.push( { check: 'next chest', text: `the second chest holds ${ JSON.stringify( sim.state.buildings[ 1 ].items ) }` } );

	} else {

		// heavy: none carried off, all lying beside the outcrop
		const far = piles.filter( ( p ) => Math.hypot( p.x - r.x, p.z - r.z ) > spread( r ) + BESIDE );
		if ( inChest > 0 || carried > 0 || far.length > 0 ) list.push( { check: 'heavy stays', text: `${ inChest } in chests, ${ carried } carried, ${ far.length } piles away from ${ r.id }` } );

	}
	return { list, text: `${ r.id } ${ d.toFixed( 0 ) } m out: ${ units } units, ${ gathered } ${ item }, ${ inChest } in ${ full ? 'the chests (the first full)' : 'the chest' }, ${ lying } in ${ piles.length } piles; the mark ended at ${ ended ? ( ended.tick / HOUR ).toFixed( 1 ) + ' h' : 'never' }` };

}

/** an agent like the stand-in that stores stones in the chest */
class Hoarder extends StandInAgent {

	think( p, who ) {

		const chest = p.seen.find( ( s ) => s.kind === 'chest' && s.shows?.construction === undefined );
		// (a stone taken lies at its feet: it picks one up from the pile it stands at)
		const pile = p.atHand.find( ( h ) => p.seen.some( ( s ) => s.place === h.place && s.kind === 'pile' && s.shows?.items?.stone ) );
		if ( chest && pile && ! p.body.bag.stone ) return [ { tool: 'do', args: { action: 'take', place: pile.place, item: 'stone', count: 1 } } ];
		if ( chest && p.body.bag.stone ) return [ p.atHand.some( ( h ) => h.place === chest.place ) ? { tool: 'do', args: { action: 'put', place: chest.place, item: 'stone', count: p.body.bag.stone } } : { tool: 'go', args: { place: chest.place } } ];
		return super.think( p, who );

	}

}

// ------------------------------------------------------------------ c: two sites and a mark

/** an agent like the stand-in that turns everyone to the first piece of work */
class Herd extends StandInAgent {

	choose( jobs ) {

		return jobs[ 0 ];

	}

}

/** Two chests placed apart and the nearest outcrop marked, three islanders. */
function setupC( world, agent ) {

	const sim = game( world, agent );
	const first = placeFirst( sim );
	placeFirst( sim, 'chest', ( x, z ) => Math.hypot( x - first.x, z - first.z ) < 6 ? Infinity : Math.hypot( x, z ) );
	const { r } = nearestOutcrop( sim );
	assert.equal( mark( sim, r.id ), null );
	sim.take();
	return { sim, outcrop: r };

}

/** The first piece of work each islander turned to: the site it first brought to, or the mark. */
function firstWork( events, outcrop ) {

	const first = new Map();
	for ( const e of events ) {

		const a = e.call?.args ?? {};
		if ( first.has( e.who ) ) continue;
		if ( e.kind === 'outcome' && e.outcome === 'done' && e.call.tool === 'do' && a.action === 'put' && a.item === 'branch' ) first.set( e.who, a.place );
		if ( e.kind === 'gathered' && e.place === outcrop.id ) first.set( e.who, 'the mark' );

	}
	return first;

}

function storyC( world, { agent } = {} ) {

	const { sim, outcrop } = setupC( world, agent );
	// the day both are built by: the first, or the one by which the shortfall has grown back (story a)
	const { bear, shrubs } = branchesOn( sim );
	const days = bear >= 2 * CHEST_BRANCHES ? 1 : 1 + Math.ceil( ( 2 * CHEST_BRANCHES - bear ) / Math.max( 1, shrubs ) );
	const events = play( sim, days * DAY );
	const list = always( events );
	const first = firstWork( events, outcrop );
	if ( new Set( first.values() ).size !== 3 ) list.push( { check: 'divide', text: `first pieces of work: ${ [ ...first ].map( ( [ who, w ] ) => `${ who } ${ w }` ).join( ', ' ) }` } );
	const built = events.filter( ( e ) => e.kind === 'built' );
	const ended = events.find( ( e ) => e.kind === 'unmarked' && e.done );
	if ( built.length !== 2 || ! ended || ended.tick > DAY ) list.push( { check: 'done', text: `${ built.length } built in ${ days } day(s), the mark ${ ended ? `ended at ${ ( ended.tick / HOUR ).toFixed( 1 ) } h` : 'not ended' }` } );
	const hours = [ ...built, ended ].filter( Boolean ).map( ( e ) => ( e.tick / HOUR ).toFixed( 1 ) );
	return { sim, events, list, text: `${ [ ...first ].map( ( [ who, w ] ) => `${ who } to ${ w }` ).join( ', ' ) }; chests built and the mark ended at ${ hours.join( ', ' ) } h` };

}

// ------------------------------------------------------------------ d: saved mid-way

function storyD( world, { nudge } = {} ) {

	const whole = storyC( world );
	const list = [];
	for ( const at of [ 600, 1500, 4 * HOUR ] ) {

		const { sim } = setupC( world );
		const before = play( sim, at );
		const loaded = loadGame( sim.save(), world );
		loaded.agent = new StandInAgent();
		if ( nudge ) nudge( loaded );
		const after = play( loaded, DAY - at );
		const same = loaded.save() === whole.sim.save() && JSON.stringify( [ ...before, ...after ] ) === JSON.stringify( whole.events );
		if ( ! same ) list.push( { check: 'same', text: `saved at ${ at } s, it ended otherwise` } );
		const busy = sim.state.villagers.map( ( v ) => v.path ? 'walking' : v.action?.call.args?.action ?? v.action?.call.tool ?? 'idle' );
		list.text = `${ list.text ?? '' }${ list.text ? '; ' : '' }${ at } s (${ busy.join( ', ' ) })`;

	}
	return { list, text: `saved at ${ list.text }, each the same as never saved` };

}

// ------------------------------------------------------------------ e: regrowth

/** whether a body, a pile or a building stands on blocked ground */
function under( sim ) {

	const blocked = ( x, z ) => ! sim.grid.openAt( x, z );
	return sim.state.villagers.some( ( v ) => blocked( v.pos.x, v.pos.z ) ) || sim.state.piles.some( ( p ) => blocked( p.x, p.z ) );

}

function storyE( land, { early, stood } = {} ) {

	// (the island without its palms, where hydration holds: the islander stands for days with no
	// agent, as the regrowth is waited for; needs.ts `answeredNeeds`)
	const world = { ...land, resources: land.resources.filter( ( r ) => r.kind !== 'palm' ) };
	const list = [], text = [];
	let sim = newGame( world, { seed: 1 } );
	let v = sim.state.villagers[ 0 ];
	const regrown = ( r, y, want, label ) => {

		if ( sim.resources.available( r, y ) !== want ) list.push( { check: 'regrow', text: `${ label }: ${ sim.resources.available( r, y ) }, ${ want } expected` } );

	};

	// a shrub picked bare: a branch a day, whole in three
	const shrub = sim.resources.list.find( ( r ) => yieldOf( r.kind, 'gather' )?.item === 'branch' && reachable( sim, r ) );
	const branch = yieldOf( shrub.kind, 'gather' );
	assert.equal( run( sim, { tool: 'go', args: { place: shrub.id } } ).ok, true );
	assert.equal( run( sim, { tool: 'do', args: { action: 'gather', place: shrub.id } } ).ok, true );
	sim.take();
	const picked = sim.state.systems.clock.tick;
	regrown( shrub, branch, 0, 'picked bare' );
	if ( early ) early( sim, shrub );
	for ( let n = 1; n <= BRANCHES_PER_SHRUB; n ++ ) {

		sim.step( picked + n * BRANCH_REGROW - 1 - sim.state.systems.clock.tick );
		regrown( shrub, branch, n - 1, `${ n * BRANCH_REGROW - 1 } s after` );
		sim.step( 1 );
		regrown( shrub, branch, n, `${ n * BRANCH_REGROW } s after` );

	}
	if ( sim.resources.amounts[ shrub.id ] ) list.push( { check: 'regrow', text: 'whole, but still kept' } );
	text.push( `a shrub bare at ${ ( picked / HOUR ).toFixed( 1 ) } h bore again a branch a day, whole in ${ BRANCHES_PER_SHRUB }` );

	// an outcrop's piece: back after its days (a new game: three days unfed leave the islander too
	// weak to lift a stone)
	sim = newGame( world, { seed: 1 } );
	v = sim.state.villagers[ 0 ];
	const { r, y } = nearestOutcrop( sim );
	assert.equal( run( sim, { tool: 'go', args: { place: r.id } } ).ok, true );
	assert.equal( run( sim, { tool: 'do', args: { action: 'gather', place: r.id, count: 1 } } ).ok, true );
	const pieces = sim.resources.available( r, y ), took = sim.state.systems.clock.tick;
	sim.step( PIECE_REGROW - 1 );
	regrown( r, y, pieces, 'a piece before its days' );
	sim.step( 1 );
	regrown( r, y, pieces + 1, 'a piece after its days' );
	text.push( `a piece back ${ ( ( sim.state.systems.clock.tick - took ) / DAY ).toFixed( 0 ) } days after` );

	// a block taken by a way of the check's own, standing again only on clear ground
	const block = ( r.blocks ?? [] ).find( ( b ) => b.over === 0 );
	const quarry = yieldOf( r.kind, 'quarry' );
	v.pos = { ...sim.grid.centreOf( sim.grid.indexAt( block.x, block.z ) ) };
	const reach = sim.grid.centreOf( [ ...Array( 9 ).keys() ].map( ( k ) => sim.grid.indexAt( block.x + ( k % 3 - 1 ) * ( block.r + 0.6 ), block.z + ( Math.floor( k / 3 ) - 1 ) * ( block.r + 0.6 ) ) ).find( ( k ) => sim.grid.open[ k ] === 1 && sim.grid.region[ k ] === sim.grid.main ) );
	v.pos = { ...reach };
	v.prev = { ...reach };
	// (fed and rested, the bag empty: the days of waiting left the islander weak)
	v.bag = {};
	for ( const need of Object.keys( v.needs ) ) sim.setNeed( v.id, need, 100 );
	const quarried = run( sim, { tool: 'do', args: { action: 'quarry', place: r.id, count: r.full } } );
	assert.equal( quarried.ok, true, `the check's way takes the outcrop (${ JSON.stringify( quarried ) })` );
	sim.take();
	if ( sim.resources.left( r.id ) !== 0 || ! sim.grid.openAt( block.x, block.z ) ) list.push( { check: 'never under', text: 'the block taken, its ground not open' } );
	// a body on its ground, then a pile, then a building's site: it waits for each
	const cell = sim.grid.centreOf( sim.grid.indexAt( block.x, block.z ) );
	v.pos = { ...cell };
	v.prev = { ...cell };
	const waits = ( what ) => {

		for ( let t = 0; t < 2 * quarry.regrow; t ++ ) {

			sim.step( 1 );
			if ( stood && t === quarry.regrow + 1 ) stood( sim, r );
			if ( under( sim ) ) {

				list.push( { check: 'never under', text: `a block stood under ${ what }` } );
				return;

			}

		}
		if ( sim.resources.left( r.id ) !== 0 ) list.push( { check: 'never under', text: `it grew with ${ what } on its ground` } );

	};
	act( sim, v.id, [ { tool: 'wait', args: { seconds: 4 * quarry.regrow } } ] );
	waits( 'a body' );
	if ( list.length ) return { list, text: text.join( '; ' ) };
	// a pile put down where the body stands, the body walking off
	v.bag = { stone: 1 };
	assert.equal( run( sim, { tool: 'do', args: { action: 'put', place: 'ground', item: 'stone' } } ).ok, true );
	assert.ok( sim.state.piles.some( ( p ) => sim.grid.indexAt( p.x, p.z ) === sim.grid.indexAt( block.x, block.z ) ), 'the pile lies on the block\'s ground' );
	v.pos = { ...reach };
	v.prev = { ...reach };
	waits( 'a pile' );
	// the pile taken away: it stands, and blocks its ground; a walk that went over it goes round
	const pile = sim.state.piles.find( ( p ) => sim.grid.indexAt( p.x, p.z ) === sim.grid.indexAt( block.x, block.z ) );
	sim.state.piles = sim.state.piles.filter( ( p ) => p !== pile );
	sim.reground();
	const far = { x: 2 * block.x - reach.x, z: 2 * block.z - reach.z };
	sim.walkTo( v.id, far );
	const before = sim.resources.left( r.id );
	for ( let t = 0; t <= quarry.regrow && sim.resources.left( r.id ) === before; t ++ ) {

		sim.step( 1 );
		if ( under( sim ) ) list.push( { check: 'never under', text: 'a walk went over the block' } );

	}
	if ( sim.resources.left( r.id ) === before || sim.grid.openAt( block.x, block.z ) ) list.push( { check: 'never under', text: 'the block did not stand again on clear ground' } );
	text.push( `a block waited for a body and a pile on its ground, stood again once clear` );
	return { list, text: text.join( '; ' ) };

}

// ------------------------------------------------------------------ f: an emptied target, work no one can do

function storyF( world, { agent } = {} ) {

	const sim = game( world, agent );
	builtChest( sim );
	const { r, y } = nearestOutcrop( sim );
	assert.equal( mark( sim, r.id ), null );
	// emptied as soon as someone sets off for it
	const toward = ( s ) => s.state.villagers.filter( ( v ) => v.action?.call.args?.place === r.id );
	let emptied = null;
	const events = play( sim, DAY, { fault: ( s ) => {

		if ( emptied === null && toward( s ).length > 0 ) {

			emptied = s.state.systems.clock.tick;
			s.resources.amountOf( r ).left = s.resources.floor( r, y );
			endSpent( s, r );

		}

	} } );
	const list = always( events );
	// the calls naming it started after it was emptied (one that ends at once has no `began`)
	const began = new Map(), still = [];
	for ( const e of events ) {

		if ( e.kind === 'began' ) began.set( e.who, e );
		if ( e.kind !== 'outcome' ) continue;
		// (a `began` belongs to the one call whose outcome follows it)
		const start = began.get( e.who ), at = start && JSON.stringify( start.call ) === JSON.stringify( e.call ) ? start.tick : e.tick;
		began.delete( e.who );
		if ( e.call.args?.place !== r.id ) continue;
		if ( at > emptied ) still.push( e );

	}
	if ( emptied === null || still.length > 0 ) list.push( { check: 'let go', text: emptied === null ? 'nobody set off' : `${ still.length } calls named it after` } );
	return { list, text: `emptied at ${ ( emptied / HOUR ).toFixed( 2 ) } h; ${ events.filter( ( e ) => e.kind === 'outcome' && e.call.args?.place === r.id ).length } calls named it, none started after` };

}

/** an agent like the stand-in that, once sent to a resource, keeps going back to it */
class Stuck extends StandInAgent {

	target = new Map();
	think( p, who ) {

		const calls = super.think( p, who ), to = calls.find( ( c ) => c.tool === 'go' && p.work.some( ( w ) => w.place === c.args.place && w.construction === undefined ) );
		if ( to && ! this.target.has( who ) ) this.target.set( who, to.args.place );
		return this.target.has( who ) ? [ { tool: 'go', args: { place: this.target.get( who ) } } ] : calls;

	}

}

function storyFNothing( world ) {

	const sim = game( world );
	sim.placeBlueprint( 'cairn', ...( () => {

		const p = placeFirst( sim );
		sim.state.buildings.pop();
		sim.reground();
		return [ p.x, p.z ];

	} )() );
	const events = play( sim, DAY );
	const list = always( events );
	const fished = events.filter( ( e ) => e.kind === 'outcome' && e.outcome === 'done' && e.call.args?.action === 'fish' ).length;
	if ( sim.state.buildings[ 0 ].worked > 0 || fished === 0 ) list.push( { check: 'let go', text: `worked ${ sim.state.buildings[ 0 ].worked }, fished ${ fished }` } );
	return { list, text: `a site needing what nothing gives left as it is; ${ fished } fish caught meanwhile` };

}

// ------------------------------------------------------------------ g: piles beyond sight

/** an agent like the stand-in that knows only the piles in sight */
class Blind extends StandInAgent {

	constructor( sim ) {

		super();
		this.sim = sim;

	}

	think( p, who ) {

		const body = this.sim.villager( who );
		const pile = ( id ) => this.sim.state.piles.find( ( q ) => q.id === id );
		p.seen = p.seen.filter( ( s ) => s.kind !== 'pile' || Math.hypot( pile( s.place ).x - body.pos.x, pile( s.place ).z - body.pos.z ) <= SIGHT );
		return super.think( p, who );

	}

}

/** The open cell of the main ground at least `d` from each point, the nearest such to the first. */
function groundBeyond( sim, points, d ) {

	const grid = sim.grid;
	let best = null, bestD = Infinity;
	for ( let k = 0; k < grid.open.length; k ++ ) {

		if ( grid.region[ k ] !== grid.main ) continue;
		const x = grid.centreX( k ), z = grid.centreZ( k );
		if ( points.some( ( q ) => Math.hypot( x - q.x, z - q.z ) < d ) ) continue;
		const to = Math.hypot( x - points[ 0 ].x, z - points[ 0 ].z );
		if ( to < bestD ) {

			best = { x, z };
			bestD = to;

		}

	}
	return best;

}

/** Items of a kind laid on the ground at a point, as if someone had left them there. */
const lay = ( sim, at, item, n ) => dropAt( sim, { items: { [ item ]: n }, capacity: Infinity }, at, item, n );

function storyG( world, { agent } = {} ) {

	const sim = game( world );
	if ( agent ) sim.agent = agent( sim );
	const site = placeFirst( sim, 'wall' );
	const at = groundBeyond( sim, [ site, sim.state.villagers[ 0 ].pos ], 2 * SIGHT );
	if ( ! at ) return { list: [], text: 'no ground out of sight of the site' };
	lay( sim, at, 'stone', WALL_STONES );
	const piles = new Set( sim.state.piles.map( ( p ) => p.id ) );
	const events = play( sim, DAY );
	const list = always( events );
	const built = events.find( ( e ) => e.kind === 'built' && e.building === site.id );
	const gathered = events.filter( ( e ) => e.kind === 'gathered' && e.item === 'stone' ).reduce( ( n, e ) => n + e.count, 0 );
	const left = sim.state.piles.filter( ( p ) => piles.has( p.id ) ).length;
	if ( ! built || gathered > 0 || left > 0 ) list.push( { check: 'from piles', text: `built ${ built ? ( built.tick / HOUR ).toFixed( 1 ) + ' h' : 'never' }, ${ gathered } stones gathered, ${ left } of the piles still lying` } );
	return { list, text: `${ WALL_STONES } stones lying ${ Math.hypot( at.x - site.x, at.z - site.z ).toFixed( 0 ) } m from a wall's site, brought from there, built at ${ built ? ( built.tick / HOUR ).toFixed( 1 ) + ' h' : 'never' }, ${ gathered } gathered` };

}

// ------------------------------------------------------------------ h: carrying in what lies about

/** an agent like the stand-in that never carries a pile in */
class NoHaul extends StandInAgent {

	think( p, who ) {

		p.work = p.work.filter( ( w ) => w.haul === undefined );
		return super.think( p, who );

	}

}

/** an agent like the stand-in to which every pile of branches is work to carry in, room or not */
class Greedy extends StandInAgent {

	constructor( sim ) {

		super();
		this.sim = sim;

	}

	think( p, who ) {

		for ( const pile of this.sim.state.piles ) if ( pile.items.branch && ! p.work.some( ( w ) => w.place === pile.id ) ) p.work.push( { place: pile.id, kind: 'pile', haul: { branch: pile.items.branch }, by: [] } );
		return super.think( p, who );

	}

}

function storyH( world, { agent, room = false } = {} ) {

	const sim = game( world );
	if ( agent ) sim.agent = agent( sim );
	const chest = builtChest( sim ), store = sim.state.buildings[ 0 ];
	// room for ROOM_BRANCHES branches only, the rest filled with what nobody takes out
	if ( room ) store.items = { sand: ( 100 - ROOM_BRANCHES ) / 5 };
	const { r } = nearestSource( sim, 'branch' );
	lay( sim, r, 'branch', LYING_BRANCHES );
	const events = play( sim, DAY );
	const list = always( events );
	const inChest = store.items.branch ?? 0;
	const lying = sim.state.piles.reduce( ( n, p ) => n + ( p.items.branch ?? 0 ), 0 );
	const carried = sim.state.villagers.reduce( ( n, v ) => n + ( v.bag.branch ?? 0 ), 0 );
	const full = ( 100 - weightOf( store.items ) ) < 1;
	if ( inChest + lying + carried !== LYING_BRANCHES || ( room ? ! full || carried > 0 : inChest !== LYING_BRANCHES ) ) list.push( { check: 'hauled', text: `${ inChest } in the chest, ${ lying } lying, ${ carried } carried; the chest ${ full ? 'full' : 'with room' }` } );
	const down = events.filter( ( e ) => e.kind === 'outcome' && e.outcome === 'done' && e.call.args?.action === 'put' && e.call.args.place === 'ground' && e.call.args.item === 'branch' );
	if ( down.length > 0 ) list.push( { check: 'no round', text: `branches carried and put down again ${ down.length } times` } );
	return { list, text: `${ LYING_BRANCHES } branches lying by ${ r.id }, ${ room ? `room for ${ ROOM_BRANCHES }: ` : '' }${ inChest } carried into ${ chest.id }, ${ lying } still lying` };

}

// ------------------------------------------------------------------ i: what is on its way

/** an agent like the stand-in that does not count what is on its way */
class NoComing extends StandInAgent {

	think( p, who ) {

		for ( const w of p.work ) delete w.coming;
		return super.think( p, who );

	}

}

function storyI( world, { agent } = {} ) {

	const sim = game( world, agent );
	const site = placeFirst( sim );
	// the first islander far off with most of the branches, setting off for the site
	const v = sim.state.villagers[ 0 ], far = farthestOpen( sim.grid, site );
	v.pos = { ...far };
	v.prev = { ...far };
	v.bag = { branch: CHEST_BRANCHES - LACK };
	assert.equal( act( sim, v.id, [ { tool: 'go', args: { place: site.id } } ] )[ 0 ].ok, true );
	const events = play( sim, DAY, { stop: ( s ) => s.state.buildings[ 0 ].worked > 0 } );
	const list = always( events );
	const gathered = events.filter( ( e ) => e.kind === 'gathered' && e.item === 'branch' ).reduce( ( n, e ) => n + e.count, 0 );
	const begun = sim.state.buildings[ 0 ].worked > 0;
	if ( ! begun || gathered > 2 * LACK ) list.push( { check: 'only what lacks', text: `${ gathered } branches gathered for a lack of ${ LACK }, the work ${ begun ? 'begun' : 'not begun' }` } );
	return { list, text: `${ CHEST_BRANCHES - LACK } branches on their way from ${ Math.hypot( far.x - site.x, far.z - site.z ).toFixed( 0 ) } m, ${ gathered } gathered for the ${ LACK } lacking` };

}

// ------------------------------------------------------------------ j: day and night

/** an agent like the stand-in that sleeps by the old rule: below 30 energy at any hour, below 70 at
 * night (22:00 to 6:00), until rested */
class Drifter extends StandInAgent {

	think( p, who ) {

		const night = p.time.hour >= 22 || p.time.hour < 6;
		if ( p.body.energy < 30 || ( night && p.body.energy < 70 ) ) return [ { tool: 'do', args: { action: 'sleep' } } ];
		// (its own bed time never comes)
		return super.think( { ...p, time: { ...p.time, hour: 12 } }, who );

	}

}

/** the hour of the day of a tick (a fraction) */
const hourOf = ( sim, tick ) => ( sim.state.systems.clock.startHour + tick / HOUR ) % 24;

function storyJ( world, { agent } = {} ) {

	const sim = game( world, agent );
	placeFirst( sim );
	for ( const item of [ 'stone', 'branch' ] ) {

		const source = nearestSource( sim, item );
		if ( source ) assert.equal( mark( sim, source.r.id ), null );

	}
	const ids = sim.state.villagers.map( ( v ) => v.id );
	const events = play( sim, NIGHTS * DAY );
	const list = always( events );
	// each islander's spells of sleep: from a sleep's start to the end of the sleeps that follow it at once
	const spells = new Map(), began = new Map();
	for ( const e of events ) {

		if ( e.call?.args?.action !== 'sleep' ) continue;
		if ( e.kind === 'began' ) began.set( e.who, e.tick );
		if ( e.kind !== 'outcome' || ! began.has( e.who ) ) continue;
		const mine = spells.get( e.who ) ?? [], start = began.get( e.who );
		began.delete( e.who );
		if ( mine.length && mine.at( - 1 ).end >= start - 1 ) mine.at( - 1 ).end = e.tick;
		else mine.push( { start, end: e.tick } );
		spells.set( e.who, mine );

	}
	const all = [];
	const told = ( h ) => `${ Math.floor( h ) }:${ String( Math.floor( h % 1 * 60 ) ).padStart( 2, '0' ) }`;
	for ( const id of ids ) {

		// a sleep its death ended is no night's
		const died = events.find( ( e ) => e.kind === 'died' && e.who === id ), mine = ( spells.get( id ) ?? [] ).filter( ( x ) => ! died || x.end < died.tick );
		const nights = died ? Math.floor( ( died.tick - ( BED_TO - sim.state.systems.clock.startHour ) * HOUR ) / DAY ) : NIGHTS;
		all.push( ...mine );
		if ( mine.length < nights ) list.push( { check: 'night', text: `${ id } slept ${ mine.length } nights of ${ nights }` } );
		for ( const { start, end } of mine ) {

			const s = hourOf( sim, start ), e = hourOf( sim, end );
			if ( s < BED_FROM || s > BED_TO || e < WAKE_FROM || e > WAKE_TO ) list.push( { check: 'night', text: `${ id } slept from ${ told( s ) } to ${ told( e ) } on day ${ Math.floor( start / DAY ) + 1 }` } );

		}

	}
	const range = ( f ) => all.length ? `${ told( Math.min( ...all.map( f ) ) ) }-${ told( Math.max( ...all.map( f ) ) ) }` : 'none';
	return { list, text: `${ all.length } nights' sleep in ${ NIGHTS } days, to bed ${ range( ( x ) => hourOf( sim, x.start ) ) }, up ${ range( ( x ) => hourOf( sim, x.end ) ) }` };

}

// ------------------------------------------------------------------ k to o: thirst

/** the days of an ordinary stretch and the game seeds it is played on; the hot hours of a hot day,
 * its air and a mild day's (°C) */
const SEEDS = [ 1, 2, 3 ], HOT_FROM = 10, HOT_TO = 18, HOT_AIR = 38, MILD_AIR = 25;

/** Whether a resource is a palm: of a kind whose way gives a coconut. */
const isPalm = ( r ) => yieldsOf( r.kind ).some( ( y ) => y.item === 'coconut' );
/** the place an islander's action under way is at or goes to */
const placeOf = ( v ) => v.action?.call.args?.place;

/** Plays `days` days of a game on a world (`chests` built first), watching each walk to a palm as it
 * begins: one to a palm someone else is on while a palm it knows (resources.ts `nearestResources`)
 * bears and nobody is on it is a shared palm. `air( sim )` sets the air each tick (none: the
 * island's). Returns the events, the drinks, the hydration lost (what it started at and drank, less
 * where it ended) and its lowest after the first evening. */
function thirsty( world, { seed = 1, chests = 0, agent, days = NIGHTS, air = null } = {} ) {

	const sim = newGame( world, { seed } );
	sim.agent = typeof agent === 'function' ? agent( sim ) : agent ?? new StandInAgent();
	for ( let n = 0; n < chests; n ++ ) builtChest( sim );
	const start = new Map( sim.state.villagers.map( ( v ) => [ v.id, v.needs.hydration ] ) );
	const events = [], shared = [], was = new Map();
	let low = 100;
	for ( let t = 1; t <= days * DAY; t ++ ) {

		if ( air ) sim.airOverride = air( sim );
		sim.step( 1 );
		events.push( ...sim.take() );
		for ( const v of sim.state.villagers ) {

			if ( t > 12 * HOUR ) low = Math.min( low, v.needs.hydration );
			const action = v.action, began = action && action !== was.get( v.id );
			was.set( v.id, action );
			const r = began && action.call.tool === 'go' && sim.resources.get( placeOf( v ) );
			if ( ! r || ! isPalm( r ) ) continue;
			const on = ( id ) => sim.state.villagers.some( ( u ) => u !== v && placeOf( u ) === id );
			const free = nearestResources( sim, v.pos ).find( ( p ) => isPalm( p ) && p !== r && ! on( p.id ) );
			if ( on( r.id ) && free ) shared.push( `${ v.id } to ${ r.id } at ${ ( t / HOUR ).toFixed( 1 ) } h, ${ free.id } free` );

		}

	}
	const drinks = events.filter( ( e ) => e.kind === 'outcome' && e.outcome === 'done' && e.call.tool === 'use' && e.call.args?.item === 'coconut' ).length;
	let lost = 0;
	for ( const v of sim.state.villagers ) lost += start.get( v.id ) - v.needs.hydration;
	lost += drinks * COCONUT_WATER;
	return { sim, events, shared, drinks, lost, low };

}

/** k: ten ordinary days, without a chest and with two built, on each seed. */
function storyK( world, { agent, seeds = SEEDS, chests = [ 0, 2 ] } = {} ) {

	const list = [], text = [];
	for ( const seed of seeds ) for ( const n of chests ) {

		const run = thirsty( world, { seed, chests: n, agent } );
		for ( const f of always( run.events ) ) list.push( { check: f.check, text: `seed ${ seed }, ${ n } chests: ${ f.text }` } );
		if ( run.shared.length ) list.push( { check: 'shared palm', text: `seed ${ seed }, ${ n } chests: ${ run.shared[ 0 ] } (${ run.shared.length } in all)` } );
		// (those who died of old age among them)
		const people = run.sim.state.villagers.length + run.sim.state.systems.life.dead.length;
		text.push( `seed ${ seed } ${ n } chests ${ ( run.drinks / people / NIGHTS ).toFixed( 1 ) } drinks a day, lowest ${ run.low.toFixed( 0 ) }` );

	}
	return { list, text: `ten days: ${ text.join( '; ' ) }` };

}

/** m: a palm picked bare by one islander (no agent) ripens a coconut every COCONUT_REGROW and is
 * whole after COCONUTS_PER_PALM of them. */
function storyM( world, { early } = {} ) {

	const list = [], sim = newGame( world, { seed: 1 } );
	const start = sim.state.villagers[ 0 ].pos;
	const palm = sim.resources.list.filter( ( r ) => isPalm( r ) && reachable( sim, r ) ).sort( ( a, b ) => Math.hypot( a.x - start.x, a.z - start.z ) - Math.hypot( b.x - start.x, b.z - start.z ) )[ 0 ];
	const y = yieldOf( palm.kind, 'gather' );
	assert.equal( run( sim, { tool: 'go', args: { place: palm.id } } ).ok, true );
	assert.deepEqual( run( sim, { tool: 'do', args: { action: 'gather', place: palm.id, count: COCONUTS_PER_PALM } } ), { ok: true, value: `took ${ COCONUTS_PER_PALM } coconut from ${ palm.id }` } );
	const picked = sim.state.systems.clock.tick;
	const ripe = ( want, label ) => {

		if ( sim.resources.available( palm, y ) !== want ) list.push( { check: 'regrow', text: `${ label }: ${ sim.resources.available( palm, y ) }, ${ want } expected` } );

	};
	ripe( 0, 'picked bare' );
	if ( early ) early( sim, palm );
	for ( let n = 1; n <= COCONUTS_PER_PALM; n ++ ) {

		sim.step( picked + n * COCONUT_REGROW - 1 - sim.state.systems.clock.tick );
		ripe( n - 1, `${ n * COCONUT_REGROW - 1 } s after` );
		sim.step( 1 );
		ripe( n, `${ n * COCONUT_REGROW } s after` );

	}
	if ( sim.resources.amounts[ palm.id ] ) list.push( { check: 'regrow', text: 'whole, but still kept' } );
	return { list, text: `${ palm.id } picked bare at ${ ( picked / HOUR ).toFixed( 1 ) } h, a coconut every ${ COCONUT_REGROW / HOUR } h, whole in ${ COCONUTS_PER_PALM * COCONUT_REGROW / HOUR } h` };

}

/** n: the island without its palms, ten days with two chests: hydration holds where it started, and
 * nobody is harmed or reaches for a coconut. `fault( sim )` may break it as the game begins. */
function storyN( world, { fault } = {} ) {

	const dry = { ...world, resources: world.resources.filter( ( r ) => ! isPalm( r ) ) };
	const run = thirsty( dry, { chests: 2, agent: fault ? ( sim ) => ( fault( sim ), new StandInAgent() ) : undefined } );
	const list = always( run.events );
	const named = run.events.find( ( e ) => e.kind === 'outcome' && JSON.stringify( e.call ).includes( 'coconut' ) );
	if ( named ) list.push( { check: 'harms nobody', text: `${ named.who } called ${ JSON.stringify( named.call ) }` } );
	const held = run.sim.state.villagers.filter( ( v ) => v.needs.hydration !== 80 );
	if ( held.length ) list.push( { check: 'harms nobody', text: `hydration moved: ${ held.map( ( v ) => `${ v.id } ${ v.needs.hydration.toFixed( 1 ) }` ).join( ', ' ) }` } );
	return { list, text: `${ run.sim.resources.list.length } resources, no palm: hydration held at 80, ${ run.drinks } drinks` };

}

/** o: two days hot from HOT_FROM to HOT_TO (HOT_AIR) against two mild ones (MILD_AIR all day):
 * hydration falls faster in the hot hours by its heat cost, so the water lost is the mild days' times
 * ( 24 + hours x cost ) / 24, and nobody goes critical. `hot`: the hot day's air (a fault's). */
function storyO( world, { hot = HOT_AIR } = {} ) {

	const days = 2, hours = HOT_TO - HOT_FROM;
	const mild = thirsty( world, { days, air: () => MILD_AIR } );
	const warm = thirsty( world, { days, air: ( sim ) => {

		const h = ( sim.state.systems.clock.startHour + sim.state.systems.clock.tick / HOUR ) % 24;
		return h >= HOT_FROM && h < HOT_TO ? hot : MILD_AIR;

	} } );
	const list = [ ...always( mild.events ), ...always( warm.events ) ];
	const ratio = warm.lost / mild.lost, expected = ( 24 + hours * HYDRATION_HEAT * ( HOT_AIR - COMFORT_HIGH ) ) / 24;
	if ( Math.abs( ratio - expected ) > 0.01 ) list.push( { check: 'hot', text: `a hot day lost ${ ratio.toFixed( 3 ) } times the water of a mild one, ${ expected.toFixed( 3 ) } expected` } );
	return { list, text: `${ hours } h at ${ HOT_AIR } °C a day: ${ warm.drinks } drinks against ${ mild.drinks }, water lost ${ ratio.toFixed( 3 ) } times a mild day's` };

}

/** an agent that never drinks */
const parched = () => new StandInAgent( ( _who, call ) => call.tool === 'use' && call.args?.item === 'coconut' );
/** one that does not see who is on a resource */
class Crowd extends StandInAgent {

	think( p, who ) {

		return super.think( { ...p, seen: p.seen.map( ( s ) => s.shows?.by ? { ...s, shows: { ...s.shows, by: [] } } : s ) }, who );

	}

}

// ------------------------------------------------------------------ the island's stories

for ( const [ story, tell ] of [ [ 'a', storyA ], [ 'b', storyB ], [ 'b full', ( w ) => storyB( w, { full: true } ) ], [ 'c', storyC ], [ 'f', storyF ], [ 'g', storyG ], [ 'h', storyH ], [ 'h room', ( w ) => storyH( w, { room: true } ) ], [ 'i', storyI ], [ 'j', storyJ ], [ 'k', storyK ], [ 'm', storyM ], [ 'n', storyN ], [ 'o', storyO ] ] ) {

	if ( [ 'b', 'c', 'f' ].includes( story ) && ! nearestOutcrop( newGame( input, { seed: 1 } ) ) ) {

		console.log( `${ story } on ${ name }: no outcrop to mark` );
		continue;

	}
	const result = tell( input );
	kept( story, name, result.list );
	console.log( `${ story } on ${ name }: ${ result.text }` );

}
if ( world ) {

	console.log( `verify-gathering: all checks passed on ${ name } (${ assertions() } assertions)` );
	process.exit( 0 );

}
{

	const d = storyD( input );
	kept( 'd', name, d.list );
	console.log( `d on ${ name }: ${ d.text }` );

}

// ------------------------------------------------------------------ the marks through the session

{

	// (every kind of the land gives something now: a kind of the check's own, a reed by a palm, gives
	// nothing)
	const palm = input.resources.find( ( r ) => r.kind === 'palm' );
	const reed = { id: 'reed:0,0', kind: 'reed', x: palm.x, z: palm.z, full: 1, size: 1 };
	const reeds = { ...input, resources: [ ...input.resources, reed ] };
	const session = new Session( reeds, new StandInAgent() );
	const sim = newGame( reeds, { seed: 1 } );
	session.install( sim );
	const heard = [];
	session.listen( ( e ) => heard.push( e ) );
	const { r } = nearestOutcrop( sim );
	assert.equal( session.mark( 'stone:99,99' ), 'There is no stone:99,99 on the island', 'an unknown resource' );
	assert.equal( session.mark( reed.id ), `Nothing can be taken from ${ reed.id } yet`, 'a kind nothing can be taken from' );
	assert.equal( session.mark( r.id, 'fell' ), `${ r.id } cannot be taken by fell`, 'a way its kind lacks' );
	assert.equal( typeof session.mark( 7 ), 'string', 'a place that is not a text' );
	assert.equal( typeof session.mark( r.id, 3 ), 'string', 'a way that is not a text' );
	assert.equal( session.unmark( r.id ), `${ r.id } is not marked`, 'clearing what is not marked' );
	assert.deepEqual( sim.state.systems.marks.list, [], 'nothing marked by a refusal' );
	assert.equal( session.mark( r.id ), null );
	assert.deepEqual( sim.state.systems.marks.list, [ { place: r.id, action: 'gather', tick: 0 } ], 'marked for its kind\'s first way' );
	assert.equal( session.mark( r.id, 'gather' ), `${ r.id } is marked to gather already` );
	assert.equal( session.unmark( r.id ), null );
	assert.deepEqual( sim.state.systems.marks.list, [], 'cleared' );
	assert.deepEqual( heard.filter( ( e ) => e.kind === 'marked' || e.kind === 'unmarked' ).map( ( e ) => `${ e.kind } ${ e.place } ${ e.action }` ), [ `marked ${ r.id } gather`, `unmarked ${ r.id } gather` ], 'an event each, heard as the call returns' );
	console.log( 'marks: set and cleared through the session; an unknown resource, a kind nothing can be taken from, a way its kind lacks, a mark there or not there and arguments that are not texts refused with a reason' );

}

// ------------------------------------------------------------------ content of the check's own

register( {
	items: [ { id: 'pearl', weight: 0.01, uses: {} }, { id: 'amber', weight: 0.01, uses: {} } ],
	buildings: [ { id: 'cairn', radius: 0.5, work: 600, materials: { pearl: 1 } } ],
	yields: [ { id: 'quarry', of: 'stone', item: 'amber', each: 1, work: 1, ability: 'strength', own: true, from: 'left', most: 1e6, regrow: HOUR } ],
} );
{

	const e = storyE( input );
	kept( 'e', '1 medium', e.list );
	console.log( `e on 1 medium: ${ e.text }` );
	const f = storyFNothing( input );
	kept( 'f', '1 medium', f.list );
	console.log( `f on 1 medium: ${ f.text }` );

}

// ------------------------------------------------------------------ planted faults

{

	caught( 'a', 'adds up', storyA( input, { fault: ( sim, t ) => {

		const v = sim.state.villagers.find( ( u ) => u.bag.branch );
		if ( t > 600 && v && ! sim.lost ) {

			v.bag.branch -= 1;
			sim.lost = true;

		}

	} } ).list );
	caught( 'a', 'built', storyA( input, { agent: idle } ).list );
	caught( 'a', 'critical', storyA( input, { fault: ( sim, t ) => t === 100 && sim.setNeed( 'v1', 'satiety', 10 ) } ).list );
	caught( 'a', 'loop', storyA( input, { agent: stubborn } ).list );
	caught( 'a', 'loop', storyA( input, { agent: wanderer } ).list );
	caught( 'b', 'blocks stay', storyB( input, { end: ( sim, r ) => sim.resources.amountOf( r ).left -= 1 } ).list );
	caught( 'b', 'adds up', storyB( input, { end: ( sim ) => sim.state.piles.length ? sim.state.piles.pop() : sim.state.buildings[ 0 ].items.stone -= 1 } ).list );
	caught( 'b', 'mark ends', storyB( input, { end: ( sim, r ) => sim.state.systems.marks.list.push( { place: r.id, action: 'gather', tick: 0 } ) } ).list );
	caught( 'b', 'next chest', storyB( input, { full: true, fault: ( sim, t ) => t === 1 && ( sim.state.buildings[ 1 ].items = { fish: 100 } ) } ).list );
	caught( 'b', 'stored', storyB( input, { full: true, end: ( sim ) => sim.state.villagers[ 0 ].bag.branch = ( sim.state.villagers[ 0 ].bag.branch ?? 0 ) + 1 } ).list );
	caught( 'b', 'heavy stays', storyB( input, { agent: new Hoarder() } ).list );
	caught( 'g', 'from piles', storyG( input, { agent: ( sim ) => new Blind( sim ) } ).list );
	caught( 'h', 'hauled', storyH( input, { agent: () => new NoHaul() } ).list );
	caught( 'h', 'no round', storyH( input, { room: true, agent: ( sim ) => new Greedy( sim ) } ).list );
	caught( 'i', 'only what lacks', storyI( input, { agent: new NoComing() } ).list );
	caught( 'j', 'night', storyJ( input, { agent: new Drifter() } ).list );
	caught( 'c', 'divide', storyC( input, { agent: new Herd() } ).list );
	caught( 'd', 'same', storyD( input, { nudge: ( sim ) => sim.state.systems.rng.state += 1 } ).list );
	caught( 'f', 'let go', storyF( input, { agent: new Stuck() } ).list );
	caught( 'e', 'regrow', storyE( input, { early: ( sim, shrub ) => sim.resources.amounts[ shrub.id ].bears.gather = 1 } ).list );
	caught( 'e', 'never under', storyE( input, { stood: ( sim, r ) => {

		sim.resources.amountOf( r ).left = 1;
		sim.reground();

	} } ).list );
	caught( 'k', 'critical', storyK( input, { agent: parched, seeds: [ 1 ], chests: [ 2 ] } ).list );
	caught( 'k', 'shared palm', storyK( input, { agent: () => new Crowd(), seeds: [ 1 ], chests: [ 0 ] } ).list );
	caught( 'm', 'regrow', storyM( input, { early: ( sim, palm ) => sim.resources.amounts[ palm.id ].bears.gather = 1 } ).list );
	caught( 'n', 'critical', storyN( input, { fault: ( sim ) => sim.falling = new Set( Object.keys( sim.state.villagers[ 0 ].needs ) ) } ).list );
	caught( 'o', 'hot', storyO( input, { hot: MILD_AIR } ).list );
	console.log( `planted faults: each caught by its own expectation (${ planted.join( ', ' ) })` );

}

console.log( `verify-gathering: all checks passed (${ assertions() } assertions)` );
