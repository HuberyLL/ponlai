// What weather does to a rock's faces: how far each point of them stands back or out, metres.
//
// It adds to the distance from the worn blocks (Rock.ts). A face of rock is flat with few, sharp marks:
// thin sheets gone in patches that end in long low steps, dishes with a ridge between them where it was
// struck, soft layers eaten back, and only a little roughness of every size. Waves as high in one place
// as in the next make clay of it. All of it reads the point alone, so a window of the rock fits its
// neighbour.
import { noise3, smoothstep } from '../util/noise.ts';
import { chance } from './Mass.ts';

export interface ReliefNumbers {
	/** the layers inside a bed: their mean thickness and how far the soft ones are eaten back, metres,
	 * and the length over which that comes and goes */
	layers?: { size: number; depth: number; length: number };
	/** thin sheets gone in patches: the patches' length, the length of the straight pieces of their edges and a
	 * sheet's thickness, metres, the share of the face that has lost one, and how much of it a worn face shows */
	sheets?: readonly { length: number; piece: number; high: number; share: number; worn: number }[];
	/** shallow dishes with a ridge between them: their width and depth, metres, and what is left of it on a worn face */
	dishes?: readonly { size: number; deep: number; worn: number }[];
	/** round holes: the mean spacing of their places, the least and largest radius, how deep against the
	 * radius, metres, and the share of places that have one */
	pits?: readonly { every: number; radius: readonly [ number, number ]; deep: number; share: number; crowd: number }[];
	/** rills the rain has cut down steep faces: how far apart, how long each runs, how deep, metres, and the
	 * length over which they come and go */
	flutes?: { width: number; run: number; deep: number; length: number };
	/** roughness at every size below: the longest wave and its height, metres, how fast the height falls with
	 * the length (1: as fast as the length), and the shortest wave */
	grain?: { length: number; high: number; fall: number; least: number };
}

/** The most it can move a face, metres. */
export function reliefReach( n: ReliefNumbers ): number {

	let d = ( n.layers?.depth ?? 0 ) + ( n.flutes?.deep ?? 0 );
	for ( const a of n.sheets ?? [] ) d += 2 * a.high;
	for ( const a of n.dishes ?? [] ) d += a.deep;
	for ( const p of n.pits ?? [] ) d += p.radius[ 1 ] * p.deep;
	return d + ( n.grain ? n.grain.high * 2 : 0 );

}

/** How hard the layer at the height `w` in the bed is, 0 to 1: a row of layers of uneven thickness, their
 * edges a little soft. */
export function hardness( w: number, size: number, seed: number ): number {

	const u = w / size, i = Math.floor( u ), f = u - i;
	const a = chance( seed, i ), b = chance( seed, i + 1 );
	const v = u * 0.37 + 11.3, j = Math.floor( v ), g = v - j;
	const c = chance( seed ^ 0x33, j ), d = chance( seed ^ 0x33, j + 1 );
	return 0.6 * ( a + ( b - a ) * smoothstep( 0.7, 1, f ) ) + 0.4 * ( c + ( d - c ) * smoothstep( 0.6, 1, g ) );

}

/** Outward is above 0, so what weather takes away is below it. `w` is the point's height across the beds;
 * `voxel` the cell of the lattice it is read on, which shows no wave shorter than two and a half of itself; `worn` how worn the
 * face is, 0 to 1: a fresh break is rougher. */
export function relief( n: ReliefNumbers, seed: number, x: number, y: number, z: number, w: number, voxel: number, worn: number ): number {

	let d = 0;
	const s = chance( seed, 91 ) * 200;
	if ( n.layers ) {

		const { size, depth, length } = n.layers, here = smoothstep( - 0.25, 0.45, noise3( x / length + s, y / length * 1.7, z / length - s ) );
		if ( here > 0 ) d -= depth * here * ( 1 - hardness( w, size, seed ) );

	}
	if ( n.sheets ) for ( let k = 0; k < n.sheets.length; k ++ ) {

		const { length, piece, high, share, worn: left } = n.sheets[ k ], o = s + k * 31.7;
		nearest( x / piece, y / piece, z / piece, seed + 311 + k * 977 );
		// (whole pieces are gone or stand, by a slow wave read at their middle: so the patches have corners)
		const v = noise3( MIDDLE[ 0 ] * piece / length + o, MIDDLE[ 1 ] * piece / length - o, MIDDLE[ 2 ] * piece / length + o ) + ( share * 2 - 1 ) * 0.6;
		if ( v > 0 ) d -= high * ( 1 - worn + left * worn ) * ( v > 0.32 ? 2 : 1 );

	}
	if ( n.dishes ) for ( let k = 0; k < n.dishes.length; k ++ ) {

		const { size, deep, worn: left } = n.dishes[ k ];
		d -= deep * ( 1 - worn + left * worn ) * ( 0.6 - nearest( x / size, y / size, z / size, seed + k * 977 ) );

	}
	if ( n.pits ) for ( let k = 0; k < n.pits.length; k ++ ) {

		const p = n.pits[ k ], here = p.crowd > 0 ? smoothstep( - 0.1, 0.35, noise3( x / p.crowd - s, y / p.crowd + s, z / p.crowd + k * 7.7 ) ) : 1;
		if ( here > 0 ) d -= pit( x / p.every, y / p.every, z / p.every, seed + 131 + k * 53, p.radius[ 0 ] / p.every, p.radius[ 1 ] / p.every, p.share * here ) * p.every * p.deep;

	}
	if ( n.flutes ) {

		// (long down the face, so on a level one they run out into nothing: there the noise along y is flat)
		const { width, run, deep, length } = n.flutes, here = smoothstep( - 0.2, 0.4, noise3( x / length - s, y / length, z / length + s ) );
		if ( here > 0 ) {

			const bend = 0.6 * noise3( x / width / 5, y / run * 2 + s, z / width / 5 ), r = noise3( x / width + bend, y / run, z / width - bend ) + 0.5 * noise3( x / width * 2.3 + 7.1, y / run * 1.7, z / width * 2.3 );
			d -= deep * here * smoothstep( 0.05, 0.6, r );

		}

	}
	if ( n.grain ) {

		const { length, high, fall, least } = n.grain, end = Math.max( least, 2.5 * voxel );
		for ( let l = length, k = 0; l >= end; l /= 2.13, k ++ ) d += noise3( x / l + s, y / l - s * 0.7, z / l + k * 13.7 ) * high * ( 1.3 - 0.6 * worn ) * ( l / length ) ** fall;

	}
	return d;

}

const MIDDLE = new Float64Array( 3 );

// The nearest of scattered points: its place in MIDDLE. Returns how far up the side of the dish round it the point
// lies: 0 in its middle, about 1 at the highest of the ridges between two.
function nearest( x: number, y: number, z: number, seed: number ): number {

	const i = Math.floor( x ), j = Math.floor( y ), k = Math.floor( z );
	let best = Infinity;
	for ( let c = k - 1; c <= k + 1; c ++ ) for ( let b = j - 1; b <= j + 1; b ++ ) for ( let a = i - 1; a <= i + 1; a ++ ) {

		let h = Math.imul( a, 374761393 ) ^ Math.imul( b, 668265263 ) ^ Math.imul( c, 1440662683 ) ^ seed;
		h = Math.imul( h ^ ( h >>> 13 ), 1274126177 );
		h ^= h >>> 16;
		const X = a + ( h & 1023 ) / 1023, Y = b + ( ( h >>> 10 ) & 1023 ) / 1023, Z = c + ( ( h >>> 20 ) & 1023 ) / 1023, d = ( X - x ) ** 2 + ( Y - y ) ** 2 + ( Z - z ) ** 2 + 0.4 * chance( h, 4 );
		if ( d < best ) {

			best = d;
			MIDDLE[ 0 ] = X;
			MIDDLE[ 1 ] = Y;
			MIDDLE[ 2 ] = Z;

		}

	}
	return best;

}

// Round holes at scattered points: how deep the point lies in the deepest of them, in units of the
// spacing. Small ones are many, large ones few.
function pit( x: number, y: number, z: number, seed: number, least: number, most: number, share: number ): number {

	const i = Math.floor( x ), j = Math.floor( y ), k = Math.floor( z );
	let deep = 0;
	for ( let c = k - 1; c <= k + 1; c ++ ) for ( let b = j - 1; b <= j + 1; b ++ ) for ( let a = i - 1; a <= i + 1; a ++ ) {

		let h = Math.imul( a, 374761393 ) ^ Math.imul( b, 668265263 ) ^ Math.imul( c, 1440662683 ) ^ seed;
		h = Math.imul( h ^ ( h >>> 13 ), 1274126177 );
		h ^= h >>> 16;
		if ( chance( h, 5 ) >= share ) continue;
		const r = least + ( most - least ) * chance( h, 6 ) ** 3;
		const dx = a + ( h & 1023 ) / 1023 - x, dy = b + ( ( h >>> 10 ) & 1023 ) / 1023 - y, dz = c + ( ( h >>> 20 ) & 1023 ) / 1023 - z, d = ( dx * dx + dy * dy + dz * dz ) / ( r * r );
		if ( d < 1 ) deep = Math.max( deep, r * Math.sqrt( 1 - d ) );

	}
	return deep;

}
