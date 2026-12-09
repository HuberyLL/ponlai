import { hash3i, mulberry32, smoothstep, type Bounds } from '../../../render/data.ts';
import { sampleField, surfaceHeights } from '../../world/ChunkMerge.ts';
import { SEABED_TILE } from '../../world/SeabedTile.ts';
import { beachShare } from '../../world/Terrain.ts';
import type { WorldData } from '../../world/types.ts';
import { coastGround, LAND_REACH } from '../../world/WorldShapes.ts';

// Where the shore's small crabs live: the ghost crabs' burrows in the dry sand, the hermit crabs'
// homes at the back of the beach.
//
// Everything derives from the land (rule 5): a world lattice, a point hashed in each cell, kept
// where the ground suits it, so a longer beach has more of them and nothing is placed by hand.
// - The burrows lie on a beach's dry sand: above the swash (DRY over the still sea; the wet band
//   reaches 0.3 m, Terrain.ts `surfaceOf`), where the sand covers the ground and the slope is
//   gentle, at a density that thins out where the sand gives way to the bank behind it, as
//   tidewater's thinned into its dunes (its density, 0.16 a cell of 1.7 m, and its 2.2 m apart),
//   never at a palm's foot. Three in four have a resident; the empty ones take a fleeing neighbour.
// - The hermit crabs' homes lie under what stands at the back of a beach: round a beach palm's
//   foot (tidewater's 55 % of palms), and along the sand's upper edge, at the foot of the bank and
//   its plants, a candidate in some cells of a lattice.
// The lattice's cells are visited in row order and a point is kept only clear of those kept
// before it, so the homes and their order are the land's alone.

/** What the homes read of the land. */
export interface ShoreLand {
	/** The land's top (m). */
	heightAt( x: number, z: number ): number;
	/** The sand's share of the ground (0 .. 1: WorldShapes.ts `coastGround`). */
	sandAt( x: number, z: number ): number;
	/** The beach's share of the coast nearest the point (0 .. 1: Terrain.ts `beachShare`). */
	beachAt( x: number, z: number ): number;
	/** The land's bounds. */
	box: Bounds;
	/** The palms' feet (world/IslandPlants.ts). */
	palms: readonly { x: number; z: number }[];
}

/** The land of `data` as the homes read it: its palms `palms` (world/IslandPlants.ts), its bounds
 * those of its land's chunks. */
export function shoreLandOf( data: WorldData, palms: readonly { x: number; z: number }[] ): ShoreLand {

	const g = data.grids.terrain, coast = { sand: 0, bank: 0 };
	const box = data.islands.reduce( ( b, { ci, cj } ) => ( {
		x0: Math.min( b.x0, ci * SEABED_TILE ), z0: Math.min( b.z0, cj * SEABED_TILE ),
		x1: Math.max( b.x1, ( ci + 1 ) * SEABED_TILE ), z1: Math.max( b.z1, ( cj + 1 ) * SEABED_TILE ),
	} ), { x0: Infinity, z0: Infinity, x1: - Infinity, z1: - Infinity } );
	return {
		heightAt: surfaceHeights( data ),
		sandAt: ( x, z ) => {

			const d = sampleField( data.shore, x, z );
			if ( Math.abs( d ) >= LAND_REACH ) return 0;
			coastGround( g, d, x, z, coast );
			return coast.sand;

		},
		beachAt: ( x, z ) => beachShare( g, x, z ),
		box,
		palms,
	};

}

/** A ghost crab's burrow. */
export interface Burrow {
	x: number; y: number; z: number;
	/** The mound's turn about the up (rad). */
	yaw: number;
	seed: number;
	/** Its size over the species' (0.9 .. 1.1). */
	size: number;
	/** Whether a crab lives in it at a start. */
	resident: boolean;
}

/** A hermit crab's home. */
export interface HermitHome { x: number; z: number; seed: number }

/** The height over the still sea under which no burrow is dug and no crab goes (m). */
export const DRY = 0.45;
/** The lowest a ghost crab walks: down to the wet sand's top and a little under. */
export const WET = 0.2;
// the burrows' lattice (m), the most kept a cell, the least apart (m), the share of the sand and
// of the beach a burrow needs, the steepest slope, the room kept from a palm's foot, and the rise
// over DRY (m) over which they come in (tidewater's 0.4 m over a beach four times as tall: ours
// climbs half a metre from the swash to the bank)
const BURROW = { cell: 1.7, density: 0.16, apart: 2.2, sand: 0.75, beach: 0.5, slope: 0.22, palm: 0.6, rise: 0.15 };
// the homes round a palm's foot: the share of palms, the ring (m), the tries; along the sand's upper
// edge: the lattice (m), the share of its cells, the tries a cell, the sand's share of the edge (a
// metre or two at the bank's foot); the least apart (m), the steepest slope (the bank's foot)
const HOME = { palm: 0.55, ring: [ 0.8, 3 ] as const, ringTries: 6, edge: 8, chance: 0.5, tries: 24, sand: [ 0.05, 0.9 ] as const, apart: 2, slope: 0.6 };
// the hashes' salts
const SALT_BURROW = 0x6b11, SALT_PALM = 0x6b23, SALT_EDGE = 0x6b37;

const stream = ( i: number, j: number, salt: number ) => mulberry32( ( hash3i( i, j, salt ) * 4294967296 ) >>> 0 );

/** The slope of the land at ( x, z ) (rise over run, over `e` metres each side). */
export function slopeAt( land: ShoreLand, x: number, z: number, e = 0.8 ): number {

	const h = land.heightAt;
	return Math.hypot( h( x + e, z ) - h( x - e, z ), h( x, z + e ) - h( x, z - e ) ) / ( 2 * e );

}

// a cell map of points kept, for the least apart
class Kept {

	private readonly cells = new Map<number, { x: number; z: number }[]>();
	private readonly apart: number;
	constructor( apart: number ) { this.apart = apart; }
	private key( i: number, j: number ): number { return ( i + 32768 ) * 65536 + j + 32768; }
	clear( x: number, z: number ): boolean {

		const a = this.apart, ci = Math.floor( x / a ), cj = Math.floor( z / a );
		for ( let j = cj - 1; j <= cj + 1; j ++ ) for ( let i = ci - 1; i <= ci + 1; i ++ ) {

			for ( const p of this.cells.get( this.key( i, j ) ) ?? [] ) if ( Math.hypot( p.x - x, p.z - z ) < a ) return false;

		}
		return true;

	}
	add( x: number, z: number ): void {

		const k = this.key( Math.floor( x / this.apart ), Math.floor( z / this.apart ) );
		if ( ! this.cells.has( k ) ) this.cells.set( k, [] );
		this.cells.get( k )!.push( { x, z } );

	}

}

/** The ghost crabs' burrows on `land` (the header). */
export function placeBurrows( land: ShoreLand ): Burrow[] {

	const B = BURROW, out: Burrow[] = [], kept = new Kept( B.apart ), { box } = land;
	for ( let j = Math.floor( box.z0 / B.cell ); j * B.cell < box.z1; j ++ ) for ( let i = Math.floor( box.x0 / B.cell ); i * B.cell < box.x1; i ++ ) {

		const rng = stream( i, j, SALT_BURROW );
		const x = ( i + rng() ) * B.cell, z = ( j + rng() ) * B.cell, h = land.heightAt( x, z );
		if ( h < DRY || land.beachAt( x, z ) < B.beach ) continue;
		const sand = land.sandAt( x, z );
		if ( sand < B.sand ) continue;
		// (fewer up where the sand gives way to the bank, and just over the swash)
		const density = B.density * smoothstep( DRY, DRY + B.rise, h ) * ( 1 - 0.6 * ( 1 - smoothstep( B.sand, 0.95, sand ) ) );
		if ( rng() > density ) continue;
		if ( slopeAt( land, x, z ) > B.slope || ! kept.clear( x, z ) ) continue;
		if ( land.palms.some( ( p ) => Math.hypot( p.x - x, p.z - z ) < B.palm ) ) continue;
		kept.add( x, z );
		out.push( { x, y: h, z, yaw: rng() * Math.PI * 2, seed: rng(), size: 0.9 + 0.2 * rng(), resident: rng() < 0.75 } );

	}
	return out;

}

/** The hermit crabs' homes on `land` (the header), clear of the burrows. */
export function placeHermitHomes( land: ShoreLand, burrows: readonly Burrow[] ): HermitHome[] {

	const H = HOME, out: HermitHome[] = [], kept = new Kept( H.apart );
	for ( const b of burrows ) kept.add( b.x, b.z );
	const fits = ( x: number, z: number ) => land.heightAt( x, z ) >= DRY && slopeAt( land, x, z ) <= H.slope && kept.clear( x, z );
	const keep = ( x: number, z: number, seed: number ) => {

		kept.add( x, z );
		out.push( { x, z, seed } );

	};
	// round the palms' feet, each palm by its own hash
	for ( const p of land.palms ) {

		const rng = stream( Math.round( p.x * 16 ), Math.round( p.z * 16 ), SALT_PALM );
		if ( rng() > H.palm ) continue;
		for ( let t = 0; t < H.ringTries; t ++ ) {

			const a = rng() * Math.PI * 2, r = H.ring[ 0 ] + ( H.ring[ 1 ] - H.ring[ 0 ] ) * rng();
			const x = p.x + Math.cos( a ) * r, z = p.z + Math.sin( a ) * r;
			if ( fits( x, z ) ) { keep( x, z, rng() ); break; }

		}

	}
	// along the sand's upper edge on a beach
	const { box } = land;
	for ( let j = Math.floor( box.z0 / H.edge ); j * H.edge < box.z1; j ++ ) for ( let i = Math.floor( box.x0 / H.edge ); i * H.edge < box.x1; i ++ ) {

		const rng = stream( i, j, SALT_EDGE );
		if ( rng() > H.chance ) continue;
		for ( let t = 0; t < H.tries; t ++ ) {

			const x = ( i + rng() ) * H.edge, z = ( j + rng() ) * H.edge;
			if ( land.beachAt( x, z ) < BURROW.beach ) continue;
			const sand = land.sandAt( x, z );
			if ( sand < H.sand[ 0 ] || sand > H.sand[ 1 ] || ! fits( x, z ) ) continue;
			keep( x, z, rng() );
			break;

		}

	}
	return out;

}
