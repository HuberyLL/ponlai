// Checks what an islander knows of the island: only what it has seen, how it comes to see more, and how that is told.
//
// It plays the simulation headless in node on the island of tools/game/game-fixture.mjs and asserts
// what the rules of seen places promise (packages/game/sim/known.ts, the `explore` action of
// content/actions.ts, and what the brain reads of both). Run it after a change to them; it is part
// of `npm run check`.
//
// Usage:
//   node tools/game/verify-known.mjs [--only part]
//
// Options:
//   --only PART   only the part named (a name below) and its planted faults
//
// The parts, each a set of promises:
// - ground: a new islander knows what grows within SIGHT of it and nothing farther than a patch of
//   ground beyond; what it walks by it knows from then on, wherever it is, and one asleep comes to
//   know nothing.
// - unseen: nothing it has not seen reaches it. What it perceives, what it can do and what its mind
//   reads are the same, byte for byte, whether or not the ground it has not seen bears anything, and
//   whether or not a building and a pile stand out there; no such building is a landmark or a number
//   in what it hears of; and an action goes to none of them.
// - put there: a site is known to all, and stays known once built; someone who comes after knows
//   the building only once in sight of it, or of someone at it; a pile seen is known from afar, and
//   forgotten by all once it is gone.
// - sides: with one stretch of ground left unseen, the one side to look round to is the one it lies
//   to on a map with north up, for each of the eight; the look goes there; with all seen there is
//   none, and out over the sea there is none. Every side with ground not seen that can be walked to
//   is there, on an island whose lagoon lies across the straight way too.
// - a look: a look round goes on until something new to it comes in sight, the side has no more, or
//   A_LOOK is over as a stretch ends; its end tells of every stand, place and heap on the ground it
//   found, once each; another walk's, only
//   of a kind it had known none of, or a building. A game saved and loaded midway plays on the same,
//   byte for byte.
// - words: what is told of a look or a walk, word for word, in both languages.
// - spent: that what it knows of a kind is all picked, told of one and of several, and not of a kind
//   it knows none of.
// - older save: a save from before (format 45) comes out with everyone knowing the whole island, the
//   rest as it was, and one who comes after knowing what it sees.
// - living: an islander who knows of no palm finds one and drinks, with the stand-in alone.
//
// Planted faults: each promise is shown to fail. The rules are loaded again with one line of their
// source changed (FAULTS), and the part must fail with the message named (planted-faults.mjs).
//
// Output: on stdout a line per part with what it measured, a line for the planted faults, then
// `verify-known: all checks passed` with the count of assertions. A failed assertion prints node's
// assertion error on stderr.
//
// GPU lock and browser: neither. Cost: about a minute, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every assertion holds; 1 one failed or an error; 2 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { assert } from '../kit/assert-count.mjs';
import { HOUR, VERSION, cellNear, farthestOpen, inland, input, placeFirst, seenAll, showAround, worldInput } from './game-fixture.mjs';
import { checkParts } from './planted-faults.mjs';

const KNOWN = 'sim/known.ts', ACTIONS = 'sim/content/actions.ts';
/** The faults: the part each must fail, the file (under packages/game/), the text changed, what
 * stands in its place and the message it fails with. */
const FAULTS = [
	[ 'ground', KNOWN, 'reach = Math.round( SIGHT / grid.size )', 'reach = Math.round( 1.5 * SIGHT / grid.size )', /knows nothing farther/ ],
	[ 'ground', KNOWN, 'reach = Math.round( SIGHT / grid.size )', 'reach = Math.round( SIGHT / 2 / grid.size )', /all it has walked by/ ],
	[ 'ground', KNOWN, 'if ( isAware( body ) && looked', 'if ( looked', /asleep/ ],
	[ 'ground', 'sim/Sim.ts', '			look( this, v );\n', '', /all it has walked by/ ],
	[ 'unseen', 'sim/agent.ts', 'nearestResources( sim, body.pos, ( r ) => knowsGround( sim, body, r ) )', 'nearestResources( sim, body.pos )', /has none to go to/ ],
	[ 'unseen', KNOWN, 'if ( knowsGround( sim, body, r ) && reachable( sim, r ) )', 'if ( reachable( sim, r ) )', /knows of none of what grows/ ],
	[ 'unseen', 'sim/agent.ts', 'nearestPiles( sim, item, body.pos, ( one ) => knowsPlaced( body, one ) )', 'nearestPiles( sim, item, body.pos )', /whatever was put where it has not been/ ],
	[ 'unseen', 'sim/agent.ts', 'sim.state.buildings.filter( knows )', 'sim.state.buildings', /whatever was put where it has not been/ ],
	[ 'unseen', 'sim/agent.ts', 'landmark = landmarkAt( sim.state, body.pos, SIGHT, undefined, knows );', 'landmark = landmarkAt( sim.state, body.pos, 1000 );', /whatever was put where it has not been/ ],
	[ 'unseen', 'sim/agent.ts', 'workOf( sim, on, knows )', 'workOf( sim, on )', /whatever was put where it has not been/ ],
	[ 'unseen', 'sim/senses.ts', '{ event: asKnown( sim, v, e ) }', '{ event: e }', /no landmark to it/ ],
	[ 'unseen', 'sim/senses.ts', '( x === b || known( x ) )', 'true', /no part in the numbering/ ],
	[ 'unseen', ACTIONS, 'nearestTaking( sim, body.pos, own, ( one ) => knowsGround( sim, body, one ) )', 'nearestTaking( sim, body.pos, own, () => true )', /goes to none it has not seen/ ],
	[ 'unseen', ACTIONS, 'nearestPiles( sim, item, body.pos, ( pile ) => knowsPlaced( body, pile ) )[ 0 ]', 'nearestPiles( sim, item, body.pos )[ 0 ]', /goes to no pile it has not seen/ ],
	[ 'unseen', 'sim/content/sea.ts', 'body ? edge.cells.filter( ( k ) => knowsCell( sim, body, k ) ) : edge.cells', 'edge.cells', /goes down to no beach it has not seen/ ],
	[ 'unseen', 'sim/agent.ts', 'landmarkAt( sim.state, sim.resources.get( place.id )!, SIGHT, undefined, knows )', 'landmarkAt( sim.state, sim.resources.get( place.id )!, SIGHT )', /is no landmark of what it sees/ ],
	[ 'unseen', 'sim/agent.ts', 'landmarkAt( sim.state, lying, SIGHT, undefined, knows )', 'landmarkAt( sim.state, lying, SIGHT )', /is no landmark of what it sees/ ],
	[ 'unseen', 'sim/agent.ts', 'landmarkAt( sim.state, pile, SIGHT, undefined, knows )', 'landmarkAt( sim.state, pile, SIGHT )', /is no landmark of what it sees/ ],
	[ 'unseen', 'sim/agent.ts', ' || knowsGround( sim, body, sim.resources.get( id )! )', ' || true', /what someone in sight stands at/ ],
	[ 'unseen', ACTIONS, '|| ! p.known[ SEA ] ?', '?', /the sea is no place/ ],
	[ 'put there', KNOWN, 'if ( isBuilt( b ) && ! inSight ) continue;', 'if ( ! inSight ) continue;', /stays known once built/ ],
	[ 'put there', KNOWN, 'return ! isBuilt( b ) || knowsPlaced( body, b );', 'return knowsPlaced( body, b );', /a site is known at once/ ],
	[ 'put there', KNOWN, ' || villagers.some( ( v ) => v !== body && distance( v.pos, body.pos ) <= SIGHT && atBuilding( sim.grid, b, v.pos ) )', '', /someone in sight stands at/ ],
	[ 'put there', 'sim/piles.ts', '	forget( sim, pile.id );\n', '', /forgotten by all/ ],
	[ 'put there', KNOWN, 'known.things[ pile.id ] = true;', 'continue;', /a pile seen is known from afar/ ],
	[ 'sides', KNOWN, 'south < 0 ? \'north\' : \'south\'', 'south > 0 ? \'north\' : \'south\'', /the side it lies to/ ],
	[ 'sides', KNOWN, 'east > 0 ? \'east\' : \'west\'', 'east < 0 ? \'east\' : \'west\'', /the side it lies to/ ],
	[ 'sides', KNOWN, 'const HALF_SIDE = 0.41421356237309503;', 'const HALF_SIDE = 0.8;', /the side it lies to/ ],
	[ 'sides', KNOWN, 'if ( cell < 0 ) continue;', 'if ( cell < 0 ) { if ( pi % 7 === 0 ) found.set( sideOf( pi - i0, pj - j0 ), k ); continue; }', /all seen|over the sea|can be walked/ ],
	[ 'sides', KNOWN, 'if ( has( body.known.land, patch ) ) continue;', '', /with all seen/ ],
	[ 'sides', KNOWN, '			queue.push( patch );\n			if ( has( body.known.land, patch ) ) continue;', '			if ( has( body.known.land, patch ) ) { queue.push( patch ); continue; }', /every side with ground not seen/ ],
	[ 'a look', ACTIONS, 'const cell = doing.struck || ', 'const cell = ', /ends where something new/ ],
	[ 'a look', ACTIONS, ' || sim.state.systems.clock.tick - doing.since >= A_LOOK', '', /goes on no longer than/ ],
	[ 'a look', KNOWN, 'stands.set( stand?.[ 0 ] ?? r.id, r.kind )', 'stands.set( r.id, r.kind )', /tells of every stand/ ],
	[ 'a look', KNOWN, 'found.push( ...Object.keys( pile.items ).map( ( item ) => ( { kind: heapOf( item ), told: false } ) ) );', '', /tells of what lies on the ground/ ],
	[ 'a look', KNOWN, 'if ( all || told ||', 'if ( all ||', /another walk tells of a kind/ ],
	[ 'a look', KNOWN, 'if ( all || told ||', 'if ( true ||', /nothing of a kind it knew/ ],
	[ 'words', 'brain/Remembering.ts', 'if ( e.does === \'explore\' ) return e.outcome === \'failed\' || ( isDone( e ) && ! e.saw );', 'if ( e.does === \'explore\' ) return true;', /broken off with nothing found|found something/ ],
	[ 'words', 'brain/Remembering.ts', 'if ( ! told && ! saw ) continue;', 'if ( ! told ) continue;', /found something/ ],
	[ 'words', 'brain/Remembering.ts', 'side: t.side( args.side ),', 'side: args.side,', /found nothing/ ],
	[ 'words', 'brain/Reading.ts', '[ 9, \'few\' ]', '[ 3, \'few\' ]', /several of a kind/ ],
	[ 'spent', 'brain/Reading.ts', 'if ( n > 0 ) bare.push(', 'bare.push(', /knows none of/ ],
	[ 'spent', 'brain/Reading.ts', '`spent.${ n > 1 ? \'many\' : \'one\' }.', '`spent.${ \'many\' }.', /the one it knows/ ],
	[ 'older save', 'migrations.ts', 'fill( - 1 )', 'fill( 0 )', /the whole island/ ],
	[ 'older save', 'migrations.ts', 'things: Object.fromEntries( put )', 'things: {}', /the whole island/ ],
	[ 'living', 'sim/standin.ts', '			?? this.look( p );', ';', /finds a palm and drinks/ ],
];

const ADULTS = [ { sex: 'male', age: 30 }, { sex: 'female', age: 30 }, { sex: 'male', age: 30 } ];
const gap = ( a, b ) => Math.hypot( a.x - b.x, a.z - b.z );
/** a patch of ground is this wide (m): how far beyond sight what is known may lie, at most its diagonal */
const PATCH = 2, EDGE = PATCH * Math.SQRT2;

/** A game of `n` grown islanders up and about, with no agent. */
function game( m, n = 1, options = {}, island = input ) {

	const sim = m.newGame( island, { seed: 3, bodies: ADULTS.slice( 0, n ), ...options } );
	for ( const v of sim.state.villagers ) Object.assign( v, { recent: [], lying: false } );
	sim.take();
	return sim;

}

/** puts a body on a spot, knowing of the island what it sees from there */
function wakeAt( m, sim, v, p ) {

	Object.assign( v, { pos: { ...p }, prev: { ...p }, path: null, action: null, activity: null } );
	v.known = m.newKnown( sim, v );

}

/** the open cell of the main ground nearest the middle of the island with none of `kind` within `d` */
function without( sim, kind, d ) {

	const of = sim.resources.list.filter( ( r ) => r.kind === kind ), { grid } = sim;
	let best = - 1, least = Infinity;
	for ( let k = 0; k < grid.open.length; k ++ ) if ( grid.region[ k ] === grid.main ) {

		const p = grid.centreOf( k ), away = Math.hypot( p.x - inland.start.x, p.z - inland.start.z );
		if ( away < least && of.every( ( r ) => gap( r, p ) > d ) ) [ best, least ] = [ k, away ];

	}
	assert.ok( best >= 0, `the island has ground with no ${ kind } within ${ d } m` );
	return grid.centreOf( best );

}

const knownOf = ( m, sim, v ) => new Set( sim.resources.list.filter( ( r ) => m.knowsGround( sim, v, r ) ).map( ( r ) => r.id ) );
/** shows an islander the one patch of ground that bears a resource */
function showGround( sim, v, r ) {

	const { grid } = sim, k = grid.indexAt( r.x, r.z ), patch = Math.floor( Math.floor( k / grid.cols ) / 4 ) * grid.cols / 4 + Math.floor( k % grid.cols / 4 );
	v.known.land[ Math.floor( patch / 32 ) ] |= 1 << patch % 32;

}
/** the middle of the open cell nearest something growing, of those within `d` of a point */
function spotBy( grid, r, p, d ) {

	let best = p, least = Infinity;
	const k = grid.indexAt( r.x, r.z );
	for ( let j = - 6; j <= 6; j ++ ) for ( let i = - 6; i <= 6; i ++ ) {

		const c = k + j * grid.cols + i, at = grid.centreOf( c );
		if ( grid.region[ c ] === grid.main && gap( at, p ) <= d && gap( at, r ) < least ) [ best, least ] = [ at, gap( at, r ) ];

	}
	return best;

}
/** the stands among some of what grows: a patch once, by its first */
const standsOf = ( sim, ids ) => new Set( [ ...ids ].map( ( id ) => sim.resources.patchOf( id )?.[ 0 ] ?? id ) );
/** all an islander perceives, can do and reads, as text */
const allOf = ( m, sim, v ) => {

	const p = m.perceive( sim, v );
	return JSON.stringify( [ p, m.wordsReading.write( p ), m.wordsReading.decide( p ) ] );

};
const choose = ( m, sim, v, id ) => m.act( sim, v.id, [ { tool: 'choose', args: { id } } ] )[ 0 ];

/** plays an action chosen to its end; the event of it */
function play( m, sim, v, id, limit = 12 * HOUR ) {

	assert.deepEqual( choose( m, sim, v, id ), { ok: true, value: id }, `${ id } is there to choose` );
	const events = [];
	for ( let t = 0; v.activity && t < limit; t ++ ) {

		sim.step( 1 );
		events.push( ...sim.take() );

	}
	return events.find( ( e ) => e.kind === 'finished' && e.who === v.id );

}

/** a building built where there was none before, unknown to those who have not seen it */
function standing( m, sim, kind, p ) {

	const { id } = placeFirst( sim, kind, ( x, z ) => Math.hypot( x - p.x, z - p.z ) ), b = sim.state.buildings.find( ( x ) => x.id === id );
	b.worked = { ...m.buildingKind( kind ).work };
	// (nobody heard of its placing)
	for ( const v of sim.state.villagers ) v.recent = [];
	return b;

}

// an island whose lagoon lies across the straight way to much of its land
const LAGOON = worldInput( 2, 'small' );

const parts = {

	ground( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers, { list } = sim.resources;
		const start = { ...v.pos }, first = knownOf( m, sim, v );
		assert.deepEqual( list.filter( ( r ) => gap( r, start ) <= m.SIGHT && ! first.has( r.id ) ), [], 'what grows in sight of where it comes to the island it knows' );
		assert.ok( [ ...first ].every( ( id ) => gap( sim.resources.get( id ), start ) <= m.SIGHT + sim.grid.size + EDGE ), 'and it knows nothing farther than its sight, a patch of ground over' );
		assert.ok( first.size > 0 && first.size < list.length / 2, `some of what the island bears, and not most (${ first.size } of ${ list.length })` );
		// across the island, on foot
		assert.equal( sim.walkTo( v.id, farthestOpen( sim.grid, v.pos ) ), null );
		const by = new Set( first ), near = new Set( first );
		for ( let t = 0; v.path && t < 24 * HOUR; t ++ ) {

			sim.step( 1 );
			if ( t % 20 === 0 ) for ( const r of list ) {

				if ( gap( r, v.pos ) <= m.SIGHT ) by.add( r.id );
				if ( gap( r, v.pos ) <= m.SIGHT + 2 * sim.grid.size + EDGE ) near.add( r.id );

			}

		}
		const after = knownOf( m, sim, v );
		assert.ok( gap( v.pos, start ) > 3 * m.SIGHT, 'it walked far' );
		assert.deepEqual( [ ...by ].filter( ( id ) => ! after.has( id ) ), [], 'all it has walked by it knows from then on' );
		assert.deepEqual( [ ...after ].filter( ( id ) => ! near.has( id ) ), [], 'and it knows nothing farther from its way than its sight' );
		// asleep it sees nothing: put down asleep where it has not been
		const other = game( m ), [ w ] = other.state.villagers, before = JSON.stringify( w.known ), p = farthestOpen( other.grid, w.pos );
		w.needs.energy = 10;
		assert.equal( m.act( other, w.id, [ { tool: 'do', args: { action: 'sleep' } } ] )[ 0 ].ok, true );
		Object.assign( w, { pos: { ...p }, prev: { ...p } } );
		other.step( 60 );
		assert.equal( w.action?.call.args.action, 'sleep' );
		assert.equal( JSON.stringify( w.known ), before, 'one asleep comes to know nothing' );
		return `${ first.size } of ${ list.length } resources known at the start, ${ after.size } after a walk of ${ gap( v.pos, start ).toFixed( 0 ) } m across`;

	},

	unseen( m ) {

		let far = 0;
		for ( const language of [ 'zh-CN', 'en' ] ) {

			// what grows out there, there or taken
			const sim = game( m, 1, { language } ), [ v ] = sim.state.villagers, p = without( sim, 'palm', m.SIGHT + 2 * EDGE );
			wakeAt( m, sim, v, p );
			const full = allOf( m, sim, v ), known = knownOf( m, sim, v );
			assert.ok( m.perceive( sim, v ).known.palm === undefined, 'it knows of none of what grows only where it has not been' );
			assert.ok( ! m.perceive( sim, v ).can.some( ( c ) => c.args.place === 'palm' ), 'and has none to go to' );
			for ( const r of sim.resources.list ) if ( ! known.has( r.id ) ) {

				const a = sim.resources.amountOf( r );
				a.left = 0;
				for ( const y of m.yieldsOf( r.kind ) ) a.bears[ y.id ] = 0;
				far ++;

			}
			assert.equal( allOf( m, sim, v ), full, 'it perceives and reads the same whatever grows where it has not been' );
			// what was put out there, there or not
			const other = game( m, 1, { language } ), [ w ] = other.state.villagers;
			wakeAt( m, other, w, p );
			const bare = allOf( m, other, w ), away = cellNear( other, p, m.SIGHT + 12 ), chest = standing( m, other, 'chest', away ), pine = other.resources.list.filter( ( r ) => r.kind === 'pine' && ! m.knowsGround( other, w, r ) )[ 0 ];
			other.state.piles.push( { id: 'pile9', ...cellNear( other, p, m.SIGHT + 20 ), items: { coconut: 5 } } );
			assert.ok( gap( chest, p ) > m.SIGHT, 'the chest stands out of its sight' );
			assert.equal( allOf( m, other, w ), bare, 'it perceives and reads the same whatever was put where it has not been' );
			// (a mark is known to all, and where it is, only by what it knows)
			const mark = ( game_, who ) => {

				assert.equal( m.mark( game_, pine.id ), null );
				return [ m.perceive( game_, who ).work, who.recent.map( ( r ) => r.event ) ];

			};
			const store = standing( m, other, 'chest', pine );
			assert.ok( gap( store, pine ) <= m.SIGHT && ! m.knowsPlaced( w, store ), 'the check\'s other chest stands by the tree to mark, unseen' );
			const lone = game( m, 1, { language } ), [ u ] = lone.state.villagers;
			wakeAt( m, lone, u, p );
			const [ there, heard ] = mark( other, w ), [ none, plain ] = mark( lone, u );
			assert.deepEqual( there, none, 'it perceives and reads the same whatever was put where it has not been' );
			assert.deepEqual( heard, plain, 'a building it has not seen is no landmark to it in what it hears of' );
			// a chest it sees and one it does not: in what is told of the one, no number
			const mine = standing( m, other, 'chest', p );
			other.step( 1 );
			w.recent = [];
			other.emit( { kind: 'finished', tick: other.state.systems.clock.tick, who: w.id, does: 'approach', args: { place: mine.id }, outcome: 'done', since: 0 } );
			assert.deepEqual( w.recent[ 0 ].event.names?.[ mine.id ], { kind: 'chest' }, 'a building it has not seen has no part in the numbering of what it hears of' );
			// the nearest of a kind is none it has not seen, though it is nearer: from ground with no rock
			// in sight, the nearest of it not one of those seen from beside the first
			const back = game( m, 1, { language } ), [ x ] = back.state.villagers, rocks = back.resources.list.filter( ( r ) => r.kind === 'stone' && m.reachable( back, r ) );
			wakeAt( m, back, x, cellNear( back, rocks[ 0 ], 3 ) );
			const knew = knownOf( m, back, x ), nearestTo = ( p_ ) => rocks.reduce( ( a, b ) => gap( b, p_ ) < gap( a, p_ ) ? b : a );
			const p0 = [ ...back.grid.region.keys() ].filter( ( k ) => k % 5 === 0 && back.grid.region[ k ] === back.grid.main ).map( ( k ) => back.grid.centreOf( k ) ).find( ( p_ ) => gap( nearestTo( p_ ), p_ ) > m.SIGHT && ! knew.has( nearestTo( p_ ).id ) );
			assert.ok( p0, 'the check has ground nearer to rocks unseen than to those it knows' );
			Object.assign( x, { pos: { ...p0 }, prev: { ...p0 } } );
			const own = m.perceive( back, x ).can.find( ( c ) => c.id === 'approach stone' );
			assert.ok( own, 'and rocks it knows to go to' );
			choose( m, back, x, own.id );
			back.step( 1 );
			assert.ok( knew.has( x.activity?.target ), `an action goes to none it has not seen (${ x.activity?.target })` );

		}
		// the sea, from where none of its edge is in sight, and once it is
		const sim = game( m ), [ v ] = sim.state.villagers, can = () => m.perceive( sim, v ).can.some( ( c ) => c.id === 'approach sea' );
		assert.ok( can(), 'from the beach it wakes on the sea is there to go down to' );
		wakeAt( m, sim, v, inland.start );
		assert.ok( ! can(), 'the sea is no place to go to for one who has seen none of its edge' );
		// of the edge, it goes down to what it has seen, though the rest is nearer
		const shore = game( m ), [ b ] = shore.state.villagers, had = structuredClone( b.known ), land = [ ...shore.grid.region.keys() ].filter( ( k ) => shore.grid.region[ k ] === shore.grid.main );
		let went = 0;
		for ( let i = 0; i < 30; i ++ ) {

			const from = shore.grid.centreOf( land[ Math.floor( land.length * ( i + 0.5 ) / 30 ) ] );
			Object.assign( b, { pos: { ...from }, prev: { ...from }, path: null, action: null, activity: null, known: structuredClone( had ) } );
			if ( ! m.perceive( shore, b ).can.some( ( c ) => c.id === 'approach sea' ) ) continue;
			choose( m, shore, b, 'approach sea' );
			shore.step( 1 );
			const last = b.path?.at( - 1 );
			if ( ! last ) continue;
			assert.ok( gap( last, from ) <= m.SIGHT + 2 * EDGE || m.knowsCell( shore, { known: had }, shore.grid.indexAt( last.x, last.z ) ), 'it goes down to no beach it has not seen' );
			went ++;

		}
		assert.ok( went > 10, `the check walks to the sea from all over (${ went })` );
		// what lies on the ground: the nearest it knows, not the nearest there is; and a building it
		// has not seen tells where nothing is
		const other = game( m, 2, {}, inland ), [ w, x ] = other.state.villagers, p = w.pos, seen = m.perceive( other, w ).seen.flatMap( ( s ) => other.resources.get( s.place ) ?? [] ).filter( ( r ) => gap( r, p ) <= m.SIGHT ).reduce( ( a, r ) => gap( r, p ) > gap( a, p ) ? r : a );
		const beyond = { x: p.x + ( seen.x - p.x ) * ( m.SIGHT + 8 ) / gap( seen, p ), z: p.z + ( seen.z - p.z ) * ( m.SIGHT + 8 ) / gap( seen, p ) }, chest = standing( m, other, 'chest', beyond );
		const off = cellNear( other, p, m.SIGHT + 25 ), store = standing( m, other, 'chest', off );
		other.state.piles.push( { id: 'pile7', ...cellNear( other, p, m.SIGHT + 5 ), items: { coconut: 1 } }, { id: 'pile8', ...off, items: { coconut: 1 } }, { id: 'pile9', x: seen.x, z: seen.z, items: { branch: 1 } } );
		w.known.things.pile8 = true;
		assert.ok( gap( chest, p ) > m.SIGHT && gap( chest, seen ) <= m.SIGHT && gap( store, off ) <= m.SIGHT && gap( store, p ) > m.SIGHT, 'the check\'s chests stand out of its sight, by what it knows' );
		const sees = m.perceive( other, w ).seen;
		assert.ok( [ seen.id, 'pile8', 'pile9' ].every( ( id ) => sees.some( ( s ) => s.place === id ) ), `the check's resource and piles are among what it knows` );
		assert.deepEqual( sees.filter( ( s ) => s.landmark ).map( ( s ) => [ s.place, s.landmark.place ] ), [], 'a building it has not seen is no landmark of what it sees' );
		choose( m, other, w, 'approach ground coconut' );
		other.step( 1 );
		assert.equal( w.activity?.target, 'pile8', 'it goes to no pile it has not seen' );
		// someone in sight at what grows on ground it has not seen
		const { grid } = other, tree = other.resources.list.find( ( r ) => gap( r, p ) > m.SIGHT && m.placesAt( other, { ...x, pos: spotBy( grid, r, p, m.SIGHT ) }, [] ).some( ( s ) => s.id === r.id ) );
		assert.ok( tree, 'the check has something growing just out of sight' );
		Object.assign( w, { pos: { ...p }, prev: { ...p }, path: null, action: null, activity: null } );
		Object.assign( x, { pos: spotBy( grid, tree, p, m.SIGHT ) } );
		const who = () => m.perceive( other, w ).seen.find( ( s ) => s.place === x.id ).shows?.beside;
		showGround( other, w, tree );
		assert.equal( other.resources.get( who() )?.kind, tree.kind, 'what someone in sight stands at is told of what it knows' );
		w.known.land.fill( 0 );
		assert.equal( who(), undefined, 'what someone in sight stands at is not told of ground it has not seen' );
		return `${ far } resources out of sight taken away, a chest and a pile put there: nothing it perceives or reads moves, in two languages`;

	},

	'put there'( m ) {

		const sim = game( m, 2 ), [ v, w ] = sim.state.villagers, start = { ...v.pos }, away = farthestOpen( sim.grid, start );
		const seen = ( body, id ) => m.perceive( sim, body ).seen.some( ( s ) => s.place === id );
		const { id } = placeFirst( sim, 'chest', ( x, z ) => Math.hypot( x - away.x, z - away.z ) ), chest = sim.state.buildings.find( ( b ) => b.id === id );
		assert.ok( seen( v, id ), 'a site is known at once, wherever it is' );
		sim.step( 1 );
		chest.worked = { ...m.buildingKind( 'chest' ).work };
		sim.step( 1 );
		assert.ok( seen( v, id ), 'and stays known once built' );
		const late = sim.villager( sim.addIslander( { sex: 'male', age: 30 } ) );
		late.lying = false;
		sim.step( 1 );
		assert.ok( ! seen( late, id ), 'someone who comes after does not know what was built before' );
		const beside = cellNear( sim, chest, m.SIGHT + 1 );
		Object.assign( late, { pos: { ...beside }, prev: { ...beside } } );
		sim.step( 1 );
		assert.ok( ! seen( late, id ), 'nor from just out of its sight' );
		const at = sim.grid.centreOf( sim.grid.nearestOpen( sim.grid.indexAt( chest.x, chest.z ), 20, sim.grid.main ) );
		Object.assign( v, { pos: { ...at }, prev: { ...at } } );
		const near = gap( at, late.pos ) <= m.SIGHT ? late.pos : cellNear( sim, at, m.SIGHT - 1 );
		Object.assign( late, { pos: { ...near }, prev: { ...near } } );
		if ( gap( near, chest ) > m.SIGHT ) {

			sim.step( 1 );
			assert.ok( m.atBuilding( sim.grid, chest, v.pos ), 'the check\'s other stands at it' );

		} else Object.assign( late, { pos: { ...cellNear( sim, chest, 5 ) } } ), sim.step( 1 );
		assert.ok( seen( late, id ), 'it knows it once in its sight, or once someone in sight stands at it' );
		// (someone in sight standing at a building just out of it)
		const edge = [ ...sim.grid.region.keys() ].filter( ( k ) => sim.grid.region[ k ] === sim.grid.main ).map( ( k ) => sim.grid.centreOf( k ) ).find( ( p ) => gap( p, chest ) > m.SIGHT && gap( p, v.pos ) <= m.SIGHT );
		assert.ok( edge && m.atBuilding( sim.grid, chest, v.pos ), 'the check has ground in sight of the one at the chest and not of the chest' );
		const third = sim.villager( sim.addIslander( { sex: 'male', age: 30 } ) );
		Object.assign( third, { lying: false, pos: { ...edge }, prev: { ...edge } } );
		sim.step( 1 );
		assert.ok( seen( third, id ), 'it knows a building that someone in sight stands at' );
		// a pile: seen, then from afar, then gone
		const p = cellNear( sim, start, 6 );
		sim.state.piles.push( { id: 'pile9', ...p, items: { coconut: 1 } } );
		Object.assign( w, { pos: { ...start }, prev: { ...start }, bag: {} } );
		sim.step( 1 );
		Object.assign( w, { pos: { ...away }, prev: { ...away } } );
		sim.step( 1 );
		assert.ok( seen( w, 'pile9' ) && ! seen( v, 'pile9' ), 'a pile seen is known from afar, by whoever saw it' );
		Object.assign( v, { pos: { ...p }, prev: { ...p }, bag: {} } );
		assert.equal( m.act( sim, v.id, [ { tool: 'do', args: { action: 'take', place: 'pile9', item: 'coconut', count: 1 } } ] )[ 0 ].ok, true );
		sim.step( 600 );
		assert.ok( ! sim.state.piles.some( ( x ) => x.id === 'pile9' ), 'the pile is taken up' );
		assert.ok( sim.state.villagers.every( ( x ) => ! ( 'pile9' in x.known.things ) ), 'a pile that is gone is forgotten by all' );
		return 'a site far off known to all and once built; the building to one who comes after by sight, or by someone at it; a pile from afar until it is gone';

	},

	sides( m ) {

		const sim = game( m, 1, {}, inland ), [ v ] = sim.state.villagers, { grid } = sim, middle = inland.start;
		showAround( sim );
		assert.deepEqual( [ ...m.sidesOf( sim, v ) ], [], 'with all seen there is no side to look round to' );
		assert.ok( ! m.perceive( sim, v ).can.some( ( c ) => c.does === 'explore' ), 'and no look to choose' );
		// one stretch of ground unseen at a time, all round, at every ten degrees but on a border of two sides
		const words = [ 'north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest' ], tried = new Map();
		for ( let turn = 0; turn < 360; turn += 5 ) {

			if ( Math.abs( turn % 45 - 22.5 ) < 6 ) continue;
			// (a map with north up, as the loading screen's: right is +x, down is +z; clockwise from north)
			const a = turn * Math.PI / 180, at = { x: middle.x + 30 * Math.sin( a ), z: middle.z - 30 * Math.cos( a ) }, k = grid.indexAt( at.x, at.z );
			if ( grid.region[ k ] !== grid.main ) continue;
			showAround( sim );
			Object.assign( v, { pos: { ...middle }, prev: { ...middle }, path: null, action: null, activity: null } );
			const i = Math.floor( k % grid.cols / 4 ), j = Math.floor( Math.floor( k / grid.cols ) / 4 ), patch = j * grid.cols / 4 + i;
			v.known.land[ Math.floor( patch / 32 ) ] &= ~ ( 1 << patch % 32 );
			const side = words[ Math.round( turn / 45 ) % 8 ], found = [ ...m.sidesOf( sim, v ) ];
			if ( found.length === 0 ) continue;
			assert.deepEqual( found.map( ( [ of ] ) => of ), [ side ], `ground unseen at ${ turn } degrees from north is on the side it lies to` );
			assert.ok( gap( grid.centreOf( found[ 0 ][ 1 ] ), at ) <= 2 * EDGE, 'and that is where the look goes' );
			assert.deepEqual( m.perceive( sim, v ).can.filter( ( c ) => c.does === 'explore' ).map( ( c ) => c.id ), [ `explore ${ side }` ], 'the one look there is to choose' );
			tried.set( side, ( tried.get( side ) ?? 0 ) + 1 );

		}
		assert.deepEqual( [ ...tried.keys() ].sort(), [ ...words ].sort(), 'each of the eight sides was tried' );
		// from the beach: a side whose first stretch out of sight is all water is none; every side there is leads to ground
		const shore = game( m ), [ w ] = shore.state.villagers, sides = m.sidesOf( shore, w ), out = [];
		for ( const [ n, side ] of words.entries() ) {

			// (every cell of the ground there, in that eighth of the way round)
			const land = [];
			for ( let k = 0; k < grid.region.length; k ++ ) if ( shore.grid.region[ k ] === shore.grid.main ) {

				const p = shore.grid.centreOf( k ), turn = ( Math.atan2( p.x - w.pos.x, w.pos.z - p.z ) * 180 / Math.PI + 360 ) % 360;
				if ( Math.round( turn / 45 ) % 8 === n && gap( p, w.pos ) > m.SIGHT + EDGE + 1 ) land.push( p );

			}
			if ( land.length === 0 ) {

				assert.ok( ! sides.has( side ), `out over the sea there is no look round (${ side })` );
				out.push( side );

			}
			if ( sides.has( side ) ) assert.ok( shore.grid.region[ sides.get( side ) ] === shore.grid.main && ! m.knowsCell( shore, w, sides.get( side ) ), 'a side leads to ground not seen that can be walked to' );

		}
		// on two islands, from all over: the sides are those with ground not seen that can be walked to
		let round = 0;
		for ( const island of [ inland, LAGOON ] ) {

			const other = game( m, 1, {}, island ), [ u ] = other.state.villagers, cells = [ ...other.grid.region.keys() ].filter( ( c ) => other.grid.region[ c ] === other.grid.main ), n = other.grid.cols / 4;
			const patches = [ ...new Set( cells.map( ( c ) => Math.floor( Math.floor( c / other.grid.cols ) / 4 ) * n + Math.floor( c % other.grid.cols / 4 ) ) ) ];
			for ( let i = 0; i < 40; i ++ ) {

				wakeAt( m, other, u, other.grid.centreOf( cells[ Math.floor( cells.length * ( i + 0.5 ) / 40 ) ] ) );
				const c = other.grid.indexAt( u.pos.x, u.pos.z ), i0 = Math.floor( c % other.grid.cols / 4 ), j0 = Math.floor( Math.floor( c / other.grid.cols ) / 4 );
				const there = new Set( patches.filter( ( patch ) => ! ( u.known.land[ Math.floor( patch / 32 ) ] >>> patch % 32 & 1 ) ).map( ( patch ) => words[ Math.round( ( Math.atan2( patch % n - i0, j0 - Math.floor( patch / n ) ) * 4 / Math.PI + 8 ) ) % 8 ] ) );
				assert.deepEqual( [ ...m.sidesOf( other, u ).keys() ].sort(), [ ...there ].sort(), 'every side with ground not seen that can be walked to is there, and no other' );
				round ++;

			}

		}
		assert.ok( round > 0 && out.length > 0 && sides.size > 0, `the beach has the sea on a side and land on another (${ out }; ${ [ ...sides.keys() ] })` );
		return `${ [ ...tried.values() ].reduce( ( a, b ) => a + b, 0 ) } stretches of ground on the eight sides, each by its side; from the beach ${ [ ...sides.keys() ].join( ', ' ) }, none to ${ out.join( ', ' ) }`;

	},

	'a look'( m ) {

		// a look finds what it finds, each stand once
		const lengths = [];
		let ends = 0, struck = 0, stands = 0;
		for ( const [ island, nth ] of [ [ inland, 0 ], [ inland, - 1 ], [ LAGOON, 0 ], [ LAGOON, - 1 ] ] ) for ( let n = 0, sim = game( m, 1, {}, island ), [ v ] = sim.state.villagers; n < 24; n ++ ) {

			v.needs = { satiety: 100, hydration: 100, energy: 100 };
			const side = m.perceive( sim, v ).around.at( nth );
			if ( ! side ) break;
			const before = knownOf( m, sim, v ), had = new Set( [ ...before ].map( ( id ) => sim.resources.get( id ).kind ) ), t = sim.state.systems.clock.tick;
			assert.deepEqual( choose( m, sim, v, `explore ${ side }` ).ok, true );
			// (where it goes as something new to it comes in sight is where it ends)
			let goal = null, last, end;
			for ( let t_ = 0; ! end && t_ < 12 * HOUR; t_ ++ ) {

				last = v.activity?.target ?? last;
				if ( goal === null && v.activity?.saw && Object.keys( v.activity.saw ).some( ( kind ) => ! had.has( kind ) ) ) goal = last;
				sim.step( 1 );
				end = sim.take().find( ( e ) => e.kind === 'finished' );

			}
			const took = sim.state.systems.clock.tick - t, after = knownOf( m, sim, v );
			const now = standsOf( sim, after ), was = standsOf( sim, before ), count = {};
			for ( const id of now ) if ( ! was.has( id ) ) count[ sim.resources.get( id ).kind ] = ( count[ sim.resources.get( id ).kind ] ?? 0 ) + 1;
			assert.equal( end.outcome, 'done' );
			const sorted = ( o ) => Object.fromEntries( Object.entries( o ).sort() );
			assert.deepEqual( sorted( end.saw ?? {} ), sorted( count ), 'its end tells of every stand it found, once each' );
			if ( goal !== null ) assert.equal( last, goal, 'a look ends where something new to it comes in sight' );
			lengths.push( took );
			ends ++;
			struck += goal === null ? 0 : 1;
			stands += Object.values( count ).reduce( ( a, b ) => a + b, 0 );

		}
		assert.ok( ends >= 8 && struck > 0 && stands > 0, `the check's looks find something new (${ ends }, ${ struck }, ${ stands })` );
		// (what lies on the ground where it goes)
		const heap = game( m, 1, {}, inland ), [ h ] = heap.state.villagers, [ to, spot ] = [ ...m.sidesOf( heap, h ) ][ 0 ];
		heap.state.piles.push( { id: 'pile9', ...heap.grid.centreOf( spot ), items: { coconut: 5 } } );
		assert.equal( play( m, heap, h, `explore ${ to }` ).saw?.[ 'pile:coconut' ], 1, 'a look tells of what lies on the ground' );
		// (one that goes on from stretch to stretch ends with the first once its time is over)
		const legs = ( side, late ) => {

			const other = game( m, 1, {}, inland ), [ b ] = other.state.villagers, to = new Set();
			assert.equal( choose( m, other, b, `explore ${ side }` ).ok, true );
			for ( let s = 0; b.activity && s < 12 * HOUR; s ++ ) {

				to.add( b.activity.target );
				other.step( 1 );
				if ( late && s === 0 ) b.activity.since -= m.A_LOOK;

			}
			to.delete( undefined );
			return to.size;

		};
		const fresh = game( m, 1, {}, inland ), on = [ ...m.sidesOf( fresh, fresh.state.villagers[ 0 ] ).keys() ].filter( ( side ) => legs( side ) > 1 );
		assert.ok( on.length > 0, 'some looks go on from one stretch of ground to the next' );
		assert.deepEqual( on.map( ( side ) => legs( side, true ) ), on.map( () => 1 ), 'a look goes on no longer than its time' );
		// another walk: past a kind known, then past one not known
		const walks = ( island, set ) => {

			const other = game( m, 1, {}, island ), [ w ] = other.state.villagers, palms = other.resources.list.filter( ( r ) => r.kind === 'palm' && m.reachable( other, r ) );
			const p = cellNear( other, palms[ 0 ], 3 );
			wakeAt( m, other, w, farthestOpen( other.grid, p ) );
			set( other, w, palms[ 0 ] );
			assert.equal( m.act( other, w.id, [ { tool: 'choose', args: { id: 'approach palm' } } ] )[ 0 ].ok, true );
			let end;
			for ( let s = 0; ! end && s < 24 * HOUR; s ++ ) {

				w.needs = { satiety: 100, hydration: 100, energy: 100 };
				other.step( 1 );
				end = other.take().find( ( e ) => e.kind === 'finished' );

			}
			return end;

		};
		// (it knows the one palm it goes to, by the ground that bears it)
		const found = walks( input, showGround );
		assert.ok( found.saw && Object.keys( found.saw ).length > 0, 'another walk tells of a kind it had known none of' );
		assert.ok( ! ( 'palm' in found.saw ), 'and nothing of a kind it knew' );
		// saved and loaded midway
		const one = game( m, 1, {}, inland ), [ a ] = one.state.villagers, way = m.perceive( one, a ).around[ 0 ];
		choose( m, one, a, `explore ${ way }` );
		one.step( 400 );
		assert.ok( a.activity, 'the look is under way as it is saved' );
		const two = m.loadGame( one.save(), inland );
		one.step( 3 * HOUR );
		two.step( 3 * HOUR );
		assert.equal( two.save(), one.save(), 'a game saved and loaded in the middle of a look plays on the same' );
		return `${ ends } looks of ${ ( Math.min( ...lengths ) / 60 ).toFixed( 0 ) } to ${ ( Math.max( ...lengths ) / 60 ).toFixed( 0 ) } min, ${ stands } stands and places found, ${ struck } ended at something new; a walk to a palm told of ${ Object.keys( found.saw ).join( ', ' ) }`;

	},

	words( m ) {

		let cases = 0;
		for ( const language of [ 'zh-CN', 'en' ] ) {

			const zh = language === 'zh-CN', sim = game( m, 1, { language } ), [ v ] = sim.state.villagers, { tick } = sim.state.systems.clock;
			const read = () => m.wordsReading.write( m.perceive( sim, v ) ).prompt.split( zh ? '# 刚才\n' : '# Just now\n' )[ 1 ]?.trim().split( '\n' ).map( ( line ) => line.replace( zh ? /^今天 \S+ / : /^(This|Early this) morning\. /, '' ) ) ?? [];
			const reads = ( why, e, inChinese, inEnglish ) => {

				v.recent = [];
				sim.emit( { kind: 'finished', tick, who: v.id, does: 'explore', args: { side: 'north' }, outcome: 'done', since: tick, ...e } );
				assert.deepEqual( read(), zh ? inChinese : inEnglish, `${ why } (${ language })` );
				cases ++;

			};
			reads( 'a look that found nothing', {}, [ '我往北边走了走，没看见什么新的。' ], [ 'I took a look around to the north and saw nothing new.' ] );
			reads( 'a look that found nothing', { args: { side: 'southwest' } }, [ '我往西南边走了走，没看见什么新的。' ], [ 'I took a look around to the southwest and saw nothing new.' ] );
			reads( 'a look that found something', { saw: { bamboo: 1 } }, [ '我头一回走到这儿，看见了一片竹林。' ], [ 'I came this way for the first time and saw a stand of bamboo.' ] );
			reads( 'several of a kind', { saw: { palm: 4 } }, [ '我头一回走到这儿，看见了几棵椰子树。' ], [ 'I came this way for the first time and saw a few coconut trees.' ] );
			reads( 'several kinds at once', { saw: { pine: 12, stone: 1, shrub: 2 } }, [ '我头一回走到这儿，看见了好多松树、一堆石头和几片灌木丛。' ], [ 'I came this way for the first time and saw a lot of pine trees, a rock pile, and a few patches of bushes.' ] );
			reads( 'a building', { saw: { campfire: 1 } }, [ '我头一回走到这儿，看见了一个火堆。' ], [ 'I came this way for the first time and saw a campfire.' ] );
			reads( 'what lies on the ground', { saw: { 'pile:coconut': 1, 'pile:stone': 1 } }, [ '我头一回走到这儿，看见了地上放着的椰子、石头。' ], [ 'I came this way for the first time and saw some coconuts and rocks lying on the ground.' ] );
			reads( 'a place and what lies there', { saw: { 'pile:coconut': 1, stone: 1 } }, [ '我头一回走到这儿，看见了一堆石头和地上放着的椰子。' ], [ 'I came this way for the first time and saw a rock pile and some coconuts lying on the ground.' ] );
			reads( 'a look broken off that found something', { outcome: 'interrupted', reason: 'chose', saw: { bamboo: 1 } }, [ '我头一回走到这儿，看见了一片竹林。' ], [ 'I came this way for the first time and saw a stand of bamboo.' ] );
			reads( 'a look broken off with nothing found', { outcome: 'interrupted', reason: 'chose' }, [], [] );
			reads( 'a walk to the sea that found something', { does: 'approach', args: { place: 'sea' }, saw: { bamboo: 1 } }, [ '我去了海边。', '我头一回走到这儿，看见了一片竹林。' ], [ 'I went down to the sea.', 'I came this way for the first time and saw a stand of bamboo.' ] );
			// each side, as an option and under way
			for ( const [ side, name ] of Object.entries( zh ? { north: '北边', northeast: '东北边', east: '东边', southeast: '东南边', south: '南边', southwest: '西南边', west: '西边', northwest: '西北边' } : Object.fromEntries( m.SIDES.map( ( s ) => [ s, s ] ) ) ) ) {

				const p = m.perceive( sim, v ), can = m.wordsReading.write( { ...p, can: [ { id: `explore ${ side }`, does: 'explore', args: { side } } ] } ).prompt;
				assert.ok( can.includes( zh ? `往${ name }走走看` : `take a look around to the ${ name }` ), `the look to the ${ side } is told as one (${ language })` );
				cases ++;

			}

		}
		return `${ cases } sentences, word for word`;

	},

	spent( m ) {

		const zh = { none: '椰子都摘光了', one: '我知道的那棵椰子树，椰子都摘光了，要过一阵才会再有。', many: '我知道的几棵椰子树，椰子都摘光了，要过一阵才会再有。' };
		const en = { none: 'coconuts left', one: 'The only coconut tree I know has no coconuts left. More will grow in a while.', many: 'None of the coconut trees I know have any coconuts left. More will grow in a while.' };
		for ( const [ language, told ] of [ [ 'zh-CN', zh ], [ 'en', en ] ] ) {

			const sim = game( m, 1, { language } ), [ v ] = sim.state.villagers, page = () => m.wordsReading.write( m.perceive( sim, v ) ).prompt;
			const palms = () => sim.resources.list.filter( ( r ) => r.kind === 'palm' && m.knowsGround( sim, v, r ) && m.reachable( sim, r ) );
			for ( const r of sim.resources.list ) if ( r.kind === 'palm' ) sim.resources.amountOf( r ).bears.gather = 0;
			wakeAt( m, sim, v, without( sim, 'palm', m.SIGHT + 2 * EDGE ) );
			assert.ok( palms().length === 0 && ! page().includes( told.none ), `of a kind it knows none of nothing is said (${ language })` );
			// one, then several
			const { grid } = sim, spots = [ ...grid.region.keys() ].filter( ( k ) => k % 7 === 0 && grid.region[ k ] === grid.main ).map( ( k ) => grid.centreOf( k ) ), all = sim.resources.list.filter( ( r ) => r.kind === 'palm' && m.reachable( sim, r ) ), near = ( p, d ) => all.filter( ( r ) => gap( r, p ) <= d ).length;
			wakeAt( m, sim, v, spots.find( ( p ) => near( p, m.SIGHT + 2 * EDGE ) === 1 && near( p, m.SIGHT ) === 1 ) );
			assert.ok( palms().length === 1 && page().includes( told.one ), `that the one it knows is picked bare (${ language })` );
			wakeAt( m, sim, v, spots.find( ( p ) => near( p, m.SIGHT ) > 2 ) );
			assert.ok( palms().length > 2 && page().includes( told.many ), `that all it knows are picked bare (${ language })` );

		}
		return 'none, one and several known, in two languages';

	},

	'older save'( m ) {

		const session = new m.Session( input, new m.StandInAgent() ), sim = m.newGame( input, { seed: 53 } );
		session.install( sim );
		session.advance( 60, 24 * 60 );
		placeFirst( sim, 'chest' );
		sim.state.piles.push( { id: 'pile9', ...farthestOpen( sim.grid, sim.state.villagers[ 0 ].pos ), items: { stone: 1 } } );
		const now = JSON.parse( session.save( VERSION ) ), old = structuredClone( now );
		old.format = 45;
		for ( const t of old.things ) delete t.state.known;
		const text = JSON.stringify( old ), carried = m.inspectSave( text, { knows: m.knowsThing } );
		assert.equal( carried.kind, 'readable', 'a save of 45 is read' );
		const today = seenAll( structuredClone( now ) );
		assert.deepEqual( carried.save.things.filter( ( t ) => t.kind === 'person' ).map( ( t ) => t.state.known ), today.things.filter( ( t ) => t.kind === 'person' ).map( ( t ) => t.state.known ), 'everyone in it knows the whole island' );
		assert.deepEqual( carried.save, today, 'and the rest is as it was' );
		const back = new m.Session( input, new m.StandInAgent() ), read = back.read( text );
		back.install( read.sim, read.record );
		const [ v ] = back.sim.state.villagers, p = m.perceive( back.sim, v );
		assert.deepEqual( p.around, [], 'loaded, there is nowhere it has not been' );
		assert.equal( knownOf( m, back.sim, v ).size, back.sim.resources.list.length, 'and nothing of what grows it does not know' );
		const late = back.sim.villager( back.sim.addIslander() );
		assert.ok( knownOf( m, back.sim, late ).size < back.sim.resources.list.length / 2, 'someone who comes after knows what they see' );
		back.advance( 120, 24 * 60 );
		assert.equal( m.inspectSave( back.save( VERSION ) ).kind, 'readable', 'it plays on, saved as today\'s' );
		// a save of today's holds what each has seen
		const again = m.loadGame( sim.save(), input );
		assert.deepEqual( again.state.villagers.map( ( x ) => x.known ), sim.state.villagers.map( ( x ) => x.known ), 'a save of today keeps what each has seen' );
		return `a save of 45 carried with ${ back.sim.state.villagers.length - 1 } islanders who know it all`;

	},

	living( m ) {

		const sim = game( m ), [ v ] = sim.state.villagers;
		wakeAt( m, sim, v, without( sim, 'palm', m.SIGHT + 2 * EDGE ) );
		v.needs.hydration = 60;
		sim.agent = new m.StandInAgent();
		let drank = null;
		for ( let t = 0; drank === null && t < 24 * HOUR; t ++ ) {

			sim.step( 1 );
			for ( const e of sim.take() ) if ( e.kind === 'finished' && e.does === 'consume' && e.outcome === 'done' ) drank = t;

		}
		assert.ok( drank !== null, 'one who knows of no palm finds a palm and drinks' );
		return `it found a palm and drank after ${ ( drank / HOUR ).toFixed( 1 ) } h, ${ v.known.land.reduce( ( n, w ) => n + ( w !== 0 ? 1 : 0 ), 0 ) } stretches of the ground seen in`;

	},

};

await checkParts( {
	tool: 'verify-known', faults: FAULTS, parts,
	files: [ 'sim/Sim.ts', 'sim/known.ts', 'sim/agent.ts', 'sim/senses.ts', 'sim/marks.ts', 'sim/buildings.ts', 'sim/places.ts', 'sim/resources.ts', 'sim/registry.ts', 'sim/items.ts', 'sim/content/actions.ts', 'sim/standin.ts', 'save.ts', 'migrations.ts', 'Session.ts', 'brain/Reading.ts' ],
} );
