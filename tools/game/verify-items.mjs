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
// What it asserts, in order: the load limit of an ordinary adult at their peak; walking falling in a
// straight line with the load to LOADED_WALK at the limit and no lower past it; a bag past its
// limit taking nothing more and keeping what it holds; putting down on the cell at the feet and
// what that cell cannot take on an open cell beside it, nothing lost; a pile seen from afar with
// what it holds; a blueprint refused over a pile; taking from a pile refused past the load limit
// and past what it holds, and piles taken empty gone; what the dead carried falling where they
// stood, a pile a kind, under new ids, saved and loaded.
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
import { act, perceive, SIGHT } from '../../packages/game/sim/agent.ts';
import { bagOf, count, fits, weightOf } from '../../packages/game/sim/items.ts';
import { LOAD_AT_PEAK, LOADED_WALK } from '../../packages/game/sim/abilities.ts';
import { PILE_CAPACITY } from '../../packages/game/sim/piles.ts';
import { register } from '../../packages/game/sim/registry.ts';
import { ageOf } from '../../packages/game/sim/life.ts';
import { WALK_SPEED } from '../../packages/game/sim/types.ts';
import { input, placeFirst, run } from './game-fixture.mjs';

{

	const peak = { strength: 50, dexterity: 50, constitution: 50, athletics: 50 };
	const sim = newGame( input, { seed: 5, bodies: [ { sex: 'male', age: 30 }, { sex: 'male', age: 30 } ] } );
	const [ v, u ] = sim.state.villagers;
	v.attributes = { ...peak };
	u.attributes = { ...peak };
	const fishAll = () => sim.state.villagers.reduce( ( n, b ) => n + count( b.bag, 'fish' ), 0 ) + sim.state.piles.reduce( ( n, p ) => n + count( p.items, 'fish' ), 0 );
	const teleport = ( b, k ) => {

		b.pos = sim.grid.centreOf( k );
		b.prev = { ...b.pos };
		b.path = null;

	};

	// the load limit and the walk
	assert.equal( sim.loadLimit( v ), LOAD_AT_PEAK, 'an ordinary adult at their peak carries LOAD_AT_PEAK' );
	const walk = ( fish ) => {

		v.bag = fish ? { fish } : {};
		return sim.walkSpeed( v ) / WALK_SPEED;

	};
	assert.deepEqual( [ walk( 0 ), walk( LOAD_AT_PEAK / 2 ), walk( LOAD_AT_PEAK ), walk( LOAD_AT_PEAK + 10 ) ], [ 1, 1 - ( 1 - LOADED_WALK ) / 2, LOADED_WALK, LOADED_WALK ], 'walking falls in a straight line to LOADED_WALK at the limit, and no lower' );
	assert.equal( fits( bagOf( sim, v ), 'fish', 1 ), false, 'a bag past its limit takes nothing more' );
	assert.equal( weightOf( v.bag ), LOAD_AT_PEAK + 10, 'and keeps what it holds' );

	// putting down: on the cell at the feet, what it cannot take on the nearest that can
	const spot = placeFirst( loadGame( sim.save(), input ) );
	const home = sim.grid.indexAt( spot.x, spot.z );
	teleport( v, home );
	v.bag = { fish: PILE_CAPACITY + 10 };
	assert.deepEqual( act( sim, v.id, [ { tool: 'do', args: { action: 'put', item: 'fish', count: PILE_CAPACITY + 10 } } ] )[ 0 ], { ok: true, value: `put ${ PILE_CAPACITY + 10 } fish down` } );
	const [ first, second ] = sim.state.piles;
	assert.deepEqual( [ v.bag, first.items, second.items ], [ {}, { fish: PILE_CAPACITY }, { fish: 10 } ], 'a cell takes PILE_CAPACITY, the rest goes next door' );
	assert.equal( sim.grid.indexAt( first.x, first.z ), home, 'the first on the cell at the feet' );
	const step = Math.hypot( second.x - first.x, second.z - first.z );
	assert.ok( step > 0 && step <= sim.grid.size * Math.SQRT2 + 1e-9 && sim.grid.openAt( second.x, second.z ), 'the second on an open cell beside it' );
	assert.equal( fishAll(), PILE_CAPACITY + 10, 'nothing lost' );

	// seen from afar with what it holds; a blueprint over it refused
	teleport( u, sim.grid.nearestOpen( sim.grid.indexAt( first.x + SIGHT / 2, first.z ), 40, sim.grid.main ) );
	assert.deepEqual( perceive( sim, u ).seen.find( ( s ) => s.place === first.id ), { place: first.id, kind: 'pile', shows: { items: { fish: PILE_CAPACITY } } }, 'a pile shows what it holds from afar' );
	teleport( v, sim.grid.indexAt( u.pos.x, u.pos.z ) );
	assert.equal( sim.placeBlueprint( 'chest', spot.x, spot.z ), 'Something lies there', 'no blueprint over a pile' );

	// taken from: refused past the load limit, and gone once empty
	assert.equal( run( sim, { tool: 'go', args: { place: first.id } } ).ok, true );
	assert.deepEqual( run( sim, { tool: 'do', args: { action: 'take', place: first.id, item: 'fish', count: LOAD_AT_PEAK + 1 } } ), { ok: false, reason: 'too heavy to carry' } );
	assert.deepEqual( run( sim, { tool: 'do', args: { action: 'take', place: first.id, item: 'fish', count: PILE_CAPACITY + 1 } } ), { ok: false, reason: `${ first.id } holds ${ PILE_CAPACITY } fish` } );
	assert.equal( run( sim, { tool: 'do', args: { action: 'take', place: first.id, item: 'fish', count: LOAD_AT_PEAK } } ).ok, true );
	assert.equal( run( sim, { tool: 'do', args: { action: 'put', item: 'fish', count: LOAD_AT_PEAK } } ).ok, true, 'put down again' );
	assert.equal( fishAll(), PILE_CAPACITY + 10, 'nothing lost' );
	const left = sim.state.piles.map( ( p ) => p.id );
	for ( const p of [ ...sim.state.piles ] ) {

		assert.equal( run( sim, { tool: 'go', args: { place: p.id } } ).ok, true );
		while ( count( p.items, 'fish' ) > 0 ) {

			const n = Math.min( count( p.items, 'fish' ), LOAD_AT_PEAK - weightOf( v.bag ) );
			if ( n > 0 ) assert.equal( run( sim, { tool: 'do', args: { action: 'take', place: p.id, item: 'fish', count: n } } ).ok, true );
			else v.bag = {};

		}

	}
	assert.deepEqual( sim.state.piles, [], `taken empty, the piles (${ left.join( ', ' ) }) are gone` );
	assert.equal( perceive( sim, u ).seen.some( ( s ) => s.kind === 'pile' ), false, 'and seen no more' );

	// what the dead carried falls where they stood, a pile a kind; the ids go on
	const undo = register( { items: [ { id: 'weight', weight: 10, uses: { lift: () => ( { ok: false, reason: 'too heavy' } ) } } ] } );
	try {

		v.bag = { fish: 3, weight: 1 };
		const fell = sim.grid.indexAt( v.pos.x, v.pos.z );
		v.lifespan = ageOf( v, sim.state.systems.clock.tick + 1 );
		sim.step( 1 );
		assert.equal( sim.villager( v.id ), undefined, 'died' );
		assert.deepEqual( sim.state.piles.map( ( p ) => [ p.items, sim.grid.indexAt( p.x, p.z ) === fell ] ), [ [ { fish: 3 }, true ], [ { weight: 1 }, false ] ], 'their things on the ground, the first where they fell' );
		assert.ok( sim.state.piles.every( ( p ) => ! left.includes( p.id ) ), 'under new ids' );
		const saved = sim.save();
		assert.equal( loadGame( saved, input ).save(), saved, 'saved and loaded with the piles' );
		// (the item taken away below: nothing holds it any more)
		sim.state.piles.length = 0;

	} finally {

		undo();

	}
	console.log( `items: a load limit of ${ LOAD_AT_PEAK } kg, walking down to ${ LOADED_WALK }; ${ PILE_CAPACITY + 10 } fish put down in two piles; the dead's things fell` );

}
console.log( `verify-items: all checks passed (${ assertions() } assertions)` );
