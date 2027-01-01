// A crystal, and many of them on one root.
//
// Every face of a crystal is a plane that has moved outward as it grew, each at a pace of its own, so it is no more
// than a list of planes: six round it and six that close its end, and what makes it look grown and not cut is that no
// two of them stand equally far out. Now and then one of them has a step, where two crystals grew as one.
//
// It is a form ( Form.ts ), so it is grown, chipped and coloured as a stone is. Its length goes along x, its root is at 0.
import { type Rng, mulberry32 } from '../util/noise.ts';
import { type Vec, cross, gauss, squareTo, unit } from '../vegetation/grown/Axis.ts';
import type { Form, Placed, Plane } from './Form.ts';

export interface Crystal {
	/** how long and how thick, metres */
	long: number;
	thick: number;
	/** how many faces go round it: six for quartz, four or eight for others */
	sides?: number;
	/** how steep its point is: the slope of the faces that close it, rise over run; and how unequal its faces are, 0 to 1 */
	steep?: number;
	uneven?: number;
	/** it is closed at both ends, as one that grew loose in clay */
	both?: boolean;
	/** broken off across: a share of its length that is left */
	broken?: number;
}

export function crystalOf( { long, thick, sides = 6, steep = 1.35, uneven = 0.5, both = false, broken }: Crystal, seed: number ): Form {

	const rng = mulberry32( seed ), r = thick / 2, planes: Plane[] = [], turn = rng() * 6.28, slope = Math.hypot( 1, steep );
	const round = Array.from( { length: sides }, ( _, k ) => ( { a: turn + k / sides * 2 * Math.PI, out: r * ( 1 - 0.42 * uneven * rng() ) } ) );
	for ( const { a, out } of round ) planes.push( [ 0, Math.cos( a ), Math.sin( a ), out ] );
	/** The faces that close an end at `tip`. Every second one stands further out, and the edges of the point meet in no one place: a crystal has a threefold turn under its sixfold one. */
	const close = ( way: 1 | - 1 ) => round.forEach( ( { a }, k ) => planes.push( [ way / slope, steep * Math.cos( a ) / slope, steep * Math.sin( a ) / slope, ( long + uneven * r * ( ( k % 2 ? 0.7 : 0.05 ) + 0.5 * rng() ) ) / slope ] ) );
	if ( broken !== undefined ) {

		const n = unit( [ 1, 0.35 * gauss( rng ), 0.35 * gauss( rng ) ] );
		planes.push( [ ...n, n[ 0 ] * long * broken ] );

	} else close( 1 );
	if ( both ) close( - 1 );
	else planes.push( [ - 1, 0, 0, 0 ] );
	return { kind: 'cut', planes, low: [ both ? - long - 0.8 * r : 0, - r, - r ], high: [ broken === undefined ? long + 0.8 * r : long * broken + r, r, r ] };

}

export interface Cluster {
	count: number;
	/** how long the longest is and the shortest, how thick each against its length */
	long: readonly [ number, number ];
	thick: readonly [ number, number ];
	/** how far from the middle they root, metres, and how far they lean out there, radians */
	spread: number;
	lean: number;
	sides?: number;
	steep?: number;
	uneven?: number;
}

/** Crystals from one root, the longest in the middle, up along y. */
export function clusterOf( { count, long, thick, spread, lean, ...of }: Cluster, seed: number ): Placed[] {

	const rng: Rng = mulberry32( seed );
	return Array.from( { length: count }, ( _, k ): Placed => {

		const far = Math.sqrt( k / count ), a = 2.39996 * k + 0.6 * rng(), L = long[ 1 ] + ( long[ 0 ] - long[ 1 ] ) * ( 1 - far ) ** 1.2 * ( 0.75 + 0.25 * rng() ), tilt = lean * far * ( 0.7 + 0.6 * rng() );
		const x = unit( [ Math.sin( tilt ) * Math.cos( a ), Math.cos( tilt ), Math.sin( tilt ) * Math.sin( a ) ] ), y = unit( squareTo( [ Math.cos( a ), 0.01, Math.sin( a ) ], x ) ), z = cross( x, y );
		return { form: crystalOf( { long: L, thick: L * ( thick[ 0 ] + ( thick[ 1 ] - thick[ 0 ] ) * rng() ), ...of }, Math.floor( rng() * 1e9 ) ), at: [ spread * far * Math.cos( a ), - 0.12 * L, spread * far * Math.sin( a ) ], turn: anglesOf( x, y, z ) };

	} );

}

/** The three turns, about x, then y, then z, that take the axes to these. */
function anglesOf( x: Vec, y: Vec, z: Vec ): Vec {

	const b = Math.asin( Math.max( - 1, Math.min( 1, - x[ 2 ] ) ) );
	return [ Math.atan2( y[ 2 ], z[ 2 ] ), b, Math.atan2( x[ 1 ], x[ 0 ] ) ];

}
