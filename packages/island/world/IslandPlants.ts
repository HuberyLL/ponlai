import type { Bounds } from '../../render/data.ts';
import { ARRANGED, ARRANGED_ON_PAGE, PLACED, canopies, standing, sunk, type ArrangedGround, type ThingSite, type ThingSites } from '../things/Placed.ts';
import { plantsOn } from './BambooGroves.ts';
import { surfaceHeights } from './ChunkMerge.ts';
import { sampleRimGround } from './RimGround.ts';
import { SEABED_TILE } from './SeabedTile.ts';
import type { TerrainGrids } from './Terrain.ts';
import type { WorldData } from './types.ts';
import type { HeightFn } from './WorldShapes.ts';

// The island's plants beside the bamboo: the things placed on the land, one after another.
//
// The island holds plants in layers round its woods, with open meadow between them, never filled
// (docs/design/island.md, The other plants): the tallest layer is the bamboo's groves (BambooGroves.ts)
// and a few stands of pines; a middle layer stands at the woods' open edges and in small islands on
// the meadow; a low layer grows in the woods' shade. Where each kind stands is its folder's
// (things/<name>/Place.ts) or an arrangement's of several (things/arranged/); this module runs them
// in their order (things/Placed.ts) and holds what they share.
// Every plant keeps a room clear of those placed before it (`room`, by kind), so none stands in
// another's crown. Each kind's places are drawn from a hash of their world lattice cell and the
// land's fields alone, the same on every load of one world and for any land; a plant's `tint` is its
// seed, which names it. A land without its plants (`plants=off`, BambooGroves.ts `setPlants`) holds
// none of them.
//
// Two passes, one placement: the land's own (`plantLand`) places everything but the shade's last
// lattice from the land and its grids alone (the land's height for the gates, the footprint's
// distance for the beach's sand, the edge of the turf's top from the footprint: RimGround.ts
// `landRimDistance`), in the world's workers with the land (LandPlacement.ts), so it is cached
// with the land's record and the headless game holds the same plants (the resources among them:
// Resources.ts). The page's (`plantIsland`) seats those on its height map and places the shade's
// lattice after them, from the rim ground: the shade in a grove's edge and the ferns on a cliff's
// top, which need the cliff's real edge, interleaved in one lattice and kept clear of the plants
// placed before them as one pass keeps them. So every list and its order is that of one pass.
// Plain numbers and no three.js.

/** What the island's plants are placed on: the land's terrain rasters (`terrain`), the box of its
 * chunks the lattices run over (`box`), the distance from the edge of the turf's top (`rim`, m,
 * negative inland: the rim ground's), the land's height (`height`: the gates read it, and the feet
 * stand on it), the share of the ground that is a beach's sand (`sand`) and whether people walk
 * there (`walk`: WorldShapes.ts `walkableAt`; the kinds' fallbacks stand only where they do). */
export interface PlantGround {
	terrain: TerrainGrids;
	box: Bounds;
	rim: ( x: number, z: number ) => number;
	height: HeightFn;
	sand: ( x: number, z: number ) => number;
	walk: ( x: number, z: number ) => boolean;
}

// every thing's list, in the things' order
type Lists = Record<string, ThingSite[]>;
const noPlants = (): Lists => Object.fromEntries( PLACED.map( ( { name } ) => [ name, [] ] ) );

/** The island's plants on the land of `ground` (see the header) but what the page places
 * (`plantIsland`). None on a land without its plants (BambooGroves.ts `setPlants`). The
 * world's workers place them from the land alone (LandPlacement.ts); every plant they place stands
 * farther than the coast's band from the coast, where that ground's rim distance is the rim
 * ground's. */
export function plantLand( ground: PlantGround ): ThingSites {

	const plants = noPlants();
	if ( ! plantsOn() ) return plants;
	const { keep, arranged, ...steps } = planter( ground, plants );
	for ( const thing of PLACED ) if ( thing.place ) {

		plants[ thing.name ] = thing.place( { ...ground, ...steps, keep: ( x, z ) => keep( x, z, thing.room ) } ).map( ( site ) => sunk( thing, site ) );

	}
	for ( const arrange of ARRANGED ) arrange( { ...ground, ...arranged() } );
	return plants;

}

/** The island's plants on `data`'s land (see the header): those of its land's own placement
 * (`plantLand`, in the land's record: WorldData `placed`) on the page's height map, then the page's
 * arrangements, which read the rim ground's distance at a cliff's top, kept clear of the others as one
 * placement keeps them and of the outcrops' stones (Outcrops.ts). None on a land without its plants
 * (BambooGroves.ts `setPlants`). */
export function plantIsland( data: WorldData ): ThingSites {

	const plants = noPlants();
	if ( ! plantsOn() ) return plants;
	const height = surfaceHeights( data );
	for ( const [ thing, site ] of standing( data.placed.plants ) ) plants[ thing.name ].push( sunk( thing, { ...site, y: height( site.x, site.z ) } ) );
	const chunks = [ ...data.islands ].sort( ( a, b ) => a.cj - b.cj || a.ci - b.ci );
	const box = chunks.reduce( ( b, { ci, cj } ) => ( {
		x0: Math.min( b.x0, ci * SEABED_TILE ), z0: Math.min( b.z0, cj * SEABED_TILE ),
		x1: Math.max( b.x1, ( ci + 1 ) * SEABED_TILE ), z1: Math.max( b.z1, ( cj + 1 ) * SEABED_TILE ),
	} ), { x0: Infinity, z0: Infinity, x1: - Infinity, z1: - Infinity } );
	const ground = { terrain: data.grids.terrain, box, rim: ( x: number, z: number ) => sampleRimGround( data.rimGround, x, z ).distance, height };
	const { arranged } = planter( ground, plants, data.placed.outcrops.flatMap( ( o ) => o.stones ) );
	for ( const arrange of ARRANGED_ON_PAGE ) arrange( { ...ground, ...arranged() } );
	return plants;

}

// The steps one placement shares, adding to `plants`, each plant kept clear of those already in
// them (their rooms, by kind: `keep`) and of `stones` (the outcrops' stones, by their rooms:
// Outcrops.ts).
function planter( { box, rim, height }: Pick<PlantGround, 'box' | 'rim' | 'height'>, plants: Lists, stones: readonly { x: number; z: number; room: number }[] = [] ) {

	// the land's top, off the cliff's edge (an inset under RimGround.ts RIM_REACH, the farthest in the
	// rim ground's distance reads)
	const onTop = ( x: number, z: number, inset: number ) => rim( x, z ) < - inset;

	// the plants kept so far, by the cell of a lattice of the widest room
	const most = Math.max( ...PLACED.map( ( thing ) => thing.room ) );
	const cells = new Map<number, { x: number; z: number; room: number }[]>();
	const key = ( i: number, j: number ) => ( i + 4096 ) * 8192 + j + 4096;
	// while a group is placed, the steps that take back each plant kept (`group`)
	let undo: ( () => void )[] | null = null;
	const hold = ( x: number, z: number, room: number ) => {

		const ci = Math.floor( x / most ), cj = Math.floor( z / most ), k = key( ci, cj );
		if ( ! cells.has( k ) ) cells.set( k, [] );
		const cell = cells.get( k )!;
		cell.push( { x, z, room } );
		undo?.push( () => cell.pop() );

	};
	const keep = ( x: number, z: number, room: number ) => {

		const ci = Math.floor( x / most ), cj = Math.floor( z / most );
		for ( let j = cj - 1; j <= cj + 1; j ++ ) for ( let i = ci - 1; i <= ci + 1; i ++ ) {

			for ( const p of cells.get( key( i, j ) ) ?? [] ) if ( Math.hypot( p.x - x, p.z - z ) < ( p.room + room ) / 2 ) return false;

		}
		hold( x, z, room );
		return true;

	};
	// the plants already in `plants` hold their rooms (they were kept clear of each other)
	for ( const [ thing, p ] of standing( plants ) ) hold( p.x, p.z, thing.room );
	// (a stone's room is under the widest plant's, the lattice's cell)
	for ( const s of stones ) hold( s.x, s.z, s.room );
	// every cell of a world lattice of `cell` m over the land's chunks, in row order
	const lattice = ( cell: number, visit: ( i: number, j: number ) => void ) => {

		for ( let j = Math.floor( box.z0 / cell ); j * cell < box.z1; j ++ ) for ( let i = Math.floor( box.x0 / cell ); i * cell < box.x1; i ++ ) visit( i, j );

	};
	const plant: ArrangedGround[ 'plant' ] = ( thing, x, z, own ) => {

		if ( ! keep( x, z, thing.room ) ) return false;
		const list = plants[ thing.name ];
		list.push( sunk( thing, { x, y: height( x, z ), z, ...own } ) );
		undo?.push( () => list.pop() );
		return true;

	};
	const group: ArrangedGround[ 'group' ] = ( place ) => {

		undo = [];
		const whole = place(), steps = undo;
		undo = null;
		if ( ! whole ) for ( let k = steps.length - 1; k >= 0; k -- ) steps[ k ]();
		return whole;

	};
	return { onTop, lattice, keep, arranged: () => ( { onTop, lattice, plant, group, sites: plants, canopies: canopies( plants ) } ) };

}
