// What has one section and goes along a bent line: a rib of concrete, the rolled edge of a shell, a gutter that
// follows a roof, a tube, a strip in a joint.
//
// A length that is straight is drawn ( Drawn.ts ). Here every place of the line has two directions of its own that
// the section is drawn in, so it turns with whatever it lies on, and it may be larger in one place than in another,
// as a bone is. Its corners are met exactly and rounded a little. A section that is not closed is a lip: it has one
// face, to the left of the way it is drawn, seen with the line running away from the eye.
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Point } from './Drawing.ts';
import { earsOf } from './Drawn.ts';
import { type Sheet, growSheet } from './Sheet.ts';

/** A place of the line, the directions of the section's first number and of its second there, and how many times as large it is along each. */
export interface Frame { at: Vec; a: Vec; b: Vec; size?: readonly [ number, number ] }

const areaOf = ( line: readonly Point[] ) => line.reduce( ( t, p, i ) => { const q = line[ ( i + 1 ) % line.length ]; return t + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 );

/** The points of a section, its corners rounded by `r` ( one that hardly turns stays a point ), none further from the next than `most`. */
function pointsOf( line: readonly Point[], r: number, most: number, open: boolean ): Point[] {

	const m = line.length, out: Point[] = [], add = ( p: Point ) => {

		const q = out[ out.length - 1 ], d = q ? Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) : 1, n = q ? Math.ceil( d / most ) : 1;
		for ( let k = 1; k < n; k ++ ) out.push( [ q[ 0 ] + ( p[ 0 ] - q[ 0 ] ) * k / n, q[ 1 ] + ( p[ 1 ] - q[ 1 ] ) * k / n ] );
		if ( d > 1e-6 ) out.push( p );

	};
	if ( ! open ) add( [ ( line[ m - 1 ][ 0 ] + line[ 0 ][ 0 ] ) / 2, ( line[ m - 1 ][ 1 ] + line[ 0 ][ 1 ] ) / 2 ] );
	line.forEach( ( p, i ) => {

		if ( open && ( i === 0 || i === m - 1 ) ) { add( p ); return; }
		const e = line[ ( i + m - 1 ) % m ], f = line[ ( i + 1 ) % m ], le = Math.hypot( e[ 0 ] - p[ 0 ], e[ 1 ] - p[ 1 ] ) || 1, lf = Math.hypot( f[ 0 ] - p[ 0 ], f[ 1 ] - p[ 1 ] ) || 1, x: Point = [ ( e[ 0 ] - p[ 0 ] ) / le, ( e[ 1 ] - p[ 1 ] ) / le ], y: Point = [ ( f[ 0 ] - p[ 0 ] ) / lf, ( f[ 1 ] - p[ 1 ] ) / lf ], k = Math.min( r, 0.4 * le, 0.4 * lf );
		if ( k < 1e-6 || x[ 0 ] * y[ 0 ] + x[ 1 ] * y[ 1 ] < - 0.93 ) { add( p ); return; }
		for ( const t of [ 0, 0.3, 0.7, 1 ] ) { const g = k * ( 1 - t ) ** 2, h = k * t * t; add( [ p[ 0 ] + x[ 0 ] * g + y[ 0 ] * h, p[ 1 ] + x[ 1 ] * g + y[ 1 ] * h ] ); }

	} );
	if ( ! open ) add( out[ 0 ] );
	return out;

}

const less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];

/** Grows it. `long`: how far it goes, metres; `frame`: what is said of the line at a share of its way. `closed`: the line comes back to where it began; `open`: the section is a lip. */
export function growSwept( mesh: GrownMesh, n: Sheet, line: readonly Point[], long: number, frame: ( t: number ) => Frame, seed: number, { r = 0.0008, closed = false, open = false }: { r?: number; closed?: boolean; open?: boolean } = {} ): void {

	const { a, b } = frame( 0.5 ), u = less( frame( 0.505 ).at, frame( 0.495 ).at ), side = ( a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ] ) * u[ 0 ] + ( a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ] ) * u[ 1 ] + ( a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ) * u[ 2 ] > 0;
	const stops = pointsOf( open || areaOf( line ) > 0 === side ? line : [ ...line ].reverse(), r, 3 * n.fine, open ), last = stops.length - 1, known = new Map<number, Frame>();
	// ( a whole ring of points stands at one share: asked once )
	const framed = ( t: number ): Frame => { let f = known.get( t ); if ( ! f ) known.set( t, f = frame( t ) ); return f; }, place = ( [ p, q ]: Point, t: number ): Vec => { const f = framed( t ), [ k, l ] = f.size ?? [ 1, 1 ]; return [ 0, 1, 2 ].map( ( e ) => f.at[ e ] + f.a[ e ] * p * k + f.b[ e ] * q * l ) as Vec; };
	let all = 0;
	for ( let i = 1; i <= last; i ++ ) all += Math.hypot( stops[ i ][ 0 ] - stops[ i - 1 ][ 0 ], stops[ i ][ 1 ] - stops[ i - 1 ][ 1 ] );
	const skin = mesh.surface( n.surface ), first = skin.count;
	// ( laid out flat its points stand as far apart as they come: only its colours are reckoned there )
	growSheet( mesh, { ...n, fine: all / last, along: n.along ?? n.fine }, [ long, all ], ( s, v ) => place( stops[ Math.max( 0, Math.min( last, Math.round( ( v / all + 0.5 ) * last ) ) ) ], Math.max( 0, Math.min( 1, s / long + 0.5 ) ) ), seed );
	if ( closed || open ) return;
	const rim = stops.slice( 0, - 1 ), ears = earsOf( rim ), tone = [ ...skin.tone.slice( 4 * first, 4 * first + 4 ) ] as [ number, number, number, number ], gone = skin.uv.get( 2 * first + 1 );
	for ( const e of [ 0, 1 ] as const ) {

		const start = skin.count, f = framed( e ), k: Vec = [ f.a[ 1 ] * f.b[ 2 ] - f.a[ 2 ] * f.b[ 1 ], f.a[ 2 ] * f.b[ 0 ] - f.a[ 0 ] * f.b[ 2 ], f.a[ 0 ] * f.b[ 1 ] - f.a[ 1 ] * f.b[ 0 ] ], l = ( ( e === 1 ) === side ? 1 : - 1 ) * ( Math.hypot( ...k ) || 1 ), look: Vec = [ k[ 0 ] / l, k[ 1 ] / l, k[ 2 ] / l ];
		for ( const p of rim ) skin.vertex( place( p, e ), look, 0.5, gone, tone, 0, 0, 0 );
		for ( let i = 0; i < ears.length; i += 3 ) skin.index.push( start + ears[ i ], start + ears[ i + ( e ? 1 : 2 ) ], start + ears[ i + ( e ? 2 : 1 ) ] );

	}

}
