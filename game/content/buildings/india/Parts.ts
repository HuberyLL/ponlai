// What buildings of India and of the lands east of it alone have, by itself, as one would lay it on a bench or see it from
// an arm's length: for the eye that judges whether each is what it should be, and for whoever wants to see what there is.
import type { StructureBuild as Build } from '../../../../packages/render/making.ts';
import { type Skeleton, bones, moved } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { about, crowned, mass } from '../ancient/Shapes.ts';
import { risen } from './Building.ts';
import { INDIA } from './Lists.ts';
import { put } from './Shapes.ts';

type Kits = Exclude<keyof typeof INDIA, 'materials'>;
/** Several small skeletons side by side, each under its own list. */
const bench = ( build: Build, seed: number, coarse: number, all: ReadonlyArray<readonly [ list: Kits, x: number, z: number, of: Partial<Skeleton> ]> ): void => all.forEach( ( [ list, x, z, of ], k ) => risen( build, { age: 0.35, damp: 0.04, coarse }, seed + k, moved( bones( of ), [ x, 0, z ] ), INDIA[ list ] ) );
/** A piece of wall with one band over another round it: each its name and how high it is. */
const banded = ( wide: number, lines: ReadonlyArray<readonly [ of: string, high: number ]>, ground?: string ): Partial<Skeleton> => { let y = 0; const wall = mass( ground ?? 'wall', about( wide, 0.7 ), 0, lines.reduce( ( s, l ) => s + l[ 1 ], 0 ) ); return { grounds: [ wall ], bands: lines.map( ( [ of, high ] ) => { y += high; return crowned( wall, of, high, y - high ); } ) }; };
const one = ( name: string, size: number, x = 0, y = 0 ) => put( name, [ [ x, y, 0 ] ], 0, size );

export const INDIA_PART_SAMPLES: Readonly<Record<string, Sample<typeof INDIA>>> = {
	/** the bands of figures that stand out half round: beasts, a procession and dancers of the north, painted folk of the south, maidens of the plain */
	carvedbands: ( build, _numbers, seed ) => bench( build, seed, 2.6, [
		[ 'buff', - 3.05, 0, banded( 2.7, [ [ 'slab', 0.14 ], [ 'elephants', 0.42 ], [ 'groove', 0.05 ], [ 'procession', 0.4 ], [ 'roll', 0.14 ], [ 'figures', 0.9 ], [ 'slab', 0.16 ] ] ) ],
		[ 'paintedGate', 0, 0, banded( 2.7, [ [ 'slab', 0.18 ], [ 'elephant row', 0.42 ], [ 'roll', 0.14 ], [ 'crowd', 1.05 ], [ 'painted wave', 0.32 ] ] ) ],
		[ 'greystone', 3.05, 0, banded( 2.7, [ [ 'slab', 0.18 ], [ 'lotus', 0.22 ], [ 'roll', 0.16 ], [ 'maidens', 1.3 ], [ 'rising', 0.25 ] ] ) ],
	] ),
	/** the small towers and heads a large tower is made of: the north's spire and its ribbed cushion with the vase, the south's shrines, the bud of the plain, the bells of the islands and of gold */
	towercopies: ( build, _numbers, seed ) => bench( build, seed, 1.4, [
		[ 'buff', - 5.5, 0, { corbels: [ one( 'spirelet', 0.44 ) ] } ], [ 'buff', - 3.95, 0, { corbels: [ one( 'tower head', 0.46 ) ] } ], [ 'granite', - 2.35, 0, { corbels: [ one( 'corner shrine', 1.15 ) ] } ], [ 'granite', - 0.35, 0, { corbels: [ one( 'long shrine', 1 ) ] } ],
		[ 'greystone', 1.5, 0, { corbels: [ one( 'bud', 1.4 ) ] } ], [ 'lava', 3, 0, { corbels: [ one( 'open bell', 0.72 ) ] } ], [ 'lava', 4.55, 0, { corbels: [ one( 'jewel', 0.95 ) ] } ], [ 'gold', 5.85, 0, { corbels: [ one( 'small pagoda', 0.42 ) ] } ],
	] ),
};
