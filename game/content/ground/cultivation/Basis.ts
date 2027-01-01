// What the grounds of the cultivation world have in common: a skin and a grain that a kind only names its differences from.
import type { GroundNumbers, SurfaceNumbers } from '../../../../packages/render/ground.ts';

export type Skin = GroundNumbers[ 'skin' ];
export type Coat = Skin[ 'coats' ][ number ];
export type Grain = GroundNumbers[ 'grain' ];
export type Colour = Skin[ 'beds' ][ number ];

/** A colour so many times as light. */
export const lit = ( [ r, g, b ]: Colour, k: number ): Colour => [ r * k, g * k, b * k ];

/** An earth's skin: its own colours, lighter and darker over every length, and dark in what is low. */
export const earthy = ( beds: Skin[ 'beds' ], more: Partial<Skin> = {} ): Skin => ( {
	beds, band: 0.3, differ: 0, drift: [ 1.9, 0.22 ], mottle: [ [ 0.6, 0.1 ], [ 0.17, 0.12 ], [ 0.06, 0.14 ], [ 0.018, 0.12 ] ],
	grime: { colour: lit( beds[ 0 ], 0.32 ), most: 0.8 }, edge: 0.1, top: 0, coats: [], roughness: [ 0.93, 0.5 ], ...more,
} );

/** The skin of stone that was cut and laid: each piece of a colour of its own, worn paler on its face and dirty at its rim. */
export const cut = ( beds: Skin[ 'beds' ], more: Partial<Skin> = {} ): Skin => ( {
	beds, band: 0.6, differ: 0.2, drift: [ 0.7, 0.1 ], mottle: [ [ 0.2, 0.05 ], [ 0.02, 0.07 ], [ 0.009, 0.12 ] ],
	grime: { colour: [ 0.07, 0.062, 0.045 ], most: 0.6, from: 0.12 }, edge: 0.12, top: 0, coats: [], roughness: [ 0.78, 0.3 ], ...more,
} );

/** Crumbs of leaf and bark that have blown into every dent. */
export const CRUMBS: Coat = { colour: [ [ 0.17, 0.11, 0.055 ], [ 0.09, 0.062, 0.035 ] ], share: 0.24, cover: 0.8, length: 0.013, gather: [ 0.35, 0.8 ], hollow: 0.5, roughness: 0.9 };
/** The dull green that comes over whatever stays damp, and the dust and earth that feet and rain carry over what is laid. */
export const GREEN: Coat = { colour: [ [ 0.13, 0.135, 0.062 ], [ 0.075, 0.09, 0.032 ] ], share: 0.3, cover: 0.55, length: 0.13, sharp: 2, gather: [ 1.4, 0.7 ], hollow: 1.5, roughness: 0.9 };
/** What grows black and green on a face that stands: the rain runs down it and no foot rubs it off. */
export const SEEP: Coat = { colour: [ [ 0.062, 0.072, 0.032 ], [ 0.034, 0.04, 0.02 ] ], share: 0.62, cover: 0.8, length: 0.12, sharp: 1.5, gather: [ 0.9, 0.6 ], up: - 1.2, hollow: 0.8, roughness: 0.88 };
export const DUST: Coat = { colour: [ [ 0.24, 0.195, 0.135 ], [ 0.19, 0.15, 0.1 ] ], share: 0.3, cover: 0.45, length: 0.3, gather: [ 1.6, 0.7 ], hollow: 1.1, roughness: 0.93 };

/** Crumbling earth close by. */
export const CRUMBLY: Grain = {
	side: 0.24, texels: 1024, rough: { length: 0.035, high: 0.0026, fall: 0.72 },
	grains: [ { size: 0.0016, high: 0.0004, differ: 0.14, share: 0.7 }, { size: 0.0055, high: 0.0017, differ: 0.45, share: 0.24 } ], pits: [], shade: 0.5, stain: 0.2,
};
/** Sand close by. */
export const SANDY: Grain = {
	side: 0.24, texels: 1024, rough: { length: 0.024, high: 0.0011, fall: 0.75 },
	grains: [ { size: 0.0013, high: 0.0005, differ: 0.55, share: 0.95 }, { size: 0.0034, high: 0.0013, differ: 0.6, share: 0.2 }, { size: 0.0065, high: 0.002, differ: 0.6, share: 0.05 } ], pits: [], shade: 0.16, stain: 0.04,
};
/** Hewn stone close by: the marks of the tool worn nearly even, fine specks, small holes. */
export const HEWN: Grain = {
	side: 0.3, texels: 1024, rough: { length: 0.03, high: 0.001, fall: 0.78 },
	grains: [ { size: 0.0016, high: 0.00016, differ: 0.24, share: 0.85 }, { size: 0.005, high: 0.0002, differ: 0.14, share: 0.4 } ],
	pits: [ { every: 0.014, radius: [ 0.0006, 0.0026 ], deep: 0.5, share: 0.3 } ], shade: 0.42, stain: 0.05,
};

/** Loose ground without what a kind has of its own. */
export const LOOSE: Pick<SurfaceNumbers, 'lies' | 'thick' | 'apron' | 'tread' | 'swell' | 'grain'> = { lies: null, thick: 0.045, apron: [ 0.4, 0.3 ], tread: [ 0.03, 0.03 ], swell: [ [ 2.2, 0.04 ] ], grain: CRUMBLY };
/** Laid ground: even, and as high at its edge as in its middle. */
export const LAID: Pick<SurfaceNumbers, 'lies' | 'thick' | 'apron' | 'tread' | 'swell' | 'grain'> = { lies: null, thick: 0.05, apron: [ 0.1, 0.1 ], tread: [ 0, 0 ], swell: [ [ 3.6, 0.014 ] ], grain: HEWN };
