// What a grown plant's surfaces are made of, as numbers: Blender and three both build their
// materials from these.
//
// A blade's colour is a ramp over its age (GrownMesh.ts `tone`), so one set of colours gives the
// young leaf, the grown one, the yellowing one and the dead one, and a leaf whose tip is older than
// its foot dries from the tip. Colours are linear reflectances of the whole sheet from its face; the
// light it lets through is its own colour.
import type { BladePaint, RindPaint } from './Paint.ts';

export type Rgb = readonly [ number, number, number ];

/** The colours at the ages 0, 0.25, 0.5, 0.75, 0.88 and 1. */
export type Ages = readonly [ Rgb, Rgb, Rgb, Rgb, Rgb, Rgb ];
export const AGE_STOPS = [ 0, 0.25, 0.5, 0.75, 0.88, 1 ] as const;

/** Light of its own, by night: of what colour and how strong, and where it comes from, each 0 to 1 — the whole surface, its veins, points scattered over it (so many a metre). */
export interface Glow {
	colour: Rgb;
	strength: number;
	all?: number;
	veins?: number;
	points?: { per: number; share: number };
}

export interface Sheet {
	kind: 'sheet';
	ages: Ages;
	/** the colour of the light through it, against its reflectance, and its share of a green leaf's light */
	through: Rgb;
	share: number;
	/** the face's roughness (its wax), and the back's */
	gloss: number;
	matt: number;
	/** how strongly the face mirrors: 0.5 a common leaf */
	shine?: number;
	/** how much paler the back is */
	pale: number;
	paint: BladePaint;
	/** how high the paint's relief is, metres */
	relief: number;
	/** how far the paint's spots push the age up or down */
	mottle: number;
	/** the veins' colour against the sheet's, and how much light they let through against it: half as much by itself, over 1 the pale veins of a great leaf */
	vein: Rgb;
	clear?: number;
	/** a clear film as thin as a wave of light is long, over what mirrors: it is what makes some leaves shimmer from blue to copper. How thick it is, from place to place, nanometres, and its refractive index, 2.1 by itself: the lower, the fainter it shimmers */
	film?: readonly [ number, number, number? ];
	glow?: Glow;
}

export interface Rind {
	kind: 'rind';
	ages: Ages;
	gloss: number;
	/** how strongly it mirrors: 0.5 a smooth green stem, 0.1 dry bark */
	shine?: number;
	paint: RindPaint;
	/** how high the paint's relief is, metres */
	relief: number;
	/** how far the paint's darker places push the age up or down */
	mottle: number;
	/** what wet years leave on old wood and stone, each from 0 none to 1 all over: dark damp, green algae in the hollows and on
	 * what faces up, pale rounds of lichen */
	weather?: { damp: number; algae: number; lichen: number };
	/** soft flesh that light goes into and comes out of again beside: how much of it, 0 to 1, and how deep, metres */
	flesh?: { share: number; deep: number };
	/** as a sheet's */
	film?: readonly [ number, number, number? ];
	glow?: Glow;
}

export type Surface = Sheet | Rind;
