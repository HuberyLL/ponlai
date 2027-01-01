// Deterministic JS noise for the world generator (runs in the mesh worker).
//   noise3( x, y, z )      improved Perlin, ~[-1, 1]
//   fbm2( x, y, oct )      fractal sum, ~[-1, 1]
//   hash2i / hash3i        integer hashes to [0, 1)
//   mulberry32( seed )     small seeded RNG

export type Rng = () => number;

/** A number from a name. */
export function seedOf( name: string ): number {

	let h = 0x811C9DC5;
	for ( let i = 0; i < name.length; i ++ ) h = Math.imul( h ^ name.charCodeAt( i ), 0x01000193 );
	h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
	return ( h ^ ( h >>> 13 ) ) >>> 0;

}

export function mulberry32( seed: number ): Rng {

	let a = seed >>> 0;
	return function () {

		a = ( a + 0x6D2B79F5 ) >>> 0;
		let t = a;
		t = Math.imul( t ^ ( t >>> 15 ), t | 1 );
		t ^= t + Math.imul( t ^ ( t >>> 7 ), t | 61 );
		return ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296;

	};

}

const P = new Uint8Array( 512 );
{

	const rng = mulberry32( 0x5eed );
	const p = Array.from( { length: 256 }, ( _, i ) => i );
	for ( let i = 255; i > 0; i -- ) {

		const j = Math.floor( rng() * ( i + 1 ) );
		[ p[ i ], p[ j ] ] = [ p[ j ], p[ i ] ];

	}

	for ( let i = 0; i < 512; i ++ ) P[ i ] = p[ i & 255 ];

}

const fade = ( t: number ) => t * t * t * ( t * ( t * 6 - 15 ) + 10 );

// The gradient of each entry of P, three factors an entry: the sixteen directions of improved Perlin
// noise ( plus or minus one along two of the axes, none along the third ). Read from a table, a
// corner costs three products; chosen by tests on the hash, its branches fall at random and cost
// several times that, and the noise is most of what generating a world takes.
const DIRECTIONS = [
	[ 1, 1, 0 ], [ - 1, 1, 0 ], [ 1, - 1, 0 ], [ - 1, - 1, 0 ], [ 1, 0, 1 ], [ - 1, 0, 1 ], [ 1, 0, - 1 ], [ - 1, 0, - 1 ],
	[ 0, 1, 1 ], [ 0, - 1, 1 ], [ 0, 1, - 1 ], [ 0, - 1, - 1 ], [ 1, 1, 0 ], [ 0, - 1, 1 ], [ - 1, 1, 0 ], [ 0, - 1, - 1 ],
];
const G = new Float64Array( 3 * P.length );
P.forEach( ( p, i ) => G.set( DIRECTIONS[ p & 15 ], 3 * i ) );

export function noise3( x: number, y: number, z: number ): number {

	const xi = Math.floor( x ), yi = Math.floor( y ), zi = Math.floor( z );
	const X = xi & 255, Y = yi & 255, Z = zi & 255;
	x -= xi; y -= yi; z -= zi;
	const u = fade( x ), v = fade( y ), w = fade( z );
	// (each corner's place in G; the corner above it is the next entry)
	const A = P[ X ] + Y, AA = 3 * ( P[ A ] + Z ), AB = 3 * ( P[ A + 1 ] + Z );
	const B = P[ X + 1 ] + Y, BA = 3 * ( P[ B ] + Z ), BB = 3 * ( P[ B + 1 ] + Z );
	const x1 = x - 1, y1 = y - 1, z1 = z - 1;
	const gAA = G[ AA ] * x + G[ AA + 1 ] * y + G[ AA + 2 ] * z, gBA = G[ BA ] * x1 + G[ BA + 1 ] * y + G[ BA + 2 ] * z;
	const gAB = G[ AB ] * x + G[ AB + 1 ] * y1 + G[ AB + 2 ] * z, gBB = G[ BB ] * x1 + G[ BB + 1 ] * y1 + G[ BB + 2 ] * z;
	const gAA1 = G[ AA + 3 ] * x + G[ AA + 4 ] * y + G[ AA + 5 ] * z1, gBA1 = G[ BA + 3 ] * x1 + G[ BA + 4 ] * y + G[ BA + 5 ] * z1;
	const gAB1 = G[ AB + 3 ] * x + G[ AB + 4 ] * y1 + G[ AB + 5 ] * z1, gBB1 = G[ BB + 3 ] * x1 + G[ BB + 4 ] * y1 + G[ BB + 5 ] * z1;
	const l1 = gAA + u * ( gBA - gAA );
	const l2 = gAB + u * ( gBB - gAB );
	const l3 = gAA1 + u * ( gBA1 - gAA1 );
	const l4 = gAB1 + u * ( gBB1 - gAB1 );
	const m1 = l1 + v * ( l2 - l1 );
	const m2 = l3 + v * ( l4 - l3 );
	return m1 + w * ( m2 - m1 );

}

function fbm3( x: number, y: number, z: number, oct = 4 ): number {

	let s = 0, a = 0.5, n = 0;
	for ( let i = 0; i < oct; i ++ ) {

		s += a * noise3( x, y, z );
		n += a;
		x = x * 2.03 + 17.1; y = y * 2.03 + 3.7; z = z * 2.03 + 9.2;
		a *= 0.5;

	}

	return s / n;

}

export function fbm2( x: number, y: number, oct = 4 ): number {

	return fbm3( x, y, 0.37, oct );

}

function hash2i( i: number, j: number ): number {

	let h = Math.imul( i | 0, 374761393 ) + Math.imul( j | 0, 668265263 );
	h = Math.imul( h ^ ( h >>> 13 ), 1274126177 );
	return ( ( h ^ ( h >>> 16 ) ) >>> 0 ) / 4294967296;

}

export function hash3i( i: number, j: number, k: number ): number {

	return hash2i( i + Math.imul( k | 0, 1013 ), j - Math.imul( k | 0, 7919 ) );

}

export const smoothstep = ( a: number, b: number, x: number ): number => {

	const t = Math.min( Math.max( ( x - a ) / ( b - a ), 0 ), 1 );
	return t * t * ( 3 - 2 * t );

};

// polynomial smooth max
export function smax( a: number, b: number, k: number ): number {

	const h = Math.max( k - Math.abs( a - b ), 0 ) / k;
	return Math.max( a, b ) + h * h * k * 0.25;

}
