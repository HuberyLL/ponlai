// The white and flowing buildings, each a skeleton with its numbers under its list; one bent surface made of five
// things; and the new parts by themselves.
import type { Bearing, StructureBuild as Build } from '../../../../packages/render/making.ts';
import { type Curved, type Skeleton, ballOfCells, beyond, bones, clippedNet, moved, oval } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import type { Sample } from '../Laying.ts';
import type { SurfaceKit } from '../Surfaced.ts';
import { CITY_SURFACES } from '../city/Looks.ts';
import { EUROPE_STONES } from '../europe/Stones.ts';
import { flowed } from './Building.ts';
import { bubbles, crown, eye, wings } from './Frames.ts';
import { FLOWING_LISTS } from './Lists.ts';
import { familyHouse, leafStop } from './Own.ts';
import { arena, flowingTowers, saucer, turnedTower, woundHall } from './Rings.ts';
import { drop, flower, sails, wave } from './Shells.ts';
import { DARK_METAL, FLOWING_MATERIALS, FOIL, GREY_METAL, PAINTED, POURED, TROWELLED, WHITE_METAL, stripOf } from './Stuffs.ts';

export const FLOWING_WORKS = { materials: { ...COMMON.materials, ...EUROPE_STONES.materials, ...CITY_SURFACES, ...FLOWING_MATERIALS }, ...FLOWING_LISTS };
type Numbers = typeof FLOWING_WORKS;
const put = ( build: Build, _numbers: Numbers, seed: number, list: string, plan: () => Skeleton, bearing: Partial<Bearing> = {} ): void => flowed( build, { age: 0.3, damp: 0.05, coarse: 3, ...bearing }, seed, plan(), FLOWING_LISTS[ list ] );

/** A shelter for a bench: a hollow hand, open in front. */
const shelter = ( { wide = 5, high = 3.1, deep = 3.6, thick = 0.16 } = {} ): Curved => ( {
	of: 'shelter', thick, rims: [ 'left', 'right' ], lines: [ [ 0, 1, 0 ], [ 0.34, 1.03, 0.04 ], [ 0.64, 0.93, 0.14 ], [ 0.86, 0.69, 0.27 ], [ 0.97, 0.38, 0.38 ], [ 1, 0.003, 0.44 ] ].map( ( [ h, r, on ] ) => oval( [ 0, h * high - 0.02, on * deep ], r * wide / 2, r * deep / 2, 15, { arc: [ 1.02, 2 * Math.PI - 1.02 ] } ) ),
} );
/** One and the same surface: plates, lime, stones, shingles, and only a net with cushions. */
const SKINS: readonly SurfaceKit[] = [
	{ panels: { look: WHITE_METAL, long: 0.95, tall: 0.48, joint: 0.012, thick: 0.03, fine: 0.03, round: 0.006, shift: 0.5, apart: true, wear: { rain: 0.35, dust: 0.25 }, marks: 0.6 }, inside: { look: PAINTED, fine: 0.04 }, rim: { look: WHITE_METAL, roll: 0.05, fine: 0.02 } },
	{ face: { look: PAINTED, fine: 0.02, wear: { rain: 0.4, dust: 0.2, worn: 0.6 }, marks: 1, more: TROWELLED }, inside: { look: PAINTED, fine: 0.025, more: TROWELLED }, rim: { look: PAINTED, roll: 0.09, fine: 0.02 } },
	{ pieces: { as: 'stones', stone: { ...EUROPE_STONES.ashlar, size: [ 0.38, 0.19, 0.075 ], fine: 0.004 }, bed: EUROPE_STONES.bed, joint: 0.009, back: 0.008, long: [ 0.7, 0.85, 1, 1.15, 1.35 ] }, inside: { look: POURED, fine: 0.03 }, rim: { look: POURED, roll: 0.01, fine: 0.02 } },
	{ pieces: { as: 'shingles', one: COMMON.shingle, shown: 0.15, joint: 0.004 }, inside: { look: PAINTED, fine: 0.04 }, rim: { look: DARK_METAL, roll: 0.02, fine: 0.02 } },
	{ nets: { net: { bar: { look: WHITE_METAL, high: 0.09, wide: 0.05 }, cell: { as: 'cushion', look: FOIL, full: [ 0.2, 0.12 ], at: - 0.02, gap: 0.03, fine: 0.03 } } }, rim: null, trails: { hem: { look: WHITE_METAL, line: [ [ - 0.05, - 0.06 ], [ 0.05, - 0.06 ], [ 0.05, 0.05 ], [ - 0.05, 0.05 ] ], round: 0.012, fine: 0.03 } } },
];
const skins = (): Skeleton => bones( { surfaces: SKINS.map( ( _, k ): Curved => { const one = shelter(), [ surface ] = moved( bones( { surfaces: [ one ] } ), [ 6.1 * ( k - 2 ), 0, 0 ], - 1.05 + 0.2 * ( 2 - k ) ).surfaces; return { ...surface, of: `skin${ k }`, ...k === 4 ? { bare: true, nets: [ { net: { as: 'rhombs', long: 0.8, tall: 0.75 } } ], trails: [ 0.004, 0.996 ].map( ( u ) => ( { of: 'hem', line: Array.from( { length: 25 }, ( _, i ) => [ u, i / 24 ] as const ) } ) ) } : {} }; } ) } );
/** What is new, side by side: a wall with a long cut and a strip of light under its brow, cells of clear foil over a ball, and a net of triangles round a trunk. */
const parts = (): Skeleton => bones( {
	surfaces: [
		{ of: 'wall', thick: 0.3, rims: [ 'left', 'right', 'last' ], lines: [ [ 0, 0.1 ], [ 0.9, 0.24 ], [ 1.8, 0.2 ], [ 2.6, - 0.05 ], [ 3.1, - 0.5 ] ].map( ( [ y, z ] ) => [ - 2.4, - 1.2, 0, 1.2, 2.4 ].map( ( x ) => [ x - 3.6, y, z - 0.055 * x * x ] as const ).map( ( [ x, y, z ] ) => [ x, y, z ] ) ), cuts: [ { line: [ [ 0.12, 0.42 ], [ 0.16, 0.36 ], [ 0.5, 0.33 ], [ 0.84, 0.38 ], [ 0.9, 0.45 ], [ 0.84, 0.51 ], [ 0.5, 0.52 ], [ 0.16, 0.48 ] ] } ], nets: [ { net: { as: 'squares', long: 0.75, tall: 2, within: [ 0.1, 0.92, 0.3, 0.55 ] }, out: - 0.16, fills: true } ], trails: [ { of: 'strip', line: Array.from( { length: 25 }, ( _, i ) => [ 0.08 + 0.84 * i / 24, 0.74 ] as const ) } ] },
		{ of: 'trunk', round: true, bare: true, thick: 0.05, lines: [ [ 0, 1.0 ], [ 0.8, 0.62 ], [ 1.7, 0.55 ], [ 2.6, 0.85 ], [ 3.1, 1.7 ] ].map( ( [ y, r ] ) => oval( [ 4.2, y, - 0.4 ], r, r, 16 ) ), nets: [ { net: { as: 'triangles', long: 0.62, tall: 0.55 } } ] },
	],
	nets: [ { of: 'cells', ...clippedNet( ballOfCells( [ 0.9, 0.35, - 0.5 ], 1.9, 4, 0.3 ), [ beyond( [ 0, 0.02, 0 ], [ 0, 1, 0 ] ) ] ) } ],
} );
const PARTS = {
	...FLOWING_LISTS.house, nets: { cells: { bar: { look: GREY_METAL, high: 0.05, wide: 0.05, as: 'round' as const }, cell: { as: 'cushion' as const, glass: { surface: 'clearFoil', thick: 0.0004, dust: 0.5, fine: 0.03 }, full: [ 0.2, 0.12 ] as const, at: 0.02, gap: 0.03, fine: 0.03 } } }, surfaces: {
		wall: { face: { look: PAINTED, fine: 0.018, wear: { rain: 0.4, dust: 0.2, worn: 0.6 }, marks: 1, more: TROWELLED }, inside: { look: PAINTED, fine: 0.04 }, rim: { look: PAINTED, roll: 0.13, fine: 0.015 }, cut: { look: PAINTED, roll: 0.06, fine: 0.012 }, nets: { other: { bar: { look: DARK_METAL, high: 0.07, wide: 0.03 }, cell: { as: 'pane', glass: { surface: 'coated', thick: 0.012, dust: 0.3, fine: 0.05 }, at: - 0.02, gap: 0.008 } } }, trails: { strip: { look: stripOf( [ 1, 0.83, 0.62 ] ), line: [ [ - 0.014, - 0.01 ], [ 0.014, - 0.01 ], [ 0.014, 0.004 ], [ - 0.014, 0.004 ] ], fine: 0.03 } } },
		trunk: { nets: { other: { bar: { look: WHITE_METAL, high: 0.1, wide: 0.035, bent: true }, cell: { as: 'pane', glass: { surface: 'clear', thick: 0.012, dust: 0.3, fine: 0.05, tilt: 0.004 }, at: - 0.02, gap: 0.012 } } } },
	} as const,
};

export const FLOWING_WORK_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {

	flowingsaucer: ( build, numbers, seed ) => put( build, numbers, seed, 'saucer', saucer ),
	flowingwound: ( build, numbers, seed ) => put( build, numbers, seed, 'wound', woundHall ),
	flowingtowers: ( build, numbers, seed ) => put( build, numbers, seed, 'towers', flowingTowers, { coarse: 5 } ),
	flowingturned: ( build, numbers, seed ) => put( build, numbers, seed, 'turned', turnedTower, { coarse: 5 } ),
	flowingarena: ( build, numbers, seed ) => put( build, numbers, seed, 'arena', arena ),
	flowingsails: ( build, numbers, seed ) => put( build, numbers, seed, 'sails', sails ),
	// ( the same, and on the three surfaces next to the way up the podium every tile: those over the whole hall would be more than a million )
	flowingtiles: ( build, numbers, seed ) => put( build, numbers, seed, 'sails', () => { const all = sails(); return { ...all, surfaces: all.surfaces.map( ( c, k ) => [ 0, 3, 10 ].includes( k ) ? { ...c, of: `near ${ c.of }` } : c ) }; } ),
	flowingwave: ( build, numbers, seed ) => put( build, numbers, seed, 'wave', wave ),
	flowingdrop: ( build, numbers, seed ) => put( build, numbers, seed, 'drop', drop, { damp: 0.15 } ),
	flowingflower: ( build, numbers, seed ) => put( build, numbers, seed, 'flower', flower ),
	flowingcrown: ( build, numbers, seed ) => put( build, numbers, seed, 'crown', crown ),
	flowingwings: ( build, numbers, seed ) => put( build, numbers, seed, 'wings', wings ),
	flowingeye: ( build, numbers, seed ) => put( build, numbers, seed, 'eye', eye ),
	flowingbubbles: ( build, numbers, seed ) => put( build, numbers, seed, 'bubbles', bubbles ),
	/** two that stand nowhere yet */
	flowinghouse: ( build, numbers, seed ) => put( build, numbers, seed, 'house', familyHouse, { coarse: 2 } ),
	flowingstop: ( build, numbers, seed ) => put( build, numbers, seed, 'stop', leafStop, { coarse: 2.5 } ),
	/** one surface of five things; the new parts */
	flowingskins: ( build, _numbers, seed ) => flowed( build, { age: 0.4, damp: 0.05, coarse: 1.5 }, seed, skins(), { surfaces: Object.fromEntries( SKINS.map( ( k, i ) => [ `skin${ i }`, k ] ) ) } ),
	flowingparts: ( build, _numbers, seed ) => flowed( build, { age: 0.4, damp: 0.05 }, seed, parts(), PARTS ),
};
