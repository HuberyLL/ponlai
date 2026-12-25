// What glows on the reef by night: the colours, and which of a thing's ages give the light.
//
// Teal is the reef's own; green and cyan and blue lie to either side of it, and each kind keeps to
// one. The table corals wear a rim of moonlight and nothing else. It is always what has just grown
// that is lit, a rim, a ring, a point: a thing that shone all over would look like a lamp.
import type { ReefGlow, ReefSurface, Sparks } from '../../render/reef.ts';

type Ages = ReefGlow[ 'ages' ];

const COLOURS = {
	green: [ 0.03, 0.85, 0.26 ], teal: [ 0.012, 0.82, 0.6 ], cyan: [ 0.035, 0.74, 0.95 ], blue: [ 0.02, 0.26, 1 ],
	moon: [ 0.5, 0.78, 1 ],
} as const;

/** a hair's breadth of light along what has just grown */
export const RIM: Ages = [ 1, 0.16, 0.015, 0, 0, 0 ];
/** broader: the rings round a coral's cups, the bands of an arm */
export const RING: Ages = [ 1, 0.65, 0.07, 0, 0, 0 ];
/** a faint light in all the living flesh besides */
export const FLESH: Ages = [ 1, 0.45, 0.12, 0.02, 0, 0 ];

export const glow = ( colour: keyof typeof COLOURS, strength: number, ages: Ages = RIM, more: Partial<ReefGlow> = {} ): ReefGlow => ( { colour: COLOURS[ colour ], strength, ages, ...more } );

/** Sea sparkle: fine blue points in the water that flash where something passes. */
export const sparks: Sparks = { surface: 'spark', per: 9000, clump: 0.5, share: 0.7, size: [ 0.0009, 0.0026 ], wake: 1.5, widens: 0.35, fades: [ 0.35, 1.6 ], answer: 0.8, late: 0.5 };

export const SPARK_SURFACES: Record<string, ReefSurface> = {
	spark: { ages: [ [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ], gloss: 1, shine: 0, glow: { colour: [ 0.03, 0.36, 1 ], strength: 900, ages: [ 1, 1, 1, 1, 1, 1 ] } },
};
