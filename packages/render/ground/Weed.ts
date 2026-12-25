// Brown seaweed on the shore's rock: tufts of flat fronds that fork again and again, hang by their own
// weight and lie on the rock where they meet it.
import { chance } from './Mass.ts';
import type { Growth, Place, PlaceNumbers } from './Places.ts';

type Vec = [ number, number, number ];

export interface WeedNumbers {
	places: PlaceNumbers;
	/** fronds to a tuft and how wide the holdfast is, metres */
	fronds: readonly [ number, number ];
	foot: number;
	/** a frond's length, its width, the distance between its forks, metres, and the angle of a fork */
	length: readonly [ number, number ];
	width: number;
	fork: number;
	angle: number;
	/** how heavy it is: how fast it turns down, per metre */
	weight: number;
	/** colours at the foot, along the frond and at its tips */
	colour: readonly [ Vec, Vec, Vec ];
}

const STEP = 0.008;

const unit = ( v: Vec ): Vec => {

	const l = Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] ) || 1;
	return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ];

};
const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const plus = ( a: Vec, b: Vec, k: number ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];

/** Adds one tuft to `out`. `solid` tells whether a point is in the rock. */
export function growWeed( place: Place, n: WeedNumbers, solid: ( x: number, y: number, z: number ) => boolean, out: Growth ): void {

	const up: Vec = [ place.nx, place.ny, place.nz ];
	let roll = 100;
	const r = (): number => chance( place.key, roll ++ ), s = (): number => r() * 2 - 1;
	const t = unit( cross( up, Math.abs( up[ 1 ] ) < 0.9 ? [ 0, 1, 0 ] : [ 1, 0, 0 ] ) ), b = cross( up, t ), size = 0.6 + 0.8 * r();

	const strand = ( from: Vec, way: Vec, face: Vec, left: number, whole: number, order: number, shade: number ): void => {

		let p = from, d = way, side = unit( cross( d, face ) );
		const run = Math.min( left, n.fork * ( 0.6 + 0.8 * r() ) ), last = run >= left - 0.004 || order > 6, steps = Math.max( 2, Math.round( run / STEP ) );
		const bend = s() * 7, curl = s() * 5, first = out.position.length / 3;
		for ( let i = 0; i <= steps; i ++ ) {

			const f = i / steps, along = 1 - ( left - run * f ) / whole;
			side = unit( plus( side, d, - ( side[ 0 ] * d[ 0 ] + side[ 1 ] * d[ 1 ] + side[ 2 ] * d[ 2 ] ) ) );
			const q = cross( side, d ), w = n.width * ( 0.55 + 0.45 * Math.min( 1, along * 3 ) ) * ( last ? Math.min( 1, ( 1 - f ) * 2.6 + 0.12 ) : 1 ) * ( 0.85 + 0.3 * shade );
			// (folded a little along its rib)
			out.position.push( ...plus( plus( p, side, - w / 2 ), q, w * 0.16 ), ...p, ...plus( plus( p, side, w / 2 ), q, w * 0.16 ) );
			out.normal.push( ...unit( plus( q, side, 0.35 ) ), ...q, ...unit( plus( q, side, - 0.35 ) ) );
			const [ c0, c1, c2 ] = n.colour, tip = last ? f * f : 0;
			for ( let k = 0; k < 3; k ++ ) for ( let c = 0; c < 3; c ++ ) {

				const m = c0[ c ] + ( c1[ c ] - c0[ c ] ) * Math.min( 1, along * 1.5 );
				out.tint.push( ( m + ( c2[ c ] - m ) * tip ) * ( k === 1 ? 0.75 : 1 ) * ( 0.65 + 0.7 * shade ) );

			}
			if ( i > 0 ) {

				const a = first + ( i - 1 ) * 3;
				out.index.push( a, a + 1, a + 4, a, a + 4, a + 3, a + 1, a + 2, a + 5, a + 1, a + 5, a + 4 );

			}
			if ( i === steps ) break;
			const step = run / steps;
			d = unit( [ d[ 0 ] + side[ 0 ] * bend * step, d[ 1 ] + side[ 1 ] * bend * step - n.weight * step * ( 0.3 + along ), d[ 2 ] + side[ 2 ] * bend * step ] );
			d = unit( plus( d, q, curl * step ) );
			let to = plus( p, d, step );
			for ( let k = 1; k < 6 && solid( to[ 0 ], to[ 1 ], to[ 2 ] ); k ++ ) {

				d = unit( plus( d, up, 0.35 * k ) );
				to = plus( p, d, step );

			}
			p = to;

		}
		if ( last ) return;
		const q = cross( side, d ), rest = left - run;
		for ( const way of [ - 1, 1 ] ) {

			const a = way * n.angle * ( 0.6 + 0.8 * r() ), e = unit( plus( plus( [ d[ 0 ] * Math.cos( a ), d[ 1 ] * Math.cos( a ), d[ 2 ] * Math.cos( a ) ], side, Math.sin( a ) ), q, 0.25 * s() ) );
			strand( p, e, q, rest * ( way < 0 ? 1 : 0.55 + 0.45 * r() ), whole, order + 1, shade );

		}

	};

	const count = Math.round( ( n.fronds[ 0 ] + ( n.fronds[ 1 ] - n.fronds[ 0 ] ) * r() ) * size );
	for ( let i = 0; i < count; i ++ ) {

		const a = r() * 6.2832, far = Math.sqrt( r() ), foot = n.foot * size * far, c = Math.cos( a ), e = Math.sin( a );
		const from: Vec = [ place.x + ( t[ 0 ] * c + b[ 0 ] * e ) * foot, place.y + ( t[ 1 ] * c + b[ 1 ] * e ) * foot, place.z + ( t[ 2 ] * c + b[ 2 ] * e ) * foot ];
		const lean = 0.25 + 0.9 * far, way = unit( [ up[ 0 ] + ( t[ 0 ] * c + b[ 0 ] * e ) * lean, up[ 1 ] + ( t[ 1 ] * c + b[ 1 ] * e ) * lean, up[ 2 ] + ( t[ 2 ] * c + b[ 2 ] * e ) * lean ] );
		const length = ( n.length[ 0 ] + ( n.length[ 1 ] - n.length[ 0 ] ) * r() ) * size;
		strand( from, way, unit( [ s(), s(), s() ] ), length, length, 0, r() );

	}

}
