// Metals, and what is painted on them. The bright face of one is a coat a hair thick in the numbers of what is made of
// it, so that one number says how much is left; what it is here is what lies under that.
import { type Materials, type Mineral, LICHEN, NONE } from './Weather.ts';
import { clay } from './Earth.ts';
import { lime } from './Lime.ts';

/** forged iron: the black scale of the fire, and the rust that comes through it */
export const iron: Mineral = {
	kind: 'mineral', shine: 0.5,
	grain: { side: 0.05, texels: 1024, rough: { length: 0.003, high: 0.00009, fall: 0.75 }, grains: [ { size: 0.0005, high: 0.00005, differ: 0.35, share: 0.6 }, { size: 0.0013, high: 0.00008, differ: 0.35, share: 0.2 } ], pits: [ { every: 0.0022, radius: [ 0.0001, 0.0006 ], deep: 0.6, share: 0.4 } ], shade: 0.35, stain: 0.2 },
	weathering: { grime: { colour: [ 0.15, 0.062, 0.03 ], open: 0.6, low: 0.75 }, lichen: { ...LICHEN, share: 0 }, soaked: [ 0.5, 0.45, 0.42 ], slick: 0.35, moss: 0 },
};
const sheen = { ...iron, shine: 0.4, grain: { ...iron.grain, rough: { length: 0.004, high: 0.00003, fall: 0.75 }, grains: [ { size: 0.0005, high: 0.00002, differ: 0.12, share: 0.5 } ], pits: [ { every: 0.004, radius: [ 0.0001, 0.0004 ], deep: 0.5, share: 0.25 } ], shade: 0.18, stain: 0.05 } } as const satisfies Mineral;
export const steel: Mineral = { ...sheen, finish: { shine: 0.5, grain: 0.5, metal: true }, weathering: { ...iron.weathering, grime: { colour: [ 0.075, 0.058, 0.042 ], open: 0.1, low: 0.45 } } }, enamel: Mineral = { ...sheen, shine: 0.25, finish: { shine: 0.5, grain: 0.1 }, weathering: { ...iron.weathering, grime: { colour: [ 0.1, 0.085, 0.065 ], open: 0.1, low: 0.45 } } };
/** a coat brushed on, as fine as its colours were ground */
const brushed = { ...clay.grain, rough: { length: 0.006, high: 0.00006, fall: 0.7 }, grains: [ { size: 0.0006, high: 0.00004, differ: 0.1, share: 0.6 } ], pits: [ { every: 0.008, radius: [ 0.0002, 0.0007 ], deep: 0.6, share: 0.12 } ], shade: 0.2, stain: 0.04 } as const satisfies Mineral[ 'grain' ];

export const METALS = {
	iron,
	/** iron and steel, aluminium: bright or dull by their coat */
	steel,
	/** copper with gold burnt on, brass, bronze: metal where its face is whole, its rust beside it */
	gilt: { ...sheen, finish: { shine: 0.5, grain: 0.35, metal: true }, weathering: { ...iron.weathering, grime: { colour: [ 0.09, 0.055, 0.03 ], open: 0.2, low: 0.75 } } },
	/** the same out of doors for a few hundred years: dull all over, and the dust of the court lies in whatever is cast into it */
	courtBronze: { ...sheen, finish: { shine: 0.34, grain: 0.8, metal: true }, weathering: { ...iron.weathering, grime: { colour: [ 0.135, 0.125, 0.1 ], open: 0.16, low: 0.9 } } },
	bronze: { ...sheen, finish: { shine: 0.5, grain: 0.6, metal: true }, weathering: { ...iron.weathering, grime: { colour: [ 0.06, 0.05, 0.038 ], open: 0.12, low: 0.5 } } },
	/** copper as a smith beats it out: the brown of years, and bright where it is rubbed */
	copper: { ...sheen, finish: { shine: 0.5, grain: 0.3, metal: true }, weathering: { ...iron.weathering, grime: { colour: [ 0.05, 0.028, 0.018 ], open: 0.08, low: 0.5 } } },
	/** lead on a roof; the same where it hardly rains */
	lead: { ...steel, shine: 0.4, finish: undefined, weathering: { ...steel.weathering, grime: { colour: [ 0.1, 0.1, 0.098 ], open: 0.08, low: 0.5 }, moss: 0.25 } },
	dullLead: { ...steel, finish: { shine: 0.28, grain: 0.7, metal: false } },
	// zinc in the open air: a grey bloom grows over it that mirrors nothing
	zinc: { ...steel, grain: { ...steel.grain, shade: 0.05 }, finish: { shine: 0.5, grain: 0.25, metal: true }, weathering: { ...steel.weathering, grime: { colour: [ 0.3, 0.305, 0.305 ], open: 0.3, low: 0.2 } } },
} as const satisfies Materials;

/** Coats. */
export const COATS = {
	/** paint on metal; the same gone dull */
	enamel,
	dullPaint: { ...enamel, finish: { shine: 0.35, grain: 0.35 } },
	// flakes of aluminium in a smooth lacquer
	aluminiumPaint: { ...steel, shine: 0.5, grain: { ...steel.grain, rough: { length: 0.004, high: 0.000004, fall: 0.75 }, pits: [], shade: 0.02, stain: 0 }, finish: { shine: 0.5, grain: 0.05, metal: true } },
	// a coat rolled or sprayed on in a works: as level as water, with the least of an orange's skin in it
	coilCoat: { ...enamel, shine: 0.32, finish: { shine: 0.42, grain: 0 }, grain: { ...enamel.grain, rough: { length: 0.006, high: 0.000006, fall: 0.7 }, grains: [ { size: 0.0016, high: 0.000004, differ: 0.01, share: 0.5 } ], pits: [], shade: 0.03, stain: 0.01 }, weathering: { ...enamel.weathering, grime: { colour: [ 0.2, 0.18, 0.145 ], open: 0.05, low: 0.35 } } },
	/** a sheet of cells that make current of the sun; water that stands, and on it a film of oil and dust */
	solarCell: { ...enamel, shine: 0.6, finish: { shine: 0.6, grain: 0 } },
	water: { ...enamel, shine: 0.5, finish: { shine: 0.5, grain: 0 } },
	// lacquer: hairlines run through its hard coat, finer than any point of its mesh
	lacquer: { ...clay, shine: 0.22, grain: { ...brushed, cracks: { size: 0.05, width: 0.0004, deep: 0.0003, share: 0.32 } }, finish: { shine: 0.62, grain: 0.06 }, weathering: { grime: { colour: [ 0.13, 0.1, 0.075 ], open: 0.12, low: 0.5 }, lichen: NONE, soaked: [ 0.62, 0.6, 0.58 ], slick: 0.12, moss: 0 } },
	/** iron scale and powdered glass burnt on a pane */
	glassPaint: { ...lime, shine: 0.2, grain: { ...lime.grain, rough: { length: 0.004, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0007, high: 0.00003, differ: 0.12, share: 0.5 } ], pits: [], shade: 0.12, stain: 0.05 } },
	// what is painted is dull, and the gold on it bright
	gildedPaint: { ...clay, shine: 0.16, grain: brushed, finish: { shine: 0.5, grain: 0.3, metal: true }, weathering: { grime: { colour: [ 0.1, 0.08, 0.06 ], open: 0.16, low: 0.45 }, lichen: NONE, soaked: [ 0.6, 0.58, 0.56 ], slick: 0.12, moss: 0 } },
} as const satisfies Materials;
