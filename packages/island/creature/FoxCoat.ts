// The red fox's winter coat: how long the hair is, how it flows and what it bears at each place.
// Millimetres; the head's places are in the head's frame ( Fox.ts ).
import type { CoatNumbers, Place, Tone } from '../../render/creature/Coat.ts';
import { onEar } from '../../render/creature/Ear.ts';
import type { Ball, Volume } from '../../render/creature/Volume.ts';
import { add, times, type Vec } from '../../render/creature/Vec.ts';
import { EAR, MOUTH, NOSE, WHISKERS } from './FoxHead.ts';

const RUST = { rust: 1 }, RUSSET = { russet: 1 }, MILK = { milk: 1 }, WHITE = { white: 1 }, BLACK = { black: 1 };
/** Short hair that lies close and holds to no lock. */
const VELVET = { lock: 0, wild: 0.6, thick: 1.3 };
const HEAD = [ 'head', 'jaw' ], GORGE = [ 'head', 'jaw', 'neck2' ], TRUNK = [ 'pelvis', 'loin', 'back', 'chest', 'scapula', 'neck1', 'neck2' ], ARM = [ 'scapula', 'humerus', 'radius', 'hand' ], LEG = [ 'pelvis', 'femur', 'tibia', 'foot' ];

const face = ( at: Vec, reach: number, length: number, lift: number, flow: Vec, tones: Record<string, number>, more: Partial<Place> = {} ): Place => ( { in: 'head', of: HEAD, at, reach, length, lift, flow, tones, ...more } );
/** On the ear: at a share of its height, round it from its back edge ( - 1 ) to its front one ( 1 ); it flows up, and toward the front edge. */
const pinna = ( within: boolean, height: number, round: number, reach: number, length: number, lift: number, lie: number, [ rise, across ]: [ number, number ], tones: Record<string, number>, more: Partial<Place> = {} ): Place => {

	const { at, out, up, front } = onEar( EAR, height, round );
	return { in: 'head', of: [ 'ear' ], facing: within ? times( out, - 1 ) : out, at, reach, length, lift, lie, flow: add( times( up, rise ), front, across ), tones, lock: 0.3, ...more };

};
const body = ( at: Vec, reach: number, length: number, lift: number, flow: Vec, tones: Record<string, number>, more: Partial<Place> = {} ): Place => ( { of: TRUNK, at, reach, length, lift, flow, tones, ...more } );

const places: Place[] = [
	// the muzzle, from the nose back: as short and even as velvet, pale on its bridge
	face( [ 0, - 12, 64 ], 6, 1.7, 14, [ 0, 0.5, - 1 ], { tan: 0.85, cream: 0.15 }, VELVET ),
	face( [ 9, - 15, 66 ], 5, 1.8, 14, [ 0.35, 0.2, - 1 ], { tan: 0.5, milk: 0.5 }, VELVET ),
	face( [ 0, - 8, 52 ], 9, 2.7, 9, [ 0, 0.35, - 1 ], { tan: 1 }, VELVET ),
	face( [ 0, 0, 37 ], 9, 3.4, 9, [ 0, 0.5, - 1 ], { tan: 0.65, russet: 0.35 }, VELVET ),
	face( [ 0, 5, 27 ], 6, 4.4, 14, [ 0, 0.7, - 0.7 ], { russet: 0.8, tan: 0.2 }, VELVET ),
	face( [ 13, - 13, 50 ], 8, 3, 9, [ 0.15, 0.1, - 1 ], { tan: 0.55, russet: 0.45 }, VELVET ),
	face( [ 16, - 10, 30 ], 9, 3.4, 9, [ 0.25, 0.12, - 1 ], RUSSET, VELVET ),
	face( [ 14, - 29, 62 ], 7, 2.2, 14, [ 0.3, - 0.35, - 1 ], MILK, VELVET ),
	face( [ 18, - 31, 44 ], 8, 3, 13, [ 0.2, - 0.35, - 1 ], MILK, VELVET ),
	face( [ 19.4, - 30, 26 ], 8, 4.8, 18, [ 0.45, - 0.35, - 0.85 ], MILK, { lock: 0.06, wild: 0.8 } ),
	...MOUTH.slice( 1, 9 ).map( ( [ x, y, z ], i ) => face( [ x + 4, y + 2.4, z + 1 ], 3, 1.6 + i * 0.12, 10, [ 0.1, - 0.45, - 0.9 ], MILK, VELVET ) ),
	face( [ 0, - 46, 63 ], 4, 1.6, 10, [ 0, - 0.6, - 0.8 ], MILK, VELVET ),
	face( [ 0, - 51, 54 ], 6, 2.4, 13, [ 0, - 0.3, - 1 ], MILK, VELVET ),
	face( [ 0, - 53, 44 ], 8, 3.6, 16, [ 0, - 0.2, - 1 ], MILK, { lock: 0.08 } ),
	face( [ 11, - 50.5, 36 ], 8, 4.4, 16, [ 0.15, - 0.3, - 1 ], MILK, { lock: 0.08 } ),
	// (longer from here back, and hanging more: it fills the corner between the jaw and the throat)
	face( [ 0, - 52, 26 ], 11, 7, 16, [ 0, - 0.15, - 1 ], WHITE, { lock: 0.2 } ),
	face( [ 0, - 51, 8 ], 10, 11, 34, [ 0, - 0.2, - 1 ], WHITE, { lock: 0.22, lie: 16 } ),
	face( [ 17, - 43, 14 ], 9, 9, 24, [ 0.3, - 0.45, - 0.85 ], WHITE, { lock: 0.2, lie: 14 } ),
	face( [ 0, - 48, - 10 ], 9, 21, 56, [ 0, - 0.35, - 0.93 ], WHITE, { of: GORGE, lock: 0.24, lie: 34, wild: 1.4 } ),
	face( [ 0, - 43, - 24 ], 9, 31, 74, [ 0, - 0.55, - 0.85 ], WHITE, { of: GORGE, lock: 0.28, lie: 48, wild: 1.5 } ),
	face( [ 0, - 36, - 42 ], 11, 48, 78, [ 0, - 0.8, - 0.6 ], WHITE, { of: GORGE, lock: 0.32, lie: 40, droop: 0.06, wild: 1.8 } ),
	// the forehead: seen from the side its fur stands 5 deep before the eyes, 21 over them and 32 between the ears, all of
	// it hair that lies back over the next: steep only as the skin rises there
	face( [ 0, 3, 28 ], 5, 6.5, 20, [ 0, 0.7, - 0.7 ], { ginger: 0.4, russet: 0.6 }, { lock: 0.06, lie: 15 } ),
	face( [ 0, 7, 21 ], 5, 18, 42, [ 0, 0.8, - 0.6 ], { ginger: 0.6, russet: 0.3, tick: 0.1 }, { lock: 0.12, lie: 37 } ),
	face( [ 0, 11, 13 ], 6, 28, 53, [ 0, 0.8, - 0.6 ], { ginger: 0.85, tick: 0.15 }, { lock: 0.18, lie: 47 } ),
	face( [ 0, 14.5, 6 ], 7, 31, 54, [ 0, 0.7, - 0.7 ], { ginger: 0.82, tick: 0.18 }, { lock: 0.22, lie: 47 } ),
	face( [ 0, 18.3, - 4 ], 9, 34, 56, [ 0, 0.55, - 0.85 ], { ginger: 0.82, tick: 0.18 }, { lock: 0.24, lie: 48 } ),
	face( [ 0, 22.5, - 17 ], 11, 39, 58, [ 0, 0.4, - 0.9 ], { ginger: 0.85, tick: 0.15 }, { lock: 0.25, lie: 49 } ),
	face( [ 0, 26, - 38 ], 12, 46, 60, [ 0, 0.1, - 1 ], { ginger: 0.85, rust: 0.1, tick: 0.05 }, { lock: 0.25, lie: 47 } ),
	face( [ 0, 25, - 66 ], 16, 47, 57, [ 0, - 0.2, - 1 ], { rust: 0.85, bay: 0.15 }, { lock: 0.27, lie: 32 } ),
	face( [ 12, 9, 15 ], 5, 11, 32, [ 0.12, 0.75, - 0.65 ], { flame: 0.6, russet: 0.3, tick: 0.1 }, { lock: 0.12, lie: 27 } ),
	face( [ 14, 14, 3 ], 6, 20, 43, [ 0.12, 0.75, - 0.65 ], { ginger: 0.78, tick: 0.22 }, { lock: 0.2, lie: 38 } ),
	face( [ 20, 18.5, - 11 ], 8, 31, 53, [ 0.12, 0.7, - 0.7 ], { ginger: 0.78, tick: 0.22 }, { lock: 0.24, lie: 42 } ),
	face( [ 22, 22, - 34 ], 8, 36, 56, [ 0.1, 0.6, - 0.8 ], { ginger: 0.85, tan: 0.15 }, { lock: 0.27, lie: 44 } ),
	// round the eye: short, close and deep red
	face( [ 15.6, - 5, 13 ], 4.4, 1.3, 5, [ 0.05, 0.6, - 0.8 ], RUSSET, VELVET ),
	face( [ 13, 2, 18 ], 5, 2.6, 9, [ 0.05, 0.6, - 0.8 ], RUSSET, VELVET ),
	face( [ 21, 7.8, 7.5 ], 3, 2.4, 12, [ 0.2, 0.8, - 0.55 ], RUSSET, VELVET ),
	face( [ 19, 11.5, 5 ], 3.5, 8, 24, [ 0.15, 0.8, - 0.6 ], { russet: 0.4, flame: 0.6 }, { lock: 0.08, lie: 20 } ),
	face( [ 27, 12.5, - 4 ], 4, 10, 28, [ 0.3, 0.7, - 0.65 ], { russet: 0.2, flame: 0.7, tick: 0.1 }, { lock: 0.1, lie: 23 } ),
	face( [ 29, 8, - 3.5 ], 3, 3.2, 16, [ 0.45, 0.6, - 0.65 ], { russet: 0.7, flame: 0.3 }, VELVET ),
	face( [ 24, - 8.6, 6 ], 4, 1.8, 7, [ 0.5, - 0.55, - 0.65 ], RUSSET, VELVET ),
	face( [ 31, - 6.8, - 4 ], 4, 2.6, 10, [ 0.45, - 0.35, - 0.8 ], RUSSET, VELVET ),
	face( [ 33, 1, - 10 ], 4, 4, 16, [ 0.5, 0.1, - 0.85 ], { flame: 0.9, tick: 0.1 }, { lock: 0.08 } ),
	face( [ 30, 14, - 17 ], 8, 18, 46, [ 0.4, 0.5, - 0.8 ], { ginger: 0.76, tick: 0.24 }, { lock: 0.25, lie: 32 } ),
	face( [ 25, - 14, 11 ], 6, 4, 14, [ 0.5, - 0.25, - 0.85 ], { russet: 0.7, flame: 0.3 }, { lock: 0.05 } ),
	face( [ 34, - 11, - 9 ], 7, 9, 28, [ 0.55, - 0.35, - 0.85 ], { flame: 0.78, tick: 0.22 }, { lock: 0.18, lie: 16 } ),
	// the cheeks: they stand out to the side, so that the white of them is seen from the front
	face( [ 38, 2, - 26 ], 11, 17, 38, [ 0.55, - 0.3, - 0.85 ], { flame: 0.7, tick: 0.3 }, { lock: 0.24, lie: 28, wild: 1.3 } ),
	face( [ 25, - 21, 9 ], 7, 8, 30, [ 0.62, - 0.4, - 0.78 ], { milk: 0.8, tan: 0.2 }, { lock: 0.12, lie: 20 } ),
	face( [ 26, - 29, - 2 ], 8, 17, 48, [ 0.62, - 0.45, - 0.7 ], WHITE, { lock: 0.2, lie: 32, wild: 1.4 } ),
	face( [ 38, - 14, - 30 ], 12, 27, 46, [ 0.55, - 0.55, - 0.72 ], { flame: 0.75, tick: 0.25 }, { lock: 0.25, lie: 32, wild: 1.4 } ),
	face( [ 33, - 30, - 16 ], 11, 28, 53, [ 0.55, - 0.6, - 0.66 ], WHITE, { lock: 0.22, lie: 35, wild: 1.6 } ),
	face( [ 35, - 24, - 46 ], 14, 44, 56, [ 0.42, - 0.8, - 0.54 ], { rust: 0.75, cream: 0.25 }, { lock: 0.28, lie: 32, droop: 0.04, wild: 1.5 } ),
	face( [ 26, - 38, - 32 ], 12, 40, 58, [ 0.4, - 0.83, - 0.46 ], WHITE, { lock: 0.28, lie: 32, droop: 0.04, wild: 1.8 } ),
	face( [ 21, - 42, - 6 ], 10, 19, 42, [ 0.42, - 0.6, - 0.72 ], WHITE, { lock: 0.22, lie: 24, wild: 1.4 } ),
	face( [ 41, 0, - 48 ], 10, 28, 44, [ 0.45, - 0.62, - 0.74 ], { flame: 0.8, tan: 0.2 }, { lock: 0.28, lie: 28, wild: 1.3 } ),
	face( [ 34, 12, - 80 ], 14, 48, 54, [ 0.3, - 0.77, - 0.64 ], RUST, { lock: 0.28, lie: 26 } ),

	// the ears: velvet on the back, black from near the root
	...[ - 0.7, 0, 0.7 ].flatMap( ( round ) => [
		pinna( false, 0.06, round, 12, 13, 22, 10, [ 1, 0 ], { rust: 0.8, black: 0.2 }, { lock: 0.4 } ),
		pinna( false, 0.3, round, 11, 6, 13, 6, [ 1, 0 ], { black: 0.92, rust: 0.08 }, { lock: 0.12 } ),
		pinna( false, 0.62, round, 11, 3.6, 11, 6, [ 1, 0 ], BLACK, { lock: 0.08 } ),
		pinna( false, 0.93, round, 9, 2.8, 10, 6, [ 1, 0 ], BLACK, { lock: 0.05 } ),
	] ),
	// long pale fringes from the front edge half across the opening, shorter ones from the back edge, and all of the tip
	// lined; the middle all but bare
	...[ [ 0.1, 26 ], [ 0.28, 25 ], [ 0.45, 21 ], [ 0.6, 15 ], [ 0.74, 9 ] ].map( ( [ height, length ] ) => pinna( true, height, 0.88, 9, length, 48, 36, [ 0.8, 0.4 ], { cream: 0.6, tan: 0.4 }, { lock: 0.3, thick: 2.2 } ) ),
	...[ [ 0.1, 15 ], [ 0.3, 11 ], [ 0.5, 8 ], [ 0.7, 6 ] ].map( ( [ height, length ] ) => pinna( true, height, - 0.88, 8, length, 36, 22, [ 0.9, - 0.35 ], { cream: 0.45, tan: 0.55 }, { lock: 0.26, thick: 1.9 } ) ),
	pinna( true, 0.2, 0, 9, 7, 24, 12, [ 1, 0 ], { dusk: 0.85, tan: 0.15 }, { thick: 0.5 } ),
	pinna( true, 0.46, - 0.15, 9, 5, 20, 10, [ 1, 0 ], { dusk: 0.6, tan: 0.4 }, { thick: 0.8 } ),
	pinna( true, 0.7, 0, 8, 4.6, 16, 8, [ 1, 0 ], { tan: 0.75, cream: 0.25 }, { thick: 1.7, lock: 0.12 } ),
	pinna( true, 0.9, 0, 8, 4, 14, 8, [ 1, 0 ], { tan: 0.7, cream: 0.3 }, { thick: 1.8, lock: 0.08 } ),
	{ in: 'head', of: [ 'ear', 'head' ], facing: [ 0.6, 0.2, 0.75 ], at: [ 48, 5, - 47 ], reach: 9, length: 13, lift: 32, lie: 18, flow: [ 0.15, 0.9, - 0.45 ], tones: { tan: 0.7, cream: 0.3 }, lock: 0.3, thick: 1.3 },

	// the neck's ruff and the bib: as deep as the trunk
	body( [ 0, 402, 245 ], 30, 64, 58, [ 0, - 0.2, - 1 ], { rust: 0.8, bay: 0.2 }, { lock: 0.27, lie: 25 } ),
	body( [ 28, 385, 240 ], 24, 62, 57, [ 0.2, - 0.33, - 0.93 ], { rust: 1 }, { lock: 0.28, lie: 24 } ),
	body( [ 32, 350, 240 ], 26, 66, 58, [ 0.15, - 0.54, - 0.83 ], { rust: 1 }, { lock: 0.3, lie: 25 } ),
	body( [ 33, 335, 200 ], 28, 70, 62, [ 0.2, - 0.6, - 0.8 ], { rust: 0.85, gold: 0.15 }, { lock: 0.3, lie: 26 } ),
	body( [ 0, 336, 268 ], 18, 54, 68, [ 0, - 0.75, - 0.66 ], { white: 0.9, cream: 0.1 }, { lock: 0.38, lie: 30, droop: 0.06, wild: 2 } ),
	body( [ 0, 313, 243 ], 20, 57, 66, [ 0, - 0.75, - 0.66 ], { white: 0.85, cream: 0.15 }, { lock: 0.4, lie: 29, droop: 0.06, wild: 2 } ),
	body( [ 0, 290, 214 ], 20, 59, 64, [ 0, - 0.8, - 0.6 ], { white: 0.75, cream: 0.25 }, { lock: 0.42, lie: 28, droop: 0.06, wild: 2 } ),
	body( [ 0, 262, 185 ], 22, 58, 60, [ 0, - 0.88, - 0.45 ], { white: 0.7, cream: 0.3 }, { lock: 0.44, lie: 25, droop: 0.06, wild: 2 } ),
	body( [ 22, 336, 256 ], 18, 58, 64, [ 0.25, - 0.75, - 0.62 ], { white: 0.6, cream: 0.2, rust: 0.2 }, { lock: 0.34, lie: 28, wild: 1.7 } ),
	body( [ 24, 296, 196 ], 20, 62, 62, [ 0.15, - 0.85, - 0.5 ], { rust: 0.7, cream: 0.3 }, { lock: 0.4, lie: 26, wild: 1.4 } ),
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
	// the face's: short hair red to its root; the cheeks' and the brow's deep red with a lighter end; the forehead's lighter still
	russet: { along: [ [ 0.2, 0.068, 0.02 ], [ 0.4, 0.118, 0.024 ], [ 0.56, 0.17, 0.032 ], [ 0.66, 0.225, 0.046 ] ], vary: 0.16 },
	flame: { at: [ 0, 0.5, 0.74, 0.86, 0.95, 1 ], along: [ [ 0.045, 0.028, 0.022 ], [ 0.08, 0.035, 0.02 ], [ 0.26, 0.07, 0.016 ], [ 0.54, 0.15, 0.03 ], [ 0.72, 0.25, 0.055 ], [ 0.78, 0.34, 0.09 ] ], wool: [ [ 0.1, 0.06, 0.045 ], [ 0.18, 0.07, 0.032 ], [ 0.32, 0.1, 0.028 ] ], vary: 0.26 },
	ginger: { at: [ 0, 0.5, 0.74, 0.86, 0.95, 1 ], along: [ [ 0.05, 0.032, 0.025 ], [ 0.1, 0.045, 0.024 ], [ 0.34, 0.11, 0.028 ], [ 0.62, 0.22, 0.05 ], [ 0.78, 0.34, 0.09 ], [ 0.82, 0.46, 0.16 ] ], wool: [ [ 0.11, 0.07, 0.05 ], [ 0.2, 0.09, 0.04 ], [ 0.36, 0.135, 0.04 ] ], vary: 0.24 },
	tan: { along: [ [ 0.12, 0.08, 0.055 ], [ 0.3, 0.16, 0.07 ], [ 0.5, 0.22, 0.075 ], [ 0.64, 0.3, 0.115 ], [ 0.64, 0.31, 0.13 ] ], vary: 0.18 },
	cream: { along: [ [ 0.17, 0.125, 0.09 ], [ 0.4, 0.26, 0.14 ], [ 0.66, 0.44, 0.21 ], [ 0.76, 0.53, 0.27 ], [ 0.74, 0.52, 0.29 ] ], vary: 0.12 },
	// (red with a pale end: the thin light hairs that stand over the brow and the cheeks)
	tick: { along: [ [ 0.05, 0.032, 0.026 ], [ 0.11, 0.045, 0.022 ], [ 0.4, 0.11, 0.02 ], [ 0.84, 0.6, 0.34 ], [ 0.78, 0.55, 0.32 ] ], vary: 0.2 },
	// (grey wool, a cream band, a black end: the rump's)
	frost: { at: [ 0, 0.45, 0.7, 0.8, 0.9, 1 ], along: [ [ 0.09, 0.075, 0.065 ], [ 0.13, 0.1, 0.08 ], [ 0.24, 0.17, 0.11 ], [ 0.72, 0.54, 0.29 ], [ 0.66, 0.47, 0.24 ], [ 0.05, 0.035, 0.026 ] ], wool: [ [ 0.15, 0.125, 0.11 ], [ 0.24, 0.19, 0.15 ], [ 0.42, 0.32, 0.2 ] ], vary: 0.18 },
	sable: { at: [ 0, 0.5, 0.72, 0.84, 0.92, 1 ], along: [ [ 0.08, 0.06, 0.05 ], [ 0.12, 0.076, 0.046 ], [ 0.32, 0.155, 0.055 ], [ 0.27, 0.12, 0.04 ], [ 0.05, 0.028, 0.017 ], [ 0.016, 0.011, 0.009 ] ], wool: [ [ 0.1, 0.078, 0.065 ], [ 0.16, 0.1, 0.058 ], [ 0.24, 0.125, 0.052 ] ], vary: 0.2 },
	// (grey at the root: where the tufts part it is darker)
	white: { at: [ 0, 0.2, 0.42, 0.7, 1 ], along: [ [ 0.2, 0.18, 0.168 ], [ 0.48, 0.45, 0.42 ], [ 0.84, 0.805, 0.75 ], [ 0.93, 0.9, 0.845 ], [ 0.93, 0.9, 0.85 ] ], wool: [ [ 0.2, 0.185, 0.175 ], [ 0.4, 0.38, 0.355 ], [ 0.64, 0.61, 0.57 ] ], vary: 0.1 },
	// (the short white hair of the lips and the chin: white to its root)
	milk: { along: [ [ 0.6, 0.565, 0.52 ], [ 0.86, 0.83, 0.785 ], [ 0.93, 0.905, 0.86 ] ], wool: [ [ 0.5, 0.47, 0.44 ], [ 0.72, 0.69, 0.65 ], [ 0.86, 0.83, 0.79 ] ], vary: 0.08 },
	black: { along: [ [ 0.028, 0.021, 0.018 ], [ 0.018, 0.013, 0.011 ], [ 0.011, 0.008, 0.007 ], [ 0.009, 0.0065, 0.0055 ], [ 0.009, 0.0065, 0.0055 ] ], wool: [ [ 0.035, 0.027, 0.023 ], [ 0.026, 0.019, 0.016 ], [ 0.018, 0.013, 0.011 ] ], vary: 0.25 },
	dusk: { along: [ [ 0.12, 0.09, 0.08 ], [ 0.14, 0.1, 0.085 ], [ 0.16, 0.12, 0.1 ], [ 0.2, 0.15, 0.12 ], [ 0.24, 0.18, 0.14 ] ], vary: 0.2 },
};

/** The white of the lips and the cheeks, from the nose back to `last`: under an edge that is read on photographs, a hair's length up its flow, for what is seen of a hair is its end. */
const whiteOf = ( name: string, last: number ): Volume => ( { kind: 'loft', name, in: 'head', ends: [ 4, 4 ], sections: ( [ [ 80, - 16 ], [ 60, - 19.5 ], [ 50, - 20.5 ], [ 40, - 22.5 ], [ 30, - 26 ], [ 22, - 25 ], [ 13, - 21 ], [ 6, - 18.5 ], [ - 4, - 15.5 ], [ - 12, - 13 ], [ - 21, - 12 ], [ - 30, - 18 ], [ - 40, - 30 ], [ - 50, - 44 ], [ - 60, - 56 ] ] as [ number, number ][] )
	.filter( ( [ z ] ) => z >= last ).map( ( [ z, edge ] ) => ( { at: [ 0, - 70, z ], wide: 70, up: 70 + edge, down: 40, full: 10 } ) ) } );

export const FOX_COAT: CoatNumbers = {
	places, tones,
	marks: [
		// the white of the lips, the cheeks, the throat and the breast, with its edge under the eye
		{ tones: WHITE, soft: 2.4, ragged: 2.2, grain: 7, of: [ 'head', 'jaw' ], on: [ whiteOf( 'cheekWhite', - 60 ) ] },
		{ tones: MILK, soft: 2.4, ragged: 2.2, grain: 7, of: [ 'head', 'jaw' ], on: [ whiteOf( 'lipWhite', 6 ) ] },
		{ tones: WHITE, soft: 11, ragged: 10, grain: 22, of: [ 'neck1', 'neck2', 'chest', 'scapula' ], on: [
			{ kind: 'loft', name: 'bib', sections: [ { at: [ 0, 352, 296 ], wide: 50, up: 26, down: 40 }, { at: [ 0, 327, 260 ], wide: 44, up: 26, down: 40 }, { at: [ 0, 303, 229 ], wide: 36, up: 24, down: 40 }, { at: [ 0, 274, 200 ], wide: 27, up: 22, down: 40 }, { at: [ 0, 240, 174 ], wide: 19, up: 24, down: 30 } ] },
		] },
		// the dark line from the eye's corner to the whiskers
		{ tones: { bay: 0.5, black: 0.5 }, soft: 2.6, ragged: 1.8, grain: 5, share: 0.32, of: [ 'head' ], on: [ { kind: 'cord', name: 'tear', in: 'head', points: [ [ 17, - 2, 12 ], [ 15.6, - 7, 20 ], [ 16.6, - 15, 29 ], [ 18.4, - 25, 36 ], [ 18.4, - 28, 43 ] ], r: [ 1.2, 2, 2.4, 3.2, 2.4 ] } ] },
		{ tones: { tan: 0.6, cream: 0.4 }, soft: 1.8, ragged: 1, grain: 4, share: 0.55, of: [ 'head' ], on: [ { kind: 'ball', name: 'browspot', in: 'head', at: [ 16.4, 11.6, 5 ], r: [ 4, 3.4, 3 ] } ] },
		// black lips, and the dark corner of the eye
		{ tones: BLACK, soft: 1.1, ragged: 0.7, grain: 4, of: [ 'head', 'jaw' ], on: [ { kind: 'cord', name: 'lip', in: 'head', points: MOUTH, r: [ 1.3, 1.3, 1.2, 1.1, 1.2, 1.4, 1.6, 1.9, 2.1, 1.6 ] } ] },
		{ tones: BLACK, soft: 0.5, share: 0.6, of: [ 'head' ], on: WHISKERS.map( ( at, i ): Ball => ( { kind: 'ball', name: `root${ i }`, in: 'head', at, r: [ 0.7, 0.7, 0.7 ] } ) ) },
		{ tones: { bay: 0.3, black: 0.7 }, soft: 1.2, ragged: 0.6, grain: 4, share: 0.85, of: [ 'head' ], on: [ { kind: 'ball', name: 'eyecorner', in: 'head', at: [ 16.4, - 0.4, 10.4 ], r: [ 3, 1.9, 3 ] } ] },
		// black stockings: up the front of the fore leg to the elbow, up the hind leg to the hock
		{ tones: BLACK, soft: 5, ragged: 6, grain: 14, of: [ 'radius', 'hand', 'fingers', 'humerus' ], on: [ { kind: 'cord', name: 'stocking', points: [ [ 33, 0, 128 ], [ 32, 40, 108 ], [ 34, 90, 104 ], [ 37, 140, 106 ], [ 40, 188, 110 ], [ 43, 225, 122 ] ], r: [ 26, 21, 18, 15, 12, 7 ] } ] },
		{ tones: BLACK, soft: 5, ragged: 5, grain: 14, of: [ 'foot', 'toes', 'tibia', 'femur' ], on: [ { kind: 'cord', name: 'hindStocking', points: [ [ 34, 0, - 160 ], [ 34, 40, - 182 ], [ 37, 90, - 186 ], [ 41, 130, - 176 ], [ 45, 180, - 134 ], [ 48, 222, - 100 ] ], r: [ 24, 17, 13, 11, 9, 6 ] } ] },
		// the dark spot on the brush, a hand from its root
		{ tones: { sable: 0.4, black: 0.6 }, soft: 6, ragged: 5, grain: 18, share: 0.7, of: [ 'tail*' ], on: [ { kind: 'ball', name: 'spot', at: [ 0, 296, - 290 ], r: [ 9, 12, 22 ], turn: [ 45, 0, 0 ] } ] },
	],
	bare: [
		{ kind: 'patch', name: 'nose', in: 'head', from: [ 0, - 24, 62 ], line: NOSE },
		{ kind: 'cord', name: 'lipEdge', in: 'head', points: MOUTH, r: [ 0.9, 0.9, 0.8, 0.8, 0.8, 0.9, 1.1, 1.3, 1.4, 1 ] },
		{ kind: 'ball', name: 'palmpad', at: [ 32, 2, 106 ], r: [ 10, 5, 8 ] },
		{ kind: 'ball', name: 'solepad', at: [ 33, 2, - 186 ], r: [ 9, 5, 7.5 ] },
	],
	outer: { width: [ 0.052, 0.0012 ], cover: 6.5 },
	wool: { width: [ 0.06, 0.001 ], cover: 3.5, long: 0.52 },
	stray: [ 0.06, 0.045 ],
	arc: 0.02,
};
