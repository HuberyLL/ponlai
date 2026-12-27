// Lime, gypsum and cement, and what is cast, plastered and painted with them.
import { type Materials, type Mineral, LICHEN, NONE, dry } from './Weather.ts';
import { GREYING } from './Stone.ts';

/** slaked lime with sharp sand in it, brushed over with lime again every few years */
export const lime: Mineral = {
	kind: 'mineral', shine: 0.2,
	grain: { side: 0.14, texels: 1024, rough: { length: 0.006, high: 0.0003, fall: 0.7 }, grains: [ { size: 0.0009, high: 0.0002, differ: 0.1, share: 0.6 }, { size: 0.0022, high: 0.0003, differ: 0.12, share: 0.12 } ], pits: [ { every: 0.006, radius: [ 0.0002, 0.0012 ], deep: 0.7, share: 0.25 } ], cracks: { size: 0.03, width: 0.0002, deep: 0.0004, share: 0.3 }, shade: 0.22, stain: 0.05 },
	weathering: { grime: { colour: [ 0.24, 0.205, 0.15 ], open: 0.1, low: 0.6 }, lichen: { ...LICHEN, share: 0.05 }, soaked: [ 0.5, 0.47, 0.44 ], slick: 0.3, moss: 0.9 },
};
/** cement as it was cast */
export const concrete: Mineral = { ...lime, shine: 0.25, grain: { ...lime.grain, rough: { length: 0.008, high: 0.00016, fall: 0.75 }, grains: [ { size: 0.0009, high: 0.0001, differ: 0.12, share: 0.7 }, { size: 0.0024, high: 0.00008, differ: 0.1, share: 0.3 } ], pits: [ { every: 0.009, radius: [ 0.0002, 0.0009 ], deep: 0.9, share: 0.25 } ], cracks: undefined, shade: 0.2, stain: 0.07 }, weathering: GREYING };
const film = { ...lime.grain, rough: { length: 0.004, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0008, high: 0.00003, differ: 0.08, share: 0.5 } ], pits: [], cracks: undefined, shade: 0.1, stain: 0.04 } as const satisfies Mineral[ 'grain' ];

/** Lime and gypsum. */
export const LIMES = {
	lime,
	/** lime with earth of a colour in it: the dirt on it is thin and grey */
	limewash: { ...lime, shine: 0.16, weathering: { ...lime.weathering, grime: { colour: [ 0.16, 0.12, 0.09 ], open: 0.05, low: 0.4 }, lichen: { ...lime.weathering.lichen, share: 0 }, moss: 0.5 } },
	// colours laid on wet lime: they are in it, not on it
	fresco: { ...lime, shine: 0.14, grain: { ...lime.grain, shade: 0.12 }, weathering: { ...lime.weathering, grime: { colour: [ 0.3, 0.25, 0.18 ], open: 0.05, low: 0.4 }, lichen: { ...lime.weathering.lichen, share: 0 }, moss: 0.3 } },
	gypsum: dry( lime, 0.08 ),
	// a wall's render under a masonry paint that a roller has laid on; sand of three colours in a clear binder, thrown on with a spray gun
	render: { ...lime, shine: 0.18, grain: { ...lime.grain, rough: { length: 0.005, high: 0.00022, fall: 0.75 }, grains: [ { size: 0.0012, high: 0.00016, differ: 0.06, share: 0.6 }, { size: 0.0032, high: 0.00022, differ: 0.05, share: 0.3 } ], cracks: undefined, shade: 0.16, stain: 0.04 }, weathering: { grime: { colour: [ 0.17, 0.155, 0.125 ], open: 0.14, low: 0.5 }, lichen: NONE, soaked: [ 0.6, 0.58, 0.55 ], slick: 0.2, moss: 0.3 } },
	sandCoat: { ...lime, shine: 0.4, grain: { ...lime.grain, side: 0.13, rough: { length: 0.003, high: 0.00016, fall: 0.6 }, grains: [ { size: 0.0011, high: 0.00024, differ: 0.62, share: 0.85 }, { size: 0.0021, high: 0.0004, differ: 0.55, share: 0.5 } ], pits: [ { every: 0.004, radius: [ 0.0002, 0.0007 ], deep: 0.7, share: 0.3 } ], cracks: undefined, shade: 0.3, stain: 0.05 }, weathering: { ...lime.weathering, grime: { colour: [ 0.1, 0.09, 0.075 ], open: 0.12, low: 0.45 }, lichen: NONE, moss: 0.2 } },
	// paint: on plaster dull and chalky, or a hard film of oil
	wallPaint: { ...lime, shine: 0.25, grain: film, weathering: { ...lime.weathering, grime: { colour: [ 0.2, 0.165, 0.115 ], open: 0.1, low: 0.4 }, lichen: NONE, moss: 0 } },
	oilPaint: { ...lime, shine: 0.5, grain: film, weathering: { ...lime.weathering, grime: { colour: [ 0.13, 0.115, 0.085 ], open: 0.1, low: 0.4 }, lichen: NONE, moss: 0 } },
	// mineral wool and starch, pressed into a board and brushed over with white
	fibreboard: { ...lime, shine: 0.12, grain: { ...lime.grain, rough: { length: 0.004, high: 0.00016, fall: 0.6 }, grains: [ { size: 0.0009, high: 0.00012, differ: 0.08, share: 0.7 } ], pits: [ { every: 0.0052, radius: [ 0.0003, 0.0009 ], deep: 1, share: 0.5 } ], cracks: undefined, shade: 0.4, stain: 0.04 }, weathering: { ...lime.weathering, grime: { colour: [ 0.3, 0.27, 0.22 ], open: 0.06, low: 0.2 }, lichen: NONE, moss: 0 } },
} as const satisfies Materials;

/** Cement. */
export const CEMENTS = {
	concrete,
	// what lay against a varnished board: the skin of the cement, as smooth as that was
	smoothConcrete: { ...concrete, shine: 0.32, grain: { ...concrete.grain, rough: { length: 0.012, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0012, high: 0.00001, differ: 0.06, share: 0.6 } ], pits: [ { every: 0.007, radius: [ 0.0002, 0.0007 ], deep: 0.8, share: 0.16 } ], shade: 0.16, stain: 0.06 } },
	// the coarse face of a block pressed from an almost dry mix: more holes than skin
	pressedConcrete: { ...concrete, shine: 0.2, grain: { ...concrete.grain, side: 0.16, rough: { length: 0.006, high: 0.0004, fall: 0.6 }, grains: [ { size: 0.0013, high: 0.0004, differ: 0.2, share: 0.85 }, { size: 0.003, high: 0.0005, differ: 0.2, share: 0.4 } ], pits: [ { every: 0.0045, radius: [ 0.0004, 0.0013 ], deep: 0.9, share: 0.45 } ], shade: 0.42 } },
	// sprayed thin into a mould on a net of glass fibres: fine as paper, matt, a pinhole here and there
	fibreConcrete: { ...concrete, shine: 0.2, grain: { ...concrete.grain, rough: { length: 0.004, high: 0.00005, fall: 0.8 }, grains: [ { size: 0.0006, high: 0.00004, differ: 0.05, share: 0.6 } ], pits: [ { every: 0.018, radius: [ 0.0003, 0.0009 ], deep: 0.6, share: 0.2 } ], cracks: undefined, shade: 0.12, stain: 0.05 }, weathering: { grime: { colour: [ 0.18, 0.165, 0.135 ], open: 0.12, low: 0.5 }, lichen: NONE, soaked: [ 0.6, 0.58, 0.55 ], slick: 0.2, moss: 0.1 } },
	// cement and sand, in the joints and behind the tiles
	cement: { ...lime, shine: 0.2, weathering: { ...lime.weathering, grime: { colour: [ 0.075, 0.068, 0.055 ], open: 0.16, low: 0.5 }, lichen: NONE, moss: 0.25 } },
} as const satisfies Materials;
