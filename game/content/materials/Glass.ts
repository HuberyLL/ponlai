// Glass: blown, cast, rolled, floated on tin, and coloured in the pot.
import type { Colour } from '../../../packages/render/making.ts';
import type { Glass, Materials } from './Weather.ts';

export const glass: Glass = { kind: 'glass', clear: [ 0.32, 0.62, 0.5 ], bends: 1.52, weathering: { dust: { colour: [ 0.36, 0.33, 0.28 ], open: 0.1, rim: 0.55 } } };
const stained = ( colour: Colour ): Glass => ( { ...glass, stained: colour } );
/** Coloured in the pot. The rain of centuries has eaten its outer face, so that a haze of its own colour stands in it when light comes through. */
const pot = ( stained: Colour, haze: Colour, open = 0.5, rim = 0.8 ): Glass => ( { ...glass, stained, weathering: { dust: { colour: haze, open, rim } } } );
const float = ( stained: Colour | undefined, bends: number, open: number, rim: number, colour: Colour = [ 0.42, 0.39, 0.34 ] ): Glass => ( { kind: 'glass', clear: [ 0.34, 0.68, 0.56 ], bends, stained, weathering: { dust: { colour, open, rim } } } );

/** Clear glass. */
export const GLASSES = {
	glass,
	/** float glass, bare and with what comes through it a little green */
	floatGlass: float( undefined, 1.52, 0.1, 0.6 ),
	windowpane: float( [ 0.86, 0.92, 0.89 ], 1.52, 0.05, 0.55 ),
	// a coat of metal thinner than a wave of light mirrors eight times what bare glass does, and greys what comes through
	coatedGlass: float( [ 0.5, 0.6, 0.57 ], 3.8, 0.06, 0.55 ),
	/** with a net of wire in it; with a pattern rolled into it */
	wiredGlass: float( [ 0.74, 0.84, 0.78 ], 1.52, 0.1, 0.65 ),
	rolledGlass: float( [ 0.84, 0.91, 0.87 ], 1.52, 0.1, 0.6 ),
	// a hollow block (its sides, which the joints hide, are coated white in the works: that is the pale rim one sees in it)
	glassBlock: { kind: 'glass', clear: [ 0.12, 0.6, 0.42 ], bends: 1.52, weathering: { dust: { colour: [ 0.6, 0.68, 0.64 ], open: 0.1, rim: 3 } } },
	// potash glass: green from the iron in the sand, one melt more yellow than the next
	forestGlassA: pot( [ 0.73, 0.83, 0.68 ], [ 0.5, 0.54, 0.42 ], 0.16, 0.6 ),
	forestGlassB: pot( [ 0.79, 0.86, 0.75 ], [ 0.52, 0.55, 0.45 ], 0.14, 0.6 ),
	forestGlassC: pot( [ 0.75, 0.8, 0.58 ], [ 0.5, 0.52, 0.36 ], 0.2, 0.6 ),
	// polycarbonate: it bends light more than glass does; what lies in its channels is dust that algae have got into
	polycarbonate: { kind: 'glass', clear: [ 0.5, 0.6, 0.55 ], bends: 1.585, stained: [ 0.93, 0.95, 0.92 ], weathering: { dust: { colour: [ 0.33, 0.34, 0.23 ], open: 0.2, rim: 0.95 } } },
	// three clear foils with air between: one sees through them, but each throws back some of the sky
	clearFoil: { kind: 'glass', clear: [ 0.9, 0.93, 0.95 ], bends: 1.95, weathering: { dust: { colour: [ 0.6, 0.64, 0.68 ], open: 0.24, rim: 0.4 } } },
} as const satisfies Materials;

/** Panes of one colour, new. */
export const STAINED = {
	stainedRuby: stained( [ 0.62, 0.02, 0.018 ] ),
	stainedAmber: stained( [ 0.88, 0.52, 0.05 ] ),
	stainedLeaf: stained( [ 0.09, 0.45, 0.13 ] ),
	stainedSea: stained( [ 0.04, 0.2, 0.62 ] ),
	stainedViolet: stained( [ 0.36, 0.09, 0.46 ] ),
} as const satisfies Materials;

/** Glass of old church windows. */
export const POTS = {
	potRuby: pot( [ 0.52, 0.012, 0.01 ], [ 0.62, 0.03, 0.018 ] ),
	potRose: pot( [ 0.66, 0.035, 0.02 ], [ 0.7, 0.06, 0.03 ] ),
	potBlue: pot( [ 0.04, 0.13, 0.5 ], [ 0.08, 0.2, 0.6 ] ),
	potNight: pot( [ 0.02, 0.07, 0.36 ], [ 0.05, 0.12, 0.45 ] ),
	potSky: pot( [ 0.09, 0.25, 0.6 ], [ 0.14, 0.32, 0.66 ] ),
	potGreen: pot( [ 0.05, 0.26, 0.1 ], [ 0.08, 0.32, 0.14 ] ),
	potOlive: pot( [ 0.17, 0.33, 0.08 ], [ 0.22, 0.38, 0.12 ] ),
	potGold: pot( [ 0.8, 0.44, 0.035 ], [ 0.8, 0.48, 0.07 ] ),
	potMurrey: pot( [ 0.3, 0.05, 0.15 ], [ 0.36, 0.08, 0.2 ] ),
	potBrown: pot( [ 0.4, 0.17, 0.05 ], [ 0.45, 0.2, 0.07 ] ),
	potFlesh: pot( [ 0.75, 0.53, 0.36 ], [ 0.76, 0.56, 0.4 ] ),
	potWhite: pot( [ 0.72, 0.77, 0.62 ], [ 0.72, 0.74, 0.6 ] ),
} as const satisfies Materials;
