// The snakes.
import type { EyeLook, Leather, PlateShape, Scales, Triple } from '../../../../packages/render/creatures.ts';
import type { Snake } from '../Figure.ts';

/** Long narrow scales with a ridge down their middle, each over the next: a viper's; the same without the ridge, and glossy: a cobra's; and a head's. */
const KEELED: PlateShape = { over: 1.5, across: 1.12, root: 0.5, belly: 0.42, point: 0.8, arch: 0.1, keel: 0.09, thick: 0.03, lift: 5 };
const SMOOTH: PlateShape = { ...KEELED, over: 1.4, point: 0.55, arch: 0.13, keel: 0, lift: 3 };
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

const ROUND = ( iris: Triple, inner: Triple ): EyeLook => ( { iris, inner, broad: 0.94, pupil: [ 0.5, 0.5 ], white: [ 0.02, 0.016, 0.012 ], threads: 0.6 } );

/** A scale's colours from its root to its tip, for one that is `mid` in its middle. */
const horn = ( mid: Triple, vary = 0.14, lustre = 0.2 ) => ( { along: [ 0.3, 0.7, 1, 1.15, 1.3 ].map( ( k ) => mid.map( ( c ) => Math.min( 0.9, c * k ) ) as Triple ) as [ Triple, Triple, Triple, Triple, Triple ], vary, lustre } );
/** Blotches in a row along its back, each with a rim: so far apart, and so far down the flank. */
const saddles = ( tone: string, rim: string, apart: number, low: number ): Scales['paint'] => ( [ [ rim, 1.16 ], [ tone, 0.86 ] ] as const ).map( ( [ t, size ] ) => ( { tones: { [ t ]: 1 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ low - 0.1 * size, 1 ], soft: 0.03, ragged: 0 }, spots: { apart, size: 0.84 * size, uneven: 0.2, soft: 0.05 } } ) );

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
	// A corn snake: orange, with red saddles rimmed in black, its belly chequered.
	{
		name: 'corn-snake', thick: 0.04,
		body: { parts: { trunk: 'viper', head: 'keelback', neck: { viper: 0.5, keelback: 0.5 } }, grow: { trunk: 0.86, neck: 0.87, tail: 0.9, head: 0.86 }, long: { trunk: 1.45, neck: 1.35, tail: 1.78, head: 1.16 }, line: 0, lies: true },
		scales: scales( 26, {
			tones: { orange: horn( [ 0.46, 0.17, 0.045 ] ), red: horn( [ 0.36, 0.035, 0.012 ] ), black: horn( [ 0.03, 0.018, 0.014 ] ), pale: horn( [ 0.62, 0.5, 0.36 ], 0.1 ) },
			paint: [ { tones: { orange: 1 } }, ...saddles( 'red', 'black', 210, 0.35 ), { tones: { pale: 1 }, where: { high: [ - 1, - 0.55 ], soft: 0.05, ragged: 0 } } ],
		}, SMOOTH ),
		flesh: { tones: { orange: [ 0.42, 0.13, 0.035 ], red: [ 0.34, 0.04, 0.015 ], pale: [ 0.6, 0.44, 0.3 ] }, paint: [ { tones: { orange: 1 } }, { tones: { pale: 1 }, where: { on: 'head', high: [ - 1, - 0.3 ], soft: 0.08, ragged: 0.02 } }, { tones: { red: 1 }, where: { on: 'head', line: [ [ - 0.4, 0.1, 0.3 ], [ 2.5, - 0.1, 0.5 ] ], soft: 0.1 } } ] },
		eyes: ROUND( [ 0.42, 0.13, 0.03 ], [ 0.6, 0.26, 0.06 ] ), hide: HIDE( [ 0.42, 0.13, 0.035 ], [ 0.2, 0.05, 0.014 ] ),
	},
	// A cobra ( Naja atra ): dark brown with pale rings, its neck spread into a hood with a mark on its back, a third of it raised.
	{
		name: 'cobra', thick: 0.046, rears: [ 34, 74, 88, 90, 86, 52 ],
		body: { parts: { trunk: 'viper', head: 'keelback', neck: { viper: 0.5, keelback: 0.5 } }, grow: { trunk: 0.86, neck: 0.94, tail: 0.9, head: 0.92 }, long: { trunk: 1.28, neck: 1.25, tail: 1.67, head: 1.09 }, line: 0, lies: true, girth: [ { on: [ 'nape', 0.42 ], reach: [ 'nape', [ 'nape', 0.95 ] ], wide: 2.7, high: 0.66 } ] },
		scales: scales( 24, {
			tones: { brown: horn( [ 0.07, 0.042, 0.026 ] ), pale: horn( [ 0.42, 0.33, 0.2 ], 0.1 ), cream: horn( [ 0.6, 0.5, 0.34 ], 0.08 ), dark: horn( [ 0.022, 0.016, 0.013 ] ) },
			paint: [
				{ tones: { brown: 1 } }, { tones: { pale: 1 }, where: { on: [ 'trunk', 'tail' ] }, stripes: { apart: 330, wide: 0.1, swerve: [ 6, 300 ], uneven: 0.2, soft: 0.02 } }, { tones: { cream: 1 }, where: [ { on: 'neck', high: [ - 1, - 0.15 ], soft: 0.05, ragged: 0 }, { on: [ 'trunk', 'tail' ], high: [ - 1, - 0.55 ], soft: 0.05, ragged: 0 } ] }, { tones: { dark: 1 }, where: { on: 'neck', along: [ 0.62, 0.8 ], high: [ - 1, - 0.15 ], soft: 0.03, ragged: 0 } },
				{ tones: { cream: 1 }, where: { on: 'neck', along: [ 0.32, 0.5 ], high: [ 0.72, 1 ], soft: 0.04, ragged: 0 } }, { tones: { dark: 1 }, where: { on: 'neck', along: [ 0.36, 0.46 ], high: [ 0.86, 1 ], soft: 0.03, ragged: 0 } },
			],
		}, SMOOTH ),
		flesh: { tones: { brown: [ 0.08, 0.05, 0.032 ], pale: [ 0.45, 0.36, 0.24 ] }, paint: [ { tones: { brown: 1 } }, { tones: { pale: 1 }, where: { on: 'head', high: [ - 1, - 0.18 ], soft: 0.1, ragged: 0.03 } } ] },
		eyes: ROUND( [ 0.06, 0.03, 0.014 ], [ 0.14, 0.07, 0.03 ] ), hide: HIDE( [ 0.08, 0.05, 0.032 ], [ 0.03, 0.02, 0.014 ] ),
	},
	// A python ( Python bivittatus ): thick, straw-coloured, with great brown blotches rimmed in black that nearly touch.
	{
		name: 'python', thick: 0.15, rears: [ 14, 34, 40, 30, 14, 4 ],
		body: { parts: { trunk: 'viper', head: { keelback: 0.6, viper: 0.4 } }, grow: { neck: 0.7, tail: 0.9, head: 0.92 }, long: { trunk: 1.05, neck: 1.43, head: 1.51 }, line: 0, lies: true },
		scales: scales( 15, {
			tones: { straw: horn( [ 0.4, 0.28, 0.12 ] ), brown: horn( [ 0.13, 0.062, 0.024 ] ), black: horn( [ 0.024, 0.017, 0.013 ] ), cream: horn( [ 0.6, 0.52, 0.38 ], 0.08 ) },
			paint: [ { tones: { straw: 1 } }, ...saddles( 'brown', 'black', 190, 0.1 ), { tones: { brown: 1 }, where: { on: 'trunk', high: [ - 0.5, 0 ], soft: 0.04 }, spots: { apart: 120, size: 0.7, soft: 0.06 } }, { tones: { cream: 1 }, where: { high: [ - 1, - 0.6 ], soft: 0.05, ragged: 0 } } ],
		}, SMOOTH ),
		flesh: { tones: { straw: [ 0.36, 0.25, 0.12 ], brown: [ 0.11, 0.055, 0.024 ], cream: [ 0.55, 0.46, 0.34 ] }, paint: [ { tones: { straw: 1 } }, { tones: { brown: 1 }, where: [ { on: 'head', high: [ 0.55, 1 ], soft: 0.08 }, { on: 'head', line: [ [ - 0.4, 0.1, 0.3 ], [ 2.5, - 0.2, 0.7 ] ], soft: 0.1 } ] }, { tones: { cream: 1 }, where: { on: 'head', high: [ - 1, - 0.35 ], soft: 0.08, ragged: 0.02 } } ] },
		eyes: SLIT( [ 0.24, 0.14, 0.05 ], [ 0.4, 0.26, 0.1 ] ), hide: HIDE( [ 0.36, 0.25, 0.12 ], [ 0.08, 0.05, 0.03 ] ),
	},
	// The white snake: as large as a python, white as jade, a breath of rose under its scales, its eyes ruby.
	{
		name: 'white-snake', thick: 0.12, rears: [ 26, 58, 76, 70, 46, 18 ],
		body: { parts: { trunk: 'viper', head: { keelback: 0.75, viper: 0.25 } }, grow: { trunk: 0.9, neck: 0.72, tail: 0.9, head: 1.21 }, long: { trunk: 1.33, neck: 1.39, tail: 1.56, head: 1.25 }, line: 0, lies: true, eyes: { size: 1.1 } },
		scales: scales( 21, {
			tones: { white: { ...horn( [ 0.72, 0.69, 0.64 ], 0.05, 0.6 ) }, rose: { ...horn( [ 0.66, 0.5, 0.45 ], 0.06, 0.6 ) } }, sheen: [ 0.7, 0.85, 1 ], film: [ 420, 500 ], rough: 0.32,
			paint: [ { tones: { white: 1 } }, { tones: { rose: 1 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ - 0.75, - 0.3 ], soft: 0.2, ragged: 0 }, share: 0.5 } ],
		}, SMOOTH ),
		flesh: { tones: { white: [ 0.68, 0.63, 0.58 ], rose: [ 0.6, 0.36, 0.31 ] }, paint: [ { tones: { white: 1 } }, { tones: { rose: 1 }, where: { on: 'head', line: [ [ - 0.6, 0, 0.4 ], [ 0.6, 0, 0.4 ] ], soft: 0.3 }, share: 0.6 } ] },
		eyes: SLIT( [ 0.42, 0.02, 0.02 ], [ 0.7, 0.1, 0.06 ] ), hide: HIDE( [ 0.66, 0.6, 0.55 ], [ 0.45, 0.24, 0.2 ] ),
	},
];
