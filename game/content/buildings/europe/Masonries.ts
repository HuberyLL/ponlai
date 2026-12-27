// What the walls of medieval Europe are laid of: stones of the field with squared ones at the corners,
// squared stone all through, split flint, the great bricks of the north, and lime over any of them.
// ( how a wall is laid: ../Masonry.ts )
import type { Mended } from '../Aged.ts';
import type { MasonryBlock as Block, Timber, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Hole, type Stretch, roundRun } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { ADZED, GREAT_STEM, JOINER } from '../Making.ts';
import { type Band, type Masonry, masoned } from '../Masonry.ts';
import type { Rough } from '../Rubble.ts';
import { EUROPE_BRICKS } from './Bricks.ts';
import { EUROPE_STONES, flintOf } from './Stones.ts';
import { EUROPE_WOODS } from './Woods.ts';

const { ashlar, flint, joint, rubble } = EUROPE_STONES, { gothic } = EUROPE_BRICKS;

/** The stones of a field wall, most of them pale, some brown or grey. */
const FIELD: Rough = { stone: rubble.stone, colours: [ 0, 0, 0, 1, 1, 2, 2, 2, 3, 4 ].map( ( k ) => rubble.colours[ k ] ), knocked: [ 0.2, 0.26 ], round: 0.022, breaks: 2.4, leans: [ 0.12, 0.42 ] };
/** What the middle of a thick wall is filled with: whatever broke off while the rest was squared. */
export const CORE: Rough = { ...FIELD, knocked: [ 0.4, 0.42 ], round: 0.014, breaks: 3.4, leans: [ 0.2, 0.7 ] };
/** What a ruin is boarded up with, and what its broken walls show. */
export const MENDED: Mended = { boards: { ...EUROPE_WOODS.frame.beam, size: [ 1, 0.024, 0.18 ] }, core: CORE };
/** Squared stone as deep as a wall needs it. */
const SQUARE: Block = { ...ashlar, size: [ 0.46, 0.27, 0.2 ], fine: 0.0018 };
const RUBBLE: Band = { name: 'field stone', block: { ...ashlar, size: [ 0.2, 0.12, 0.13 ] }, rough: FIELD, bed: rubble.bed, joint: 0.011, back: 0.013, loose: [ 0.006, 0.007, 0.03 ], variants: 26, older: 0.25, stones: { long: [ 0.6, 0.75, 0.95, 1.2, 1.55, 1.9 ], high: [ 0.13, 0.1, 0.155, 0.12, 0.09, 0.14, 0.11 ] }, corners: { block: { ...SQUARE, size: [ 0.44, 0.27, 0.24 ] }, short: 0.24 } };
/** Flints split in two, their glass to the front, in low courses with much lime about them; squared stone where the wall turns. */
const FLINTS: Band = { ...RUBBLE, name: 'flint', block: { ...ashlar, size: [ 0.12, 0.09, 0.09 ] }, rough: { ...FIELD, stone: flint.stone, colours: [ [ [ 0.4, 0.38, 0.33 ] ] ], knocked: [ 0.34, 0.3 ], round: 0.022, breaks: 0, made: ( line, deep, rng ) => flintOf( flint, line, rng, deep ) }, joint: 0.009, back: 0.012, loose: [ 0.005, 0.004, 0.12 ], variants: 40, stones: { long: [ 0.75, 0.9, 1.05, 1.25, 1.5 ], high: [ 0.09, 0.075, 0.105, 0.085, 0.095 ] } };
const ASHLAR: Band = { name: 'ashlar', block: SQUARE, bed: joint, joint: 0.007, back: 0.007, loose: [ 0.0006, 0.0014, 0.003 ], variants: 18, older: 0.15, stones: { long: [ 0.7, 0.85, 1, 1.15, 1.35 ], high: [ 0.26, 0.29, 0.24, 0.27 ] } };
const BRICK: Band = { name: 'great brick', block: gothic.stretcher, bed: { ...gothic.bed, size: [ 1, 1, 0.1 ] }, joint: 0.0135, back: 0.0062, across: 2, centred: true, loose: [ 0.002, 0.002, 0.006 ], variants: 20, older: 0.2 };

const LINTEL: Timber = { ...JOINER, wood: 'oak', end: 'oakEnd', stem: GREAT_STEM, size: [ 1, 0.2, 0.25 ], broad: ADZED, narrow: ADZED, edge: [ 0.004, 0.012 ], checks: { per: 3, long: [ 0.2, 0.9 ], wide: [ 0.001, 0.006 ], deep: [ 0.2, 0.7 ] }, fine: [ 0.005, 0.002 ] };
/** What closes an opening, and what lies under it, in stone. */
const STONE_HOLES = { lintel: LINTEL as Timber | Block, lintels: 0.28, voussoir: { ...SQUARE, size: [ 0.3, 0.2, 0.26 ] } as Block, wedges: { joint: 0.007, deep: 0.3, variants: 2 }, sill: { block: { ...SQUARE, size: [ 1, 0.12, 0.5 ] } as Block, high: 0.13, out: 0.03 } };

export const EUROPE_MASONRIES = {
	rubble: { ...STONE_HOLES, bands: [ RUBBLE ] } as Masonry,
	flint: { ...STONE_HOLES, bands: [ FLINTS ] } as Masonry,
	/** squared stone all through, on a foot that leans in */
	ashlar: { ...STONE_HOLES, lintel: SQUARE, sill: { ...STONE_HOLES.sill, high: 0.22 }, bands: [ { ...ASHLAR, upto: 0.8, batter: 0.14 }, ASHLAR ] } as Masonry,
	brick: { ...STONE_HOLES, wedges: undefined, voussoir: { ...gothic.stretcher, size: [ 0.285, 0.095, 0.138 ] }, bands: [ BRICK ] } as Masonry,
};
type Numbers = typeof EUROPE_MASONRIES;

const wall = ( from: Vec, to: Vec, thick: number, high: number, holes: readonly Hole[] = [] ): Stretch => ( { from, to, thick, head: [ [ 0, high ], [ 99, high ] ], holes } );
export const EUROPE_MASONRY_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	// a corner of a cottage or a church: a pointed door, a window with a wooden lintel round the corner
	stonecorner: ( build, { rubble: of }, seed ) => masoned( build.structure( { age: 0.55, damp: 0.1, coarse: 1.6 }, seed ), [ wall( [ - 2.9, 0, 0 ], [ 0, 0, 0 ], 0.7, 2.7, [ { at: 1.35, wide: 1, foot: 0, head: 1.45, rise: 0.75, ring: 0.3, arch: 'pointed' } ] ), wall( [ 0, 0, 0 ], [ 0, 0, - 2.6 ], 0.7, 2.7, [ { at: 1.4, wide: 0.7, foot: 1.05, head: 1.9, ring: 0.22, rests: 0.22 } ] ) ], of ),
	// part of a round tower: a loop that opens inward, a small window under a round arch
	towerwall: ( build, { ashlar: of }, seed ) => masoned( build.structure( { age: 0.6, damp: 0.1, coarse: 1.8 }, seed ), [ roundRun( [ 0, - 2.6 ], 2.6, { thick: 0.9, head: [ [ 0, 3.4 ], [ 99, 3.4 ] ], holes: [ { at: 1.55, wide: 0.09, foot: 1.3, head: 2.2, ring: 0.27, rests: 0.2, splay: [ 0, 0.35 ] }, { at: 3.9, wide: 0.62, foot: 1.3, head: 2.2, rise: 0.31, ring: 0.27, arch: 'arc' } ] }, { from: 0.2, turn: 2.3 } ) ], of ),
	// brick: a segmental, a pointed and a basket arch in one wall
	brickarches: ( build, { brick: of }, seed ) => masoned( build.structure( { age: 0.45, damp: 0.08, coarse: 1.8 }, seed ), [ wall( [ - 2.3, 0, 0 ], [ 2.3, 0, 0 ], 0.45, 2.75, [ { at: 0.95, wide: 0.9, foot: 0.7, head: 1.7, rise: 0.16, ring: 0.285, arch: 'arc' }, { at: 2.3, wide: 0.85, foot: 0, head: 1.4, rise: 0.75, ring: 0.285, arch: 'pointed' }, { at: 3.6, wide: 1, foot: 0.7, head: 1.6, rise: 0.33, ring: 0.285, arch: 'basket' } ] ) ], of ),
};
