// A bamboo's cane: hollow lengths between joints. At each joint a sharp lip where the sheath stood
// and a round ring just over it, and under the lip the white bloom that rubs off with the years. The
// lengths are short at the foot, longest at a third or so of the height, and short again at the tip,
// as they are in every bamboo. Its branches stand on the joints and nowhere else.
import { type Rng, smoothstep } from '../../util/noise.ts';
import { mix, vary } from './Axis.ts';

export interface Cane {
	/** the longest length between two joints, metres, and the first and the last as a share of it */
	joint: number;
	short: readonly [ number, number ];
	/** how far lip and ring stand out, as a share of the radius */
	ridge: number;
	/** the white bloom under a lip: how far it goes to the surface's youngest colour, 0 to 1 */
	bloom?: number;
	/** how far the lengths at the foot swell between their joints, as a share of the radius, and over what share of the height that goes */
	swell?: readonly [ number, number ];
}

export interface Jointed {
	/** the places of its joints, 0 to 1 */
	joints: number[];
	/** the rows of its mesh, close together at each joint */
	rows: number;
	spaced: ( share: number ) => number;
	shape: ( angle: number, u: number ) => number;
	/** the age there, from the cane's own */
	aged: ( age: number, u: number ) => number;
}

/** across a joint, in radii from it: where the mesh has a row */
const ACROSS = [ - 1.3, - 0.7, - 0.3, - 0.12, - 0.05, 0, 0.06, 0.13, 0.21, 0.29, 0.38, 0.52, 0.9 ];

export function caned( cane: Cane, length: number, radius: ( u: number ) => number, rng: Rng ): Jointed {

	const { ridge, bloom = 0, swell } = cane, joints: number[] = [];
	for ( let u = 0; ; ) {

		const long = u < 0.35 ? mix( cane.short[ 0 ], 1, smoothstep( 0, 0.35, u ) ) : mix( 1, cane.short[ 1 ], ( u - 0.35 ) / 0.65 );
		u += cane.joint * long * vary( rng, 0.07 ) / length;
		if ( u > 0.985 ) break;
		joints.push( u );

	}
	const stops = [ 0, 1 ];
	joints.forEach( ( u, k ) => {

		const r = radius( u ) / length, before = k > 0 ? joints[ k - 1 ] : 0;
		for ( const d of ACROSS ) if ( u + d * r > 0 && u + d * r < 1 ) stops.push( u + d * r );
		for ( let i = 1; i < 5; i ++ ) stops.push( mix( before, u, i / 5 ) );

	} );
	stops.sort( ( a, b ) => a - b );
	const over = ( u: number ) => {

		let k = joints.length;
		while ( k > 0 && joints[ k - 1 ] > u ) k --;
		return k;

	};
	return {
		joints, rows: stops.length - 1, spaced: ( share ) => stops[ Math.round( share * ( stops.length - 1 ) ) ],
		shape: ( _angle, u ) => {

			const k = over( u ), r = radius( u ) / length;
			let f = 1;
			// (a joint is seen from both of its sides)
			for ( const j of [ k - 1, k ] ) if ( j >= 0 && j < joints.length ) {

				const d = ( u - joints[ j ] ) / r;
				f += ridge * ( 0.75 * Math.exp( - ( ( d / 0.05 ) ** 2 ) ) + Math.exp( - ( ( ( d - 0.27 ) / 0.11 ) ** 2 ) ) - 0.35 * Math.exp( - ( ( ( d - 0.75 ) / 0.35 ) ** 2 ) ) );

			}
			if ( swell ) {

				const a = k > 0 ? joints[ k - 1 ] : 0, b = k < joints.length ? joints[ k ] : 1;
				// (a hair past the end the sine is below nought, and a broken power of that is no number)
				f += swell[ 0 ] * ( 1 - smoothstep( 0, swell[ 1 ], u ) ) * ( Math.max( 0, Math.sin( Math.PI * ( u - a ) / ( b - a ) ) ) ** 0.8 - 0.35 );

			}
			return f;

		},
		aged: ( age, u ) => {

			const k = over( u ), r = radius( u ) / length;
			// (the bloom under the joint over it; the lip's own dry edge)
			const under = k < joints.length ? ( joints[ k ] - u ) / r : 9, above = k > 0 ? ( u - joints[ k - 1 ] ) / r : 9, powder = bloom * smoothstep( 1.6, 0.25, under ) * smoothstep( 0.02, 0.09, under );
			return Math.min( 1, mix( age, 0, powder ) + 0.22 * Math.exp( - ( ( Math.min( under, above ) / 0.07 ) ** 2 ) ) );

		},
	};

}
