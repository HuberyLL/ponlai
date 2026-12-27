// What the trades of several ages make in the same way: woods by their colours, the look of iron, bronze, steel
// and paint on them, glazes, washes of lime, thin sheets; and a few helpers for drawing a form.
import type { MasonryBlock as Block, Carved, PlasterCoat as Coat, Colour, Form, PartMaterial, Placed, Point, Structure, ThinSheet, Timber, BuildingVec as Vec } from '../../../packages/render/building.ts';
import { growCoat } from '../../../packages/render/building.ts';
import { COMMON } from './Common.ts';
import { X, bedded, laidInCourses, standing } from './Laying.ts';

export type Mineral = Extract<PartMaterial, { kind: 'mineral' }>;
export type Wood = Extract<PartMaterial, { kind: 'wood' }>;
type Skin = Carved[ 'skin' ];
type Look = Pick<Carved, 'surface' | 'skin' | 'layers'>;
const { beam, greyTile, lime, nail } = COMMON, plaster = COMMON.materials.lime as Mineral, iron = COMMON.materials.iron as Mineral, pine = COMMON.materials.timber as Wood, pineEnd = COMMON.materials.timberEnd as Wood;

/** Corners: each point twice. */
export const sharp = ( ...p: Point[] ): Point[] => p.flatMap( ( q ) => [ q, q ] );
export const box = ( size: Vec, at: Vec, less = false, turn?: Vec ): Placed => ( { form: { kind: 'box', size }, at, less, turn } );

/** A wood by its colours: the sapwood, the heart, the dark late wood of a year, a knot; and how many lines a year shows. */
export const wood = ( sap: Colour, heart: Colour, hard: Colour, knot: Colour, { late = 0.36, proud = 1, streaks = 0.45, fibres = 110, gloss = 0.62, shine = 0.32 } = {} ): [ Wood, Wood ] => {

	const dim = ( c: Colour, k: number ): Colour => [ c[ 0 ] * k, c[ 1 ] * k * 0.94, c[ 2 ] * k * 0.88 ], colours = { ...pine.colours, sap, heart, hard, knot, streaks };
	return [ { ...pine, gloss, shine, colours, paint: { ...pine.paint, late, proud } as Wood[ 'paint' ], fibre: { ...pine.fibre, fibres } as Wood[ 'fibre' ] }, { ...pineEnd, colours: { ...pineEnd.colours, sap: dim( sap, 0.75 ), heart: dim( heart, 0.72 ), hard, knot, streaks } } ];

};
/** Wood under an eave darkens evenly to a warm brown; where the rain comes it goes grey, and one strip hardly sooner than the next. */
export const kept = ( w: Wood ): Wood => ( { ...w, weathering: { ...w.weathering, strips: 0.16, browned: { soft: [ 0.145, 0.082, 0.044 ], hard: [ 0.29, 0.18, 0.099 ] }, greyed: { soft: [ 0.105, 0.088, 0.073 ], hard: [ 0.25, 0.215, 0.175 ] } } } );
/** Oak, its side and its end: open pores and hard, it goes dark brown under a roof and silver in the rain. */
export const OAK = ( () => {

	const [ side, end ] = wood( [ 0.55, 0.42, 0.27 ], [ 0.36, 0.235, 0.125 ], [ 0.52, 0.37, 0.215 ], [ 0.1, 0.055, 0.03 ], { late: 0.46, proud: 1.2, streaks: 0.55, fibres: 78, gloss: 0.6 } );
	return [ { ...side, weathering: { ...side.weathering, strips: 0.22, browned: { soft: [ 0.098, 0.06, 0.035 ], hard: [ 0.2, 0.128, 0.074 ] }, greyed: { soft: [ 0.125, 0.115, 0.1 ], hard: [ 0.29, 0.275, 0.245 ] } } }, end ] as [ Wood, Wood ];

} )();
/** What a plane and a chisel leave: level, with a trace of the strokes. */
export const PLANED = { kind: 'sawn', every: 0.045, deep: 0.00006, lean: 0.03 } as const, SAWN = { kind: 'sawn', every: 0.004, deep: 0.0004, lean: 0.1 } as const, ADZED = { kind: 'hewn', long: 0.055, wide: 0.045, deep: 0.0011, torn: 0.12 } as const;
/** a stem thick enough that no piece shows its round */
export const GREAT_STEM = { ...beam.stem, radius: 0.3, year: 0.0026, knots: { per: 2, radius: [ 0.007, 0.018 ], slope: [ 0.15, 0.5 ] } } as const satisfies Timber[ 'stem' ];
/** A piece as a joiner leaves it: planed, square, its ends sawn. */
export const JOINER: Timber = { ...beam, stem: GREAT_STEM, size: [ 1, 0.1, 0.1 ], differ: [ 0, 0, 0 ], heart: { up: [ - 0.09, 0.09 ], across: [ 0.02, 0.12 ] }, broad: PLANED, narrow: PLANED, ends: SAWN, askew: 0, bowed: 0.0008, wound: 0.002, edge: [ 0.0009, 0.0036 ], wears: 0.12, checks: { per: 2, long: [ 0.05, 0.4 ], wide: [ 0.0005, 0.0024 ], deep: [ 0.1, 0.5 ] }, fine: [ 0.0028, 0.0012 ] };
/** Fir that lay under a coat for a hundred years and then in the rain. */
export const OLD_WOOD: Skin = { beds: [ [ 0.3, 0.2, 0.125 ], [ 0.18, 0.115, 0.07 ], [ 0.37, 0.265, 0.175 ], [ 0.24, 0.155, 0.095 ], [ 0.14, 0.092, 0.06 ] ], band: 0.0034, differ: 0.1, drift: [ 0.2, 0.16 ], mottle: [ [ 0.012, 0.07 ], [ 0.003, 0.08 ] ], grime: { colour: [ 0.045, 0.033, 0.024 ], most: 0.8, from: 0.12 }, edge: 0.12, top: 0, coats: [ { colour: [ [ 0.36, 0.33, 0.29 ], [ 0.3, 0.28, 0.25 ] ], share: 0.4, cover: 0.55, length: 0.12, roughness: 0.92 } ], roughness: [ 0.86, 0.3 ] };

// ---- metal: its bright face is a coat a hair thick over what has become of it, so that one number says how much is left

const sheen = { ...iron, shine: 0.4, grain: { ...iron.grain, rough: { length: 0.004, high: 0.00003, fall: 0.75 }, grains: [ { size: 0.0005, high: 0.00002, differ: 0.12, share: 0.5 } ], pits: [ { every: 0.004, radius: [ 0.0001, 0.0004 ], deep: 0.5, share: 0.25 } ], shade: 0.18, stain: 0.05 } } as const satisfies Mineral;
export const METAL = {
	// copper with gold burnt on, brass, bronze: metal where its face is whole, its rust beside it
	gilt: { ...sheen, finish: { shine: 0.5, grain: 0.35, metal: true }, weathering: { ...iron.weathering, grime: { colour: [ 0.09, 0.055, 0.03 ], open: 0.2, low: 0.75 } } },
	bronze: { ...sheen, finish: { shine: 0.5, grain: 0.6, metal: true }, weathering: { ...iron.weathering, grime: { colour: [ 0.06, 0.05, 0.038 ], open: 0.12, low: 0.5 } } },
	// iron and steel, zinc, lead, aluminium: bright or dull by their coat
	steel: { ...sheen, finish: { shine: 0.5, grain: 0.5, metal: true }, weathering: { ...iron.weathering, grime: { colour: [ 0.075, 0.058, 0.042 ], open: 0.1, low: 0.45 } } },
	// paint on metal
	enamel: { ...sheen, shine: 0.25, finish: { shine: 0.5, grain: 0.1 }, weathering: { ...iron.weathering, grime: { colour: [ 0.1, 0.085, 0.065 ], open: 0.1, low: 0.45 } } },
} as const satisfies Record<string, PartMaterial>;

export const TARNISH: Skin = { beds: [ [ 0.13, 0.07, 0.038 ], [ 0.09, 0.05, 0.03 ], [ 0.17, 0.09, 0.048 ] ], band: 40, differ: 0.1, drift: [ 0.08, 0.1 ], mottle: [ [ 0.01, 0.15 ], [ 0.003, 0.15 ] ], grime: { colour: [ 0.035, 0.024, 0.016 ], most: 0.7, from: 0.14 }, edge: 0.1, top: 0, coats: [ { colour: [ [ 0.16, 0.27, 0.2 ], [ 0.1, 0.2, 0.15 ] ], share: 0.2, cover: 0.7, length: 0.014, roughness: 0.92 } ], roughness: [ 0.62, 0.4 ] };
export const LEAF_GOLD: Skin = { beds: [ [ 0.9, 0.55, 0.19 ], [ 0.86, 0.51, 0.165 ], [ 0.94, 0.61, 0.25 ] ], band: 40, differ: 0.06, drift: [ 0.12, 0.1 ], mottle: [ [ 0.02, 0.06 ], [ 0.004, 0.06 ] ], grime: { colour: [ 0.13, 0.075, 0.035 ], most: 0.85, from: 0.1 }, edge: 0.05, top: 0, coats: [ { colour: [ [ 0.5, 0.29, 0.1 ], [ 0.4, 0.22, 0.08 ] ], share: 0.4, cover: 0.45, length: 0.04, roughness: 0.5 } ], roughness: [ 0.3, 0.3 ] };
/** What a founder casts and a gilder gilds: smooth, with a few holes of the casting. */
export const CAST: Omit<Carved, 'form'> = {
	surface: 'gilt', face: { dishes: [ { size: 0.018, deep: 0.00025, worn: 1 } ], grain: { length: 0.02, high: 0.00016, fall: 0.8, least: 0.001 }, pits: [ { every: 0.011, radius: [ 0.0003, 0.0011 ], deep: 0.45, share: 0.2, crowd: 0.04 } ] }, torn: {}, marks: [], skin: TARNISH, fresh: { colour: [ 0.4, 0.2, 0.1 ], share: 0 },
	edge: 0.0009, wears: 0.02, layers: [ { thick: 0.00004, skin: LEAF_GOLD, off: { share: 0.11, flake: 0.006, length: 0.05, ragged: 0.9, rubbed: 0.35 } } ], fine: 0.0011,
};
/** Bronze as dark as ink, its high places bright from hands. */
export const DARK_BRONZE: Pick<Carved, 'surface' | 'skin' | 'layers'> = {
	surface: 'bronze', skin: { ...TARNISH, beds: [ [ 0.036, 0.03, 0.026 ], [ 0.05, 0.039, 0.03 ], [ 0.028, 0.026, 0.024 ] ], coats: [ { colour: [ [ 0.13, 0.115, 0.085 ], [ 0.19, 0.165, 0.12 ] ], share: 0.3, cover: 0.5, length: 0.02, hollow: 0.5, roughness: 0.9 } ], roughness: [ 0.46, 0.4 ] },
	layers: [ { thick: 0.00002, off: { share: 0.56, flake: 0.012, length: 0.09, ragged: 0.5, rubbed: - 0.75 }, skin: { ...LEAF_GOLD, beds: [ [ 0.42, 0.28, 0.155 ], [ 0.34, 0.22, 0.12 ], [ 0.5, 0.345, 0.2 ] ], coats: [ { colour: [ [ 0.16, 0.105, 0.06 ], [ 0.11, 0.075, 0.045 ] ], share: 0.5, cover: 0.6, length: 0.02, roughness: 0.5 } ], roughness: [ 0.36, 0.3 ] } } ],
};
/** Bronze long out in the rain: green, brown where the water has not stood. */
export const GREEN_BRONZE: Pick<Carved, 'surface' | 'skin' | 'layers'> = {
	surface: 'bronze', skin: { ...TARNISH, beds: [ [ 0.15, 0.27, 0.205 ], [ 0.1, 0.195, 0.15 ], [ 0.22, 0.35, 0.27 ] ], coats: [ { colour: [ [ 0.33, 0.45, 0.36 ], [ 0.27, 0.4, 0.33 ] ], share: 0.35, cover: 0.6, length: 0.018, roughness: 0.95 }, { colour: [ [ 0.06, 0.055, 0.04 ], [ 0.09, 0.075, 0.05 ] ], share: 0.35, cover: 0.7, length: 0.02, roughness: 0.85 } ], roughness: [ 0.88, 0.3 ] },
	layers: [ { thick: 0.00002, off: { share: 0.62, flake: 0.007, length: 0.05, ragged: 0.8, rubbed: - 0.4 }, skin: { ...LEAF_GOLD, beds: [ [ 0.2, 0.125, 0.065 ], [ 0.15, 0.095, 0.052 ], [ 0.26, 0.17, 0.09 ] ], coats: [], roughness: [ 0.5, 0.3 ] } } ],
};
export const BRASS: Pick<Carved, 'surface' | 'skin' | 'layers'> = { surface: 'bronze', skin: { ...TARNISH, beds: [ [ 0.15, 0.1, 0.045 ], [ 0.11, 0.075, 0.036 ] ] }, layers: [ { thick: 0.00002, off: { share: 0.24, flake: 0.01, length: 0.05, ragged: 0.7, rubbed: - 0.3 }, skin: { ...LEAF_GOLD, beds: [ [ 0.62, 0.42, 0.17 ], [ 0.54, 0.36, 0.14 ], [ 0.68, 0.48, 0.21 ] ], coats: [ { colour: [ [ 0.3, 0.195, 0.08 ], [ 0.22, 0.145, 0.065 ] ], share: 0.5, cover: 0.55, length: 0.025, roughness: 0.55 } ], roughness: [ 0.38, 0.3 ] } } ] };

/** A ring in x and y, a bar `thick` in radius bent round and welded; `long`: the link of a chain. */
export const hoop = ( r: number, thick: number, long = 0 ): Form => ( { kind: 'limb', line: Array.from( { length: 25 }, ( _, k ) => { const a = Math.PI / 2 + k / 24 * 2 * Math.PI, y = r * Math.sin( a ); return [ r * Math.cos( a ), y + Math.sign( Math.round( 9 * y / r ) ) * long / 2, 0, thick ] as const; } ) } );
/** A turned piece that stands out of a door or a wall: its x is z there. */
export const outward = ( line: Point[], at: Vec = [ 0, 0, 0 ], more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'turned', line }, at, turn: [ 0, - Math.PI / 2, 0 ], ...more } );
/** Iron from the forge: the scale, the hammer's marks, the rust. */
export const forged = ( form: Form, more: Partial<Carved> = {} ): Carved => ( { surface: 'iron', face: nail.face, torn: {}, marks: [], skin: nail.skin, fresh: nail.fresh, form, edge: 0.0007, wears: 0.06, fine: 0.0008, ...more } );

/** Rust out in the rain for years: orange where it is young, brown where it is old. */
export const RUST: Skin = { beds: [ [ 0.2, 0.08, 0.031 ], [ 0.145, 0.056, 0.025 ], [ 0.26, 0.115, 0.046 ] ], band: 40, differ: 0.08, drift: [ 0.1, 0.12 ], mottle: [ [ 0.012, 0.16 ], [ 0.003, 0.18 ] ], grime: { colour: [ 0.04, 0.02, 0.012 ], most: 0.6, from: 0.14 }, edge: 0.1, top: 0, coats: [ { colour: [ [ 0.36, 0.16, 0.055 ], [ 0.42, 0.21, 0.08 ] ], share: 0.35, cover: 0.7, length: 0.02, roughness: 0.96 }, { colour: [ [ 0.075, 0.04, 0.026 ], [ 0.055, 0.034, 0.025 ] ], share: 0.35, cover: 0.7, length: 0.03, roughness: 0.9 } ], roughness: [ 0.92, 0.3 ] };
/** How much of a metal's face or of the paint on it is gone, in what flakes, over what length these gather, whether it goes first from what stands out ( above 0 ) or stays there, how rough it is, and what is under it. */
interface Kept { gone?: number; flake?: number; length?: number; rubbed?: number; rough?: number; under?: Skin; thick?: number; stains?: Skin[ 'coats' ] }
const faced = ( surface: string, beds: readonly Colour[], { gone = 0.05, flake = 0.008, length = 0.09, rubbed = 0, rough = 0.36, under = RUST, thick = 0.00002, stains = [] }: Kept ): Look => {

	const [ r, g, b ] = beds[ 0 ], dull: Colour = [ 0.72 * r, 0.72 * g, 0.72 * b ];
	return { surface, skin: under, layers: [ { thick, off: { share: gone, flake, length, ragged: 0.8, rubbed }, skin: { beds, band: 40, differ: 0.04, drift: [ 0.14, 0.06 ], mottle: [ [ 0.02, 0.04 ], [ 0.004, 0.035 ] ], grime: { colour: [ 0.085, 0.07, 0.055 ], most: 0.45, from: 0.14 }, edge: 0.03, top: 0, coats: [ { colour: [ dull, beds[ 0 ] ], share: 0.35, cover: 0.45, length: 0.06, roughness: Math.min( 0.95, rough + 0.14 ) }, ...stains ], roughness: [ rough, 0.25 ] } } ] };

};
/** A metal in its own colour; paint on a metal. */
export const bright = ( beds: readonly Colour[], kept: Kept = {} ): Look => faced( 'steel', beds, kept );
export const enamelled = ( beds: readonly Colour[], kept: Kept = {} ): Look => faced( 'enamel', beds, { flake: 0.012, length: 0.12, rubbed: 0.3, thick: 0.00012, ...kept } );
/** metals by their colours */
export const TONES = {
	steel: [ [ 0.5, 0.49, 0.47 ], [ 0.46, 0.45, 0.435 ], [ 0.54, 0.53, 0.51 ] ], zinc: [ [ 0.44, 0.455, 0.465 ], [ 0.38, 0.395, 0.41 ], [ 0.5, 0.515, 0.525 ] ], aluminium: [ [ 0.62, 0.625, 0.63 ], [ 0.58, 0.585, 0.59 ], [ 0.66, 0.665, 0.67 ] ],
	lead: [ [ 0.2, 0.21, 0.225 ], [ 0.165, 0.175, 0.19 ], [ 0.25, 0.26, 0.275 ] ], tin: [ [ 0.55, 0.54, 0.52 ], [ 0.5, 0.49, 0.47 ], [ 0.6, 0.59, 0.57 ] ], copper: [ [ 0.62, 0.3, 0.18 ], [ 0.55, 0.26, 0.155 ], [ 0.68, 0.35, 0.22 ] ],
} as const satisfies Record<string, readonly Colour[]>;

// ---- fired clay

/** what every fired tile has in common with the small grey one */
export const FIRED = { surface: 'clay', face: greyTile.face, torn: greyTile.torn, cracks: { size: 0.09, wide: 0.0008, deep: 0.0018, share: 0.14 }, skin: greyTile.skin, burnt: greyTile.burnt, fresh: greyTile.fresh, edge: 0.0011, wears: 0.05, warped: { length: 0.13, high: 0.0016 }, chips: { per: 7, deep: [ 0.0005, 0.006 ], long: [ 3, 9 ] }, fine: 0.0011 } as const satisfies Omit<Carved, 'form' | 'marks'>;
/** the glaze on a tile */
export const GLAZE: Mineral = {
	...COMMON.materials.clay as Extract<PartMaterial, { kind: 'mineral' }>, finish: { shine: 0.8, grain: 0.03 },
	weathering: { grime: { colour: [ 0.13, 0.105, 0.075 ], open: 0.14, low: 0.6 }, lichen: { colours: [ [ 0.3, 0.32, 0.25 ], [ 0.42, 0.4, 0.3 ] ], share: 0.05 }, soaked: [ 0.7, 0.68, 0.66 ], slick: 0.05, moss: 0.4 },
};
/** what a glaze lies on: a pale clay that burns buff */
const BUFF = { ...greyTile.skin, beds: [ [ 0.5, 0.35, 0.25 ], [ 0.42, 0.28, 0.19 ], [ 0.56, 0.42, 0.31 ] ], grime: { colour: [ 0.09, 0.075, 0.055 ], most: 0.6, from: 0.2 } } as const satisfies Carved[ 'skin' ];

/** A lead glaze: the colour the metal in it gives, thin where it ran off an edge, dark where it stood, come off in small flakes. */
export const glazed = ( beds: Colour[], low: Colour, high: Colour, gone = 0.12 ): Omit<Carved, 'form' | 'marks'> => ( {
	...FIRED, surface: 'glaze', burnt: undefined, cracks: undefined, fresh: { colour: [ 0.52, 0.36, 0.25 ], share: 0.7 }, skin: BUFF,
	layers: [ {
		thick: 0.0004, ran: { low, high }, cracks: { size: 0.012, wide: 0.00022, share: 0.2 }, off: { share: gone, flake: 0.0055, length: 0.08, ragged: 0.8, rubbed: 0.7 },
		skin: { beds, band: 40, differ: 0.16, drift: [ 0.07, 0.16 ], mottle: [ [ 0.02, 0.08 ], [ 0.005, 0.05 ] ], grime: { colour: [ 0.1, 0.07, 0.035 ], most: 0.35, from: 0.25 }, edge: 0.06, top: 0, coats: [ { colour: [ [ 0.33, 0.28, 0.2 ], [ 0.26, 0.21, 0.14 ] ], share: 0.12, cover: 0.25, length: 0.06, roughness: 0.5 } ], roughness: [ 0.085, 0.05 ] },
	} ],
} );


// ---- lime

/** Lime with earth of a colour in it: the dirt on it is thin and grey. */
export const WASH: Mineral = { ...plaster, shine: 0.16, weathering: { ...plaster.weathering, grime: { colour: [ 0.16, 0.12, 0.09 ], open: 0.05, low: 0.4 }, lichen: { ...plaster.weathering.lichen, share: 0 }, moss: 0.5 } };
/** A wash of lime and coloured earth over a wall of smooth plaster, brushed on again every few years: `colours` the last wash, `under` what is left of the ones before. */
export const washed = ( colours: readonly Colour[], under: readonly Colour[], { pale, dark, gone }: { pale: readonly [ Colour, Colour ]; dark: readonly [ Colour, Colour ]; gone: number } ): Coat => ( {
	...lime, surface: 'wash', thick: 0.013, waves: { length: 0.34, high: 0.0035 }, off: { piece: 0.05, share: 0.03, length: 0.35, ragged: 0.003 }, skim: { thick: 0.0008, back: 0.02, share: 0 }, cracks: { size: 0.3, wide: 0.0008, deep: 0.002, share: 0.2 },
	face: { grain: { length: 0.06, high: 0.0011, fall: 0.8, least: 0.002 }, pits: [ { every: 0.022, radius: [ 0.0007, 0.0024 ], deep: 0.5, share: 0.3, crowd: 0.09 } ] }, marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.1, long: 0.4, high: 0.0003, lines: { apart: 0.0024, deep: 0.0004 } } ],
	skin: { ...lime.skin, beds: under, differ: 0.04, coats: [ { colour: [ [ 0.7, 0.64, 0.55 ], [ 0.76, 0.72, 0.64 ] ], share: 0.3, cover: 0.7, length: 0.06, sharp: 2, roughness: 0.94 } ] }, fresh: { colour: [ 0.5, 0.42, 0.33 ], share: 1 },
	layers: [ { thick: 0.0006, off: { share: gone, flake: 0.022, length: 0.26, ragged: 0.9, rubbed: 0.3 }, skin: { beds: colours, band: 40, differ: 0.03, drift: [ 0.22, 0.13 ], mottle: [ [ 0.05, 0.05 ], [ 0.011, 0.04 ] ], grime: { colour: [ dark[ 1 ][ 0 ], dark[ 1 ][ 1 ], dark[ 1 ][ 2 ] ], most: 0.5, from: 0.16 }, edge: 0.04, top: 0, roughness: [ 0.9, 0.35 ], coats: [
		{ colour: pale, share: 0.36, cover: 0.45, length: 0.16, streak: 3.5, roughness: 0.93 }, { colour: dark, share: 0.3, cover: 0.5, length: 0.05, streak: 8, gather: [ 0.3, 0.7 ], roughness: 0.92 }, { colour: [ [ 0.62, 0.52, 0.45 ], [ 0.7, 0.62, 0.55 ] ], share: 0.36, cover: 0.55, length: 0.07, sharp: 1.6, to: [ 0.05, 0.3 ], roughness: 0.95 },
	] } } ],
	fine: 0.0013,
} );
/** A wall of brick with a coat on it, of which `bare` says where it has gone. */
export function coatedWall( s: Structure, n: { brick: Block; mortar: Block }, coat: Coat, wide: number, high: number, foot: number, bare: ( x: number, z: number ) => number ): void {

	const p = standing( [ 0, foot, 0 ] );
	bedded( s, p, n.mortar, wide, high, 0.005 );
	laidInCourses( s, p, 'brick', n.brick, { wide, high, joint: 0.009, loose: [ 0.002, 0.0015, 0.008 ], variants: 14 } );
	s.place( s.kind( 'coat', [ wide, high ], 1000, ( mesh, own ) => growCoat( mesh, coat, wide, high, own, bare ) ), [ 0, foot + high / 2, 0 ], X, [ 0, 0, 1 ] );

}

// ---- what is as thin as cloth or paper

/** A skin with little on it. */
export const plainSkin = ( beds: Colour[], more: Partial<Skin> = {} ): Skin => ( { beds, band: 40, differ: 0.04, drift: [ 0.2, 0.06 ], mottle: [ [ 0.04, 0.03 ], [ 0.006, 0.03 ] ], grime: { colour: [ 0.45, 0.36, 0.22 ], most: 0.35, from: 0.2 }, edge: 0.02, top: 0, coats: [], roughness: [ 0.86, 0.2 ], ...more } );
/** What a thin sheet has when it has nothing. */
export const THIN: Omit<ThinSheet, 'surface' | 'skin' | 'waves'> = { thick: 0, face: {}, torn: {}, marks: [], fresh: { colour: [ 0.8, 0.76, 0.66 ], share: 0 }, fine: 0.0035 };
