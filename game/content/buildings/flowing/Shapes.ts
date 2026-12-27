// What several of the white and flowing buildings are put together of: a round floor, a level slab, a straight wall whose
// head goes up and down, a flat pane under a line.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Curved, type Lattice, type Skeleton, clippedNet, cornered, curveThrough, latticeOn, surfaceOf, within } from '../../../../packages/render/building.ts';

/** A round floor or anything level, as a skeleton takes its corners: the front first and then to the right. */
export const disc = ( r: number, n = 48, [ x, z ]: Point = [ 0, 0 ] ): Point[] => Array.from( { length: n }, ( _, k ): Point => { const a = k / n * 2 * Math.PI; return [ x + r * Math.sin( a ), z + r * Math.cos( a ) ]; } );
/** Something level with straight or drawn edges. */
export const slab = ( of: string, corners: Point[], top: number, thick: number, holes: Point[][] = [] ) => ( { as: 'floor' as const, of, corners, holes, top, thick, way: [ 1, 0, 0 ] as Vec } );
/** A straight wall whose head goes up and down: its places by the share of its length and their height. */
export const upright = ( of: string, [ ax, az ]: Point, [ bx, bz ]: Point, foot: number, head: readonly Point[] ): Curved => { const row = ( y: ( h: number ) => number ) => cornered( head.map( ( [ t, h ] ): Vec => [ ax + ( bx - ax ) * t, y( h ), az + ( bz - az ) * t ] ) ); return { of, thick: 0.6, lines: [ row( () => foot ), row( ( h ) => h ) ] }; };

/** An upright pane under a line: a flat net in the plane where z is `z`, cut to what the line and the ground shut in. The line goes from left to right over it. */
export function under( line: readonly Vec[], z: number, [ long, tall ]: Point, of: string, foot = 0 ): Skeleton[ 'nets' ][ 0 ] {

	const smooth = curveThrough( line ), ring = [ ...Array.from( { length: 80 }, ( _, k ): Point => { const p = smooth( k / 79 ); return [ p[ 0 ], p[ 1 ] ]; } ) ], x = ring.map( ( p ) => p[ 0 ] ), y = ring.map( ( p ) => p[ 1 ] ), box = [ Math.min( ...x ), Math.max( ...x ), foot, Math.max( ...y ) ], flat = surfaceOf( { lines: [ 0, 1 ].map( ( j ) => [ 0, 1 ].map( ( i ): Vec => [ box[ i ], box[ 2 + j ], z ] ) ), thick: 0.1 } ), area = { corners: [ ...ring, [ x[ x.length - 1 ], foot ], [ x[ 0 ], foot ] ] as Point[], holes: [] };
	return { of, ...clippedNet( latticeOn( flat, { as: 'squares', long, tall } ), [ ( { at } ) => within( area, at[ 0 ], at[ 1 ] ) + 1e-4 ] ) as Lattice };

}
