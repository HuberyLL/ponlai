// What weather does to a rock's faces: how far each point of them stands back or out, metres.
//
// It adds to the distance from the worn blocks (Rock.ts). A face of rock is flat with few, sharp marks:
// thin sheets gone in patches that end in long low steps, dishes with a ridge between them where it was
// struck, soft layers eaten back, and only a little roughness of every size. Waves as high in one place
// as in the next make clay of it. All of it reads the point alone, so a window of the rock fits its
// neighbour.
import { noise3, smoothstep } from '../util/noise.ts';
import { chance } from './Mass.ts';

/** Sheets that part from a face: the length of the patches they are gone in, that of the straight pieces of their edges and
 * their thickness, metres, and the share of the face that has lost one. Then the pieces: how much taller than wide, how far
 * their long edges lean sideways for each metre up, how ragged their edges are (1 without it), and how steeply each one's
 * face leans its own way, most of them out at the low end: a cliff's slabs. */
export interface Sheet {
	length: number;
	piece: number;
	high: number;
	share: number;
	tall?: number;
	slant?: number;
	ragged?: number;
	lean?: number;
}

export interface ReliefNumbers {
	/** the layers inside a bed: their mean thickness and how far the soft ones are eaten back, metres,
	 * and the length over which that comes and goes */
	layers?: { size: number; depth: number; length: number };
	/** sheets gone in patches; `worn` is how much of them a worn face shows */
	sheets?: readonly ( Sheet & { worn: number } )[];
	/** the little faces a break leaves, each nearly flat and leaning its own way, with a ridge between two: their width,
	 * how deep they are below the ridges, metres (below 0 they swell out instead, lobes with a crease between two), what is
	 * left of it on a worn face, how much taller than wide they are, and the length of the patches they come in, metres (all
	 * over without it) */
	dishes?: readonly { size: number; deep: number; worn: number; tall?: number; patch?: number }[];
	/** round holes: the mean spacing of their places, the least and largest radius, how deep against the
	 * radius, metres, and the share of places that have one */
	pits?: readonly { every: number; radius: readonly [ number, number ]; deep: number; share: number; crowd: number }[];
	/** rills the rain has cut down steep faces: how far apart, how long each runs, how deep, metres, and the
	 * length over which they come and go */
	flutes?: { width: number; run: number; deep: number; length: number };
	/** the ripples waves or wind draw in sand: how far apart two crests are and how high they stand, metres, which way they
	 * march, radians from x, how much that and their spacing wander, the length of the patches they come in, metres, and how
	 * much of the sand has them, 0 to 1 */
	ripples?: { length: number; high: number; way: number; wander: number; patch: number; share: number };
	/** roughness at every size below: the longest wave and its height, metres, how fast the height falls with
	 * the length (1: as fast as the length), and the shortest wave */
	grain?: { length: number; high: number; fall: number; least: number };
}

/** The most a set of sheets can move a face, metres. */
export function sheetReach( n: readonly Sheet[] ): number {

	return n.reduce( ( d, a ) => d + ( a.share > 0 ? 3.3 * a.high : 0 ) + ( a.lean ?? 0 ) * a.piece * ( 0.8 + 0.6 * ( a.tall ?? 1 ) ), 0 );

}

/** The most it can move a face, metres. */
export function reliefReach( n: ReliefNumbers ): number {

	let d = ( n.layers?.depth ?? 0 ) + ( n.flutes?.deep ?? 0 ) + sheetReach( n.sheets ?? [] );
	for ( const a of n.dishes ?? [] ) d += Math.abs( a.deep ) * 1.5;
	for ( const p of n.pits ?? [] ) d += p.radius[ 1 ] * p.deep;
	return d + ( n.ripples?.high ?? 0 ) + ( n.grain ? n.grain.high * 2 : 0 );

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
 * face is, 0 to 1: a fresh break is rougher. `base` is the cell of the lattice that carries the steps too high for a finer one
 * to add. */
export function relief( n: ReliefNumbers, seed: number, x: number, y: number, z: number, w: number, voxel: number, worn: number, base = voxel ): number {

	let d = 0;
	const s = chance( seed, 91 ) * 200;
	if ( n.layers ) {

		const { size, depth, length } = n.layers, here = smoothstep( - 0.25, 0.45, noise3( x / length + s, y / length * 1.7, z / length - s ) );
		if ( here > 0 ) {

			// (a layer's edge is ragged: even ones run round a gentle rise like the lines of a map)
			const l = size * 6, rag = noise3( x / l - s, y / l, z / l + s ) + 0.6 * noise3( x / l * 2.7, y / l * 2.7 + s, z / l * 2.7 ) + 0.4 * noise3( x / l * 7.1 + s, y / l * 7.1, z / l * 7.1 );
			d -= depth * here * ( 1 - hardness( w + 0.9 * size * rag, size, seed ) );

		}

	}
	if ( n.sheets ) for ( let k = 0; k < n.sheets.length; k ++ ) {

		const a = n.sheets[ k ];
		sheet( a, k, seed, s, x, y, z );
		// (a step is as wide as the lattice can show: a sheer one would come out as a comb)
		const t = 0.5 + 0.5 * SHEET[ 2 ] / ( a.high > 0.3 * base ? base : voxel );
		d -= ( 1 - worn + a.worn * worn ) * ( t < 1 ? SHEET[ 1 ] + ( SHEET[ 0 ] - SHEET[ 1 ] ) * t : SHEET[ 0 ] );

	}
	if ( n.dishes ) for ( let k = 0; k < n.dishes.length; k ++ ) {

		const { size, deep, worn: left, tall = 1, patch } = n.dishes[ k ], here = ( 1 - worn ) * ( patch ? smoothstep( - 0.25, 0.4, noise3( x / patch - s, y / patch + k * 5.3, z / patch + s ) ) : 1 ) + left * worn;
		if ( here > 0 ) d -= deep * here * ( 0.35 - broken( x / size, y / size / tall, z / size, seed + k * 977 ) ) * 3;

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
	if ( n.ripples && n.ripples.length > 4 * voxel ) {

		const { high, patch, share } = n.ripples, here = smoothstep( - 0.4, 0.4, noise3( x / patch + s, 4.4, z / patch - s ) + ( share * 2 - 1 ) * 0.7 );
		if ( here > 0 ) d += high * here * ( 1 - worn ) * ripple( n.ripples, seed, s, x, z );

	}
	if ( n.grain ) {

		const { length, high, fall, least } = n.grain, end = Math.max( least, 2.5 * voxel );
		for ( let l = length, k = 0; l >= end; l /= 2.13, k ++ ) d += noise3( x / l + s, y / l - s * 0.7, z / l + k * 13.7 ) * high * ( 1.3 - 0.6 * worn ) * ( l / length ) ** fall;

	}
	return d;

}

/** The slabs of a cliff at a point: how far back the rock stands there, metres, then how far it does across the nearest
 * border of a slab, and how much of a cell `voxel` wide is on the point's own side of that. */
export function slabs( n: readonly Sheet[], seed: number, x: number, y: number, z: number, voxel: number, out: Float64Array ): void {

	const s = chance( seed, 91 ) * 200;
	let own = 0, step = 0, near = Infinity;
	for ( let k = 0; k < n.length; k ++ ) {

		sheet( n[ k ], k + 8, seed, s, x, y, z );
		own += SHEET[ 0 ];
		if ( SHEET[ 2 ] >= near ) continue;
		near = SHEET[ 2 ];
		step = SHEET[ 1 ] - SHEET[ 0 ];

	}
	out[ 0 ] = own;
	out[ 1 ] = own + step;
	out[ 2 ] = Math.min( 1, 0.5 + near / voxel );

}

// Ripples at a point, 1 on a crest and 0 in the trough: many short trains of waves, each running a little its own way and
// kept in step where it stands, added as turning arrows. The sum's angle is where in a wave the point lies ( phasor noise,
// Tricard and others 2019 ), so crests stay sharp and evenly high, wind, draw apart, and fork where the trains fall out of step.
function ripple( n: NonNullable<ReliefNumbers[ 'ripples' ]>, seed: number, s: number, x: number, z: number ): number {

	const { length, way, wander } = n, cell = 3.2 * length, I = Math.floor( x / cell ), J = Math.floor( z / cell ), cx = Math.cos( way ), cz = Math.sin( way );
	let re = 0, im = 0, sum = 0;
	for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) for ( let k = 0; k < 2; k ++ ) {

		const key = Math.imul( i, 374761393 ) ^ Math.imul( j, 668265263 ) ^ seed + k * 7919, X = ( i + chance( key, 1 ) ) * cell, Z = ( j + chance( key, 2 ) ) * cell, dx = x - X, dz = z - Z, w = 1 - ( dx * dx + dz * dz ) / ( cell * cell );
		if ( w <= 0 ) continue;
		const a = way + wander * ( 1.6 * noise3( X / length / 14 + s, 2.2, Z / length / 14 ) + 0.5 * ( chance( key, 3 ) - 0.5 ) ), f = 1 + 0.5 * wander * noise3( X / length / 11 - s, 5.1, Z / length / 11 );
		const t = 6.283185 * ( ( X * cx + Z * cz + f * ( dx * Math.cos( a ) + dz * Math.sin( a ) ) ) / length + 0.5 * wander * ( chance( key, 4 ) - 0.5 ) );
		re += w * w * Math.cos( t );
		im += w * w * Math.sin( t );
		sum += w * w;

	}
	if ( sum === 0 ) return 0;
	// (sharp on the crest, round in the trough, and low where two trains cancel out)
	return Math.min( 1, 1.6 * Math.hypot( re, im ) / sum ) * ( 1 - Math.abs( Math.sin( Math.atan2( im, re ) / 2 ) ) );

}

const SHEET = new Float64Array( 3 );

// The piece of a sheet a point lies in, in SHEET: how far back it stands, metres, how far the next one does, and how far off
// the border between the two is, metres.
function sheet( n: Sheet, k: number, seed: number, s: number, x: number, y: number, z: number ): void {

	const { length, piece, high, share, tall = 1, slant = 0, ragged = 1, lean = 0 } = n, o = s + k * 31.7;
	const X = ( x + slant * y ) / piece, Y = y / piece / tall, Z = ( z + 0.6 * slant * y ) / piece;
	// (a piece's edge is ragged, and more so in one place than in the next)
	const rag = ragged * ( 0.3 * noise3( X * 0.6 + o, Y * 0.6, Z * 0.6 ) + 0.22 ), f = 3.1, g = 8.06;
	const a = rag * ( noise3( X * f + o, Y * f, Z * f ) + 0.5 * noise3( X * g, Y * g + o, Z * g ) ), b = rag * ( noise3( X * f, Y * f + o, Z * f - o ) + 0.5 * noise3( X * g - o, Y * g, Z * g ) );
	nearest( X + a, Y + b, Z + a - b, seed + 311 + k * 977 );
	// (whole pieces are gone or stand, by a slow wave read at their middle: so the patches have corners. They are deep in
	// their middle only: one deep piece gone from a standing face is a hole)
	for ( let m = 0; m < 2; m ++ ) {

		const u = MIDDLE[ m * 3 ], v = MIDDLE[ m * 3 + 1 ], w = MIDDLE[ m * 3 + 2 ], key = Math.round( u * 1024 ) * 31 + Math.round( v * 1024 ) * 17 + Math.round( w * 1024 );
		const gone = share > 0 ? noise3( u * piece / length + o, v * piece / length - o, w * piece / length + o ) + ( share * 2 - 1 ) * 0.6 : 0;
		SHEET[ m ] = gone > 0 ? high * ( 0.35 + 1.3 * chance( key, 1 ) ) * Math.min( 2, 0.35 + 4 * gone ) : 0;
		if ( lean > 0 ) SHEET[ m ] += lean * piece * ( ( X - u ) * ( 2 * chance( key, 2 ) - 1 ) + ( Z - w ) * ( 2 * chance( key, 3 ) - 1 ) + ( Y - v ) * tall * ( 1.6 * chance( key, 4 ) - 0.4 ) );

	}
	SHEET[ 2 ] = MIDDLE[ 6 ] * piece;

}

const MIDDLE = new Float64Array( 7 );

// The nearest of scattered points and the one next to it, in MIDDLE, and then how far the border between the two is.
function nearest( x: number, y: number, z: number, seed: number ): void {

	const i = Math.floor( x ), j = Math.floor( y ), k = Math.floor( z );
	let best = Infinity, next = Infinity;
	for ( let c = k - 1; c <= k + 1; c ++ ) for ( let b = j - 1; b <= j + 1; b ++ ) for ( let a = i - 1; a <= i + 1; a ++ ) {

		let h = Math.imul( a, 374761393 ) ^ Math.imul( b, 668265263 ) ^ Math.imul( c, 1440662683 ) ^ seed;
		h = Math.imul( h ^ ( h >>> 13 ), 1274126177 );
		h ^= h >>> 16;
		const X = a + ( h & 1023 ) / 1023, Y = b + ( ( h >>> 10 ) & 1023 ) / 1023, Z = c + ( ( h >>> 20 ) & 1023 ) / 1023, d = ( X - x ) ** 2 + ( Y - y ) ** 2 + ( Z - z ) ** 2 + 0.4 * chance( h, 4 );
		if ( d >= next ) continue;
		const to = d < best ? 0 : 3;
		if ( to === 0 ) {

			MIDDLE.copyWithin( 3, 0, 3 );
			next = best;
			best = d;

		} else next = d;
		MIDDLE[ to ] = X;
		MIDDLE[ to + 1 ] = Y;
		MIDDLE[ to + 2 ] = Z;

	}
	MIDDLE[ 6 ] = ( next - best ) / 2 / ( Math.hypot( MIDDLE[ 0 ] - MIDDLE[ 3 ], MIDDLE[ 1 ] - MIDDLE[ 4 ], MIDDLE[ 2 ] - MIDDLE[ 5 ] ) || 1 );

}

const LEAN = 0.0006 * 512;

// The faces of a break: round each of scattered points a shallow dish, leant and set in or out by chance; where two
// meet, the lower one ends and leaves a ridge. About 0 in the middle, up to 1 on the highest ridges.
function broken( x: number, y: number, z: number, seed: number ): number {

	// (a dish is deepest up to LEAN off its point along each axis: those of four cells each way are asked for the lowest here, but
	// for the ones too far off to be it)
	const i = Math.floor( x ), j = Math.floor( y ), k = Math.floor( z ), i0 = Math.floor( x - 0.5 ) - 1, j0 = Math.floor( y - 0.5 ) - 1, k0 = Math.floor( z - 0.5 ) - 1;
	let low = Infinity;
	for ( let n = - 1; n < 64; n ++ ) {

		const a = n < 0 ? i : i0 + ( n & 3 ), b = n < 0 ? j : j0 + ( ( n >> 2 ) & 3 ), c = n < 0 ? k : k0 + ( n >> 4 );
		const X = Math.max( 0, a - LEAN - x, x - a - 1 - LEAN ), Y = Math.max( 0, b - LEAN - y, y - b - 1 - LEAN ), Z = Math.max( 0, c - LEAN - z, z - c - 1 - LEAN );
		if ( 0.5 * ( X * X + Y * Y + Z * Z ) - 1.5 * LEAN * LEAN >= low ) continue;
		let h = Math.imul( a, 374761393 ) ^ Math.imul( b, 668265263 ) ^ Math.imul( c, 1440662683 ) ^ seed;
		h = Math.imul( h ^ ( h >>> 13 ), 1274126177 );
		h ^= h >>> 16;
		const dx = x - a - ( h & 1023 ) / 1023, dy = y - b - ( ( h >>> 10 ) & 1023 ) / 1023, dz = z - c - ( ( h >>> 20 ) & 1023 ) / 1023;
		h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
		h ^= h >>> 13;
		const v = 0.5 * ( dx * dx + dy * dy + dz * dz ) + 0.0006 * ( ( ( h & 1023 ) - 512 ) * dx + ( ( ( h >>> 10 ) & 1023 ) - 512 ) * dy + ( ( ( h >>> 20 ) & 1023 ) - 512 ) * dz ) + 0.3 * chance( h, 3 );
		if ( v < low ) low = v;

	}
	return low;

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
