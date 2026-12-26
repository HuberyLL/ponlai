// Fields on a wall's face that are covered with something of their own: the bands round a portal, the two
// corners over an arch, a dado of tiles, a belt round a tower, a slab of carved plaster.
//
// A field is an area on a face, or on a round one unrolled, and a name. What covers it is said in a list.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { type ArchShape, halfAt, outlineOf } from './Arches.ts';
import type { Area, Spot } from './Areas.ts';

/** `at`: the place on the face from which its area is measured, to the right along the face and up; `out`: the way it looks. `round`: the face goes round something that thick ( radius, metres ), its middle so far behind `at`; the area's numbers then go along its round. */
export interface Panel { of: string; at: Vec; along: Vec; out: Vec; area: Area; round?: number }

/** An oblong. */
export const oblongArea = ( x0: number, x1: number, y0: number, y1: number ): Area => ( { corners: [ [ x0, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ] ], holes: [] } );
/** The outline of an opening with an arch over it, its middle at `x`, from its foot up. */
export function archArea( { arch, wide, foot, spring, rise }: { arch: ArchShape; wide: number; foot: number; spring: number; rise: number }, x = 0, out = 0 ): Spot[] {

	const half = outlineOf( { as: arch, wide, rise }, out, 0.12 ), right = half.map( ( [ a, b ] ): Spot => [ x + a, spring + b ] );
	return [ [ x - wide / 2 - out, foot ], [ x + wide / 2 + out, foot ], ...right, ...half.slice( 0, - 1 ).reverse().map( ( [ a, b ] ): Spot => [ x - a, spring + b ] ) ];

}
/** The bands round a field, one within the other from its outer edge: up its two sides and across its head, mitred at the corners. */
export function framing( [ x0, x1, y0, y1 ]: readonly [ number, number, number, number ], bands: ReadonlyArray<readonly [ of: string, wide: number ]> ): Array<{ of: string; area: Area }> {

	let d = 0;
	return bands.flatMap( ( [ of, w ] ) => {

		const a = d, b = d + w;
		d = b;
		return [
			{ of, area: { corners: [ [ x0 + a, y0 ], [ x0 + b, y0 ], [ x0 + b, y1 - b ], [ x0 + a, y1 - a ] ], holes: [] } },
			{ of, area: { corners: [ [ x1 - b, y0 ], [ x1 - a, y0 ], [ x1 - a, y1 - a ], [ x1 - b, y1 - b ] ], holes: [] } },
			{ of: `${ of } level`, area: { corners: [ [ x0 + b, y1 - b ], [ x1 - b, y1 - b ], [ x1 - a, y1 - a ], [ x0 + a, y1 - a ] ], holes: [] } },
		] as Array<{ of: string; area: Area }>;

	} );

}
/** What lies between an arch and the oblong round it: its two corners. `ring`: how far outside the arch it begins. */
export function spandrels( arch: { arch: ArchShape; wide: number; spring: number; rise: number }, x: number, ring: number, [ x0, x1, y0, y1 ]: readonly [ number, number, number, number ] ): Area {

	const line: Spot[] = [], n = 24, one = { as: arch.arch, wide: arch.wide, rise: arch.rise }, top = Math.min( y1, arch.spring + arch.rise + 1.5 * ring );
	for ( let i = 0; i <= n; i ++ ) { const y = Math.max( y0, arch.spring ) + ( top - Math.max( y0, arch.spring ) ) * i / n; line.push( [ Math.min( ( x1 - x0 ) / 2 - 0.001, halfAt( one, ring, y - arch.spring ) ), y ] ); }
	const right = line.map( ( [ a, y ] ): Spot => [ x + a, y ] ), left = line.map( ( [ a, y ] ): Spot => [ x - a, y ] ).reverse(), side = arch.wide / 2 + ring;
	return { corners: [ [ x0, y0 ], ...y0 < arch.spring ? [ [ x - side, y0 ] as const ] : [], ...left.reverse(), ...right.reverse(), ...y0 < arch.spring ? [ [ x + side, y0 ] as const ] : [], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ] ], holes: [] };

}
