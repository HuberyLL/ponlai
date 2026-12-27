// What glows on the reef by night: the colours, and which of a thing's ages give the light.
//
// Teal is the reef's own; green and cyan and blue lie to either side of it, and each kind keeps to
// one. The table corals wear a rim of moonlight and nothing else. It is always what has just grown
// that is lit, a rim, a ring, a point: a thing that shone all over would look like a lamp. Only old
// bones are the other way round: what feeds on them glows, brightest in their cracks, and lies as a
// faint veil on all the rest.
import type { ReefGlow, ReefSurface, Sparks } from '../../../packages/render/reef.ts';

type Ages = ReefGlow[ 'ages' ];

const COLOURS = {
	green: [ 0.012, 0.8, 0.43 ], teal: [ 0.01, 0.76, 0.74 ], cyan: [ 0.03, 0.62, 1 ], blue: [ 0.02, 0.23, 1 ],
	moon: [ 0.14, 0.62, 1 ], gold: [ 1, 0.34, 0.07 ],
} as const;

/** a point at the very tip */
export const POINT: Ages = [ 1, 0.045, 0.001, 0, 0, 0 ];
/** a hair's breadth of light along what has just grown */
export const RIM: Ages = [ 1, 0.16, 0.015, 0, 0, 0 ];
/** broader: the rings round a coral's cups, the bands of an arm */
export const RING: Ages = [ 1, 0.65, 0.07, 0, 0, 0 ];
/** what is oldest: the cracks and the open sponge of a bone, where what lives on the dead shines, and a veil of it over the rest */
export const CRACKS: Ages = [ 0.035, 0.035, 0.045, 0.14, 0.5, 1 ];
/** a faint light in all the living flesh besides */
export const FLESH: Ages = [ 1, 0.45, 0.12, 0.02, 0, 0 ];

export const glow = ( colour: keyof typeof COLOURS, strength: number, ages: Ages = RIM, more: Partial<ReefGlow> = {} ): ReefGlow => ( { colour: COLOURS[ colour ], strength, ages, ...more } );

/** Sea sparkle: fine blue points in the water that flash where something passes. */
export const sparks: Sparks = { surface: 'spark', per: 60000, clump: 0.3, share: 0.68, size: [ 0.0006, 0.0021 ], wake: 1, widens: 0.1, spent: 3.6, eddies: 1.1, fades: [ 0.5, 2.2 ], answer: 0.85, late: 0.25 };

export const SPARK_SURFACES: Record<string, ReefSurface> = {
	spark: { ages: [ [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ], gloss: 1, shine: 0, glow: { colour: [ 0.03, 0.36, 1 ], strength: 900, ages: [ 1, 1, 1, 1, 1, 1 ] } },
};
