// What is flat and goes along a line on something: a strap over a bag, a thong wound round a grip, a hoop of iron, a
// strip of split bamboo.
//
// Its section is drawn along the line ( Swept.ts ) with its broad side on what it lies on, so it turns with that. A
// strip that is wound lies with one edge on the turn before it.
import { type Vec, cross, dot, squareTo, turn, unit } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Point } from './Drawing.ts';
import { wayOf } from './Pipe.ts';
import { evenly } from './Rope.ts';
import type { Sheet } from './Sheet.ts';
import { growSwept } from './Swept.ts';

export interface Band extends Omit<Sheet, 'thick' | 'back' | 'unshut'> {
	/** its section: how wide and how thick, metres; or its outline, across and out */
	wide: number;
	thick: number;
	section?: readonly Point[];
	/** how far its corners are rounded, metres */
	r?: number;
	/** how much narrower and thinner it is at its two ends, shares, and over how much of its length that comes, metres */
	ends?: { less: number; over: number };
}

/** A section with its corners taken off: a cut strip of leather is as good as square, webbing is round at its edges. */
export const flatSection = ( wide: number, thick: number ): Point[] => {

	const c = 0.35 * thick, w = wide / 2, t = thick / 2;
	return [ [ - w, - t + c ], [ - w + c, - t ], [ w - c, - t ], [ w, - t + c ], [ w, t - c ], [ w - c, t ], [ - w + c, t ], [ - w, t - c ] ];

};

/** Lays it along `points`, the middle of its section on them. `out`: the way its face looks at each of them; `lean`: how far it is turned about its own line, radians, as each turn of a winding is by the one it lies on. */
export function growBand( mesh: GrownMesh, n: Band, points: readonly Vec[], out: readonly Vec[] | Readonly<Vec>, seed: number, { closed = false, lean = 0 }: { closed?: boolean; lean?: number } = {} ): void {

	const step = Math.max( n.along ?? n.fine, 0.0004 ), line = evenly( points, step ), way = wayOf( line ), count = line.length, many = Array.isArray( out[ 0 ] );
	const list = out as readonly Vec[], looks = ( f: number ): Vec => {

		if ( ! many ) return out as Vec;
		const u = f * ( list.length - 1 ), i = Math.min( list.length - 2, Math.floor( u ) ), t = u - i;
		return [ 0, 1, 2 ].map( ( a ) => list[ i ][ a ] * ( 1 - t ) + list[ i + 1 ][ a ] * t ) as Vec;

	};
	const at = ( i: number ): Vec => closed ? line[ ( i + count - 1 ) % ( count - 1 ) ] : line[ Math.max( 0, Math.min( count - 1, i ) ) ];
	// (its section is all there is to it: the sheet that is laid round that has no thickness of its own)
	growSwept( mesh, { ...n, along: step, thick: 0 }, n.section ?? flatSection( n.wide, n.thick ), way.long, ( f ) => {

		const u = f * ( count - 1 ), i = Math.min( count - 2, Math.floor( u ) ), k = u - i, p = line[ i ], q = line[ i + 1 ], a = at( i - 1 ), b = at( i + 2 );
		// (which way it runs, from a little before to a little after, so that it does not turn from one point to the next)
		const t = unit( [ 0, 1, 2 ].map( ( c ) => ( q[ c ] - a[ c ] ) * ( 1 - k ) + ( b[ c ] - p[ c ] ) * k ) as Vec ), o = squareTo( looks( f ), t ), up = lean ? turn( o, t, lean ) : o, side = cross( up, t );
		const s = Math.min( f, 1 - f ) * way.long, size = n.ends ? 1 - n.ends.less * Math.max( 0, 1 - s / n.ends.over ) ** 2 : 1;
		return { at: [ 0, 1, 2 ].map( ( c ) => p[ c ] * ( 1 - k ) + q[ c ] * k ) as Vec, a: side, b: up, size: [ size, size ] };

	}, seed, { r: n.r ?? 0.2 * n.thick, closed } );

}

/** The way out of a solid at each place of a line, evened over its neighbours: what lies on it looks that way. */
export function outOf( solid: ( x: number, y: number, z: number, out: Vec ) => number, points: readonly Vec[], over = 6 ): Vec[] {

	const own = points.map( ( p ) => { const o: Vec = [ 0, 0, 0 ]; solid( p[ 0 ], p[ 1 ], p[ 2 ], o ); return o; } );
	return own.map( ( o, i ) => {

		const sum: Vec = [ 0, 0, 0 ];
		for ( let k = - over; k <= over; k ++ ) { const q = own[ i + k ]; if ( q && dot( q, o ) > 0 ) for ( let a = 0; a < 3; a ++ ) sum[ a ] += q[ a ]; }
		return unit( sum );

	} );

}
