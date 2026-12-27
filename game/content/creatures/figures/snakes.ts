// The snakes, each on the body of its own kin.
import type { EyeLook, Leather, PlateShape, Scales, Triple } from '../../../../packages/render/creatures.ts';
import type { Snake } from '../Figure.ts';

/** Long narrow scales with a ridge down their middle, each over the next: a viper's; and a head's. */
const KEELED: PlateShape = { over: 1.5, across: 1.12, root: 0.5, belly: 0.42, point: 0.8, arch: 0.1, keel: 0.09, thick: 0.03, lift: 5 };
const SMALL: PlateShape = { over: 1.35, across: 1.08, root: 0.66, belly: 0.5, point: 0.4, arch: 0.12, keel: 0.02, thick: 0.04, lift: 1.5 };

/** A snake's scales, so long from row to row; those of its face, up to a place `from` it, are the skin's own. */
const scales = ( long: number, of: Pick<Scales, 'tones' | 'paint'> & Partial<Scales>, shape = KEELED, from = 1.1 ): Scales => ( {
	broad: 0.78, sag: 0, wild: 0.45, rough: 0.4, where: [ { on: [ 'neck', 'trunk', 'tail' ], soft: 0.01, ragged: 0 }, { on: 'head', along: [ from, 2 ], soft: 0.06, ragged: 0.04 } ],
	shapes: [ [ 0.4 * long, SMALL ], [ 0.8 * long, shape ] ],
	long: { nape: 0.62 * long, throat: 0.62 * long, ruff: 0.74 * long, bib: 0.74 * long, ...Object.fromEntries( [ 'back', 'rump', 'flank', 'breast', 'belly', 'tailRoot' ].map( ( p ) => [ p, long ] ) ), crown: 0.42 * long, cheek: 0.46 * long, jowl: 0.5 * long, jaw: 0.44 * long, brow: 0.36 * long, face: 0.36 * long, nose: 0.3 * long, tail: 0.72 * long, tailTip: 0.36 * long },
	...of,
} );

const HIDE = ( skin: Triple, lid: Triple ): Record<string, Leather> => ( { skin: { colour: skin, rough: 0.42, grain: [ 0.3, 0.8 ], wet: 0.08 }, lid: { colour: lid, rough: 0.36 }, mouth: { colour: [ 0.3, 0.1, 0.09 ], rough: 0.4, wet: 0.6 } } );
const SLIT = ( iris: Triple, inner: Triple ): EyeLook => ( { iris, inner, broad: 0.9, pupil: [ 0.12, 0.8 ], white: [ 0.02, 0.016, 0.012 ], threads: 1 } );

export const SNAKES: readonly Snake[] = [
	// The bamboo viper ( Trimeresurus stejnegeri ): leaf green, a white line along its flank, a rusty tail, red eyes.
	{
		name: 'bamboo-viper', thick: 0.034,
		body: { parts: { trunk: 'viper' }, grow: { trunk: 0.86, neck: 0.72, tail: 0.9, head: 1.12 }, long: { trunk: 1.28, neck: 1.39, tail: 1.67, head: 0.89 }, line: 0, lies: true, eyes: { size: 1.1 } },
		scales: scales( 27, {
			tones: {
				leaf: { along: [ [ 0.006, 0.03, 0.006 ], [ 0.016, 0.09, 0.014 ], [ 0.034, 0.17, 0.024 ], [ 0.06, 0.24, 0.036 ], [ 0.11, 0.3, 0.07 ] ], vary: 0.2, lustre: 0.2 },
				lime: { along: [ [ 0.05, 0.09, 0.02 ], [ 0.14, 0.24, 0.05 ], [ 0.28, 0.42, 0.1 ], [ 0.36, 0.5, 0.14 ], [ 0.42, 0.54, 0.2 ] ], vary: 0.14, lustre: 0.2 },
				chalk: { along: [ [ 0.2, 0.2, 0.14 ], [ 0.42, 0.42, 0.32 ], [ 0.62, 0.62, 0.5 ], [ 0.7, 0.7, 0.58 ], [ 0.74, 0.74, 0.64 ] ], vary: 0.1, lustre: 0.2 },
				rust: { along: [ [ 0.04, 0.012, 0.006 ], [ 0.12, 0.03, 0.012 ], [ 0.26, 0.07, 0.024 ], [ 0.34, 0.1, 0.036 ], [ 0.4, 0.15, 0.06 ] ], vary: 0.2, lustre: 0.2 },
			},
			paint: [ { tones: { leaf: 1 } }, { tones: { lime: 1 }, where: { high: [ - 1, - 0.5 ], soft: 0.06, ragged: 0 } }, { tones: { chalk: 1 }, where: { on: [ 'neck', 'trunk' ], high: [ - 0.46, - 0.34 ], soft: 0.02, ragged: 0 } }, { tones: { rust: 1 }, where: { on: 'tail', along: [ 0.1, 1 ], high: [ - 0.4, 1 ], soft: 0.12 } } ],
		} ),
		flesh: { tones: { leaf: [ 0.045, 0.2, 0.03 ], lime: [ 0.3, 0.42, 0.1 ], dark: [ 0.012, 0.05, 0.01 ] }, paint: [ { tones: { leaf: 1 } }, { tones: { lime: 1 }, where: { on: 'head', high: [ - 1, - 0.28 ], soft: 0.08, ragged: 0.02 } }, { tones: { dark: 1 }, where: { on: [ 'neck', 'trunk', 'tail' ] }, share: 0.7 } ] },
		eyes: SLIT( [ 0.34, 0.03, 0.008 ], [ 0.6, 0.14, 0.02 ] ), hide: HIDE( [ 0.045, 0.2, 0.03 ], [ 0.02, 0.05, 0.012 ] ),
	},
];
