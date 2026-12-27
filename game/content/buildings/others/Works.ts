// The five small kinds of buildings to look at: pieces of two to five metres that show what each kind has of its own,
// and whole buildings after real ones, whose sizes stand beside them where they were published; every other size is a
// guess from photographs. Each is a skeleton under one of the lists.
import type { Bearing, StructureBuild as Build, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Decay, type Skeleton, type Wall, bones, box, carried, moved, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import type { Sample } from '../Laying.ts';
import { TRIBE } from '../Tribe.ts';
import { HOUSES } from '../china/Lists.ts';
import { DESERT_WORKS } from '../desert/Works.ts';
import { JAPAN } from '../japan/Lists.ts';
import { granaries, grassYard, paintedHouse, paintedYard, shellYard, stoneRing } from './Africa.ts';
import { stood } from './Building.ts';
import { barn, mission, shop, street, waterStop } from './Frontier.ts';
import { farmYard, strawHouse, throneHall, tiledHouse, villageLane } from './Korea.ts';
import { OTHERS_LISTS } from './Lists.ts';
import { bochka, logHouse, logPyramid, manyDomed, onion, whiteChurch } from './Onion.ts';
import { OTHERS_MATERIALS } from './Stuffs.ts';
import { blackTent, hungCloths, tipi, yurt } from './Tents.ts';

/** The lists with the materials of every trade they take from: medieval Europe's and the desert's, and for the houses of posts and ties the far east's. */
export const OTHERS_WORKS = { materials: { ...TRIBE.materials, ...COMMON.materials, ...HOUSES.materials, ...JAPAN.materials, ...DESERT_WORKS.materials, ...OTHERS_MATERIALS }, ...OTHERS_LISTS };
const piece = ( build: Build, numbers: typeof OTHERS_WORKS, seed: number, list: keyof typeof OTHERS_LISTS, plan: () => Skeleton, { turn = 0, coarse = 1.8, age = 0.35, damp = 0.05, decay }: { turn?: number; decay?: Decay } & Partial<Bearing> = {} ): void => stood( build, { age, damp, coarse }, seed, turn ? moved( plan(), [ 0, 0, 0 ], turn ) : plan(), numbers[ list ], decay );

/** A length of wall by itself, its front at z 0, or so far behind it. */
const length = ( of: string, wide: number, y0: number, y1: number, thick: number, back = 0 ): Wall => ( { as: 'free', of, from: [ - wide / 2, y0, - back - thick / 2 ] as Vec, to: [ wide / 2, y0, - back - thick / 2 ] as Vec, thick, head: [ [ 0, y1 - y0 ], [ wide, y1 - y0 ] ], out: [ 0, 0, 1 ] } );
/** The end of one arm of the church of logs: a keel over the wall, an onion on its back. */
const keelAndOnion = (): Skeleton => together(
	carried( { on: box( 4.4, 2.6, [ 0, - 1.3 ] ), of: 'wall', thick: 0.24, storeys: [ { high: 1.3 } ], roof: { closing: { as: 'skirt', upto: 0.75 }, pitch: 30, eave: 0.5, rafter: 0.1, cover: 0.06 } } ),
	bochka( [ 0, 1.6, - 0.75 ], 3, 3.4, 2, 0, { over: 0.75, rim: 'keel rim' } ), onion( { at: [ 0, - 0.95 ], foot: 1.6 + 0.86 * 3.4, neck: 0.68, drum: 1.3, radius: 1.2, high: 2.75, cross: 1.35 } ),
);
/** Three domes of glazed tiles side by side: ribs, folds and points. */
const threeDomes = (): Skeleton => together( ...[ 'dome a', 'dome c', 'dome e' ].map( ( of, k ) => onion( { at: [ ( k - 1 ) * 4.1, k === 1 ? - 0.6 : 0 ], foot: 0, neck: 1.2, drum: 1.3, radius: 1.7, high: 3.9, curve: 'slim', of, drumOf: 'wall', cross: 1.1, bands: true } ) ) );

const samples = {
	// ---- onion domes and houses of logs. The church of the Transfiguration, Kizhi, 1714: 22 domes, 37 m high
	keelonion: ( build, numbers, seed ) => piece( build, numbers, seed, 'shingled', keelAndOnion, { turn: - 0.5, coarse: 2, age: 0.6 } ),
	glazeddomes: ( build, numbers, seed ) => piece( build, numbers, seed, 'coloured', threeDomes, { coarse: 2.2, age: 0.2 } ),
	logchurch: ( build, numbers, seed ) => piece( build, numbers, seed, 'shingled', () => logPyramid(), { coarse: 6, age: 0.6 } ),
	// The church of the Intercession on the Nerl, 1165: white limestone, three bays to a side
	whitechurch: ( build, numbers, seed ) => piece( build, numbers, seed, 'whitestone', () => whiteChurch(), { coarse: 5 } ),
	// The cathedral of the Intercession on the Moat, Moscow, 1561: nine churches on one foot
	domedchurch: ( build, numbers, seed ) => piece( build, numbers, seed, 'coloured', () => manyDomed(), { coarse: 7, age: 0.2 } ),
	loghouse: ( build, numbers, seed ) => piece( build, numbers, seed, 'izba', () => logHouse(), { coarse: 2.6 } ),
	carvedwindow: ( build, numbers, seed ) => piece( build, numbers, seed, 'izba', () => logHouse( { deep: 3, porch: false, gate: false } ), { coarse: 2.4 } ),
	// ---- a town of the west, about 1880
	saloon: ( build, numbers, seed ) => piece( build, numbers, seed, 'frontier', () => shop( { wide: 8.6, storeys: 2, head: 'steps', of: 'front red', sign: 'LAZY ELK SALOON', tall: 0.6, porch: 'gallery', door: 'batwings' } ), { coarse: 3 } ),
	batwings: ( build, numbers, seed ) => piece( build, numbers, seed, 'frontier', () => shop( { wide: 6, deep: 5, head: 'arch', of: 'front ochre', sign: 'SALOON', tall: 0.56, door: 'batwings' } ), { coarse: 1.8 } ),
	boardstreet: ( build, numbers, seed ) => piece( build, numbers, seed, 'frontier', () => street(), { coarse: 5 } ),
	gambrelbarn: ( build, numbers, seed ) => piece( build, numbers, seed, 'ironroofed', () => barn(), { coarse: 3.4, age: 0.5 } ),
	waterstop: ( build, numbers, seed ) => piece( build, numbers, seed, 'frontier', () => waterStop(), { coarse: 3, age: 0.5 } ),
	// Mission San Diego de Alcala: a bell wall of 14 m with five bells
	mission: ( build, numbers, seed ) => piece( build, numbers, seed, 'mission', () => mission(), { coarse: 5 } ),
	// ---- tents. A ger of five lattices is 5.8 m across
	yurt: ( build, numbers, seed ) => piece( build, numbers, seed, 'tent', () => yurt(), { coarse: 2 } ),
	openyurt: ( build, numbers, seed ) => piece( build, numbers, seed, 'tent', () => yurt( { bare: [ 14, 172 ] } ), { coarse: 2 } ),
	tipi: ( build, numbers, seed ) => piece( build, numbers, seed, 'tent', () => tipi(), { coarse: 2 } ),
	blacktent: ( build, numbers, seed ) => piece( build, numbers, seed, 'tent', () => blackTent(), { coarse: 2 } ),
	hungcloths: ( build, numbers, seed ) => piece( build, numbers, seed, 'tent', () => hungCloths(), { coarse: 2.4 } ),
	// ---- Africa's houses of earth, grass and stone. The royal court of Tiebele; granaries of the Dogon
	paintedwall: ( build, numbers, seed ) => piece( build, numbers, seed, 'painted', () => paintedHouse( { wide: 4.2, deep: 3, high: 2.5, door: 0.36 } ), { turn: - 0.4 } ),
	paintedyard: ( build, numbers, seed ) => piece( build, numbers, seed, 'painted', () => paintedYard(), { coarse: 3.4 } ),
	strawgranaries: ( build, numbers, seed ) => piece( build, numbers, seed, 'granary', () => granaries(), { coarse: 2.8, age: 0.5 } ),
	// Shell houses of the Musgum: 5 to 7 m across, up to 9 m high
	ribbedshells: ( build, numbers, seed ) => piece( build, numbers, seed, 'shell', () => shellYard(), { coarse: 3.4 } ),
	grasshouses: ( build, numbers, seed ) => piece( build, numbers, seed, 'grass', () => grassYard(), { coarse: 3 } ),
	// The great enclosure of Great Zimbabwe: 250 m round, up to 11 m high and 5.5 m thick; its tower 5.5 m across
	stonering: ( build, numbers, seed ) => piece( build, numbers, seed, 'drystone', () => stoneRing(), { coarse: 6, age: 0.7 } ),
	chevrons: ( build, numbers, seed ) => piece( build, numbers, seed, 'drystone', () => bones( { walls: [ length( 'drystone', 4.4, 0, 1.5, 1.1 ), length( 'chevron', 4.4, 1.5, 2.1, 1.04, 0.03 ), length( 'core', 4.4, 1.5, 2.1, 0.6, 0.25 ), length( 'drystone head', 4.4, 2.1, 2.5, 1.1 ) ] } ), { age: 0.7 } ),
	// ---- Korea. The hall of the throne, Gyeongbokgung: five bays by five, 30 by 21 m, 22.5 m high without its terraces
	tiledhouse: ( build, numbers, seed ) => piece( build, numbers, seed, 'hanok', () => tiledHouse(), { coarse: 3.6 } ),
	netroof: ( build, numbers, seed ) => piece( build, numbers, seed, 'choga', () => strawHouse( { bays: [ 2.5, 2.5 ] } ), { coarse: 3.9 } ),
	koreastraw: ( build, numbers, seed ) => piece( build, numbers, seed, 'choga', () => farmYard(), { coarse: 3.6 } ),
	thronehall: ( build, numbers, seed ) => piece( build, numbers, seed, 'throne', () => throneHall(), { coarse: 14, age: 0.2 } ),
	walledlane: ( build, numbers, seed ) => piece( build, numbers, seed, 'hanok', () => villageLane(), { coarse: 5 } ),
} as const satisfies Record<string, Sample<typeof OTHERS_WORKS>>;
export const OTHERS_WORK_SAMPLES: Readonly<Record<keyof typeof samples, Sample<typeof OTHERS_WORKS>>> = samples;
