// Rays that run out from one point over a sheet and part to fill it: how a table coral, an
// elkhorn's palm and a sea fan are laid out.
//
// Every ray grows on outward at the rim, and where two have drawn apart by more than their room
// another starts between them. So their distance from one another is the same in the middle as at
// the rim, whatever the sheet's outline. The sheet itself is flat here: `r` metres out and an angle;
// who asks bends it.
import type { Rng } from '../util/noise.ts';
import { gauss } from '../vegetation/grown/Axis.ts';

export interface Knot {
	r: number;
	a: number;
	/** the knot it grew from, -1 at the start */
	from: number;
	/** metres to the rim along what grew on from it, the longest way */
	left: number;
}

export interface Spread {
	/** the angle it fills, radians, about 0 */
	sector: number;
	/** metres: where the first knots lie, how far apart the rays keep, and from one knot to the next along a ray */
	start: number;
	room: number;
	step: number;
	/** how uneven, 0 to 1 */
	loose: number;
}

/** `rim`: how far out the sheet reaches at an angle, metres. */
export function spreadRays( { sector, start, room, step, loose }: Spread, rim: ( a: number ) => number, rng: Rng ): Knot[] {

	const whole = sector > 6.28, knots: Knot[] = [];
	let last: number[] = [];
	const first = Math.max( 1, Math.round( sector * start / room ) );
	for ( let i = 0; i < first; i ++ ) last.push( knots.push( { r: start, a: whole ? i / first * sector : ( ( i + 0.5 ) / first - 0.5 ) * sector, from: - 1, left: 0 } ) - 1 );
	while ( last.length ) {

		const next: number[] = [], r0 = knots[ last[ 0 ] ].r, r1 = r0 + step;
		last.sort( ( p, q ) => knots[ p ].a - knots[ q ].a );
		last.forEach( ( k, i ) => {

			const { a } = knots[ k ], grow = ( to: number ) => {

				const at = to + gauss( rng ) * loose * 0.28 * room / r1;
				if ( r1 < rim( at ) && ( whole || Math.abs( at ) < sector / 2 ) ) next.push( knots.push( { r: r1 + gauss( rng ) * loose * 0.12 * step, a: at, from: k, left: 0 } ) - 1 );

			};
			// (the room on either side of it, at the new ring)
			const before = i > 0 ? knots[ last[ i - 1 ] ].a : whole ? knots[ last[ last.length - 1 ] ].a - 2 * Math.PI : - sector / 2 - 0.5 * room / r1;
			const after = i < last.length - 1 ? knots[ last[ i + 1 ] ].a : whole ? knots[ last[ 0 ] ].a + 2 * Math.PI : sector / 2 + 0.5 * room / r1;
			const width = ( after - before ) / 2 * r1, many = Math.max( 1, Math.min( 3, Math.floor( width / room + 0.35 + 0.3 * loose * ( rng() - 0.5 ) ) ) );
			// (crowded by its neighbours it ends here)
			if ( width < 0.62 * room ) return;
			const middle = ( before + after ) / 4 + a / 2;
			for ( let m = 0; m < many; m ++ ) grow( middle + ( ( m + 0.5 ) / many - 0.5 ) * width / r1 );

		} );
		last = next;

	}
	for ( let i = knots.length - 1; i >= 0; i -- ) {

		const k = knots[ i ], f = k.from >= 0 ? knots[ k.from ] : null;
		if ( f ) f.left = Math.max( f.left, k.left + Math.hypot( k.r - f.r, ( k.a - f.a ) * k.r ) );

	}
	return knots;

}

/** The rays as lines from the rim inward, each up to the knot where a longer one takes over; their knots' numbers, from the foot out. */
export function linesOf( knots: readonly Knot[] ): number[][] {

	const heir = new Int32Array( knots.length ).fill( - 1 ), lines: number[][] = [];
	knots.forEach( ( k, i ) => {

		if ( k.from < 0 ) return;
		const h = heir[ k.from ], on = ( q: number ) => knots[ q ].left + Math.abs( knots[ q ].a - knots[ k.from ].a ) * - 0.2 * k.r;
		if ( h < 0 || on( i ) > on( h ) ) heir[ k.from ] = i;

	} );
	knots.forEach( ( k, i ) => {

		if ( k.from >= 0 && heir[ k.from ] === i ) return;
		// (a line of its own begins here; it starts on the one it left)
		const line = k.from >= 0 ? [ k.from ] : [];
		for ( let q = i; q >= 0; q = heir[ q ] ) line.push( q );
		if ( line.length > 1 ) lines.push( line );

	} );
	return lines;

}
