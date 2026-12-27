// The fishes.
import type { EyeLook, Leather, PlateShape, Scales, Triple, Where } from '../../../../packages/render/creatures.ts';
import type { Fish, Form } from '../Figure.ts';

/** A carp's scales: broad and round, each over half the next. */
const ROUND: PlateShape = { over: 1.8, across: 1.24, root: 0.55, belly: 0.5, point: 0.12, arch: 0.05, keel: 0, thick: 0.025, lift: 3.2 };

/** The scales begin behind the gill's cover, whose edge is round. */
const BEHIND_GILLS: Where[] = [ { on: [ 'trunk', 'tail' ], soft: 0.01 }, { on: 'neck', along: [ 0.5, 2 ], soft: 0.01 }, { on: 'neck', high: [ [ [ 0, 0.98 ], [ 0.26, 0.62 ], [ 0.5, - 0.05 ] ], 1 ], soft: 0.01 }, { on: 'neck', high: [ - 1, [ [ 0, - 0.98 ], [ 0.26, - 0.66 ], [ 0.5, - 0.05 ] ] ], soft: 0.01 } ];

const scales = ( long: number, of: Pick<Scales, 'tones' | 'paint'> & Partial<Scales> ): Scales => ( {
	broad: 1.08, sag: 0, wild: 0.3, blend: 0.86, rough: 0.3, rings: 0.5, where: BEHIND_GILLS, shapes: [ [ 0.3 * long, ROUND ], [ long, ROUND ] ],
	long: { ...Object.fromEntries( [ 'nape', 'ruff', 'back', 'rump', 'flank' ].map( ( p ) => [ p, long ] ) ), bib: 0.8 * long, throat: 0.7 * long, breast: 0.75 * long, belly: 0.75 * long, tailRoot: 0.9 * long, tail: 0.75 * long, tailTip: 0.55 * long },
	...of,
} );

/** The fins of a carp, their lengths against its own. */
const carps = ( { all = 1, tail = 1, back = 1, pairs = 1 } = {} ): Form['fins'] => ( {
	dorsal: { on: [ [ 'breast', 0.45 ], [ 'vent', 0.66 ] ], at: 0, many: 20, thick: 2.6, cut: 0.05, spine: 1.6, curl: 8, rays: ( [ [ 0, 84, 40 ], [ 0.07, 112, 37 ], [ 0.2, 92, 40 ], [ 0.5, 58, 46 ], [ 1, 46, 58 ] ] as [ number, number, number ][] ).map( ( [ t, l, a ] ) => [ t, l * all * back, a ] ) },
	tail: { many: 20, thick: 3, cut: 0.05, sunk: 0.5, spine: 0.8, rays: ( [ [ 0, 214, 36 ], [ 0.12, 206, 30 ], [ 0.3, 158, 17 ], [ 0.5, 112, 0 ], [ 0.7, 158, - 17 ], [ 0.88, 206, - 30 ], [ 1, 214, - 36 ] ] as [ number, number, number ][] ).map( ( [ t, l, a ] ) => [ t, l * all * tail, a ] ) },
	anal: { on: [ [ 'vent', 0.02 ], [ 'vent', 0.32 ] ], at: 180, many: 8, thick: 2.6, cut: 0.08, spine: 1.2, rays: ( [ [ 0, 92, 44 ], [ 0.2, 100, 40 ], [ 1, 58, 48 ] ] as [ number, number, number ][] ).map( ( [ t, l, a ] ) => [ t, l * all, a ] ) },
	pelvic: { on: [ [ 'breast', 0.62 ], [ 'breast', 0.86 ] ], at: [ 152, 160 ], many: 9, thick: 2.4, sunk: 0.28, cut: 0.06, cup: 0.06, rays: ( [ [ 0, 108, 48 ], [ 0.3, 112, 42 ], [ 1, 62, 34 ] ] as [ number, number, number ][] ).map( ( [ t, l, a ] ) => [ t, l * all * pairs, a ] ) },
	pectoral: { on: [ [ 'nape', 0.06 ], [ 'nape', 0.4 ] ], at: [ 122, 134 ], many: 14, thick: 2.4, sunk: 0.28, cut: 0.05, cup: 0.1, ripple: 0.02, rays: ( [ [ 0, 118, 52 ], [ 0.25, 132, 44 ], [ 0.7, 112, 26 ], [ 1, 70, 10 ] ] as [ number, number, number ][] ).map( ( [ t, l, a ] ) => [ t, l * all * pairs, a ] ) },
} );

type Rays = [ number, number, number ][];
const longer = ( rays: Rays, by: number ): Rays => rays.map( ( [ t, l, a ] ) => [ t, l * by, a ] );

/** The fins of a perch, as most fishes of the sea have them: the first rays of the back's are spines, and those at the breast stand high on the flank. */
const perches = ( { all = 1, tail = 1, back = 1, pairs = 1 } = {} ): Form['fins'] => ( {
	dorsal: { on: [ [ 'nape', 0.25 ], [ 'vent', 0.76 ] ], at: 0, many: 24, thick: 2.4, cut: 0.16, spine: 1.5, curl: 6, rays: longer( [ [ 0, 52, 52 ], [ 0.08, 112, 40 ], [ 0.2, 106, 40 ], [ 0.5, 72, 46 ], [ 0.8, 62, 50 ], [ 1, 34, 62 ] ], all * back ) },
	tail: { many: 20, thick: 2.6, cut: 0.05, sunk: 0.5, spine: 1, rays: longer( [ [ 0, 236, 33 ], [ 0.1, 230, 29 ], [ 0.3, 150, 17 ], [ 0.5, 94, 0 ], [ 0.7, 150, - 17 ], [ 0.9, 230, - 29 ], [ 1, 236, - 33 ] ], all * tail ) },
	anal: { on: [ [ 'waist', 0.62 ], [ 'vent', 0.72 ] ], at: 180, many: 11, thick: 2.4, cut: 0.14, spine: 1.5, rays: longer( [ [ 0, 48, 50 ], [ 0.12, 72, 44 ], [ 0.5, 62, 48 ], [ 1, 36, 60 ] ], all ) },
	pelvic: { on: [ [ 'nape', 0.42 ], [ 'breast', 0.02 ] ], at: [ 160, 166 ], many: 6, thick: 2.4, sunk: 0.28, cut: 0.08, cup: 0.06, spine: 1.4, rays: longer( [ [ 0, 116, 56 ], [ 0.3, 122, 50 ], [ 1, 54, 40 ] ], all * pairs ) },
	pectoral: { on: [ [ 'nape', 0.2 ], [ 'nape', 0.4 ] ], at: [ 104, 128 ], many: 14, thick: 1.8, sunk: 0.24, cut: 0.05, cup: 0.08, rays: longer( [ [ 0, 205, 62 ], [ 0.2, 190, 54 ], [ 0.6, 116, 38 ], [ 1, 62, 18 ] ], all * pairs ) },
} );
/** The fins of a salmon: soft, small, with a fleshy one behind the back's. */
const salmons = ( { all = 1, tail = 1 } = {} ): Form['fins'] => ( {
	dorsal: { on: [ [ 'breast', 0.55 ], [ 'waist', 0.48 ] ], at: 0, many: 14, thick: 2.2, cut: 0.05, rays: longer( [ [ 0, 60, 36 ], [ 0.12, 138, 36 ], [ 0.5, 104, 40 ], [ 1, 58, 52 ] ], all ) },
	fat: { on: [ [ 'vent', 0.26 ], [ 'vent', 0.4 ] ], at: 0, many: 6, thick: 5, cut: 0, rays: longer( [ [ 0, 30, 66 ], [ 0.5, 40, 62 ], [ 1, 22, 74 ] ], all ) },
	tail: { many: 20, thick: 2.6, cut: 0.04, sunk: 0.5, rays: longer( [ [ 0, 190, 31 ], [ 0.12, 184, 27 ], [ 0.5, 134, 0 ], [ 0.88, 184, - 27 ], [ 1, 190, - 31 ] ], all * tail ) },
	anal: { on: [ [ 'vent', 0.0 ], [ 'vent', 0.32 ] ], at: 180, many: 12, thick: 2.2, cut: 0.05, rays: longer( [ [ 0, 62, 40 ], [ 0.15, 104, 38 ], [ 0.6, 76, 42 ], [ 1, 44, 54 ] ], all ) },
	pelvic: { on: [ [ 'waist', 0.02 ], [ 'waist', 0.2 ] ], at: [ 156, 162 ], many: 9, thick: 2.2, sunk: 0.28, cut: 0.05, cup: 0.05, rays: longer( [ [ 0, 96, 54 ], [ 0.3, 100, 48 ], [ 1, 46, 40 ] ], all ) },
	pectoral: { on: [ [ 'nape', 0.16 ], [ 'nape', 0.4 ] ], at: [ 128, 138 ], many: 13, thick: 2.2, sunk: 0.26, cut: 0.05, cup: 0.08, rays: longer( [ [ 0, 150, 58 ], [ 0.25, 154, 50 ], [ 0.7, 104, 34 ], [ 1, 60, 16 ] ], all ) },
} );
/** The fins of a shark: thick blades of skin without rays to be seen, the lower half of the tail one of them. */
const sharks = ( { all = 1, back = 1, pairs = 1, tail = 1 } = {} ): Form['fins'] => ( {
	dorsal: { on: [ [ 'breast', 0.02 ], [ 'breast', 0.52 ] ], at: 0, many: 9, blade: [ 13, 1.6 ], sunk: 0.2, rays: longer( [ [ 0, 244, 46 ], [ 0.3, 206, 42 ], [ 0.7, 108, 46 ], [ 1, 58, 84 ] ], all * back ) },
	second: { on: [ [ 'vent', 0.16 ], [ 'vent', 0.31 ] ], at: 0, many: 7, blade: [ 10, 1.6 ], sunk: 0.2, rays: longer( [ [ 0, 176, 48 ], [ 0.3, 146, 46 ], [ 0.7, 76, 52 ], [ 1, 52, 84 ] ], all * back ) },
	anal: { on: [ [ 'vent', 0.24 ], [ 'vent', 0.32 ] ], at: 180, many: 5, blade: [ 8, 1.6 ], sunk: 0.2, rays: longer( [ [ 0, 92, 52 ], [ 0.5, 62, 56 ], [ 1, 38, 82 ] ], all ) },
	lower: { on: [ [ 'vent', 0.54 ], [ 'vent', 0.98 ] ], at: 180, many: 14, blade: [ 8, 1.6 ], sunk: 0.3, rays: longer( [ [ 0, 70, 52 ], [ 0.08, 112, 50 ], [ 0.3, 74, 52 ], [ 0.66, 48, 56 ], [ 0.72, 40, 60 ], [ 0.84, 84, 50 ], [ 1, 58, 72 ] ], all * tail ) },
	upper: { on: [ [ 'vent', 0.5 ], [ 'vent', 0.99 ] ], at: 0, many: 12, blade: [ 8, 1.6 ], sunk: 0.3, rays: longer( [ [ 0, 10, 64 ], [ 0.3, 38, 62 ], [ 0.8, 34, 64 ], [ 1, 30, 76 ] ], all * tail ) },
	pelvic: { on: [ [ 'waist', 0.3 ], [ 'waist', 0.56 ] ], at: [ 146, 150 ], many: 7, blade: [ 8, 1.6 ], sunk: 0.24, rays: longer( [ [ 0, 104, 50 ], [ 0.5, 80, 50 ], [ 1, 52, 66 ] ], all * pairs ) },
	pectoral: { on: [ [ 'nape', 0.14 ], [ 'nape', 0.7 ] ], at: [ 118, 126 ], many: 10, blade: [ 13, 1.6 ], sunk: 0.22, cup: 0.04, rays: longer( [ [ 0, 262, 46 ], [ 0.3, 236, 41 ], [ 0.7, 142, 40 ], [ 1, 74, 58 ] ], all * pairs ) },
} );

/** The end of the tail runs out flat into its fin. */
const FLAT: Form['girth'] = [ { on: 'tip', reach: [ [ 'vent', 0.45 ], 'tip' ], wide: 0.3 } ];

const ROUND_EYE = ( iris: Triple, inner: Triple ): EyeLook => ( { iris, inner, broad: 0.86, pupil: [ 0.62, 0.62 ], white: [ 0.05, 0.045, 0.04 ], threads: 0.5 } );
const HIDE = ( skin: Triple, fin: Leather ): Record<string, Leather> => ( { skin: { colour: skin, rough: 0.26, grain: [ 0.12, 0.9 ], wet: 0.5 }, lid: { colour: skin, rough: 0.3, wet: 0.5 }, mouth: { colour: [ 0.34, 0.16, 0.13 ], rough: 0.36, wet: 0.6 }, fin } );

export const FISHES: readonly Fish[] = [
	// A koi in white with red clouds ( kohaku ).
	{
		name: 'koi', thick: 0.11,
		body: { parts: { trunk: 'carp', head: 'goldfish', neck: { goldfish: 0.5, carp: 0.5 } }, line: 0, girth: FLAT, fins: carps(), eyes: { proud: 0.36, size: 0.86 } },
		scales: scales( 22, {
			tones: {
				milk: { along: [ [ 0.3, 0.27, 0.24 ], [ 0.56, 0.53, 0.49 ], [ 0.74, 0.72, 0.68 ], [ 0.82, 0.8, 0.76 ], [ 0.7, 0.67, 0.63 ] ], vary: 0.06, lustre: 0.8 },
				scarlet: { along: [ [ 0.2, 0.02, 0.006 ], [ 0.42, 0.05, 0.01 ], [ 0.62, 0.09, 0.014 ], [ 0.7, 0.12, 0.02 ], [ 0.6, 0.1, 0.02 ] ], vary: 0.12, lustre: 0.5 },
			},
			paint: [ { tones: { milk: 1 } }, { tones: { scarlet: 1 }, where: { high: [ - 0.1, 1 ], soft: 0.08, ragged: 0.14, grain: 0.05 }, spots: { apart: 230, size: 0.86, uneven: 0.5, soft: 0.02 } } ],
		} ),
		flesh: { tones: { milk: [ 0.78, 0.72, 0.66 ], scarlet: [ 0.62, 0.085, 0.014 ], rose: [ 0.7, 0.42, 0.34 ] }, paint: [ { tones: { milk: 1 } }, { tones: { scarlet: 1 }, where: { on: 'head', along: [ 0.7, 2 ], high: [ 0.3, 1 ], soft: 0.06, ragged: 0.06, grain: 0.02 } }, { tones: { rose: 1 }, where: { on: 'head', along: [ 0, 0.3 ], soft: 0.14 }, share: 0.5 } ] },
		eyes: ROUND_EYE( [ 0.2, 0.15, 0.09 ], [ 0.42, 0.34, 0.2 ] ), hide: HIDE( [ 0.78, 0.72, 0.66 ], { colour: [ 0.74, 0.66, 0.58 ], edge: [ 0.7, 0.66, 0.6 ], ray: 1.1, thin: 0.86, rough: 0.3, wet: 0.4 } ),
	},
	// A goldfish with long fins, red gold all over.
	{
		name: 'goldfish', thick: 0.05, speed: 90, beats: 1.1,
		body: { parts: { trunk: 'goldfish' }, long: { trunk: 0.76, tail: 0.76 }, line: 0, girth: FLAT, fins: carps( { all: 1.12, tail: 1.5, pairs: 1.1 } ), eyes: { proud: 0.4 } },
		scales: scales( 25, {
			tones: {
				gold: { along: [ [ 0.3, 0.05, 0.006 ], [ 0.56, 0.12, 0.012 ], [ 0.78, 0.22, 0.024 ], [ 0.84, 0.3, 0.05 ], [ 0.74, 0.24, 0.04 ] ], vary: 0.1, lustre: 0.9 },
				pale: { along: [ [ 0.4, 0.2, 0.06 ], [ 0.66, 0.4, 0.14 ], [ 0.82, 0.58, 0.26 ], [ 0.88, 0.68, 0.36 ], [ 0.8, 0.6, 0.3 ] ], vary: 0.08, lustre: 1 },
			},
			paint: [ { tones: { gold: 1 } }, { tones: { pale: 1 }, where: { high: [ - 1, - 0.35 ], soft: 0.3, ragged: 0.1 } } ], metal: 0.35,
		} ),
		flesh: { tones: { gold: [ 0.76, 0.2, 0.022 ], pale: [ 0.8, 0.5, 0.2 ] }, paint: [ { tones: { gold: 1 } }, { tones: { pale: 1 }, where: { high: [ - 1, - 0.3 ], soft: 0.3 } } ] },
		eyes: ROUND_EYE( [ 0.5, 0.3, 0.08 ], [ 0.7, 0.5, 0.2 ] ), hide: HIDE( [ 0.76, 0.2, 0.022 ], { colour: [ 0.78, 0.2, 0.024 ], edge: [ 0.84, 0.5, 0.26 ], ray: 1.15, thin: 0.9, rough: 0.3, wet: 0.4 } ),
	},
	// A sea bream ( Evynnis tumifrons ): high and narrow, red on the back, rosy silver below, blue sparks on its flank.
	{
		name: 'sea-bream', thick: 0.12, speed: 130, beats: 1,
		body: { parts: { trunk: 'bream' }, line: 0, girth: FLAT, fins: perches(), eyes: { proud: 0.34 } },
		scales: scales( 13, {
			where: [ { on: [ 'neck', 'trunk', 'tail' ], soft: 0.01 }, { on: 'head', along: [ 1.16, 2.2 ], soft: 0.01 } ],
			tones: {
				red: { along: [ [ 0.24, 0.05, 0.04 ], [ 0.42, 0.1, 0.08 ], [ 0.56, 0.17, 0.13 ], [ 0.6, 0.24, 0.19 ], [ 0.5, 0.18, 0.15 ] ], vary: 0.08, lustre: 0.8 },
				rose: { along: [ [ 0.4, 0.24, 0.22 ], [ 0.58, 0.4, 0.37 ], [ 0.72, 0.56, 0.53 ], [ 0.78, 0.66, 0.63 ], [ 0.7, 0.55, 0.52 ] ], vary: 0.06, lustre: 1 },
				blue: { along: [ [ 0.06, 0.2, 0.5 ], [ 0.1, 0.34, 0.74 ], [ 0.2, 0.5, 0.86 ], [ 0.3, 0.6, 0.9 ], [ 0.2, 0.5, 0.8 ] ], vary: 0.1, lustre: 1 },
			},
			paint: [ { tones: { rose: 1 } }, { tones: { red: 1 }, where: { high: [ - 0.05, 1 ], soft: 0.45, ragged: 0.06 } }, { tones: { blue: 1 }, where: { on: [ 'neck', 'trunk' ], high: [ 0.1, 0.85 ], soft: 0.1 }, spots: { apart: 34, size: 0.2, uneven: 0.4, soft: 0.05 } } ], metal: 0.45,
		} ),
		flesh: { tones: { red: [ 0.54, 0.15, 0.11 ], rose: [ 0.7, 0.52, 0.48 ] }, paint: [ { tones: { rose: 1 } }, { tones: { red: 1 }, where: { high: [ - 0.1, 1 ], soft: 0.5 } } ] },
		eyes: ROUND_EYE( [ 0.5, 0.32, 0.12 ], [ 0.7, 0.56, 0.3 ] ), hide: HIDE( [ 0.6, 0.3, 0.26 ], { colour: [ 0.66, 0.2, 0.14 ], edge: [ 0.7, 0.34, 0.26 ], ray: 1.2, thin: 0.86, rough: 0.3, wet: 0.4 } ),
	},
	// A masu salmon ( Oncorhynchus masou ): olive on the back, silver below, dark bars along its flank.
	{
		name: 'masu-salmon', thick: 0.06, speed: 160, beats: 1.3,
		body: { parts: { trunk: 'salmon' }, line: 0, girth: FLAT, fins: salmons(), eyes: { proud: 0.32 } },
		scales: scales( 7.5, {
			tones: {
				olive: { along: [ [ 0.06, 0.06, 0.03 ], [ 0.12, 0.12, 0.055 ], [ 0.2, 0.19, 0.09 ], [ 0.26, 0.24, 0.13 ], [ 0.2, 0.19, 0.1 ] ], vary: 0.14, lustre: 0.8 },
				silver: { along: [ [ 0.4, 0.38, 0.34 ], [ 0.56, 0.54, 0.5 ], [ 0.7, 0.68, 0.64 ], [ 0.76, 0.74, 0.7 ], [ 0.66, 0.64, 0.6 ] ], vary: 0.06, lustre: 1 },
				slate: { along: [ [ 0.05, 0.06, 0.06 ], [ 0.1, 0.115, 0.11 ], [ 0.17, 0.18, 0.17 ], [ 0.22, 0.23, 0.22 ], [ 0.18, 0.19, 0.18 ] ], vary: 0.12, lustre: 0.8 },
				blush: { along: [ [ 0.4, 0.16, 0.1 ], [ 0.56, 0.26, 0.17 ], [ 0.68, 0.36, 0.25 ], [ 0.72, 0.44, 0.34 ], [ 0.62, 0.36, 0.27 ] ], vary: 0.08, lustre: 1 },
			},
			paint: [ { tones: { silver: 1 } }, { tones: { olive: 1 }, where: { high: [ 0.32, 1 ], soft: 0.22, ragged: 0.06 } }, { tones: { blush: 1 }, where: { on: [ 'trunk', 'tail' ], high: [ - 0.12, 0.1 ], soft: 0.14 }, share: 0.5 }, { tones: { slate: 1 }, where: { on: [ 'trunk', 'tail', 'neck' ], high: [ - 0.24, 0.34 ], soft: 0.05, ragged: 0.03 }, spots: { apart: 74, size: 0.62, uneven: 0.2, soft: 0.05 }, share: 0.85 }, { tones: { slate: 1 }, where: { high: [ 0.36, 1 ], soft: 0.05 }, spots: { apart: 24, size: 0.26, uneven: 0.6, soft: 0.05 }, share: 0.8 } ], metal: 0.55,
		} ),
		flesh: { tones: { olive: [ 0.17, 0.16, 0.075 ], silver: [ 0.62, 0.59, 0.54 ], slate: [ 0.08, 0.085, 0.08 ] }, paint: [ { tones: { silver: 1 } }, { tones: { olive: 1 }, where: { high: [ 0.2, 1 ], soft: 0.3 } }, { tones: { slate: 1 }, where: { on: 'head', high: [ 0.2, 1 ] }, spots: { apart: 26, size: 0.24, uneven: 0.6, soft: 0.05 }, share: 0.7 } ] },
		eyes: ROUND_EYE( [ 0.36, 0.28, 0.12 ], [ 0.6, 0.5, 0.26 ] ), hide: HIDE( [ 0.4, 0.38, 0.3 ], { colour: [ 0.36, 0.26, 0.14 ], edge: [ 0.6, 0.26, 0.14 ], ray: 1.2, thin: 0.84, rough: 0.3, wet: 0.4 } ),
	},
	// A grey shark, white below.
	{
		name: 'grey-shark', thick: 0.42, speed: 200, beats: 0.55, swings: 80,
		body: { parts: { trunk: 'shark' }, grow: { trunk: 1.06, neck: 1.06 }, long: { trunk: 0.87, neck: 0.94, tail: 0.9 }, line: 0, fins: sharks(), eyes: { proud: 0.24, open: 0.62, long: 1.1 } },
		flesh: { tones: { slate: [ 0.1, 0.115, 0.125 ], ash: [ 0.19, 0.205, 0.21 ], chalk: [ 0.68, 0.68, 0.65 ] }, paint: [ { tones: { ash: 1 } }, { tones: { slate: 1 }, where: { high: [ 0.35, 1 ], soft: 0.4, ragged: 0.1 } }, { tones: { chalk: 1 }, where: { high: [ - 1, - 0.3 ], soft: 0.1, ragged: 0.12, grain: 0.06 } } ] },
		eyes: ROUND_EYE( [ 0.16, 0.15, 0.1 ], [ 0.3, 0.29, 0.2 ] ), hide: { ...HIDE( [ 0.17, 0.185, 0.19 ], { colour: [ 0.15, 0.165, 0.175 ], edge: [ 0.1, 0.11, 0.118 ], ray: 1, thin: 0.06, rough: 0.46, wet: 0.2 } ), skin: { colour: [ 0.17, 0.185, 0.19 ], rough: 0.46, grain: [ 0.1, 0.5 ], wet: 0.2 } },
	},
	// A grass puffer ( Takifugu niphobles ): round, bare, green with pale spots, white below, its fins yellow.
	{
		name: 'puffer', thick: 0.055, speed: 60, beats: 1.4, swings: 46,
		body: { parts: { trunk: 'puffer' }, line: 0, fins: {
			dorsal: { on: [ [ 'waist', 0.86 ], [ 'vent', 0.12 ] ], at: 0, many: 12, thick: 2, cut: 0.03, rays: [ [ 0, 60, 50 ], [ 0.3, 104, 44 ], [ 0.7, 96, 40 ], [ 1, 44, 40 ] ] },
			tail: { many: 12, thick: 2.6, cut: 0.03, sunk: 0.5, rays: [ [ 0, 128, 17 ], [ 0.5, 134, 0 ], [ 1, 128, - 17 ] ] },
			anal: { on: [ [ 'waist', 0.92 ], [ 'vent', 0.14 ] ], at: 180, many: 10, thick: 2, cut: 0.03, rays: [ [ 0, 52, 50 ], [ 0.3, 92, 44 ], [ 0.7, 84, 40 ], [ 1, 40, 40 ] ] },
			pectoral: { on: [ [ 'nape', 0.18 ], [ 'nape', 0.5 ] ], at: [ 84, 108 ], many: 15, thick: 1.8, sunk: 0.2, cut: 0.03, cup: 0.08, rays: [ [ 0, 84, 52 ], [ 0.4, 98, 40 ], [ 0.8, 88, 24 ], [ 1, 62, 10 ] ], beat: { far: [ 26, 20 ], often: 1.6 } },
		}, eyes: { proud: 0.34 } },
		flesh: { tones: { moss: [ 0.13, 0.13, 0.05 ], sand: [ 0.44, 0.38, 0.16 ], pale: [ 0.62, 0.58, 0.34 ], chalk: [ 0.8, 0.79, 0.74 ], ink: [ 0.03, 0.033, 0.025 ] }, paint: [ { tones: { chalk: 1 } }, { tones: { sand: 1 }, where: { high: [ - 0.34, 1 ], soft: 0.2 } }, { tones: { moss: 1 }, where: { high: [ - 0.02, 1 ], soft: 0.2, ragged: 0.08 } }, { tones: { pale: 1 }, where: { high: [ 0.0, 1 ], soft: 0.1 }, spots: { apart: 19, size: 0.5, uneven: 0.5, soft: 0.12 } }, { tones: { ink: 1 }, where: { on: [ 'neck', 'trunk' ], along: [ 0.1, 0.4 ], high: [ 0.0, 0.5 ], soft: 0.12 }, share: 0.5 } ] },
		eyes: ROUND_EYE( [ 0.5, 0.3, 0.08 ], [ 0.72, 0.6, 0.3 ] ), hide: { ...HIDE( [ 0.4, 0.36, 0.16 ], { colour: [ 0.7, 0.5, 0.1 ], edge: [ 0.8, 0.66, 0.24 ], ray: 1.15, thin: 0.9, rough: 0.3, wet: 0.4 } ), skin: { colour: [ 0.4, 0.36, 0.16 ], rough: 0.34, grain: [ 0.22, 2.2 ], wet: 0.5 } },
	},
	// An eel ( Anguilla japonica ): dark olive, pale below, one low fin all round its hinder half.
	{
		name: 'eel', thick: 0.05, speed: 90, beats: 0.8, swings: 210, wave: { head: 0.34, long: 0.62 },
		body: { parts: { trunk: 'eel' }, long: { trunk: 0.8, tail: 0.8 }, line: 0, links: { trunk: 14, neck: 2, tail: 13 }, fins: {
			dorsal: { on: [ [ 'breast', 0.7 ], [ 'vent', 0.99 ] ], at: 0, many: 110, thick: 1.5, cut: 0, rays: [ [ 0, 6, 60 ], [ 0.06, 26, 58 ], [ 0.5, 34, 58 ], [ 1, 34, 62 ] ] },
			anal: { on: [ [ 'waist', 0.7 ], [ 'vent', 0.99 ] ], at: 180, many: 90, thick: 1.5, cut: 0, rays: [ [ 0, 6, 60 ], [ 0.08, 26, 58 ], [ 0.5, 32, 58 ], [ 1, 34, 62 ] ] },
			tail: { many: 10, thick: 1.6, cut: 0, sunk: 0.5, rays: [ [ 0, 46, 34 ], [ 0.5, 74, 0 ], [ 1, 46, - 34 ] ] },
			pectoral: { on: [ [ 'nape', 0.02 ], [ 'nape', 0.14 ] ], at: [ 88, 104 ], many: 13, thick: 1.6, sunk: 0.2, cut: 0.02, cup: 0.06, rays: [ [ 0, 92, 58 ], [ 0.4, 104, 48 ], [ 0.8, 84, 32 ], [ 1, 48, 20 ] ] },
		}, eyes: { proud: 0.2 } },
		flesh: { tones: { olive: [ 0.05, 0.05, 0.022 ], bronze: [ 0.17, 0.14, 0.055 ], cream: [ 0.72, 0.68, 0.52 ] }, paint: [ { tones: { cream: 1 } }, { tones: { bronze: 1 }, where: { high: [ - 0.42, 1 ], soft: 0.22 } }, { tones: { olive: 1 }, where: { high: [ 0.0, 1 ], soft: 0.4, ragged: 0.06 } } ] },
		eyes: ROUND_EYE( [ 0.4, 0.28, 0.1 ], [ 0.5, 0.4, 0.2 ] ), hide: HIDE( [ 0.16, 0.14, 0.06 ], { colour: [ 0.1, 0.09, 0.045 ], edge: [ 0.22, 0.17, 0.08 ], ray: 1.1, thin: 0.6, rough: 0.24, wet: 0.7 } ),
	},
	// A catfish ( Silurus asotus ): a broad flat head with four barbels, a long fin under its tail, dark and mottled.
	{
		name: 'catfish', thick: 0.12, speed: 90, beats: 0.8, swings: 130, wave: { head: 0.22, long: 0.9 },
		body: { parts: { trunk: 'catfish' }, line: 0, links: { trunk: 7, neck: 2, tail: 9 }, fins: {
			dorsal: { on: [ [ 'nape', 0.92 ], [ 'breast', 0.12 ] ], at: 0, many: 5, thick: 2, cut: 0.08, rays: [ [ 0, 62, 46 ], [ 0.4, 66, 42 ], [ 1, 34, 48 ] ] },
			anal: { on: [ [ 'vent', 0.02 ], [ 'vent', 0.95 ] ], at: 180, many: 62, thick: 1.8, cut: 0.02, rays: [ [ 0, 36, 50 ], [ 0.08, 66, 46 ], [ 0.6, 60, 48 ], [ 1, 26, 62 ] ] },
			tail: { many: 14, thick: 2.2, cut: 0.03, sunk: 0.5, rays: [ [ 0, 104, 24 ], [ 0.5, 92, 0 ], [ 1, 98, - 22 ] ] },
			pelvic: { on: [ [ 'waist', 0.7 ], [ 'waist', 0.86 ] ], at: [ 152, 160 ], many: 9, thick: 1.8, sunk: 0.28, cut: 0.03, rays: [ [ 0, 62, 48 ], [ 0.4, 68, 40 ], [ 1, 40, 30 ] ] },
			pectoral: { on: [ [ 'nape', 0.06 ], [ 'nape', 0.3 ] ], at: [ 100, 118 ], many: 12, thick: 2.2, spine: 2, sunk: 0.24, cut: 0.03, cup: 0.06, rays: [ [ 0, 116, 48 ], [ 0.4, 120, 38 ], [ 0.8, 92, 24 ], [ 1, 56, 10 ] ] },
			barbel: { on: [ [ 'snout', 0.3 ], [ 'snout', 0.36 ] ], at: [ 78, 79 ], many: 2, blade: [ 2.6, 0.7 ], sunk: 0.12, cup: 0.1, rays: [ [ 0, 250, 40 ], [ 1, 246, 39.4 ] ], beat: { far: [ 12, 18 ], often: 0.35 } },
			chinBarbel: { on: [ [ 'snout', 0.42 ], [ 'snout', 0.46 ] ], at: [ 158, 159 ], many: 2, blade: [ 1.8, 0.6 ], sunk: 0.1, cup: 0.12, rays: [ [ 0, 90, 34 ], [ 1, 88, 33.6 ] ], beat: { far: [ 10, 16 ], often: 0.4 } },
		}, eyes: { proud: 0.3 } },
		flesh: { tones: { slate: [ 0.065, 0.068, 0.05 ], ochre: [ 0.2, 0.17, 0.085 ], cream: [ 0.66, 0.62, 0.5 ] }, paint: [ { tones: { cream: 1 } }, { tones: { ochre: 1 }, where: { high: [ - 0.5, 1 ], soft: 0.24, ragged: 0.12 } }, { tones: { slate: 1 }, where: { high: [ 0.05, 1 ], soft: 0.4, ragged: 0.1 } }, { tones: { slate: 1 }, where: { high: [ - 0.4, 0.5 ], soft: 0.2 }, spots: { apart: 44, size: 0.62, uneven: 0.8, soft: 0.3 }, share: 0.7 }, { tones: { ochre: 1 }, where: { high: [ - 0.1, 1 ], soft: 0.2 }, spots: { apart: 30, size: 0.4, uneven: 0.8, soft: 0.3 }, share: 0.4 } ] },
		eyes: ROUND_EYE( [ 0.4, 0.3, 0.12 ], [ 0.5, 0.42, 0.22 ] ), hide: HIDE( [ 0.18, 0.16, 0.09 ], { colour: [ 0.13, 0.115, 0.07 ], edge: [ 0.24, 0.2, 0.12 ], ray: 1.2, thin: 0.6, rough: 0.26, wet: 0.7 } ),
	},
	// An eagle ray ( Myliobatis tobijei ): it flies through the water on two wings, dark above and white below.
	{
		name: 'eagle-ray', thick: 0.24, speed: 110, beats: 0.3, swings: 14,
		body: { parts: { trunk: 'ray' }, line: 0, fins: {
			wing: { on: [ [ 'gape', 0.2 ], [ 'waist', 0.98 ] ], at: [ 88, 94 ], many: 26, blade: [ 34, 1.6 ], sunk: 0.36, cup: - 0.1, rays: [ [ 0, 440, 37 ], [ 0.12, 404, 32 ], [ 0.35, 318, 22 ], [ 0.65, 214, 14 ], [ 0.9, 120, 18 ], [ 1, 76, 34 ] ], beat: { far: [ 20, 22 ], often: 0.4 } },
			pelvic: { on: [ [ 'vent', 0.02 ], [ 'vent', 0.14 ] ], at: [ 104, 108 ], many: 9, blade: [ 9, 1.4 ], sunk: 0.3, rays: [ [ 0, 100, 48 ], [ 0.5, 116, 56 ], [ 1, 84, 68 ] ] },
			dorsal: { on: [ [ 'vent', 0.24 ], [ 'vent', 0.33 ] ], at: 0, many: 7, blade: [ 4, 1 ], rays: [ [ 0, 40, 52 ], [ 0.5, 38, 56 ], [ 1, 22, 74 ] ] },
			tail: { many: 2, blade: [ 5, 0.7 ], sunk: 0.6, rays: [ [ 0, 420, 0.6 ], [ 1, 420, - 0.6 ] ] },
		}, eyes: { proud: 0.4 } },
		flesh: { tones: { umber: [ 0.075, 0.06, 0.045 ], fawn: [ 0.19, 0.15, 0.105 ], chalk: [ 0.74, 0.71, 0.66 ] }, paint: [ { tones: { umber: 1 } }, { tones: { fawn: 1 }, where: { high: [ - 0.4, 0.5 ], soft: 0.4, ragged: 0.12 }, share: 0.6 }, { tones: { chalk: 1 }, where: { high: [ - 1, - 0.55 ], soft: 0.12, ragged: 0.06 } } ] },
		eyes: ROUND_EYE( [ 0.34, 0.24, 0.1 ], [ 0.46, 0.36, 0.2 ] ), hide: { ...HIDE( [ 0.1, 0.08, 0.06 ], { colour: [ 0.085, 0.068, 0.05 ], edge: [ 0.13, 0.1, 0.07 ], ray: 1, thin: 0.04, rough: 0.4, wet: 0.3 } ), skin: { colour: [ 0.1, 0.08, 0.06 ], rough: 0.42, grain: [ 0.12, 0.8 ], wet: 0.3 } },
	},
	// A humpback whale: knobs on its snout, furrows down its throat, long white flippers.
	{
		name: 'humpback-whale', thick: 3.1, speed: 70, beats: 0.16, swings: 90, whale: true, breath: 0.03,
		body: { parts: { trunk: 'whale' }, line: 0, links: { trunk: 6, neck: 2, tail: 6 }, fins: {
			flipper: { on: [ [ 'gape', 0.55 ], [ 'nape', 0.6 ] ], at: [ 112, 120 ], many: 10, blade: [ 15, 3 ], sunk: 0.3, cup: 0.1, rays: [ [ 0, 300, 50 ], [ 0.4, 306, 46.5 ], [ 0.8, 296, 43 ], [ 1, 270, 42 ] ], beat: { far: [ 14, 9 ], often: 0.14 } },
			fluke: { on: [ [ 'vent', 0.68 ], [ 'vent', 0.985 ] ], at: [ 88, 90 ], many: 12, blade: [ 9, 1.4 ], sunk: 0.24, rays: [ [ 0, 178, 50 ], [ 0.4, 142, 48 ], [ 0.8, 88, 50 ], [ 1, 46, 62 ] ], beat: { far: [ 5, 9 ], often: 0.16 } },
		}, eyes: { proud: 0.12, open: 0.6 } },
		flesh: { tones: { slate: [ 0.052, 0.06, 0.07 ], ash: [ 0.13, 0.145, 0.16 ], chalk: [ 0.66, 0.67, 0.66 ], rose: [ 0.36, 0.26, 0.24 ] }, paint: [ { tones: { slate: 1 } }, { tones: { ash: 1 }, where: { high: [ - 0.5, 0.8 ], soft: 0.4, ragged: 0.2 }, share: 0.55 }, { tones: { chalk: 1 }, where: { on: [ 'head', 'neck', 'trunk' ], high: [ - 1, - 0.55 ], soft: 0.1, ragged: 0.22, grain: 0.05 }, share: 0.9 }, { tones: { slate: 1 }, where: { on: [ 'head', 'neck' ], high: [ - 1, - 0.2 ], hollow: [ 0.5, 3 ], soft: 0.2 }, share: 0.8 }, { tones: { chalk: 1 }, where: { high: [ - 0.6, 1 ], soft: 0.1 }, spots: { apart: 120, size: 0.12, uneven: 1, soft: 0.02 }, share:  0.5 } ] },
		eyes: ROUND_EYE( [ 0.14, 0.09, 0.05 ], [ 0.2, 0.15, 0.1 ] ), hide: { ...HIDE( [ 0.07, 0.08, 0.09 ], { colour: [ 0.5, 0.51, 0.51 ], edge: [ 0.24, 0.26, 0.27 ], ray: 1, thin: 0.02, rough: 0.42, wet: 0.3 } ), skin: { colour: [ 0.07, 0.08, 0.09 ], rough: 0.42, grain: [ 0.12, 0.7 ], wet: 0.3 } },
	},
	// The great white shark ( Carcharodon carcharias ): slate above, white beneath, the line between them sharp, its eye black.
	{
		name: 'great-white', thick: 1.1, speed: 160, beats: 0.6, swings: 46, wave: { head: 0.1, long: 1.3 }, jaw: true,
		body: { parts: { body: 'greatwhite' }, links: { trunk: 5, neck: 1, tail: 6 } },
		flesh: { tones: { slate: [ 0.1, 0.112, 0.12 ], dark: [ 0.05, 0.058, 0.066 ], white: [ 0.6, 0.6, 0.57 ] }, paint: [ { tones: { slate: 1 } }, { tones: { dark: 1 }, where: { high: [ 0.4, 1 ], soft: 0.4, ragged: 0.1 }, share: 0.6 }, { tones: { white: 1 }, where: { high: [ - 1, - 0.2 ], soft: 0.025, ragged: 0.07, grain: 0.05 } }, { tones: { white: 1 }, where: { on: 'head', of: 'jaw', soft: 0.1 } } ] },
		eyes: { iris: [ 0.012, 0.012, 0.014 ], inner: [ 0.02, 0.02, 0.024 ], broad: 1, pupil: [ 0.7, 0.7 ], white: [ 0.02, 0.02, 0.02 ] }, hide: { skin: { colour: [ 0.1, 0.11, 0.12 ], rough: 0.42, grain: [ 0.3, 0.6 ], wet: 0.4 }, lid: { colour: [ 0.03, 0.03, 0.034 ], rough: 0.4 }, mouth: { colour: [ 0.42, 0.14, 0.13 ], rough: 0.4, wet: 0.7 } },
	},
];
