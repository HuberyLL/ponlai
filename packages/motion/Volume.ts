import { J, PARENT, STANDARD, type Joint } from './Skeleton.ts';
import { seenFrom, turn } from './quat.ts';

// How thick a body is: each part of it a solid that what touches it lies on, and that nothing goes into.
//
// A part goes with one joint: a row of ellipses along a line through it, so a chest is wide and shallow, a thigh
// round and thinner toward the knee, and a hand flat. How far a point is from it is worked out in a few steps, and
// the way out of it goes smoothly round it, which is what a fit needs (Fit.ts). Rig.ts reads the solids from a
// figure's own skin; a body that says nothing of its thickness has a mean person's (`PERSON`).
//
// Lengths are in legs (Skeleton.ts), places seen from the joint as the T pose has it.

/** the ellipses of a part, from one end to the other; and how far its ends stand out beyond the last of them, of
 * half its least size there */
export const RINGS = 6, ENDS = 0.25;

export interface Part {
	readonly joint: number;
	/** where its line begins, the way it goes, and the two ways across it (unit vectors) */
	readonly from: Float64Array;
	readonly along: Float64Array;
	readonly wide: Float64Array;
	readonly deep: Float64Array;
	readonly length: number;
	/** each ellipse's middle, off the line (wide, deep), and half its size (wide, deep) */
	readonly rings: Float64Array;
	/** how high the lowest of each is over the ground its body stands on */
	readonly stands: Float64Array;
	/** how far any of it is from the middle of its line */
	readonly most: number;
}

/** A body's parts, as `PARTS` names them. */
export type Volume = readonly Part[];

/** The parts: the joint each goes with, the joint at its other end or the way it goes, and what else is its flesh. */
const NAMED: readonly { joint: Joint; to: Joint | readonly [ number, number, number ]; with?: readonly Joint[] }[] = [
	{ joint: 'hips', to: 'spine' }, { joint: 'spine', to: 'chest' }, { joint: 'chest', to: 'neck', with: [ 'leftShoulder', 'rightShoulder' ] }, { joint: 'neck', to: 'head' }, { joint: 'head', to: [ 0, 1, 0 ] },
	...( [ 'left', 'right' ] as const ).flatMap( ( side ) => [
		{ joint: `${ side }UpperArm`, to: `${ side }LowerArm` }, { joint: `${ side }LowerArm`, to: `${ side }Hand` }, { joint: `${ side }Hand`, to: [ side === 'left' ? 1 : - 1, 0, 0 ] },
		{ joint: `${ side }UpperLeg`, to: `${ side }LowerLeg` }, { joint: `${ side }LowerLeg`, to: `${ side }Foot` }, { joint: `${ side }Foot`, to: [ 0, 0, 1 ], with: [ `${ side }Toes` ] },
	] as const ),
];
/** each part's joint, and the part a joint's flesh is of (-1: none) */
export const PARTS: readonly number[] = NAMED.map( ( { joint } ) => J[ joint ] );
export const PART_OF: readonly number[] = Object.values( J ).map( ( j ) => NAMED.findIndex( ( p ) => J[ p.joint ] === j || p.with?.some( ( w ) => J[ w ] === j ) ) );

const UP = [ 0, 1, 0 ] as const, _v = new Float64Array( 3 ), _w = new Float64Array( 3 ), _low = new Float64Array( 3 );

/** the way a part goes from its joint, and how far that is to its other end (0: it has none) */
function lineOf( part: number, offsets: ArrayLike<number> ): { along: Float64Array; far: number } {

	const { to } = NAMED[ part ];
	if ( typeof to !== 'string' ) return { along: Float64Array.from( to ), far: 0 };
	const o = J[ to ] * 3, far = Math.hypot( offsets[ o ], offsets[ o + 1 ], offsets[ o + 2 ] );
	// (bones that have both joints in one place say nothing of what is between them)
	return far ? { along: Float64Array.of( offsets[ o ] / far, offsets[ o + 1 ] / far, offsets[ o + 2 ] / far ), far } : lineOf( part, STANDARD );

}

function partOf( index: number, offsets: ArrayLike<number>, from: number, length: number, rings: Float64Array ): Part {

	const { along } = lineOf( index, offsets ), up = Math.abs( along[ 1 ] ) > 0.7, wide = up ? Float64Array.of( 1, 0, 0 ) : Float64Array.of( 0, 1, 0 );
	const on = wide[ 0 ] * along[ 0 ] + wide[ 1 ] * along[ 1 ];
	for ( let k = 0; k < 3; k ++ ) wide[ k ] -= along[ k ] * on;
	const l = Math.hypot( wide[ 0 ], wide[ 1 ], wide[ 2 ] );
	for ( let k = 0; k < 3; k ++ ) wide[ k ] /= l;
	const deep = Float64Array.of( along[ 1 ] * wide[ 2 ] - along[ 2 ] * wide[ 1 ], along[ 2 ] * wide[ 0 ] - along[ 0 ] * wide[ 2 ], along[ 0 ] * wide[ 1 ] - along[ 1 ] * wide[ 0 ] );
	let most = 0;
	for ( let r = 0; r < RINGS; r ++ ) most = Math.max( most, Math.hypot( ( r / ( RINGS - 1 ) - 0.5 ) * length, Math.abs( rings[ r * 4 ] ) + rings[ r * 4 + 2 ], Math.abs( rings[ r * 4 + 1 ] ) + rings[ r * 4 + 3 ] ) );
	const joint = PARTS[ index ], part = { joint, from: along.map( ( v ) => v * from ), along, wide, deep, length, rings, stands: new Float64Array( RINGS ), most: Math.max( most, length / 2 + Math.max( Math.min( rings[ 2 ], rings[ 3 ] ), Math.min( rings[ RINGS * 4 - 2 ], rings[ RINGS * 4 - 1 ] ) ) * ENDS ) };
	// (it stands as the T pose has it, its hips' joints a leg over the ground)
	const over = ( j: number ): number => j < 0 ? 0 : offsets[ j * 3 + 1 ] + over( PARENT[ j ] ), places = new Float64Array( joint * 3 + 3 ), turns = new Float64Array( joint * 4 + 4 );
	places[ joint * 3 + 1 ] = 1 + over( joint ) - over( J.leftUpperLeg );
	turns[ joint * 4 + 3 ] = 1;
	for ( let r = 0; r < RINGS; r ++ ) {

		ringAt( part, r, turns, places, _v );
		part.stands[ r ] = _v[ 1 ] - ringReach( part, r, turns, UP );

	}
	return part;

}

/** ways round a part its skin is looked at in, and the least of them that must show some */
const ROUND = 20, SEEN = 12;
/** the share of a part's skin beyond its ends that is let be */
const BEYOND = 0.004;
/** how far off its ellipse, of its size, skin counts for half (an ear, a tail of hair, a thumb), and how often that is
 * looked at again */
const ODD = 0.08, AGAIN = 5;

/** A part from points of its skin (x, y, z from its joint at the T pose, one after another). */
function measured( index: number, offsets: ArrayLike<number>, skin: readonly number[] ): Part {

	const flat = partOf( index, offsets, 0, 1, new Float64Array( RINGS * 4 ) ), both = ! /^(left|right)/.test( NAMED[ index ].joint ), own = skin.length / 3, n = both ? own * 2 : own, t = new Float64Array( n ), a = new Float64Array( n ), b = new Float64Array( n );
	const on = ( i: number, way: Float64Array ) => skin[ i * 3 ] * way[ 0 ] + skin[ i * 3 + 1 ] * way[ 1 ] + skin[ i * 3 + 2 ] * way[ 2 ];
	for ( let i = 0; i < own; i ++ ) {

		t[ i ] = on( i, flat.along );
		a[ i ] = on( i, flat.wide );
		b[ i ] = on( i, flat.deep );
		// (what lies in the body's middle is alike on both its sides)
		if ( ! both ) continue;
		t[ own + i ] = t[ i ];
		a[ own + i ] = - a[ i ];
		b[ own + i ] = b[ i ];

	}
	const sorted = t.slice().sort(), from = sorted[ Math.floor( n * BEYOND ) ], length = sorted[ Math.ceil( n * ( 1 - BEYOND ) ) - 1 ] - from, rings = new Float64Array( RINGS * 4 ), far = new Float64Array( ROUND ), near = new Uint16Array( n ), some = new Float64Array( n );
	for ( let ring = 0; ring < RINGS; ring ++ ) {

		// (a ring takes in the skin half the way to the next on either side of it, and more where that does not go round)
		for ( let reach = 0.5; ; reach *= 1.4 ) {

			let count = 0;
			for ( let i = 0; i < n; i ++ ) if ( Math.abs( ( t[ i ] - from ) / length * ( RINGS - 1 ) - ring ) <= reach ) near[ count ++ ] = i;
			const middle = ( of: Float64Array ) => {

				for ( let i = 0; i < count; i ++ ) some[ i ] = of[ near[ i ] ];
				const all = some.subarray( 0, count ).sort();
				return count ? ( all[ Math.floor( count * 0.05 ) ] + all[ Math.floor( count * 0.95 ) ] ) / 2 : 0;

			}, u = middle( a ), v = middle( b );
			far.fill( 0 );
			for ( let k = 0; k < count; k ++ ) {

				const i = near[ k ], way = Math.floor( ( Math.atan2( b[ i ] - v, a[ i ] - u ) / Math.PI / 2 + 1 ) * ROUND ) % ROUND;
				far[ way ] = Math.max( far[ way ], Math.hypot( a[ i ] - u, b[ i ] - v ) );

			}
			if ( reach < RINGS && far.reduce( ( seen, r ) => seen + ( r > 0 ? 1 : 0 ), 0 ) < SEEN ) continue;
			rings.set( ellipse( far, u, v ), ring * 4 );
			break;

		}

	}
	// (its skin ends where the round ends do)
	const e = [ 0, RINGS - 1 ].map( ( r ) => Math.min( rings[ r * 4 + 2 ], rings[ r * 4 + 3 ] ) * ENDS );
	return partOf( index, offsets, from + e[ 0 ], length - e[ 0 ] - e[ 1 ], rings );

}

/** The ellipse, its axes the two ways across, that lies nearest to skin `far` from a point all round it: its middle and
 * half its size. */
function ellipse( far: Float64Array, u: number, v: number ): [ number, number, number, number ] {

	const seen = [ ...far ].filter( Boolean ).sort( ( a, b ) => a - b ), usual = seen[ seen.length >> 1 ] ?? 0;
	let out: [ number, number, number, number ] = [ u, v, usual, usual ];
	// (what stands out so far is no part of it from the start)
	const weights = far.map( ( r ) => r > usual * 1.6 ? 0.02 : 1 ), m = new Float64Array( 20 );
	for ( let n = 0; n < AGAIN; n ++ ) {

		// A x² + B y² + C x + D y = 1, by least squares
		m.fill( 0 );
		for ( let i = 0; i < ROUND; i ++ ) {

			if ( ! far[ i ] ) continue;
			const angle = ( i + 0.5 ) / ROUND * Math.PI * 2, x = Math.cos( angle ) * far[ i ], y = Math.sin( angle ) * far[ i ], row = [ x * x, y * y, x, y, 1 ];
			for ( let p = 0; p < 4; p ++ ) for ( let q = 0; q < 5; q ++ ) m[ p * 5 + q ] += row[ p ] * row[ q ] * weights[ i ];

		}
		for ( let p = 0; p < 4; p ++ ) {

			const top = m[ p * 5 + p ];
			if ( ! ( Math.abs( top ) > 1e-15 ) ) return out;
			for ( let q = p; q < 5; q ++ ) m[ p * 5 + q ] /= top;
			for ( let r = 0; r < 4; r ++ ) if ( r !== p ) for ( let q = 4; q >= p; q -- ) m[ r * 5 + q ] -= m[ r * 5 + p ] * m[ p * 5 + q ];

		}
		const [ A, B, C, D ] = [ m[ 4 ], m[ 9 ], m[ 14 ], m[ 19 ] ], all = 1 + C * C / 4 / A + D * D / 4 / B, wide = Math.sqrt( all / A ), deep = Math.sqrt( all / B );
		// (what is no outline of anything is as thick as it is on the whole)
		if ( ! ( wide < usual * 2.2 && deep < usual * 2.2 && wide > usual * 0.35 && deep > usual * 0.35 ) ) return out;
		out = [ u - C / 2 / A, v - D / 2 / B, wide, deep ];
		for ( let i = 0; i < ROUND; i ++ ) {

			const angle = ( i + 0.5 ) / ROUND * Math.PI * 2, x = Math.cos( angle ) * far[ i ] + C / 2 / A, y = Math.sin( angle ) * far[ i ] + D / 2 / B;
			weights[ i ] = 1 / ( 1 + ( ( Math.hypot( x / wide, y / deep ) - 1 ) / ODD ) ** 2 );

		}

	}
	return out;

}

/** A body's volume from its skin: for each part points of it, from the part's joint. Parts without any are a mean
 * person's. */
export function volumeOf( skin: readonly ( readonly number[] )[], offsets: ArrayLike<number> ): Volume {

	const mean = stretched( PERSON, STANDARD, offsets );
	return NAMED.map( ( _, i ) => skin[ i ].length > 60 ? measured( i, offsets, skin[ i ] ) : mean[ i ] );

}

/** The same flesh on bones of other lengths. */
export function stretched( volume: Volume, was: ArrayLike<number>, offsets: ArrayLike<number> ): Volume {

	return volume.map( ( part, i ) => {

		const { along, far } = lineOf( i, was ), longer = far ? lineOf( i, offsets ).far / far : 1, begins = part.from[ 0 ] * along[ 0 ] + part.from[ 1 ] * along[ 1 ] + part.from[ 2 ] * along[ 2 ];
		return partOf( i, offsets, begins * longer, part.length * longer, part.rings );

	} );

}

/** A grown person's: for each part where it begins and how long it is, by the length of its bone or in legs, and by
 * ring the middle's place before the line, half the width and half the depth. */
export const PERSON: Volume = ( () => {

	const hand = [ [ 0, 0.016, 0.03 ], [ 0, 0.017, 0.044 ], [ 0, 0.015, 0.046 ], [ 0, 0.012, 0.04 ], [ 0, 0.01, 0.034 ], [ 0, 0.008, 0.024 ] ];
	const foot = [ [ 0, 0.03, 0.03 ], [ 0, 0.045, 0.036 ], [ - 0.012, 0.035, 0.04 ], [ - 0.022, 0.025, 0.046 ], [ - 0.028, 0.017, 0.045 ], [ - 0.03, 0.012, 0.032 ] ];
	const arm = [ [ 0, 0.058, 0.058 ], [ 0, 0.054, 0.054 ], [ 0, 0.051, 0.051 ], [ 0, 0.047, 0.047 ], [ 0, 0.044, 0.044 ], [ 0, 0.043, 0.043 ] ], fore = [ [ 0, 0.044, 0.044 ], [ 0, 0.047, 0.047 ], [ 0, 0.042, 0.042 ], [ 0, 0.035, 0.035 ], [ 0, 0.028, 0.03 ], [ 0, 0.025, 0.03 ] ];
	const thigh = [ [ 0, 0.09, 0.09 ], [ 0, 0.088, 0.09 ], [ 0, 0.082, 0.084 ], [ 0, 0.074, 0.075 ], [ 0, 0.066, 0.066 ], [ 0, 0.062, 0.062 ] ], shin = [ [ 0, 0.06, 0.062 ], [ 0, 0.062, 0.064 ], [ 0, 0.056, 0.058 ], [ 0, 0.045, 0.047 ], [ 0, 0.037, 0.04 ], [ 0, 0.036, 0.042 ] ];
	const limbs = [ [ 0, 1, arm ], [ 0, 1, fore ], [ 0.005, 0.2, hand ], [ - 0.05, 1.05, thigh ], [ 0, 1, shin ], [ - 0.055, 0.28, foot ] ] as const;
	const table = [
		[ - 0.5, 1.5, [ [ 0, 0.15, 0.09 ], [ 0, 0.172, 0.12 ], [ 0, 0.176, 0.124 ], [ 0, 0.172, 0.118 ], [ 0, 0.162, 0.11 ], [ 0, 0.155, 0.108 ] ] ],
		[ 0, 1, [ [ 0, 0.155, 0.108 ], [ 0, 0.15, 0.106 ], [ 0, 0.15, 0.106 ], [ 0, 0.154, 0.11 ], [ 0, 0.16, 0.115 ], [ 0, 0.165, 0.12 ] ] ],
		[ 0, 1, [ [ 0, 0.165, 0.12 ], [ 0, 0.172, 0.122 ], [ 0, 0.176, 0.118 ], [ - 0.01, 0.17, 0.106 ], [ - 0.02, 0.13, 0.085 ], [ - 0.02, 0.08, 0.065 ] ] ],
		[ 0, 1, [ [ 0, 0.064, 0.066 ], [ 0, 0.06, 0.062 ], [ 0, 0.058, 0.06 ], [ 0, 0.058, 0.06 ], [ 0, 0.058, 0.062 ], [ 0, 0.06, 0.066 ] ] ],
		[ - 0.03, 0.24, [ [ 0.05, 0.05, 0.055 ], [ 0.03, 0.074, 0.09 ], [ 0.02, 0.082, 0.104 ], [ 0.015, 0.083, 0.106 ], [ 0.01, 0.074, 0.095 ], [ 0.005, 0.04, 0.05 ] ] ],
		...limbs, ...limbs,
	] as const;
	return table.map( ( [ from, long, rings ], i ) => {

		const { far, along } = lineOf( i, STANDARD ), size = far || 1, upright = far > 0 || along[ 1 ] === 1;
		// (off the line it is before the body, or up: whichever of the ways across that is)
		const ahead = Math.sign( partOf( i, STANDARD, 0, 1, new Float64Array( RINGS * 4 ) ).deep[ 2 ] || 1 );
		return partOf( i, STANDARD, from * size, long * size, Float64Array.from( rings.flatMap( ( [ off, wide, deep ] ) => upright ? [ 0, off * ahead, wide, deep ] : [ off, 0, wide, deep ] ) ) );

	} );

} )();

/** How far a point is from a part's surface (less than 0: in it), by the turns and places of the body's joints; the
 * way out of it there, into `out`; and into `spot`, if there is one, which place of the surface that is: how far along
 * the part, and the way there from its line, in its own thickness (`placeOn`). */
export function gapFrom( { joint, from, along, wide, deep, length, rings }: Part, turns: ArrayLike<number>, places: ArrayLike<number>, x: number, y: number, z: number, out: Float64Array, spot?: Float64Array, o = 0 ): number {

	_v[ 0 ] = x - places[ joint * 3 ];
	_v[ 1 ] = y - places[ joint * 3 + 1 ];
	_v[ 2 ] = z - places[ joint * 3 + 2 ];
	seenFrom( _w, 0, turns, joint * 4, _v, 0 );
	for ( let k = 0; k < 3; k ++ ) _w[ k ] -= from[ k ];
	const t = _w[ 0 ] * along[ 0 ] + _w[ 1 ] * along[ 1 ] + _w[ 2 ] * along[ 2 ], a = _w[ 0 ] * wide[ 0 ] + _w[ 1 ] * wide[ 1 ] + _w[ 2 ] * wide[ 2 ], b = _w[ 0 ] * deep[ 0 ] + _w[ 1 ] * deep[ 1 ] + _w[ 2 ] * deep[ 2 ];
	const s = Math.min( Math.max( t / length, 0 ), 1 ) * ( RINGS - 1 ), i = Math.min( Math.floor( s ), RINGS - 2 ), f = s - i, r = i * 4;
	const u = a - rings[ r ] - ( rings[ r + 4 ] - rings[ r ] ) * f, v = b - rings[ r + 1 ] - ( rings[ r + 5 ] - rings[ r + 1 ] ) * f, U = rings[ r + 2 ] + ( rings[ r + 6 ] - rings[ r + 2 ] ) * f, V = rings[ r + 3 ] + ( rings[ r + 7 ] - rings[ r + 3 ] ) * f;
	const over = t < 0 ? t : t > length ? t - length : 0, E = Math.min( U, V ) * ENDS;
	const p = u / U, q = v / V, e = over / E, k = Math.sqrt( p * p + q * q + e * e ) || 1e-9, steep = Math.sqrt( ( p / U ) ** 2 + ( q / V ) ** 2 + ( e / E ) ** 2 ) / k || 1 / E;
	let far = ( k - 1 ) / steep, x1 = p / U / k / steep, y1 = q / V / k / steep, z1 = e / E / k / steep, sp = p / k, sq = q / k, se = e / k;
	if ( over ) {

		// (past an end and beside it too: from its edge, which is as round as the end stands out)
		const r = Math.sqrt( p * p + q * q ) || 1e-9, slope = Math.sqrt( ( p / U ) ** 2 + ( q / V ) ** 2 ) / r || 1 / E, a = ( r - 1 ) / slope + E;
		if ( a > 0 ) {

			const l = Math.sqrt( a * a + over * over ), c = a / l, h = over / l, by = Math.min( a / E, 1 ) ** 2 * ( 3 - 2 * Math.min( a / E, 1 ) );
			far += ( l - E - far ) * by;
			x1 += ( p / U / r / slope * c - x1 ) * by;
			y1 += ( q / V / r / slope * c - y1 ) * by;
			z1 += ( h - z1 ) * by;
			sp += ( p / r * c - sp ) * by;
			sq += ( q / r * c - sq ) * by;
			se += ( h - se ) * by;

		}

	}
	const l = Math.sqrt( x1 * x1 + y1 * y1 + z1 * z1 ) || 1;
	for ( let n = 0; n < 3; n ++ ) _v[ n ] = ( along[ n ] * z1 + wide[ n ] * x1 + deep[ n ] * y1 ) / l;
	turn( out, 0, turns, joint * 4, _v, 0 );
	if ( spot ) {

		const m = Math.sqrt( sp * sp + sq * sq + se * se ) || 1;
		spot[ o ] = s;
		spot[ o + 1 ] = sp / m;
		spot[ o + 2 ] = sq / m;
		spot[ o + 3 ] = se / m;

	}
	return far;

}

/** How far a point is past a part, some way (a unit vector): beyond what of it reaches furthest that way beside it. */
export function pastPart( { joint, from, along, wide, deep, length, rings }: Part, turns: ArrayLike<number>, places: ArrayLike<number>, x: number, y: number, z: number, way: ArrayLike<number> ): number {

	_v[ 0 ] = x - places[ joint * 3 ];
	_v[ 1 ] = y - places[ joint * 3 + 1 ];
	_v[ 2 ] = z - places[ joint * 3 + 2 ];
	seenFrom( _w, 0, turns, joint * 4, _v, 0 );
	seenFrom( _v, 0, turns, joint * 4, way, 0 );
	for ( let k = 0; k < 3; k ++ ) _w[ k ] -= from[ k ];
	const t = Math.min( Math.max( ( _w[ 0 ] * along[ 0 ] + _w[ 1 ] * along[ 1 ] + _w[ 2 ] * along[ 2 ] ) / length, 0 ), 1 ), s = t * ( RINGS - 1 ), i = Math.min( Math.floor( s ), RINGS - 2 ), f = s - i, r = i * 4, at = ( n: number ) => rings[ r + n ] + ( rings[ r + n + 4 ] - rings[ r + n ] ) * f;
	const u = at( 0 ), v = at( 1 ), U = at( 2 ), V = at( 3 );
	let far = 0, a = 0, b = 0, c = 0;
	for ( let k = 0; k < 3; k ++ ) {

		far += _v[ k ] * ( _w[ k ] - along[ k ] * t * length - wide[ k ] * u - deep[ k ] * v );
		a += _v[ k ] * wide[ k ];
		b += _v[ k ] * deep[ k ];
		c += _v[ k ] * along[ k ];

	}
	return far - Math.hypot( a * U, b * V, t > 0 && t < 1 ? 0 : c * Math.min( U, V ) * ENDS );

}

/** The same place of the surface of a part, on whatever body: into `out`. */
export function placeOn( { joint, from, along, wide, deep, length, rings }: Part, turns: ArrayLike<number>, places: ArrayLike<number>, spot: ArrayLike<number>, o: number, out: Float64Array ): void {

	const s = spot[ o ], i = Math.min( Math.floor( s ), RINGS - 2 ), f = s - i, r = i * 4, U = rings[ r + 2 ] + ( rings[ r + 6 ] - rings[ r + 2 ] ) * f, V = rings[ r + 3 ] + ( rings[ r + 7 ] - rings[ r + 3 ] ) * f;
	const t = s / ( RINGS - 1 ) * length + spot[ o + 3 ] * Math.min( U, V ) * ENDS, u = rings[ r ] + ( rings[ r + 4 ] - rings[ r ] ) * f + spot[ o + 1 ] * U, v = rings[ r + 1 ] + ( rings[ r + 5 ] - rings[ r + 1 ] ) * f + spot[ o + 2 ] * V;
	for ( let k = 0; k < 3; k ++ ) _v[ k ] = from[ k ] + along[ k ] * t + wide[ k ] * u + deep[ k ] * v;
	turn( out, 0, turns, joint * 4, _v, 0 );
	for ( let k = 0; k < 3; k ++ ) out[ k ] += places[ joint * 3 + k ];

}

/** A ring of a part: its middle, into `out` from `o` on. */
export function ringAt( { joint, from, along, wide, deep, length, rings }: Part, ring: number, turns: ArrayLike<number>, places: ArrayLike<number>, out: Float64Array, o = 0 ): void {

	const t = ring / ( RINGS - 1 ) * length, r = ring * 4;
	for ( let k = 0; k < 3; k ++ ) _v[ k ] = from[ k ] + along[ k ] * t + wide[ k ] * rings[ r ] + deep[ k ] * rings[ r + 1 ];
	turn( out, o, turns, joint * 4, _v, 0 );
	for ( let k = 0; k < 3; k ++ ) out[ o + k ] += places[ joint * 3 + k ];

}

/** How far a part reaches from a ring's middle, some way (a unit vector). */
export function ringReach( { joint, along, wide, deep, rings }: Part, ring: number, turns: ArrayLike<number>, way: ArrayLike<number> ): number {

	seenFrom( _w, 0, turns, joint * 4, way, 0 );
	const r = ring * 4, a = rings[ r + 2 ], b = rings[ r + 3 ], c = ring && ring < RINGS - 1 ? 0 : Math.min( a, b ) * ENDS;
	return Math.hypot( ( _w[ 0 ] * wide[ 0 ] + _w[ 1 ] * wide[ 1 ] + _w[ 2 ] * wide[ 2 ] ) * a, ( _w[ 0 ] * deep[ 0 ] + _w[ 1 ] * deep[ 1 ] + _w[ 2 ] * deep[ 2 ] ) * b, ( _w[ 0 ] * along[ 0 ] + _w[ 1 ] * along[ 1 ] + _w[ 2 ] * along[ 2 ] ) * c );

}

/** How high the lowest of a part's skin is, over 0. */
export function lowestOf( part: Part, turns: ArrayLike<number>, places: ArrayLike<number> ): number {

	let low = Infinity;
	for ( let ring = 0; ring < RINGS; ring ++ ) {

		ringAt( part, ring, turns, places, _low );
		low = Math.min( low, _low[ 1 ] - ringReach( part, ring, turns, UP ) );

	}
	return low;

}

/** How far a part reaches to either side of its line, at the most: across its depth. */
export function halfOf( { rings }: Part ): number {

	let most = 0;
	for ( let r = 0; r < RINGS; r ++ ) most = Math.max( most, Math.abs( rings[ r * 4 + 1 ] ) + rings[ r * 4 + 3 ] );
	return most;

}

/** Where the middle of a part's line is, into `out` from `o` on. */
export function middleOf( { joint, from, along, length }: Part, turns: ArrayLike<number>, places: ArrayLike<number>, out: Float64Array, o: number ): void {

	for ( let k = 0; k < 3; k ++ ) _v[ k ] = from[ k ] + along[ k ] * length / 2;
	turn( out, o, turns, joint * 4, _v, 0 );
	for ( let k = 0; k < 3; k ++ ) out[ o + k ] += places[ joint * 3 + k ];

}
