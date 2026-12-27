// What works in space and the yards on earth that serve them are of: white and grey paint on aluminium, cloth woven
// of glass, foil with gold or silver on it, dark cells under glass, steel under oil paint or rust, loose earth of the
// moon and of a red planet, concrete burnt by engines.
//
// A thing that is made of several of these does not name them; it asks for a role, the "body", the "signal", the
// "metal" of its place. A list says what that is there, so the same hatch is white in orbit, grey with dust on the
// moon and red under salt on a rig.
import type { Colour } from '../../../../packages/render/making.ts';
import type { Look } from '../Drawn.ts';
import { bright, enamelled, plainSkin } from '../Making.ts';
import type { Wear } from '../Wear.ts';
import { COLOURS, INOX, OLD_ALLOY, RUBBER, ZINC, paint } from '../city/Looks.ts';
import { boxLight, lampLight } from '../dense/Stuffs.ts';

const about = ( c: Colour, k = 0.05 ): Colour[] => [ c, c.map( ( v ) => v * ( 1 - k ) ) as unknown as Colour, c.map( ( v ) => Math.min( 0.95, v * ( 1 + k ) ) ) as unknown as Colour ];
const foil = ( c: Colour, rough: number, k = 0.12 ): Look => ( { ...bright( about( c, k ), { gone: 0, rough } ), surface: 'gilt' } );
export const FOILS = { gold: foil( [ 0.86, 0.5, 0.13 ], 0.24 ), amber: foil( [ 0.62, 0.29, 0.07 ], 0.27, 0.2 ), silver: foil( [ 0.8, 0.8, 0.79 ], 0.22 ), black: foil( [ 0.05, 0.05, 0.052 ], 0.42 ), copper: foil( [ 0.66, 0.36, 0.2 ], 0.3 ) } as const satisfies Record<string, Look>;
/** A thing woven, or painted so dull that it looks it. */
const dull = ( c: Colour, rough = 0.85 ): Look => ( { surface: 'canvas', skin: plainSkin( about( c, 0.04 ), { roughness: [ rough, 0.1 ], grime: { colour: [ 0.3, 0.26, 0.2 ], most: 0.3, from: 0.25 } } ) } );
export const WOVEN = { white: dull( [ 0.76, 0.75, 0.71 ] ), old: dull( [ 0.66, 0.61, 0.5 ] ), grey: dull( [ 0.36, 0.36, 0.35 ] ), green: dull( [ 0.2, 0.25, 0.19 ] ), orange: dull( [ 0.62, 0.21, 0.04 ] ), sand: dull( [ 0.5, 0.36, 0.22 ] ) } as const satisfies Record<string, Look>;
/** Coats on metal, by where they are. */
export const COATS = {
	white: paint( [ 0.78, 0.78, 0.75 ], 0, 0.5 ), offwhite: paint( [ 0.66, 0.655, 0.62 ], 0, 0.55 ), grey: paint( [ 0.33, 0.34, 0.34 ], 0, 0.55 ), dark: paint( [ 0.06, 0.063, 0.066 ], 0, 0.5 ), black: paint( [ 0.018, 0.018, 0.02 ], 0, 0.55 ), green: paint( [ 0.17, 0.24, 0.18 ], 0, 0.55 ), orange: paint( [ 0.6, 0.17, 0.03 ], 0, 0.45 ), red: paint( [ 0.42, 0.04, 0.025 ], 0.01, 0.45 ), blue: paint( [ 0.035, 0.12, 0.33 ], 0, 0.42 ), yellow: paint( [ 0.68, 0.4, 0.02 ], 0.01, 0.45 ), sand: paint( [ 0.55, 0.42, 0.29 ], 0, 0.6 ), tankorange: { surface: 'canvas', skin: plainSkin( about( [ 0.44, 0.17, 0.05 ], 0.12 ), { roughness: [ 0.9, 0.1 ] } ) } as Look,
	leaf: { surface: 'cement', skin: plainSkin( about( [ 0.07, 0.13, 0.03 ], 0.4 ), { roughness: [ 0.95, 0.05 ] } ) } as Look,
	/** of machines one must not walk into */
	pipegreen: paint( [ 0.08, 0.27, 0.2 ], 0, 0.45 ), lime: paint( [ 0.42, 0.55, 0.04 ], 0.01, 0.4 ), rocketgrey: paint( [ 0.17, 0.185, 0.165 ], 0, 0.5 ),
	terracotta: paint( [ 0.47, 0.2, 0.11 ], 0, 0.7 ), straw: paint( [ 0.72, 0.58, 0.33 ], 0, 0.7 ),
	bleached: paint( [ 0.58, 0.36, 0.22 ], 0.02, 0.75 ),
	/** what metal is given before its paint */
	primer: paint( [ 0.36, 0.42, 0.2 ], 0, 0.6 ),
	lawn: { surface: 'cement', skin: plainSkin( about( [ 0.12, 0.155, 0.055 ], 0.3 ), { roughness: [ 0.95, 0.05 ] } ) } as Look, water: paint( [ 0.022, 0.05, 0.045 ], 0, 0.06 ), daylight: paint( [ 0.62, 0.74, 0.84 ], 0, 0.3 ), mirror: bright( about( [ 0.72, 0.75, 0.78 ], 0.03 ), { gone: 0, rough: 0.12 } ),
	/** steel of a tower in the salt of a coast */
	tower: paint( [ 0.32, 0.325, 0.32 ], 0.05, 0.55 ), towerred: paint( [ 0.33, 0.055, 0.03 ], 0.05, 0.55 ), rust: paint( [ 0.17, 0.085, 0.05 ], 0.3, 0.7 ), rigyellow: paint( [ 0.62, 0.34, 0.02 ], 0.05, 0.5 ), rigred: paint( [ 0.4, 0.055, 0.025 ], 0.06, 0.5 ),
} as const satisfies Record<string, Look>;
export const VISOR = foil( [ 0.78, 0.46, 0.13 ], 0.09, 0.02 ), BLUE_CELL = enamelled( [ [ 0.012, 0.018, 0.06 ], [ 0.009, 0.013, 0.045 ], [ 0.018, 0.024, 0.075 ], [ 0.014, 0.014, 0.05 ] ], { gone: 0, rough: 0.14 } ), DARK_CELL = enamelled( [ [ 0.014, 0.014, 0.02 ], [ 0.018, 0.017, 0.022 ] ], { gone: 0, rough: 0.16 } ), DARK_GLASS = enamelled( [ [ 0.01, 0.013, 0.018 ] ], { gone: 0, rough: 0.06 } ), GOLD_BACK = enamelled( about( [ 0.33, 0.17, 0.05 ], 0.1 ), { gone: 0, rough: 0.35 } );
/** panes one sees through */
export const CLEAR: Look = { ...enamelled( [ [ 0.8, 0.82, 0.82 ] ], { gone: 0, rough: 0.05 } ), surface: 'windowpane' };
/** Dust of a world without air: grey as cement, and the red of one with a little. */
const earth = ( c: Colour, k: number ): Look => ( { surface: 'cement', skin: plainSkin( about( c, k ), { roughness: [ 0.96, 0.04 ], mottle: [ [ 0.3, 0.08 ], [ 0.05, 0.07 ], [ 0.012, 0.06 ] ] } ) } );
export const EARTHS = { moon: earth( [ 0.155, 0.15, 0.142 ], 0.1 ), moonprinted: earth( [ 0.21, 0.205, 0.195 ], 0.06 ), mars: earth( [ 0.37, 0.19, 0.1 ], 0.12 ), marsprinted: earth( [ 0.42, 0.23, 0.13 ], 0.08 ), scorched: earth( [ 0.11, 0.1, 0.09 ], 0.25 ), concrete: earth( [ 0.34, 0.33, 0.305 ], 0.1 ), gravel: earth( [ 0.42, 0.36, 0.27 ], 0.12 ), peat: earth( [ 0.05, 0.035, 0.024 ], 0.3 ) } as const satisfies Record<string, Look>;
export const DUSTS = { moon: [ 0.15, 0.145, 0.137 ], mars: [ 0.4, 0.21, 0.115 ] } as const;

/** What a thing asks for by its role. */
export interface Palette {
	/** most of it; a second paint beside that; what is dark; bare metal, and polished; its cover of foil or cloth */
	body: Look;
	second: Look;
	dark: Look;
	metal: Look;
	bright: Look;
	cover: Look;
	/** the one colour of its place that says: here, take care */
	signal: Look;
	glass: Look;
	rubber: Look;
	cells: Look;
	back: Look;
	lamp: Look;
	lit: Look;
	wear?: Wear;
}
const PLAIN: Palette = { body: COATS.white, second: COATS.grey, dark: COATS.dark, metal: OLD_ALLOY, bright: INOX, cover: WOVEN.white, signal: COATS.orange, glass: DARK_GLASS, rubber: RUBBER, cells: BLUE_CELL, back: GOLD_BACK, lamp: lampLight( [ 1, 0.93, 0.8 ] ), lit: boxLight( [ 1, 0.86, 0.62 ] ) };
export const paletteOf = ( more: Partial<Palette> = {} ): Palette => ( { ...PLAIN, ...more } );
export { COLOURS, INOX, OLD_ALLOY, RUBBER, ZINC };
