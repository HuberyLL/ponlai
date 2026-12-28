// What the works of those who cultivate the breath of heaven and earth have besides old China's: jade, stones that hold
// that breath, bronze gone dark with gold let into it, and signs that shine. Houses and the things held in a hand are
// made with the same.
import type { Carved, Carving, Colour, DrawnStroke as Stroke, Form } from '../../../../packages/render/making.ts';
import { CAST, LEAF_GOLD, TARNISH, plainSkin } from '../Making.ts';
import { STONES } from '../china/Stones.ts';

export type Look = Omit<Carved, 'form'>;
export type Phase = 'metal' | 'wood' | 'water' | 'fire' | 'earth';
export const PHASES = [ 'wood', 'fire', 'earth', 'metal', 'water' ] as const satisfies readonly Phase[];

/** Jade by its colours: the green of young leaves, of spinach, of the sea; mutton fat; ink. */
export const TINTS = {
	leaf: [ [ 0.15, 0.33, 0.15 ], [ 0.22, 0.4, 0.2 ], [ 0.1, 0.26, 0.11 ] ],
	spinach: [ [ 0.04, 0.115, 0.055 ], [ 0.06, 0.15, 0.075 ], [ 0.028, 0.08, 0.042 ] ],
	sea: [ [ 0.19, 0.38, 0.3 ], [ 0.27, 0.46, 0.36 ], [ 0.13, 0.3, 0.24 ] ],
	fat: [ [ 0.7, 0.64, 0.48 ], [ 0.63, 0.57, 0.41 ], [ 0.76, 0.71, 0.57 ] ],
	ink: [ [ 0.02, 0.026, 0.023 ], [ 0.03, 0.038, 0.033 ], [ 0.013, 0.017, 0.016 ] ],
} as const satisfies Record<string, readonly Colour[]>;

const POLISHED = { torn: {}, marks: [], warped: { length: 0.06, high: 0.0002 }, edge: 0.0011, wears: 0.02, fresh: { colour: [ 0.6, 0.62, 0.55 ], share: 0 } } as const satisfies Partial<Look>;

/** Jade, cut with sand and rubbed until it shines. `rust`: how much of it has the brown skin a pebble got in the river. */
export const jade = ( tint: keyof typeof TINTS, { rust = 0.06, fine = 0.0007, outdoors = false }: { rust?: number; fine?: number; outdoors?: boolean } = {} ): Look => {

	const clouds = plainSkin( [ ...TINTS[ tint ] ], {
		band: 0.05, differ: 0.07, drift: [ 0.05, 0.22 ], mottle: [ [ 0.018, 0.2 ], [ 0.005, 0.12 ], [ 0.0014, 0.05 ] ], grime: { colour: [ 0.09, 0.07, 0.04 ], most: 0.5, from: 0.12 }, edge: 0.05,
		coats: [ { colour: [ TINTS[ tint ][ 1 ].map( ( c ) => Math.min( 0.85, 1.5 * c ) ) as unknown as Colour, TINTS[ tint ][ 1 ].map( ( c ) => Math.min( 0.88, 1.8 * c ) ) as unknown as Colour ], share: 0.22, cover: 0.45, length: 0.03, streak: 2.5, roughness: 0.12 }, { colour: [ [ 0.3, 0.14, 0.05 ], [ 0.42, 0.22, 0.08 ] ], share: rust, cover: 0.65, length: 0.035, gather: [ 0.05, 0.4 ], roughness: 0.16 } ],
		roughness: outdoors ? [ 0.36, 0.2 ] : [ 0.13, 0.06 ],
	} );
	return { ...POLISHED, surface: outdoors ? 'outdoorJade' : tint === 'fat' ? 'whiteJade' : 'jade', skin: clouds, face: { grain: { length: 0.03, high: 0.00004, fall: 0.8, least: 0.002 } }, layers: [ { thick: 0.00001, skin: clouds, off: { share: outdoors ? 0.12 : 0, flake: 0.02, length: 0.08, rubbed: - 0.3 } } ], fine };

};

/** The five stones, each of the colour its breath has: clear, and lit from within. */
const GLOW: Readonly<Record<Phase, readonly [ Colour, Colour ]>> = {
	metal: [ [ 0.86, 0.72, 0.42 ], [ 0.95, 0.86, 0.62 ] ], wood: [ [ 0.1, 0.62, 0.2 ], [ 0.28, 0.8, 0.36 ] ], water: [ [ 0.06, 0.34, 0.8 ], [ 0.2, 0.56, 0.92 ] ], fire: [ [ 0.86, 0.12, 0.035 ], [ 0.95, 0.3, 0.09 ] ], earth: [ [ 0.62, 0.32, 0.08 ], [ 0.76, 0.47, 0.17 ] ],
};
export const crystal = ( phase: Phase, { lit = true, big = false, fine = 0.0006 }: { lit?: boolean; /** as thick as an arm: its colour is even, and only the light in it changes */ big?: boolean; fine?: number } = {} ): Look => {

	const skin = plainSkin( [ GLOW[ phase ][ 0 ], GLOW[ phase ][ 1 ] ], { ...big ? { band: 40, differ: 0.04, drift: [ 0.4, 0.1 ], mottle: [] } : { band: 0.03, differ: 0.05, drift: [ 0.03, 0.14 ], mottle: [ [ 0.008, 0.08 ] ] }, grime: { colour: [ 0.3, 0.24, 0.16 ], most: 0.2, from: 0.2 }, edge: 0.04, roughness: [ 0.08, 0.04 ] } );
	return { ...POLISHED, surface: big ? 'veinCrystal' : lit ? 'litCrystal' : 'crystal', skin, face: { grain: { length: 0.012, high: 0.00005, fall: 0.6, least: 0.001 } }, warped: undefined, edge: 0.00035, chips: { per: 5, deep: [ 0.0003, 0.0016 ], long: [ 2, 5 ] }, layers: [ { thick: 0.00001, skin, off: { share: 0, flake: 0.01, length: 0.05 } } ], fine };

};
/** Light in a groove: the colour of the breath that runs in it. */
export const LIT: Readonly<Record<Phase | 'pale', Colour>> = { metal: [ 0.95, 0.78, 0.4 ], wood: [ 0.25, 0.9, 0.42 ], water: [ 0.16, 0.6, 1 ], fire: [ 1, 0.26, 0.06 ], earth: [ 0.95, 0.55, 0.14 ], pale: [ 0.55, 0.9, 0.86 ] };

/** Bronze a thousand years old, dark and smooth from hands, green where it lay in the ground and nobody has rubbed it since. Where a carving on it is painted with gold, gold wire was hammered into the cut and ground flush. */
const VERDIGRIS: Look[ 'skin' ] = { ...TARNISH, beds: [ [ 0.07, 0.14, 0.105 ], [ 0.1, 0.19, 0.145 ], [ 0.05, 0.095, 0.075 ] ], mottle: [ [ 0.012, 0.2 ], [ 0.003, 0.2 ] ], coats: [ { colour: [ [ 0.16, 0.3, 0.23 ], [ 0.2, 0.34, 0.27 ] ], share: 0.3, cover: 0.6, length: 0.012, roughness: 0.95 } ], roughness: [ 0.86, 0.3 ] };
export const OLD_BRONZE: Look = {
	...CAST, surface: 'gilt', edge: 0.0011, skin: VERDIGRIS,
	layers: [ { thick: 0.00005, off: { share: 0.16, flake: 0.008, length: 0.06, ragged: 0.9, rubbed: - 0.5 }, skin: { ...TARNISH, beds: [ [ 0.075, 0.056, 0.038 ], [ 0.1, 0.073, 0.047 ], [ 0.055, 0.043, 0.032 ] ], mottle: [ [ 0.014, 0.18 ], [ 0.004, 0.14 ] ], coats: [ { colour: [ [ 0.16, 0.1, 0.055 ], [ 0.21, 0.135, 0.07 ] ], share: 0.22, cover: 0.5, length: 0.03, roughness: 0.34 } ], roughness: [ 0.38, 0.26 ] } } ],
};
/** The same cast as high as a man and stood in a court for a few hundred years: dull and brown, the dust of the court in all that lies deep, a breath of green where the rain runs down. */
const RAINED: Look[ 'skin' ] = { ...TARNISH, beds: [ [ 0.27, 0.235, 0.185 ], [ 0.31, 0.27, 0.215 ], [ 0.225, 0.2, 0.165 ] ], band: 0.7, differ: 0.05, drift: [ 0.6, 0.16 ], mottle: [ [ 0.09, 0.1 ], [ 0.02, 0.07 ], [ 0.005, 0.06 ] ], coats: [ { colour: [ [ 0.22, 0.27, 0.225 ], [ 0.26, 0.31, 0.26 ] ], share: 0.3, cover: 0.45, length: 0.25, roughness: 0.8 } ], roughness: [ 0.6, 0.16 ] };
export const GREAT_BRONZE: Look = { ...OLD_BRONZE, surface: 'courtBronze', skin: { ...RAINED, beds: [ [ 0.13, 0.155, 0.125 ], [ 0.15, 0.175, 0.14 ], [ 0.11, 0.13, 0.105 ] ], roughness: [ 0.85, 0.1 ] }, layers: [ { thick: 0.00005, off: { share: 0.08, flake: 0.02, length: 0.3, ragged: 0.8, rubbed: - 0.9 }, skin: RAINED } ] };
/** Bronze that somebody still rubs, or that hangs where no rain comes: brown gold on what stands out, dark in what lies deep. */
export const WARM_BRONZE: Look = { ...OLD_BRONZE, surface: 'courtBronze', skin: { ...RAINED, beds: [ [ 0.16, 0.12, 0.075 ], [ 0.19, 0.145, 0.09 ] ], roughness: [ 0.7, 0.1 ] }, layers: [ { thick: 0.00005, off: { share: 0.14, flake: 0.02, length: 0.3, ragged: 0.8, rubbed: - 0.6 }, skin: { ...RAINED, beds: [ [ 0.47, 0.32, 0.15 ], [ 0.54, 0.375, 0.18 ], [ 0.4, 0.27, 0.13 ] ], roughness: [ 0.42, 0.14 ] } } ] };
export const GOLD: Colour = [ 0.88, 0.56, 0.2 ];
/** Strokes on it that are gold: level with the bronze round them. */
export const wire = ( on: Carving[ 'on' ], of: readonly Stroke[], more: Partial<Carving> = {} ): Carving => ( { on, of: of.map( ( s ) => ( { ...s, high: 0.00005, cut: true, paint: [ [ 0, 1 ] ] as const } ) ), paints: [ { colour: GOLD, gold: true } ], ground: 'bare', ...more } );

/** What a carving's grooves would be filled with, as a thing by itself: its strokes, so thick, a little narrower than the grooves. */
const drawnFrom = ( strokes: readonly Stroke[], thick: number ): { form: Form } => ( { form: { kind: 'pierced', of: strokes.map( ( s ) => ( { ...s, cut: undefined, high: 0, wide: s.wide === undefined ? undefined : typeof s.wide === 'number' ? 0.92 * s.wide : s.wide.map( ( w ) => 0.92 * w ) } ) ), thick } } );
/** What lies in the grooves of a carving and shines: the same strokes, cut out of light. It goes a little below the face. */
export const litIn = ( strokes: readonly Stroke[], thick: number, light: keyof typeof LIT, fine = 0.0009 ): Carved => ( {
	surface: 'litScript', ...drawnFrom( strokes, thick ), edge: 0.0002, wears: 0.02, face: {}, torn: {}, marks: [], fresh: { colour: LIT[ light ], share: 0 }, skin: plainSkin( [ LIT[ light ] ], { differ: 0, drift: [ 0.2, 0.2 ], mottle: [ [ 0.03, 0.25 ] ], grime: { colour: LIT[ light ], most: 0 }, roughness: [ 0.4, 0.1 ] } ), fine,
} );

// ---- stone, as the works of a sect are cut from it
const { form: _cheek, ...HEWN } = STONES.cheek, stone = ( skin: Look[ 'skin' ], more: Partial<Look> = {} ): Look => ( { ...HEWN, skin, layers: undefined, fine: 0.004, ...more } );
/** White marble; the grey stone of the hills; one almost black, that is brought from far and taken for what has to hold the breath. */
export const PALE: Look = { ...stone( STONES.sill.skin ), surface: STONES.sill.surface }, GREY: Look = stone( HEWN.skin ), DARK: Look = { ...stone( { ...HEWN.skin, beds: [ [ 0.062, 0.068, 0.076 ], [ 0.078, 0.084, 0.092 ], [ 0.05, 0.055, 0.062 ] ], coats: [ { colour: [ [ 0.115, 0.125, 0.13 ], [ 0.15, 0.155, 0.155 ] ], share: 0.22, cover: 0.5, length: 0.09, roughness: 0.8 } ], roughness: [ 0.62, 0.24 ] } ), surface: 'blackStone' };
/** The living rock of a cliff, and the same where a pick has gone over it. */
export const ROCK: Look = stone( { ...HEWN.skin, beds: [ [ 0.25, 0.235, 0.21 ], [ 0.3, 0.28, 0.25 ], [ 0.2, 0.19, 0.175 ], [ 0.34, 0.31, 0.265 ] ], band: 0.6, drift: [ 0.9, 0.16 ] }, { edge: 0.05, fine: 0.03, marks: [], warped: { length: 0.9, high: 0.07 }, chips: { per: 1.2, deep: [ 0.02, 0.14 ], long: [ 2, 6 ] } } );
/** What is let into the grooves of a carving and lies flush: gold, cinnabar. */
export const letIn = ( strokes: readonly Stroke[], thick: number, look: 'gold' | 'cinnabar', fine = 0.0012 ): Carved => ( {
	...( look === 'gold' ? { ...OLD_BRONZE, layers: [ { thick: 0.00005, off: { share: 0.05, flake: 0.02, length: 0.1, rubbed: - 0.3 }, skin: LEAF_GOLD } ] } : { ...DARK, surface: 'lacquer', layers: undefined, skin: plainSkin( [ [ 0.46, 0.05, 0.026 ], [ 0.38, 0.04, 0.022 ], [ 0.54, 0.07, 0.034 ] ], { roughness: [ 0.62, 0.2 ] } ) } ) as Look,
	...drawnFrom( strokes, thick ), marks: [], chips: undefined, edge: 0.0003, fine,
} );
/** What is all light: the heart of a furnace, the vein of a stone. */
export const glow = ( light: keyof typeof LIT, fine = 0.006 ): Look => { const { form: _form, ...look } = litIn( [], 0, light, fine ); return look; };
