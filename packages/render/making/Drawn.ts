// What has one section all along: drawn through a die, rolled, folded, planed or cast in a long mould. A mullion,
// a handrail, a coping, a gutter, a steel beam, and just as well a flight of concrete steps, whose section is
// the line of its steps and which runs as far as it is wide.
//
// Its section is a closed line. Every corner of it is met exactly, rounded a little, and between two corners
// there are no more points than its colour needs, so that a beam seen from the street costs a few hundred of
// them and still has sharp edges. Each end is cut by a plane of its own: square, or to a mitre where the next
// length goes on another way.
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Point } from './Drawing.ts';
import { type Sheet, growSheet } from './Sheet.ts';

/** From where to where it runs, and the two directions its section is drawn in. `cuts`: at its beginning and at its end, how much further on the cut lies for each metre along `a` and along `b`. */
export interface Course { from: Vec; to: Vec; a: Vec; b: Vec; cuts?: readonly [ Point, Point ] }

const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const areaOf = ( line: readonly Point[] ) => line.reduce( ( t, p, i ) => { const q = line[ ( i + 1 ) % line.length ]; return t + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 );

/** What lies within a closed line, as triangles: one ear after another is cut off it. Three places of the line each, wound as the line is. */
export function earsOf( line: readonly Point[] ): number[] {

	const left = line.map( ( _, i ) => i ), out: number[] = [], turn = ( a: Point, b: Point, c: Point ) => ( b[ 0 ] - a[ 0 ] ) * ( c[ 1 ] - a[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( c[ 0 ] - a[ 0 ] ), way = areaOf( line ) > 0 ? 1 : - 1;
	while ( left.length > 2 ) {

		let cut = - 1;
		for ( let i = 0; i < left.length && cut < 0; i ++ ) {

			const [ a, b, c ] = [ left[ ( i + left.length - 1 ) % left.length ], left[ i ], left[ ( i + 1 ) % left.length ] ].map( ( k ) => line[ k ] );
			if ( way * turn( a, b, c ) <= 1e-14 ) continue;
			if ( left.every( ( k ) => { const p = line[ k ]; return p === a || p === b || p === c || ! ( way * turn( a, b, p ) >= 0 && way * turn( b, c, p ) >= 0 && way * turn( c, a, p ) >= 0 ); } ) ) cut = i;

		}
		if ( cut < 0 ) cut = 0;
		out.push( left[ ( cut + left.length - 1 ) % left.length ], left[ cut ], left[ ( cut + 1 ) % left.length ] );
		left.splice( cut, 1 );

	}
	return out;

}

/** The points of a section: each corner rounded by `r` ( a corner that hardly turns stays a point ), and none further from the next than `most`. */
function stopsOf( line: readonly Point[], r: number, most: number ): Point[] {

	const m = line.length, out: Point[] = [], add = ( p: Point ) => {

		const q = out[ out.length - 1 ], n = q ? Math.ceil( Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) / most ) : 1;
		for ( let k = 1; k < n; k ++ ) out.push( [ q[ 0 ] + ( p[ 0 ] - q[ 0 ] ) * k / n, q[ 1 ] + ( p[ 1 ] - q[ 1 ] ) * k / n ] );
		if ( ! q || Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) > 1e-6 ) out.push( p );

	};
	// (begun in the middle of a side, where a seam does not show)
	add( [ ( line[ m - 1 ][ 0 ] + line[ 0 ][ 0 ] ) / 2, ( line[ m - 1 ][ 1 ] + line[ 0 ][ 1 ] ) / 2 ] );
	line.forEach( ( p, i ) => {

		const e = line[ ( i + m - 1 ) % m ], f = line[ ( i + 1 ) % m ], le = Math.hypot( e[ 0 ] - p[ 0 ], e[ 1 ] - p[ 1 ] ), lf = Math.hypot( f[ 0 ] - p[ 0 ], f[ 1 ] - p[ 1 ] ), ex = ( e[ 0 ] - p[ 0 ] ) / le, ey = ( e[ 1 ] - p[ 1 ] ) / le, fx = ( f[ 0 ] - p[ 0 ] ) / lf, fy = ( f[ 1 ] - p[ 1 ] ) / lf, k = Math.min( r, 0.4 * le, 0.4 * lf );
		if ( ex * fx + ey * fy < - 0.93 ) { add( p ); return; }
		for ( const t of [ 0, 0.3, 0.7, 1 ] ) { const g = k * ( 1 - t ) ** 2, h = k * t * t; add( [ p[ 0 ] + ex * g + fx * h, p[ 1 ] + ey * g + fy * h ] ); }

	} );
	add( out[ 0 ] );
	return out;

}

/** Grows a length of it. `line`: its section, closed; `r`: how far its corners are rounded, metres. */
export function growDrawn( mesh: GrownMesh, n: Sheet, line: readonly Point[], { from, to, a, b, cuts = [ [ 0, 0 ], [ 0, 0 ] ] }: Course, seed: number, r = 0.0008 ): void {

	const way: Vec = [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ], long = Math.hypot( ...way ), u = way.map( ( v ) => v / long ) as Vec, side = cross( a, b ), stops = stopsOf( areaOf( line ) > 0 === side[ 0 ] * u[ 0 ] + side[ 1 ] * u[ 1 ] + side[ 2 ] * u[ 2 ] > 0 ? line : [ ...line ].reverse(), r, 3 * n.fine ), last = stops.length - 1;
	const place = ( p: number, q: number, t: number ) => [ 0, 1, 2 ].map( ( e ) => from[ e ] + u[ e ] * t + a[ e ] * p + b[ e ] * q ) as Vec, ends = ( p: number, q: number ) => [ cuts[ 0 ][ 0 ] * p + cuts[ 0 ][ 1 ] * q, long + cuts[ 1 ][ 0 ] * p + cuts[ 1 ][ 1 ] * q ] as const;
	let all = 0;
	for ( let i = 1; i <= last; i ++ ) all += Math.hypot( stops[ i ][ 0 ] - stops[ i - 1 ][ 0 ], stops[ i ][ 1 ] - stops[ i - 1 ][ 1 ] );
	const skin = mesh.surface( n.surface ), first = skin.count;
	// (laid out flat its points stand as far apart as they come: only its colours are reckoned there)
	growSheet( mesh, { ...n, fine: all / last }, [ long, all ], ( s, v ) => {

		const [ p, q ] = stops[ Math.max( 0, Math.min( last, Math.round( ( v / all + 0.5 ) * last ) ) ) ], [ t0, t1 ] = ends( p, q );
		return place( p, q, t0 + ( t1 - t0 ) * ( s / long + 0.5 ) );

	}, seed );
	const rim = stops.slice( 0, - 1 ), ears = earsOf( rim ), tone = [ ...skin.tone.slice( 4 * first, 4 * first + 4 ) ] as [ number, number, number, number ], gone = skin.uv.get( 2 * first + 1 );
	for ( const e of [ 0, 1 ] as const ) {

		const start = skin.count, k = [ 0, 1, 2 ].map( ( i ) => u[ i ] - cuts[ e ][ 0 ] * a[ i ] - cuts[ e ][ 1 ] * b[ i ] ), l = ( e ? 1 : - 1 ) * Math.hypot( ...k ), look = k.map( ( v ) => v / l ) as Vec;
		for ( const [ p, q ] of rim ) skin.vertex( place( p, q, ends( p, q )[ e ] ), look, 0.5, gone, tone, 0, 0, 0 );
		// (the section goes round so that its sides look out: seen along the bar it goes one way, seen back along it the other)
		for ( let i = 0; i < ears.length; i += 3 ) skin.index.push( start + ears[ i ], start + ears[ i + ( e ? 1 : 2 ) ], start + ears[ i + ( e ? 2 : 1 ) ] );

	}

}
/** The section of a plain bar, from where to where along `a` and along `b`. */
export const oblongSection = ( a0: number, a1: number, b0: number, b1: number ): Point[] => [ [ a0, b0 ], [ a1, b0 ], [ a1, b1 ], [ a0, b1 ] ];
