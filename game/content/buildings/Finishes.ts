// What the faces of a house are finished with, by colours and by what the years have done: paint, bare metal, zinc,
// plastic, concrete out of a form, render and plaster, a plate of metal, a light behind a pane. Lists are written in
// these words, so that a colour is changed in one place.
import type { Carved, Colour, ThinSheet } from '../../../packages/render/making.ts';
import type { Look } from './Drawn.ts';
import { TONES, bright, enamelled, plainSkin } from './Making.ts';
import type { Spread } from './Skins.ts';
import type { Wear } from './Wear.ts';

export const EVEN = { face: {}, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.4, 0.39 ], share: 0 } } as const;
/** A skin of something: a sheet, a bar, a tube. */
export const sheeted = ( look: Look, more: Partial<ThinSheet> = {} ): ThinSheet => ( { ...EVEN, thick: 0, waves: [], fine: 0.0009, along: 0.005, ...look, ...more } );
/** What a plate starts from: no marks, no stains, a thin sheet of points; its rule says the rest. */
export const PLAIN: Carved[ 'skin' ] = { beds: [ [ 0.35, 0.34, 0.32 ] ], band: 40, differ: 0, drift: [ 0.3, 0 ], mottle: [], grime: { colour: [ 0.1, 0.09, 0.075 ], most: 0.3, from: 0.3 }, edge: 0.02, top: 0, coats: [], roughness: [ 0.85, 0.3 ] };
export const BARE: Omit<ThinSheet, 'surface'> = { thick: 0, waves: [], face: {}, torn: {}, marks: [], skin: PLAIN, fresh: { colour: [ 0.4, 0.39, 0.37 ], share: 0 }, fine: 0.0015 };
export const plastic = ( beds: Colour[], rough = 0.4 ): Look => ( { surface: 'plastic', skin: plainSkin( beds, { drift: [ 0.25, 0.03 ], mottle: [ [ 0.03, 0.015 ], [ 0.005, 0.015 ] ], grime: { colour: [ 0.17, 0.145, 0.11 ], most: 0.4, from: 0.16 }, roughness: [ rough, 0.2 ] } ) } );
const dimmed = ( [ r, g, b ]: Colour, k: number ): Colour => [ k * r, k * g, k * b ];
/** Render with paint on it: its colours, and those of the dirt that has run down it. */
export const rendered = ( beds: Colour[], dark: readonly [ Colour, Colour ] = [ [ 0.3, 0.28, 0.24 ], [ 0.22, 0.205, 0.175 ] ], much = 0.24 ): ThinSheet => sheeted( { surface: 'render', skin: plainSkin( beds, { differ: 0.02, drift: [ 0.3, 0.05 ], mottle: [ [ 0.06, 0.02 ], [ 0.012, 0.02 ] ], grime: { colour: dark[ 1 ], most: 0.45, from: 0.14 }, roughness: [ 0.88, 0.35 ], coats: [ { colour: dark, share: much, cover: 0.24, length: 0.022, streak: 26, gather: [ 0.4, 0.5 ], roughness: 0.92 }, { colour: [ dimmed( beds[ 0 ], 0.8 ), dimmed( beds[ 0 ], 0.7 ) ], share: 0.3, cover: 0.3, length: 0.2, roughness: 0.9 } ] } ) }, { thick: 0.07, fine: 0.0021, along: 0.0021, waves: [ { long: 0.5, wide: 0.4, high: 0.0016 }, { long: 0.09, wide: 0.08, high: 0.0004 } ], face: { grain: { length: 0.03, high: 0.00035, fall: 0.8, least: 0.004 } } } );
/** What shines by itself, by its colour: a sign's face, a tube, a lamp's shade. */
const lit = ( surface: string, c: Colour ): Look => ( { surface, skin: plainSkin( [ c ], { differ: 0, drift: [ 1, 0.03 ], mottle: [], grime: { colour: [ 0.2, 0.15, 0.1 ], most: 0.1, from: 0.3 }, roughness: [ 0.3, 0 ] } ) } );
export const boxLight = ( c: Colour ) => lit( 'lightBox', c ), tubeLight = ( c: Colour ) => lit( 'tubeLight', c ), lampLight = ( c: Colour ) => lit( 'lampLight', c );

/** A colour, and the same a little darker and lighter. */
export const about = ( c: Colour, k = 0.05 ): Colour[] => [ c, c.map( ( v ) => v * ( 1 - k ) ) as unknown as Colour, c.map( ( v ) => v * ( 1 + k ) ) as unknown as Colour ];
/** Paint on steel or on a folded sheet: whole, or `gone` with the rust under it. */
export const paint = ( c: Colour, gone = 0, rough = 0.42 ): Look => enamelled( about( c ), { gone, rough, flake: 0.02, length: 0.2, rubbed: 0.5 } );
export const COLOURS = {
	white: [ 0.72, 0.72, 0.69 ], cream: [ 0.66, 0.6, 0.47 ], grey: [ 0.3, 0.31, 0.31 ], dark: [ 0.045, 0.048, 0.052 ], black: [ 0.016, 0.016, 0.017 ], green: [ 0.05, 0.17, 0.1 ], blue: [ 0.05, 0.13, 0.3 ], red: [ 0.4, 0.045, 0.03 ], yellow: [ 0.62, 0.38, 0.03 ], brown: [ 0.1, 0.06, 0.04 ],
	teal: [ 0.08, 0.24, 0.24 ], sand: [ 0.5, 0.42, 0.31 ], pink: [ 0.55, 0.3, 0.26 ], ochre: [ 0.5, 0.32, 0.12 ], sky: [ 0.3, 0.45, 0.54 ], mint: [ 0.33, 0.5, 0.42 ], beige: [ 0.55, 0.49, 0.39 ], orange: [ 0.6, 0.2, 0.04 ],
} as const satisfies Record<string, Colour>;
export const ALLOY = bright( TONES.aluminium, { gone: 0, rough: 0.36 } ), OLD_ALLOY = bright( [ [ 0.5, 0.505, 0.505 ], [ 0.46, 0.465, 0.465 ], [ 0.54, 0.545, 0.545 ] ], { gone: 0, rough: 0.5 } ), BRONZED = bright( [ [ 0.075, 0.058, 0.044 ], [ 0.066, 0.051, 0.039 ], [ 0.086, 0.066, 0.05 ] ], { gone: 0, rough: 0.36 } ), INOX = bright( [ [ 0.56, 0.545, 0.52 ], [ 0.53, 0.515, 0.49 ], [ 0.59, 0.575, 0.55 ] ], { gone: 0, rough: 0.26 } );
/** Steel out of a bath of zinc: grey, dull, a little spotted. */
export const ZINC: Look = { ...bright( [ [ 0.36, 0.372, 0.38 ], [ 0.31, 0.322, 0.33 ], [ 0.41, 0.422, 0.43 ] ], { gone: 0, rough: 0.5 } ), surface: 'zinc' };
export const PVC = plastic( about( [ 0.74, 0.74, 0.72 ], 0.02 ), 0.3 ), RUBBER = plastic( about( [ 0.018, 0.018, 0.019 ] ), 0.62 );
/** Concrete out of a steel form, as a beam, a slab's edge or a stair has it: hardly a mark, darker where it stayed wet. */
export const CAST_GREY: Look = { surface: 'concrete', skin: { beds: about( [ 0.33, 0.322, 0.3 ], 0.12 ), band: 40, differ: 0.08, drift: [ 0.4, 0.16 ], mottle: [ [ 0.09, 0.1 ], [ 0.02, 0.06 ], [ 0.004, 0.05 ] ], grime: { colour: [ 0.12, 0.112, 0.096 ], most: 0.5, from: 0.15 }, edge: 0.05, top: 0, coats: [ { colour: [ [ 0.2, 0.193, 0.178 ], [ 0.15, 0.145, 0.133 ] ], share: 0.35, cover: 0.4, length: 0.12, roughness: 0.93 }, { colour: [ [ 0.46, 0.45, 0.425 ], [ 0.52, 0.51, 0.485 ] ], share: 0.25, cover: 0.35, length: 0.09, roughness: 0.94 } ], roughness: [ 0.88, 0.3 ] } };
/** The same stuff in another colour. */
export const dyed = ( look: Look, c: Colour ): Look => ( { ...look, skin: { ...look.skin, beds: about( c, 0.1 ), coats: look.skin.coats.map( ( o, k ) => ( { ...o, colour: [ c.map( ( v ) => v * ( k ? 1.35 : 0.6 ) ), c.map( ( v ) => v * ( k ? 1.5 : 0.45 ) ) ] as unknown as readonly [ Colour, Colour ] } ) ) } } );
export const CAST_WHITE = dyed( CAST_GREY, [ 0.6, 0.585, 0.545 ] ), CAST_DARK = dyed( CAST_GREY, [ 0.2, 0.195, 0.185 ] ), STONE_GREY = dyed( CAST_GREY, [ 0.42, 0.405, 0.375 ] ), REDDISH = dyed( CAST_GREY, [ 0.33, 0.12, 0.075 ] );

// ---- what covers a face from edge to edge

const LEVEL = { waves: [ { long: 0.7, wide: 0.6, high: 0.0012 }, { long: 0.12, wide: 0.12, high: 0.0003 } ] };
export const spread = ( name: string, look: ThinSheet, thick: number, more: Partial<Spread> = {} ): Spread => ( { as: 'spread', name, look: { ...look, ...LEVEL }, thick, cell: 0.012, ...more } );
/** Render of a colour. */
export const renderOf = ( c: Colour ): Spread => spread( 'render', rendered( about( c, 0.03 ) ), 0.015, { wear: { rain: 0.35 }, drips: 0.6, foot: 0.35 } );
/** Render, or masonry paint on concrete: with the years the rain draws dirt down it. */
export const RENDERS = ( ( of: Record<string, Colour> ) => Object.fromEntries( Object.entries( of ).map( ( [ k, c ] ) => [ k, renderOf( c ) ] ) ) as Record<keyof typeof COLOURS, Spread> )( COLOURS );
const washedOver = ( s: Spread, wear: Wear, drips: number, foot: number ): Spread => ( { ...s, wear, drips, foot } );
/** the same wall kept clean, and left alone for thirty years */
export const kept = ( s: Spread ): Spread => washedOver( s, { rain: 0.08 }, 0.15, 0.06 ), neglected = ( s: Spread ): Spread => washedOver( s, { rain: 0.8 }, 1, 0.7 );
/** Plaster in a room, with paint on it. */
export const PLASTER = spread( 'plaster', rendered( about( [ 0.62, 0.6, 0.55 ], 0.02 ) ), 0.012, { cell: 0.03 } ), GREY_FACE = spread( 'concrete face', sheeted( CAST_GREY ), 0.008, { wear: { rain: 0.4 }, drips: 0.8, foot: 0.4 } ), PALE_FACE = spread( 'concrete face', sheeted( STONE_GREY ), 0.008, { wear: { rain: 0.4 }, drips: 0.8, foot: 0.4 } ), WHITE_FACE = spread( 'concrete face', sheeted( CAST_WHITE ), 0.008, { wear: { rain: 0.25 }, drips: 0.6, foot: 0.3 } ), SCREED = spread( 'screed', sheeted( dyed( CAST_GREY, [ 0.36, 0.35, 0.325 ] ) ), 0.02, { cell: 0.02, wear: { worn: 0.4, dust: 0.3 } } );
/** A sheet of metal folded back at its edges, and one of board painted all over. */
export const plateSkin = ( look: Look, name = 'plate', more: Partial<Spread> = {} ): Spread => spread( name, sheeted( look ), 0.003, { cell: 0.03, ...more } );
