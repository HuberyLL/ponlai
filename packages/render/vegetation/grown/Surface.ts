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
	/** the veins' colour against the sheet's */
	vein: Rgb;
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
}

export type Surface = Sheet | Rind;
