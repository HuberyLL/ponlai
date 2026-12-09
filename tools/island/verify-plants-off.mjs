// Checks that a land without its plants (`plants=off`) holds none: no culm and no plant of the island's other kinds.
//
// It answers "does `plants=off` still leave the land bare": the tools that measure the land's own
// light (tools/island/meadow-light.mjs, key:ambient, the merge guard) load it so that no plant moves
// their reading, and a planter that forgets the switch (BambooGroves.ts `setPlants`) puts its
// plants back without a sign on screen. Run it after a change to a planter of the land; `npm run
// check` runs it.
//
// Usage:
//   node tools/island/verify-plants-off.mjs [--seed 1] [--size small] [--force]
//
// Options:
//   --seed n       the seed whose land is built (1; WorldLand.ts `worldLand`)
//   --size s       its size: small, medium or large (small)
//   --force        runs even when these inputs passed before
//
// The world is built as the page builds it with `plants=off` (tools/island/world-node.mjs
// `generateWorld`, every chunk with `plants: false`; the contact shade off, which no planter reads).
// Then, on the main thread, each planter of the land runs over it twice, the switch on and off:
//   culms    the bamboo's culms over every land chunk (BambooGroves.ts `plantCulms`, as Bamboo.ts
//            `islandCulms` plants them)
//   plants   the island's other plants, kind by kind (IslandPlants.ts `plantIsland`)
// Off, each plants nothing. On, the culms and the pines are not empty (a land of every size holds
// at least one stand of pines and a grove), so the run shows the planters plant on this land and
// the empty lists come from the switch. The grass and the sea floor's plants are not the land's
// plants: `plants=off` keeps them (docs/reference/url-options.md).
//
// A pass is recorded (tools/island/verify-cache.mjs, whose header has the key): a later run with the
// same arguments, node version and source files prints `skipped, these inputs passed at <commit> on
// <time>` and exits 0. Failures and interrupted runs record nothing.
//
// Output: stdout, each kind's count with the switch on, and a summary line with the assertions' count.
//
// GPU lock and browser: neither; plain node, CPU only, node strips the imported TypeScript itself.
//
// Cost: the land's chunks built one after another in this thread (seconds for the small size); a
// recorded pass only hashes the sources.
//
// Exit codes: 0 every check passed, or the run was skipped; 1 a check failed.
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { generateWorld } from './world-node.mjs';
import { verifyCache } from './verify-cache.mjs';
import { plantCulms, setGroveLand, setPlants } from '../../packages/island/world/BambooGroves.ts';
import { surfaceHeights } from '../../packages/island/world/ChunkMerge.ts';
import { plantIsland } from '../../packages/island/world/IslandPlants.ts';
import { SEABED_TILE } from '../../packages/island/world/SeabedTile.ts';

const argument = ( name, fallback ) => {

	const i = process.argv.indexOf( name );
	return i < 0 ? fallback : process.argv[ i + 1 ];

};
const seed = Number( argument( '--seed', '1' ) ), size = argument( '--size', 'small' );
if ( ! Number.isInteger( seed ) || ! [ 'small', 'medium', 'large' ].includes( size ) ) {

	console.error( 'usage: node tools/island/verify-plants-off.mjs [--seed n] [--size small|medium|large] [--force]' );
	process.exit( 2 );

}

const cache = verifyCache( import.meta.url );
cache.check();

const world = generateWorld( { worldSeed: seed, worldSize: size, contactOcclusion: false, plants: false } );
setGroveLand( world.grids.terrain );
const top = surfaceHeights( world );
// every planter of the land, by name, each a list of what it plants
const planters = () => {

	const culms = [];
	for ( const { ci, cj } of [ ...world.islands ].sort( ( a, b ) => a.cj - b.cj || a.ci - b.ci ) ) {

		culms.push( ...plantCulms( world.rimGround, top, { x0: ci * SEABED_TILE, z0: cj * SEABED_TILE, x1: ( ci + 1 ) * SEABED_TILE, z1: ( cj + 1 ) * SEABED_TILE } ) );

	}
	const p = plantIsland( world );
	return {
		culms, trees: p.trees, pines: p.pines, ferns: p.ferns, bananas: p.bananas, palms: p.palms,
		...p.understory,
	};

};

setPlants( true );
const on = planters();
console.log( `${ size } seed ${ seed }, plants on: ${ Object.entries( on ).map( ( [ k, v ] ) => `${ k } ${ v.length }` ).join( ', ' ) }` );
assert.ok( on.culms.length > 0, 'the land holds no culm with its plants: the run cannot show the switch' );
assert.ok( on.pines.length > 0, 'the land holds no pine with its plants: the run cannot show the switch' );

setPlants( false );
const off = planters();
for ( const [ kind, sites ] of Object.entries( off ) ) assert.equal( sites.length, 0, `plants=off: the land still holds ${ sites.length } of ${ kind } (its planter does not read BambooGroves.ts \`plantsOn\`)` );

console.log( `ok   plants=off leaves the land without its plants (${ Object.keys( off ).length } planters, ${ assertions() } assertions)` );
cache.record();
