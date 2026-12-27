// What works make and no quarry or field has: plastics and foils, wax, tar, and lamps that shine.
import { type Materials, type Mineral, NONE } from './Weather.ts';
import { lime } from './Lime.ts';
import { GREYING, stone } from './Stone.ts';

/** What is moulded or cast in one go: hardly a grain, a soft shine. */
const plastic: Mineral = { ...lime, shine: 0.45, grain: { ...lime.grain, rough: { length: 0.003, high: 0.000012, fall: 0.8 }, grains: [ { size: 0.0006, high: 0.000008, differ: 0.05, share: 0.4 } ], pits: [], cracks: undefined, shade: 0.06, stain: 0.02 }, weathering: { grime: { colour: [ 0.16, 0.14, 0.11 ], open: 0.1, low: 0.45 }, lichen: NONE, soaked: [ 0.8, 0.78, 0.75 ], slick: 0.1, moss: 0 } };
/** a leaf of plastic on a wire */
const plasticLeaf: Mineral = { ...plastic, shine: 0.35, finish: { shine: 0.45, grain: 0.3 }, through: { colour: [ 0.7, 1, 0.25 ], share: 0.3 } };
/** Something behind which a lamp is, or that shines itself: how bright. */
const shining = ( glows: number ): Mineral => ( { ...plastic, shine: 0.5, finish: { shine: 0.5, grain: 0 }, glows } );

/** Plastics. */
export const PLASTICS = {
	plastic, plasticLeaf,
	/** rubber, cured: black or coloured, and duller than any plastic */
	rubber: { ...plastic, shine: 0.3, grain: { ...plastic.grain, rough: { length: 0.003, high: 0.00003, fall: 0.8 }, shade: 0.1, stain: 0.05 } },
	/** a leaf that lives, with the sun behind it */
	sunlitLeaf: { ...plasticLeaf, shine: 0.5, finish: { shine: 0.55, grain: 0.1 }, through: { colour: [ 0.45, 0.78, 0.2 ], share: 0.25 } },
	// foil: tough, thin and slippery, and most of the light comes through it
	foil: { ...plastic, shine: 0.45, finish: { shine: 0.45, grain: 0.05 }, grain: { ...plastic.grain, pits: [], shade: 0.02, stain: 0.01 }, through: { colour: [ 0.94, 0.96, 0.97 ], share: 0.55 } },
	// a glass tube, white from the powder that lines it
	lampTube: { ...plastic, shine: 0.5, finish: { shine: 0.62, grain: 0 } },
} as const satisfies Materials;

/** What bees and tallow give. */
export const WAXES = {
	// light goes a little way into it
	wax: { ...plastic, shine: 0.4, finish: undefined, through: { colour: [ 1, 0.82, 0.52 ], share: 0.18 } },
} as const satisfies Materials;

/** Tar. */
export const TARS = {
	bitumen: { ...lime, shine: 0.55, grain: { ...lime.grain, rough: { length: 0.006, high: 0.00008, fall: 0.8 }, grains: [ { size: 0.001, high: 0.00004, differ: 0.12, share: 0.2 } ], pits: [], cracks: undefined, shade: 0.1, stain: 0.05 }, weathering: { grime: { colour: [ 0.13, 0.115, 0.09 ], open: 0.2, low: 0.6 }, lichen: NONE, soaked: [ 0.8, 0.8, 0.8 ], slick: 0.2, moss: 0 } },
	// crushed slate pressed into it
	roofingFelt: { ...lime, shine: 0.3, grain: { side: 0.12, texels: 1024, rough: { length: 0.004, high: 0.0002, fall: 0.7 }, grains: [ { size: 0.0012, high: 0.00042, differ: 0.6, share: 0.92 }, { size: 0.0007, high: 0.00018, differ: 0.4, share: 0.7 } ], pits: [], shade: 0.45, stain: 0.06 }, weathering: { grime: { colour: [ 0.13, 0.115, 0.085 ], open: 0.25, low: 0.5 }, lichen: NONE, soaked: [ 0.6, 0.58, 0.55 ], slick: 0.3, moss: 0.4 } },
	// stones and sand in it, and the tar in its cracks where it is whole
	asphalt: { ...stone, shine: 0.32, finish: { shine: 0.5, grain: 0.25 }, grain: { ...stone.grain, side: 0.16, rough: { length: 0.005, high: 0.0003, fall: 0.6 }, grains: [ { size: 0.0011, high: 0.0003, differ: 0.3, share: 0.8 }, { size: 0.0026, high: 0.0003, differ: 0.25, share: 0.4 } ], pits: [ { every: 0.005, radius: [ 0.0003, 0.0012 ], deep: 0.8, share: 0.4 } ], shade: 0.4, stain: 0.08 }, weathering: { ...GREYING, grime: { colour: [ 0.15, 0.135, 0.11 ], open: 0.12, low: 0.3 }, moss: 0.2 } },
} as const satisfies Materials;

/** Lamps. */
export const LAMPS = {
	/** a sheet of plastic with lamps behind it; a tube full of gas; a sheet that shines all over; a bare lamp */
	lightBox: shining( 3 ),
	tubeLight: shining( 14 ),
	screenLight: shining( 3.4 ),
	lampLight: shining( 26 ),
	/** a strip in a joint; a lamp's sheet; foil with lamps behind it */
	stripLight: shining( 9 ),
	sheetLight: shining( 3.2 ),
	foilLight: shining( 1.5 ),
} as const satisfies Materials;
