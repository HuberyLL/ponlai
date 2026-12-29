// One of each general making, small enough to judge by itself: the floor in rings, hoops, a gate of bronze, a wall of
// shelves. The great carvings are in Carvings.ts.
import type { Bearing, StructureBuild as Build } from '../../../../packages/render/making.ts';
import { type Skeleton, bones } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { put } from '../Put.ts';
import { type Extras, setAbout } from './Building.ts';
import { leaning } from './Planning.ts';
import { CELLS, WORKS } from './Works.ts';

export const CULTIVATION_PARTS: Extras = { things: WORKS, cells: CELLS };
const OLD: Bearing = { age: 0.35, damp: 0.2 };
const shown = ( build: Build, seed: number, whole: Skeleton, extras: Extras, bearing: Bearing = OLD ) => void setAbout( build.structure( bearing, seed ), whole, extras ), posts = ( ...of: ReturnType<typeof put>[] ): Skeleton => bones( { posts: of } );

export const CULTIVATION_PART_SAMPLES = {
	cultfloor: ( build, n, seed ) => shown( build, seed, posts( put( 'floor', [ 0, 0, 0 ], 0.69 ) ), n ),
	culthoops: ( build, n, seed ) => shown( build, seed, posts( put( 'altar', [ 0, 0, 0 ], 0.94 ), leaning( 'hoopGreat', 3.9, 0.32, 0.4 ), leaning( 'hoopMiddle', 3.9, 1.35, - 0.5 ), leaning( 'hoopSmall', 3.9, 1.5, 0.9 ) ), n ),
	cultdoor: ( build, n, seed ) => shown( build, seed, posts( put( 'leaves', [ 0, 0, 0 ], 6 ), put( 'pillar', [ - 2.24, 0, 0.1 ], 7.2 ), put( 'pillar', [ 2.24, 0, 0.1 ], 7.2 ), put( 'lintel', [ 0, 6.02, 0.1 ], 0.9 ) ), n ),
	cultshelves: ( build, n, seed ) => shown( build, seed, bones( { walls: [ { as: 'free', of: 'shelves', from: [ - 1.9, 0, 0 ], to: [ 1.9, 0, 0 ], thick: 0.3, head: [ [ 0, 3.4 ] ], out: [ 0, 0, 1 ] } ] } ), n, { age: 0.25, damp: 0 } ),
} as const satisfies Record<string, Sample<Extras>>;
