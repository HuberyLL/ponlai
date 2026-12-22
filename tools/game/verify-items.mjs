// Checks the items' weights: the load limit, the walk a load slows, and the piles on the ground.
//
// It plays the simulation headless in node on the island of tools/game/game-fixture.mjs and asserts
// what the items' rules promise (packages/game/sim: items.ts, abilities.ts `loadedWalk`, piles.ts,
// content/carry.ts). Run it after a change to them; it is part of `npm run check`. The rest of the
// rules are tools/game/verify-game.mjs; that the items add up at every tick of random games is
// tools/game/verify-invariants.mjs.
//
// Usage:
//   node tools/game/verify-items.mjs
//
// Options: none.
//
// Its light item is the dry branch (content/gather.ts), whose kilogram makes a count of branches
// also their weight (asserted first). It registers a thing of 10 kg of its own, which no rule takes
// or uses, to tell weights from counts, and takes it away at the end.
//
// What it asserts, in order: the load limit going with strength and falling with the states that
// slow work; a bag weighed by its items' kinds, walking slowed by that weight, and what fits
// counted in kilograms; a chest's capacity in kilograms and taking from it within the load limit;
// the load limit of an ordinary adult at their peak; walking falling in a straight line with the
// load to LOADED_WALK at the limit and no lower past it; a bag past its limit taking nothing more
// and keeping what it holds; putting down on the cell at the feet and what that cell cannot take on
// an open cell beside it, nothing lost; a pile seen from afar with what it holds; a blueprint
// refused over a pile; taking from a pile refused past the load limit and past what it holds, no
// more put down than carried, nothing taken from a pile by one not at it, and piles taken empty
// gone; what the dead carried falling where they stood, a pile a kind, under new ids, saved and
// loaded; what is put down beside another region lying only on open ground of one's own; a gather
// that ends after the bag has filled to the limit carrying nothing past it, what it took lying
// where it was taken (resources.ts).
//
// Output: on stdout a line with what it measured, then `verify-items: all checks passed` with the
// count of assertions. A failed assertion prints node's assertion error on stderr.
//
// GPU lock and browser: neither. Cost: seconds, CPU only (Node 22.18+ strips the imported
// TypeScript).
//
// Exit codes: 0 every assertion holds; 1 an assertion failed or an error. Arguments are ignored.
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { newGame, loadGame } from '../../packages/game/sim/Sim.ts';
import { act, perceive } from '../../packages/game/sim/agent.ts';
import { SIGHT } from '../../packages/game/sim/senses.ts';
import { bagOf, count, fits, weightOf } from '../../packages/game/sim/items.ts';
import { LOAD_AT_PEAK, LOADED_WALK } from '../../packages/game/sim/abilities.ts';
import { PILE_CAPACITY } from '../../packages/game/sim/piles.ts';
import { buildingKind, register } from '../../packages/game/sim/registry.ts';
import { ageOf } from '../../packages/game/sim/life.ts';
import { WALK_SPEED } from '../../packages/game/sim/types.ts';
import { HUNGRY_WORK } from '../../packages/game/sim/content/food.ts';
import { TIRED_WORK } from '../../packages/game/sim/content/sleep.ts';
import { ILL_ABILITY, ILL_BELOW } from '../../packages/game/sim/content/condition.ts';
import { CHEST_CAPACITY } from '../../packages/game/sim/content/chest.ts';
import { BRANCH_WEIGHT } from '../../packages/game/sim/content/gather.ts';
import { CRITICAL_NEED } from '../../packages/game/sim/needs.ts';
import { nearestResources } from '../../packages/game/sim/resources.ts';
import { input, placeFirst, run } from './game-fixture.mjs';

// a thing of 10 kg for the checks below, taken away at the end: a branch weighs 1 kg, so a count of
// branches is also their weight, and only a heavier thing tells the two apart
assert.equal( BRANCH_WEIGHT, 1, 'a branch weighs a kilogram: the checks below count branches as kilograms' );
const WEIGHT = 10;
const undoWeight = register( { items: [ { id: 'weight', weight: WEIGHT, uses: { lift: () => ( { ok: false, reason: 'too heavy' } ) } } ] } );
const peak = { strength: 50, dexterity: 50, constitution: 50, athletics: 50 };
const teleport = ( sim, b, k ) => {

	b.pos = sim.grid.centreOf( k );
	b.prev = { ...b.pos };
	b.path = null;

};

// the load limit by strength and states, and weights that are not counts
{

	const sim = newGame( input, { seed: 5, bodies: [ { sex: 'male', age: 30 }, { sex: 'male', age: 30 }, { sex: 'male', age: 30 } ] } );
	const [ strong, weak, worn ] = sim.state.villagers;
	strong.attributes = { ...peak, strength: 70 };
	weak.attributes = { ...peak, strength: 40 };
	worn.attributes = { ...peak };
	worn.needs.satiety = CRITICAL_NEED / 2;
	worn.needs.energy = CRITICAL_NEED / 2;
	worn.health = ILL_BELOW - 10;
	sim.knowStates();
	assert.deepEqual( sim.statesOf( worn ).map( ( s ) => s.id ).sort(), [ 'hungry', 'ill', 'tired' ] );
	const near = ( a, b ) => Math.abs( a - b ) < 1e-9;
	assert.ok( near( sim.loadLimit( strong ), LOAD_AT_PEAK * 70 / 50 ) && near( sim.loadLimit( weak ), LOAD_AT_PEAK * 40 / 50 ), 'the load limit goes with strength' );
	assert.ok( near( sim.loadLimit( worn ), LOAD_AT_PEAK * HUNGRY_WORK * TIRED_WORK * ILL_ABILITY ), 'and falls with what slows work' );

	// a weight of 10 kg against branches of 1: the load in kilograms, not in pieces
	strong.bag = { weight: 3, branch: 2 };
	assert.equal( weightOf( strong.bag ), 3 * WEIGHT + 2, 'a bag weighs its items by their kinds' );
	assert.ok( near( sim.walkSpeed( strong ) / sim.walkSpeed( { ...strong, bag: {} } ), 1 - ( 1 - LOADED_WALK ) * ( 3 * WEIGHT + 2 ) / sim.loadLimit( strong ) ), 'and walks slowed by that weight' );
	weak.bag = { weight: 2 };
	const room = sim.loadLimit( weak ) - 2 * WEIGHT;
	assert.deepEqual( [ fits( bagOf( sim, weak ), 'branch', Math.floor( room ) ), fits( bagOf( sim, weak ), 'branch', Math.floor( room ) + 1 ), fits( bagOf( sim, weak ), 'weight', 1 ) ], [ true, false, false ], `with ${ room } kg of room: ${ Math.floor( room ) } branches fit, one more does not, nor a weight` );
	console.log( `items: load limits of ${ sim.loadLimit( strong ) }, ${ sim.loadLimit( weak ) } and ${ sim.loadLimit( worn ).toFixed( 2 ) } kg (strength 70, 40, and hungry, tired and ill); a weight of ${ WEIGHT } kg against branches` );

}

// the chest's capacity in kilograms, and taking from it within the load limit
{

	const sim = newGame( input, { seed: 5, bodies: [ { sex: 'male', age: 30 } ] } );
	const [ v ] = sim.state.villagers;
	v.attributes = { ...peak };
	placeFirst( sim );
	const chest = sim.state.buildings[ 0 ];
	chest.worked = { ...buildingKind( chest.kind ).work };
	assert.equal( run( sim, { tool: 'go', args: { place: chest.id } } ).ok, true );
	const put = ( item, n ) => run( sim, { tool: 'do', args: { action: 'put', place: chest.id, item, count: n } } );
	const take = ( item, n ) => run( sim, { tool: 'do', args: { action: 'take', place: chest.id, item, count: n } } );
	chest.items = { branch: CHEST_CAPACITY - 5 };
	v.bag = { weight: 1, branch: 6 };
	assert.deepEqual( [ put( 'weight', 1 ), put( 'branch', 6 ) ], [ { ok: false, reason: 'the chest is full' }, { ok: false, reason: 'the chest is full' } ], `a chest of ${ CHEST_CAPACITY } kg with 5 kg of room takes no weight of ${ WEIGHT } kg, nor 6 branches` );
	assert.equal( put( 'branch', 5 ).ok, true, 'but 5 branches' );
	assert.deepEqual( [ chest.items, v.bag ], [ { branch: CHEST_CAPACITY }, { weight: 1, branch: 1 } ] );
	const room = LOAD_AT_PEAK - weightOf( v.bag );
	assert.deepEqual( take( 'branch', room + 1 ), { ok: false, reason: 'too heavy to carry' }, `carrying ${ weightOf( v.bag ) } kg, ${ room + 1 } branches are too heavy` );
	assert.equal( take( 'branch', room ).ok, true, `${ room } are not` );
	assert.equal( weightOf( v.bag ), LOAD_AT_PEAK );

}

{

	const sim = newGame( input, { seed: 5, bodies: [ { sex: 'male', age: 30 }, { sex: 'male', age: 30 } ] } );
	const [ v, u ] = sim.state.villagers;
	v.attributes = { ...peak };
	u.attributes = { ...peak };
	const branchesAll = () => sim.state.villagers.reduce( ( n, b ) => n + count( b.bag, 'branch' ), 0 ) + sim.state.piles.reduce( ( n, p ) => n + count( p.items, 'branch' ), 0 );
	const moveTo = ( b, k ) => teleport( sim, b, k );

	// the load limit and the walk
	assert.equal( sim.loadLimit( v ), LOAD_AT_PEAK, 'an ordinary adult at their peak carries LOAD_AT_PEAK' );
	const walk = ( branches ) => {

		v.bag = branches ? { branch: branches } : {};
		return sim.walkSpeed( v ) / WALK_SPEED;

	};
	assert.deepEqual( [ walk( 0 ), walk( LOAD_AT_PEAK / 2 ), walk( LOAD_AT_PEAK ), walk( LOAD_AT_PEAK + 10 ) ], [ 1, 1 - ( 1 - LOADED_WALK ) / 2, LOADED_WALK, LOADED_WALK ], 'walking falls in a straight line to LOADED_WALK at the limit, and no lower' );
	assert.equal( fits( bagOf( sim, v ), 'branch', 1 ), false, 'a bag past its limit takes nothing more' );
	assert.equal( weightOf( v.bag ), LOAD_AT_PEAK + 10, 'and keeps what it holds' );

	// putting down: on the cell at the feet, what it cannot take on the nearest that can
	const spot = placeFirst( loadGame( sim.save(), input ) );
	const home = sim.grid.indexAt( spot.x, spot.z );
	moveTo( v, home );
	v.bag = { branch: PILE_CAPACITY + 10 };
	assert.deepEqual( act( sim, v.id, [ { tool: 'do', args: { action: 'put', item: 'branch', count: PILE_CAPACITY + 10 } } ] )[ 0 ], { ok: true, value: `put ${ PILE_CAPACITY + 10 } branch down` } );
	const [ first, second ] = sim.state.piles;
	assert.deepEqual( [ v.bag, first.items, second.items ], [ {}, { branch: PILE_CAPACITY }, { branch: 10 } ], 'a cell takes PILE_CAPACITY, the rest goes next door' );
	assert.equal( sim.grid.indexAt( first.x, first.z ), home, 'the first on the cell at the feet' );
	const step = Math.hypot( second.x - first.x, second.z - first.z );
	assert.ok( step > 0 && step <= sim.grid.size * Math.SQRT2 + 1e-9 && sim.grid.openAt( second.x, second.z ), 'the second on an open cell beside it' );
	assert.equal( branchesAll(), PILE_CAPACITY + 10, 'nothing lost' );

	// seen from afar with what it holds; a blueprint over it refused
	moveTo( u, sim.grid.nearestOpen( sim.grid.indexAt( first.x + SIGHT / 2, first.z ), 40, sim.grid.main ) );
	assert.deepEqual( perceive( sim, u ).seen.find( ( s ) => s.place === first.id ), { place: first.id, kind: 'pile', shows: { items: { branch: PILE_CAPACITY } } }, 'a pile shows what it holds from afar' );
	moveTo( v, sim.grid.indexAt( u.pos.x, u.pos.z ) );
	assert.equal( sim.placeBlueprint( 'chest', spot.x, spot.z ), 'Something lies there', 'no blueprint over a pile' );

	// taken from: refused past the load limit, and gone once empty
	assert.equal( run( sim, { tool: 'go', args: { place: first.id } } ).ok, true );
	assert.deepEqual( run( sim, { tool: 'do', args: { action: 'take', place: first.id, item: 'branch', count: LOAD_AT_PEAK + 1 } } ), { ok: false, reason: 'too heavy to carry' } );
	assert.deepEqual( run( sim, { tool: 'do', args: { action: 'take', place: first.id, item: 'branch', count: PILE_CAPACITY + 1 } } ), { ok: false, reason: `${ first.id } holds ${ PILE_CAPACITY } branch` } );
	assert.equal( run( sim, { tool: 'do', args: { action: 'take', place: first.id, item: 'branch', count: LOAD_AT_PEAK } } ).ok, true );
	assert.equal( run( sim, { tool: 'do', args: { action: 'put', item: 'branch', count: LOAD_AT_PEAK } } ).ok, true, 'put down again' );
	assert.equal( branchesAll(), PILE_CAPACITY + 10, 'nothing lost' );

	// no more put down than carried, and nothing taken from a pile one is not at
	const lying = JSON.stringify( sim.state.piles );
	v.bag = { branch: 2 };
	assert.deepEqual( run( sim, { tool: 'do', args: { action: 'put', item: 'branch', count: 3 } } ), { ok: false, reason: 'the bag holds 2 branch' } );
	assert.deepEqual( [ v.bag, JSON.stringify( sim.state.piles ) ], [ { branch: 2 }, lying ], 'nothing put down' );
	v.bag = {};
	u.bag = {};
	assert.ok( Math.hypot( u.pos.x - first.x, u.pos.z - first.z ) > 2, 'the other stands away from the pile' );
	assert.deepEqual( act( sim, u.id, [ { tool: 'do', args: { action: 'take', place: first.id, item: 'branch', count: 1 } } ] )[ 0 ], { ok: false, reason: `not at ${ first.id }` } );
	assert.deepEqual( [ u.bag, JSON.stringify( sim.state.piles ) ], [ {}, lying ], 'nothing taken' );
	const left = sim.state.piles.map( ( p ) => p.id );
	for ( const p of [ ...sim.state.piles ] ) {

		assert.equal( run( sim, { tool: 'go', args: { place: p.id } } ).ok, true );
		while ( count( p.items, 'branch' ) > 0 ) {

			const n = Math.min( count( p.items, 'branch' ), LOAD_AT_PEAK - weightOf( v.bag ) );
			if ( n > 0 ) assert.equal( run( sim, { tool: 'do', args: { action: 'take', place: p.id, item: 'branch', count: n } } ).ok, true );
			else v.bag = {};

		}

	}
	assert.deepEqual( sim.state.piles, [], `taken empty, the piles (${ left.join( ', ' ) }) are gone` );
	assert.equal( perceive( sim, u ).seen.some( ( s ) => s.kind === 'pile' ), false, 'and seen no more' );

	// what the dead carried falls where they stood, a pile a kind; the ids go on
	v.bag = { branch: 3, weight: 1 };
	const fell = sim.grid.indexAt( v.pos.x, v.pos.z );
	v.lifespan = ageOf( v, sim.state.systems.clock.tick + 1 );
	sim.step( 1 );
	assert.equal( sim.villager( v.id ), undefined, 'died' );
	assert.deepEqual( sim.state.piles.map( ( p ) => [ p.items, sim.grid.indexAt( p.x, p.z ) === fell ] ), [ [ { branch: 3 }, true ], [ { weight: 1 }, false ] ], 'their things on the ground, the first where they fell' );
	assert.ok( sim.state.piles.every( ( p ) => ! left.includes( p.id ) ), 'under new ids' );
	const saved = sim.save();
	assert.equal( loadGame( saved, input ).save(), saved, 'saved and loaded with the piles' );

	console.log( `items: a load limit of ${ LOAD_AT_PEAK } kg, walking down to ${ LOADED_WALK }; ${ PILE_CAPACITY + 10 } branches put down in two piles; the dead's things fell` );

}
// what falls lies on open ground the one who put it down can walk to: never on a closed cell, nor
// on another region however near
{

	const sim = newGame( input, { seed: 5, bodies: [ { sex: 'male', age: 30 } ] } );
	const [ v ] = sim.state.villagers;
	const g = sim.grid, side = g.cols;
	// the cell of the main region nearest to an open cell of another
	let best = null;
	for ( let c = 0; c < g.open.length; c ++ ) {

		if ( g.open[ c ] !== 1 || g.region[ c ] === g.main ) continue;
		const i = c % side, j = Math.floor( c / side );
		for ( let dj = - 3; dj <= 3; dj ++ ) for ( let di = - 3; di <= 3; di ++ ) {

			const k = ( j + dj ) * side + i + di, d = di * di + dj * dj;
			if ( g.open[ k ] === 1 && g.region[ k ] === g.main && ( ! best || d < best.d ) ) best = { k, other: c, d };

		}

	}
	assert.ok( best, 'the island has open ground apart from its main region' );
	// enough to fill every cell of the main region before the other's
	const ki = best.k % side, kj = Math.floor( best.k / side ), oi = best.other % side, oj = Math.floor( best.other / side );
	const reach = Math.ceil( Math.sqrt( best.d ) ) + 1;
	let before = 0;
	for ( let dj = - reach; dj <= reach; dj ++ ) for ( let di = - reach; di <= reach; di ++ ) {

		const c = ( kj + dj ) * side + ki + di, d = di * di + dj * dj;
		if ( g.open[ c ] === 1 && g.region[ c ] === g.main && d <= best.d ) before ++;

	}
	teleport( sim, v, best.k );
	const n = ( before + 2 ) * PILE_CAPACITY;
	v.bag = { branch: n };
	assert.equal( run( sim, { tool: 'do', args: { action: 'put', item: 'branch', count: n } } ).ok, true );
	const cells = sim.state.piles.map( ( p ) => g.indexAt( p.x, p.z ) );
	assert.ok( cells.every( ( c ) => g.open[ c ] === 1 && g.region[ c ] === g.main ), `${ n } branches put down ${ Math.sqrt( best.d ).toFixed( 2 ) } cells from another region (${ oi - ki }, ${ oj - kj }): every pile on open ground of the main region` );
	assert.equal( sim.state.piles.reduce( ( t, p ) => t + count( p.items, 'branch' ), 0 ), n, 'nothing lost' );
	console.log( `items: ${ n } branches put down beside another region, all on open ground of the main one` );

}

// a load that reached the limit while gathering: what the gather took lies where it was taken
{

	const sim = newGame( input, { seed: 5, bodies: [ { sex: 'male', age: 30 } ] } );
	const [ v ] = sim.state.villagers;
	v.attributes = { ...peak };
	const shrub = nearestResources( sim, v.pos ).find( ( r ) => r.kind === 'shrub' );
	assert.ok( shrub, 'a shrub bearing branches' );
	assert.equal( run( sim, { tool: 'go', args: { place: shrub.id } } ).ok, true );
	assert.equal( act( sim, v.id, [ { tool: 'do', args: { action: 'gather', place: shrub.id, count: 1 } } ] )[ 0 ].ok, true, 'gathering a branch with room for it' );
	v.bag = { weight: LOAD_AT_PEAK / WEIGHT };
	while ( v.action ) sim.step( 1 );
	assert.deepEqual( v.last.result, { ok: true, value: `took 1 branch from ${ shrub.id }, 1 left lying` }, 'the bag filled meanwhile: the branch is left lying' );
	assert.deepEqual( v.bag, { weight: LOAD_AT_PEAK / WEIGHT }, 'nothing carried past the limit' );
	assert.deepEqual( sim.state.piles.map( ( p ) => p.items ), [ { branch: 1 } ], 'and the branch lies on the ground' );
	console.log( `items: a branch gathered after the bag filled to ${ LOAD_AT_PEAK } kg lies where it was taken` );

}

undoWeight();
console.log( `verify-items: all checks passed (${ assertions() } assertions)` );
