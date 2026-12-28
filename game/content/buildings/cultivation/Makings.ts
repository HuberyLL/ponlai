// One of each general making, small enough to judge by itself: the floor in rings, light in a frame, hoops, a gate of
// bronze, rock with a chain to a piece that floats, a wall of cells. The great carvings are in Carvings.ts.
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
	culthoops: ( build, n, seed ) => shown( build, seed, posts( put( 'altar', [ 0, 0, 0 ], 0.94 ), leaning( 'hoopGreat', 3.9, 0.32, 0.4 ), leaning( 'hoopMiddle', 3.9, 1.35, - 0.5 ), leaning( 'hoopSmall', 3.9, 1.5, 0.9 ), put( 'fallingRays', [ 0, 0.94, 0 ], 2.9 ) ), n ),
	cultdoor: ( build, n, seed ) => shown( build, seed, posts( put( 'leaves', [ 0, 0, 0 ], 6 ), put( 'pillar', [ - 2.24, 0, 0.1 ], 7.2 ), put( 'pillar', [ 2.24, 0, 0.1 ], 7.2 ), put( 'lintel', [ 0, 6.02, 0.1 ], 0.9 ) ), n ),
	cultlight: ( build, n, seed ) => shown( build, seed, posts( put( 'sill', [ 0, 0, 0 ], 0.2 ), put( 'jamb', [ - 1.69, 0.2, 0 ], 5 ), put( 'jamb', [ 1.69, 0.2, 0 ], 5 ), put( 'headstone', [ 0, 5.2, 0 ], 0.74 ), put( 'goldLight', [ 0, 0.2, 0 ], 5 ) ), n ),
	cultrock: ( build, n, seed ) => shown( build, seed, bones( { posts: [ put( 'stack', [ 0, 0, 0 ], 1 ), put( 'adrift', [ 9.5, 14.4, - 1 ], 1, 0.7 ) ], bars: [ { as: 'tie', of: 'chain', from: [ 1.6, 12.7, 0 ], to: [ 8.6, 13.5, - 0.9 ], high: 0.24, wide: 0.24, bow: - 0.5 } ] } ), n ),
	cultcells: ( build, n, seed ) => shown( build, seed, bones( { walls: [ { as: 'free', of: 'lamps', from: [ - 1.9, 0, 0 ], to: [ 1.9, 0, 0 ], thick: 0.3, head: [ [ 0, 3.4 ] ], out: [ 0, 0, 1 ] } ] } ), n, { age: 0.25, damp: 0 } ),
} as const satisfies Record<string, Sample<Extras>>;
