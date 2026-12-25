// What a kind of creature is made of: a body that was pulled from a sculpted one ( Skin.ts ), and a set of
// numbers for all that grows on it and moves it. The code beside this file makes any kind of them; a new
// animal is a new set, never new code.
import type { Act } from './Act.ts';
import type { Skeleton } from './Bones.ts';
import type { Lie, Tone } from './Coat.ts';
import { layFur, type Fur } from './Fur.ts';
import type { Gait } from './Gait.ts';
import { painted, type Layer } from './Paint.ts';
import { regionsOf, type Ground } from './Regions.ts';
import { readBody, type Horn, type Skin, type Socket } from './Skin.ts';
import type { Build } from './Stance.ts';
import type { Trail } from './Trail.ts';
import type { Vec } from './Vec.ts';
import type { Row } from './Whiskers.ts';

export interface Kind {
	name: string;
	/** metres in one of its units: a small animal is given in millimetres */
	unit: number;
	coat?: Coat;
	eyes?: Look;
	whiskers?: Row[];
	/** its bare skin, by the parts of it that the body tells ( `skin`: all the others, and what shows between the hairs ) */
	hide?: Record<string, Leather>;
	/** which bones the motions move, the ways it goes, and what it trails */
	build: Build;
	gaits?: Record<string, Gait>;
	acts?: Record<string, Act>;
	trails?: Trail[];
	/** breaths a second, at rest */
	breath?: number;
}

export interface Coat { fur: Fur; tones: Record<string, Tone>; paint: Layer[] }

/** What an eye looks like. */
export interface Look {
	/** the iris's colours at its edge and about the pupil, and its breadth to the ball's */
	iris: Vec;
	inner: Vec;
	broad: number;
	/** the pupil's half width and half height to the iris's: a slit, a circle or a bar */
	pupil: [ number, number ];
	white: Vec;
	/** how strongly the iris's threads show, 1 as a rule */
	threads?: number;
}

export interface Leather {
	colour: Vec;
	rough: number;
	/** how high its grain stands ( a nose's pebbles ), and how wide one of them is */
	grain?: [ number, number ];
	/** how wet it is, 0 to 1 */
	wet?: number;
}

export interface Body {
	kind: Kind;
	bones: Skeleton;
	skin: Skin;
	horn: Horn | null;
	/** places on it by name, on the left side or in the middle */
	marks: Record<string, Vec>;
	eyes: Socket[];
	/** what the numbers in `Skin.part` stand for */
	parts: string[];
	/** whose work the skin was pulled from */
	credit: string[];
}

/** The bare body of a kind, resting, in its own unit. `file`: its skin's. */
export const bodyOf = ( kind: Kind, file: ArrayBuffer ): Body => ( { kind, ...readBody( file ) } );

/** The body in the terms that all that grows on it is given in. */
export function groundOf( { kind, bones, skin, marks, eyes, parts }: Body ): Ground {

	const tails = [ ...new Set( bones.names.map( ( n ) => n.replace( /\.[LR]$/, '' ) ).filter( ( n ) => n.startsWith( 'tail' ) ).map( ( n ) => n.replace( /\d+$/, '' ) ) ) ]
		.map( ( stem ) => [ ...new Set( bones.names.map( ( n ) => n.replace( /\.[LR]$/, '' ) ) ) ].filter( ( n ) => n.replace( /\d+$/, '' ) === stem ) );
	return { skin, parts, eyes, regions: regionsOf( skin, bones, kind.build, tails, marks, eyes[ 0 ]?.at ?? marks.nose ) };

}

/** How a coat lies on the body and which tones it bears where. */
export const coatOn = ( ground: Ground, { fur, tones, paint }: Coat ): Lie => layFur( ground, fur, painted( ground, tones, paint ) );
