// Birds. A card names the birds that a body is mixed of, tells its beak, its legs, its wings and its tail with a few numbers, and
// dresses it: inks, the sorts of feathers drawn with them, and where each grows.
import type { Fan, Leather, Plumage, Vec, Where } from '../../../render/creatures.ts';
import type { Beak, Bird, Shanks } from '../Figure.ts';
import { ARM, coverts, feather } from '../Quills.ts';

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
			...flipper ? [] : [ { quill: 'primary', sorts: [ [ 1, 'primary' ] ], broad: 1.1, tilt: 7, arm: ARM, thick: 0.8 * thick, rows: rows.hand },
				{ quill: 'secondary', sorts: [ [ 1, 'secondary' ] ], broad: 1.05, tilt: 8, arm: ARM, thick, rows: rows.forearm },
				{ quill: 'tertial', sorts: [ [ 1, has( 'tertial', 'secondary' ) ] ], broad: 1.3, tilt: 8, arm: ARM, thick: 1.2 * thick, rows: rows.upperArm } ] satisfies Fan[],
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

/** A beak so much narrower and lower than another. */
const finer = ( beak: Beak, by: number ): Beak => ( { ...beak, rows: beak.rows.map( ( [ at, ...r ] ) => [ at, ...r.map( ( x ) => x * by ) ] as [ number, number, number, number ] ) } );

/** What is the same in the bare parts of most of them. The `skin` has the colour of the feathers over it: between two of them it is seen. */
const bare = ( skin: Vec, beak: Leather, leg: Vec, but: Record<string, Leather> = {} ): Record<string, Leather> => ( {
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
const black: Vec = [ 0.018, 0.018, 0.02 ], white: Vec = [ 0.84, 0.83, 0.8 ];

export const BIRDS: readonly Bird[] = [
	// A herring gull ( Larus argentatus ): white, its back and its wings pale grey, the wings' ends black with white tips.
	{
		name: 'gull', thick: 0.13,
		body: {
			mix: { body: { gull: 1 } }, stands: true, girth: [ { on: 'waist', reach: [ 'breast', 'tip' ], wide: 0.88 } ],
			face: { long: 0.92, full: 1.9 }, beak: { ...BEAKS.stout, long: 1.75, down: - 9 }, shanks: LEGS.swims,
			wings: { long: 420, hand: 1.05, broad: 0.72, many: [ 10, 16, 4 ] }, tail: { long: [ 250, 262 ] },
		},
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
	// A crow: black all over, with a lustre of blue and violet.
	{
		name: 'crow', thick: 0.105,
		body: {
			mix: { body: { crow: 0.4, gull: 0.6 }, head: { gull: 0.6, crow: 0.4 } }, stands: true, girth: [ { on: 'waist', reach: [ 'breast', 'tip' ], wide: 0.88 } ],
			face: { long: 0.95, full: 1.9 }, beak: { ...BEAKS.stout, long: 1.8, down: - 6 }, shanks: { ...LEGS.walks, tarsus: 112, r: 6.4 },
			wings: { long: 430, hand: 1, broad: 0.9 }, tail: { long: [ 320, 350 ] },
		},
		plumage: dressed( {
			inks: { black: { colour: [ 0.014, 0.015, 0.024 ], lustre: 0.8 }, soot: { colour: [ 0.02, 0.019, 0.021 ], lustre: 0.12 } },
			sorts: {
				plain: feather( 'contour', [ { ink: 'soot' }, { ink: 'black', along: [ 0.45, 1 ], soft: 0.1 } ] ), hackle: feather( 'hackle', [ { ink: 'soot' }, { ink: 'black', along: [ 0.3, 1 ], soft: 0.1 } ] ), downy: feather( 'downy', [ { ink: 'soot' } ] ),
				primary: feather( 'primary', [ { ink: 'black' } ] ), secondary: feather( 'secondary', [ { ink: 'black' } ] ), rectrix: feather( 'rectrix', [ { ink: 'black' } ] ), covert: feather( 'covert', [ { ink: 'soot' }, { ink: 'black', along: [ 0.25, 1 ], soft: 0.1 } ] ),
			},
			cloak: [ { tones: { plain: 1 } }, { tones: { hackle: 1 }, where: { on: 'neck', high: [ - 1, - 0.1 ], soft: 0.15 } }, { tones: { downy: 1 }, where: UNDER } ],
		} ),
		eyes: { iris: [ 0.05, 0.026, 0.012 ], inner: [ 0.09, 0.045, 0.02 ], broad: 0.92, pupil: [ 0.5, 0.5 ], white: [ 0.03, 0.02, 0.015 ], threads: 0.6 },
		hide: bare( [ 0.016, 0.016, 0.02 ], { colour: [ 0.018, 0.017, 0.018 ], rough: 0.34 }, [ 0.022, 0.02, 0.021 ] ),
	},
	// A golden eagle ( Aquila chrysaetos ): brown, every feather paler at its edge, the nape golden, the feet yellow.
	{
		name: 'eagle', thick: 0.21,
		body: {
			mix: { body: { eagle: 0.6, hawk: 0.4 }, head: { eagle: 1 }, neck: { eagle: 1 } }, stands: true, girth: [ { on: 'waist', reach: [ 'breast', 'tip' ], wide: 0.86 } ],
			face: { long: 1, full: 2 }, beak: { ...BEAKS.hook, long: 1.5, down: 6 }, shanks: { ...LEGS.seizes, tibia: 130 },
			wings: { long: 470, hand: 1.05, broad: 1.05, many: [ 10, 14, 4 ], slope: 38 }, tail: { long: [ 330, 350 ], turn: [ 70, 88 ] },
		},
		plumage: dressed( {
			size: 0.95,
			inks: { brown: { colour: [ 0.055, 0.032, 0.019 ], vary: 0.25 }, dark: { colour: [ 0.028, 0.018, 0.012 ], vary: 0.2 }, edge: { colour: [ 0.2, 0.12, 0.06 ], vary: 0.2 }, gold: { colour: [ 0.3, 0.15, 0.05 ], vary: 0.2 }, grey: { colour: [ 0.16, 0.13, 0.11 ], vary: 0.2 } },
			sorts: {
				plain: feather( 'contour', [ { ink: 'dark' }, { ink: 'brown', along: [ 0.3, 1 ], soft: 0.2 }, { ink: 'edge', edge: 0.14, soft: 0.06, share: 0.7 } ] ), hackle: feather( 'hackle', [ { ink: 'brown' }, { ink: 'gold', along: [ 0.35, 1 ], soft: 0.2 } ] ), downy: feather( 'downy', [ { ink: 'brown' } ] ),
				primary: feather( 'primary', [ { ink: 'dark' } ] ), secondary: feather( 'secondary', [ { ink: 'dark' }, { ink: 'grey', along: [ 0.1, 0.3 ], soft: 0.05, share: 0.5 }, { ink: 'edge', edge: 0.08, soft: 0.04, share: 0.5 } ] ), rectrix: feather( 'rectrix', [ { ink: 'grey' }, { ink: 'dark', along: [ 0.26, 0.4 ], soft: 0.03 }, { ink: 'dark', along: [ 0.6, 1 ], soft: 0.05 } ] ),
				covert: feather( 'covert', [ { ink: 'dark' }, { ink: 'brown', along: [ 0.3, 1 ], soft: 0.2 }, { ink: 'edge', edge: 0.2, soft: 0.1 } ] ),
			},
			cloak: [ { tones: { plain: 1 } }, { tones: { hackle: 1 }, where: [ { on: 'neck', high: [ - 0.35, 1 ], soft: 0.2 }, { on: 'head', along: [ 1.2, 2 ], high: [ - 0.2, 1 ], soft: 0.15 } ] }, { tones: { downy: 1 }, where: UNDER } ],
		} ),
		eyes: { iris: [ 0.3, 0.15, 0.03 ], inner: [ 0.42, 0.24, 0.06 ], broad: 0.94, pupil: [ 0.44, 0.44 ], white: [ 0.1, 0.07, 0.04 ], threads: 0.6 },
		hide: bare( [ 0.04, 0.026, 0.017 ], { colour: [ 0.6, 0.4, 0.04 ], rough: 0.4, edge: [ 0.03, 0.03, 0.034 ], turns: [ 0.12, 0.3 ] }, [ 0.58, 0.38, 0.05 ] ),
	},
	// An eagle owl: barred and streaked in brown and buff, great orange eyes, two tufts over them.
	{
		name: 'eagle-owl', thick: 0.22,
		body: {
			mix: { body: { owl: 0.8, hawk: 0.2 }, head: { owl: 1 } }, stands: true, girth: [ { on: 'waist', reach: [ 'breast', 'tip' ], wide: 0.86 } ],
			face: { long: 0.78, full: 3 }, beak: { ...finer( BEAKS.hook, 0.6 ), long: 0.5, down: 40, at: [ - 0.02, 0 ] }, eyes: { size: 1.25, ahead: 20, up: 4 }, shanks: { ...LEGS.seizes, tibia: 90, tarsus: 50 },
			wings: { long: 430, hand: 0.95, broad: 1.1, many: [ 10, 14, 4 ], slope: 34 }, tail: { long: [ 230, 240 ] },
		},
		plumage: dressed( {
			size: 0.92,
			inks: { buff: { colour: [ 0.36, 0.23, 0.11 ], vary: 0.2 }, dark: { colour: [ 0.03, 0.02, 0.014 ], vary: 0.2 }, brown: { colour: [ 0.12, 0.07, 0.035 ], vary: 0.25 }, pale: { colour: [ 0.5, 0.42, 0.32 ], vary: 0.1 } },
			sorts: {
				plain: feather( 'contour', [ { ink: 'buff' }, { ink: 'dark', across: [ - 0.22, 0.22 ], along: [ 0.4, 1 ], soft: 0.1 }, ...[ 0.55, 0.7, 0.85 ].map( ( a ) => ( { ink: 'brown', along: [ a, a + 0.045 ] as [ number, number ], soft: 0.02, share: 0.7 } ) ) ] ),
				mantle: feather( 'contour', [ { ink: 'buff' }, { ink: 'dark', across: [ - 0.45, 0.45 ], along: [ 0.35, 1 ], soft: 0.14 }, { ink: 'brown', along: [ 0.5, 0.6 ], soft: 0.03 }, { ink: 'dark', along: [ 0.9, 1 ], soft: 0.05 } ] ),
				breast: feather( 'contour', [ { ink: 'buff' }, { ink: 'dark', across: [ - 0.4, 0.4 ], along: [ 0.45, 1 ], soft: 0.12 } ] ), face: feather( 'hackle', [ { ink: 'pale' }, { ink: 'brown', along: [ 0.7, 1 ], soft: 0.1, share: 0.5 } ] ), tuft: feather( 'hackle', [ { ink: 'dark' }, { ink: 'buff', across: [ 0.4, 1 ], soft: 0.2 } ], { vane: [ [ 0, 0.02, 0.02 ], [ 0.3, 0.08, 0.08 ], [ 0.7, 0.07, 0.07 ], [ 1, 0.004, 0.004 ] ] } ), downy: feather( 'downy', [ { ink: 'buff' } ] ),
				...Object.fromEntries( ( [ 'primary', 'secondary', 'rectrix' ] as const ).map( ( k ) => [ k, feather( k, [ { ink: 'buff' }, ...[ 0.16, 0.3, 0.44, 0.58, 0.72, 0.86 ].map( ( a ) => ( { ink: 'dark', along: [ a, a + 0.07 ] as [ number, number ], soft: 0.02 } ) ), { ink: 'brown', across: [ - 0.15, 1 ], soft: 0.3, share: 0.35 } ] ) ] ) ),
				covert: feather( 'covert', [ { ink: 'buff' }, { ink: 'dark', across: [ - 0.35, 0.35 ], along: [ 0.3, 1 ], soft: 0.12 }, { ink: 'brown', along: [ 0.5, 0.62 ], soft: 0.03 }, { ink: 'dark', along: [ 0.88, 1 ], soft: 0.05, share: 0.7 } ] ),
			},
			cloak: [ { tones: { plain: 1 } }, { tones: { breast: 1 }, where: [ { on: 'neck', high: [ - 1, 0 ], soft: 0.1 }, { on: 'trunk', along: [ 0, 0.25 ], high: [ - 1, 0 ], soft: 0.1 } ] }, { tones: { mantle: 1 }, where: [ BACK, { on: 'head', along: [ 1.1, 2 ], high: [ 0.3, 1 ], soft: 0.1 } ] }, { tones: { face: 1 }, where: { on: 'head', along: [ 0, 1.25 ], high: [ - 0.9, 0.75 ], soft: 0.1 } }, { tones: { downy: 1 }, where: UNDER } ],
			crest: [ { where: { on: 'head', along: [ 1, 1.13 ], high: [ 0.52, 0.72 ], soft: 0.03 }, broad: 1, over: 13, lift: 66, sag: 0, wild: 0.3, long: { brow: 5, crown: 5, cheek: 5 }, sorts: [ { tones: { tuft: 1 } } ] } ],
		} ),
		eyes: { iris: [ 0.72, 0.26, 0.015 ], inner: [ 0.8, 0.4, 0.04 ], broad: 0.97, pupil: [ 0.46, 0.46 ], white: [ 0.2, 0.1, 0.03 ], threads: 0.4 },
		hide: bare( [ 0.2, 0.13, 0.07 ], { colour: [ 0.035, 0.032, 0.03 ], rough: 0.36 }, [ 0.3, 0.22, 0.13 ], { lid: { colour: [ 0.02, 0.016, 0.014 ], rough: 0.5 } } ),
	},
	// A swan: white, its beak black and yellow at the root, its feet black.
	{
		name: 'swan', thick: 0.27,
		body: {
			mix: { body: { swan: 1 } }, stands: true, girth: [ { on: 'waist', reach: [ 'breast', 'tip' ], wide: 0.88 } ],
			face: { long: 1.15, full: 2 }, beak: { ...BEAKS.broad, down: 4 }, shanks: { ...LEGS.swims, r: 8, toes: 96, at: [ 'waist', 0.5 ] },
			wings: { long: 380, hand: 0.85, broad: 0.85, many: [ 10, 20, 5 ], out: 30, slope: 16 }, tail: { long: [ 110, 140 ], many: 9 },
		},
		plumage: dressed( {
			size: 0.8, long: { nape: 5.6, ruff: 6, bib: 6, crown: 4, cheek: 4, jowl: 4, throat: 4.6, jaw: 3.6 }, over: 4, lift: 10,
			inks: { white: { colour: white, vary: 0.03 } }, sorts: { plain: feather( 'contour', [ { ink: 'white' } ] ), downy: feather( 'downy', [ { ink: 'white' } ] ), primary: feather( 'primary', [ { ink: 'white' } ] ), secondary: feather( 'secondary', [ { ink: 'white' } ] ), rectrix: feather( 'rectrix', [ { ink: 'white' } ] ), covert: feather( 'covert', [ { ink: 'white' } ] ) },
			cloak: [ { tones: { plain: 1 } }, { tones: { downy: 1 }, where: [ ...UNDER, { on: 'neck' }, { on: 'head' } ] } ],
		} ),
		eyes: { iris: [ 0.04, 0.02, 0.01 ], inner: [ 0.07, 0.035, 0.018 ], broad: 0.94, pupil: [ 0.5, 0.5 ], white: [ 0.05, 0.035, 0.03 ], threads: 0.4 },
		hide: bare( [ 0.72, 0.71, 0.68 ], { colour: [ 0.68, 0.46, 0.04 ], rough: 0.34, edge: [ 0.016, 0.015, 0.016 ], turns: [ 0.24, 0.36 ] }, [ 0.02, 0.019, 0.02 ] ),
	},
	// A red-crowned crane ( Grus japonensis ): white, its throat and its neck black, the inner feathers of its wings black, its crown red.
	{
		name: 'crane', thick: 0.23,
		body: {
			mix: { body: { grouse: 0.5, swan: 0.5 }, head: { gull: 1 }, neck: { swan: 1 } }, stands: true, grow: { head: 0.62, neck: 0.72 }, long: { neck: 1.12, head: 1.05 }, girth: [ { on: 'waist', reach: [ 'breast', 'tip' ], wide: 0.86 } ],
			face: { long: 1.05, full: 1.9 }, beak: { ...BEAKS.dagger, down: - 4 }, shanks: LEGS.wades,
			wings: { long: 440, hand: 0.9, broad: 1.1, many: [ 11, 16, 5 ], out: 28, slope: 12 }, tail: { long: [ 190, 200 ] },
		},
		plumage: dressed( {
			size: 0.85, long: { nape: 5.4, ruff: 5.6, bib: 5.6, crown: 3.4, cheek: 3.6, jowl: 3.6, throat: 4, jaw: 3.2, brow: 3, face: 3, bridge: 3 }, over: 4, lift: 10,
			inks: { white: { colour: white, vary: 0.03 }, black: { colour: [ 0.02, 0.019, 0.02 ], vary: 0.2 }, red: { colour: [ 0.46, 0.02, 0.014 ], vary: 0.15 } },
			sorts: {
				plain: feather( 'contour', [ { ink: 'white' } ] ), downy: feather( 'downy', [ { ink: 'white' } ] ), dark: feather( 'downy', [ { ink: 'black' } ] ), crown: feather( 'filament', [ { ink: 'red' } ] ), cap: feather( 'downy', [ { ink: 'red' } ] ),
				primary: feather( 'primary', [ { ink: 'white' } ] ), secondary: feather( 'secondary', [ { ink: 'black' } ] ), tertial: feather( 'hackle', [ { ink: 'black' } ], { vane: [ [ 0, 0.02, 0.02 ], [ 0.3, 0.09, 0.12 ], [ 0.7, 0.08, 0.1 ], [ 1, 0.004, 0.004 ] ], bend: 16 } ), rectrix: feather( 'rectrix', [ { ink: 'white' } ] ), covert: feather( 'covert', [ { ink: 'white' } ] ),
			},
			cloak: [ { tones: { plain: 1 } }, { tones: { downy: 1 }, where: [ ...UNDER, { on: 'neck' }, { on: 'head' } ] }, { tones: { dark: 1 }, where: [ { on: 'neck', along: [ 0.06, 0.74 ], high: [ - 1, 0.55 ], soft: 0.08 }, { on: 'head', along: [ 0, 1.5 ], high: [ - 1, 0.35 ], soft: 0.08 }, { on: 'head', along: [ 1.3, 2 ], high: [ - 1, - 0.2 ], soft: 0.08 } ] }, { tones: { cap: 1 }, where: { on: 'head', along: [ 0.2, 1.6 ], high: [ 0.74, 1 ], soft: 0.05 } } ],
		} ),
		eyes: { iris: [ 0.16, 0.06, 0.02 ], inner: [ 0.22, 0.1, 0.03 ], broad: 0.92, pupil: [ 0.46, 0.46 ], white: [ 0.08, 0.05, 0.04 ], threads: 0.4 },
		hide: bare( [ 0.6, 0.59, 0.57 ], { colour: [ 0.24, 0.23, 0.15 ], rough: 0.4, edge: [ 0.38, 0.33, 0.2 ] }, [ 0.03, 0.03, 0.03 ] ),
	},
	// A cock pheasant ( Phasianus colchicus ): copper, scaled with black, its head green with a red face, a white ring round its neck, its tail as long as itself and barred.
	{
		name: 'pheasant', thick: 0.15,
		body: {
			mix: { body: { grouse: 1 } }, stands: true, girth: [ { on: 'waist', reach: [ 'breast', 'tip' ], wide: 0.88 } ],
			face: { long: 1, full: 1.9 }, beak: { ...BEAKS.pick, long: 1.15 }, shanks: { ...LEGS.walks, tibia: 130, tarsus: 100, thigh: 38, spans: [ 0.8, 1, 0.84, 0.34 ] },
			wings: { long: 290, hand: 0.8, broad: 0.95, slope: 12, out: 24 }, tail: { long: [ 130, 780 ], many: 9, turn: [ 74, 89.4 ], droop: - 12 },
		},
		plumage: dressed( {
			size: 0.95, tilt: 3,
			inks: { copper: { colour: [ 0.32, 0.1, 0.022 ], vary: 0.15, lustre: 0.35 }, black: { colour: [ 0.012, 0.012, 0.018 ], lustre: 0.5 }, green: { colour: [ 0.01, 0.05, 0.035 ], vary: 0.15, lustre: 1 }, red: { colour: [ 0.42, 0.015, 0.012 ], vary: 0.1 }, white: { colour: white }, buff: { colour: [ 0.42, 0.28, 0.14 ], vary: 0.15 }, gold: { colour: [ 0.45, 0.24, 0.05 ], vary: 0.15, lustre: 0.3 }, grey: { colour: [ 0.26, 0.3, 0.28 ], vary: 0.1 }, brown: { colour: [ 0.1, 0.05, 0.022 ], vary: 0.2 } },
			sorts: {
				breast: feather( 'tile', [ { ink: 'brown' }, { ink: 'copper', along: [ 0.3, 1 ], soft: 0.1 }, { ink: 'black', edge: 0.16, along: [ 0.6, 1 ], soft: 0.04 } ] ), flank: feather( 'contour', [ { ink: 'gold' }, { ink: 'black', spot: [ 0.9, 0, 0.12, 0.8 ], soft: 0.04 } ] ), mantle: feather( 'contour', [ { ink: 'brown' }, { ink: 'gold', along: [ 0.4, 1 ], soft: 0.1 }, { ink: 'black', spot: [ 0.74, 0, 0.16, 0.6, 0.45 ], soft: 0.04 }, { ink: 'copper', edge: 0.2, soft: 0.06 } ] ),
				green: feather( 'contour', [ { ink: 'black' }, { ink: 'green', along: [ 0.3, 1 ], soft: 0.1 } ] ), face: feather( 'downy', [ { ink: 'red' } ] ), ring: feather( 'contour', [ { ink: 'white' } ] ), rump: feather( 'hackle', [ { ink: 'grey' }, { ink: 'gold', along: [ 0.75, 1 ], soft: 0.1 } ] ), downy: feather( 'downy', [ { ink: 'brown' } ] ),
				primary: feather( 'primary', [ { ink: 'brown' }, ...[ 0.2, 0.35, 0.5, 0.65, 0.8 ].map( ( a ) => ( { ink: 'buff', along: [ a, a + 0.06 ] as [ number, number ], soft: 0.02 } ) ) ] ), secondary: feather( 'secondary', [ { ink: 'brown' }, ...[ 0.2, 0.35, 0.5, 0.65, 0.8 ].map( ( a ) => ( { ink: 'buff', along: [ a, a + 0.06 ] as [ number, number ], soft: 0.02 } ) ), { ink: 'copper', edge: 0.12, soft: 0.05 } ] ),
				rectrix: feather( 'rectrix', [ { ink: 'buff' }, ...Array.from( { length: 15 }, ( _, k ) => ( { ink: 'black', along: [ 0.08 + 0.057 * k, 0.098 + 0.057 * k ] as [ number, number ], across: [ - 0.75, 0.75 ] as [ number, number ], soft: 0.007 } ) ), { ink: 'copper', edge: 0.28, soft: 0.14 } ], { vane: [ [ 0, 0.006, 0.007 ], [ 0.1, 0.026, 0.032 ], [ 0.4, 0.034, 0.042 ], [ 0.8, 0.024, 0.03 ], [ 1, 0.002, 0.002 ] ], bend: 3 } ),
				covert: feather( 'covert', [ { ink: 'buff' }, { ink: 'brown', spot: [ 0.6, 0, 0.26, 0.7 ], soft: 0.08 }, { ink: 'copper', edge: 0.26, soft: 0.08 } ] ),
			},
			cloak: [
				{ tones: { breast: 1 } }, { tones: { flank: 1 }, where: { on: 'trunk', along: [ 0.18, 0.8 ], high: [ - 0.75, 0.15 ], soft: 0.1 } }, { tones: { mantle: 1 }, where: { on: 'trunk', along: [ 0, 0.55 ], high: [ 0.1, 1 ], soft: 0.08 } }, { tones: { rump: 1 }, where: [ { on: 'trunk', along: [ 0.52, 1 ], high: [ 0, 1 ], soft: 0.08 }, { on: 'tail', high: [ 0, 1 ] } ] }, { tones: { downy: 1 }, where: UNDER },
				{ tones: { green: 1 }, where: [ { on: 'head' }, { on: 'neck', along: [ 0, 0.42 ], soft: 0.05 } ] }, { tones: { ring: 1 }, where: { on: 'neck', along: [ 0.42, 0.56 ], soft: 0.03 } }, { tones: { face: 1 }, where: { on: 'head', line: [ [ - 2.6, - 0.5, 1 ], [ 0, 0, 2.6 ], [ 1.8, - 0.7, 2.2 ], [ 2.8, - 1.6, 0.6 ] ], soft: 0.1 } },
			],
		} ),
		eyes: { iris: [ 0.55, 0.3, 0.04 ], inner: [ 0.6, 0.38, 0.08 ], broad: 0.94, pupil: [ 0.4, 0.4 ], white: [ 0.4, 0.25, 0.1 ], threads: 0.4 },
		hide: bare( [ 0.1, 0.035, 0.018 ], { colour: [ 0.42, 0.36, 0.24 ], rough: 0.4 }, [ 0.2, 0.17, 0.15 ], { lid: { colour: [ 0.4, 0.02, 0.014 ], rough: 0.5 } } ),
	},
	// A scarlet macaw ( Ara macao ): red, yellow and blue on its wings, its face bare and white, its tail long.
	{
		name: 'macaw', thick: 0.14,
		body: {
			mix: { body: { parakeet: 1 } }, stands: true, girth: [ { on: 'waist', reach: [ 'breast', 'tip' ], wide: 0.86 } ],
			face: { long: 0.92, full: 2.2 }, beak: { ...finer( BEAKS.parrot, 0.92 ), long: 0.95 }, shanks: LEGS.climbs,
			wings: { long: 330, hand: 1.05, broad: 0.95, slope: 40, out: 24 }, tail: { long: [ 260, 800 ], many: 7, turn: [ 78, 89 ], droop: 2 },
		},
		plumage: dressed( {
			size: 0.95, tilt: 3,
			inks: { red: { colour: [ 0.5, 0.012, 0.01 ], vary: 0.12 }, dark: { colour: [ 0.2, 0.01, 0.012 ], vary: 0.1 }, yellow: { colour: [ 0.72, 0.4, 0.02 ], vary: 0.1 }, green: { colour: [ 0.03, 0.2, 0.05 ], vary: 0.15 }, blue: { colour: [ 0.012, 0.07, 0.34 ], vary: 0.15, lustre: 0.25 }, sky: { colour: [ 0.05, 0.24, 0.5 ], vary: 0.1, lustre: 0.2 }, white: { colour: [ 0.7, 0.62, 0.56 ], vary: 0.04 } },
			sorts: {
				plain: feather( 'contour', [ { ink: 'dark' }, { ink: 'red', along: [ 0.3, 1 ], soft: 0.12 } ] ), downy: feather( 'downy', [ { ink: 'red' } ] ), face: feather( 'downy', [ { ink: 'white' } ] ), sky: feather( 'contour', [ { ink: 'sky' } ] ),
				primary: feather( 'primary', [ { ink: 'blue' }, { ink: 'dark', across: [ 0.4, 1 ], soft: 0.2, share: 0.5 } ] ), secondary: feather( 'secondary', [ { ink: 'blue' } ] ), rectrix: feather( 'rectrix', [ { ink: 'red' }, { ink: 'blue', along: [ 0.93, 1 ], soft: 0.04 } ], { vane: [ [ 0, 0.006, 0.007 ], [ 0.1, 0.03, 0.036 ], [ 0.5, 0.036, 0.044 ], [ 0.85, 0.02, 0.026 ], [ 1, 0.002, 0.002 ] ], bend: 2 } ),
				covert: feather( 'covert', [ { ink: 'red' } ] ), greater: feather( 'covert', [ { ink: 'yellow' }, { ink: 'green', along: [ 0.82, 1 ], soft: 0.06 }, { ink: 'blue', along: [ 0.94, 1 ], soft: 0.03 } ] ), median: feather( 'covert', [ { ink: 'yellow' }, { ink: 'green', along: [ 0.92, 1 ], soft: 0.04 } ] ), under: feather( 'covert', [ { ink: 'red' } ] ),
			},
			cloak: [ { tones: { plain: 1 } }, { tones: { sky: 1 }, where: [ { on: 'trunk', along: [ 0.66, 1 ], high: [ 0.1, 1 ], soft: 0.06 }, { on: 'tail', high: [ 0, 1 ] } ] }, { tones: { downy: 1 }, where: UNDER }, { tones: { face: 1 }, where: { on: 'head', line: [ [ - 5, - 1.4, 1.6 ], [ - 2, - 0.8, 2.6 ], [ 0.6, - 0.9, 2.4 ], [ 2, - 1.6, 1 ] ], soft: 0.08 } } ],
			tail: [ 'covert', 'covert' ],
		} ),
		eyes: { iris: [ 0.6, 0.5, 0.18 ], inner: [ 0.66, 0.58, 0.28 ], broad: 0.94, pupil: [ 0.38, 0.38 ], white: [ 0.6, 0.5, 0.4 ], threads: 0.4 },
		hide: bare( [ 0.3, 0.02, 0.016 ], { colour: [ 0.62, 0.55, 0.42 ], rough: 0.36, edge: [ 0.04, 0.035, 0.032 ], turns: [ 0.74, 1 ] }, [ 0.05, 0.045, 0.043 ], { lid: { colour: [ 0.6, 0.5, 0.45 ], rough: 0.6 } } ),
	},
	// An African penguin ( Spheniscus demersus ): black above, white below, a black band across its breast; its wings are flippers.
	{
		name: 'penguin', thick: 0.2,
		body: {
			mix: { body: { penguin: 1 } }, stands: true,
			face: { long: 0.95, full: 2 }, beak: { ...BEAKS.stout, long: 1.05, rows: [ [ 0, 0.4, 0.26, 0.26 ], [ 0.3, 0.34, 0.24, 0.21 ], [ 0.7, 0.25, 0.18, 0.15 ], [ 0.9, 0.16, 0.08, 0.09 ], [ 1, 0.03, 0.01, 0.02 ] ] }, shanks: { ...LEGS.swims, tibia: 50, tarsus: 30, r: 9, toes: 74, thigh: 34, at: [ 'vent', 0 ], apart: 0.5, low: 0, ahead: 0.6, lean: [ 30, 30 ] },
			fins: { flipper: { on: [ [ 'breast', 0.05 ], [ 'breast', 0.62 ] ], at: [ 76, 88 ], rays: [ [ 0, 236, 58 ], [ 0.5, 262, 64 ], [ 1, 200, 70 ] ], blade: [ 9, 3 ], curl: 8, beat: { far: [ 5, 3 ], often: 0.3 } } }, tail: { long: [ 60, 74 ], many: 5 },
		},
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
