import { fbm2, hash3i, mulberry32, smoothstep } from '../../render/data.ts';
import type { WorldData } from '../world/types.ts';
import { SEA_HALF } from '../world/Seabed.ts';
import { SWELL_HEADING } from '../look/Swell.ts';
import { SeaHabitat } from './SeaHabitat.ts';

// The sea's ecology: the conditions its life lives by, and where each kind of it can be.
//
// The sea's life is laid out from one model of its ecology, in three layers, so a kind's place
// follows from the sea's conditions and not from thresholds of its own:
//   - the conditions at a point (`at`): the floor's depth, the seagrass and the swell's motion at
//     the bed (`wave`)
//   - the structures the life settles on and shelters round: the stones and the reef's ground the
//     floor's zones make (SeaHabitat.ts), and on the sand between the reef's features the rubble's
//     outcrops (`outcrops`): low mounds of rock and coral rubble, each one to four metres across and
//     under a metre high, in fields on the upper slope's sand, the terraces and the lower slope
//   - each kind's share where it can grow (FloorLife.ts and SeaLife.ts read the conditions: a
//     settler's kind by its depth, slope and the swell at the bed)
// Every value is a closed-form function of the land (WorldData), world position and fixed seeds,
// and nothing is placed by hand (counts follow the area the conditions hold over).
//
// The swell at the bed. Wave energy sorts a reef's life: the exposed shallows hold the low, sturdy
// colonies and the algae, the corals with fine branches and the soft corals the more sheltered (a
// coral's colony breaks where the water moves hardest), and the seagrass keeps to the sheltered
// sand. The measure here is the swell's orbital velocity at the bed relative to its velocity at
// WAVE_REF_DEPTH, times the coast's exposure: linear wave theory's bed velocity, a / sinh( k h ), for
// a wave of period SWELL_PERIOD (the wavenumber from Eckart's approximation to the dispersion
// relation, within 5 % of it), and the exposure the coast's own (the sea cliff's share of the coast
// near by, which the floor's reef reads too: SeaHabitat.ts `exposure`). The swell's heading is the prevailing one
// (look/Swell.ts SWELL_HEADING), which no weather turns; its height is left out (the measure is
// relative), so the layout is the same in every weather.

// the reference swell's period (s) and the depth (m) its bed velocity is measured against
const SWELL_PERIOD = 8, WAVE_REF_DEPTH = 1.6;
const G = 9.81;
// The rubble's outcrops: one candidate per OUTCROP_CELL square, taken with the outcrop field's
// chance (at most OUTCROP_COVER) times the rubble's ground (SeaHabitat.ts `rubbleGround`), from
// OUTCROP_FROM metres off the coast, at OUTCROP_DEPTH; each OUTCROP_SIZE metres across.
export const OUTCROP_CELL = 5;
const OUTCROP_COVER = 0.4, OUTCROP_FROM = 16;
const OUTCROP_DEPTH = [ 5, 18 ] as const;
export const OUTCROP_SIZE = [ 1.4, 3.6 ] as const;

/** An outcrop of the floor: its centre on the floor, its size across (m), its turn and seed. */
export interface Outcrop { x: number; z: number; floor: number; size: number; yaw: number; seed: number }

/** The conditions at a point. */
export interface Conditions { depth: number; wave: number; grass: number }

const TAU = Math.PI * 2;

// the wavenumber (1/m) of the reference swell at depth h (Eckart 1952)
function wavenumber( h: number ): number {

	const w2 = ( TAU / SWELL_PERIOD ) ** 2;
	return w2 / G / Math.sqrt( Math.tanh( w2 * h / G ) );

}
const REF_BED = Math.sinh( wavenumber( WAVE_REF_DEPTH ) * WAVE_REF_DEPTH );

/** The swell's orbital velocity at the bed at depth `h` (m), relative to WAVE_REF_DEPTH's (0 .. 1). */
export function bedMotion( h: number ): number {

	if ( h <= WAVE_REF_DEPTH ) return 1;
	return REF_BED / Math.sinh( wavenumber( h ) * h );

}

/** The half extent (m) of the square round the world's centre the life is laid out in: the sea
 * grid's (Seabed.ts SEA_HALF). */
export const ECOLOGY_HALF = SEA_HALF;

/** The sea's ecology over a land (see the header): the habitat's fields (SeaHabitat.ts), and the
 * swell at the bed and the rubble's outcrops. */
export class SeaEcology extends SeaHabitat {

	/** the swell's travel direction ( x, z ), a unit vector: away from where it comes from
	 * (look/Swell.ts SWELL_HEADING) */
	readonly swell = { x: - Math.cos( SWELL_HEADING * Math.PI / 180 ), z: - Math.sin( SWELL_HEADING * Math.PI / 180 ) };
	/** the outcrops, in a hash's order */
	readonly outcrops: Outcrop[] = [];
	// the outcrops by OUTCROP_GRID square
	private readonly grid = new Map<number, Outcrop[]>();

	constructor( data: WorldData ) {

		super( data );
		layOutcrops( this, this.outcrops );
		for ( const o of this.outcrops ) {

			const k = gridKey( Math.floor( o.x / OUTCROP_GRID ), Math.floor( o.z / OUTCROP_GRID ) );
			let list = this.grid.get( k );
			if ( ! list ) this.grid.set( k, list = [] );
			list.push( o );

		}

	}

	/** The swell's motion at the bed at ( x, z ), on a floor `depth` deep (0 .. 1): the coast's
	 * exposure times the bed velocity's share (the header). */
	wave( x: number, z: number, depth: number ): number {

		return this.exposure( x, z ) * bedMotion( depth );

	}

	/** The conditions at ( x, z ). */
	at( x: number, z: number ): Conditions {

		const depth = - this.floor( x, z );
		return { depth, wave: this.wave( x, z, depth ), grass: this.grass( x, z ) };

	}

	/** Whether ( x, z ) lies `gap` metres or more outside every outcrop's footprint (its size across
	 * taken as a circle). */
	offOutcrops( x: number, z: number, gap: number ): boolean {

		const i0 = Math.floor( x / OUTCROP_GRID ), j0 = Math.floor( z / OUTCROP_GRID );
		for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

			for ( const o of this.grid.get( gridKey( i, j ) ) ?? [] ) if ( Math.hypot( o.x - x, o.z - z ) < o.size / 2 + gap ) return false;

		}
		return true;

	}

}

// the outcrops' lookup squares (m): larger than an outcrop and the gaps asked of it
const OUTCROP_GRID = 8;
const gridKey = ( i: number, j: number ) => ( i + 4096 ) * 8192 + j + 4096;

// The outcrop field's chance at ( x, z ): fields of outcrops a few tens of metres across with bare
// sand between, a fixed-seed field of world position.
function outcropField( x: number, z: number ): number {

	return OUTCROP_COVER * smoothstep( 0.02, 0.24, fbm2( x * 0.024 - 6.1, z * 0.024 + 2.7, 3 ) );

}

// the outcrops: a candidate per OUTCROP_CELL square of the laid-out square, taken with the field's
// chance times the rubble's ground, where the floor is at OUTCROP_DEPTH, off the coast and clear of
// the stones
function layOutcrops( H: SeaHabitat, out: Outcrop[] ): void {

	const n = Math.ceil( ECOLOGY_HALF / OUTCROP_CELL );
	const found: ( Outcrop & { key: number } )[] = [];
	for ( let j = - n; j < n; j ++ ) {

		for ( let i = - n; i < n; i ++ ) {

			const rng = mulberry32( Math.floor( hash3i( i, j, 0x0c70 ) * 4294967296 ) );
			const x = ( i + 0.2 + 0.6 * rng() ) * OUTCROP_CELL, z = ( j + 0.2 + 0.6 * rng() ) * OUTCROP_CELL;
			const chance = outcropField( x, z ) * H.rubbleGround( x, z );
			if ( chance <= 0 || rng() > chance ) continue;
			if ( H.coast( x, z ) < OUTCROP_FROM ) continue;
			const floor = H.floor( x, z );
			if ( - floor < OUTCROP_DEPTH[ 0 ] || - floor > OUTCROP_DEPTH[ 1 ] ) continue;
			const size = OUTCROP_SIZE[ 0 ] + ( OUTCROP_SIZE[ 1 ] - OUTCROP_SIZE[ 0 ] ) * rng() ** 1.6;
			if ( ! H.offStones( x, z, size * 0.6 ) ) continue;
			found.push( { x, z, floor, size, yaw: rng() * TAU, seed: rng(), key: rng() } );

		}

	}
	found.sort( ( a, b ) => a.key - b.key );
	for ( const { key: _key, ...o } of found ) out.push( o );

}
