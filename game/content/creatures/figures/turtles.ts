// The turtles. A card tells the shell by its plates ( `shell` ); the scales of heads and legs are partly in the form of their skin.
import type { EyeLook, Leather, PlateShape, Scales, Triple } from '../../../../packages/render/creatures.ts';
import type { Form, Turtle } from '../Figure.ts';
import { STUFFS } from '../Coats.ts';

const HIDE = ( skin: Triple, wet = 0.1 ): Record<string, Leather> => ( { skin: { colour: skin, rough: 0.46, grain: [ 0.25, 0.7 ], wet }, lid: { colour: skin, rough: 0.4, wet: 0.2 }, mouth: { colour: [ 0.34, 0.19, 0.16 ], rough: 0.4, wet: 0.5 } } );
const EYE = ( iris: Triple, inner: Triple ): EyeLook => ( { iris, inner, broad: 0.8, pupil: [ 0.44, 0.44 ], white: [ 0.03, 0.026, 0.02 ], threads: 0.8 } );

/** Flat scales side by side on legs, neck and tail: big ones on the outside of a leg, where it digs and is bitten at. */
const PAVED: PlateShape = { over: 1.12, across: 1.02, root: 0.9, belly: 0.5, point: 0.12, arch: 0.16, keel: 0, thick: 0.05, lift: 2 }, SHIELD: PlateShape = { over: 1.3, across: 1.1, root: 0.8, belly: 0.45, point: 0.35, arch: 0.22, keel: 0.03, thick: 0.08, lift: 7 };
const scales = ( { long, leg = 2 * long }: { long: number; leg?: number }, of: Pick<Scales, 'tones' | 'paint'> & Partial<Scales> ): Scales => ( {
	broad: 0.95, sag: 0, wild: 0.7, rough: 0.5, rings: 0.3, shapes: [ [ long, PAVED ], [ 1.6 * long, SHIELD ] ],
	where: [ { on: [ 'fore', 'hind' ], along: [ 0.12, 0.94 ], soft: 0.04, ragged: 0.04 }, { on: 'neck', soft: 0.05, ragged: 0.03 }, { on: 'tail', along: [ 0.3, 1 ], soft: 0.05, ragged: 0.03 } ],
	long: { nape: long, ruff: long, bib: long, throat: long, arm: 0.7 * leg, elbow: 0.8 * leg, foreleg: leg, forefoot: 0.7 * leg, thigh: 0.6 * leg, knee: 0.7 * leg, shank: 0.8 * leg, hindfoot: 0.7 * leg, tailRoot: long, tail: long, tailTip: 0.7 * long },
	...of,
} );
/** One colour of horn from a scale's root to its edge. */
const horny = ( [ r, g, b ]: Triple, vary = 0.2 ) => ( { along: [ 0.35, 0.7, 1, 1.12, 1.3 ].map( ( k ): Triple => [ r * k, g * k, b * k ] ), vary, lustre: 0.1 } );

/** Legs of the pond turtle and its claws. */
const LEGS = { fore: 'turtle', hind: 'turtle' } as const, CLAWS = ( long: number, r: number ): Form['claws'] => ( { fore: { many: 5, spread: 58, long, r }, hind: { many: 4, spread: 50, long, r } } );

export const TURTLES: readonly Turtle[] = [
	// Reeves' turtle ( Mauremys reevesii ): a chestnut shell with three keels, pale seams, yellow lines on a slate neck.
	{
		name: 'pond-turtle', thick: 0.075,
		body: { parts: { trunk: 'turtle', shell: 'turtle', ...LEGS }, long: { neck: 0.8 }, claws: CLAWS( 20, 3.4 ), eyes: { proud: 0.55 } },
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
];
