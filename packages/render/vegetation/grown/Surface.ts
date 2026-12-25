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

/** Light of its own, by night: a layer that any surface may have, whatever its shape and its look by day. What shines is the sum of what is named here. */
export interface Glow {
	/** its colour, or one for each of the ages: a bud shines at its young foot and is dark at its tip */
	colour: Rgb | Ages;
	/** 1 shines as a white sheet does in full sun: what one sees by night lies about a hundredth and a thousandth of it */
	strength: number;
	/** how much of that each gives, 0 to 1: the whole surface */
	all?: number;
	/** its veins; below 0 they stand dark before the rest */
	veins?: number;
	/** points scattered over it: how close, a metre, and on what share of the places for one; every other of them of another colour */
	points?: { per: number; share: number; other?: Rgb };
	/** rows of points along a stem: the rows across its surface's tile, the points along it, and the share of a row that has them */
	strings?: { across: number; along: number; share: number };
	/** how far the light lies inside it, 0 to 1: what is seen edge-on is darker by that */
	inside?: number;
	/** it shines here and there: in patches of so many metres, on this share of the ground */
	patches?: { over: number; share: number };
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
	/** wax, hair or a stain that gives the back a colour of its own, and the share of it that is covered */
	back?: { colour: Rgb; cover: number };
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
	/** soft flesh that light goes into and comes out of again beside: how much of it, 0 to 1, how deep, metres, and how deep the red, the green and the blue go against that: what comes through a thick part has this tint (1, 0.5, 0.3) */
	flesh?: { share: number; deep: number; tint?: Rgb };
	/** it is a drop of dew or of clear glue: its refractive index, 1.33 water; its colours are those of the light that has gone through it */
	drop?: number;
	/** as a sheet's */
	film?: readonly [ number, number, number? ];
	glow?: Glow;
}

export type Surface = Sheet | Rind;
