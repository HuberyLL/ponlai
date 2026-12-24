// One stem with rings of leaves on it: a tree fern, a palm, a dragon tree.
import { fbm2, mulberry32 } from '../../util/noise.ts';
import { type Bend, UP, axisAt, gauss, growAxis, mix, unit, vary } from './Axis.ts';
import type { GrownMesh } from './GrownMesh.ts';
import { type Ring, type Span, addRing } from './Ring.ts';
import { addStem } from './Stem.ts';
import { type Dress, dressStem } from './Vine.ts';

export interface Trunk {
	habit: 'trunk';
	height: Span;
	/** its radius at the foot and under the crown, metres */
	radius: Span;
	surface: string;
	sides: number;
	bend: Bend;
	/** how far it leans at the foot, radians */
	lean?: number;
	/** the scars its fallen leaves left: how far apart, metres, how deep, as a share of the radius, and how much older the stem
	 * is in the band over each */
	scars?: { every: number; depth: number; stain?: number };
	/** how it swells under the crown, as a share of the radius, and how far down that reaches, metres */
	swell?: { by: number; over: number };
	/** its swellings, as a share of the radius, and their size, metres */
	lumps?: { height: number; over: number };
	/** the foot's flare, as a share of the radius, and how far up it reaches, metres */
	flare?: { by: number; over: number };
	/** its age at the foot and under the crown: 0 green, 1 dead wood */
	age: Span;
	dress?: Dress[];
	/** the crown's rings, and how far from the foot each stands, as a share of the height (1 without) */
	rings: Array<Ring & { at?: number }>;
}

export function growTrunk( mesh: GrownMesh, plant: Trunk, seed: number ): void {

	const rng = mulberry32( seed ), height = mix( plant.height[ 0 ], plant.height[ 1 ], rng() ), o = rng() * 100, lean = ( plant.lean ?? 0 ) * gauss( rng ), a0 = rng() * 6.283;
	const steps = Math.max( 24, Math.round( height * 40 ) ), axis = growAxis( [ 0, - 0.05, 0 ], unit( [ Math.sin( lean ) * Math.cos( a0 ), Math.cos( lean ), Math.sin( lean ) * Math.sin( a0 ) ] ), [ 1, 0, 0 ], height + 0.05, steps, plant.bend, rng );
	const scale = vary( rng, 0.08 ), { lumps, flare, scars, swell } = plant;
	const radius = ( u: number ) => {

		const s = u * axis.length;
		let r = scale * mix( plant.radius[ 0 ], plant.radius[ 1 ], u ** 0.8 );
		if ( flare ) r *= 1 + flare.by * Math.exp( - ( ( s / flare.over ) ** 1.3 ) );
		if ( swell ) r *= 1 + swell.by * Math.exp( - ( ( Math.max( 0, axis.length - s - 0.3 * swell.over ) / swell.over ) ** 2 ) );
		// (it ends in a round head, where the young leaves stand)
		const head = Math.max( 0, 1 - ( axis.length - s ) / r );
		return r * Math.sqrt( Math.max( 0, 1 - head * head ) );

	};
	// a scar runs round the stem a little askew; the stem stands out over it and is cut in under it
	const past = ( s: number, a: number ) => {

		const q = ( s + 0.006 * Math.cos( a + o ) + 0.5 * scars!.every * fbm2( s * 0.9 + o, 3, 2 ) ) / scars!.every;
		return q - Math.floor( q );

	};
	const shape = ( a: number, u: number ) => {

		const s = u * axis.length;
		let k = 1;
		if ( scars ) {

			const f = past( s, a );
			k += scars.depth * ( ( f < 0.035 ? f / 0.035 : 1 - ( f - 0.035 ) / 0.965 ) ** 2.2 - 0.3 );

		}
		if ( lumps ) k += lumps.height * 1.6 * fbm2( Math.cos( a ) * plant.radius[ 0 ] / lumps.over + o, s / lumps.over + Math.sin( a ) * plant.radius[ 0 ] / lumps.over, 3 );
		return k;

	};
	addStem( mesh.surface( plant.surface ), axis, radius, plant.sides, {
		tone: ( u ) => {

			// (under the crown it is clothed in what its youngest leaves shed)
			const s = u * axis.length, band = ( scars?.stain ? scars.stain * Math.exp( - past( s, o ) / 0.09 ) : 0 ) + ( swell ? 0.38 * Math.exp( - ( ( ( axis.length - s ) / swell.over ) ** 2 ) ) : 0 );
			return [ Math.max( 0, Math.min( 1, mix( plant.age[ 0 ], plant.age[ 1 ], u ) + 0.16 * fbm2( s * 4 + o, 11, 3 ) + band ) ), 1, 0, 0.5 ];

		},
		shape, tile: 0.18, rows: Math.round( axis.length * ( scars ? 260 : 60 ) ), reach: 0, phase: 0,
	} );
	( plant.dress ?? [] ).forEach( ( d, k ) => dressStem( mesh, axis, ( u, a ) => radius( u ) * shape( a, u ), d, 0, ( Math.imul( seed, 0x9E3779B1 ) ^ Math.imul( k + 5, 0x85EBCA6B ) ) >>> 0 ) );
	plant.rings.forEach( ( ring, k ) => {

		const at = axisAt( axis, ring.at ?? 1 );
		addRing( mesh, ring, at.p, unit( [ at.t[ 0 ] + UP[ 0 ] * 0.5, at.t[ 1 ] + UP[ 1 ] * 0.5, at.t[ 2 ] + UP[ 2 ] * 0.5 ] ), scale, height * ( ring.at ?? 1 ), ( Math.imul( seed, 0x9E3779B1 ) ^ Math.imul( k + 1, 0xC2B2AE35 ) ) >>> 0 );

	} );

}
