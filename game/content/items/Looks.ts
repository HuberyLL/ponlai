// What the things people hold are made with, at the size of a hand: cords, tanned leather, ground stone, a blade from
// the forge, a potter's glaze, a joiner's small work. Each is a material of the catalogue with the traces of one craft
// on it, finer than on a building, since one looks at it from as near as one's own hand.
import type { Cane, Carved, Colour, DrawnStroke as Stroke, HeldItem as Item, ItemBand as Band, LaidRope, MadeVec as Vec, Stitches, ThinSheet, Timber, Traced, Tuft } from '../../../packages/render/making.ts';
import { laid } from '../../../packages/render/making.ts';
import { CAST, JOINER, LEAF_GOLD, TARNISH, THIN, TONES, bright, enamelled, plainSkin } from '../buildings/Making.ts';
import { GOLD, LIT } from '../buildings/cultivation/Looks.ts';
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

// ---- silk, gold and cinnabar

/** Silk by its dye, as it looks after some years. */
export const DYES = {
	pine: [ 0.035, 0.12, 0.085 ], crimson: [ 0.32, 0.018, 0.016 ], amber: [ 0.44, 0.24, 0.05 ], ivory: [ 0.66, 0.6, 0.48 ], ink: [ 0.022, 0.032, 0.06 ], moon: [ 0.3, 0.42, 0.46 ], soot: [ 0.03, 0.028, 0.03 ],
} as const satisfies Record<string, Colour>;
const shades = ( [ r, g, b ]: Colour, by: number ): Colour[] => [ [ r, g, b ], [ r * ( 1 - by ), g * ( 1 - by ), b * ( 1 - by ) ], [ r * ( 1 + by ), g * ( 1 + by ), b * ( 1 + by ) ] ];

/** A close silk, lined, so that no light comes through where it is told to be thick. */
export const silk = ( dye: Colour, thick: number, more: Partial<ThinSheet> = {} ): ThinSheet => ( {
	...THIN, surface: 'dyedSilk', thick, waves: [ { long: 0.05, wide: 0.05, high: 0.0004 } ], fine: 0.0022,
	skin: plainSkin( shades( dye, 0.08 ), { differ: 0.02, mottle: [ [ 0.05, 0.05 ], [ 0.004, 0.04 ] ], grime: { colour: [ 0.6 * dye[ 0 ], 0.6 * dye[ 1 ], 0.6 * dye[ 2 ] ], most: 0.35, from: 0.15 }, edge: 0.04, roughness: [ 0.62, 0.12 ] } ), ...more,
} );
/** A flat braid of it. */
export const braid = ( dye: Colour, wide: number, thick: number, more: Partial<Band> = {} ): Band => ( { ...silk( dye, thick ), waves: [ { long: 0.012, wide: 0.02, high: 0.00012 } ], wide, r: 0.4 * thick, fine: Math.max( 0.0005, 0.4 * thick ), along: 0.003, ...more } );
/** A cord of it, of three strands. */
export const silkCord = ( dye: Colour, thick: number, more: Partial<LaidRope> = {} ): LaidRope => ( {
	yarn: 'floss', fibre: 'floss', thick, strands: 3, pitch: 3.4, yarns: 6, lay: 0.5, spun: 0.3, uneven: 0.12, fuzz: { per: 0, length: [ 0, 0 ], thick: 0 }, frayed: 0, age: 0, motley: 0.1, fine: 0.5 * thick, columns: 3, whole: 4, dyed: { colour: dye, rough: 0.55 }, ...more,
} );

/** Gold leaf on bronze, whole, but for the edges hands have been at. */
export const GILT: Omit<Carved, 'form'> = { ...CAST, face: { grain: { length: 0.02, high: 0.00004, fall: 0.8, least: 0.001 } }, layers: [ { thick: 0.00003, skin: { ...LEAF_GOLD, coats: LEAF_GOLD.coats.map( ( c ) => ( { ...c, share: 0.2 } ) ) }, off: { share: 0.004, flake: 0.003, length: 0.03, ragged: 0.9, rubbed: 0.3 } } ], edge: 0.0005, fine: 0.0006 };
/** Steel, forged, ground and polished, and wiped with oil since. */
export const POLISHED_STEEL: Omit<Carved, 'form'> = {
	...bright( [ ...TONES.steel ], { gone: 0, flake: 0.002, length: 0.06, rough: 0.2, rubbed: - 0.2, under: plainSkin( [ [ 0.12, 0.1, 0.09 ] ], { roughness: [ 0.5, 0.3 ] } ), stains: [ { colour: [ [ 0.36, 0.355, 0.36 ], [ 0.41, 0.405, 0.4 ] ], share: 0.4, cover: 0.4, length: 0.03, streak: 5, roughness: 0.27 } ] } ),
	face: { grain: { length: 0.02, high: 0.00001, fall: 0.8, least: 0.001 } }, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.4, 0.4 ], share: 0 }, edge: 0.0003, wears: 0.03, fine: 0.0006,
};
/** Bronze that has been handled for a thousand years: brown, dull gold where hands and cloths reach, and in every hollow the green and grey crust that no cloth gets at. What is carved on it is read by that. */
const CRUST: Skin = { ...TARNISH, beds: [ [ 0.085, 0.135, 0.095 ], [ 0.12, 0.175, 0.125 ], [ 0.062, 0.088, 0.064 ] ], mottle: [ [ 0.012, 0.2 ], [ 0.003, 0.2 ] ], coats: [ { colour: [ [ 0.2, 0.31, 0.23 ], [ 0.27, 0.37, 0.28 ] ], share: 0.32, cover: 0.65, length: 0.01, roughness: 0.96 }, { colour: [ [ 0.11, 0.075, 0.045 ], [ 0.085, 0.06, 0.04 ] ], share: 0.3, cover: 0.6, length: 0.014, roughness: 0.92 } ], roughness: [ 0.9, 0.3 ] };
export const HANDLED_BRONZE: Omit<Carved, 'form'> = {
	...CAST, face: { grain: { length: 0.02, high: 0.00012, fall: 0.8, least: 0.001 }, pits: [ { every: 0.012, radius: [ 0.0003, 0.0009 ], deep: 0.4, share: 0.15, crowd: 0.04 } ] }, edge: 0.0007, fine: 0.001, skin: CRUST,
	layers: [ { thick: 0.00004, off: { share: 0.24, flake: 0.0045, length: 0.045, ragged: 0.8, rubbed: - 1.5 }, skin: { ...TARNISH, beds: [ [ 0.2, 0.128, 0.068 ], [ 0.255, 0.165, 0.086 ], [ 0.155, 0.1, 0.055 ] ], drift: [ 0.06, 0.2 ], mottle: [ [ 0.014, 0.14 ], [ 0.004, 0.1 ] ], grime: { colour: [ 0.05, 0.052, 0.036 ], most: 0.85, from: 0.06 }, edge: 0.55, coats: [ { colour: [ [ 0.1, 0.07, 0.042 ], [ 0.13, 0.088, 0.05 ] ], share: 0.32, cover: 0.5, length: 0.03, roughness: 0.5 } ], roughness: [ 0.4, 0.28 ] } } ],
};
/** Many thin coats of lacquer on wood, each rubbed down. */
export const lacquered = ( colour: Colour, more: Partial<Carved> = {} ): Omit<Carved, 'form'> => ( {
	...enamelled( shades( colour, 0.1 ), { gone: 0.004, flake: 0.004, rough: 0.2, under: plainSkin( [ [ 0.05, 0.035, 0.028 ] ] ) } ), surface: 'lacquer', face: { grain: { length: 0.04, high: 0.00005, fall: 0.8, least: 0.002 } }, torn: {}, marks: [], fresh: { colour: [ 0.2, 0.12, 0.07 ], share: 0 }, edge: 0.0008, wears: 0.03, fine: 0.0009, ...more,
} );
/** White porcelain under a clear glaze, a breath of green where that stood. */
export const PORCELAIN: Omit<Carved, 'form'> = {
	surface: 'whiteGlaze', face: { grain: { length: 0.04, high: 0.00006, fall: 0.7, least: 0.003 } }, torn: {}, marks: [], fresh: { colour: [ 0.75, 0.74, 0.7 ], share: 0.3 }, edge: 0.0006, wears: 0.03, fine: 0.0007, skin: plainSkin( [ [ 0.74, 0.7, 0.62 ] ], { roughness: [ 0.7, 0.2 ] } ),
	layers: [ { thick: 0.0002, ran: { low: [ 0.6, 0.68, 0.63 ], high: [ 0.8, 0.79, 0.74 ] }, off: { share: 0, flake: 0.004, length: 0.03 }, skin: plainSkin( [ [ 0.76, 0.775, 0.74 ], [ 0.73, 0.75, 0.715 ] ], { mottle: [ [ 0.02, 0.02 ] ], grime: { colour: [ 0.4, 0.34, 0.24 ], most: 0.15, from: 0.3 }, roughness: [ 0.09, 0.04 ] } ) } ],
};

/** What is drawn on something: cinnabar and ink from a brush, gold hammered into a groove, floss of silk and gold thread, and light in a cut line. */
export const DRAWN = {
	cinnabar: { surface: 'distemper', colours: [ [ 0.47, 0.034, 0.014 ], [ 0.36, 0.024, 0.012 ] ], rough: 0.72, high: 0.00004, fine: 0.0006, ragged: 0.12, pools: 0.18 },
	ink: { surface: 'distemper', colours: [ [ 0.014, 0.013, 0.014 ] ], rough: 0.6, high: 0.00003, fine: 0.0006, ragged: 0.1, pools: 0.3 },
	gold: { surface: 'gilt', colours: [ GOLD ], rough: 0.3, high: 0.00005, fine: 0.0006 },
	goldThread: { surface: 'gilt', colours: [ GOLD, [ 0.74, 0.44, 0.15 ] ], rough: 0.36, high: 0.00012, fine: 0.0024, stitched: { wide: 0.00042, most: 0.008, aslant: 0.35 } },
} as const satisfies Record<string, Traced>;
export const litLine = ( light: keyof typeof LIT ): Traced => ( { surface: 'litScript', colours: [ LIT[ light ] ], rough: 0.4, high: 0.00005, fine: 0.0008 } );
export const floss = ( ...dyes: readonly Colour[] ): Traced => ( { surface: 'floss', colours: dyes, rough: 0.42, high: 0.00012, fine: 0.0024, stitched: { wide: 0.00042, most: 0.008, aslant: 0.35 } } );
/** Bamboo split into strips and scraped, tan with age. */
export const splitBamboo = ( wide: number, thick: number, more: Partial<Band> = {} ): Band => ( {
	...THIN, surface: 'bamboo', waves: [], wide, thick, fine: 0.0016, along: 0.024,
	skin: plainSkin( [ [ 0.42, 0.27, 0.115 ], [ 0.36, 0.22, 0.09 ], [ 0.48, 0.32, 0.15 ] ], { differ: 0.1, mottle: [ [ 0.04, 0.12 ], [ 0.006, 0.06 ] ], grime: { colour: [ 0.14, 0.08, 0.035 ], most: 0.4, from: 0.1 }, edge: 0.06, roughness: [ 0.42, 0.2 ] } ), ...more,
} );
/** Paper of long fibres; `thick` 0 has one side, and light comes through. */
export const papered = ( colour: Colour, more: Partial<ThinSheet> = {} ): ThinSheet => ( {
	...THIN, surface: 'paper', waves: [ { long: 0.05, wide: 0.04, high: 0.0004 } ], fine: 0.002,
	skin: plainSkin( shades( colour, 0.05 ), { mottle: [ [ 0.03, 0.05 ], [ 0.004, 0.04 ] ], coats: [ { colour: [ [ 0.78 * colour[ 0 ], 0.7 * colour[ 1 ], 0.6 * colour[ 2 ] ], [ 0.88 * colour[ 0 ], 0.82 * colour[ 1 ], 0.75 * colour[ 2 ] ] ], share: 0.2, cover: 0.4, length: 0.03, roughness: 0.85 } ], roughness: [ 0.8, 0.1 ] } ), ...more,
} );

/** What a drawing is before it says of what: `signOf` and the figures ask for it. */
export const FLAT = { high: 0.0001 } as const satisfies Omit<Stroke, 'line'>;

/** A drawing as a painter of porcelain or a burner of gourds lays it on: every shape in the second colour, pale, and its rim and its veins in the first. `line`: half as broad as those lines are, metres. */
export const outlined = ( strokes: readonly Stroke[], line: number ): Stroke[] => strokes.flatMap( ( s ): Stroke[] => {

	const thin = ( w: Stroke[ 'wide' ] ): Stroke[ 'wide' ] => Array.isArray( w ) ? w.map( ( v ) => Math.max( 0.6 * line, Math.min( v, 2.6 * line ) ) ) : Math.min( w as number ?? line, 1.6 * line );
	return s.filled ? [ { ...FLAT, line: s.line, filled: true, paint: [ [ 1, 1 ] ] }, { ...FLAT, line: [ ...s.line, s.line[ 0 ] ], wide: line } ] : [ { ...FLAT, line: s.line, straight: s.straight, wide: thin( s.wide ) } ];

} );

/** A drawing on what stands upright and whose own x runs up: turned so that its top is there, seen from before or from behind, its middle so high and so far across. */
export const uprightOn = ( side: 1 | - 1, strokes: readonly Stroke[], up: number, across = 0 ): Stroke[] => laid( strokes, { turn: - side * Math.PI / 2, at: [ side * up, side > 0 ? - across : across ] } );

/** A tassel of silk on its cord: `cord` the places that goes through, `ends` where its threads come to lie; a bead over it and gold thread round its neck. */
export function tassel( name: string, { cord, ends, dye, thick = 0.0016, wide = 0.0062, bead }: { cord: readonly Vec[]; ends: readonly Vec[]; dye: Colour; thick?: number; wide?: number; bead?: Omit<Carved, 'form'> } ): Item[ 'pieces' ] {

	const root = cord[ cord.length - 1 ], long = [ root, ...ends ].reduce( ( s, p, i, all ) => i ? s + Math.hypot( p[ 0 ] - all[ i - 1 ][ 0 ], p[ 1 ] - all[ i - 1 ][ 1 ], p[ 2 ] - all[ i - 1 ][ 2 ] ) : 0, 0 ), at = ( metres: number ) => metres / long;
	const threads: Tuft = {
		surface: 'floss', colours: shades( dye, 0.16 ), rough: 0.5, count: 160, thick: 0.00066, tapers: 0.25, ends: [ 0.95, 1 ], loose: 0.2, rows: 7,
		round: [ [ 0, 0.18 * wide ], [ at( 0.3 * wide ), 0.6 * wide ], [ at( 0.9 * wide ), 0.8 * wide ], [ at( 1.7 * wide ), 0.52 * wide ], [ at( 2.9 * wide ), 0.8 * wide ], [ 1, 1.1 * wide ] ], tied: [ { at: at( 1.7 * wide ), wide: 0.0034, thick: 0.00085, surface: 'gilt', colour: GOLD } ],
	};
	return {
		[ `${ name }Cord` ]: { by: 'laying', of: silkCord( dye, thick ), line: cord },
		[ `${ name }Threads` ]: { by: 'tufting', of: threads, line: [ root, ...ends ] },
		...bead && { [ `${ name }Bead` ]: { by: 'forming', of: { ...bead, form: { kind: 'ball', size: [ 1.35 * wide, 1.35 * wide, 1.35 * wide ] } }, at: root } },
	};

}
