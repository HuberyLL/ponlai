// The red fox's winter coat: how long the hair is, how it flows and what it bears at each place.
// Millimetres; the head's places are in the head's frame ( Fox.ts ).
import type { CoatNumbers, Place, Tone } from '../../render/creature/Coat.ts';
import type { Vec } from '../../render/creature/Vec.ts';
import { EYE, LIDS } from './FoxHead.ts';

const RUST = { rust: 1 }, FLAME = { flame: 1 }, WHITE = { white: 1 }, BLACK = { black: 1 };
const HEAD = [ 'head', 'jaw' ], TRUNK = [ 'pelvis', 'loin', 'back', 'chest', 'scapula', 'neck1', 'neck2' ], ARM = [ 'scapula', 'humerus', 'radius', 'hand' ], LEG = [ 'pelvis', 'femur', 'tibia', 'foot' ];

const face = ( at: Vec, reach: number, length: number, lift: number, flow: Vec, tones: Record<string, number>, more: Partial<Place> = {} ): Place => ( { in: 'head', of: HEAD, at, reach, length, lift, flow, tones, ...more } );
const body = ( at: Vec, reach: number, length: number, lift: number, flow: Vec, tones: Record<string, number>, more: Partial<Place> = {} ): Place => ( { of: TRUNK, at, reach, length, lift, flow, tones, ...more } );

/** The lower lip's edge, from the middle to the corner. */
const LIP: Vec[] = [ [ 0, - 36.2, 69 ], [ 8, - 36.2, 63 ], [ 12, - 36, 55 ], [ 14.6, - 36.6, 42 ], [ 17.4, - 37.8, 27 ], [ 20.5, - 39.6, 10 ] ];

const places: Place[] = [
	// the face, from the nose back
	face( [ 0, - 11, 66 ], 7, 2.2, 16, [ 0, 0.5, - 1 ], { tan: 1 }, { lock: 0.2 } ),
	face( [ 9, - 16, 66 ], 6, 2.2, 16, [ 0.35, 0.2, - 1 ], { tan: 0.6, white: 0.4 }, { lock: 0.2 } ),
	face( [ 0, - 7, 52 ], 10, 3.4, 8, [ 0, 0.35, - 1 ], { tan: 0.75, flame: 0.25 }, { lock: 0.25 } ),
	face( [ 0, 1, 34 ], 10, 4.4, 8, [ 0, 0.5, - 1 ], { tan: 0.4, flame: 0.6 }, { lock: 0.3 } ),
	face( [ 13, - 14, 50 ], 9, 3.8, 9, [ 0.15, 0.1, - 1 ], { flame: 0.8, tan: 0.2 }, { lock: 0.3 } ),
	face( [ 16, - 10, 30 ], 10, 4.4, 9, [ 0.25, 0.12, - 1 ], FLAME, { lock: 0.35 } ),
	face( [ 11, - 27, 60 ], 9, 3.6, 14, [ 0.4, - 0.35, - 1 ], WHITE, { lock: 0.12 } ),
	face( [ 16, - 28, 40 ], 10, 5, 13, [ 0.3, - 0.3, - 1 ], WHITE, { lock: 0.16 } ),
	...[ [ 9, - 33, 62 ], [ 13, - 33, 54 ], [ 15.5, - 33.4, 44 ], [ 17, - 34, 35 ], [ 18.6, - 34.8, 26 ], [ 20.5, - 36, 15 ] ].map( ( at, i ) => face( at as Vec, 3.4, 1.7 + i * 0.12, 8, [ 0.1, 0.05, - 1 ], WHITE, { lock: 0.1 } ) ),
	face( [ 0, - 44, 52 ], 8, 4, 18, [ 0, - 0.35, - 1 ], WHITE, { lock: 0.15 } ),
	face( [ 13, - 43, 36 ], 10, 6, 15, [ 0.2, - 0.35, - 1 ], WHITE, { lock: 0.2 } ),
	face( [ 0, - 51, 25 ], 14, 10, 20, [ 0, - 0.3, - 1 ], WHITE, { lock: 0.25 } ),
	face( [ 0, 6, 21 ], 9, 5.6, 10, [ 0, 0.9, - 0.6 ], { flame: 0.95, tick: 0.05 }, { lock: 0.4 } ),
	face( [ 0, 21, 6 ], 12, 11, 14, [ 0, 0.55, - 0.8 ], { flame: 0.9, tick: 0.1 }, { lock: 0.45 } ),
	face( [ 0, 34, - 14 ], 14, 15, 21, [ 0, 0.35, - 1 ], { flame: 0.9, tick: 0.1 }, { lock: 0.4 } ),
	face( [ 0, 39, - 42 ], 18, 20, 32, [ 0, 0, - 1 ], { flame: 0.75, rust: 0.2, tick: 0.05 }, { lock: 0.32, lie: 14 } ),
	face( [ 0, 30, - 74 ], 18, 40, 47, [ 0, - 0.3, - 1 ], { rust: 0.85, bay: 0.15 }, { lock: 0.28, lie: 24 } ),
	face( [ 12, 12, 13 ], 7, 3.8, 12, [ 0.25, 0.85, - 0.5 ], { flame: 0.92, tick: 0.08 }, { lock: 0.35 } ),
	face( [ 23, 15, 0 ], 8, 7.5, 14, [ 0.45, 0.75, - 0.55 ], { flame: 0.86, tick: 0.14 }, { lock: 0.4 } ),
	face( [ 12.4, - 4, 10 ], 4.6, 1.3, 5, [ 0.05, 0.75, - 0.65 ], FLAME, { lock: 0.15 } ),
	face( [ 20, 8.6, 6 ], 4, 1.8, 7, [ 0.3, 0.9, - 0.2 ], FLAME, { lock: 0.15 } ),
	face( [ 20, - 8.6, 7 ], 4, 1.8, 7, [ 0.5, - 0.75, - 0.3 ], FLAME, { lock: 0.15 } ),
	face( [ 29.5, 1.5, - 5 ], 4, 2.6, 9, [ 0.5, 0.1, - 0.85 ], { flame: 0.9, tick: 0.1 }, { lock: 0.2 } ),
	face( [ 30, 12, - 16 ], 11, 12, 24, [ 0.4, 0.35, - 0.85 ], { flame: 0.88, tick: 0.12 }, { lock: 0.35 } ),
	face( [ 10.6, 1, 17 ], 5.5, 2.6, 7, [ 0.05, 0.6, - 0.8 ], FLAME, { lock: 0.2 } ),
	face( [ 24, - 12, 9 ], 7, 4, 12, [ 0.5, - 0.2, - 0.85 ], { flame: 0.94, tick: 0.06 }, { lock: 0.25 } ),
	face( [ 33, - 9, - 8 ], 8, 10, 26, [ 0.5, - 0.15, - 0.85 ], { flame: 0.9, tick: 0.1 }, { lock: 0.25, lie: 12 } ),
	face( [ 35, 2, - 24 ], 11, 18, 36, [ 0.5, 0, - 0.85 ], { flame: 0.88, tick: 0.12 }, { lock: 0.28, lie: 18 } ),
	face( [ 26, - 22, 8 ], 9, 7, 16, [ 0.45, - 0.3, - 0.85 ], { white: 0.8, tan: 0.2 }, { lock: 0.25 } ),
	face( [ 38, - 14, - 30 ], 13, 33, 48, [ 0.5, - 0.3, - 0.8 ], { flame: 0.9, tick: 0.1 }, { lock: 0.25, lie: 24 } ),
	face( [ 33, - 30, - 16 ], 12, 30, 48, [ 0.5, - 0.5, - 0.7 ], WHITE, { lock: 0.22, lie: 24 } ),
	face( [ 35, - 24, - 46 ], 14, 46, 58, [ 0.45, - 0.55, - 0.75 ], { rust: 0.75, cream: 0.25 }, { lock: 0.28, lie: 27, droop: 0.04 } ),
	face( [ 26, - 44, - 34 ], 13, 42, 62, [ 0.35, - 0.7, - 0.6 ], WHITE, { lock: 0.3, lie: 36, droop: 0.04 } ),
	face( [ 20, - 42, - 4 ], 12, 23, 46, [ 0.3, - 0.55, - 0.8 ], WHITE, { lock: 0.22, lie: 24 } ),
	face( [ 0, - 48, - 8 ], 13, 30, 58, [ 0, - 0.6, - 0.8 ], WHITE, { lock: 0.28, lie: 36 } ),
	face( [ 0, - 58, - 34 ], 16, 46, 68, [ 0, - 0.7, - 0.7 ], WHITE, { lock: 0.32, lie: 44, droop: 0.04 } ),
	face( [ 24, 33, - 44 ], 10, 14, 28, [ 0.5, 0.65, - 0.6 ], { flame: 0.9, tan: 0.1 }, { lock: 0.35 } ),
	face( [ 40, 0, - 48 ], 10, 33, 50, [ 0.5, - 0.15, - 0.8 ], { flame: 0.85, tan: 0.15 }, { lock: 0.28, lie: 25 } ),
	face( [ 34, 12, - 80 ], 14, 48, 56, [ 0.35, - 0.2, - 0.9 ], RUST, { lock: 0.28, lie: 26 } ),

	// the ears: velvet on the back; long fringes from the front edge across the opening
	{ in: 'head', of: [ 'ear' ], facing: [ - 0.55, 0.1, - 0.83 ], at: [ 40, 14, - 80 ], reach: 14, length: 11, lift: 18, flow: [ 0.25, 0.9, - 0.1 ], tones: { rust: 0.85, black: 0.15 }, lock: 0.45 },
	{ in: 'head', of: [ 'ear' ], facing: [ - 0.55, 0.1, - 0.83 ], at: [ 48, 40, - 78 ], reach: 14, length: 5, lift: 13, flow: [ 0.3, 0.9, 0.1 ], tones: BLACK, lock: 0.3 },
	{ in: 'head', of: [ 'ear' ], facing: [ - 0.55, 0.1, - 0.83 ], at: [ 60, 72, - 66 ], reach: 14, length: 3.4, lift: 11, flow: [ 0.3, 0.9, 0.1 ], tones: BLACK, lock: 0.25 },
	{ in: 'head', of: [ 'ear' ], facing: [ 0.75, - 0.4, 0.5 ], at: [ 27, 20, - 53 ], reach: 11, length: 22, lift: 30, lie: 20, flow: [ 0.85, 0.5, - 0.2 ], tones: { cream: 0.35, tan: 0.65 }, lock: 0.45, thick: 2 },
	{ in: 'head', of: [ 'ear' ], facing: [ 0.75, - 0.4, 0.5 ], at: [ 34, 37, - 51 ], reach: 11, length: 20, lift: 30, lie: 20, flow: [ 0.85, 0.5, - 0.2 ], tones: { cream: 0.4, tan: 0.6 }, lock: 0.45, thick: 2 },
	{ in: 'head', of: [ 'ear' ], facing: [ 0.75, - 0.4, 0.5 ], at: [ 44, 54, - 51 ], reach: 9, length: 13, lift: 24, lie: 14, flow: [ 0.7, 0.68, - 0.15 ], tones: { cream: 0.4, tan: 0.6 }, lock: 0.4, thick: 2 },
	{ in: 'head', of: [ 'ear' ], facing: [ 0.48, - 0.27, 0.83 ], at: [ 60, 67, - 56 ], reach: 8, length: 3, lift: 11, flow: [ 0.3, 0.9, 0 ], tones: { cream: 0.35, tan: 0.65 }, lock: 0.3, thick: 1.8 },
	{ in: 'head', of: [ 'ear', 'head' ], facing: [ 0.4, - 0.2, 0.89 ], at: [ 40, 22, - 72 ], reach: 6, length: 7, lift: 26, flow: [ 0.2, 0.95, 0 ], tones: { dusk: 0.9, cream: 0.1 }, lock: 0.4, thick: 0.6 },
	{ in: 'head', of: [ 'ear' ], facing: [ - 0.2, 0.04, 0.98 ], at: [ 50, 12, - 67 ], reach: 9, length: 11, lift: 24, lie: 12, flow: [ - 0.3, 0.9, 0.25 ], tones: { cream: 0.4, tan: 0.6 }, lock: 0.4, thick: 1.5 },
	{ in: 'head', of: [ 'ear' ], facing: [ - 0.2, 0.04, 0.98 ], at: [ 58, 29, - 66 ], reach: 9, length: 7, lift: 18, lie: 9, flow: [ - 0.35, 0.88, 0.25 ], tones: { cream: 0.4, tan: 0.6 }, lock: 0.35, thick: 1.5 },
	{ in: 'head', of: [ 'ear' ], facing: [ - 0.2, 0.04, 0.98 ], at: [ 64, 46, - 64 ], reach: 8, length: 3.4, lift: 11, lie: 6, flow: [ - 0.1, 0.95, 0.15 ], tones: { cream: 0.35, tan: 0.65 }, lock: 0.3, thick: 1.6 },
	{ in: 'head', of: [ 'ear', 'head' ], facing: [ 0.6, 0.2, 0.75 ], at: [ 45, 6, - 50 ], reach: 10, length: 13, lift: 30, lie: 16, flow: [ 0.15, 0.9, - 0.45 ], tones: { cream: 0.3, tan: 0.7 }, lock: 0.45, thick: 1.3 },

	// the neck's ruff and the bib: as deep as the trunk
	body( [ 0, 402, 245 ], 30, 64, 58, [ 0, - 0.2, - 1 ], { rust: 0.8, bay: 0.2 }, { lock: 0.27, lie: 25 } ),
	body( [ 28, 385, 240 ], 24, 62, 57, [ 0.2, - 0.45, - 0.9 ], { rust: 1 }, { lock: 0.28, lie: 24 } ),
	body( [ 32, 350, 240 ], 26, 66, 60, [ 0.15, - 0.7, - 0.7 ], { rust: 1 }, { lock: 0.3, lie: 25 } ),
	body( [ 33, 335, 200 ], 28, 70, 62, [ 0.2, - 0.6, - 0.8 ], { rust: 0.85, gold: 0.15 }, { lock: 0.3, lie: 26 } ),
	body( [ 0, 296, 285 ], 24, 52, 68, [ 0, - 0.8, - 0.6 ], { white: 0.85, cream: 0.15 }, { lock: 0.42, lie: 44, droop: 0.04 } ),
	body( [ 0, 272, 238 ], 24, 58, 66, [ 0, - 0.85, - 0.5 ], { white: 0.75, cream: 0.25 }, { lock: 0.44, lie: 38, droop: 0.05 } ),
	body( [ 0, 254, 185 ], 24, 58, 60, [ 0, - 0.9, - 0.4 ], { white: 0.7, cream: 0.3 }, { lock: 0.44, lie: 24, droop: 0.05 } ),
	body( [ 24, 280, 180 ], 20, 62, 60, [ 0.15, - 0.85, - 0.5 ], { rust: 0.7, cream: 0.3 }, { lock: 0.4, lie: 24 } ),
	// the trunk: orange before, its flanks speckled gold on dark, greying to the rump, white below
	body( [ 0, 366, 130 ], 40, 64, 64, [ 0, - 0.1, - 1 ], { rust: 0.6, bay: 0.3, gold: 0.1 }, { lock: 0.32, lie: 24 } ),
	body( [ 0, 368, 40 ], 50, 64, 62, [ 0, 0, - 1 ], { rust: 0.42, bay: 0.4, gold: 0.18 }, { lock: 0.3, lie: 24 } ),
	body( [ 0, 370, - 60 ], 50, 64, 62, [ 0, 0.02, - 1 ], { rust: 0.4, bay: 0.45, gold: 0.15 }, { lock: 0.3, lie: 24 } ),
	body( [ 0, 368, - 150 ], 40, 62, 62, [ 0, - 0.1, - 1 ], { rust: 0.35, bay: 0.45, gold: 0.1, frost: 0.1 }, { lock: 0.3, lie: 24 } ),
	body( [ 0, 345, - 222 ], 26, 62, 64, [ 0, - 0.5, - 0.9 ], { rust: 0.55, bay: 0.2, gold: 0.25 }, { lock: 0.34, lie: 26 } ),
	body( [ 44, 325, 130 ], 30, 51, 58, [ 0.05, - 0.6, - 0.8 ], { rust: 0.65, gold: 0.35 }, { lock: 0.3, lie: 21 } ),
	body( [ 47, 330, 40 ], 40, 62, 60, [ 0, - 0.3, - 0.95 ], { gold: 0.65, rust: 0.25, bay: 0.1 }, { lock: 0.3, lie: 22 } ),
	body( [ 42, 330, - 60 ], 40, 59, 60, [ 0, - 0.3, - 0.95 ], { gold: 0.5, frost: 0.25, rust: 0.25 }, { lock: 0.3, lie: 22 } ),
	body( [ 40, 270, 60 ], 34, 62, 60, [ 0, - 0.45, - 0.9 ], { rust: 0.75, gold: 0.25 }, { lock: 0.34, lie: 24 } ),
	body( [ 36, 280, - 50 ], 30, 59, 60, [ 0, - 0.45, - 0.9 ], { rust: 0.5, gold: 0.3, cream: 0.2 }, { lock: 0.34, lie: 24 } ),
	body( [ 0, 228, 90 ], 34, 57, 60, [ 0, - 0.25, - 1 ], { white: 0.9, cream: 0.1 }, { lock: 0.38, lie: 26 } ),
	body( [ 0, 250, - 10 ], 36, 59, 62, [ 0, - 0.3, - 1 ], { white: 0.7, cream: 0.3 }, { lock: 0.38, lie: 27 } ),
	body( [ 0, 276, - 110 ], 30, 51, 60, [ 0, - 0.4, - 1 ], { white: 0.7, cream: 0.3 }, { lock: 0.38, lie: 26 } ),

	// the fore leg: short, close hair
	{ of: ARM, at: [ 52, 290, 140 ], reach: 28, length: 40, lift: 58, lie: 26, flow: [ 0.02, - 0.75, - 0.65 ], tones: { rust: 0.6, gold: 0.4 }, lock: 0.3 },
	{ of: ARM, at: [ 50, 240, 112 ], reach: 24, length: 32, lift: 54, lie: 22, flow: [ 0, - 0.85, - 0.5 ], tones: { rust: 0.75, gold: 0.25 }, lock: 0.28 },
	{ of: ARM, at: [ 40, 205, 68 ], reach: 14, length: 24, lift: 54, lie: 22, flow: [ 0, - 0.85, - 0.5 ], tones: { rust: 1 }, lock: 0.28 },
	{ of: ARM, at: [ 36, 180, 104 ], reach: 16, length: 17, lift: 46, lie: 18, flow: [ 0, - 1, - 0.15 ], tones: { rust: 1 }, lock: 0.25 },
	{ of: ARM, at: [ 35, 160, 78 ], reach: 16, length: 20, lift: 48, lie: 20, flow: [ 0, - 0.92, - 0.4 ], tones: { rust: 0.7, black: 0.3 }, lock: 0.28 },
	{ of: ARM, at: [ 33, 115, 102 ], reach: 15, length: 14, lift: 44, lie: 16, flow: [ 0, - 1, - 0.1 ], tones: { black: 1 }, lock: 0.25 },
	{ of: ARM, at: [ 33, 110, 84 ], reach: 15, length: 17, lift: 48, lie: 20, flow: [ 0, - 0.95, - 0.35 ], tones: { black: 0.8, rust: 0.2 }, lock: 0.28 },
	{ of: ARM, at: [ 32, 66, 104 ], reach: 14, length: 12, lift: 42, lie: 15, flow: [ 0, - 1, 0.1 ], tones: { black: 1 }, lock: 0.25 },
	{ of: ARM, at: [ 32, 62, 86 ], reach: 12, length: 15, lift: 48, lie: 20, flow: [ 0, - 0.95, - 0.35 ], tones: { black: 0.9, rust: 0.1 }, lock: 0.28 },
	{ of: [ 'fingers', 'hand' ], at: [ 32, 26, 114 ], reach: 12, length: 12, lift: 36, lie: 12, flow: [ 0, - 0.5, 0.85 ], tones: { black: 1 }, lock: 0.35 },
	{ of: [ 'fingers' ], at: [ 32, 12, 130 ], reach: 10, length: 13, lift: 34, lie: 9, flow: [ 0, - 0.45, 0.9 ], tones: { black: 1 }, lock: 0.4 },
	{ of: [ 'fingers' ], at: [ 32, 4, 112 ], reach: 9, length: 9, lift: 40, lie: 12, flow: [ 0, - 0.5, 0.8 ], tones: { black: 0.6, bay: 0.4 }, lock: 0.35, facing: [ 0, - 1, 0 ] },

	// the hind leg
	{ of: LEG, at: [ 54, 315, - 170 ], reach: 32, length: 50, lift: 60, lie: 27, flow: [ 0, - 0.65, - 0.75 ], tones: { frost: 0.5, cream: 0.3, gold: 0.2 }, lock: 0.32 },
	{ of: LEG, at: [ 55, 270, - 150 ], reach: 28, length: 40, lift: 56, lie: 24, flow: [ 0, - 0.8, - 0.6 ], tones: { frost: 0.3, gold: 0.35, rust: 0.35 }, lock: 0.32 },
	{ of: LEG, at: [ 38, 285, - 222 ], reach: 22, length: 46, lift: 62, lie: 28, flow: [ 0, - 0.85, - 0.5 ], tones: { cream: 0.75, tan: 0.25 }, lock: 0.38 },
	{ of: LEG, at: [ 38, 235, - 178 ], reach: 18, length: 34, lift: 58, lie: 26, flow: [ 0, - 0.85, - 0.5 ], tones: { cream: 0.35, rust: 0.65 }, lock: 0.34 },
	{ of: LEG, at: [ 14, 265, - 165 ], reach: 16, length: 26, lift: 46, lie: 20, flow: [ 0, - 0.85, - 0.5 ], tones: { white: 0.7, cream: 0.3 }, lock: 0.32 },
	{ of: LEG, at: [ 48, 226, - 118 ], reach: 18, length: 26, lift: 50, lie: 21, flow: [ 0, - 0.9, - 0.45 ], tones: { gold: 0.4, rust: 0.4, black: 0.2 }, lock: 0.3 },
	{ of: LEG, at: [ 44, 180, - 150 ], reach: 18, length: 19, lift: 46, lie: 20, flow: [ 0, - 0.85, - 0.55 ], tones: { rust: 0.8, gold: 0.2 }, lock: 0.27 },
	{ of: LEG, at: [ 35, 172, - 180 ], reach: 14, length: 22, lift: 50, lie: 22, flow: [ 0, - 0.85, - 0.55 ], tones: { rust: 1 }, lock: 0.3 },
	{ of: LEG, at: [ 34, 128, - 184 ], reach: 13, length: 15, lift: 44, lie: 18, flow: [ 0, - 0.95, - 0.3 ], tones: { rust: 0.8, black: 0.2 }, lock: 0.26 },
	{ of: LEG, at: [ 33, 108, - 214 ], reach: 11, length: 14, lift: 44, lie: 20, flow: [ 0, - 1, - 0.1 ], tones: { rust: 0.6, black: 0.4 }, lock: 0.26 },
	{ of: LEG, at: [ 33, 70, - 188 ], reach: 14, length: 12, lift: 42, lie: 16, flow: [ 0, - 1, 0.1 ], tones: { black: 1 }, lock: 0.25 },
	{ of: LEG, at: [ 33, 70, - 206 ], reach: 12, length: 14, lift: 48, lie: 21, flow: [ 0, - 1, 0 ], tones: { rust: 0.35, black: 0.65 }, lock: 0.27 },
	{ of: [ 'toes', 'foot' ], at: [ 33, 26, - 178 ], reach: 12, length: 12, lift: 36, lie: 12, flow: [ 0, - 0.5, 0.85 ], tones: { black: 1 }, lock: 0.35 },
	{ of: [ 'toes' ], at: [ 33, 12, - 162 ], reach: 10, length: 13, lift: 34, lie: 9, flow: [ 0, - 0.45, 0.9 ], tones: { black: 1 }, lock: 0.4 },
	{ of: [ 'toes' ], at: [ 33, 4, - 180 ], reach: 9, length: 9, lift: 40, lie: 12, flow: [ 0, - 0.5, 0.8 ], tones: { black: 0.6, bay: 0.4 }, lock: 0.35, facing: [ 0, - 1, 0 ] },

	// the brush: dense, standing all round its bone; brown with dark ends, white at the tip
	{ of: [ 'tail*', 'pelvis' ], at: [ 0, 318, - 244 ], reach: 20, length: 59, lift: 60, lie: 22, flow: 'along', tones: { rust: 0.6, bay: 0.25, gold: 0.15 }, lock: 0.34 },
	{ of: [ 'tail*' ], at: [ 0, 278, - 299 ], reach: 40, length: 79, lift: 66, lie: 23, flow: 'along', tones: { sable: 0.65, rust: 0.2, bay: 0.15 }, lock: 0.36, facing: [ 0, 0.7, - 0.7 ], thick: 1.15 },
	{ of: [ 'tail*' ], at: [ 0, 258, - 299 ], reach: 40, length: 79, lift: 66, lie: 23, flow: 'along', tones: { sable: 0.55, tan: 0.2, rust: 0.25 }, lock: 0.36, facing: [ 0, - 0.7, 0.7 ], thick: 1.15 },
	{ of: [ 'tail*' ], at: [ 0, 214, - 353 ], reach: 40, length: 86, lift: 66, lie: 23, flow: 'along', tones: { sable: 0.75, rust: 0.12, bay: 0.13 }, lock: 0.36, facing: [ 0, 0.7, - 0.7 ], thick: 1.15 },
	{ of: [ 'tail*' ], at: [ 0, 194, - 353 ], reach: 40, length: 86, lift: 66, lie: 23, flow: 'along', tones: { sable: 0.7, tan: 0.18, rust: 0.12 }, lock: 0.36, facing: [ 0, - 0.7, 0.7 ], thick: 1.15 },
	{ of: [ 'tail*' ], at: [ 0, 135, - 430 ], reach: 40, length: 84, lift: 62, lie: 21, flow: 'along', tones: { sable: 0.92, rust: 0.08 }, lock: 0.36, thick: 1.15 },
	{ of: [ 'tail*' ], at: [ 0, 84, - 524 ], reach: 26, length: 77, lift: 38, lie: 7, flow: 'along', tones: { white: 1 }, lock: 0.4, thick: 1.1 },
];

const tones: Record<string, Tone> = {
	// (dark wool below, and only the last fifth of a hair seen: its light end over the dark of the ones behind)
	rust: { at: [ 0, 0.45, 0.72, 0.86, 1 ], along: [ [ 0.045, 0.03, 0.025 ], [ 0.085, 0.042, 0.025 ], [ 0.34, 0.09, 0.016 ], [ 0.64, 0.19, 0.03 ], [ 0.58, 0.155, 0.022 ] ], wool: [ [ 0.11, 0.075, 0.06 ], [ 0.2, 0.1, 0.048 ], [ 0.36, 0.13, 0.034 ] ], vary: 0.2 },
	gold: { at: [ 0, 0.5, 0.78, 0.88, 1 ], along: [ [ 0.05, 0.036, 0.03 ], [ 0.085, 0.05, 0.034 ], [ 0.16, 0.062, 0.024 ], [ 0.68, 0.29, 0.075 ], [ 0.72, 0.33, 0.095 ] ], wool: [ [ 0.11, 0.08, 0.067 ], [ 0.17, 0.1, 0.062 ], [ 0.28, 0.145, 0.064 ] ], vary: 0.18 },
	bay: { at: [ 0, 0.5, 0.75, 0.87, 1 ], along: [ [ 0.05, 0.035, 0.03 ], [ 0.09, 0.045, 0.028 ], [ 0.3, 0.09, 0.02 ], [ 0.38, 0.105, 0.02 ], [ 0.07, 0.024, 0.012 ] ], wool: [ [ 0.12, 0.085, 0.07 ], [ 0.2, 0.11, 0.06 ], [ 0.3, 0.13, 0.045 ] ], vary: 0.2 },
	// (the face's: the deepest red it bears)
	flame: { at: [ 0, 0.5, 0.74, 0.86, 0.95, 1 ], along: [ [ 0.045, 0.028, 0.022 ], [ 0.07, 0.03, 0.018 ], [ 0.2, 0.048, 0.008 ], [ 0.52, 0.125, 0.01 ], [ 0.76, 0.23, 0.018 ], [ 0.82, 0.33, 0.045 ] ], wool: [ [ 0.09, 0.055, 0.042 ], [ 0.15, 0.06, 0.028 ], [ 0.26, 0.075, 0.017 ] ], vary: 0.28 },
	tan: { along: [ [ 0.12, 0.08, 0.055 ], [ 0.3, 0.16, 0.07 ], [ 0.5, 0.22, 0.075 ], [ 0.64, 0.3, 0.115 ], [ 0.64, 0.31, 0.13 ] ], vary: 0.18 },
	cream: { along: [ [ 0.17, 0.125, 0.09 ], [ 0.4, 0.26, 0.14 ], [ 0.66, 0.44, 0.21 ], [ 0.76, 0.53, 0.27 ], [ 0.74, 0.52, 0.29 ] ], vary: 0.12 },
	// (red with a pale end: the thin light hairs that stand over the brow and the cheeks)
	tick: { along: [ [ 0.05, 0.032, 0.026 ], [ 0.11, 0.045, 0.022 ], [ 0.4, 0.11, 0.02 ], [ 0.84, 0.6, 0.34 ], [ 0.78, 0.55, 0.32 ] ], vary: 0.2 },
	// (grey wool, a cream band, a black end: the rump's)
	frost: { at: [ 0, 0.45, 0.7, 0.8, 0.9, 1 ], along: [ [ 0.09, 0.075, 0.065 ], [ 0.13, 0.1, 0.08 ], [ 0.24, 0.17, 0.11 ], [ 0.72, 0.54, 0.29 ], [ 0.66, 0.47, 0.24 ], [ 0.05, 0.035, 0.026 ] ], wool: [ [ 0.15, 0.125, 0.11 ], [ 0.24, 0.19, 0.15 ], [ 0.42, 0.32, 0.2 ] ], vary: 0.18 },
	sable: { at: [ 0, 0.5, 0.72, 0.84, 0.92, 1 ], along: [ [ 0.08, 0.06, 0.05 ], [ 0.12, 0.076, 0.046 ], [ 0.32, 0.155, 0.055 ], [ 0.27, 0.12, 0.04 ], [ 0.05, 0.028, 0.017 ], [ 0.016, 0.011, 0.009 ] ], wool: [ [ 0.1, 0.078, 0.065 ], [ 0.16, 0.1, 0.058 ], [ 0.24, 0.125, 0.052 ] ], vary: 0.2 },
	white: { along: [ [ 0.3, 0.27, 0.25 ], [ 0.55, 0.52, 0.49 ], [ 0.85, 0.81, 0.74 ], [ 0.9, 0.865, 0.8 ], [ 0.9, 0.865, 0.805 ] ], wool: [ [ 0.4, 0.38, 0.36 ], [ 0.7, 0.68, 0.65 ], [ 0.82, 0.8, 0.76 ] ], vary: 0.06 },
	black: { along: [ [ 0.028, 0.021, 0.018 ], [ 0.018, 0.013, 0.011 ], [ 0.011, 0.008, 0.007 ], [ 0.009, 0.0065, 0.0055 ], [ 0.009, 0.0065, 0.0055 ] ], wool: [ [ 0.035, 0.027, 0.023 ], [ 0.026, 0.019, 0.016 ], [ 0.018, 0.013, 0.011 ] ], vary: 0.25 },
	dusk: { along: [ [ 0.12, 0.09, 0.08 ], [ 0.14, 0.1, 0.085 ], [ 0.16, 0.12, 0.1 ], [ 0.2, 0.15, 0.12 ], [ 0.24, 0.18, 0.14 ] ], vary: 0.2 },
};

export const FOX_COAT: CoatNumbers = {
	places, tones,
	marks: [
		// the white of the lips, the cheeks, the throat and the breast, with its edge under the eye
		{ tones: WHITE, soft: 2.4, ragged: 2.2, grain: 7, of: [ 'head', 'jaw' ], on: [
			{ kind: 'loft', name: 'lips', in: 'head', sections: [ { at: [ 0, - 36, 80 ], wide: 30, up: 19, down: 30 }, { at: [ 0, - 36, 58 ], wide: 40, up: 18.5, down: 30 }, { at: [ 0, - 38, 40 ], wide: 50, up: 20.5, down: 30 }, { at: [ 0, - 40, 20 ], wide: 60, up: 25, down: 34 }, { at: [ 0, - 42, 0 ], wide: 70, up: 30, down: 40 }, { at: [ 0, - 47, - 22 ], wide: 74, up: 38, down: 44 }, { at: [ 0, - 58, - 46 ], wide: 74, up: 40, down: 50 } ] },
		] },
		{ tones: WHITE, soft: 11, ragged: 10, grain: 22, of: [ 'neck1', 'neck2', 'chest', 'scapula' ], on: [
			{ kind: 'loft', name: 'bib', sections: [ { at: [ 0, 312, 306 ], wide: 38, up: 34, down: 40 }, { at: [ 0, 286, 256 ], wide: 31, up: 30, down: 40 }, { at: [ 0, 258, 214 ], wide: 24, up: 24, down: 40 }, { at: [ 0, 226, 182 ], wide: 17, up: 30, down: 30 } ] },
		] },
		// the dark line from the eye's corner to the whiskers
		{ tones: { bay: 0.4, black: 0.6 }, soft: 2.2, ragged: 1.6, grain: 5, share: 0.3, of: [ 'head' ], on: [ { kind: 'cord', name: 'tear', in: 'head', points: [ [ 11, - 6, 14 ], [ 13.5, - 10, 28 ], [ 14.5, - 17, 42 ], [ 14, - 21, 50 ] ], r: [ 1.4, 1.8, 2.4, 3 ] } ] },
		// black lips and a dark rim to the lids
		{ tones: BLACK, soft: 1.1, ragged: 0.7, grain: 4, of: [ 'head', 'jaw' ], on: [ { kind: 'cord', name: 'lip', in: 'head', points: LIP, r: [ 0.1, 0.3, 0.8, 1.6, 2.3, 2.6 ] } ] },
		{ tones: { bay: 0.7, black: 0.3 }, soft: 1.6, ragged: 0.8, grain: 4, share: 0.45, of: [ 'head' ], on: [ { kind: 'ball', name: 'rim', in: 'head', at: EYE, r: [ 10.6, 8.6, 10.6 ] } ] },
		// black stockings: up the front of the fore leg to the elbow, up the hind leg to the hock
		{ tones: BLACK, soft: 5, ragged: 6, grain: 14, of: [ 'radius', 'hand', 'fingers', 'humerus' ], on: [ { kind: 'cord', name: 'stocking', points: [ [ 33, 0, 128 ], [ 32, 40, 108 ], [ 34, 90, 104 ], [ 37, 140, 106 ], [ 40, 188, 110 ], [ 43, 225, 122 ] ], r: [ 26, 21, 18, 15, 12, 7 ] } ] },
		{ tones: BLACK, soft: 5, ragged: 5, grain: 14, of: [ 'foot', 'toes', 'tibia', 'femur' ], on: [ { kind: 'cord', name: 'hindStocking', points: [ [ 34, 0, - 160 ], [ 34, 40, - 182 ], [ 37, 90, - 186 ], [ 41, 130, - 176 ], [ 45, 180, - 134 ], [ 48, 222, - 100 ] ], r: [ 24, 17, 13, 11, 9, 6 ] } ] },
		// the dark spot on the brush, a hand from its root
		{ tones: { sable: 0.4, black: 0.6 }, soft: 6, ragged: 5, grain: 18, share: 0.7, of: [ 'tail*' ], on: [ { kind: 'ball', name: 'spot', at: [ 0, 296, - 290 ], r: [ 9, 12, 22 ], turn: [ 45, 0, 0 ] } ] },
	],
	bare: [
		{ kind: 'ball', name: 'nosepad', in: 'head', at: [ 0, - 19.4, 73.2 ], r: [ 9.8, 7.6, 6.8 ] },
		{ kind: 'cord', name: 'nosepadLow', in: 'head', points: [ [ 0, - 22, 74 ], [ 0, - 24.6, 74.2 ], [ 0, - 27, 74 ] ], r: [ 4.4, 1.2, 0.1 ] },
		{ kind: 'cord', name: 'lipEdge', in: 'head', points: LIP, r: [ 0.1, 0.2, 0.5, 1.1, 1.7, 1.9 ] },
		{ kind: 'lids', name: 'lidEdge', in: 'head', at: EYE, ...LIDS, deep: 18, edge: [ { at: - 14, top: - 1.4, bottom: - 3 }, { at: - 9.4, top: 1.6, bottom: - 4.3 }, { at: - 5.4, top: 4, bottom: - 5.3 }, { at: - 2.4, top: 5.1, bottom: - 6 }, { at: 1, top: 5.3, bottom: - 5.9 }, { at: 4, top: 4.5, bottom: - 4.9 }, { at: 6.9, top: 2.9, bottom: - 3 }, { at: 10, top: 0.9, bottom: - 0.9 } ] },
		{ kind: 'ball', name: 'palmpad', at: [ 32, 2, 106 ], r: [ 10, 5, 8 ] },
		{ kind: 'ball', name: 'solepad', at: [ 33, 2, - 186 ], r: [ 9, 5, 7.5 ] },
	],
	outer: { width: [ 0.038, 0.0008 ], cover: 9 },
	wool: { width: [ 0.06, 0.001 ], cover: 3.5, long: 0.58 },
	stray: [ 0.19, 0.035 ],
};
