// Buildings that plants live on: the places of this kind, each a skeleton with its numbers, its lists and its planting;
// buildings of four other ages, each tended and left to itself; and the new parts, set out side by side. What a building
// is planted with is told by two numbers, how much grows and how far it is left to itself ( Planting.ts ).
//
// One table for each age whose stones, woods and tiles are asked for, since the ages call some of them alike.
import type { Bearing, StructureBuild as Build, PartMaterial, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type SoilBed, type SteadFace, bones, oblongFace } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { ANCIENT_MATERIALS } from '../ancient/Stones.ts';
import { HOUSES } from '../china/Lists.ts';
import { CITY_SURFACES } from '../city/Looks.ts';
import { EUROPE_WORKS } from '../europe/Works.ts';
import { felted, watered, wired } from './Beds.ts';
import { greened } from './Building.ts';
import { bambooHall, crownHouse, gardenWalk, rootBridges, steelTrees, takenGallery, treeCube, turfFarm } from './Houses.ts';
import { abbey, oldFlats, steepHill, whiteHouse } from './Others.ts';
import { futureStreet, grownDwelling } from './Own.ts';
import { type GreenPlace, bed, bow, curved, eyed, hoop, placeMoved, strand } from './Place.ts';
import { GREEN_SURFACES } from './Stuffs.ts';
import { columnHill, forestTower, layeredHotel, meadowWall, stepGarden, treeTenants } from './Towers.ts';

type Materials = Readonly<Record<string, PartMaterial>>;
const table = ( more: Materials = {} ): { materials: Materials } => ( { materials: { ...CITY_SURFACES, ...GREEN_SURFACES, ...more } } );
const { limestone } = ANCIENT_MATERIALS;
export const GREEN_WORKS = table( { limestone } ), GREEN_STONE_WORKS = table( ANCIENT_MATERIALS ), GREEN_EUROPE_WORKS = table( EUROPE_WORKS.materials as Materials ), GREEN_CHINA_WORKS = table( HOUSES.materials as Materials );
type Numbers = { materials: Materials };
const put = ( build: Build, seed: number, place: GreenPlace, bearing: Partial<Bearing> = {} ): void => greened( build, { age: 0.4, damp: 0.1, coarse: 2.4, ...bearing }, seed, place );

export const GREEN_WORK_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {

	greentower: ( build, _numbers, seed ) => put( build, seed, forestTower(), { coarse: 4 } ),
	greenhotel: ( build, _numbers, seed ) => put( build, seed, layeredHotel(), { coarse: 3.4 } ),
	greenhill: ( build, _numbers, seed ) => put( build, seed, stepGarden(), { coarse: 5 } ),
	greencolumns: ( build, _numbers, seed ) => put( build, seed, columnHill(), { coarse: 4 } ),
	greentenants: ( build, _numbers, seed ) => put( build, seed, treeTenants(), { coarse: 3 } ),
	greenmeadow: ( build, _numbers, seed ) => put( build, seed, meadowWall(), { coarse: 3 } ),
	greensteel: ( build, _numbers, seed ) => put( build, seed, steelTrees(), { coarse: 3.4 } ),
	greenbamboo: ( build, _numbers, seed ) => put( build, seed, bambooHall(), { coarse: 3 } ),
	greenroots: ( build, _numbers, seed ) => put( build, seed, rootBridges(), { damp: 0.3 } ),
	greencube: ( build, _numbers, seed ) => put( build, seed, treeCube() ),
	greenturf: ( build, _numbers, seed ) => put( build, seed, turfFarm() ),
	greencrown: ( build, _numbers, seed ) => put( build, seed, crownHouse() ),
	greenwalk: ( build, _numbers, seed ) => put( build, seed, gardenWalk(), { coarse: 3 } ),
	greenstreet: ( build, _numbers, seed ) => put( build, seed, futureStreet(), { coarse: 3 } ),
	greengrown: ( build, _numbers, seed ) => put( build, seed, grownDwelling() ),
	/** a block of flats, looked after and not */

	greenflatstended: ( build, _numbers, seed ) => put( build, seed, oldFlats( 'tended' ), { coarse: 3 } ),
	greenflatsleft: ( build, _numbers, seed ) => put( build, seed, oldFlats( 'left' ), { coarse: 3, age: 0.9, damp: 0.35 } ),
	/** the parts by themselves: what holds soil */

	greenbeds: ( build, _numbers, seed ) => {

		const rows: ReadonlyArray<ReadonlyArray<readonly [ of: string, wide: number, deep: number, high: number, more?: Partial<SoilBed> ]>> = [ [ [ 'trough concrete', 1.6, 0.6, 0.6 ], [ 'trough steel', 1.4, 0.5, 0.42 ], [ 'trough tiled', 1.1, 0.4, 0.4 ], [ 'trough wood', 1.2, 0.42, 0.4 ], [ 'trough', 0.9, 0.36, 0.3 ] ], [ [ 'sill', 0.9, 0.24, 0.22, { rim: 0.02 } ], [ 'sill wood', 0.9, 0.24, 0.22 ], [ 'pot', 0.44, 0.44, 0.4 ], [ 'pot', 0.3, 0.3, 0.3 ], [ 'pot', 0.24, 0.24, 0.42 ], [ 'kerb bed', 1.5, 0.7, 0.16, { rim: 0.12 } ], [ 'tree pit', 1.1, 1.1, 0 ] ], [ [ 'bed withy', 1.5, 0.9, 0.35 ], [ 'bed plank', 1.6, 0.9, 0.32 ], [ 'roof bed', 1.4, 0.8, 0.3 ], [ 'ledge', 1.3, 0.36, 0.18, { rim: 0.1 } ] ] ];
		const beds = rows.flatMap( ( row, r ) => { const all = row.reduce( ( t, b ) => t + b[ 1 ] + 0.35, - 0.35 ); let x = - all / 2; return row.map( ( [ of, wide, deep, high, more ] ) => { x += wide + 0.35; return bed( of, x - 0.35 - wide, x - 0.35, 1.5 - 1.5 * r - deep / 2, 1.5 - 1.5 * r + deep / 2, 0, high, more ); } ); } );
		put( build, seed, { parts: [ { by: 'garden', house: bones() } ], green: [ { much: 0, wild: 0, beds, adds: [], bare: true } ] }, { coarse: 1.4 } );

	},
	/** what is hung on a wall: felt with its hoses and its gutter, wires on their posts */

	greenwalls: ( build, _numbers, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.2, coarse: 1.4 }, seed ), face = ( x: number, z: number, wide: number, high: number ): SteadFace => ( { ...oblongFace( [ x, 0, z ] as Vec, [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, wide, 0.3, high ] ), soil: 0.06, wet: 0.7, meant: true } );
		felted( s, face( - 2.4, 0, 2.2, 2.6 ) ); wired( s, { face: face( 0.2, 0, 2.2, 2.6 ), off: 0.12 } );
		watered( s, { ring: [ [ - 2.4, 0.7 ], [ - 0.2, 0.7 ], [ - 0.2, 0.15 ], [ - 2.4, 0.15 ] ], top: 0.12, deep: 0.1 } );

	},
	/** what is bent or grown and not sawn: poles of bamboo, ribs of steel, stems, roots, beams glued out of boards */

	greenstrands: ( build, _numbers, seed ) => put( build, seed, { parts: [ { by: 'garden', house: bones() } ], strands: [
		...[ - 0.09, 0, 0.09 ].flatMap( ( x, i ) => [ 0, 0.09 ].map( ( z ) => strand( 'culm', bow( [ - 3.2 + x, 0, z ], [ - 0.9 - x, 0, z ], 2.4 - 0.1 * i, 18 ), 0.042 ) ) ),
		...[ 0, 1, 2, 3, 4, 5 ].map( ( k ) => { const a = k / 6 * 2 * Math.PI; return strand( 'rib', curved( [ [ 0.6 + 0.2 * Math.cos( a ), 0, 0.2 * Math.sin( a ) ], [ 0.6 + 0.22 * Math.cos( a ), 1.5, 0.22 * Math.sin( a ) ], [ 0.6 + 0.85 * Math.cos( a ), 2.5, 0.85 * Math.sin( a ) ] ], 8 ), 0.03 ); } ), ...[ 0.7, 1.5 ].map( ( y ) => strand( 'ring', hoop( [ 0.6, y, 0 ], 0.225, 24 ), 0.016 ) ), strand( 'ring', hoop( [ 0.6, 2.5, 0 ], 0.86, 40 ), 0.02 ),
		strand( 'trunk', curved( [ [ 2.1, 0, 0 ], [ 2.25, 1, 0.1 ], [ 2, 1.9, 0 ], [ 2.3, 2.7, 0.1 ] ], 6 ), [ 0.17, 0.07 ] ), ...[ 0, 1, 2, 3, 4 ].map( ( k ) => strand( 'root', curved( [ [ 2.6 + 0.14 * k, 2.6, 0.1 * ( k % 2 ) ], [ 2.75 + 0.1 * k, 1.7, 0.12 ], [ 2.6 + 0.17 * k, 0.8, 0.05 ], [ 2.5 + 0.3 * k, 0, 0.3 * ( k % 3 ) ] ], 6 ), [ 0.03 + 0.012 * ( k % 3 ), 0.05 ] ) ),
		strand( 'glulam', bow( [ 4.1, 0, 0 ], [ 6.4, 1.6, 0 ], 0.9, 18 ), 0.17 ), strand( 'withy', curved( [ [ 4.4, 0, 0.5 ], [ 4.7, 0.8, 0.5 ], [ 5.4, 1, 0.5 ], [ 6.2, 0.3, 0.5 ] ], 8 ), 0.014 ), strand( 'chain', [ [ 6.4, 1.55, 0.12 ], [ 6.4, 0.2, 0.12 ] ], 0.03 ),
	] }, { coarse: 1.4 } ),
	/** skins over a net: clay on wattle with a round window, shingles of wood, panes and cells between ribs */

	greenskins: ( build, _numbers, seed ) => {

		const egg = ( x: number, r: number, h: number, a0 = 0, a1 = 2 * Math.PI, n = 24 ): Vec[][] => Array.from( { length: 13 }, ( _, i ) => { const t = i / 12, w = r * ( 0.82 + 0.5 * t - 0.95 * t ** 3 ); return Array.from( { length: n + 1 }, ( _e, k ): Vec => { const a = a0 + ( a1 - a0 ) * k / n; return [ x + w * Math.sin( a ), h * t, w * Math.cos( a ) ]; } ); } ), eye = [ { row: 5.5, place: 1.5, high: 3.2, wide: 2.9 } ], net = egg( - 2.6, 1, 2.3 ), bent = egg( 0.2, 1.05, 2.2, - 0.9, 0.9, 14 ), blade: Vec[][] = Array.from( { length: 7 }, ( _, i ) => Array.from( { length: 7 }, ( _e, k ): Vec => [ 1.9 + 0.28 * k, 0.5 + 0.3 * i, 0.12 * Math.sin( k / 6 * Math.PI ) - 0.03 * i ] ) );
		put( build, seed, { parts: [ { by: 'garden', house: bones() } ], skins: [ eyed( 'plaster', 0.09, net, eye ), eyed( 'glass', 0.02, net, eye, true ), { of: 'shingle', thick: 0.04, net: bent }, { of: 'sunleaf', thick: 0.03, net: blade } ] }, { coarse: 1.4 } );

	},
	/** walls and roofs that were cut in a meadow and in a swamp: turf set aslant and laid flat, leaves tied on in shocks, bark */

	greenroofs: ( build, _numbers, seed ) => {

		const farm = turfFarm( { gables: [ { wide: 2.4, deep: 2.6, eave: 1.5, door: true } ], wall: 1, pitch: 1.18, much: 0, wild: 0 } ), hut = crownHouse( { high: 0.4, plan: [ 5.2, 2.8 ], much: 0, wild: 0 } );
		put( build, seed, placeMoved( { parts: farm.parts.filter( ( p ) => p.by !== 'garden' ) }, [ - 3.2, 0, 0 ] ), { coarse: 1.8 } );
		put( build, seed + 1, placeMoved( { parts: hut.parts.filter( ( p ) => p.by !== 'garden' ) }, [ 2.8, 0, 0 ] ), { coarse: 1.8 } );

	},
};
/** Stone of the ancient world. */
export const GREEN_STONE_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	greentemple: ( build, _numbers, seed ) => put( build, seed, takenGallery(), { damp: 0.4, age: 0.8, coarse: 5.5 } ),
	greenmayatended: ( build, _numbers, seed ) => put( build, seed, steepHill( 'tended' ), { coarse: 4 } ),
	greenmayaleft: ( build, _numbers, seed ) => put( build, seed, steepHill( 'left' ), { coarse: 4, age: 0.9, damp: 0.4 } ),
};
/** A church of the middle ages. */
export const GREEN_EUROPE_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	greenabbeytended: ( build, _numbers, seed ) => put( build, seed, abbey( 'tended' ), { coarse: 3.4 } ),
	greenabbeyleft: ( build, _numbers, seed ) => put( build, seed, abbey( 'left' ), { coarse: 3.4, age: 0.9, damp: 0.4 } ),
};
/** A merchant's house in the south of China. */
export const GREEN_CHINA_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	greenwhitetended: ( build, _numbers, seed ) => put( build, seed, whiteHouse( 'tended' ), { coarse: 3, age: 0.12, damp: 0.02 } ),
	greenwhiteleft: ( build, _numbers, seed ) => put( build, seed, whiteHouse( 'left' ), { coarse: 3, age: 0.9, damp: 0.4 } ),
};
