// White and flowing buildings under shells: sails cut from one ball, a sheet that rises out of the ground as a wave and
// goes back into it, a drop of concrete with two holes, a flower of marble. Each is a skeleton with its numbers: where
// the drawn curves run and what lies on them, never of what.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Curved, type Skeleton, bones, bow, cornered, mirroredSurface, outlines, overBall, surfaceOf, turnedBody } from '../../../../packages/render/building.ts';
import { disc, slab, under, upright } from './Shapes.ts';

const less = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
/** The middle of the ball of radius `R` that three places lie on, on the side of them away from `out`. */
export function ballThrough( a: Vec, b: Vec, c: Vec, R: number, out: Vec ): Vec {

	const u = less( b, a ), v = less( c, a ), n = cross( u, v ), nn = dot( n, n ), w = cross( n, u ), x = cross( v, n ), [ uu, vv ] = [ dot( u, u ), dot( v, v ) ], m: Vec = [ 0, 1, 2 ].map( ( e ) => a[ e ] + ( vv * w[ e ] + uu * x[ e ] ) / 2 / nn ) as Vec, h = Math.sqrt( Math.max( 0, R * R - dot( less( m, a ), less( m, a ) ) ) ), l = Math.sqrt( nn ), s = dot( n, out ) > 0 ? - 1 : 1;
	return [ 0, 1, 2 ].map( ( e ) => m[ e ] + s * h * n[ e ] / l ) as Vec;

}

/** One sail of a hall: `tip` and `back`, the ends of its ridge over the middle line, and `foot`, where both its halves stand, so far to either side. All of them lie on balls of one size. */
interface Sail { tip: Point; back: Point; foot: readonly [ x: number, y: number, z: number ]; /** a wall of glass stands in its mouth, that far back from its edge */ glass?: number }
const RADIUS = 75.2;
function sailed( { tip, back, foot: [ fx, fy, fz ], glass }: Sail, level: number ): { surfaces: Curved[] } {

	// ( from left to right, whichever end the tip is )
	const [ l, r ] = tip[ 0 ] < back[ 0 ] ? [ tip, back ] : [ back, tip ], a: Vec = [ l[ 0 ], l[ 1 ], 0 ], b: Vec = [ r[ 0 ], r[ 1 ], 0 ], P: Vec = [ fx, fy, fz ], C = ballThrough( P, b, a, RADIUS, [ 0, 0.3, 1 ] ), ridge = Math.sqrt( Math.max( 1, RADIUS * RADIUS - C[ 2 ] * C[ 2 ] ) ), from = Math.atan2( a[ 1 ] - C[ 1 ], a[ 0 ] - C[ 0 ] ), to = Math.atan2( b[ 1 ] - C[ 1 ], b[ 0 ] - C[ 0 ] ), n = 11, top = Array.from( { length: n }, ( _, k ): Vec => { const t = from + ( to - from ) * k / ( n - 1 ); return [ C[ 0 ] + ridge * Math.cos( t ), C[ 1 ] + ridge * Math.sin( t ), 0 ]; } );
	// ( the ribs begin a little way out from the point they all aim at: the foot is as broad as a man is tall )
	const start = overBall( C, top.map( () => P ), top, 21 )[ 1 ], half: Curved = { of: 'sail', lines: overBall( C, start, top, 9 ), thick: [ 0.5, 1.1, 1.3, 1.2 ], rims: [ tip[ 0 ] < back[ 0 ] ? 'left' : 'right' ], ribs: [ { of: 'fan', way: 'across', apart: 3.4, row: [ 0.06, 0.97 ], run: [ 0.12, 0.97 ], deep: [ 0.4, 1, 1.05, 0.5 ], wide: [ 0.3, 0.8, 1.3 ], out: [ - 0.5, - 1.05, - 1.25 ] } ], trails: [ { of: 'ridge', line: Array.from( { length: 21 }, ( _, k ): Point => [ k / 20, 1 ] ) } ] }, surfaces: Curved[] = [ half, mirroredSurface( half, 'z' ) ];
	if ( glass !== undefined ) {

		const s = surfaceOf( half ), edge = tip[ 0 ] < back[ 0 ] ? 0 : 1, way = edge ? - 1 : 1, up = Array.from( { length: 7 }, ( _, k ) => s.at( edge + way * glass / s.long, k / 6, - 1 ) ), over = [ ...up, ...up.slice( 0, - 1 ).reverse().map( ( [ x, y, z ] ): Vec => [ x, y, - z ] ) ], m = over.length - 1, reach = tip[ 0 ] + way * 2, low = over.map( ( [ x, , z ], k ): Vec => { const q = Math.sin( Math.PI * k / m ); return [ x + ( reach - x ) * q * 0.9, level, z * ( 1 + 0.04 * q ) ]; } ), mid = over.map( ( p, k ): Vec => { const q = low[ k ], h = level + Math.min( 5.5, 0.55 * ( p[ 1 ] - level ) ); return [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * 0.34, h, p[ 2 ] ]; } ), lines = [ low, mid, mid, over ];
		// ( it looks out of the mouth: seen from there its curves go to the right )
		surfaces.push( { of: 'mouth', lines: edge ? lines : lines.map( ( q ) => [ ...q ].reverse() ), thick: 0.2, bare: true, nets: [ { of: 'mouth', net: { as: 'squares', long: 1.9, tall: 2.6 } } ] } );

	}
	return { surfaces };

}
/** What closes a hall between two sails: a piece of the same ball from an arch over the way in up to where their ridges meet. */
function between( a: readonly [ number, number, number ], b: readonly [ number, number, number ], top: Point, level: number, rise = 5 ): Curved[] {

	const P: Vec = [ a[ 0 ] + 1.2, a[ 1 ] + 0.6, a[ 2 ] - 0.8 ], Q: Vec = [ b[ 0 ] - 1.2, b[ 1 ] + 0.6, b[ 2 ] - 0.8 ], T: Vec = [ top[ 0 ], top[ 1 ], 0 ], C = ballThrough( P, Q, T, RADIUS, [ 0, 0.3, 1 ] ), low = bow( P, Q, rise, 9, [ 0, 1, - 0.35 ] ), high = Array.from( { length: 9 }, ( _, k ): Vec => [ T[ 0 ] + ( k - 4 ) * 0.5, T[ 1 ], 0.4 ] ), half: Curved = { of: 'side sail', lines: overBall( C, low, high, 7 ), thick: 0.9, rims: [ 'first' ] }, foot = low.map( ( [ x, , z ] ): Vec => [ x, level, z - 0.4 ] ), glass: Curved = { of: 'mouth', lines: [ foot, low.map( ( [ x, y, z ] ): Vec => [ x, y, z - 0.6 ] ) ], thick: 0.2, bare: true, nets: [ { of: 'mouth', net: { as: 'squares', long: 1.9, tall: 2.6 } } ] };
	return [ half, mirroredSurface( half, 'z' ), glass, mirroredSurface( glass, 'z' ) ];

}
const put = ( c: Curved, by: Vec, k = 1, turn = 0 ): Curved => { const [ s, d ] = [ Math.sin( turn ), Math.cos( turn ) ]; return { ...c, lines: c.lines.map( ( l ) => l.map( ( [ x, y, z ] ): Vec => [ by[ 0 ] + k * ( x * d + z * s ), by[ 1 ] + k * y, by[ 2 ] + k * ( z * d - x * s ) ] ) ) }; };

/** Two halls and a small one by the water, all under sails cut from one ball 75.2 m in radius, on a mass of stone with a broad stair. */
export function sails(): Skeleton {

	const base = 14.6, A: Sail = { tip: [ - 67, 41 ], back: [ - 40, 33 ], foot: [ - 58.5, 20, 13 ], glass: 5 }, B: Sail = { tip: [ - 46, 51 ], back: [ - 18, 38 ], foot: [ - 41.5, 16.6, 19 ] }, C: Sail = { tip: [ - 30, 65.7 ], back: [ 14, 36.5 ], foot: [ - 17, base, 24 ] }, D: Sail = { tip: [ 49, 44 ], back: [ 11, 35.5 ], foot: [ 34, 15.8, 18 ], glass: 5 };
	const hall = [ A, B, C, D ].flatMap( ( s ) => sailed( s, base ).surfaces ).concat( between( A.foot, B.foot, [ - 45, 37 ], base, 3.6 ), between( B.foot, C.foot, [ - 27, 42 ], base, 4.4 ), between( C.foot, [ 9.5, base, 20.5 ], [ 11, 36 ], base ), between( [ 9.5, base, 20.5 ], D.foot, [ 12, 36 ], base ) );
	const E: Sail = { tip: [ - 24, 17 ], back: [ - 5, 13 ], foot: [ - 14.5, 3.6, 7 ], glass: 2.5 }, F: Sail = { tip: [ 25, 19.6 ], back: [ - 5.4, 14 ], foot: [ 0, 0, 10 ], glass: 3.5 }, small = [ E, F ].flatMap( ( s ) => sailed( s, 0 ).surfaces ).concat( between( E.foot, F.foot, [ - 5.4, 13.6 ], 0, 2 ) );
	const W = 32, line: Point[] = [ [ 0, 14 ], [ 3, 16.5 ], [ 10, 19.3 ], [ 25, 19.3 ], [ 36, 16 ], [ 52, 15.4 ], [ 53, base ], [ 125, base ], [ 140, 12.4 ] ].map( ( [ x, y ] ): Point => [ x / 140, y ] );
	return bones( {
		surfaces: [ ...hall, ...hall.map( ( c ) => put( c, [ 6, 1.6, - 62 ], 0.84, 0.13 ) ), ...small.map( ( c ) => put( c, [ 60, base - 0.4, 24 ] ) ), upright( 'podium', [ - 77.5, W ], [ 63, W ], 3.4, line ), upright( 'podium', [ - 77.5, - 96 ], [ - 77.5, W ], 3.4, [ [ 0, 14 ], [ 1, 14 ] ] ), upright( 'podium', [ - 99, W + 9 ], [ 130, W + 9 ], - 3, [ [ 0, 3.6 ], [ 1, 3.6 ] ] ), upright( 'podium', [ - 99, - 110 ], [ - 99, W + 9 ], - 3, [ [ 0, 3.6 ], [ 1, 3.6 ] ] ) ],
		floors: [ slab( 'deck', [ [ - 77, W ], [ 62, W ], [ 62, - 96 ], [ - 77, - 96 ] ], base, 0.5 ), slab( 'quay', [ [ - 98.8, W + 8.8 ], [ 130, W + 8.8 ], [ 130, - 110 ], [ - 98.8, - 110 ] ], 3.6, 0.5 ), slab( 'deck', [ [ 62, W ], [ 84, W ], [ 84, - 60 ], [ 62, - 60 ] ], 12.4, 1.2 ) ],
		flights: [ { from: [ 118, 3.6, - 14 ], to: [ 84, 12.4, - 14 ], wide: 86, count: 58, open: false } ],
		rails: [ { as: 'rail', of: 'edge', line: [ [ - 66, 19.3, W - 0.4 ], [ - 52, 19.3, W - 0.4 ] ], high: 1.1 }, { as: 'rail', of: 'edge', line: [ [ - 24, base, W - 0.4 ], [ 47, base, W - 0.4 ] ], high: 1.1 } ],
	} );

}

/** A sheet that rises out of the square, folds over two halls of glass, throws up a horn and goes back into the ground: no wall, no roof, one surface. */
export function wave(): Skeleton {

	// ( from left to right each line begins and ends in the ground; the next lies further back )
	const at = ( z: number, line: ReadonlyArray<readonly [ number, number, number? ]> ) => line.map( ( [ x, y, d = 0 ] ): Vec => [ x, y, z + d ] );
	const edge = at( 0, [ [ - 59, - 0.3 ], [ - 62.5, 10 ], [ - 59.5, 20 ], [ - 51, 25 ], [ - 40, 21.5 ], [ - 30, 11 ], [ - 21, 1.2, 1 ], [ - 9, - 0.2, 3 ], [ 5, - 0.2, 3 ], [ 15.5, 1, 1 ], [ 26, 15.5 ], [ 36, 32.5 ], [ 46.5, 45.5 ], [ 55.5, 49.5 ], [ 63, 41.5 ], [ 65.5, 22 ], [ 63.5, - 0.3 ] ] ), sheet: Curved = {
		of: 'sheet', thick: 1.6, rims: [ 'first' ], ends: { left: 'upright', right: 'upright' }, lines: [
			edge,
			at( - 9, [ [ - 60, - 0.3 ], [ - 63.5, 12 ], [ - 60.5, 23 ], [ - 52, 28.5 ], [ - 41.5, 26.5 ], [ - 31, 19 ], [ - 21, 11, 2 ], [ - 9, 7.4, 3 ], [ 4, 7.8, 3 ], [ 15.5, 12.5, 2 ], [ 27, 24 ], [ 38, 37.5 ], [ 48.5, 47.5 ], [ 57.5, 50 ], [ 64.5, 42 ], [ 67, 22 ], [ 65, - 0.3 ] ] ),
			at( - 24, [ [ - 61, - 0.3 ], [ - 64, 15 ], [ - 61, 28.5 ], [ - 53, 35.5 ], [ - 42.5, 35 ], [ - 31, 28.5 ], [ - 19.5, 19 ], [ - 8, 13.6 ], [ 4, 13.4 ], [ 16, 18 ], [ 28, 29 ], [ 39.5, 40.5 ], [ 50, 47.5 ], [ 59, 48 ], [ 66, 39.5 ], [ 68.5, 21 ], [ 67, - 0.3 ] ] ),
			at( - 46, [ [ - 60, - 0.3 ], [ - 62, 15 ], [ - 58.5, 28.5 ], [ - 50, 38.5 ], [ - 39, 43.5 ], [ - 28.5, 35 ], [ - 18, 25.5 ], [ - 7, 18.4 ], [ 4, 16.8 ], [ 16, 19.5 ], [ 28, 27.5 ], [ 39.5, 38 ], [ 50, 41.5 ], [ 59.5, 40 ], [ 67, 31.5 ], [ 70, 16.5 ], [ 69, - 0.3 ] ] ),
			at( - 64, [ [ - 56, - 0.3 ], [ - 56, 15 ], [ - 50.5, 31 ], [ - 42.5, 50.5 ], [ - 35.5, 60 ], [ - 28, 45 ], [ - 17.5, 27.5 ], [ - 8, 19 ], [ 3, 16.4 ], [ 15, 17.2 ], [ 27, 21.5 ], [ 38.5, 27 ], [ 49, 31 ], [ 59, 29 ], [ 66.5, 22.5 ], [ 70, 11.5 ], [ 70, - 0.3 ] ] ),
			at( - 86, [ [ - 49, - 0.3 ], [ - 49, 14 ], [ - 45.5, 26 ], [ - 40, 34 ], [ - 33.5, 34.5 ], [ - 26.5, 26 ], [ - 17.5, 18 ], [ - 7.5, 13.4 ], [ 3.5, 11.8 ], [ 14.5, 12.4 ], [ 25, 15.8 ], [ 35.5, 16.8 ], [ 45.5, 17.4 ], [ 54.5, 16 ], [ 61.5, 12.2 ], [ 65.5, 6 ], [ 66, - 0.3 ] ] ),
			at( - 112, [ [ - 34, - 0.3 ], [ - 33.5, 0.4 ], [ - 31, 1.6 ], [ - 27, 2.4 ], [ - 22.5, 2.4 ], [ - 17, 1.8 ], [ - 10, 1.4 ], [ - 2, 1.2 ], [ 6, 1.1 ], [ 14.5, 1.1 ], [ 22.5, 1.1 ], [ 30.5, 1.1 ], [ 38, 1.1 ], [ 44.5, 1 ], [ 50, 0.7 ], [ 53.5, 0.3 ], [ 55, - 0.3 ] ] ),
		],
	};
	// ( the lower half of the house: folds that come out of the lawn one behind another )
	const fold = ( k: number ): Curved => { const x = 74 + 21 * k, z = - 10 - 13 * k, h = 15.5 - 1.3 * k, w = 44; return { of: 'sheet', thick: 0.9, rims: [ 'first' ], lines: [ [ [ x - 14, - 0.3, z + 3 ], [ x - 10, 0.55 * h, z ], [ x + 2, 0.92 * h, z - 1 ], [ x + 16, 0.74 * h, z ], [ x + 30, 0.3 * h, z + 3 ], [ x + w, - 0.3, z + 8 ] ], [ [ x - 12, - 0.3, z - 8 ], [ x - 8, 0.72 * h, z - 10 ], [ x + 4, h, z - 11 ], [ x + 18, 0.86 * h, z - 10 ], [ x + 32, 0.45 * h, z - 6 ], [ x + w + 3, - 0.3, z - 2 ] ], [ [ x - 10, - 0.3, z - 26 ], [ x - 6, 0.6 * h, z - 27 ], [ x + 7, 0.8 * h, z - 28 ], [ x + 21, 0.7 * h, z - 27 ], [ x + 35, 0.4 * h, z - 24 ], [ x + w + 6, - 0.3, z - 20 ] ], [ [ x - 6, - 0.3, z - 46 ], [ x, 0.2, z - 46 ], [ x + 11, 0.3, z - 46 ], [ x + 24, 0.3, z - 46 ], [ x + 38, 0.2, z - 45 ], [ x + w + 8, - 0.3, z - 42 ] ] ] }; };
	const inner = ( from: number, to: number, by: number ) => edge.slice( from, to + 1 ).map( ( [ x, y ] ): Vec => [ x + ( x < ( edge[ from ][ 0 ] + edge[ to ][ 0 ] ) / 2 ? 1 : - 1 ) * 0.3 * by, Math.max( 0, y - by ), 0 ] );
	return bones( {
		surfaces: [ sheet, fold( 2 ), fold( 1 ), fold( 0 ) ],
		nets: [ under( inner( 0, 6, 0.6 ), - 3.2, [ 2.6, 5.2 ], 'front' ), under( inner( 9, 16, 0.6 ), - 3.2, [ 2.6, 5.2 ], 'front' ), ...[ 0, 1, 2 ].map( ( k ) => under( fold( k ).lines[ 0 ].map( ( [ x, y ] ): Vec => [ x, y - 0.3, 0 ] ), - 13.5 - 13 * k, [ 2.4, 4 ], 'front' ) ) ],
		floors: [ slab( 'floor', [ [ - 60, - 3.4 ], [ 63, - 3.4 ], [ 64, - 60 ], [ - 56, - 60 ] ], 0.05, 0.2 ), ...[ [ 10, 33 ], [ 17, 39 ], [ 24, 44 ] ].map( ( [ y, x ] ) => slab( 'level', [ [ x, - 16 ], [ 62, - 16 ], [ 62, - 40 ], [ x + 3, - 40 ] ], y, 0.6 ) ) ],
	} );

}

/** A shell of concrete as flat as a drop of water on a leaf, 40 by 60 m and less than 5 m high, without a post, and two round holes in it to the sky. */
export function drop( { long = 60, wide = 40, high = 4.4 } = {} ): Skeleton {

	// ( a round end and a narrower one: the same outline smaller and smaller up to its middle )
	const field = ( x: number, z: number ) => { const [ a, b ] = [ Math.hypot( ( x + 9 ) / 21, z / 20 ), Math.hypot( ( x - 15 ) / 15.5, ( z - 3 ) / 13.5 ) ]; return 1 + 0.16 * Math.log( Math.exp( - a / 0.16 ) + Math.exp( - b / 0.16 ) ); }, [ shore ] = outlines( field, [ - 40, 42, - 30, 30 ], 1, 32 ), x0 = Math.min( ...shore.map( ( p ) => p[ 0 ] ) ), x1 = Math.max( ...shore.map( ( p ) => p[ 0 ] ) ), z0 = Math.min( ...shore.map( ( p ) => p[ 1 ] ) ), z1 = Math.max( ...shore.map( ( p ) => p[ 1 ] ) ), fit = ( [ x, z ]: Point ): Point => [ ( ( x - x0 ) / ( x1 - x0 ) - 0.5 ) * long, ( ( z - z0 ) / ( z1 - z0 ) - 0.5 ) * wide ];
	const rings: ReadonlyArray<readonly [ number, number ]> = [ [ 1, - 0.1 ], [ 0.975, 0.62 ], [ 0.92, 1.45 ], [ 0.82, 2.4 ], [ 0.66, 3.35 ], [ 0.46, 4.02 ], [ 0.24, 4.34 ], [ 0.01, 4.4 ] ];
	return bones( { surfaces: [ { of: 'drop', round: true, ends: { last: 'level' }, thick: 0.25, lines: rings.map( ( [ s, y ] ) => shore.map( fit ).map( ( [ x, z ] ): Vec => [ - 4 + s * ( x + 4 ), y * high / 4.4, z * s ] ) ), cuts: [ { of: 'hole', line: holeAt( 0.76, 0.55, 0.075, 0.17 ) }, { of: 'hole', line: holeAt( 0.2, 0.42, 0.045, 0.13 ) } ] } ], floors: [ slab( 'floor', shore.map( fit ).map( ( [ x, z ] ): Point => [ x * 1.02, z * 1.02 ] ), 0.03, 0.2 ) ] } );

}
/** A round place in shares. */
const holeAt = ( u: number, v: number, du: number, dv: number, n = 10 ): Point[] => Array.from( { length: n }, ( _, k ): Point => { const a = - k / n * 2 * Math.PI; return [ u + du * Math.cos( a ), v + dv * Math.sin( a ) ]; } );

/** A flower of three rings of nine leaves, marble on thin shells: the inner two rings close to a bud over the hall, and between the feet of the outer ones hoods open outward over the doors. It stands on a round terrace among pools. */
export function flower( { sides = 9, up = 2.4 } = {} ): Skeleton {

	const turned = ( turn: number, [ x, y, r ]: Readonly<Vec> ): Vec => [ x * Math.cos( turn ) + r * Math.sin( turn ), y, r * Math.cos( turn ) - x * Math.sin( turn ) ], each = <T>( make: ( turn: number ) => T, off = 0 ): T[] => Array.from( { length: sides }, ( _, k ) => make( ( k + off ) / sides * 2 * Math.PI ) );
	// ( so far out, so high, half as wide as it is there and how far its two edges lie back )
	const leaf = ( turn: number, at: ReadonlyArray<readonly [ out: number, y: number, half: number, sag: number ]> ): Curved => ( { of: 'leaf', thick: 0.28, rims: [ 'left', 'right' ], lines: at.map( ( [ out, y, half, sag ] ) => [ - 1, - 0.7, - 0.35, 0, 0.35, 0.7, 1 ].map( ( t ) => turned( turn, [ half * t, up + y, out - sag * Math.abs( t ) ** 1.7 ] ) ) ) } );
	// ( a hood: from its free edge, which has a point, back and down to the arch over the doors )
	const arch = ( half: number, high: number, foot: number, out: number, sharp: number ): Vec[] => [ [ - 1, 0 ], [ - 0.8, 0.36 ], [ - 0.5, 0.7 ], [ - 0.22, 0.9 ], [ 0, 1 ], [ 0, 1 ], [ 0.22, 0.9 ], [ 0.5, 0.7 ], [ 0.8, 0.36 ], [ 1, 0 ] ].map( ( [ t, h ] ): Vec => { const k = h + ( 1 - sharp ) * 0.9 * h * ( 1 - h ); return [ half * t, up + high * k, foot + ( out - foot ) * h ** 1.3 ]; } );
	const hood = ( turn: number ): Curved => ( { of: 'hood', thick: [ 0.12, 0.3, 0.4 ], rims: [ 'first' ], lines: [ arch( 8.2, 8.4, 30.4, 37.4, 1 ), arch( 8, 7, 29, 33, 0.75 ), arch( 7.6, 5.7, 27.6, 29, 0.4 ), arch( 7, 4.7, 26, 25.6, 0 ) ].map( ( l ) => l.map( ( p ) => turned( turn, p ) ) ) } );
	const doors = under( arch( 6.9, 4.6, 0, 0, 0 ), 26.2, [ 1.15, 2.4 ], 'doors', up ), curb = ( r: number, line: readonly Point[] ): Curved => ( { of: 'terrace', round: true, thick: 0.2, lines: turnedBody( cornered( line.map( ( [ d, y ] ): Point => [ r + d, y ] ).reverse() ), { n: 48 } ) } );
	return bones( {
		surfaces: [
			...each( ( turn ) => leaf( turn, [ [ 23.4, 0, 4, 1.4 ], [ 23.8, 4, 6.6, 2 ], [ 22.6, 9, 7.6, 2.6 ], [ 19.8, 15.5, 6.8, 2.2 ], [ 16.2, 22, 5, 1.5 ], [ 12, 27.6, 3, 0.7 ], [ 7.9, 31.8, 1.2, 0.2 ], [ 4.8, 34.3, 0.05, 0 ] ] ), 0.5 ),
			...each( ( turn ) => leaf( turn, [ [ 30.6, 0, 2.5, 0.5 ], [ 30.8, 2.2, 5.1, 1.2 ], [ 30.3, 5, 7.7, 2.2 ], [ 28.8, 9.3, 8, 2.8 ], [ 26.3, 13.6, 6.4, 2 ], [ 23.2, 17.6, 4, 1 ], [ 20.2, 20.6, 1.8, 0.25 ], [ 17.9, 22.5, 0.05, 0 ] ] ), 0.5 ), ...each( hood ),
			curb( 42, [ [ - 0.35, up ], [ - 0.35, up + 0.55 ], [ 0.1, up + 0.55 ], [ 0.1, up - 0.75 ], [ - 0.6, up - 0.75 ] ] ),
			...each( ( turn ): Curved => ( { of: 'steps', thick: 0.2, lines: ( [ [ 52, 0.05 ], [ 43, up + 0.02 ], [ 43, up + 0.02 ], [ 41, up + 0.02 ] ] as const ).map( ( [ r, y ] ) => [ - 1, 0, 1 ].map( ( t ) => turned( turn, [ 2.6 * t, y, r ] ) ) ) } ) ),
		],
		nets: each( ( turn ) => ( { ...doors, knots: doors.knots.map( ( k ) => ( { ...k, at: turned( turn, k.at ), look: turned( turn, k.look ) } ) ) } ) ),
		floors: [ slab( 'podium', disc( 41.8, 72 ), up, 0.5 ), slab( 'base', disc( 36, 72 ), up - 0.5, 1.9 ), ...each( ( m ) => slab( 'pool', Array.from( { length: 28 }, ( __, i ): Point => { const a = i / 28 * 2 * Math.PI, p = turned( m, [ 13 * Math.sin( a ) * ( 1 - 0.18 * Math.cos( a ) ), 0, 51 + 11 * Math.cos( a ) ] ); return [ p[ 0 ], p[ 2 ] ]; } ), 0.1, 0.1 ), 0.5 ) ],
	} );

}
