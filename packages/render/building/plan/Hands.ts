// A hand, for a statue that holds something and for one that is all that is left of a statue: a palm, four fingers of
// three joints each and a thumb, every joint bent as a grip says.
//
// It is one long from the wrist to the tip of the middle finger when it lies open. The wrist is at 0, the fingers go
// toward + z, the palm looks up ( + y ) and it is a left hand: its thumb is on the side of - x once its palm is turned
// up, which is + x here. Mirrored it is a right one.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { cross, turn as turned, unit } from '../../vegetation/grown/Axis.ts';
import type { Placed } from '../../making/Form.ts';
import type { Station } from '../../making/Lofted.ts';

/** How far each finger is bent at its three joints, from the forefinger to the little one, how far they are spread, and the thumb: how far it stands off to the side, how far it comes up over the palm, and how far its joints are bent. All radians. */
export interface Bent { fingers: ReadonlyArray<readonly [ number, number, number ]>; spread: number; thumb: readonly [ off: number, over: number, bent: number ] }
export const GRIPS = {
	/** open and a little hollow, as one offers something on it */
	offering: { fingers: [ [ 0.2, 0.22, 0.12 ], [ 0.16, 0.2, 0.12 ], [ 0.22, 0.24, 0.14 ], [ 0.3, 0.3, 0.16 ] ], spread: 0.08, thumb: [ 0.75, 0.45, 0.25 ] },
	/** one of two that lie in each other in the lap, the fingers side by side */
	cupped: { fingers: [ [ 0.3, 0.3, 0.2 ], [ 0.3, 0.3, 0.2 ], [ 0.32, 0.3, 0.2 ], [ 0.36, 0.32, 0.2 ] ], spread: 0, thumb: [ 0.3, 0.75, 0.35 ] },
	/** closed round something as thick as a scroll */
	fist: { fingers: [ [ 1.1, 1.45, 0.8 ], [ 1.2, 1.5, 0.8 ], [ 1.25, 1.5, 0.85 ], [ 1.3, 1.5, 0.9 ] ], spread: 0, thumb: [ 0.35, 1.05, 0.75 ] },
	/** its palm on something round, the fingers bent down over it */
	resting: { fingers: [ [ 0.5, 0.6, 0.35 ], [ 0.52, 0.62, 0.36 ], [ 0.56, 0.62, 0.36 ], [ 0.6, 0.6, 0.36 ] ], spread: 0.05, thumb: [ 0.5, 0.35, 0.3 ] },
	/** reaching up out of the ground, every finger for itself */
	reaching: { fingers: [ [ 0.3, 0.62, 0.42 ], [ 0.14, 0.42, 0.36 ], [ 0.34, 0.6, 0.44 ], [ 0.6, 0.78, 0.5 ] ], spread: 0.17, thumb: [ 0.75, 0.6, 0.45 ] },
} as const satisfies Record<string, Bent>;
export type Grip = keyof typeof GRIPS;

const UP: Vec = [ 0, 1, 0 ];
const along = ( a: Vec, d: Vec, k: number ): Vec => [ a[ 0 ] + d[ 0 ] * k, a[ 1 ] + d[ 1 ] * k, a[ 2 ] + d[ 2 ] * k ];

/** One finger from its knuckle: its three bones, each with how long it is, a joint a little thicker than what lies between. */
function finger( from: Vec, way: Vec, axis: Vec, bones: readonly [ number, number, number ], bent: readonly number[], thick: number ): Placed[] {

	const line: Station[] = [], sides: Vec[] = [], out: Placed[] = [];
	let at = from, d = way;
	const put = ( p: Vec, w: number, t: number ) => { line.push( [ p[ 0 ], p[ 1 ], p[ 2 ], w, t ] ); sides.push( axis ); };
	bones.forEach( ( long, k ) => {

		d = unit( turned( d, axis, - bent[ k ] ) );
		const r = thick * [ 1, 0.93, 0.84 ][ k ];
		put( at, 1.04 * r, 0.98 * r );
		put( along( at, d, 0.5 * long ), 0.94 * r, 0.92 * r );
		at = along( at, d, long );

	} );
	put( along( at, d, - 0.1 * thick ), 0.62 * thick, 0.55 * thick );
	out.push( { form: { kind: 'lofted', line, side: sides, ends: [ 'round', 'round' ], square: 2.2 }, soft: 0.25 * thick } );
	// the nail, set in its bed on the back of the last bone
	const back = unit( cross( axis, d ) );
	const nail = along( along( at, d, - 0.3 * bones[ 2 ] ), back, 0.7 * thick );
	out.push( { form: { kind: 'lofted', side: axis, square: 3, ends: [ 'round', 'round' ], line: [ [ ...along( nail, d, - 0.26 * bones[ 2 ] ), 0.42 * thick, 0.16 * thick ], [ ...along( nail, d, 0.05 * bones[ 2 ] ), 0.52 * thick, 0.17 * thick ], [ ...along( along( nail, d, 0.34 * bones[ 2 ] ), back, - 0.14 * thick ), 0.4 * thick, 0.14 * thick ] ] }, soft: 0.05 * thick } );
	return out;

}

export function handOf( grip: Grip | Bent ): Placed[] {

	const { fingers, spread, thumb } = typeof grip === 'string' ? GRIPS[ grip ] : grip, out: Placed[] = [];
	// the palm: broad at the knuckles, hollow in the middle, with the ball of the thumb and the edge of the hand
	out.push( { form: { kind: 'lofted', side: [ - 1, 0, 0 ], square: 2.5, ends: [ 'round', 'round' ], line: [ [ 0, 0, - 0.02, 0.135, 0.09 ], [ 0.005, 0.002, 0.12, 0.17, 0.082 ], [ 0, 0.004, 0.3, 0.215, 0.07 ], [ - 0.005, 0.004, 0.46, 0.215, 0.062 ] ] }, soft: 0.03 } );
	out.push( { form: { kind: 'limb', line: [ [ 0.1, 0.035, 0.03, 0.06 ], [ 0.14, 0.045, 0.15, 0.078 ], [ 0.165, 0.035, 0.27, 0.055 ] ] }, soft: 0.05 }, { form: { kind: 'limb', line: [ [ - 0.12, 0.03, 0.04, 0.05 ], [ - 0.16, 0.032, 0.2, 0.055 ], [ - 0.165, 0.02, 0.4, 0.045 ] ] }, soft: 0.05 }, { form: { kind: 'ball', size: [ 0.2, 0.08, 0.26 ] }, at: [ - 0.015, 0.1, 0.27 ], less: true, soft: 0.05 } );
	// the lines of the palm: round the ball of the thumb, and across under the fingers
	for ( const line of [ [ [ 0.15, 0.115, 0.34, 0.009 ], [ 0.06, 0.09, 0.27, 0.012 ], [ 0.03, 0.098, 0.12, 0.009 ] ], [ [ - 0.2, 0.09, 0.3, 0.008 ], [ - 0.06, 0.082, 0.35, 0.011 ], [ 0.08, 0.09, 0.42, 0.008 ] ] ] as const ) out.push( { form: { kind: 'limb', line, flat: 1 }, soft: 0.02, less: true } );
	const bones: ReadonlyArray<readonly [ number, number, number ]> = [ [ 0.22, 0.14, 0.12 ], [ 0.245, 0.16, 0.13 ], [ 0.225, 0.15, 0.125 ], [ 0.175, 0.11, 0.105 ] ];
	fingers.forEach( ( bent, k ) => {

		const x = 0.158 - 0.106 * k, side = spread * ( 1.5 - k ), way = unit( [ Math.sin( side ), 0, Math.cos( side ) ] ), axis = unit( cross( UP, way ) );
		out.push( ...finger( [ x, 0.002, [ 0.455, 0.475, 0.46, 0.425 ][ k ] ], way, axis, bones[ k ], bent, [ 0.056, 0.058, 0.055, 0.048 ][ k ] ) );

	} );
	const [ off, over, bent ] = thumb, way = unit( [ Math.sin( off ) * Math.cos( over ), Math.sin( over ), Math.cos( off ) * Math.cos( over ) ] ), axis = unit( cross( unit( [ - 0.55, 1, 0.1 ] ), way ) );
	out.push( ...finger( [ 0.135, 0.03, 0.12 ], way, axis, [ 0.19, 0.15, 0.125 ], [ 0, 0.4 * bent, bent ], 0.063 ) );
	return out;

}
