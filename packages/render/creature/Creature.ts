// What a kind of creature is made of: a set of numbers, from its bones to its coat, and a skin that was
// pulled into its measures ( Skin.ts ). The code beside this file makes any kind of them; a new animal is
// a new set, never new code.
import { skeletonOf, type Bone, type Skeleton } from './Bones.ts';
import type { CoatNumbers } from './Coat.ts';
import type { Frame } from './Volume.ts';
import { readBody, type Horn, type Skin } from './Skin.ts';
import type { Act } from './Act.ts';
import type { Gait } from './Gait.ts';
import type { Build } from './Stance.ts';
import type { Trail } from './Trail.ts';
import { add, euler, sub, turned, type Vec } from './Vec.ts';

export interface Kind {
	name: string;
	/** metres in one of its units: a small animal is given in millimetres */
	unit: number;
	bones: Bone[];
	/** frames other than the body's that numbers are given in, as a head's: pitch in degrees, nose down positive */
	frames?: Record<string, { at: Vec; pitch: number }>;
	coat?: CoatNumbers;
	eyes?: Eye[];
	/** single stiff hairs, each a smooth line, of the left side or the middle */
	whiskers?: { in?: string; bone: string; points: Vec[]; r: number }[];
	/** the bare skin's colours where it shows: nose, lips, lids, pads */
	hide?: { bare: Vec; under: Vec };
	/** which bones the motions move, the ways it goes, and what it trails */
	build?: Build;
	gaits?: Record<string, Gait>;
	acts?: Record<string, Act>;
	trails?: Trail[];
	/** breaths a second, at rest */
	breath?: number;
}

export interface Eye {
	bone: string;
	in?: string;
	at: Vec;
	radius: number;
	/** where it looks, resting */
	look: Vec;
	/** the iris's colours at its edge and about the pupil, and its breadth to the ball's */
	iris: Vec;
	inner: Vec;
	broad: number;
	/** the pupil's half width and half height to the iris's: a slit, a circle or a bar */
	pupil: [ number, number ];
	white: Vec;
}

export interface Body {
	kind: Kind;
	bones: Skeleton;
	frames: Record<string, Frame>;
	skin: Skin;
	horn: Horn | null;
	/** whose work the skin was pulled from */
	credit: string[];
}

export const framesOf = ( kind: Kind ): Record<string, Frame> => Object.fromEntries( Object.entries( kind.frames ?? {} ).map( ( [ k, f ] ) => [ k, { at: f.at, turn: euler( f.pitch * Math.PI / 180 ) } ] ) );
export const inBody = ( frames: Record<string, Frame>, name: string | undefined, v: Vec ): Vec => name ? add( frames[ name ].at, turned( frames[ name ].turn, v ) ) : v;

/** The bare body of a kind, resting, in its own unit. `file`: its skin's. */
export function bodyOf( kind: Kind, file: ArrayBuffer ): Body {

	const bones = skeletonOf( kind.bones );
	return { kind, bones, frames: framesOf( kind ), ...readBody( file, bones ) };

}

/** The point of the skin nearest to a place on its left side, that `fits`. */
export function nearestOn( { position: P }: Skin, at: Readonly<Vec>, limit: number, fits: ( i: number ) => boolean = () => true ) {

	let least = limit ** 2, best = - 1;
	for ( let i = 0; i < P.length / 3; i ++ ) {

		if ( P[ i * 3 ] < - 1e-3 ) continue;
		const d = ( P[ i * 3 ] - at[ 0 ] ) ** 2 + ( P[ i * 3 + 1 ] - at[ 1 ] ) ** 2 + ( P[ i * 3 + 2 ] - at[ 2 ] ) ** 2;
		if ( d < least && fits( i ) ) { least = d; best = i; }

	}
	return best;

}

/** The whiskers in the body's own frame, each rooted on the skin: a place is meant there, wherever this body has it. */
export const whiskersOn = ( { kind, frames, skin }: Body ) => ( kind.whiskers ?? [] ).map( ( w ) => {

	const points = w.points.map( ( p ) => inBody( frames, w.in, p ) ), i = nearestOn( skin, points[ 0 ], 8 ) * 3;
	const off = i < 0 ? [ 0, 0, 0 ] as Vec : sub( [ skin.position[ i ], skin.position[ i + 1 ], skin.position[ i + 2 ] ], points[ 0 ] );
	return { ...w, points: points.map( ( p ) => add( p, off ) ) };

} );
