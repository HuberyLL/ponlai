// What a kind of creature is made of: a body that was pulled from a sculpted one ( Skin.ts ), and a set of
// numbers for all that grows on it and moves it. The code beside this file makes any kind of them; a new
// animal is a new set, never new code.
import type { Act } from './Act.ts';
import type { Skeleton } from './Bones.ts';
import type { Lie, Tone } from './Coat.ts';
import type { Flight } from './Flight.ts';
import { layFur, type Fur } from './Fur.ts';
import type { Gait } from './Gait.ts';
import { painted, type Layer } from './Paint.ts';
import type { Plumage } from './Feathers.ts';
import type { Scales } from './Plates.ts';
import type { ShellLook } from './Shell.ts';
import { regionsOf, type Ground } from './Regions.ts';
import { readBody, type Horn, type Skin, type Socket } from './Skin.ts';
import type { Build } from './Stance.ts';
import type { Swim } from './Swim.ts';
import type { Trail } from './Trail.ts';
import { clamp, mix, type Vec } from './Vec.ts';
import { whiskersOn, type Row } from './Whiskers.ts';

export interface Creature {
	name: string;
	/** metres in one of its units: a small animal is given in millimetres */
	unit: number;
	coat?: Coat;
	scales?: Scales;
	/** the plates of its shell ( `build.shell` ) */
	shell?: ShellLook;
	plumage?: Plumage;
	eyes?: EyeLook;
	whiskers?: Row[];
	/** its bare skin, by the parts of it that the body tells ( `skin`: all the others, and what shows between the hairs ) */
	hide?: Record<string, Leather>;
	/** the bare skin's colours, laid over one another, where `hide` gives one for all of it; for a skin that no fur covers */
	flesh?: { tones: Record<string, Vec>; paint: Layer[] };
	/** what stands in its skin, by the stuffs that its body's file names */
	horn?: Record<string, HornLook>;
	/** which bones the motions move, the ways it goes, and what it trails */
	build: Build;
	gaits?: Record<string, Gait>;
	flights?: Record<string, Flight>;
	swims?: Record<string, Swim>;
	acts?: Record<string, Act>;
	trails?: Trail[];
	/** breaths a second, at rest */
	breath?: number;
	/** how far its lids are shut when it is at its ease, 0 to 1; and how often it blinks, times a second, and how long that takes */
	lids?: number;
	blink?: [ number, number ];
}

export interface Coat { fur: Fur; tones: Record<string, Tone>; paint: Layer[] }

/** What an eye looks like. */
export interface EyeLook {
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
	/** the net of creases in a thick hide without hair: how deep, 1 a rhinoceros's, and how wide its meshes are */
	creases?: [ number, number ];
	/** of a fin, a beak or a leg: its colour at its edge or its end ( `turns`: from where to where along it one passes into the other ); of a fin `ray`: how much of its colour its rays have against the sheet between them, and how much light comes through that, 0 to 1 */
	edge?: Vec;
	turns?: [ number, number ];
	ray?: number;
	thin?: number;
}

/** What stands in a skin and does not bend, by its stuff: a claw's horn, an antler, a tusk. */
export interface HornLook {
	/** its colours from the root to the tip */
	tones: Vec[];
	/** how light the bottom of its furrows is against its ridges, 1 the same */
	furrow?: number;
	/** how rough it is at the root and at the tip */
	rough: [ number, number ];
}

export interface Body {
	kind: Creature;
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

/** The bare body of a kind, resting, in its own unit. `file`: its skin's. Ears and a jaw that its skin has no bones for, a crocodile's head on a horse, are left out of its build. */
export function bodyOf( kind: Creature, file: ArrayBuffer ): Body {

	const body = readBody( file ), { ears, jaw, ...build } = kind.build, there = ( name?: string ) => name !== undefined && body.bones.names.some( ( n ) => n === name || n === `${ name }.L` );
	return { kind: { ...kind, build: { ...build, ...( there( ears ) && { ears } ), ...( there( jaw ) && { jaw } ) } }, ...body };

}

/** The body in the terms that all that grows on it is given in. */
export function groundOf( { kind, bones, skin, marks, eyes, parts }: Body ): Ground {

	const names = [ ...new Set( bones.names.map( ( n ) => n.replace( /\.[LR]$/, '' ) ) ) ], stem = ( n: string ) => n.replace( /\d+$/, '' );
	const chains = ( of: string ) => [ ...new Set( names.filter( ( n ) => n.startsWith( of ) ).map( stem ) ) ].map( ( s ) => names.filter( ( n ) => stem( n ) === s ) );
	const ground: Ground = { skin, bones, parts, eyes, marks, regions: regionsOf( skin, bones, kind.build, { tail: chains( 'tail' ), barbel: chains( 'barbel' ) }, marks, eyes[ 0 ]?.at ?? marks.nose ) };
	// ( a wing's back is what looks up while it rests spread, its belly what looks down )
	const { wing } = ground.regions.share;
	if ( kind.build.wings ) ground.skin = { ...skin, high: skin.high.map( ( h, i ) => mix( h, clamp( 1.25 * skin.normal[ i * 3 + 1 ], - 1, 1 ), wing[ i ] ) ) };
	return { ...ground, whiskers: whiskersOn( ground, bones, kind.whiskers ?? [] ).map( ( w ) => w.points[ 0 ] ) };

}

/** How a coat lies on the body and which tones it bears where. */
export const coatOn = ( ground: Ground, { fur, tones, paint }: Coat ): Lie => layFur( ground, fur, painted( ground, tones, paint ) );
