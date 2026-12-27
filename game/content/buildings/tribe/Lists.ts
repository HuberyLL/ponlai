// What the houses of the first builders are made of: one list for each way of building, every one out of the same few
// woods, ropes, roofs and mats.
import type { Colour } from '../../../../packages/render/building.ts';
import type { MudKit } from '../desert/Mud.ts';
import { kit } from '../others/Lists.ts';
import { SAVANNA_MUD } from '../others/Stuffs.ts';
import type { Behind, Stuck, Sticked, TribeKit } from './Building.ts';
import type { BarkRoof, GrassRoof, Ribs } from './Covers.ts';
import { BARK, BARKED_STEMS, BLIND, CORD, DEEP_GRASS, FLAGS, GRASS, GRASS_TUFT, GRAVEL, HIDE, MAT, OYSTERS, PALM, PILES, POLES, REED, REEDS, REEF_DRY, REEF_LIMED, SEAWEED, SHORE, SKIRT, SOD, STEMS, TIES, WEED } from './Stuffs.ts';
import { FRONT_PAINT } from './Painted.ts';
import { NET_STONE, THINGS } from './Things.ts';
import type { BarkWall, Matted, Shelled, Staved } from './Walls.ts';

// ---- wood
const STEM: Stuck = { as: 'stick', wood: STEMS }, POLE: Stuck = { as: 'stick', wood: POLES }, SMOKED: Stuck = { ...STEM, smoked: 0.55 }, PILE: Stuck = { as: 'stick', wood: PILES, straight: 0.7, weed: WEED }, BARKED: Stuck = { as: 'stick', wood: BARKED_STEMS };
const POLED: Sticked = { as: 'sticks', wood: POLES, r: 0.035, apart: 1.04 };
const POSTS = { other: STEM, pile: PILE, 'rail post': POLE, ...THINGS } as const satisfies TribeKit[ 'posts' ], BARS = { other: STEM, rung: POLE, rail: POLE, horn: POLE, pole: STEM } as const satisfies TribeKit[ 'bars' ], FLOORS = { other: POLED, bank: { as: 'bank', look: SOD, lumps: 0.1, sown: GRASS_TUFT, many: 46 }, gravel: { cover: { as: 'spread', name: 'gravel', look: GRAVEL, thick: 0.03, cell: 0.06 } }, earth: { cover: { as: 'spread', name: 'trodden earth', look: SAVANNA_MUD, thick: 0.03, cell: 0.06 } }, mat: { as: 'matting', mat: BLIND, wide: 0.9, long: 1.8 } } as const satisfies TribeKit[ 'floors' ];

// ---- roofs. Branches a hand apart and rods across them, or poles an arm apart
const BRANCHES: Ribs = { wood: STEMS, r: 0.026, apart: 0.42, past: [ - 0.05, 0.16 ] }, RODS: Ribs = { wood: POLES, r: 0.013, apart: 0.27 }, RAFTERS: Ribs = { wood: STEMS, r: 0.038, apart: 0.62, past: [ 0, 0.3 ] };
const LAID: Ribs = { wood: POLES, r: 0.022, apart: 1.2 };
const THATCHED: GrassRoof = { as: 'grass', rafter: BRANCHES, lath: RODS, straw: GRASS, smoked: 0.4, press: { ...LAID, along: [ 0.93 ] } };
const REEDED: GrassRoof = { ...THATCHED, rafter: RAFTERS, straw: REED }, LEAVED: GrassRoof = { ...THATCHED, rafter: RAFTERS, straw: PALM, press: { ...LAID, along: [ 0.95 ] } };
const WEEDED: GrassRoof = { ...THATCHED, rafter: RAFTERS, straw: SEAWEED, press: undefined, weights: { of: NET_STONE, apart: 0.8, hangs: 0.22, rope: REEDS, r: 0.007 } };
const BARKEN: BarkRoof = { as: 'bark', rafter: { ...RAFTERS, r: 0.032, apart: 0.75, past: [ 0, 0 ] }, lath: { ...RODS, r: 0.018, apart: 0.6 }, look: BARK, sheet: [ 1.25, 1.7 ], shows: 1.32, lap: 0.14, thick: 0.01, press: { wood: POLES, r: 0.022, apart: 0.95, every: 1.1 }, smoked: 0.5 };

// ---- walls
const earth = ( ...beds: Colour[] ): typeof SAVANNA_MUD => ( { ...SAVANNA_MUD, skin: { ...SAVANNA_MUD.skin, beds } } as typeof SAVANNA_MUD ), OCHRE = earth( [ 0.33, 0.235, 0.145 ], [ 0.28, 0.195, 0.118 ], [ 0.385, 0.285, 0.18 ] ), YELLOW = earth( [ 0.44, 0.325, 0.175 ], [ 0.38, 0.275, 0.145 ], [ 0.5, 0.38, 0.22 ] ), GREY = earth( [ 0.27, 0.215, 0.155 ], [ 0.225, 0.177, 0.126 ], [ 0.32, 0.262, 0.193 ] );
/** Mud and straw smeared on branches by hand, thick at the foot. */
const SMEARED: MudKit = { as: 'mud', look: OCHRE, swells: [ { long: 1.1, high: 0.022 }, { long: 0.32, high: 0.008 } ], lean: 0.03, round: 0.07, head: 0.08, lip: 0.03, sunk: 0.2, drawn: true }, SMEARED_YELLOW: MudKit = { ...SMEARED, look: YELLOW }, SMEARED_GREY: MudKit = { ...SMEARED, look: GREY };
const MATS: Matted = { as: 'mats', mat: MAT, wide: 1.2, wood: POLES, r: 0.024, rails: [ 0.45 ] }, HUNG: Matted = { ...MATS, mat: { ...MAT, wide: 0.05, gap: 0.05, torn: 0.05 }, wide: 1.4, r: 0.02, rails: [] }, BLINDS: Matted = { ...HUNG, mat: BLIND, rolled: 0.7 };
const STAVES: Staved = { as: 'staves', wood: POLES, r: [ 0.022, 0.034 ], apart: 1.04, differ: 0.02, rails: { wood: POLES, r: 0.024, at: [ 0.2, 0.75 ], both: true, tied: 6 } }, STOCKADE: Staved = { as: 'staves', wood: BARKED_STEMS, r: [ 0.06, 0.1 ], apart: 1.05, differ: 0.32, sunk: 0.5, rails: { wood: STEMS, r: 0.04, at: [ 0.34, 0.72 ], tied: 3 } }, REEDY: Staved = { as: 'staves', wood: REEDS, r: [ 0.008, 0.013 ], apart: 1.02, differ: 0.07, rails: { wood: POLES, r: 0.018, at: [ 0.25, 0.7 ], both: true, tied: 12 } };
const BARKY: BarkWall = { as: 'bark', look: BARK, sheet: [ 1.25, 1.5 ], shows: 1.15, lap: 0.14, thick: 0.01, wood: POLES, r: 0.022, posts: 0.95, every: 0.85 };
/** What holds stones: mud, lime burnt from the reef, or a dark hollow where nothing does. */
const BED: MudKit = { ...SMEARED_GREY, swells: [ { long: 0.4, high: 0.008 } ], lean: 0, round: 0.04, head: 0.03, lip: 0.02 }, LIME: MudKit = { ...BED, look: earth( [ 0.37, 0.345, 0.295 ], [ 0.32, 0.297, 0.25 ], [ 0.42, 0.395, 0.34 ] ) }, HOLLOW: MudKit = { ...BED, look: earth( [ 0.05, 0.045, 0.038 ], [ 0.07, 0.062, 0.05 ] ) }, FILLED: MudKit = { ...BED, look: earth( [ 0.085, 0.076, 0.036 ], [ 0.065, 0.054, 0.03 ], [ 0.11, 0.098, 0.05 ] ) };
const SHELLS: Shelled & Behind = { as: 'shells', looks: OYSTERS, row: 0.092, apart: 0.052, out: 0.045, leans: 0.62, foot: 0.45, under: 'mud' };

const list = ( walls: TribeKit[ 'walls' ], more: Partial<TribeKit> = {} ): TribeKit => ( { ...kit( {} ), ties: TIES, ...more, walls: { staves: STAVES, 'mat door': HUNG, 'stave door': { ...STAVES, r: [ 0.02, 0.028 ], rails: { ...STAVES.rails!, both: false, tied: 3 } }, stockade: STOCKADE, breast: STAVES, 'gate leaf': { ...STOCKADE, r: [ 0.035, 0.055 ], differ: 0.1, rails: { ...STOCKADE.rails!, r: 0.032 } }, reeds: REEDY, blind: BLINDS, ...walls }, posts: { ...POSTS, ...more.posts }, bars: { ...BARS, ...more.bars }, floors: { ...FLOORS, ...more.floors }, roofs: { other: THATCHED, 'fish net': null, ...more.roofs }, nets: { other: null, 'fish net': { look: CORD, thick: 0.006, apart: 0.16, off: 0.01 }, ...more.nets } } as TribeKit );
export const TRIBE_LISTS = {
	/** mud and straw under long grass */
	grass: list( { other: SMEARED }, { bars: { purlin: SMOKED, 'ridge pole': SMOKED, tie: SMOKED } } ),
	/** the same with walls one can see the light through */
	matted: list( { other: MATS } ),
	/** staves tied side by side, on piles */
	staved: list( { other: STAVES } ),
	/** daub on woven rods under reeds */
	daubed: list( { other: SMEARED_YELLOW }, { roofs: { other: REEDED } } ),
	/** boulders in mud under an arm's length of seaweed */
	seaweed: list( { other: { ...SHORE, under: 'bed' }, bed: BED }, { roofs: { other: WEEDED }, nets: { other: { look: CORD, thick: 0.009, apart: 0.34, off: 0.015, aslant: true, upon: SEAWEED } } } ),
	/** shells of oysters in mud */
	shelled: list( { other: SHELLS, mud: SMEARED_GREY, inner: SMEARED_GREY }, { roofs: { other: { ...THATCHED, straw: DEEP_GRASS } } } ),
	/** what the reef gives, in lime of its own; dry between the fields */
	reef: list( { other: { ...REEF_LIMED, under: 'lime' }, lime: LIME, 'field wall': { ...REEF_DRY, under: 'hollow', core: 0.11 }, hollow: HOLLOW } ),
	/** sheets of bark tied under poles */
	bark: list( { other: BARKY }, { posts: { other: BARKED }, roofs: { other: BARKEN } } ),
	/** no walls: a leaf roof on posts, mats let down when it rains */
	open: list( { other: BLINDS }, { roofs: { other: LEAVED } } ),
	/** flags of the beach, laid dry */
	flags: list( { other: { ...FLAGS, under: 'earth', core: 0.1, cope: 0.36 }, earth: FILLED } ),
	/** leaves down to the ground, a plaited skirt, the front above it painted */
	spirit: list( { other: MATS, skirt: { ...MATS, mat: SKIRT, wide: 1.5 } }, { roofs: { other: { ...LEAVED, press: undefined } }, panels: FRONT_PAINT } ),
	/** hides, and the bones of great beasts to hold them down */
	bones: list( { other: SMEARED_GREY }, { vaults: { hides: { as: 'shell', look: HIDE } } } ),
} as const satisfies Record<string, TribeKit>;
