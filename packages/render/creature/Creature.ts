// What a kind of creature is made of: a set of numbers, from its bones to its coat. The code beside
// this file grows any kind from them; a new animal is a new set, never new code.
import { skeletonOf, type Bone, type Skeleton } from './Bones.ts';
import type { CoatNumbers } from './Coat.ts';
import { solidsOf, type Flesh, type Frame, type Solid } from './Flesh.ts';
import { skinOf, weightsOf, type Fine, type Skin } from './Skin.ts';
import type { Act } from './Act.ts';
import type { Gait } from './Gait.ts';
import type { Build } from './Stance.ts';
import type { Trail } from './Trail.ts';
import { add, euler, turned, type Vec } from './Vec.ts';

export interface Kind {
	name: string;
	/** metres in one of its units: a small animal is given in millimetres */
	unit: number;
	bones: Bone[];
	/** frames other than the body's that numbers are given in, as a head's: pitch in degrees, nose down positive */
	frames?: Record<string, { at: Vec; pitch: number }>;
	flesh: Flesh[];
	/** the skin's cells: everywhere, and where the eye looks */
	cell: number;
	fine: ( Fine & { in?: string } )[];
	box: { low: Vec; high: Vec };
	/** how softly the skin passes from one bone's pull to the next: the reach off the flesh, and how often it is evened out */
	supple: { soft: number; turns: number };
	coat?: CoatNumbers;
	eyes?: Eye[];
	/** single stiff hairs, each a smooth line, of the left side or the middle */
	whiskers?: { in?: string; bone: string; points: Vec[]; r: number }[];
	claws?: { in?: string; bone: string; points: Vec[]; r: number[] }[];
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
	solids: Solid[];
	skin: Skin;
	/** points × bones */
	weights: Float32Array;
}

export const framesOf = ( kind: Kind ): Record<string, Frame> => Object.fromEntries( Object.entries( kind.frames ?? {} ).map( ( [ k, f ] ) => [ k, { at: f.at, turn: euler( f.pitch * Math.PI / 180 ) } ] ) );
export const inBody = ( frames: Record<string, Frame>, name: string | undefined, v: Vec ): Vec => name ? add( frames[ name ].at, turned( frames[ name ].turn, v ) ) : v;

/** The bare body of a kind, resting, in its own unit. `kept`: its skin and weights, where they were grown before. */
export function growBody( kind: Kind, kept?: Pick<Body, 'skin' | 'weights'> ): Body {

	const bones = skeletonOf( kind.bones ), frames = framesOf( kind ), solids = solidsOf( kind.flesh, frames );
	if ( kept ) return { kind, bones, frames, solids, ...kept };
	const skin = skinOf( solids, kind.cell, kind.fine.map( ( f ) => ( { ...f, at: inBody( frames, f.in, f.at ) } ) ), kind.box );
	return { kind, bones, frames, solids, skin, weights: weightsOf( skin, solids, bones, kind.supple.soft, kind.supple.turns ) };

}
