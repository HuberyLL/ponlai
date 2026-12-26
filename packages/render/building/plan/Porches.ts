// A gable on columns: the roof over a ring of them, the mouldings that climb its two edges and the wall that closes
// it; and a pair of columns with a gable of their own before a door, a window or a niche.
import { type Order, colonnade, raked, sizesOf } from './Orders.ts';
import { and, walledAs } from './Fronted.ts';
import type { Corner } from './Roof.ts';
import { type Skeleton, type Wall, bones, together } from './Skeleton.ts';
import { roofed } from './Works.ts';

/** The gable's roof over a ring of axes on which columns so high carry an entablature: its covering, what climbs its edges, the wall that closes it. */
export function gabled( order: Order, corners: readonly Corner[], level: number, d: number, slope: number, { front = true, back = true, rafter = 0.16, cover = 0.1 }: { front?: boolean; back?: boolean; rafter?: number; cover?: number } = {} ): Skeleton {

	const { out, face } = sizesOf( order, d ), top = level + sizesOf( order, d ).entablature, [ a, b, c, e ] = corners, long = b[ 0 ] - a[ 0 ], up = slope * out, all: Skeleton[] = [ roofed( corners, top + up - rafter, { closing: { as: 'gables', over: out - 0.18 * d }, pitch: Math.atan( slope ) * 180 / Math.PI, eave: out + 0.02, rafter, cover, toward: true } ) ];
	for ( const [ on, p, q ] of [ [ front, a, b ], [ back, c, e ] ] as const ) {

		if ( ! on ) continue;
		const s = Math.sign( q[ 0 ] - p[ 0 ] ), z = p[ 1 ] + s * ( face - 0.17 * d ), wall: Wall = walledAs( { from: [ p[ 0 ], top, z ], to: [ q[ 0 ], top, z ], thick: 0.34 * d, head: [ [ 0, up - 0.06 * d ], [ long / 2, up - 0.06 * d + slope * long / 2 ], [ long, up - 0.06 * d ] ] }, 'tympanum', 'pediment' );
		all.push( and( bones( { walls: [ wall ] } ), raked( order, [ p[ 0 ], top, p[ 1 ] ], [ q[ 0 ], top, q[ 1 ] ], d, slope ) ) );

	}
	return together( ...all );

}
/** Two columns before a wall with a gable over them, for a door or a niche: `at` is where its middle meets the wall. */
export function porch( order: Order, [ x, z ]: Corner, { d, wide, out, foot = 0, slope = 0.4 }: { d: number; wide: number; out: number; foot?: number; slope?: number } ): Skeleton {

	const corners: Corner[] = [ [ x - wide / 2, z + out ], [ x + wide / 2, z + out ], [ x + wide / 2, z ], [ x - wide / 2, z ] ];
	return together( colonnade( order, { d, line: [ corners[ 3 ], corners[ 0 ], corners[ 1 ], corners[ 2 ] ], bays: [ [ out ], [ wide ], [ out ] ], foot, without: [ 0, 3 ] } ), gabled( order, corners, foot + order.column * d, d, slope, { back: false, rafter: 0.08, cover: 0.05 } ) );

}
