// The turtles. A card tells the shell by its plates ( `shell` ); the scales of heads and legs are partly in the form of their skin.
import type { EyeLook, Leather, PlateShape, Scales, Vec } from '../../../render/creatures.ts';
import type { Form, Turtle } from '../Figure.ts';
import { STUFFS } from '../Coats.ts';

const HIDE = ( skin: Vec, wet = 0.1 ): Record<string, Leather> => ( { skin: { colour: skin, rough: 0.46, grain: [ 0.25, 0.7 ], wet }, lid: { colour: skin, rough: 0.4, wet: 0.2 }, mouth: { colour: [ 0.3, 0.12, 0.1 ], rough: 0.4, wet: 0.5 } } );
const EYE = ( iris: Vec, inner: Vec ): EyeLook => ( { iris, inner, broad: 0.8, pupil: [ 0.44, 0.44 ], white: [ 0.03, 0.026, 0.02 ], threads: 0.8 } );

/** Flat scales side by side on legs, neck and tail: big ones on the outside of a leg, where it digs and is bitten at. */
const PAVED: PlateShape = { over: 1.12, across: 1.02, root: 0.9, belly: 0.5, point: 0.12, arch: 0.16, keel: 0, thick: 0.05, lift: 2 }, SHIELD: PlateShape = { over: 1.3, across: 1.1, root: 0.8, belly: 0.45, point: 0.35, arch: 0.22, keel: 0.03, thick: 0.08, lift: 7 };
const scales = ( { long, leg = 2 * long }: { long: number; leg?: number }, of: Pick<Scales, 'tones' | 'paint'> & Partial<Scales> ): Scales => ( {
	broad: 0.95, sag: 0, wild: 0.7, rough: 0.5, rings: 0.3, shapes: [ [ long, PAVED ], [ 1.6 * long, SHIELD ] ],
	where: [ { on: [ 'fore', 'hind' ], along: [ 0.12, 0.94 ], soft: 0.04, ragged: 0.04 }, { on: 'neck', soft: 0.05, ragged: 0.03 }, { on: 'tail', along: [ 0.3, 1 ], soft: 0.05, ragged: 0.03 } ],
	long: { nape: long, ruff: long, bib: long, throat: long, arm: 0.7 * leg, elbow: 0.8 * leg, foreleg: leg, forefoot: 0.7 * leg, thigh: 0.6 * leg, knee: 0.7 * leg, shank: 0.8 * leg, hindfoot: 0.7 * leg, tailRoot: long, tail: long, tailTip: 0.7 * long },
	...of,
} );
/** One colour of horn from a scale's root to its edge. */
const horny = ( [ r, g, b ]: Vec, vary = 0.2 ) => ( { along: [ 0.35, 0.7, 1, 1.12, 1.3 ].map( ( k ): Vec => [ r * k, g * k, b * k ] ), vary, lustre: 0.1 } );

/** The pond turtle's own legs, with their claws; and a tortoise's, made of them: pillars that stand under it. */
const POND: Form['limbs'] = { fore: { of: { turtle: 1 }, claws: { many: 5, spread: 58, long: 20, r: 3.4 } }, hind: { of: { turtle: 1 }, claws: { many: 4, spread: 50, long: 20, r: 3.4 } } };
const PILLARS: Form['limbs'] = {
	fore: { of: { turtle: 1 }, grow: [ 1.3, 1.36, 1.5, 1.62, 1.5 ], move: [ - 12, 0, 0 ], ends: [ - 48, - 74, 18 ], claws: { many: 5, spread: 62, long: 11, r: 5, droop: 1 } },
	hind: { of: { turtle: 1 }, grow: [ 1.5, 1.6, 1.8, 1.6, 1.7 ], move: [ - 12, 0, 0 ], ends: [ - 56, - 74, - 6 ], claws: { many: 4, spread: 56, long: 11, r: 5, droop: 1 } },
};

export const TURTLES: readonly Turtle[] = [
	// Reeves' turtle ( Mauremys reevesii ): a chestnut shell with three keels, pale seams, yellow lines on a slate neck.
	{
		name: 'pond-turtle', thick: 0.075,
		body: { mix: { body: { turtle: 1 } }, stands: true, long: { neck: 0.8 }, shell: { of: { turtle: 1 } }, limbs: POND, eyes: { proud: 0.4 } },
		shell: { middle: [ 0.16, 0.085, 0.036 ], edge: [ 0.075, 0.04, 0.019 ], seam: [ 0.4, 0.29, 0.12 ], under: { middle: [ 0.045, 0.028, 0.016 ], edge: [ 0.34, 0.24, 0.1 ] }, lines: 7, rough: 0.42, cloud: 0.35, broad: 1.3 },
		scales: scales( { long: 5, leg: 10 }, { tones: { slate: horny( [ 0.075, 0.075, 0.062 ] ), straw: horny( [ 0.4, 0.37, 0.15 ] ) }, paint: [ { tones: { slate: 1 } }, { tones: { straw: 1 }, where: { on: 'neck', high: [ - 0.4, - 0.26 ], soft: 0.03, ragged: 0.04 }, share: 0.8 }, { tones: { straw: 1 }, where: { on: 'neck', high: [ 0.04, 0.16 ], soft: 0.03, ragged: 0.04 }, share: 0.7 } ] } ),
		flesh: {
			tones: { slate: [ 0.075, 0.075, 0.062 ], soot: [ 0.022, 0.02, 0.016 ], straw: [ 0.46, 0.42, 0.16 ] },
			paint: [
				{ tones: { slate: 1 } }, { tones: { soot: 1 }, where: { hollow: [ 0.1, 0.9 ] }, share: 0.8 }, { tones: { straw: 1 }, where: { on: [ 'neck', 'head' ], along: [ 0, 1 ], high: [ - 0.36, - 0.26 ], soft: 0.02, ragged: 0.03, grain: 0.02 }, share: 0.7 }, { tones: { straw: 1 }, where: { on: [ 'neck', 'head' ], high: [ 0.06, 0.13 ], soft: 0.02, ragged: 0.04, grain: 0.02 }, share: 0.6 },
			],
		},
		eyes: EYE( [ 0.2, 0.19, 0.08 ], [ 0.44, 0.4, 0.16 ] ), hide: HIDE( [ 0.075, 0.075, 0.062 ] ), horn: STUFFS,
	},
	// The star tortoise ( Geochelone elegans ): a high dome, black, yellow rays from the middle of every plate; it walks on pillars.
	{
		name: 'star-tortoise', thick: 0.13, stride: 90, pace: 0.4,
		body: { mix: { body: { turtle: 1 } }, stands: true, long: { neck: 0.62, tail: 0.4 }, grow: { head: 0.94, neck: 0.94, tail: 0.9 }, shell: { of: { turtle: 1 }, wide: 0.98, high: 1.34, grow: [ 1, 1, 1.04 ] }, limbs: PILLARS, eyes: { proud: 0.35, size: 1.1 } },
		shell: { middle: [ 0.42, 0.29, 0.1 ], edge: [ 0.016, 0.013, 0.01 ], seam: [ 0.01, 0.008, 0.006 ], under: { middle: [ 0.03, 0.022, 0.014 ], edge: [ 0.3, 0.21, 0.09 ] }, lines: 8, deep: 1.3, rays: { many: 9, colour: [ 0.42, 0.29, 0.09 ], share: 0.18 }, rough: 0.4, cloud: 0.2, broad: 1.5 },
		scales: scales( { long: 6, leg: 13 }, { tones: { buff: horny( [ 0.3, 0.22, 0.1 ] ), dark: horny( [ 0.06, 0.045, 0.028 ] ) }, paint: [ { tones: { buff: 1 } }, { tones: { dark: 1 }, where: { on: [ 'fore', 'hind', 'neck', 'tail' ] }, share: 0.35 } ] } ),
		flesh: { tones: { buff: [ 0.27, 0.2, 0.095 ], dark: [ 0.05, 0.04, 0.026 ] }, paint: [ { tones: { buff: 1 } }, { tones: { dark: 1 }, where: { hollow: [ 0.1, 0.9 ] }, share: 0.7 }, { tones: { dark: 1 }, where: { on: 'head', high: [ 0.4, 1 ], soft: 0.2, ragged: 0.5, grain: 0.03 }, share: 0.6 } ] },
		eyes: EYE( [ 0.05, 0.03, 0.016 ], [ 0.1, 0.06, 0.03 ] ), hide: HIDE( [ 0.27, 0.2, 0.095 ], 0.02 ), horn: STUFFS,
	},
	// The snapping turtle ( Chelydra serpentina ): a head too big for its shell, a hooked beak, a crested tail as long as its shell; mud colours.
	{
		name: 'snapping-turtle', thick: 0.26, stride: 100, pace: 0.4,
		body: { mix: { body: { snapper: 1 } }, stands: true, long: { neck: 0.72, tail: 1.1 }, girth: [ { on: 'eye', reach: [ 'snout', 'nape' ], high: 0.8 } ], shell: { of: { snapper: 1 } }, limbs: { fore: { of: { turtle: 1 }, grow: 1.5, claws: { many: 5, spread: 58, long: 26, r: 5 } }, hind: { of: { turtle: 1 }, grow: 1.6, claws: { many: 4, spread: 50, long: 26, r: 5 } } }, eyes: { proud: 0.4 } },
		scales: scales( { long: 4.5, leg: 9 }, { tones: { mud: horny( [ 0.1, 0.083, 0.05 ] ), clay: horny( [ 0.2, 0.165, 0.1 ] ) }, paint: [ { tones: { mud: 1 } }, { tones: { clay: 1 }, share: 0.25 } ], where: [ { on: [ 'fore', 'hind' ], along: [ 0.12, 0.94 ], soft: 0.04, ragged: 0.04 } ] } ),
		shell: { middle: [ 0.075, 0.062, 0.036 ], edge: [ 0.036, 0.03, 0.019 ], seam: [ 0.014, 0.012, 0.008 ], under: { middle: [ 0.3, 0.25, 0.15 ], edge: [ 0.2, 0.16, 0.09 ] }, lines: 9, deep: 1.4, rough: 0.6, cloud: 0.6, broad: 1.2 },
		flesh: { tones: { mud: [ 0.085, 0.07, 0.043 ], soot: [ 0.02, 0.017, 0.012 ], clay: [ 0.24, 0.2, 0.12 ] }, paint: [ { tones: { mud: 1 } }, { tones: { soot: 1 }, where: { hollow: [ 0.1, 0.9 ] }, share: 0.8 }, { tones: { clay: 1 }, where: { hollow: [ - 0.2, - 1 ] }, share: 0.4 }, { tones: { clay: 1 }, where: { on: [ 'head', 'neck' ], high: [ - 1, - 0.4 ], soft: 0.2, ragged: 0.2 }, share: 0.6 }, { tones: { soot: 1 }, where: { on: 'head', high: [ 0.2, 1 ], soft: 0.3, ragged: 0.7, grain: 0.03 }, share: 0.6 } ] },
		eyes: EYE( [ 0.2, 0.14, 0.05 ], [ 0.4, 0.3, 0.12 ] ), hide: HIDE( [ 0.085, 0.07, 0.043 ], 0.15 ), horn: STUFFS,
	},
	// The dark turtle: the snapper's head on a high shell of black jade, its seams dull gold; what the Dark Warrior of the north is to be made of.
	{
		name: 'dark-turtle', thick: 0.7, stride: 90, pace: 0.3,
		body: { mix: { body: { turtle: 1 }, head: { snapper: 1 }, neck: { snapper: 0.7, turtle: 0.3 }, tail: { snapper: 1 } }, stands: true, long: { neck: 0.8, tail: 1.2 }, grow: { head: 0.86, neck: 0.86 }, shell: { of: { turtle: 0.6, snapper: 0.4 }, high: 1.2 }, limbs: PILLARS, eyes: { proud: 0.4, size: 1.2 } },
		scales: scales( { long: 6, leg: 12 }, { tones: { ink: horny( [ 0.03, 0.036, 0.034 ] ), jade: horny( [ 0.06, 0.11, 0.09 ] ) }, paint: [ { tones: { ink: 1 } }, { tones: { jade: 1 }, share: 0.3 } ], rough: 0.36 } ),
		shell: { middle: [ 0.02, 0.045, 0.036 ], edge: [ 0.008, 0.012, 0.011 ], seam: [ 0.3, 0.2, 0.07 ], under: { middle: [ 0.1, 0.09, 0.06 ], edge: [ 0.03, 0.03, 0.024 ] }, lines: 10, deep: 1.2, rough: 0.28, cloud: 0.4, broad: 1 },
		flesh: { tones: { ink: [ 0.032, 0.038, 0.035 ], jade: [ 0.07, 0.12, 0.1 ], soot: [ 0.01, 0.012, 0.011 ] }, paint: [ { tones: { ink: 1 } }, { tones: { soot: 1 }, where: { hollow: [ 0.1, 0.9 ] }, share: 0.8 }, { tones: { jade: 1 }, where: { hollow: [ - 0.2, - 1 ] }, share: 0.5 }, { tones: { jade: 1 }, where: { on: [ 'head', 'neck' ], high: [ - 1, - 0.4 ], soft: 0.2, ragged: 0.2 }, share: 0.5 } ] },
		eyes: EYE( [ 0.3, 0.16, 0.02 ], [ 0.7, 0.45, 0.1 ] ), hide: HIDE( [ 0.032, 0.038, 0.035 ], 0.2 ), horn: STUFFS,
	},
];
