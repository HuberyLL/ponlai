// What the things people hold are made with, at the size of a hand: cords, tanned leather, ground stone, a blade from
// the forge, a potter's glaze, a joiner's small work. Each is a material of the catalogue with the traces of one craft
// on it, finer than on a building, since one looks at it from as near as one's own hand.
import type { Cane, Carved, Colour, ItemBand as Band, LaidRope, Stitches, ThinSheet, Timber } from '../../../packages/render/making.ts';
import { JOINER, THIN, bright, plainSkin } from '../buildings/Making.ts';
import { woodOf } from '../materials/index.ts';

type Skin = Carved[ 'skin' ];

/** A cord of plant fibre, laid of three strands; the thinner it is, the fewer yarns are in it. */
export const cord = ( thick: number, more: Partial<LaidRope> = {} ): LaidRope => ( {
	yarn: 'yarn', fibre: 'fibre', thick, strands: 3, pitch: 2.9, yarns: Math.max( 6, Math.round( 2100 * thick ) ), lay: 0.55, spun: 0.3, uneven: 0.4, fuzz: { per: 900, length: [ 0.001, 0.005 ], thick: 0.00006 }, frayed: 0.012, age: 0.25, motley: 0.35, fine: Math.max( 0.0005, 0.14 * thick ), columns: 3, ...more,
} );

/** Leather, tanned and oiled: smooth outside, darker where it is bent and where it is touched. */
const TANNED: Skin = plainSkin( [ [ 0.135, 0.056, 0.026 ], [ 0.105, 0.042, 0.02 ], [ 0.17, 0.074, 0.034 ] ], {
	differ: 0.12, drift: [ 0.09, 0.22 ], mottle: [ [ 0.022, 0.12 ], [ 0.005, 0.08 ] ], grime: { colour: [ 0.045, 0.022, 0.012 ], most: 0.6, from: 0.1 }, edge: 0.12,
	coats: [ { colour: [ [ 0.045, 0.02, 0.013 ], [ 0.028, 0.014, 0.01 ] ], share: 0.42, cover: 0.65, length: 0.055, roughness: 0.34 }, { colour: [ [ 0.22, 0.11, 0.055 ], [ 0.27, 0.145, 0.075 ] ], share: 0.12, cover: 0.45, length: 0.012, streak: 3, roughness: 0.7 } ], roughness: [ 0.4, 0.3 ],
} );
/** The same in another colour, a factor on each of its three. */
export const tinted = ( skin: Skin, [ r, g, b ]: Colour ): Skin => {

	const of = ( [ x, y, z ]: Colour ): Colour => [ x * r, y * g, z * b ];
	return { ...skin, beds: skin.beds.map( of ), coats: skin.coats.map( ( c ) => ( { ...c, colour: [ of( c.colour[ 0 ] ), of( c.colour[ 1 ] ) ] } ) ), grime: { ...skin.grime, colour: of( skin.grime.colour ) } };

};
export const leather = ( thick: number, more: Partial<ThinSheet> = {} ): ThinSheet => ( {
	...THIN, surface: 'leather', thick, skin: TANNED, face: { grain: { length: 0.006, high: 0.00005, fall: 0.8, least: 0.0012 } }, waves: [ { long: 0.06, wide: 0.05, high: 0.0007 }, { long: 0.014, wide: 0.014, high: 0.00022 } ], fresh: { colour: [ 0.34, 0.2, 0.11 ], share: 0.4 }, fine: 0.0018, ...more,
} );
/** A strap cut from it. */
export const strap = ( wide: number, thick: number, more: Partial<Band> = {} ): Band => ( { ...leather( thick ), waves: [ { long: 0.05, wide: 0.05, high: 0.0003 } ], wide, r: 0.4 * thick, fine: Math.max( 0.0006, 0.4 * thick ), ...more } );

/** Thread of flax drawn through wax, as a saddler sews with. */
export const waxed = ( thick: number, every: number, more: Partial<Stitches> = {} ): Stitches => ( { thread: 'thread', colour: [ 0.52, 0.41, 0.26 ], thick, every, shows: 0.92, stray: 0.0002, sinks: 0.35 * thick, ...more } );

/** Small work of a joiner: planed, its edges broken with one stroke, of a slow tree. */
export const joined = ( name: Parameters<typeof woodOf>[ 0 ], more: Partial<Timber> = {} ): Timber => ( {
	...JOINER, ...woodOf( name ), stem: { ...JOINER.stem, year: 0.0017, knots: { per: 0.6, radius: [ 0.003, 0.008 ], slope: [ 0.15, 0.5 ] } }, ends: { kind: 'sawn', every: 0.0011, deep: 0.00004, lean: 0.1 }, edge: [ 0.0006, 0.0016 ], checks: { per: 1, long: [ 0.02, 0.12 ], wide: [ 0.0002, 0.0007 ], deep: [ 0.05, 0.25 ] }, bowed: 0.0003, wound: 0, fine: [ 0.0016, 0.0009 ], ...more,
} );

/** A hard green stone, pecked to its form and then ground on a wet slab: dull where it was pecked, smooth and dark where it was ground. */
export const GROUND_STONE: Omit<Carved, 'form'> = {
	surface: 'bluestone', edge: 0.0008, wears: 0.03, fine: 0.0008, warped: { length: 0.05, high: 0.0008 },
	face: { grain: { length: 0.03, high: 0.00016, fall: 0.8, least: 0.001 }, flutes: undefined },
	torn: { dishes: [ { size: 0.0045, deep: 0.00035, worn: 1 } ], grain: { length: 0.008, high: 0.0004, fall: 0.6, least: 0.0008 } }, marks: [],
	skin: { beds: [ [ 0.125, 0.135, 0.118 ], [ 0.1, 0.112, 0.098 ], [ 0.15, 0.156, 0.136 ] ], band: 0.03, differ: 0.12, drift: [ 0.05, 0.18 ], mottle: [ [ 0.007, 0.14 ], [ 0.0016, 0.2 ] ], grime: { colour: [ 0.06, 0.05, 0.036 ], most: 0.6, from: 0.1 }, edge: 0.14, top: 0, coats: [ { colour: [ [ 0.17, 0.125, 0.07 ], [ 0.12, 0.085, 0.05 ] ], share: 0.18, cover: 0.45, length: 0.02, roughness: 0.9 } ], roughness: [ 0.82, 0.3 ] },
	fresh: { colour: [ 0.16, 0.17, 0.15 ], share: 0.3 },
	layers: [ { thick: 0.00002, off: { share: 0.05, flake: 0.004, length: 0.03, ragged: 0.8, rubbed: - 0.4 }, skin: { beds: [ [ 0.042, 0.054, 0.046 ], [ 0.032, 0.042, 0.037 ], [ 0.058, 0.07, 0.058 ] ], band: 0.018, differ: 0.12, drift: [ 0.03, 0.25 ], mottle: [ [ 0.004, 0.25 ], [ 0.0012, 0.2 ] ], grime: { colour: [ 0.03, 0.03, 0.026 ], most: 0.4, from: 0.14 }, edge: 0.08, top: 0, coats: [], roughness: [ 0.34, 0.3 ] } } ],
};

/** Steel as it came from the smith: black where it is as the hammer left it, bright where it was ground. The black is what lies under the bright coat, which is only where the stone has been. */
export const FORGED: Omit<Carved, 'form'> = {
	...bright( [ [ 0.47, 0.465, 0.455 ], [ 0.43, 0.425, 0.415 ], [ 0.51, 0.505, 0.5 ] ], { gone: 0.015, flake: 0.003, length: 0.05, rough: 0.27, under: { beds: [ [ 0.052, 0.048, 0.047 ], [ 0.07, 0.062, 0.058 ], [ 0.04, 0.038, 0.039 ] ], band: 40, differ: 0.1, drift: [ 0.04, 0.16 ], mottle: [ [ 0.009, 0.14 ], [ 0.003, 0.12 ] ], grime: { colour: [ 0.025, 0.018, 0.014 ], most: 0.5, from: 0.14 }, edge: 0.18, top: 0, coats: [ { colour: [ [ 0.12, 0.065, 0.04 ], [ 0.085, 0.05, 0.034 ] ], share: 0.12, cover: 0.45, length: 0.012, roughness: 0.85 } ], roughness: [ 0.48, 0.35 ] } } ),
	face: { grain: { length: 0.02, high: 0.00003, fall: 0.8, least: 0.001 } }, torn: { dishes: [ { size: 0.011, deep: 0.00022, worn: 1 } ], grain: { length: 0.006, high: 0.00008, fall: 0.7, least: 0.0008 } }, marks: [], fresh: { colour: [ 0.1, 0.09, 0.085 ], share: 0 }, edge: 0.0003, wears: 0.03, fine: 0.0005,
};

/** Osier, peeled and dried: the shoots of one year, smooth, from cream to tan. */
export const OSIER: Cane = { surface: 'cane', radius: [ 0.0018, 0.0026 ], oval: 0.05, joints: { every: [ 0.05, 0.14 ], high: 0.00008 }, skin: { share: 0.93, long: 0.12, wide: 0.002, thick: 0.00006 }, wood: [ 0.02, 0.12 ], bark: [ 0.04, 0.27 ], fine: 0.0016, columns: 12 };
