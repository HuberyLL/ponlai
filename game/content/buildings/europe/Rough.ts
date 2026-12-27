// What the poor of medieval Europe, the people of the north and whoever built in a hurry took: round wood with
// its bark half off, moss, clay, turf and hazel. A house of it needs an axe and a knife.
//
// The logs of a wall are 0.18 to 0.28 m thick; each lies in the last, which is hollowed for it, and at a corner
// they pass one another by a foot. The trunks of a stockade are as thick, side by side, their heads hewn to
// points. Turf is cut 0.3 by 0.45 m and 0.1 thick and lies on birch bark, held by a log along the eave.
import type { MasonryBlock as Block, Bundle, Cane, PlasterCoat as Coat, Log, PartMaterial, Timber } from '../../../../packages/render/building.ts';
import type { CoatedTimber } from '../Laying.ts';
import type { Hurdled, Logged, Paled, PoleRail } from '../RoundWood.ts';
import { TRIBE } from '../Tribe.ts';
import { COVERS, type Scales, type Turf } from './Coverings.ts';
import { EUROPE_ROOFS } from './Roofs.ts';
import { EUROPE_WALLS } from './Walls.ts';

const { log } = TRIBE, blade = TRIBE.materials.blade as Extract<PartMaterial, { kind: 'sheet' }>, { wattle } = EUROPE_WALLS;

const MATERIALS: Record<string, PartMaterial> = {
	yarn: TRIBE.materials.yarn, fibre: TRIBE.materials.fibre,
	// green at its foot, straw at its tips and after a dry summer
	grass: { ...blade, gloss: 0.6, through: [ 0.75, 1, 0.3 ], share: 0.4, vein: [ 0.6, 0.72, 0.4 ], ages: [ [ 0.105, 0.17, 0.035 ], [ 0.15, 0.205, 0.05 ], [ 0.235, 0.235, 0.085 ], [ 0.345, 0.29, 0.14 ], [ 0.3, 0.235, 0.13 ], [ 0.11, 0.085, 0.055 ] ], weathering: { ...blade.weathering, bleach: 0.12, moss: 0 } },
};

// ---- stems
/** Pine as it stands in a wall: hewn a little flatter on two sides, its bark in strips. */
const WALL_LOG: Log = { ...log, length: 4, radius: [ 0.125, 0.105 ], crooked: 0.028, bends: 1.7, lies: 0.3, knots: { per: 1.6, radius: [ 0.012, 0.034 ], swell: 0.008, stub: 0.015 }, cracks: { count: 11, run: [ 0.2, 1.5 ], wide: [ 0.0006, 0.007 ], deep: 0.024 }, flats: { per: 9, run: [ 0.12, 0.5 ], deep: 0.006 }, skin: { share: 0.1, wide: 0.03, long: 0.6, thick: 0.002 }, ends: [ { reach: 0.012, bites: 22, broken: 0.08 }, { reach: 0.014, bites: 20, broken: 0.1 } ], age: 0.68, fine: [ 0.0014, 0.0032 ] };
/** A trunk hewn to a point. */
const PALE: Log = { ...WALL_LOG, length: 3, radius: [ 0.115, 0.095 ], crooked: 0.03, lies: 1, skin: { share: 0.66, wide: 0.07, long: 0.9, thick: 0.005 }, ends: [ { reach: 0.03, bites: 12, broken: 0.1 }, { reach: 0.002, bites: 3, broken: 0, point: { long: 0.3, sides: 5, tip: 0.16 } } ], age: 0.84 };
/** A post that is a young oak, crooked as it grew. */
const TRUNK: Log = { ...WALL_LOG, length: 2.4, radius: [ 0.1, 0.085 ], crooked: 0.05, bends: 1.3, lies: 1, skin: { share: 0.26, wide: 0.03, long: 0.4, thick: 0.002 } };
const CROOKED: Log = { ...TRUNK, radius: [ 0.075, 0.06 ], crooked: 0.075, bends: 1.5, knots: { per: 2.4, radius: [ 0.008, 0.022 ], swell: 0.008, stub: 0.02 }, fine: [ 0.0012, 0.003 ] };
const POLE: Log = { ...TRUNK, length: 3, radius: [ 0.036, 0.024 ], crooked: 0.05, bends: 1.6, knots: { per: 3, radius: [ 0.004, 0.011 ], swell: 0.003, stub: 0.012 }, cracks: { count: 4, run: [ 0.08, 0.7 ], wide: [ 0.0004, 0.0024 ], deep: 0.008 }, flats: { per: 5, run: [ 0.05, 0.2 ], deep: 0.002 }, skin: { share: 0.42, wide: 0.014, long: 0.35, thick: 0.0011 }, ends: [ { reach: 0.012, bites: 5, broken: 0.2 }, { reach: 0.015, bites: 5, broken: 0.25 } ], fine: [ 0.0014, 0.0036 ] };
const STAKE: Log = { ...POLE, length: 1.4, radius: [ 0.034, 0.027 ], crooked: 0.02, ends: [ POLE.ends[ 0 ], { reach: 0.008, bites: 4, broken: 0.2 } ] };

// ---- what is in the joints
const CLAY = { ...EUROPE_WALLS.cob.wall, carved: undefined, layers: undefined, edge: 0.006, warped: { length: 0.12, high: 0.006 }, foot: undefined, fine: 0.004 }, { form: _form, ...MOSSY } = EUROPE_ROOFS.moss[ 0 ], CLAYED = ( ( { form: _drop, ...look } ) => look )( CLAY );
/** A handful of moss as it was pressed in, its ends hanging out. */
const MOSS_TUFT: Bundle = { ...TRIBE.bundle, blade: 'grass', stalk: 'grass', blades: 70, stalks: 0, length: [ 0.02, 0.06 ], width: [ 0.0012, 0.003 ], stalkRadius: [ 0.0006, 0.001 ], butts: 0.012, tie: 0.006, held: [ 0.022, 0.012 ], foot: [ 0.024, 0.014 ], tips: [ 0.04, 0.03 ], hangs: 0.02, loose: 0.5, stray: 0.3, bent: 0.4, broken: 0.2, worn: undefined, age: [ 0.45, 1 ], tipAge: 0.15, motley: 0.9, cord: undefined, rows: 4, columns: 2 };
/** Moss gone brown, bits of last year's leaves in it. */
const OLD_MOSS = { ...MOSSY, warped: { length: 0.05, high: 0.009 }, skin: { ...MOSSY.skin, beds: [ [ 0.062, 0.06, 0.024 ], [ 0.085, 0.074, 0.03 ], [ 0.048, 0.044, 0.02 ] ], drift: [ 0.12, 0.3 ] }, straw: { ...MOSSY.straw!, per: 60000, long: [ 0.004, 0.014 ], wide: [ 0.0006, 0.0016 ], colours: [ [ 0.085, 0.09, 0.03 ], [ 0.125, 0.112, 0.045 ], [ 0.055, 0.055, 0.022 ], [ 0.16, 0.125, 0.06 ], [ 0.07, 0.05, 0.028 ] ] }, fine: 0.003 } as typeof MOSSY;
const LOGS: Logged = { as: 'logs', log: WALL_LOG, lies: 0.88, past: 0.24, joint: { of: OLD_MOSS, half: 0.03, out: 0.05 }, tuft: { of: MOSS_TUFT, apart: 0.06 } };
/** The same with clay struck over the joints. */
const CLAYED_LOGS: Logged = { ...LOGS, joint: { of: CLAYED, half: 0.05, out: 0.07 }, tuft: undefined };

const PALISADE: Paled = { as: 'pales', pale: PALE, apart: 1.02, differ: 0.12, rail: { of: { ...POLE, radius: [ 0.06, 0.048 ] }, at: [ 0.7, 2 ], tied: { ...TRIBE.lashing, rope: { ...TRIBE.rope, thick: 0.012, yarns: 9, fine: 0.004, fuzz: { ...TRIBE.rope.fuzz, per: 500 } }, turns: 2, round: 0, ends: 0.06 } } };

const RODS = { of: { ...wattle.rod, surface: 'hazel' } as Cane, apart: 0.3, stake: 0.017, rod: [ 0.0085, 0.0125 ] as const };
/** (of the lime it was once washed with little is left) */
const DAUB: Coat = { ...wattle.daub, thick: 0.034, off: { ...wattle.daub.off, share: 0.04, piece: 0.12 }, layers: wattle.daub.layers?.map( ( l ) => ( { ...l, off: { ...l.off, share: 0.74, length: 0.6 } } ) ), fine: 0.0026 };
/** Clay on hazel between posts that nobody straightened. */
const DAUBED_HURDLES: Hurdled = { as: 'hurdles', post: CROOKED, every: 1.3, over: 0, woven: RODS, daub: { of: DAUB, within: wattle.within as Block, bare: 0.12, both: true } };
const BARE_HURDLES: Hurdled = { as: 'hurdles', post: STAKE, every: 1.9, over: 0.14, woven: { ...RODS, apart: 0.34, stake: 0.02, rod: [ 0.009, 0.0145 ] } };
/** Poles that climb between pairs of stakes, grey from the weather; three split rails from post to post. */
const POLE_FENCE: PoleRail = { as: 'poles', stake: STAKE, pole: { ...POLE, age: 0.8 }, every: 1.05, poles: 8, climbs: 0.3, pairs: true }, SPLIT_FENCE: PoleRail = { as: 'poles', stake: { ...TRUNK, radius: [ 0.07, 0.055 ], length: 1.5 }, pole: { ...POLE, radius: [ 0.05, 0.036 ], skin: { ...POLE.skin, share: 0.2 }, flats: { per: 16, run: [ 0.2, 0.9 ], deep: 0.012 } }, every: 2.5, poles: 3, climbs: 0 };

// ---- turf
/** (earth full of roots, moss and dead grass on it: between the blades a roof stays dark) */
const SOD: Scales = { as: 'scales', name: 'sod', piece: { stone: { ...wattle.within as Block, surface: OLD_MOSS.surface, skin: OLD_MOSS.skin, layers: OLD_MOSS.layers, straw: { ...OLD_MOSS.straw!, per: 26000, long: [ 0.012, 0.05 ], wide: [ 0.0012, 0.0034 ] }, edge: [ 0.008, 0.024 ], size: [ 0.3, 0.09, 0.45 ], fine: 0.005 } }, courses: [ [ 0.3, 0.45, 0.09, 0.3 ] ], breadths: [ 0.8, 1, 1.2 ], gap: 0.004, flush: true, variants: 6 };
const GRASS: Bundle = { ...TRIBE.bundle, blade: 'grass', stalk: 'straw', blades: 52, stalks: 2, length: [ 0.09, 0.3 ], width: [ 0.002, 0.0054 ], stalkRadius: [ 0.0006, 0.001 ], butts: 0.015, tie: 0.008, held: [ 0.035, 0.03 ], foot: [ 0.045, 0.04 ], tips: [ 0.1, 0.09 ], hangs: 0.075, loose: 0.6, stray: 0.25, bent: 0.3, broken: 0.1, worn: undefined, age: [ 0.02, 0.62 ], tipAge: 0.22, motley: 0.8, cord: undefined, rows: 6, columns: 2 };
const TURF: Turf = { as: 'turf', sods: SOD, grass: GRASS, apart: 0.064 };

/** Riven boards of any breadth that were never planed: a wall, a floor, a door of a shed. */
export const riven = ( wood: CoatedTimber, thick: number, broad: number ): CoatedTimber => ( { ...wood, size: [ 1, thick, broad ], differ: [ 0, 0.12, 0.12 ], broad: { kind: 'split', long: 0.4, wide: 0.02, high: 0.003 }, narrow: { kind: 'split', long: 0.3, wide: 0.012, high: 0.002 }, edge: [ 0.002, 0.008 ] } as Timber );

export const EUROPE_ROUGH = { materials: MATERIALS, wallLog: WALL_LOG, trunk: TRUNK, crooked: CROOKED, pole: POLE, stake: STAKE, pale: PALE, logs: LOGS, clayedLogs: CLAYED_LOGS, palisade: PALISADE, daubed: DAUBED_HURDLES, hurdles: BARE_HURDLES, poleFence: POLE_FENCE, splitFence: SPLIT_FENCE, turf: TURF, thatch: COVERS.straw };
