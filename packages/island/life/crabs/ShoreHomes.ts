import { hash3i, mulberry32, smoothstep, type Bounds } from '../../../render/data.ts';
import { standing, type ThingSites } from '../../things/Placed.ts';
import { sampleField, surfaceHeights } from '../../world/ChunkMerge.ts';
import { SEABED_TILE } from '../../world/SeabedTile.ts';
import { beachShare } from '../../world/Terrain.ts';
import type { WorldData } from '../../world/types.ts';
import { coastGround, LAND_REACH } from '../../world/WorldShapes.ts';

// Where the shore's crabs and lobsters live, all from the land.
//
// The ghost crabs' burrows lie in the dry sand, the hermit crabs' homes at the back of the beach,
// the coconut crabs' dens in the coast's woods, the lobsters' at the reef's foot.
//
// Everything derives from the land (rule 5): a world lattice, a point hashed in each cell, kept
// where the ground suits it, so a longer beach has more of them and nothing is placed by hand.
// - The burrows lie on a beach's dry sand: above the swash (DRY over the still sea; the wet band
//   reaches 0.3 m, Terrain.ts `surfaceOf`), where the sand covers the ground and the slope is
//   gentle, at a density that thins out where the sand gives way to the bank behind it, as
//   tidewater's thinned into its dunes (its density, 0.16 a cell of 1.7 m, and its 2.2 m apart),
//   never at the foot of a trunk that grows on the beaches (`beach`). Three in four have a resident;
//   the empty ones take a fleeing neighbour.
// - The hermit crabs' homes lie under what stands at the back of a beach: round a beach trunk's
//   foot (tidewater's 55 % of palms), and along the sand's upper edge, at the foot of the bank and
//   its plants, a candidate in some cells of a lattice.
// - The coconut crabs' dens lie on the land within the coast's band (LAND_REACH of the sea, as far
//   as the shore's field reads), above the beach's swash: beside the trunks of the things that have
//   one (things/Placed.ts `trunk`), the pines, broadleaf trees and banana clumps there, under their
//   roots, each tree by its own hash (and in its order), and at the foot of a bank where the land rises steeply behind the sand's last thin patches, a
//   candidate in some cells of a lattice (few: a coast's banks mostly rise from the plants). A
//   den opens away from its trunk or down from its bank, and the crab backs into it by day. The
//   dens keep well apart, as large crabs keep their own ground.
// - The lobsters' dens lie at the reef's foot, just outside a reef body's outline (life/
//   SeaHabitat.ts `reefInside`) where the water is deep enough, a candidate in some cells of the
//   habitat's lattice, where the reef's wall stands behind it: the reef is the terrain's height,
//   with no ledge to hide under, so a den opens down the ground from the wall and its lobster
//   backs into the wall. The band outside an outline is not a wall everywhere (a reef body's edge
//   may slope gently, or fall to a lagoon behind it), so the ground must rise `rise` within `run`.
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
	/** The distance to the coast (m, negative inland), as far as LAND_REACH (WorldShapes.ts). */
	shoreAt( x: number, z: number ): number;
	/** The trunks on the land: a coconut crab's den may lie under any, the small crabs live round
	 * those of the beaches. */
	trunks: readonly Trunk[];
}

/** A trunk on the land: its foot, its radius with the roots' flare (m) and whether its kind grows on
 * the beaches' sand. */
export interface Trunk { x: number; z: number; r: number; beach: boolean }

/** The plants the homes read (world/IslandPlants.ts `plantIsland`). */
export interface ShorePlants {
	things: ThingSites;
	pines: readonly { x: number; z: number }[];
	trees: readonly { x: number; z: number }[];
	bananas: readonly { x: number; z: number }[];
}

// the room round each kind's trunk (m): its radius at the foot with the roots' flare
const TRUNK = { pine: 0.45, tree: 0.55, banana: 0.5 };

/** The land of `data` as the homes read it: its plants `plants` (world/IslandPlants.ts), its bounds
 * those of its land's chunks. */
export function shoreLandOf( data: WorldData, plants: ShorePlants ): ShoreLand {

	const g = data.grids.terrain, coast = { sand: 0, bank: 0 };
	const trunks = ( sites: readonly { x: number; z: number }[], r: number ) => sites.map( ( p ) => ( { x: p.x, z: p.z, r, beach: false } ) );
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
		shoreAt: ( x, z ) => Math.max( - LAND_REACH, Math.min( LAND_REACH, sampleField( data.shore, x, z ) ) ),
		box,
		trunks: [ ...standing( plants.things ).flatMap( ( [ thing, p ] ) => thing.trunk ? [ { x: p.x, z: p.z, ...thing.trunk } ] : [] ), ...trunks( plants.pines, TRUNK.pine ), ...trunks( plants.trees, TRUNK.tree ), ...trunks( plants.bananas, TRUNK.banana ) ],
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

/** A coconut crab's den: where the crab sits in it, the way it opens (rad, from +z toward +x) and
 * what it lies under. */
export interface Den { x: number; z: number; yaw: number; seed: number; under: 'trunk' | 'bank' | 'reef' }

/** What a lobster's den reads of the sea floor (life/SeaHabitat.ts). */
export interface ReefFloor {
	reefInside( x: number, z: number ): number;
	candidates( cell: number, salt: number, fits: ( x: number, z: number ) => boolean ): { x: number; z: number; seed: number }[];
}

/** The height over the still sea under which no burrow is dug and no crab goes (m). */
export const DRY = 0.45;
/** The lowest a ghost crab walks: down to the wet sand's top and a little under. */
export const WET = 0.2;
// the burrows' lattice (m), the most kept a cell, the least apart (m), the share of the sand and
// of the beach a burrow needs, the steepest slope, the room kept from a beach trunk's foot, and the
// rise over DRY (m) over which they come in (tidewater's 0.4 m over a beach four times as tall: ours
// climbs half a metre from the swash to the bank)
const BURROW = { cell: 1.7, density: 0.16, apart: 2.2, sand: 0.75, beach: 0.5, slope: 0.22, foot: 0.6, rise: 0.15 };
// the homes round a beach trunk's foot: the share of trunks, the ring (m), the tries; along the
// sand's upper edge: the lattice (m), the share of its cells, the tries a cell, the sand's share of the edge (a
// metre or two at the bank's foot); the least apart (m), the steepest slope (the bank's foot)
const HOME = { foot: 0.55, ring: [ 0.8, 3 ] as const, ringTries: 6, edge: 8, chance: 0.5, tries: 24, sand: [ 0.05, 0.9 ] as const, apart: 2, slope: 0.6 };
// the coconut crabs' dens: the share of trunks, how far out from the trunk's room a den sits (m),
// the tries round a trunk; at a bank's foot: the lattice (m), the share of its cells, the tries a
// cell, the sand's share there, the least the land must rise over `run` m behind (m); the least
// over DRY a den lies (m), the steepest slope at it, the least apart (m), and from a burrow or a
// hermit crab's home
// the lobsters' dens: the habitat's lattice (m), how far outside a reef body's outline (m: from,
// to), the shallowest and deepest (m, the land's height), the least the ground rises within `run`
// metres up from the den (m), the least apart (m)
const REEF_DEN = { cell: 6, inside: [ - 1, 0.3 ] as const, depth: [ - 1.2, - 14 ] as const, rise: 0.4, run: 1, apart: 6 };
const SALT_REEF = 0x6b59;
const DEN = { trunk: 0.3, out: 0.3, tries: 6, cell: 10, chance: 0.5, cellTries: 12, sand: [ 0.02, 0.6 ] as const, rise: 0.35, run: 1.5, above: 0.1, slope: 0.6, apart: 7, small: 1.5 };
// the hashes' salts
const SALT_BURROW = 0x6b11, SALT_FOOT = 0x6b23, SALT_EDGE = 0x6b37, SALT_TRUNK = 0x6b41, SALT_BANK = 0x6b53;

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

	const B = BURROW, out: Burrow[] = [], kept = new Kept( B.apart ), { box } = land, feet = land.trunks.filter( ( t ) => t.beach );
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
		if ( feet.some( ( p ) => Math.hypot( p.x - x, p.z - z ) < B.foot ) ) continue;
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
	// round the beach trunks' feet, each by its own hash
	for ( const p of land.trunks ) {

		if ( ! p.beach ) continue;
		const rng = stream( Math.round( p.x * 16 ), Math.round( p.z * 16 ), SALT_FOOT );
		if ( rng() > H.foot ) continue;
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

/** The coconut crabs' dens on `land` (the header), clear of the small crabs' homes. */
export function placeDens( land: ShoreLand, burrows: readonly Burrow[], homes: readonly HermitHome[] ): Den[] {

	const D = DEN, out: Den[] = [], kept = new Kept( D.apart ), small = new Kept( D.small );
	for ( const b of burrows ) small.add( b.x, b.z );
	for ( const h of homes ) small.add( h.x, h.z );
	const fits = ( x: number, z: number ) => land.heightAt( x, z ) >= DRY + D.above && land.shoreAt( x, z ) < 0 && land.shoreAt( x, z ) > - LAND_REACH
		&& slopeAt( land, x, z ) <= D.slope && kept.clear( x, z ) && small.clear( x, z );
	const keep = ( x: number, z: number, yaw: number, seed: number, under: Den[ 'under' ] ) => {

		kept.add( x, z );
		out.push( { x, z, yaw, seed, under } );

	};
	// under the trunks, each by its own hash, opening away from it; the lowest draws first, so that
	// which of two close trunks has the den is theirs alone, not the order the plants are listed in
	const chosen = land.trunks.map( ( t ) => {

		const rng = stream( Math.round( t.x * 16 ), Math.round( t.z * 16 ), SALT_TRUNK );
		return { t, rng, draw: rng() };

	} ).filter( ( { draw } ) => draw <= D.trunk ).sort( ( a, b ) => a.draw - b.draw );
	for ( const { t, rng } of chosen ) {

		for ( let k = 0; k < D.tries; k ++ ) {

			const a = rng() * Math.PI * 2, r = t.r + D.out;
			const x = t.x + Math.sin( a ) * r, z = t.z + Math.cos( a ) * r;
			if ( fits( x, z ) ) { keep( x, z, a, rng(), 'trunk' ); break; }

		}

	}
	// at a bank's foot, where the sand ends against it, opening down the land
	const { box } = land, h = land.heightAt;
	for ( let j = Math.floor( box.z0 / D.cell ); j * D.cell < box.z1; j ++ ) for ( let i = Math.floor( box.x0 / D.cell ); i * D.cell < box.x1; i ++ ) {

		const rng = stream( i, j, SALT_BANK );
		if ( rng() > D.chance ) continue;
		for ( let k = 0; k < D.cellTries; k ++ ) {

			const x = ( i + rng() ) * D.cell, z = ( j + rng() ) * D.cell, sand = land.sandAt( x, z );
			if ( sand < D.sand[ 0 ] || sand > D.sand[ 1 ] || ! fits( x, z ) ) continue;
			// (the way down, and the bank rising behind)
			const e = 0.5, gx = h( x - e, z ) - h( x + e, z ), gz = h( x, z - e ) - h( x, z + e ), l = Math.hypot( gx, gz );
			if ( l < 1e-4 ) continue;
			const bx = x - gx / l * D.run, bz = z - gz / l * D.run;
			if ( h( bx, bz ) - h( x, z ) < D.rise ) continue;
			keep( x, z, Math.atan2( gx, gz ), rng(), 'bank' );
			break;

		}

	}
	return out;

}

/** The lobsters' dens at the reef's foot (the header), in the lattice's hashed order. */
export function placeReefDens( land: ShoreLand, reef: ReefFloor ): Den[] {

	const D = REEF_DEN, out: Den[] = [], kept = new Kept( D.apart );
	const fits = ( x: number, z: number ) => {

		const inside = reef.reefInside( x, z ), y = land.heightAt( x, z );
		return inside >= D.inside[ 0 ] && inside <= D.inside[ 1 ] && y <= D.depth[ 0 ] && y >= D.depth[ 1 ];

	};
	for ( const c of reef.candidates( D.cell, SALT_REEF, fits ) ) {

		if ( ! kept.clear( c.x, c.z ) ) continue;
		// (down the ground, away from the wall rising behind)
		const e = 0.3, h = land.heightAt, gx = h( c.x - e, c.z ) - h( c.x + e, c.z ), gz = h( c.x, c.z - e ) - h( c.x, c.z + e ), l = Math.hypot( gx, gz );
		if ( l < 1e-4 || h( c.x - gx / l * D.run, c.z - gz / l * D.run ) - h( c.x, c.z ) < D.rise ) continue;
		kept.add( c.x, c.z );
		out.push( { x: c.x, z: c.z, yaw: Math.atan2( gx, gz ), seed: c.seed / 4294967296, under: 'reef' } );

	}
	return out;

}
