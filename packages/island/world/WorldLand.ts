import type { LandLattice } from './LandLattice.ts';
import { buildFarGrid } from './Bathymetry.ts';
import { PLACED, standing } from '../things/Placed.ts';
import { PLANTS, type IslandPlants } from './IslandPlants.ts';
import { recordLand, recordedThings, type IslandRecord } from './IslandRecord.ts';
import { seatStone } from './Outcrops.ts';
import { generateIsland } from './Playability.ts';
import { buildTerrain, landDistance, terrainAt, terrainSample, terrainShapeOf, type TerrainGrids } from './Terrain.ts';
import type { WorldSize } from './IslandShape.ts';
import { buildFootprint, landHeight, type Footprint, type HeightFn, type WorldGrids } from './WorldShapes.ts';
import { placeOnLand, type LandPlacement, type PlantOptions } from './LandPlacement.ts';

// The land of a seed and a size, the world's grids over it and what stands on it.
//
// The island the playability check keeps for the seed and the size (Playability.ts
// `generateIsland`), the grids every chunk reads whole (WorldShapes.ts `WorldGrids`): the
// terrain's rasters (Terrain.ts: the land lattice's own distance, beyond the lattice growing with
// the distance from its edge, its blurs and the coast's shares) and the far floor's grid, the
// terrain's ground on the far floor's lattice from that distance; and what stands on the land,
// placed from the land and its grids alone (LandPlacement.ts: the culms, the island's plants, the
// stone outcrops and the roster of the resources among them, by the page's plant options). The
// chunks' worker builds the world's land from it (chunkWorker.ts `buildLand`), and the headless
// game its ground (the game's sim/grid.ts), so both stand on the same heights and hold the same
// plants, stones and resources.
//
// A saved island is built from its record instead (IslandRecord.ts, `recordedLand`): the land the
// record holds, the terrain built from it with the record's shape and draw (the same call on the
// same inputs, so the same rasters as from the seed), and the placement made on it with the
// record's resources standing in it: its culms, pines, palms, shrubs and outcrops (their stones
// seated again on this land, Outcrops.ts `seatStone`) and its roster, never today's generator's.
// Every other plant stands as placed here, but one within its room of a recorded resource
// (IslandPlants.ts PLANTS `room`: half the sum of the two rooms, a stone's its own) is left out, as
// the placement keeps them apart (IslandPlants.ts `planter`; a culm holds no room there: the other
// plants keep off the groves by the groves' field). While the generator places as it did when the
// record was written, none is, and the saved island is the fresh one bit for bit
// (tools/island/verify-island-record.mjs); after a change, the island the rules read is the
// record's and the rest of what grows on it today's generator's.

export interface WorldLand {
	land: LandLattice;
	grids: WorldGrids;
	// which of the seed's candidates the check kept (Playability.ts)
	candidate: number;
	// what the terrain is built from with the land (Terrain.ts TerrainShape: the area, the sand
	// tail's end); the draw is the terrain's own (`grids.terrain.draw`)
	area: number;
	tail: [ number, number ] | null;
	// what stands on it and its roster of resources (LandPlacement.ts, Resources.ts)
	placed: LandPlacement;
	// the land's footprint the placement stood on (WorldShapes.ts `buildFootprint`; null for a land
	// without its plants, which builds none), for what is made from the placement after it (the
	// outcrops' meshes: chunkWorker.ts `buildLand`)
	footprint: Footprint | null;
}

/** The land of `seed` and `size`, its grids and what stands on it with the plant `options`. */
export function worldLand( seed: number, size: WorldSize, options: PlantOptions = {} ): WorldLand {

	const { land, dist, terrain, candidate, shape } = generateIsland( seed, size );
	const { area, tail } = terrainShapeOf( shape );
	return { ...placedLand( land, terrain, dist, options ), candidate, area, tail };

}

/** The land a save's `record` holds, its grids and what stands on it with the plant `options` (see
 * the header). */
export function recordedLand( record: IslandRecord, options: PlantOptions = {} ): WorldLand {

	const land = recordLand( record ), dist = landDistance( land ), { area, tail } = record;
	const terrain = buildTerrain( { land, area, tail }, record.draw, dist );
	const made = placedLand( land, terrain, dist, options );
	// (the stones seat on the land's height, as the placement's do: LandPlacement.ts)
	const height: HeightFn = made.footprint ? ( x, z ) => landHeight( made.footprint!, x, z ) : () => 0;
	return { ...made, placed: keepRecorded( made.placed, record, options, height ), candidate: record.candidate, area, tail };

}

// the far grid, the footprint and the placement on a land and its terrain
function placedLand( land: LandLattice, terrain: TerrainGrids, dist: ( x: number, z: number ) => number, options: PlantOptions ) {

	const t = terrainSample();
	// (under the land the far grid holds the land's ground, never drawn)
	const far = buildFarGrid( ( x, z ) => terrainAt( terrain, dist( x, z ), x, z, t ).height );
	const grids = { terrain, far }, footprint = options.plants === false ? null : buildFootprint( land, grids );
	return { land, grids, placed: placeOnLand( land, grids, options, footprint ?? undefined ), footprint };

}

// The placement on a saved island (see the header): the record's resources, their stones seated on
// this land, and the rest of the plants as placed here but those within their room of one of them.
// A land without its plants (`plants=off`) draws none, the record's neither.
function keepRecorded( placed: LandPlacement, record: IslandRecord, options: PlantOptions, height: HeightFn ): LandPlacement {

	if ( options.plants === false ) return placed;
	const { culms, pines, shrubs, resources } = record, recorded = recordedThings( record );
	const outcrops = record.outcrops.map( ( o ) => ( { ...o, stones: o.stones.map( ( s ) => ( { ...s, rock: seatStone( height, s ) } ) ) } ) );
	// what the record's resources hold: a disc each
	const held = [
		...pines.map( ( p ) => ( { x: p.x, z: p.z, room: PLANTS.room.pine } ) ),
		...standing( recorded ).map( ( [ thing, p ] ) => ( { x: p.x, z: p.z, room: thing.room } ) ),
		...shrubs.map( ( p ) => ( { x: p.x, z: p.z, room: PLANTS.room.shrub } ) ),
		...outcrops.flatMap( ( o ) => o.stones.map( ( s ) => ( { x: s.x, z: s.z, room: s.room } ) ) ),
	];
	const clear = ( room: number ) => ( p: { x: number; z: number } ) => ! held.some( ( h ) => Math.hypot( h.x - p.x, h.z - p.z ) < ( h.room + room ) / 2 );
	const plants = placed.plants, understory = {} as IslandPlants[ 'understory' ];
	for ( const kind of Object.keys( plants.understory ) as ( keyof IslandPlants[ 'understory' ] )[] ) {

		understory[ kind ] = kind === 'shrub' ? shrubs : plants.understory[ kind ].filter( clear( PLANTS.room[ kind ] ) );

	}
	// (in the placement's order of keys, as the fresh one holds them)
	return {
		culms,
		plants: {
			trees: plants.trees.filter( clear( PLANTS.room.broadleaf ) ), pines, understory,
			ferns: plants.ferns.filter( clear( PLANTS.room.fern ) ), bananas: plants.bananas.filter( clear( PLANTS.room.banana ) ),
			things: Object.fromEntries( PLACED.map( ( { name, room } ) => [ name, recorded[ name ] ?? plants.things[ name ]?.filter( clear( room ) ) ] ) ),
		},
		outcrops, resources,
	};

}
