// What keeps the rain off a medieval house: flat tiles, hollow tiles in pairs, stone, oak, straw, lead, and
// the glazed tiles along a ridge.
//
// What hangs in courses is laid by its lower end: that rests on the course below, and so each piece lies
// flatter than the roof by as much as it is thick. Every such piece lies along x, its lower end at 0, up
// the roof toward x, the side the rain falls on toward y.
import type { MasonryBlock as Block, StructureBuild as Build, Cane, Carved, Form, PartMaterial, Placed, Point, DrawnStroke as Stroke, Structure, ThinSheet, Timber, MadeVec as Vec } from '../../../../packages/render/making.ts';
import type { Thatch } from '../../../../packages/render/building.ts';
import { growCane, growSheet } from '../../../../packages/render/making.ts';
import { thatch } from '../../../../packages/render/building.ts';
import { noise3, smoothstep } from '../../../../packages/render/data.ts';
import { COMMON } from '../Common.ts';
import { type Plane, type Sample, X, Y, block, carved, jog, sloping, spot, timber, way } from '../Laying.ts';
import { FIRED, GLAZE, GREAT_STEM, JOINER, METAL, type Mineral, OAK, SAWN, type Wood, glazed, sharp } from '../Making.ts';
import { TRIBE } from '../Tribe.ts';

const { brick, cane, mortar, shingle, slab } = COMMON, clay = COMMON.materials.clay as Mineral, stone = COMMON.materials.stone as Mineral, earth = COMMON.materials.earth as Mineral, rind = COMMON.materials.cane as Extract<PartMaterial, { kind: 'rind' }>;
const straw = TRIBE.materials.stalk as Extract<PartMaterial, { kind: 'rind' }>, leaf = TRIBE.materials.blade as Extract<PartMaterial, { kind: 'sheet' }>;

/** straw a few years on the roof: grey-brown where rain and sun get at it, gold where they do not */
const OLD_STRAW = { ages: 0.34, bleached: [ 0.225, 0.194, 0.155 ], bleach: 0.8, mould: { colour: [ 0.1, 0.082, 0.058 ], share: 0.34, long: 0.14, wide: 0.05 }, soaked: [ 0.45, 0.4, 0.36 ], slick: 0.25, moss: 0.35 } as const;
const silver = ( w: Wood ): Wood => ( { ...w, relief: { years: [ 0.0002, 0.0013 ], fibres: 0.0003 }, weathering: { ...w.weathering, strips: 0.45, greyed: { soft: [ 0.17, 0.162, 0.145 ], hard: [ 0.37, 0.355, 0.325 ] }, moss: 0.6 } } );
const ROOF_STONE: PartMaterial = { ...stone, weathering: { ...stone.weathering, lichen: { colours: [ [ 0.46, 0.46, 0.4 ], [ 0.4, 0.33, 0.15 ] ], share: 0.36 }, moss: 1 } };
const MATERIALS: Record<string, PartMaterial> = {
	// clay on a roof: lichen on what faces the sky, moss where it stays wet
	tile: { ...clay, weathering: { ...clay.weathering, lichen: { colours: [ [ 0.36, 0.37, 0.3 ], [ 0.46, 0.4, 0.2 ] ], share: 0.13 }, moss: 1 } },
	lime: COMMON.materials.lime,
	stone: ROOF_STONE,
	glaze: GLAZE,
	moss: { ...earth, shine: 0.05, weathering: { ...earth.weathering, grime: { colour: [ 0.03, 0.035, 0.012 ], open: 0.05, low: 0.6 }, lichen: { ...earth.weathering.lichen, share: 0 }, moss: 0 } },
	lead: { ...METAL.steel, shine: 0.4, finish: undefined, weathering: { ...METAL.steel.weathering, grime: { colour: [ 0.1, 0.1, 0.098 ], open: 0.08, low: 0.5 }, moss: 0.25 } },
	oak: silver( OAK[ 0 ] ), oakEnd: silver( OAK[ 1 ] ),
	// (in a whole building the wood and the stone of its roof weather more than those of its walls: they have names of their own)
	roofOak: silver( OAK[ 0 ] ), roofOakEnd: silver( OAK[ 1 ] ), roofStone: ROOF_STONE,
	straw: { ...straw, weathering: OLD_STRAW }, strawLeaf: { ...leaf, weathering: OLD_STRAW },
	hazel: { ...rind, ages: [ [ 0.5, 0.37, 0.22 ], [ 0.42, 0.29, 0.165 ], [ 0.3, 0.19, 0.11 ], [ 0.19, 0.115, 0.07 ], [ 0.1, 0.065, 0.045 ], [ 0.03, 0.022, 0.018 ] ], weathering: { ...rind.weathering, bleached: [ 0.3, 0.27, 0.225 ], bleach: 0.45 } },
	wood: TRIBE.materials.wood, end: TRIBE.materials.end, bark: TRIBE.materials.bark, yarn: TRIBE.materials.yarn, fibre: TRIBE.materials.fibre,
};

// ---- clay

const TILE_SKIN = {
	...brick.skin, beds: [ [ 0.29, 0.1, 0.046 ], [ 0.235, 0.078, 0.04 ], [ 0.33, 0.14, 0.066 ], [ 0.185, 0.07, 0.044 ], [ 0.14, 0.068, 0.049 ], [ 0.26, 0.105, 0.058 ], [ 0.21, 0.086, 0.052 ] ], differ: 0.15, drift: [ 0.08, 0.16 ], grime: { colour: [ 0.07, 0.05, 0.038 ], most: 0.7, from: 0.14 }, edge: 0.14,
	coats: [
		{ colour: [ [ 0.16, 0.115, 0.09 ], [ 0.085, 0.07, 0.06 ] ], share: 0.55, cover: 0.62, length: 0.07, gather: [ 0.2, 0.6 ], roughness: 0.93 },
		{ colour: [ [ 0.34, 0.3, 0.22 ], [ 0.42, 0.39, 0.31 ] ], share: 0.13, cover: 0.55, length: 0.035, sharp: 2.4, gather: [ 0.12, 0.8 ], roughness: 0.95 },
	],
} as const satisfies Carved[ 'skin' ];
const FLAT = { long: 0.267, wide: 0.163, thick: 0.0125, camber: 0.003 };
/** A flat tile seen from its side: bowed along its length by the fire, a nib under its upper end that hangs on the lath. */
const flatTile = ( long: number ): Form => {

	const { thick: t, camber, wide } = FLAT, bend = ( x: number ) => camber * ( 1 - ( 2 * x / FLAT.long - 1 ) ** 2 ), at = [ 0.25, 0.5, 0.75 ].map( ( k ) => k * long );
	return { kind: 'sawn', thick: wide, line: [ [ 0, 0 ], [ 0, 0 ], ...at.map( ( x ): Point => [ x, bend( x ) ] ), ...sharp( [ long - 0.03, bend( long - 0.03 ) ], [ long - 0.026, - 0.012 ], [ long - 0.006, - 0.012 ], [ long, bend( long ) ], [ long, bend( long ) + t ] ), ...at.map( ( x ): Point => [ x, bend( x ) + t ] ).reverse(), [ 0, t ], [ 0, t ] ] };

};
const PLAIN: Carved = {
	...FIRED, surface: 'tile', form: flatTile( FLAT.long ), edge: 0.0022, warped: { length: 0.11, high: 0.0021 }, chips: { per: 7, deep: [ 0.0006, 0.0075 ], long: [ 3, 9 ] }, cracks: { size: 0.08, wide: 0.0009, deep: 0.002, share: 0.16 },
	face: { grain: { length: 0.05, high: 0.001, fall: 0.65, least: 0.0014 }, pits: [ { every: 0.015, radius: [ 0.0005, 0.002 ], deep: 0.7, share: 0.22, crowd: 0.06 } ] }, grit: { every: 0.0018, size: 0.0009, colour: [ 0.42, 0.27, 0.18 ], share: 0.3 },
	marks: [ { kind: 'drawn', on: [ 'top' ], apart: 0.0036, long: 0.12, high: 0.00035, grit: { per: 20, long: 0.08, deep: 0.0007 } } ], skin: TILE_SKIN, burnt: { colour: [ 0.085, 0.05, 0.045 ], share: 0.2, shaded: 0 }, fresh: { colour: [ 0.36, 0.13, 0.06 ], share: 0.7 }, fine: 0.0013,
};

/** Monk and nun: the hollow one lies on its back and narrows down the roof, the round one covers two of them and narrows upward, so that each goes into the next. */
const PAIR = { long: 0.4, shown: 0.295, apart: 0.262, nun: { low: 0.108, high: 0.1245, arc: 2.1 }, monk: { low: 0.096, high: 0.079 }, thick: 0.0125, lifted: 0.036 };
const BENT: Omit<Carved, 'form'> = {
	...PLAIN, edge: 0.003, warped: { length: 0.16, high: 0.0036 }, chips: { per: 5, deep: [ 0.0008, 0.011 ], long: [ 3, 9 ] }, marks: [ { kind: 'drawn', on: [ 'top', 'under' ], apart: 0.0042, long: 0.18, high: 0.00045, grit: { per: 18, long: 0.11, deep: 0.0008 } } ],
	skin: { ...TILE_SKIN, beds: [ [ 0.37, 0.15, 0.078 ], [ 0.33, 0.115, 0.057 ], [ 0.4, 0.2, 0.115 ], [ 0.28, 0.105, 0.06 ], [ 0.36, 0.165, 0.095 ], [ 0.3, 0.125, 0.068 ] ], coats: [ ...TILE_SKIN.coats, { colour: [ [ 0.52, 0.44, 0.35 ], [ 0.6, 0.54, 0.45 ] ], share: 0.07, cover: 0.4, length: 0.06, gather: [ 0.25, 0.7 ], roughness: 0.95 } ] },
	burnt: { colour: [ 0.12, 0.065, 0.05 ], share: 0.14, shaded: 0 }, fine: 0.0016,
};
const bent = ( low: number, high: number, arc: number ): Form => ( { kind: 'turned', arc, straight: true, line: [ [ 0, low ], [ PAIR.long, high ], [ PAIR.long, high - PAIR.thick ], [ 0, low - PAIR.thick ] ] } );
/** The knob near a round tile's upper end, which the one above it rests against. */
const KNOB: Form = { kind: 'limb', line: [ [ PAIR.shown - 0.03, 0.074, 0, 0.0125 ], [ PAIR.shown - 0.033, 0.094, 0, 0.0135 ], [ PAIR.shown - 0.035, 0.106, 0, 0.0115 ] ] };
/** What greens the hollow ones, where the water runs and the leaves lie. */
const GREENED = { colour: [ [ 0.15, 0.17, 0.05 ], [ 0.1, 0.12, 0.045 ] ], share: 0.6, cover: 0.62, length: 0.06, gather: [ 0.14, 0.7 ], roughness: 0.95 } as const;
const POINTING: Omit<Carved, 'form'> = {
	surface: 'lime', edge: 0.003, wears: 0.06, warped: { length: 0.035, high: 0.0032 }, chips: { per: 7, deep: [ 0.001, 0.006 ], long: [ 3, 8 ] }, marks: [], face: { grain: { length: 0.03, high: 0.0022, fall: 0.65, least: 0.002 }, pits: [ { every: 0.012, radius: [ 0.0007, 0.0028 ], deep: 0.8, share: 0.3, crowd: 0.05 } ] }, torn: { grain: { length: 0.01, high: 0.0008, fall: 0.6, least: 0.002 } }, cracks: { size: 0.05, wide: 0.0012, deep: 0.004, share: 0.35 },
	skin: { ...mortar.skin, beds: [ [ 0.33, 0.295, 0.235 ], [ 0.285, 0.25, 0.195 ], [ 0.37, 0.335, 0.27 ] ], coats: [ { colour: [ [ 0.2, 0.175, 0.13 ], [ 0.14, 0.125, 0.095 ] ], share: 0.34, cover: 0.55, length: 0.05, roughness: 0.94 } ] }, fresh: { colour: [ 0.38, 0.34, 0.27 ], share: 0.5 }, fine: 0.0017,
};
const MONKS = {
	nun: { ...BENT, skin: { ...BENT.skin, coats: [ ...BENT.skin.coats, GREENED ] }, form: bent( PAIR.nun.low, PAIR.nun.high, PAIR.nun.arc ) } as Carved, monk: { ...BENT, form: { kind: 'joined', soft: 0.006, of: [ { form: bent( PAIR.monk.low, PAIR.monk.high, Math.PI ) }, { form: KNOB } ] } } as Carved,
	// what the round one is bedded in, and what is struck round its lower end
	fill: { ...POINTING, form: { kind: 'run', straight: true, long: PAIR.shown, line: [ [ - 0.091, - 0.018 ], [ - 0.085, 0.01 ], [ - 0.06, 0.04 ], [ 0, 0.06 ], [ 0.06, 0.04 ], [ 0.085, 0.01 ], [ 0.091, - 0.018 ], [ 0.055, - 0.036 ], [ - 0.055, - 0.036 ] ] } } as Carved,
	collar: { ...POINTING, warped: { length: 0.03, high: 0.0022 }, form: { kind: 'turned', arc: 3.0, straight: true, line: [ [ - 0.017, 0.081 ], [ - 0.004, 0.092 ], [ 0.004, 0.0925 ], [ 0.004, 0.079 ], [ - 0.017, 0.0775 ] ] } } as Carved,
};

/** What grows in the laps: cushions a finger broad, along x. */
const cushion = ( balls: ReadonlyArray<readonly [ x: number, z: number, wide: number, high: number ]> ): Carved => ( {
	surface: 'moss', edge: 0.001, wears: 0.02, marks: [], form: { kind: 'joined', soft: 0.004, of: balls.map( ( [ x, z, wide, high ] ): Placed => ( { form: { kind: 'ball', size: [ wide, 2 * high, 0.8 * wide ] }, at: [ x, 0, z ] } ) ) },
	warped: { length: 0.012, high: 0.0016 }, face: { grain: { length: 0.006, high: 0.0016, fall: 0.5, least: 0.0012 } }, torn: {}, fresh: { colour: [ 0.05, 0.06, 0.02 ], share: 0 },
	straw: { per: 420000, long: [ 0.0016, 0.0046 ], wide: [ 0.0003, 0.0008 ], colours: [ [ 0.1, 0.135, 0.03 ], [ 0.15, 0.175, 0.045 ], [ 0.065, 0.095, 0.022 ], [ 0.2, 0.18, 0.07 ] ] },
	skin: { beds: [ [ 0.07, 0.092, 0.022 ], [ 0.1, 0.12, 0.03 ], [ 0.055, 0.07, 0.02 ] ], band: 40, differ: 0.2, drift: [ 0.02, 0.2 ], mottle: [ [ 0.004, 0.2 ] ], grime: { colour: [ 0.02, 0.022, 0.009 ], most: 0.8, from: 0.05 }, edge: 0.3, top: 0, coats: [ { colour: [ [ 0.16, 0.13, 0.055 ], [ 0.12, 0.09, 0.04 ] ], share: 0.25, cover: 0.6, length: 0.012, roughness: 0.96 } ], roughness: [ 0.96, 0.5 ] }, fine: 0.0009,
} );
const MOSS = [ cushion( [ [ - 0.014, 0, 0.02, 0.006 ], [ 0.001, 0.002, 0.024, 0.009 ], [ 0.016, - 0.001, 0.017, 0.005 ] ] ), cushion( [ [ 0, 0, 0.018, 0.007 ], [ 0.01, 0.003, 0.012, 0.004 ] ] ), cushion( [ [ - 0.026, 0.001, 0.018, 0.005 ], [ - 0.011, - 0.001, 0.023, 0.008 ], [ 0.006, 0.002, 0.02, 0.006 ], [ 0.023, 0, 0.022, 0.008 ] ] ) ];

// ---- stone, oak

/** Stone split along its bed and cut to a rough square with a hammer: thick, no two of one breadth, the largest at the eave. */
const RIVEN: Block = {
	...slab, sides: undefined, size: [ 0.4, 0.018, 0.28 ], differ: 0.025, askew: 0.02, edge: [ 0.0014, 0.0065 ], ragged: { size: 0.013, high: 0.0022 }, chips: { per: 20, deep: [ 0.0012, 0.0095 ], long: [ 3, 8 ], corners: 0.6, corner: [ 0.004, 0.02 ] },
	face: { sheets: [ { length: 0.22, piece: 0.09, high: 0.0015, share: 0.4, worn: 0.8, ragged: 1.1 }, { length: 0.09, piece: 0.035, high: 0.0007, share: 0.4, worn: 0.7, ragged: 1.2 } ], grain: { length: 0.1, high: 0.0014, fall: 0.9, least: 0.002 } }, cracks: { size: 0.22, wide: 0.0009, deep: 0.002, share: 0.05 }, fine: 0.0019,
	skin: { ...slab.skin, beds: [ [ 0.225, 0.2, 0.155 ], [ 0.18, 0.166, 0.138 ], [ 0.265, 0.23, 0.17 ], [ 0.205, 0.178, 0.13 ], [ 0.155, 0.146, 0.128 ] ], differ: 0.2, coats: [ { colour: [ [ 0.15, 0.135, 0.105 ], [ 0.1, 0.095, 0.078 ] ], share: 0.36, cover: 0.5, length: 0.09, gather: [ 0.25, 0.5 ], roughness: 0.92 }, { colour: [ [ 0.42, 0.41, 0.36 ], [ 0.5, 0.49, 0.44 ] ], share: 0.2, cover: 0.65, length: 0.025, sharp: 2.6, gather: [ 0.16, 0.8 ], roughness: 0.95 } ] },
};
/** the courses of a stone roof from the eave up: how long a slate is, how broad most are, how thick */
const SLATES = [ [ 0.42, 0.3, 0.021 ], [ 0.42, 0.29, 0.02 ], [ 0.38, 0.27, 0.019 ], [ 0.35, 0.25, 0.018 ], [ 0.32, 0.225, 0.017 ], [ 0.29, 0.2, 0.0155 ], [ 0.26, 0.18, 0.0145 ], [ 0.235, 0.165, 0.0135 ], [ 0.21, 0.15, 0.0125 ], [ 0.19, 0.135, 0.0115 ], [ 0.175, 0.125, 0.011 ] ] as const;

/** Oak cleft along its rays, thick below and thin above; the rain has taken the soft wood from between the fibres. */
const CLEFT: Timber = {
	...shingle, wood: 'oak', end: 'oakEnd', stem: { ...shingle.stem, radius: 0.26, year: 0.0016 }, size: [ 0.41, 0.0125, 0.112 ], differ: [ 0.012, 0.13, 0.03 ], tapers: [ 0.5, 0.03 ], heart: { up: [ - 0.01, 0.01 ], across: [ 0.1, 0.17 ] },
	broad: { kind: 'split', long: 0.24, wide: 0.012, high: 0.0015 }, narrow: { kind: 'split', long: 0.2, wide: 0.01, high: 0.001 }, askew: 0.012, bowed: 0.0035, cupped: 0.0022, wound: 0.035, edge: [ 0.0008, 0.0034 ], checks: { per: 3.4, long: [ 0.04, 0.22 ], wide: [ 0.0006, 0.0026 ], deep: [ 0.05, 0.3 ] }, fine: [ 0.0022, 0.0009 ],
};
const LATH: Timber = { ...JOINER, wood: 'oak', end: 'oakEnd', stem: GREAT_STEM, size: [ 1.4, 0.022, 0.042 ], broad: { kind: 'split', long: 0.2, wide: 0.012, high: 0.001 }, narrow: { kind: 'split', long: 0.2, wide: 0.01, high: 0.0008 }, ends: SAWN, fine: [ 0.004, 0.0018 ] };

// ---- straw

const { thatch: grass } = TRIBE;
/** Wheat reed, combed and laid butts down: thick, dense, dressed level with a flat bat, cut along the eave with a knife as long as an arm. */
const STRAW: Thatch = {
	...grass, laths: 0.14, apart: 0.06, thick: 0.29, reach: 0.15, sag: 0.003, uneven: 0.005, strays: 0.003, askew: 0.01, aged: 0.05, variants: 4,
	tuft: { ...grass.tuft, blade: 'strawLeaf', stalk: 'straw', blades: 45, stalks: 430, length: [ 1.0, 1.1 ], width: [ 0.0025, 0.006 ], stalkRadius: [ 0.0011, 0.0019 ], held: [ 0.046, 0.014 ], foot: [ 0.046, 0.014 ], tips: [ 0.048, 0.016 ], hangs: 0.004, loose: 0.1, stray: 0.008, bent: 0.03, broken: 0.02, seen: 0.5, bevel: 0.14, locks: undefined, age: [ 0.3, 0.72 ], tipAge: 0.1, motley: 0.45, rows: 12 },
};
/** The ridge's own thick band over it, its lower edge cut straight. */
const RIDGE_STRAW: Thatch = { ...STRAW, thick: 0.13, laths: 0.14, reach: 0.12 };
const HAZEL: Cane = { ...cane, surface: 'hazel', joints: { every: [ 0.09, 0.22 ], high: 0.0005 }, skin: { share: 0.55, long: 0.2, wide: 0.007, thick: 0.0004 }, wood: [ 0.05, 0.25 ], bark: [ 0.4, 0.7 ], oval: 0.12, fine: 0.0025, columns: 22 };

// ---- lead

const LEAD: ThinSheet = {
	surface: 'lead', thick: 0.004, waves: [ { long: 0.2, wide: 0.24, high: 0.0022 }, { long: 0.055, wide: 0.22, high: 0.0007 }, { long: 0.03, wide: 0.03, high: 0.0003 } ], marks: [], torn: {}, fresh: { colour: [ 0.4, 0.41, 0.42 ], share: 0 },
	face: { dishes: [ { size: 0.028, deep: 0.00035, worn: 1 } ], grain: { length: 0.02, high: 0.00035, fall: 0.7, least: 0.003 } },
	skin: { beds: [ [ 0.122, 0.13, 0.143 ], [ 0.104, 0.111, 0.124 ], [ 0.142, 0.15, 0.161 ] ], band: 40, differ: 0.08, drift: [ 0.16, 0.12 ], mottle: [ [ 0.03, 0.06 ], [ 0.009, 0.05 ] ], grime: { colour: [ 0.09, 0.092, 0.094 ], most: 0.55, from: 0.12 }, edge: 0.2, top: 0, coats: [ { colour: [ [ 0.19, 0.2, 0.208 ], [ 0.24, 0.248, 0.253 ] ], share: 0.3, cover: 0.4, length: 0.07, gather: [ 0.3, 0.5 ], roughness: 0.75 }, { colour: [ [ 0.15, 0.155, 0.165 ], [ 0.085, 0.09, 0.1 ] ], share: 0.28, cover: 0.5, length: 0.09, gather: [ 0.3, 0.6 ], roughness: 0.55 } ], roughness: [ 0.6, 0.3 ] }, fine: 0.003,
};
/** how broad a bay is from roll to roll, how long a sheet shows, how high a drip is, and the runs of white and dark the rain draws down it */
const BAYS = { wide: 0.56, long: 0.78, drip: 0.05, pitch: 0.24, white: [ 0.4, 0.41, 0.41 ] as Vec, dark: [ 0.075, 0.079, 0.087 ] as Vec };

// ---- the ridge

/** Olive from copper and iron, brown where it is thin; the crest is cut from a slab and slashed with a knife so that it does not burst in the kiln. */
const OLIVE = glazed( [ [ 0.07, 0.088, 0.018 ], [ 0.098, 0.112, 0.024 ], [ 0.05, 0.068, 0.017 ], [ 0.105, 0.088, 0.02 ] ], [ 0.6, 0.65, 0.6 ], [ 2.3, 1.45, 1.4 ], 0.07 );
const CREST: Stroke[] = [ - 0.105, - 0.035, 0.035, 0.105 ].flatMap( ( x ): Stroke[] => [ - 0.011, 0.011 ].map( ( e ): Stroke => ( { line: [ [ x + 1.35 * e, 0.008 ], [ x + 0.35 * e, 0.037 ] ], wide: [ 0.0016, 0.0009 ], high: 0.0032, cut: true, swell: 'crest' } ) ) );
const RIDGE: Carved = {
	...OLIVE, marks: [], edge: 0.0022, warped: { length: 0.1, high: 0.0022 }, chips: { per: 3, deep: [ 0.0006, 0.008 ], long: [ 3, 8 ] }, fresh: { colour: [ 0.42, 0.17, 0.085 ], share: 0.7 }, skin: { ...TILE_SKIN, beds: [ [ 0.27, 0.11, 0.058 ], [ 0.24, 0.095, 0.052 ], [ 0.3, 0.135, 0.075 ] ], coats: [] }, fine: 0.0013,
	form: { kind: 'joined', soft: 0.005, of: [
		{ form: { kind: 'run', long: 0.31, line: [ [ - 0.1, - 0.118 ], [ - 0.1, - 0.118 ], [ - 0.014, - 0.0165 ], [ 0, - 0.0085 ], [ 0.014, - 0.0165 ], [ 0.1, - 0.118 ], [ 0.1, - 0.118 ], [ 0.0901, - 0.1264 ], [ 0.0901, - 0.1264 ], [ 0.008, - 0.0295 ], [ 0, - 0.0245 ], [ - 0.008, - 0.0295 ], [ - 0.0901, - 0.1264 ], [ - 0.0901, - 0.1264 ] ] } },
		{ form: { kind: 'sawn', thick: 0.0135, line: [ ...sharp( [ - 0.143, - 0.018 ] ), ...[ - 0.105, - 0.035, 0.035, 0.105 ].flatMap( ( x ): Point[] => [ [ x - 0.034, 0.004 ], [ x - 0.034, 0.004 ], [ x - 0.016, 0.026 ], [ x - 0.006, 0.052 ], [ x, 0.0575 ], [ x + 0.006, 0.052 ], [ x + 0.016, 0.026 ], [ x + 0.034, 0.004 ], [ x + 0.034, 0.004 ] ] ), ...sharp( [ 0.143, - 0.018 ] ) ] }, carved: [ { on: 'front', of: CREST }, { on: 'back', of: CREST } ] },
	] },
};
/** the lime between two of them, and the bed under their edges */
const RIDGE_LIME = {
	joint: { ...POINTING, form: { kind: 'run', long: 0.021, line: [ [ - 0.1, - 0.118 ], [ - 0.1, - 0.118 ], [ - 0.014, - 0.014 ], [ 0, - 0.006 ], [ 0.014, - 0.014 ], [ 0.1, - 0.118 ], [ 0.1, - 0.118 ], [ 0.088, - 0.128 ], [ 0.088, - 0.128 ], [ 0, - 0.027 ], [ - 0.088, - 0.128 ], [ - 0.088, - 0.128 ] ] }, warped: { length: 0.02, high: 0.0014 } } as Carved,
	bed: { ...POINTING, form: { kind: 'run', long: 0.4, straight: true, line: [ [ - 0.045, - 0.014 ], [ - 0.045, 0.006 ], [ - 0.01, 0.0075 ], [ 0.004, 0.0065 ], [ 0.012, - 0.004 ], [ 0.014, - 0.015 ] ] } } as Carved,
};

export const EUROPE_ROOFS = {
	materials: MATERIALS, plain: { tile: PLAIN, short: { ...PLAIN, form: flatTile( 0.16 ) } as Carved, lath: LATH }, monks: MONKS, moss: MOSS, riven: RIVEN, slates: SLATES, cleft: CLEFT,
	straw: { roof: STRAW, ridge: RIDGE_STRAW, hazel: HAZEL }, lead: { sheet: LEAD, bays: BAYS, board: { ...LATH, size: [ 2.4, 0.03, 0.12 ] } as Timber }, ridge: { tile: RIDGE, lime: RIDGE_LIME },
};

/** A place in a lap for moss: along the roof, up it, and out of its plane. */
type Lap = readonly [ a: number, b: number, h: number ];
/** Moss in some of the laps, more of it where the roof stays wet. */
function mossed( s: Structure, p: Plane, moss: readonly Carved[], laps: readonly Lap[], share: number ): void {

	const own = s.rng() * 100;
	for ( const [ a, b, h ] of laps ) {

		if ( s.rng() > share * smoothstep( - 0.25, 0.45, noise3( a / 0.35 + own, b / 0.3, 1.7 ) ) ) continue;
		const k = Math.floor( s.rng() * moss.length );
		s.place( carved( s, `moss ${ k }`, moss[ k ], 3 ), spot( p, a, b, h ), way( p, 1, jog( s, 0.08 ) ), way( p, 0, jog( s, 0.1 ), 1 ), { size: 0.55 + 0.75 * s.rng(), older: jog( s, 0.3 ) } );

	}

}

/** Flat tiles in courses, two deep everywhere: their lower ends rest on the last course, their heads on laths. Returns the laps. */
function plainCourses( s: Structure, p: Plane, { tile, short, lath }: { tile: Carved; short: Carved; lath: Timber }, wide: number, courses: number, { gauge = 0.1, last = false } = {} ): Lap[] {

	const { long, wide: broad, thick, camber } = FLAT, step = broad + 0.0032, count = Math.round( wide / step ), tilt = ( thick + 1.25 * camber + 0.001 ) / gauge, laps: Lap[] = [];
	for ( let k = - 1; k < courses; k ++ ) {

		// (under the first course lies one of short tiles, or the rain would run in between two)
		const under = k < 0, top = last && k === courses - 1, b0 = Math.max( 0, k ) * gauge, l = under || top ? 0.16 : long, h0 = under ? - thick - 0.002 : 0, lean = under ? 0.3 * tilt : tilt;
		for ( let i = 0; i <= count; i ++ ) {

			const a = ( i - count / 2 + ( k % 2 ? 0.25 : - 0.25 ) ) * step + jog( s, 0.0016 );
			if ( Math.abs( a ) > wide / 2 + 0.05 ) continue;
			// (a peg has given a little here and there, and that tile hangs lower)
			const b = b0 + jog( s, 0.0035 ) - ( s.rng() < 0.05 ? 0.012 * s.rng() : 0 ), t = lean + jog( s, 0.007 );
			s.place( carved( s, under || top ? 'short tile' : 'plain tile', under || top ? short : tile, under || top ? 6 : 26 ), spot( p, a, b, h0 + jog( s, 0.0007 ) ), way( p, jog( s, 0.011 ), Math.cos( t ), - Math.sin( t ) ), way( p, jog( s, 0.013 ), 0, 1 ), { older: jog( s, 0.25 ) } );
			if ( k > 0 ) for ( const e of [ - 0.3, 0.05, 0.5 ] ) laps.push( [ a + e * step + jog( s, 0.02 ), b - 0.002, thick + camber - 0.0125 + jog( s, 0.001 ) ] );

		}
		const at = b0 + l - 0.034, h = - lean * ( at - b0 ) - 0.012 + h0;
		s.place( timber( s, 'lath', lath, 4, Math.round( ( wide + 0.02 ) * 50 ) / 50 ), spot( p, 0, at, h ), way( p, s.rng() < 0.5 ? 1 : - 1, 0 ), p.out );

	}
	return laps;

}

/** How high the straw of a slope stands at a place, metres out of its plane: where only a few of its ends reach further. */
function topOf( build: Build, of: Structure, p: Plane, wide: number, high: number ): ( a: number, b: number ) => number {

	const cell = 0.035, bin = 0.004, nx = Math.ceil( wide / cell ), ny = Math.ceil( high / cell ), bins = 200, counts = new Uint32Array( nx * ny * bins ), dot = ( a: Readonly<Vec>, b: Readonly<Vec> ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
	for ( const line of build.lines ) {

		if ( line.of !== of.number || line.part !== 'tuft' ) continue;
		const { x, y, at } = line, l = Math.hypot( ...x ), z: Vec = [ ( x[ 1 ] * y[ 2 ] - x[ 2 ] * y[ 1 ] ) / l, ( x[ 2 ] * y[ 0 ] - x[ 0 ] * y[ 2 ] ) / l, ( x[ 0 ] * y[ 1 ] - x[ 1 ] * y[ 0 ] ) / l ], from: Vec = [ at[ 0 ] - p.at[ 0 ], at[ 1 ] - p.at[ 1 ], at[ 2 ] - p.at[ 2 ] ];
		const [ along, up, out ] = [ p.along, p.up, p.out ].map( ( d ) => [ dot( from, d ), dot( x, d ), dot( y, d ), dot( z, d ) ] );
		for ( const { position } of Object.values( build.stock.kinds[ line.kind ].mesh.arrays() ) ) for ( let v = 0; v < position.length; v += 3 ) {

			const X = position[ v ], Y = position[ v + 1 ], Z = position[ v + 2 ], i = Math.floor( ( along[ 0 ] + along[ 1 ] * X + along[ 2 ] * Y + along[ 3 ] * Z + wide / 2 ) / cell ), j = Math.floor( ( up[ 0 ] + up[ 1 ] * X + up[ 2 ] * Y + up[ 3 ] * Z ) / cell ), h = Math.floor( ( out[ 0 ] + out[ 1 ] * X + out[ 2 ] * Y + out[ 3 ] * Z ) / bin );
			if ( i >= 0 && j >= 0 && i < nx && j < ny && h >= 0 && h < bins ) counts[ ( i + j * nx ) * bins + h ] ++;

		}

	}
	let tops = Array.from( { length: nx * ny }, ( _, c ) => {

		let h = bins - 1, seen = 0;
		while ( h > 0 && ( seen += counts[ c * bins + h ] ) < 90 ) h --;
		return h * bin;

	} );
	// (a rod is stiffer than the straw: it bridges the small hollows)
	for ( let pass = 0; pass < 6; pass ++ ) {

		const last = tops, near = ( i: number, j: number ) => last[ Math.max( 0, Math.min( nx - 1, i ) ) + Math.max( 0, Math.min( ny - 1, j ) ) * nx ];
		tops = last.map( ( h, c ) => { const i = c % nx, j = Math.floor( c / nx ); return 0.5 * h + 0.125 * ( near( i - 1, j ) + near( i + 1, j ) + near( i, j - 1 ) + near( i, j + 1 ) ); } );

	}
	const read = ( i: number, j: number ) => tops[ Math.max( 0, Math.min( nx - 1, i ) ) + Math.max( 0, Math.min( ny - 1, j ) ) * nx ];
	return ( a, b ) => {

		const x = ( a + wide / 2 ) / cell - 0.5, y = b / cell - 0.5, i = Math.floor( x ), j = Math.floor( y ), f = x - i, g = y - j;
		return ( read( i, j ) * ( 1 - f ) + read( i + 1, j ) * f ) * ( 1 - g ) + ( read( i, j + 1 ) * ( 1 - f ) + read( i + 1, j + 1 ) * f ) * g;

	};

}

/** The line through some places as a function of the way along it. */
function along( line: readonly Point[] ): { long: number; at: ( t: number ) => Point } {

	const run = [ 0 ];
	for ( let i = 1; i < line.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( line[ i ][ 0 ] - line[ i - 1 ][ 0 ], line[ i ][ 1 ] - line[ i - 1 ][ 1 ] ) );
	const long = run[ run.length - 1 ], on = ( t: number ): Point => {

		let i = 1;
		while ( i < run.length - 1 && run[ i ] < t ) i ++;
		const f = ( t - run[ i - 1 ] ) / ( run[ i ] - run[ i - 1 ] );
		return [ line[ i - 1 ][ 0 ] + ( line[ i ][ 0 ] - line[ i - 1 ][ 0 ] ) * f, line[ i - 1 ][ 1 ] + ( line[ i ][ 1 ] - line[ i - 1 ][ 1 ] ) * f ];

	};
	// (soft metal makes no sharp bend)
	return { long, at: ( t ) => { const q = [ - 0.005, - 0.0025, 0, 0.0025, 0.005 ].map( ( d ) => on( t + d ) ); return [ q.reduce( ( v, e ) => v + e[ 0 ], 0 ) / 5, q.reduce( ( v, e ) => v + e[ 1 ], 0 ) / 5 ]; } };

}

/** A sheet of lead dressed over the end of a drip and over the rolls at its sides; returns what was grown. */
function sheetOver( mesh: Parameters<typeof growCane>[ 0 ], n: ThinSheet, size: readonly [ number, number ], bend: ReturnType<typeof along>, section: ReturnType<typeof along>, seed: number ): ReturnType<typeof mesh.surface> {

	const e = 0.002;
	growSheet( mesh, n, size, ( u, v ) => {

		const t = u + size[ 0 ] / 2, [ x, h ] = section.at( v + size[ 1 ] / 2 ), [ d, y ] = bend.at( t ), [ d0, y0 ] = bend.at( t - e ), [ d1, y1 ] = bend.at( t + e ), l = Math.hypot( d1 - d0, y1 - y0 ) || 1;
		// (out of the slope, and round the corner out of the drip's face)
		return [ x, y + h * ( d1 - d0 ) / l, - ( d - h * ( y1 - y0 ) / l ) ];

	}, seed );
	return mesh.surface( n.surface );

}

export const EUROPE_ROOF_SAMPLES: Readonly<Record<string, Sample<typeof EUROPE_ROOFS>>> = {
	plaintiles: ( build, { plain, moss }, seed ) => {

		const s = build.structure( { age: 0.55, damp: 0.16 }, seed ), p = sloping( 0.84, [ 0, 0.34, 0.1 ] );
		mossed( s, p, moss, plainCourses( s, p, plain, 1.3, 11, { last: true } ), 0.75 );

	},
	monktiles: ( build, { monks, moss, plain }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.12 }, seed ), p = sloping( 0.5, [ 0, 0.42, 0.15 ] ), { shown, apart, nun, thick, lifted } = PAIR, across = 5, up = 3, laps: Lap[] = [];
		for ( let i = 0; i <= across; i ++ ) {

			const a = ( i - across / 2 ) * apart, own = jog( s, 0.004 );
			if ( i < across ) for ( let k = 0; k < up; k ++ ) s.place( carved( s, 'nun', monks.nun, 9 ), spot( p, a + apart / 2 + own + jog( s, 0.004 ), k * shown - 0.055 + jog( s, 0.006 ), nun.high + 0.002 ), way( p, jog( s, 0.012 ), 1, jog( s, 0.003 ) ), way( p, jog( s, 0.02 ), 0, - 1 ), { older: jog( s, 0.2 ) } );
			for ( let k = 0; k < up; k ++ ) {

				const b = k * shown + jog( s, 0.007 ), side = jog( s, 0.0035 ), x = way( p, jog( s, 0.014 ), 1, jog( s, 0.003 ) ), at = spot( p, a + own + side, b, lifted + jog( s, 0.0015 ) );
				s.place( carved( s, 'monk', monks.monk, 12 ), at, x, way( p, jog( s, 0.03 ), 0, 1 ), { older: jog( s, 0.22 ) } );
				s.place( carved( s, 'fill', monks.fill, 5 ), spot( p, a + own + side, b + shown / 2 + 0.007, lifted ), way( p, 0, 1 ), p.out );
				if ( k ) s.place( carved( s, 'collar', monks.collar, 5 ), at, x, way( p, jog( s, 0.1 ), 0, 1 ) );
				for ( const e of [ - 1, 1 ] ) laps.push( [ a + own + e * 0.1, b + 0.25 * s.rng(), 0.018 ], [ a + own + e * 0.1, b + 0.25 * s.rng(), 0.018 ] );

			}

		}
		mossed( s, p, moss, laps, 0.4 );
		// (laths under it, the lowest a board that lifts the eave)
		for ( let k = 0; k < 4; k ++ ) s.place( timber( s, 'lath', { ...plain.lath, size: [ apart * across + 0.12, 0.028, k ? 0.05 : 0.09 ] }, 3 ), spot( p, 0, 0.02 + k * shown, - 0.014 - ( k ? 0 : 0.001 ) - 0.4 * thick ), way( p, 1, 0 ), p.out );

	},
	slates: ( build, { riven, slates, moss, plain }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.17 }, seed ), p = sloping( 0.86, [ 0, 0.3, 0.12 ] ), wide = 1.4, lean = 0.115, laps: Lap[] = [];
		let b0 = 0, h = 0;
		slates.forEach( ( [ long, broad, thick ], k ) => {

			// (the course under the first one is of short slates)
			for ( const under of k ? [ false ] : [ true, false ] ) {

				const l = under ? 0.26 : long, low = under ? - thick - 0.003 : h, tilt = under ? 0.04 : lean;
				for ( let a = - wide / 2 - 0.5 * broad * s.rng() - ( under ? 0.09 : 0 ); a < wide / 2 - 0.07; ) {

					const w = Math.round( Math.min( broad, wide / 2 + 0.06 - a ) * [ 0.62, 0.8, 0.95, 1.12, 1.3 ][ Math.floor( 5 * s.rng() ) ] * 200 ) / 200, x = way( p, jog( s, 0.012 ), Math.cos( tilt ), - Math.sin( tilt ) + jog( s, 0.006 ) ), b = b0 + jog( s, 0.006 );
					if ( a + w > - wide / 2 + 0.04 ) {

						const foot = spot( p, a + w / 2, b, low + thick / 2 + 0.0012 * s.rng() );
						s.place( block( s, 'slate', { ...riven, size: [ l, thick, w ], fine: Math.max( 0.0014, riven.fine * Math.sqrt( l / 0.42 ) ) }, 2 ), [ foot[ 0 ] + x[ 0 ] * l / 2, foot[ 1 ] + x[ 1 ] * l / 2, foot[ 2 ] + x[ 2 ] * l / 2 ], x, way( p, jog( s, 0.008 ), 0, 1 ), { older: jog( s, 0.25 ) } );
						if ( k ) laps.push( [ a + w * s.rng(), b - 0.003, low - 0.002 ], [ a + w, b - 0.002, low - 0.002 ], [ a + w + 0.003, b + 0.05 * s.rng(), low + 0.4 * thick ] );

					}
					a += w + 0.004 + 0.004 * s.rng();

				}

			}
			const gauge = ( long - 0.05 - 0.12 * long ) / 2;
			s.place( timber( s, 'lath', plain.lath, 4 ), spot( p, 0, b0 + long - 0.03, h - lean * ( long - 0.03 ) - 0.013 ), way( p, 1, 0 ), p.out );
			// (each course lies on the top of the last)
			b0 += gauge;
			h += thick + 0.0022 - lean * gauge;

		} );
		mossed( s, p, moss, laps, 0.6 );

	},
	oakshingles: ( build, { cleft, plain }, seed ) => {

		const s = build.structure( { age: 0.93, damp: 0.1 }, seed ), p = sloping( 0.95, [ 0, 0.3, 0.12 ] ), [ long, thick ] = cleft.size, gauge = 0.132, tilt = 0.1, wide = 1.3, mid = tilt + 0.25 * thick / long;
		for ( let row = - 2; row < 8; row ++ ) {

			const under = row < 0, b0 = Math.max( 0, row ) * gauge, l = under ? 0.41 - 0.13 * ( - row ) : row === 7 ? 0.28 : long, low = under ? row * 0.0128 : 0;
			for ( let a = - wide / 2 - 0.09 * s.rng(); a < wide / 2 - 0.02; ) {

				const w = [ 0.082, 0.094, 0.104, 0.114, 0.126 ][ Math.floor( 5 * s.rng() ) ], t = ( under ? 0.7 : 1 ) * mid + jog( s, 0.007 ), x = way( p, jog( s, 0.009 ), Math.cos( t ), - Math.sin( t ) ), foot = spot( p, a + w / 2, b0 + jog( s, 0.007 ), low + thick / 2 + 0.0016 * s.rng() );
				if ( a + w > - wide / 2 + 0.03 ) s.place( timber( s, 'shingle', { ...cleft, size: [ l, thick, w ] }, under ? 2 : 8 ), [ foot[ 0 ] + x[ 0 ] * l / 2, foot[ 1 ] + x[ 1 ] * l / 2, foot[ 2 ] + x[ 2 ] * l / 2 ], x, way( p, jog( s, 0.022 ), 0, 1 ), { older: jog( s, 0.12 ) } );
				a += w + 0.003 + 0.004 * s.rng();

			}
			if ( ! under ) s.place( timber( s, 'lath', { ...plain.lath, size: [ wide, 0.024, 0.05 ] }, 4 ), spot( p, 0, b0 + l - 0.05, - tilt * ( l - 0.05 ) - 0.016 ), way( p, 1, 0 ), p.out );

		}

	},
	// the eave of a cottage and the band of its ridge, held down by hazel rods and the spars that are bent over them
	strawroof: ( build, { straw: of }, seed ) => {

		const pitch = 0.87, half = 0.95, bearing = { age: 0.42, damp: 0.05 }, p = sloping( pitch, [ 0, 0.16, 0.45 ] ), main = build.structure( bearing, seed ), band = build.structure( { ...bearing, age: 0.36 }, seed + 1 ), from = 0.88;
		thatch( main, of.roof, { eave: [ spot( p, - half, 0 ), spot( p, half, 0 ) ], up: p.up, length: 2.3, covered: 2.2 } );
		// (its own laths lie in the straw beneath)
		const lies = topOf( build, main, p, 2 * half, 1.4 )( 0, from ) - 0.09, q: Plane = { ...p, at: spot( p, 0, from, lies ) };
		thatch( band, of.ridge, { eave: [ spot( q, - half, 0 ), spot( q, half, 0 ) ], up: p.up, length: 1.95, covered: 1.75 } );
		const s = build.structure( { age: 0.5, damp: 0.04 }, seed + 2 ), top = topOf( build, band, q, 2 * half, 1.2 );
		let count = 0;
		/** A rod pressed into the straw from one place to another. */
		const rod = ( a0: number, b0: number, a1: number, b1: number, r: number, lifted = 0 ) => {

			const n = Math.max( 4, Math.round( Math.hypot( a1 - a0, b1 - b0 ) / 0.05 ) ), own = count ++, points = Array.from( { length: n + 1 }, ( _, k ): Vec => { const t = k / n, a = a0 + ( a1 - a0 ) * t, b = b0 + ( b1 - b0 ) * t + 0.004 * noise3( 5 * a, own * 3.1, 2.2 ); return [ a, top( a, b ) + 0.6 * r + lifted + 0.002 * noise3( 9 * a, own, 5.1 ), - b ]; } );
			s.place( s.kind( 'ligger', [ own ], 1, ( mesh, seeded ) => growCane( mesh, of.hazel, points, r, seeded ) ), q.at, q.along, q.out, { older: jog( s, 0.15 ) } );

		};
		/** A spar over a rod: a split twig bent like a hairpin, both its ends driven in. */
		const spar = ( a: number, b: number, turned: number, r: number ) => {

			const c = Math.cos( turned ), d = Math.sin( turned ), h = top( a, b ), points = ( [ [ - 0.021, - 0.035 ], [ - 0.017, - 0.004 ], [ - 0.01, r + 0.0045 ], [ 0, 1.3 * r + 0.0065 ], [ 0.01, r + 0.0045 ], [ 0.017, - 0.004 ], [ 0.021, - 0.035 ] ] as const ).map( ( [ e, y ] ): Vec => [ a + e * c, h + y, - b - e * d ] );
			s.place( s.kind( 'spar', [ count ++ ], 1, ( mesh, seeded ) => growCane( mesh, { ...of.hazel, joints: { every: [ 0.3, 0.4 ], high: 0.0002 }, fine: 0.002, columns: 12 }, points, 0.0036, seeded ) ), q.at, q.along, q.out, { older: jog( s, 0.2 ) } );

		};
		const rows = [ 0.12, 0.37, 0.62 ], step = 0.24;
		rows.forEach( ( b, k ) => {

			rod( - half - 0.02, b, 0.13 - 0.2 * k, b + jog( s, 0.006 ), 0.0082 );
			rod( 0.05 - 0.2 * k, b + 0.012, half + 0.02, b + jog( s, 0.006 ), 0.0078 );
			for ( let a = - half + 0.07; a < half; a += 0.155 ) spar( a + jog( s, 0.015 ), b + 0.003, Math.PI / 2 + jog( s, 0.25 ), 0.008 );
			if ( k === 2 ) return;
			// (between two rows the rods cross)
			for ( let i = - 5; i <= 4; i ++ ) for ( const e of [ 1, - 1 ] ) {

				const a = ( i + 0.5 ) * step, a0 = a - e * step / 2, a1 = a + e * step / 2;
				if ( Math.max( Math.abs( a0 ), Math.abs( a1 ) ) > half + 0.02 ) continue;
				rod( a0 + jog( s, 0.006 ), b + 0.008, a1 + jog( s, 0.006 ), rows[ k + 1 ] - 0.006, 0.0062, e > 0 ? 0.0035 : 0.012 );
				if ( e > 0 ) spar( a + jog( s, 0.004 ), b + 0.125, 0.3, 0.013 );

			}

		} );

	},
	// four bays of a church's roof, two sheets high: each sheet goes over the roll at its right and up to the top of the one at its left
	leadroof: ( build, { lead, plain }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.03 }, seed ), { sheet: n, bays, board } = lead, { wide, long, drip, pitch } = bays, p = sloping( pitch, [ 0, 0.42, 0.62 ] );
		const round = ( x: number, r: number, from: number, to: number ) => Array.from( { length: 21 }, ( _, k ): Point => { const a = ( from + ( to - from ) * k / 20 ) * Math.PI / 180; return [ x + r * Math.cos( a ), 0.02 + r * Math.sin( a ) ]; } );
		const l = - wide / 2, r = wide / 2, section = along( [ ...round( l, 0.0255, 85, - 15 ), [ l + 0.03, 0.005 ], [ l + 0.038, 0.0015 ], [ l + 0.055, 0 ], [ r - 0.06, 0 ], [ r - 0.043, 0.001 ], [ r - 0.0345, 0.0075 ], ...round( r, 0.031, 195, - 15 ), [ r + 0.0345, 0.0085 ], [ r + 0.043, 0.006 ], [ r + 0.06, 0.0052 ], [ r + 0.082, 0.0052 ] ] );
		for ( let j = 0; j < 2; j ++ ) {

			const up = long + ( j ? 0.02 : 0.03 ), fall = drip - 0.006, bend = along( [ [ - 0.005, - fall ], [ - 0.005, - 0.012 ], [ - 0.0015, - 0.0035 ], [ 0.007, 0 ], [ up, 0 ] ] ), size = [ bend.long, section.long ] as const;
			for ( let i = 0; i < 4; i ++ ) {

				const kind = s.kind( 'lead', [ j ], 4, ( mesh, own ) => {

					// (laid flat first, then over the drip and the rolls)
					const grown = sheetOver( mesh, n, size, bend, section, own ), { tone, position } = grown, o = own % 971;
					for ( let v = 0; v < grown.count; v ++ ) {

						// (what the rain has washed down: white below the drip and the rolls' feet, dark along the middle)
						const x = position.get( 3 * v ), d = - position.get( 3 * v + 2 ), h = position.get( 3 * v + 1 ), beside = Math.exp( - Math.max( 0, wide / 2 - Math.abs( x ) - 0.035 ) / 0.05 ), below = smoothstep( 0.1, 0.95, d / long ), run = noise3( x / 0.013 + o, d / 0.42, 1.3 ) + 0.55 * noise3( x / 0.0052, d / 0.2 + o, 7.9 ) + 0.4 * noise3( x / 0.06 + o, d / 0.3, 3.7 );
						const white = 0.26 * smoothstep( 0.28, 0.95, run + 0.42 * beside + 0.38 * below - 0.12 ), dark = 0.3 * smoothstep( 0.3, 1, - run + 0.35 * noise3( x / 0.12, d / 0.5, o ) ) * ( 1 - 0.6 * beside ) + ( h < - 0.012 ? 0.25 : 0 ), t = tone.slice( 4 * v, 4 * v + 4 );
						for ( let c = 0; c < 3; c ++ ) {

							t[ c ] += ( bays.dark[ c ] - t[ c ] ) * dark;
							t[ c ] += ( bays.white[ c ] - t[ c ] ) * white;

						}

					}

				} );
				s.place( kind, spot( p, ( i - 1.5 ) * wide, j * long, j * drip + 0.00004 * i ), way( p, 1, 0 ), p.out, { older: jog( s, 0.12 ) } );

			}

		}
		// (the boards it lies on, and the one behind the eave's drip)
		for ( let k = 0; k < 7; k ++ ) s.place( timber( s, 'board', { ...board, size: [ 2.3, 0.024, 0.195 ] }, 3 ), spot( p, 0, 0.104 + k * 0.2, - 0.0155 ), way( p, 1, 0 ), p.out );
		s.place( timber( s, 'fascia', { ...plain.lath, size: [ 2.3, 0.028, 0.13 ] }, 1 ), spot( p, 0, 0.018, - 0.094 ), way( p, 1, 0 ), way( p, 0, - 1 ) );

	},
	// the top of a tiled roof
	cresttiles: ( build, { ridge, plain, moss }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.12 }, seed ), pitch = 0.87, high = 0.72, slope = 0.675, wide = 1.3, front = sloping( pitch, [ 0, high - slope * Math.sin( pitch ), slope * Math.cos( pitch ) ] ), back: Plane = { at: [ 0, front.at[ 1 ], - front.at[ 2 ] ], along: [ - 1, 0, 0 ], up: [ 0, front.up[ 1 ], - front.up[ 2 ] ], out: [ 0, front.out[ 1 ], - front.out[ 2 ] ] };
		mossed( s, front, moss, plainCourses( s, front, plain, wide, 6, { last: true } ), 0.4 );
		plainCourses( s, back, plain, wide, 6, { last: true } );
		// (the ridge's sides lie on the uppermost tiles, a finger of lime between)
		const top = high + 0.048, step = 0.322, edge = slope - 0.118;
		for ( let i = 0; i < 4; i ++ ) {

			const x = ( i - 1.5 ) * step;
			s.place( carved( s, 'ridge tile', ridge.tile, 4 ), [ x + jog( s, 0.002 ), top + jog( s, 0.003 ), jog( s, 0.003 ) ], [ s.rng() < 0.5 ? 1 : - 1, jog( s, 0.007 ), jog( s, 0.009 ) ], [ 0, 1, jog( s, 0.012 ) ], { older: jog( s, 0.2 ) } );
			if ( i ) s.place( carved( s, 'joint', ridge.lime.joint, 3 ), [ x - step / 2, top - 0.0005, 0 ], X, Y );

		}
		for ( const p of [ front, back ] ) for ( let i = 0; i < 4; i ++ ) s.place( carved( s, 'ridge bed', ridge.lime.bed, 4 ), spot( p, ( i - 1.5 ) * step, edge, 0.012 ), way( p, 1, jog( s, 0.006 ) ), p.out );

	},
};
