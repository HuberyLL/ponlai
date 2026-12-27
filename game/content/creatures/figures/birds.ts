// Birds. A card names the birds that a body is mixed of, tells its beak, its legs, its wings and its tail with a few numbers, and
// dresses it: inks, the sorts of feathers drawn with them, and where each grows.
import type { Leather, Plumage, Triple, Where } from '../../../../packages/render/creatures.ts';
import type { Beak, Bird, Shanks } from '../Figure.ts';
import { coverts, feather, wingFans } from '../Quills.ts';

type Layers = Plumage[ 'cloak' ][ number ][ 'sorts' ];

/** How far one row of small feathers stands from the next, all over a bird whose trunk is 100 thick. */
const ROWS = { bridge: 3.4, face: 3.6, brow: 4.4, crown: 5.4, cheek: 5.6, jowl: 5.6, jaw: 4.6, throat: 7, nape: 9.5, ruff: 10, bib: 10, back: 16, rump: 17, flank: 17, breast: 14.5, belly: 17, thigh: 12, knee: 9, shank: 6, tailRoot: 17, wing: 9, wingTip: 5, wingUnder: 7 };

/**
 * The feathers of a bird from its inks and its `sorts`. `cloak`: where each sort of the small ones grows, laid over one another; `long`: the
 * rows there, if they are not ROWS times `size`; the wing's coverts and long feathers are the sorts `primary`, `secondary`, `rectrix`, `greater`, `median`, `lesser`, `under`, each `covert` if it is not told; a `flipper` has none.
 */
function dressed( { inks, sorts, cloak, size = 1, long = {}, lift = 13, over = 3.6, crest, tilt = 5, tail, thick = 11, flipper = false }: { inks: Plumage['inks']; sorts: Plumage['sorts']; cloak: Layers; size?: number; long?: Partial<typeof ROWS>; lift?: number; over?: number; crest?: Plumage['cloak']; tilt?: number; tail?: [ over: string, under: string ]; thick?: number; flipper?: boolean } ): Plumage {

	const has = ( name: string, or = 'covert' ) => name in sorts ? name : or, rows = coverts( { greater: has( 'greater' ), median: has( 'median' ), lesser: has( 'lesser' ), under: has( 'under' ) } ), [ above, below ] = tail ?? [ 'covert', has( 'under' ) ];
	return {
		inks, sorts,
		cloak: [ { long: { ...Object.fromEntries( Object.entries( ROWS ).map( ( [ k, v ] ) => [ k, v * size ] ) ), ...long }, broad: 1, over, lift, sag: 0.25, sorts: [ ...cloak, { tones: { [ has( 'lesser' ) ]: 1 }, where: { on: 'wing' } } ] }, ...crest ?? [] ],
		fans: [
			...flipper ? [] : wingFans( { ...rows, tertial: has( 'tertial', 'secondary' ) }, thick ),
			{ quill: 'rectrix', sorts: [ [ 1, 'rectrix' ] ], tilt, rows: [ { at: 0.04, long: [ 0.5, 0.55 ], many: 1.8, sort: above, lift: 5 }, { at: 0.1, long: [ 0.42, 0.46 ], many: 1.8, sort: below, lift: 5, under: true } ] },
		],
	};

}

/** Beaks, each by the way it is used. */
const BEAKS = {
	/** a gull's, a crow's: stout, its ridge bent down to the tip */
	stout: { long: 1.5, rows: [ [ 0, 0.42, 0.24, 0.34 ], [ 0.3, 0.38, 0.22, 0.26 ], [ 0.6, 0.3, 0.17, 0.18 ], [ 0.85, 0.17, 0.09, 0.1 ], [ 1, 0.03, 0.01, 0.02 ] ], bend: [ [ 0, 0 ], [ 0.6, 0 ], [ 1, - 0.12 ] ], full: 1.9 },
	/** a bird of prey's */
	hook: { long: 1.2, rows: [ [ 0, 0.5, 0.26, 0.34 ], [ 0.3, 0.5, 0.23, 0.27 ], [ 0.6, 0.43, 0.17, 0.19 ], [ 0.85, 0.28, 0.08, 0.1 ], [ 1, 0.06, 0.01, 0.025 ] ], bend: [ [ 0, 0 ], [ 0.5, 0 ], [ 0.78, - 0.13 ], [ 1, - 0.56 ] ], full: 1.9, short: 0.76, nostril: [ 0.16, 48, 0.07 ] },
	/** a swan's, a duck's: high at its root, then low and broad to the end */
	broad: { long: 2, rows: [ [ 0, 0.62, 0.16, 0.36 ], [ 0.25, 0.38, 0.16, 0.31 ], [ 0.55, 0.2, 0.13, 0.31 ], [ 0.82, 0.14, 0.1, 0.32 ], [ 0.95, 0.09, 0.05, 0.22 ], [ 1, 0.02, 0.01, 0.05 ] ], bend: [ [ 0, 0 ], [ 0.5, 0 ], [ 0.85, 0.05 ], [ 1, 0 ] ], full: 2.2, nostril: [ 0.4, 40, 0.05 ] },
	/** a crane's: long, straight and pointed */
	dagger: { long: 3, rows: [ [ 0, 0.34, 0.24, 0.25 ], [ 0.2, 0.28, 0.2, 0.19 ], [ 0.5, 0.21, 0.15, 0.13 ], [ 0.8, 0.12, 0.09, 0.075 ], [ 1, 0.02, 0.01, 0.015 ] ], full: 1.9, nostril: [ 0.22, 56, 0.05 ] },
	/** a parrot's: as high as it is long, hooked far down over the lower half */
	parrot: { long: 1.05, rows: [ [ 0, 0.72, 0.42, 0.44 ], [ 0.35, 0.7, 0.4, 0.38 ], [ 0.65, 0.54, 0.24, 0.26 ], [ 0.88, 0.3, 0.08, 0.13 ], [ 1, 0.06, 0.01, 0.035 ] ], bend: [ [ 0, 0 ], [ 0.4, - 0.04 ], [ 0.75, - 0.3 ], [ 1, - 0.95 ] ], full: 2.1, short: 0.6, nostril: [ 0.04, 40, 0.05 ] },
	/** a fowl's: short, for picking */
	pick: { long: 1, rows: [ [ 0, 0.36, 0.2, 0.28 ], [ 0.4, 0.32, 0.17, 0.2 ], [ 0.75, 0.2, 0.09, 0.12 ], [ 1, 0.03, 0.01, 0.02 ] ], bend: [ [ 0, 0 ], [ 0.6, - 0.02 ], [ 1, - 0.18 ] ], full: 1.9, short: 0.92 },
} satisfies Record<string, Beak>;

/** What is the same in the bare parts of most of them. The `skin` has the colour of the feathers over it: between two of them it is seen. */
const bare = ( skin: Triple, beak: Leather, leg: Triple, but: Record<string, Leather> = {} ): Record<string, Leather> => ( {
	skin: { colour: skin, rough: 0.8 }, lid: { colour: [ 0.03, 0.024, 0.022 ], rough: 0.5 }, inside: { colour: [ 0.3, 0.12, 0.1 ], rough: 0.4, wet: 0.6 }, arm: { colour: skin, rough: 0.9 },
	beak, leg: { colour: leg, rough: 0.46, grain: [ 0.4, 1.4 ] }, claw: { colour: [ 0.03, 0.022, 0.02 ], rough: 0.3 }, ...but,
} );

/** Legs. */
const LEGS = {
	walks: { tibia: 120, tarsus: 120, toes: 82, r: 7, thigh: 32 },
	swims: { tibia: 90, tarsus: 80, toes: 92, r: 7.5, thigh: 30, web: true, angles: [ 30, 0, - 32, 175 ], spans: [ 0.84, 1, 0.94, 0.22 ] },
	seizes: { tibia: 115, tarsus: 72, toes: 78, r: 9, thigh: 46, angles: [ 34, 2, - 34, 178 ], spans: [ 0.82, 1, 0.86, 0.7 ], claws: { long: 34, r: 7.4, droop: 1 } },
	/** two toes ahead, two behind */
	climbs: { tibia: 80, tarsus: 34, toes: 74, r: 8, thigh: 36, angles: [ 14, - 18, 166, 200 ], spans: [ 0.72, 1, 0.95, 0.66 ], claws: { long: 20 } },
	wades: { tibia: 210, tarsus: 262, toes: 104, r: 7, thigh: 21, spans: [ 0.82, 1, 0.86, 0.26 ], lean: [ 24, 14 ], ahead: 0.16, claws: { long: 12 } },
} satisfies Record<string, Shanks>;

/** Where a sort grows on most of them. */
const BACK: Where = { on: 'trunk', along: [ 0.02, 0.9 ], high: [ 0.08, 1 ], soft: 0.06 }, UNDER: Where[] = [ { on: 'hind' }, { on: 'trunk', along: [ 0.62, 1 ], high: [ - 1, - 0.6 ], soft: 0.1 } ];
const black: Triple = [ 0.018, 0.018, 0.02 ], white: Triple = [ 0.84, 0.83, 0.8 ];

export const BIRDS: readonly Bird[] = [
	// A herring gull ( Larus argentatus ): white, its back and its wings pale grey, the wings' ends black with white tips.
	{
		name: 'gull', thick: 0.13,
		body: { parts: { trunk: 'gull' }, girth: [ { on: 'waist', reach: [ 'breast', 'tip' ], wide: 0.88 } ], beak: { ...BEAKS.stout, long: 1.75, down: - 9 }, shanks: LEGS.swims, wings: { long: 420, hand: 1.05, broad: 0.72, many: [ 10, 16, 4 ] }, tail: { long: [ 250, 262 ] } },
		plumage: dressed( {
			inks: { white: { colour: white, vary: 0.04 }, snow: { colour: [ 0.72, 0.71, 0.69 ], vary: 0.05 }, grey: { colour: [ 0.34, 0.37, 0.41 ], vary: 0.06 }, pale: { colour: [ 0.5, 0.52, 0.55 ] }, black: { colour: black } },
			sorts: {
				plain: feather( 'contour', [ { ink: 'white' } ] ), mantle: feather( 'contour', [ { ink: 'pale' }, { ink: 'grey', along: [ 0.35, 1 ], soft: 0.12 } ] ), downy: feather( 'downy', [ { ink: 'white' } ] ),
				primary: feather( 'primary', [ { ink: 'grey' }, { ink: 'black', along: [ 0.46, 1 ], soft: 0.05 }, { ink: 'white', along: [ 0.965, 1 ], soft: 0.012 } ] ), secondary: feather( 'secondary', [ { ink: 'grey' }, { ink: 'white', along: [ 0.93, 1 ], soft: 0.02 } ] ), rectrix: feather( 'rectrix', [ { ink: 'white' } ] ),
				covert: feather( 'covert', [ { ink: 'pale' }, { ink: 'grey', along: [ 0.2, 1 ], soft: 0.1 } ] ), under: feather( 'covert', [ { ink: 'snow' } ] ), over: feather( 'covert', [ { ink: 'white' } ] ),
			},
			cloak: [ { tones: { plain: 1 } }, { tones: { mantle: 1 }, where: BACK }, { tones: { downy: 1 }, where: UNDER } ],
			tail: [ 'over', 'over' ],
		} ),
		eyes: { iris: [ 0.62, 0.5, 0.2 ], inner: [ 0.7, 0.6, 0.3 ], broad: 0.94, pupil: [ 0.42, 0.42 ], white: [ 0.6, 0.5, 0.3 ], threads: 0.4 },
		hide: bare( [ 0.7, 0.69, 0.66 ], { colour: [ 0.62, 0.4, 0.05 ], rough: 0.32 }, [ 0.5, 0.28, 0.24 ], { lid: { colour: [ 0.5, 0.2, 0.05 ], rough: 0.5 } } ),
	},
	// A swan: white, its beak black and yellow at the root, its feet black.
	{
		name: 'swan', thick: 0.27,
		body: { parts: { trunk: 'swan' }, girth: [ { on: 'waist', reach: [ 'breast', 'tip' ], wide: 0.88 } ], beak: { ...BEAKS.broad, down: 4 }, shanks: { ...LEGS.swims, r: 8, toes: 96, at: [ 'waist', 0.5 ] }, wings: { long: 380, hand: 0.85, broad: 0.85, many: [ 10, 20, 5 ], out: 30, slope: 16 }, tail: { long: [ 110, 140 ], many: 9 } },
		plumage: dressed( {
			size: 0.8, long: { nape: 5.6, ruff: 6, bib: 6, crown: 4, cheek: 4, jowl: 4, throat: 4.6, jaw: 3.6 }, over: 4, lift: 10,
			inks: { white: { colour: white, vary: 0.03 } }, sorts: { plain: feather( 'contour', [ { ink: 'white' } ] ), downy: feather( 'downy', [ { ink: 'white' } ] ), primary: feather( 'primary', [ { ink: 'white' } ] ), secondary: feather( 'secondary', [ { ink: 'white' } ] ), rectrix: feather( 'rectrix', [ { ink: 'white' } ] ), covert: feather( 'covert', [ { ink: 'white' } ] ) },
			cloak: [ { tones: { plain: 1 } }, { tones: { downy: 1 }, where: [ ...UNDER, { on: 'neck' }, { on: 'head' } ] } ],
		} ),
		eyes: { iris: [ 0.04, 0.02, 0.01 ], inner: [ 0.07, 0.035, 0.018 ], broad: 0.94, pupil: [ 0.5, 0.5 ], white: [ 0.05, 0.035, 0.03 ], threads: 0.4 },
		hide: bare( [ 0.72, 0.71, 0.68 ], { colour: [ 0.68, 0.46, 0.04 ], rough: 0.34, edge: [ 0.016, 0.015, 0.016 ], turns: [ 0.24, 0.36 ] }, [ 0.02, 0.019, 0.02 ] ),
	},
	// An African penguin ( Spheniscus demersus ): black above, white below, a black band across its breast; its wings are flippers.
	{
		name: 'penguin', thick: 0.2,
		body: { parts: { trunk: 'penguin' }, beak: { ...BEAKS.stout, long: 1.05, rows: [ [ 0, 0.4, 0.26, 0.26 ], [ 0.3, 0.34, 0.24, 0.21 ], [ 0.7, 0.25, 0.18, 0.15 ], [ 0.9, 0.16, 0.08, 0.09 ], [ 1, 0.03, 0.01, 0.02 ] ] }, shanks: { ...LEGS.swims, tibia: 50, tarsus: 30, r: 9, toes: 74, thigh: 34, at: [ 'vent', 0 ], apart: 0.5, low: 0, ahead: 0.6, lean: [ 30, 30 ] }, fins: { flipper: { on: [ [ 'breast', 0.05 ], [ 'breast', 0.62 ] ], at: [ 76, 88 ], rays: [ [ 0, 236, 58 ], [ 0.5, 262, 64 ], [ 1, 200, 70 ] ], blade: [ 9, 3 ], curl: 8, beat: { far: [ 5, 3 ], often: 0.3 } } }, tail: { long: [ 60, 74 ], many: 5 } },
		plumage: dressed( {
			flipper: true, size: 0.4, over: 4, lift: 9, long: { bridge: 2.4, face: 2.4, brow: 2.6, crown: 3, cheek: 3, jowl: 3, jaw: 2.8, throat: 3.6, nape: 4.4, ruff: 4.4, bib: 4.4 },
			inks: { white: { colour: white, vary: 0.03 }, black: { colour: [ 0.02, 0.021, 0.026 ], vary: 0.15 }, slate: { colour: [ 0.05, 0.056, 0.068 ], vary: 0.1 }, pink: { colour: [ 0.5, 0.2, 0.17 ] } },
			sorts: { plain: feather( 'contour', [ { ink: 'white' } ] ), dark: feather( 'contour', [ { ink: 'black' }, { ink: 'slate', along: [ 0.75, 1 ], soft: 0.1 } ] ), brow: feather( 'downy', [ { ink: 'pink' } ] ), primary: feather( 'primary', [ { ink: 'black' } ] ), secondary: feather( 'secondary', [ { ink: 'black' } ] ), rectrix: feather( 'rectrix', [ { ink: 'black' } ] ), covert: feather( 'covert', [ { ink: 'black' } ] ) },
			cloak: [
				{ tones: { plain: 1 } }, { tones: { dark: 1 }, where: [ { on: [ 'trunk', 'tail' ], high: [ 0.12, 1 ], soft: 0.03 }, { on: 'neck', high: [ 0.2, 1 ], soft: 0.03 }, { on: 'head', high: [ 0.5, 1 ], soft: 0.04 }, { on: 'head', along: [ 0, 1.2 ], high: [ - 1, 0.1 ], soft: 0.05 }, { on: 'trunk', along: [ 0.08, 0.17 ], soft: 0.02 }, { on: 'trunk', along: [ 0.08, 0.9 ], high: [ - 0.32, - 0.16 ], soft: 0.03 } ] },
				{ tones: { brow: 1 }, where: { on: 'head', line: [ [ - 1.6, 0.9, 0.3 ], [ 0.4, 1.3, 0.45 ] ], soft: 0.08 } },
			],
		} ),
		eyes: { iris: [ 0.09, 0.05, 0.03 ], inner: [ 0.12, 0.07, 0.04 ], broad: 0.92, pupil: [ 0.46, 0.46 ], white: [ 0.08, 0.06, 0.05 ], threads: 0.4 },
		hide: bare( [ 0.3, 0.3, 0.3 ], { colour: [ 0.022, 0.021, 0.022 ], rough: 0.36 }, [ 0.03, 0.028, 0.03 ], { fin: { colour: [ 0.022, 0.023, 0.028 ], rough: 0.6, edge: [ 0.03, 0.03, 0.034 ], thin: 0 } } ),
	},
];
