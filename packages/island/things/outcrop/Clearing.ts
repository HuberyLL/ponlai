import { noise3 } from '../../../render/data.ts';
import { makeRockSDF } from '../../world/Stones.ts';
import { range } from '../Planting.ts';
import { OUTCROPS, type Outcrop } from './Place.ts';

// The meadow worn round the outcrops' stones: how much grass grows there, and how tall.
//
// The page plants the meadow by it (world/GrassGround.ts `plantGrass`), after the island is generated:
// an edit here loads the page again but generates nothing. It follows where the stones were placed,
// whatever of them is left, so a gathered stone leaves the same worn ground.

/** Bare ground within `bare` m of a stone's foot, then over `worn` m (a small piece's to a block's of
 * 1 m and over) the grass thinning back in from `keep` of it, and from `short` of its height; the edge
 * broken by a low noise of `fray` m, so it never reads as a drawn line. */
export const CLEARING = { bare: 0.08, worn: [ 0.3, 0.7 ] as const, keep: 0.55, short: 0.45, fray: 0.1 };
// the rays a stone's foot's outline is measured along
const OUTLINE = 24;

/** How the meadow grows round the stones: the share of the grass kept at a point and its
 * height's factor, both 1 away from every stone. */
export interface GrassClearing {
	keep( x: number, z: number ): number;
	height( x: number, z: number ): number;
}

/** The clearing round `outcrops`' stones. */
export function outcropClearing( outcrops: readonly Outcrop[] ): GrassClearing {

	const C = CLEARING, cell = 4, rays = OUTLINE;
	// each stone's foot as an outline (its radius along `rays` rays, just over its lowest ground),
	// binned by a lattice of `cell` m over the ground it clears
	const bins = new Map<number, { x: number; z: number; radius: Float64Array; worn: number }[]>();
	const key = ( i: number, j: number ) => ( i + 4096 ) * 8192 + j + 4096;
	for ( const o of outcrops ) for ( const st of o.stones ) {

		const r = st.rock, sdf = makeRockSDF( r ), y = r.floor + 0.05, radius = new Float64Array( rays );
		for ( let k = 0; k < rays; k ++ ) {

			const ux = Math.cos( k / rays * Math.PI * 2 ), uz = Math.sin( k / rays * Math.PI * 2 );
			let lo = 0, hi = st.size;
			for ( let n = 0; n < 16; n ++ ) {

				const m = ( lo + hi ) / 2;
				if ( sdf( r.x + ux * m, y, r.z + uz * m ) < 0 ) lo = m; else hi = m;

			}
			radius[ k ] = lo;

		}
		const worn = range( C.worn, Math.min( 1, Math.max( 0, ( st.size - OUTCROPS.pieceSize[ 0 ] ) / ( 1 - OUTCROPS.pieceSize[ 0 ] ) ) ) );
		const reach = st.size + C.bare + worn + C.fray;
		for ( let j = Math.floor( ( st.z - reach ) / cell ); j <= Math.floor( ( st.z + reach ) / cell ); j ++ ) for ( let i = Math.floor( ( st.x - reach ) / cell ); i <= Math.floor( ( st.x + reach ) / cell ); i ++ ) {

			const k = key( i, j );
			if ( ! bins.has( k ) ) bins.set( k, [] );
			bins.get( k )!.push( { x: st.x, z: st.z, radius, worn } );

		}

	}
	// the distance (m) from ( x, z ) out past a stone's outline, along the ray from its middle
	const past = ( s: { x: number; z: number; radius: Float64Array }, x: number, z: number ) => {

		const dx = x - s.x, dz = z - s.z, f = ( Math.atan2( dz, dx ) / ( Math.PI * 2 ) + 1 ) % 1 * rays;
		const k = Math.floor( f ), t = f - k, r = s.radius[ k % rays ] * ( 1 - t ) + s.radius[ ( k + 1 ) % rays ] * t;
		return Math.hypot( dx, dz ) - r;

	};
	// the nearest stone's share of the worn band at ( x, z ) (0 on the bare ground, 1 beyond)
	const band = ( x: number, z: number ) => {

		const near = bins.get( key( Math.floor( x / cell ), Math.floor( z / cell ) ) );
		if ( ! near ) return 1;
		let t = 1;
		const fray = noise3( x * 1.7 + 3.1, 0.5, z * 1.7 - 8.3 ) * C.fray / 0.27;
		for ( const s of near ) t = Math.min( t, Math.max( 0, ( past( s, x, z ) + fray - C.bare ) / s.worn ) );
		return t;

	};
	const ease = ( t: number ) => t >= 1 ? 1 : t * t * ( 3 - 2 * t );
	return {
		keep: ( x, z ) => {

			const t = band( x, z );
			return t <= 0 ? 0 : C.keep + ( 1 - C.keep ) * ease( t );

		},
		height: ( x, z ) => C.short + ( 1 - C.short ) * ease( band( x, z ) ),
	};

}
