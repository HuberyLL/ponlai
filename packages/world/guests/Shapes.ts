// The shapes of what flies about when something happens: clods, stones, splinters, chips, feathers, leaves; what a camp fire burns: logs and
// glowing coals; and what an energy may be held by where a world has no other: a sword, and a plain figure as tall as a man. All of it is
// numbers. Each but the last two is about a metre across, the longest way along x and the thinnest along y.
import type { Vec } from '../../render/light/index.ts';

/** `half`: how far it goes from its middle along each axis. */
export interface Solid { at: Vec[]; faces: number[]; half: Vec }

/** What there is, and how each is painted ( pieces.wgsl reads the number of its place here ). */
export const NAMES = [ 'clods', 'stones', 'splinters', 'flakes', 'feathers', 'leaves', 'logs', 'coals', 'sword', 'figure' ] as const;
export type Name = typeof NAMES[ number ];

/** Chance numbers, the same ones at every start. */
function lots( seed: number ): ( from?: number, to?: number ) => number {

	let s = Math.imul( seed + 1, 2654435761 ) >>> 0;
	return ( from = 0, to = 1 ) => {

		s = ( Math.imul( s, 1664525 ) + 1013904223 ) >>> 0;
		let x = Math.imul( s ^ s >>> 16, 73244475 );
		x = Math.imul( x ^ x >>> 16, 73244475 );
		return from + ( to - from ) * ( ( x ^ x >>> 16 ) >>> 0 ) / 4294967296;

	};

}
const dot = ( a: Vec, b: Vec ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const unit = ( v: Vec ): Vec => { const l = Math.hypot( ...v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; };

/** A ball of triangles: an icosahedron, each side cut in four so many times. */
function ball( times: number ): { at: Vec[]; faces: number[] } {

	const t = ( 1 + Math.sqrt( 5 ) ) / 2, at = ( [ [ - 1, t, 0 ], [ 1, t, 0 ], [ - 1, - t, 0 ], [ 1, - t, 0 ], [ 0, - 1, t ], [ 0, 1, t ], [ 0, - 1, - t ], [ 0, 1, - t ], [ t, 0, - 1 ], [ t, 0, 1 ], [ - t, 0, - 1 ], [ - t, 0, 1 ] ] as Vec[] ).map( unit );
	let faces = [ 0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1 ];
	for ( let k = 0; k < times; k ++ ) {

		const mids = new Map<string, number>(), next: number[] = [], mid = ( a: number, b: number ): number => {

			const key = a < b ? `${ a } ${ b }` : `${ b } ${ a }`;
			if ( ! mids.has( key ) ) { mids.set( key, at.length ); at.push( unit( [ at[ a ][ 0 ] + at[ b ][ 0 ], at[ a ][ 1 ] + at[ b ][ 1 ], at[ a ][ 2 ] + at[ b ][ 2 ] ] ) ); }
			return mids.get( key )!;

		};
		for ( let f = 0; f < faces.length; f += 3 ) {

			const [ a, b, c ] = faces.slice( f, f + 3 ), x = mid( a, b ), y = mid( b, c ), z = mid( c, a );
			next.push( a, x, z, b, y, x, c, z, y, x, y, z );

		}
		faces = next;

	}
	return { at, faces };

}

/** An uneven field, - 1 to 1: a few waves that go every way. */
function lumps( seed: number, size: number ): ( p: Vec ) => number {

	const lot = lots( seed ), waves = Array.from( { length: 12 }, ( _, k ) => { const o = Math.floor( k / 3 ), s = size * 1.7 ** o; return { way: [ lot( - 1.7, 1.7 ) * s, lot( - 1.7, 1.7 ) * s, lot( - 1.7, 1.7 ) * s ] as Vec, from: lot( 0, 6.28 ), much: 1 / 1.6 ** o / 4.5 }; } );
	return ( p ) => waves.reduce( ( sum, { way, from, much } ) => sum + much * Math.sin( dot( p, way ) + from ), 0 );

}

/** A lump with flat sides where it broke: what is left of a ball inside a dozen planes. */
function broken( seed: number, sharp: number, rough: number ): { at: Vec[]; faces: number[] } {

	const { at, faces } = ball( 3 ), lot = lots( seed ), planes = Array.from( { length: 13 }, () => ( { n: unit( [ lot( - 1, 1 ), lot( - 1, 1 ), lot( - 1, 1 ) ] ), far: lot( 0.55, 1 ) } ) ), wide = [ lot( 0.7, 1.15 ), lot( 0.7, 1.15 ), lot( 0.7, 1.15 ) ], coarse = lumps( seed, 5 ), fine = lumps( seed + 99, 15 );
	return { faces, at: at.map( ( v ) => {

		const q = unit( [ v[ 0 ] * wide[ 0 ], v[ 1 ] * wide[ 1 ], v[ 2 ] * wide[ 2 ] ] ), far = planes.reduce( ( sum, { n, far } ) => { const c = dot( q, n ); return sum + ( c > 0.05 ? far / c : 9 ) ** - sharp; }, 0 ) ** ( - 1 / sharp ), more = rough * ( coarse( v ) + 0.5 * fine( v ) );
		return [ 0, 1, 2 ].map( ( a ) => q[ a ] * far + v[ a ] * more ) as unknown as Vec;

	} ) };

}

/** A long one, torn at both ends; `thick`: how high and how broad over how long. */
function splinter( seed: number, high: number, broad: number ): { at: Vec[]; faces: number[] } {

	const { at, faces } = ball( 3 ), lot = lots( seed ), power = lot( 1.5, 3 ), from = lot( 0, 6 ), bend = lot( - 0.05, 0.05 ), uneven = lumps( seed, 3 );
	return { faces, at: at.map( ( v ) => {

		const [ x, y, z ] = v, thin = Math.sqrt( Math.max( 1 - Math.abs( x ) ** power, 0 ) ), side = Math.max( Math.abs( y ), Math.abs( z ), 1e-9 ), off = 0.02 * Math.sin( x * 9 + from ) + 0.012 * uneven( [ x, 6 * y, 6 * z ] );
		return [ x, high * thin * y / side + off + bend * x * x, broad * thin * z / side + 0.6 * off ];

	} ) };

}

/** A chip that an axe throws: flat, split along the grain, thick where the blade came in and torn where it broke off. */
function flake( seed: number ): { at: Vec[]; faces: number[] } {

	const { at, faces } = ball( 3 ), lot = lots( seed ), w = lot( 0.36, 0.5 ), t = lot( 0.075, 0.12 ), slant = lot( - 0.5, 0.5 ), a = lot( 0, 6 ), b = lot( 0, 6 ), curl = lot( 0.05, 0.16 );
	return { faces, at: at.map( ( v ) => {

		const [ x, y, z ] = v.map( ( c ) => Math.sign( c ) * Math.abs( c ) ** 0.62 ), torn = Math.min( Math.max( ( x - 0.25 ) / 0.75, 0 ), 1 ) ** 2 * ( 0.3 * Math.sin( 5 * z + a ) + 0.22 * Math.sin( 13 * z + b ) );
		return [ x * ( 1 - 0.12 * z * slant ) + torn, y * t * ( 1 - 0.62 * x ) + curl * x * x, z * w * ( 1 - 0.22 * x + 0.1 * Math.sin( 3 * x + b ) ) ];

	} ) };

}

/** A blade that is bent along and across: a feather, narrow and downy at its foot, or a leaf. `wide`: half its width where it is widest, and where that is. */
function sheet( seed: number, wide: number, widest: number ): { at: Vec[]; faces: number[] } {

	const lot = lots( seed ), n = 20, m = 7, bend = lot( 0.12, 0.3 ), folds = lot( 0.1, 0.22 ), at: Vec[] = [], faces: number[] = [];
	for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < m; j ++ ) {

		const t = i / ( n - 1 ), s = 2 * j / ( m - 1 ) - 1, w = wide * Math.sqrt( Math.max( ( t / widest ) ** widest * ( ( 1 - t ) / ( 1 - widest ) ) ** ( 1 - widest ), 0 ) + 0.003 );
		at.push( [ t - 0.5, bend * ( t - 0.5 ) ** 2 + folds * s * s * w, s * w ] );
		if ( i && j ) { const k = i * m + j; faces.push( k - m - 1, k - m, k, k - m - 1, k, k - 1 ); }

	}
	return { at, faces };

}

/** A log: round, a little crooked, its bark cracked and its ends blunt. */
function log( seed: number ): { at: Vec[]; faces: number[] } {

	const lot = lots( seed ), n = 26, m = 20, at: Vec[] = [], faces: number[] = [], uneven = lumps( seed, 2.4 ), crook = lot( - 0.03, 0.03 ), from = lot( 0, 6 );
	for ( let i = 0; i < n; i ++ ) for ( let j = 0; j <= m; j ++ ) {

		// ( the first and the last ring close its ends )
		const t = Math.min( Math.max( ( i - 1 ) / ( n - 3 ), 0 ), 1 ), end = i === 0 || i === n - 1 ? 0.02 : 1, a = 2 * Math.PI * ( j % m ) / m, x = t - 0.5, r = 0.105 * end * ( 1 + 0.14 * uneven( [ 2.5 * x, Math.cos( a ), Math.sin( a ) ] ) + 0.05 * Math.abs( Math.sin( 7 * a + 4 * x + from ) ) );
		at.push( [ x, r * Math.cos( a ) + crook * Math.cos( 7 * x + from ), r * Math.sin( a ) ] );
		if ( i && j ) { const w = m + 1, k = i * w + j; faces.push( k - w - 1, k - w, k, k - w - 1, k, k - 1 ); }

	}
	return { at, faces };

}

/** A sword that points up from where it is held: its blade, the guard, and the hilt under the hand. How far along, how wide and how thick it is at each step. */
function sword(): { at: Vec[]; faces: number[] } {

	const steps = [ [ - 0.17, 0.004, 0.004 ], [ - 0.17, 0.018, 0.018 ], [ - 0.145, 0.018, 0.018 ], [ - 0.14, 0.011, 0.013 ], [ - 0.02, 0.012, 0.014 ], [ - 0.015, 0.055, 0.014 ], [ 0, 0.055, 0.014 ], [ 0.001, 0.0165, 0.004 ], [ 0.35, 0.0155, 0.0035 ], [ 0.68, 0.013, 0.003 ], [ 0.72, 0.008, 0.002 ], [ 0.74, 0.0003, 0.0003 ] ];
	const at: Vec[] = [], faces: number[] = [];
	steps.forEach( ( [ y, wide, thick ], i ) => [ 0, 1, 2, 3 ].forEach( ( j ) => {

		const a = j * Math.PI / 2;
		at.push( [ Math.cos( a ) * wide, y, Math.sin( a ) * thick ] );
		if ( i ) { const k = i * 4 + j, n = i * 4 + ( j + 1 ) % 4; faces.push( k - 4, n - 4, n, k - 4, n, k ); }

	} ) );
	return { at, faces };

}

/** The limbs of a figure that stands with its feet on the ground, metres: from where to where, and how thick at both ends. */
const LIMBS: readonly ( readonly [ from: Vec, to: Vec, thick: number, thin: number ] )[] = [
	[ [ 0, 1, 0 ], [ 0, 1.36, - 0.01 ], 0.145, 0.165 ], [ [ 0, 1.42, 0 ], [ 0, 1.54, 0.01 ], 0.055, 0.052 ], [ [ 0, 1.62, 0.015 ], [ 0, 1.68, 0.01 ], 0.092, 0.095 ],
	...[ - 1, 1 ].flatMap( ( s ): ( readonly [ Vec, Vec, number, number ] )[] => [ [ [ 0.09 * s, 0.94, 0 ], [ 0.12 * s, 0.5, 0.02 ], 0.088, 0.058 ], [ [ 0.12 * s, 0.5, 0.02 ], [ 0.13 * s, 0.09, - 0.02 ], 0.056, 0.04 ], [ [ 0.13 * s, 0.045, - 0.04 ], [ 0.15 * s, 0.035, 0.15 ], 0.042, 0.032 ], [ [ 0.18 * s, 1.38, - 0.01 ], [ 0.25 * s, 1.1, - 0.03 ], 0.052, 0.04 ], [ [ 0.25 * s, 1.1, - 0.03 ], [ 0.27 * s, 0.85, 0.06 ], 0.038, 0.028 ], [ [ 0.27 * s, 0.82, 0.07 ], [ 0.27 * s, 0.75, 0.09 ], 0.036, 0.026 ] ] ),
];
/** A place on one of them: `along` from 0 at one end's cap to 1 at the other's, `round` about it; and the way off it there. */
function onLimb( [ from, to, thick, thin ]: typeof LIMBS[ number ], along: number, round: number ): [ at: Vec, off: Vec ] {

	const way = unit( [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ] ), aside = Math.abs( way[ 1 ] ) > 0.8 ? [ 1, 0, 0 ] as Vec : [ 0, 1, 0 ] as Vec;
	const u = unit( [ aside[ 1 ] * way[ 2 ] - aside[ 2 ] * way[ 1 ], aside[ 2 ] * way[ 0 ] - aside[ 0 ] * way[ 2 ], aside[ 0 ] * way[ 1 ] - aside[ 1 ] * way[ 0 ] ] ), v: Vec = [ way[ 1 ] * u[ 2 ] - way[ 2 ] * u[ 1 ], way[ 2 ] * u[ 0 ] - way[ 0 ] * u[ 2 ], way[ 0 ] * u[ 1 ] - way[ 1 ] * u[ 0 ] ];
	// ( the first and the last fifth of the way go round its ends )
	const lift = Math.PI / 2 * ( along < 0.2 ? along / 0.2 - 1 : along > 0.8 ? ( along - 0.8 ) / 0.2 : 0 ), t = Math.min( Math.max( ( along - 0.2 ) / 0.6, 0 ), 1 ), r = thick + ( thin - thick ) * t, a = 2 * Math.PI * round;
	const off = [ 0, 1, 2 ].map( ( k ) => Math.cos( lift ) * ( Math.cos( a ) * u[ k ] + Math.sin( a ) * v[ k ] ) + Math.sin( lift ) * way[ k ] ) as unknown as Vec;
	return [ [ 0, 1, 2 ].map( ( k ) => from[ k ] + ( to[ k ] - from[ k ] ) * t + off[ k ] * r ) as unknown as Vec, off ];

}

function figure(): { at: Vec[]; faces: number[] } {

	const n = 17, m = 14, at: Vec[] = [], faces: number[] = [];
	for ( const limb of LIMBS ) for ( let i = 0; i < n; i ++ ) for ( let j = 0; j <= m; j ++ ) {

		at.push( onLimb( limb, i / ( n - 1 ), j % m / m )[ 0 ] );
		if ( i && j ) { const w = m + 1, k = at.length - 1; faces.push( k - w - 1, k - w, k, k - w - 1, k, k - 1 ); }

	}
	return { at, faces };

}

/** Lines over that figure, for what runs over a body ( render/effects/Shape.ts `body` ): more of them where there is more of it. */
export function linesOfFigure(): { at: Float32Array; off: Float32Array; long: number; size: number } {

	const LONG = 33, at: number[] = [], off: number[] = [];
	LIMBS.forEach( ( limb ) => {

		const lines = Math.round( 150 * ( limb[ 2 ] + limb[ 3 ] ) );
		for ( let n = 0; n < lines; n ++ ) for ( let k = 0; k < LONG; k ++ ) {

			const [ p, d ] = onLimb( limb, 0.05 + 0.9 * k / ( LONG - 1 ), ( n + 0.5 ) / lines + 0.4 * k / ( LONG - 1 ) );
			at.push( ...p );
			off.push( ...d );

		}

	} );
	return { at: Float32Array.from( at ), off: Float32Array.from( off ), long: LONG, size: 0.5 };

}

/** How many of each there are, no two alike, and what makes one; `real`: it is as large as it is. */
const MAKES: Record<Name, { many: number; real?: boolean; make( k: number ): { at: Vec[]; faces: number[] } }> = {
	clods: { many: 5, make: ( k ) => broken( 20 + k, 7, 0.05 ) },
	stones: { many: 4, make: ( k ) => broken( 40 + k, 16, 0.018 ) },
	splinters: { many: 4, make: ( k ) => splinter( 60 + k, 0.045, 0.1 ) },
	flakes: { many: 4, make: ( k ) => flake( 70 + k ) },
	feathers: { many: 3, make: ( k ) => sheet( 80 + k, 0.14, 0.45 ) },
	leaves: { many: 3, make: ( k ) => sheet( 90 + k, 0.24, 0.4 ) },
	logs: { many: 3, make: ( k ) => log( 100 + k ) },
	coals: { many: 3, make: ( k ) => broken( 110 + k, 9, 0.03 ) },
	sword: { many: 1, real: true, make: sword },
	figure: { many: 1, real: true, make: figure },
};

/** All of a kind, each moved to its own middle and made a metre long. */
export function solidsOf( name: Name ): Solid[] {

	const { many, real = false, make } = MAKES[ name ];
	return Array.from( { length: many }, ( _, k ) => {

		const { at, faces } = make( k );
		if ( real ) return { at, faces, half: [ 0.5, 0.5, 0.5 ] };
		const span = ( a: number ): [ number, number ] => at.reduce( ( [ lo, hi ], p ) => [ Math.min( lo, p[ a ] ), Math.max( hi, p[ a ] ) ], [ Infinity, - Infinity ] ), spans = [ span( 0 ), span( 1 ), span( 2 ) ], long = Math.max( ...spans.map( ( [ lo, hi ] ) => hi - lo ) );
		return { faces, at: at.map( ( p ) => p.map( ( v, a ) => ( v - ( spans[ a ][ 0 ] + spans[ a ][ 1 ] ) / 2 ) / long ) as unknown as Vec ), half: spans.map( ( [ lo, hi ] ) => ( hi - lo ) / 2 / long ) as unknown as Vec };

	} );

}

/** The way each corner faces: that of the triangles round it, the larger the more. */
export function normalsOf( { at, faces }: Solid ): Vec[] {

	const n = at.map( () => [ 0, 0, 0 ] );
	for ( let f = 0; f < faces.length; f += 3 ) {

		const [ a, b, c ] = [ at[ faces[ f ] ], at[ faces[ f + 1 ] ], at[ faces[ f + 2 ] ] ], u = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], v = [ c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ], c[ 2 ] - a[ 2 ] ], w = [ u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ], u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ], u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ];
		for ( let k = 0; k < 3; k ++ ) for ( let i = 0; i < 3; i ++ ) n[ faces[ f + k ] ][ i ] += w[ i ];

	}
	return n.map( ( v ) => unit( v as unknown as Vec ) );

}
