// What the first builders put up, to look at: every house, what stands between them and the two villages ( Houses.ts,
// Between.ts ), and pieces of two to five metres that show what this kind has of its own: things tied, walls that let
// the light through, straw under a net, shells in mud, stones of the reef, feet that stand in the water.
import type { Bearing, StructureBuild as Build } from '../../../../packages/render/making.ts';
import { type Decay, type Skeleton, bones, moved, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import type { Sample } from '../Laying.ts';
import { TRIBE } from '../Tribe.ts';
import { HOUSES } from '../china/Lists.ts';
import { CITY_SURFACES } from '../city/Looks.ts';
import { DESERT_WORKS } from '../desert/Works.ts';
import { greened } from '../green/Building.ts';
import type { GreenPlace } from '../green/Place.ts';
import { GREEN_SURFACES } from '../green/Stuffs.ts';
import { JAPAN } from '../japan/Lists.ts';
import { OTHERS_MATERIALS } from '../others/Stuffs.ts';
import { TRIBE_PLACES } from './Between.ts';
import { builtByHand } from './Building.ts';
import { TRIBE_HOUSES } from './Houses.ts';
import { leftReef } from './Left.ts';
import { TRIBE_LISTS } from './Lists.ts';
import { decked, ladder, longRoof, lying, put, upright, wallOf } from './Planning.ts';
import { TRIBE_WORK_MATERIALS } from './Stuffs.ts';

/** The lists with the materials of every trade they take from. */
export const TRIBE_WORKS = { materials: { ...TRIBE.materials, ...COMMON.materials, ...HOUSES.materials, ...JAPAN.materials, ...DESERT_WORKS.materials, ...OTHERS_MATERIALS, ...TRIBE_WORK_MATERIALS }, ...TRIBE_LISTS };
/** The same, and what a place needs that plants live on. */
export const TRIBE_GREEN_WORKS = { materials: { ...CITY_SURFACES, ...GREEN_SURFACES, ...TRIBE_WORKS.materials } };

type Told = { turn?: number; decay?: Decay } & Partial<Bearing>;
const piece = ( build: Build, numbers: typeof TRIBE_WORKS, seed: number, list: keyof typeof TRIBE_LISTS, plan: () => Skeleton, { turn = 0, coarse = 1.6, age = 0.4, damp = 0.08, decay }: Told = {} ): void => builtByHand( build, { age, damp, coarse }, seed, turn ? moved( plan(), [ 0, 0, 0 ], turn ) : plan(), numbers[ list ], decay );
const ALL = { ...TRIBE_HOUSES, ...TRIBE_PLACES };
/** One of the houses or places by its name, in the list it is made of. */
const whole = ( build: Build, numbers: typeof TRIBE_WORKS, seed: number, name: keyof typeof ALL, told: Told ): void => piece( build, numbers, seed, ALL[ name ].list, ALL[ name ].plan, told );
const left = ( build: Build, seed: number, place: () => GreenPlace, coarse: number ): void => greened( build, { age: 0.85, damp: 0.25, coarse }, seed, place() );

/** A length of wall by itself, with a post at either end where it hangs on something. */
const length = ( of: string, wide: number, high: number, thick: number, z = 0, held = false ): Skeleton => bones( { walls: [ wallOf( of, [ - wide / 2, z ], [ wide / 2, z ], 0, high, thick, [], 'free' ) ], posts: held ? [ - 1, 1 ].map( ( e ) => upright( [ e * ( wide / 2 + 0.06 ), - 0.3, z ], [ e * ( wide / 2 + 0.06 ), high + 0.14, z ], 0.06 ) ) : [], bars: held ? [ lying( [ - wide / 2 - 0.35, high + 0.02, z - 0.02 ], [ wide / 2 + 0.3, high + 0.02, z - 0.02 ], 0.045, 'plate' ) ] : [] } );
/** Two posts, what lies on them, and a brace: every way two sticks meet. */
const tiedFrame = (): Skeleton => bones( {
	posts: [ - 0.75, 0.75 ].map( ( x ) => upright( [ x, - 0.3, 0 ], [ x, 1.5, 0 ], 0.075 ) ),
	bars: [ lying( [ - 1.25, 1.55, 0 ], [ 1.3, 1.55, 0.02 ], 0.06, 'plate' ), lying( [ - 1.05, 1.18, 0.125 ], [ 1.1, 1.2, 0.125 ], 0.045, 'tie' ), lying( [ - 0.95, 0.35, - 0.115 ], [ 0.4, 1.7, - 0.1 ], 0.036, 'brace' ), lying( [ - 1.35, 1.63, 0.03 ], [ 0.2, 1.645, 0.06 ], 0.032, 'pole' ), ...[ - 0.45, - 0.05, 0.35 ].map( ( x ) => lying( [ x, 1.64, - 0.55 ], [ x + 0.05, 1.63, 0.6 ], 0.026, 'pole' ) ) ],
} );

const samples = {
	// ---- the pieces
	tribeties: ( build, numbers, seed ) => piece( build, numbers, seed, 'staved', tiedFrame, { turn: - 0.35, coarse: 1 } ),
	tribematwall: ( build, numbers, seed ) => piece( build, numbers, seed, 'matted', () => length( 'other', 3.6, 2, 0.05, 0, true ), { coarse: 1 } ),
	tribestavewall: ( build, numbers, seed ) => piece( build, numbers, seed, 'staved', () => length( 'other', 3, 2, 0.06, 0, true ), { coarse: 1 } ),
	tribebarkwall: ( build, numbers, seed ) => piece( build, numbers, seed, 'bark', () => length( 'other', 3.6, 2.2, 0.06 ), { coarse: 1 } ),
	tribeshellwall: ( build, numbers, seed ) => piece( build, numbers, seed, 'shelled', () => length( 'other', 2.6, 1.7, 0.4 ), { turn: - 0.3, coarse: 1 } ),
	tribereefwall: ( build, numbers, seed ) => piece( build, numbers, seed, 'reef', () => together( moved( length( 'other', 1.9, 1.5, 0.42 ), [ - 1.05, 0, 0 ] ), moved( length( 'field wall', 1.9, 1.3, 0.42 ), [ 1.1, 0, 0.1 ] ) ), { turn: - 0.2, coarse: 1.2 } ),
	// ( a corner of a roof of seaweed under its net, low enough to look at from above )
	tribeweedroof: ( build, numbers, seed ) => piece( build, numbers, seed, 'seaweed', () => bones( { roofs: [ longRoof( { long: 2.6, half: 1.6, rise: [ [ 0, 0.5 ], [ 1.6, 2.3 ] ], front: { over: 0.1 }, back: { over: 0.1 } } ) ] } ), { turn: - 0.35, coarse: 1.8 } ),
	tribegrassroof: ( build, numbers, seed ) => piece( build, numbers, seed, 'grass', () => bones( { roofs: [ longRoof( { long: 2.6, half: 1.6, rise: [ [ 0, 0.5 ], [ 0.8, 1.55 ], [ 1.6, 2.1 ] ], front: { over: 0.1 }, back: { over: 0.1 } } ) ] } ), { turn: - 0.35, coarse: 1.6 } ),
	// ( the water stands at 0 )
	tribefeet: ( build, numbers, seed ) => piece( build, numbers, seed, 'staved', () => together( decked( [ 0, 2.4 ], 2.2, 1.1, { deep: 1.4, apart: 1.1 } ), ladder( [ 1.2, - 0.6, 1.75 ], [ 1.2, 1.1, 1.05 ], 0.5 ), bones( { posts: [ put( 'jar', [ 0.55, 1.1, - 0.4 ], 0.5 ), put( 'basket', [ 0.95, 1.1, - 0.55 ], 0.34 ) ] } ) ), { coarse: 1.2 } ),
	tribepots: ( build, numbers, seed ) => piece( build, numbers, seed, 'grass', () => bones( { posts: [ put( 'hearth', [ 0, 0, 0 ], 0.32 ), put( 'cooking pot', [ 0.02, 0.17, 0.02 ], 0.34 ), put( 'jar', [ - 0.95, 0, - 0.15 ], 0.5 ), put( 'pointed jar', [ 0.86, - 0.1, - 0.3 ], 0.66, 0, [ 0.12, - 0.05 ] ), put( 'basket', [ - 0.62, 0, 0.42 ], 0.34 ), put( 'bowl', [ 0.62, 0, 0.42 ], 0.14 ), put( 'bowl', [ 0.86, 0, 0.3 ], 0.12 ) ] } ), { coarse: 1 } ),
	// ---- the houses. The Li's house like a boat turned over: 14.7 m long, its roof 6 m wide and 3.2 m high
	tribeboat: ( build, numbers, seed ) => whole( build, numbers, seed, 'boat', { coarse: 3 } ),
	tribeboatraised: ( build, numbers, seed ) => whole( build, numbers, seed, 'boatraised', { coarse: 3 } ),
	tribepiled: ( build, numbers, seed ) => whole( build, numbers, seed, 'piled', { coarse: 4, age: 0.5 } ),
	// The houses on piles in Lake Constance, as they were built again: 7 by 10 m, 2 to 5 m of water under them
	tribelake: ( build, numbers, seed ) => whole( build, numbers, seed, 'lake', { coarse: 3.4, age: 0.6 } ),
	// A longhouse of the Iroquois: 6 to 7 m wide, about 4.6 m high, a fire every 6 to 7 m
	tribebark: ( build, numbers, seed ) => whole( build, numbers, seed, 'bark', { coarse: 3 } ),
	// A round house of Samoa: 9.6 by 8.4 m, its ridge 6.1 m up
	tribeopen: ( build, numbers, seed ) => whole( build, numbers, seed, 'open', { coarse: 3.4 } ),
	tribeweed: ( build, numbers, seed ) => whole( build, numbers, seed, 'seaweed', { coarse: 3.4, age: 0.75 } ),
	tribeshells: ( build, numbers, seed ) => whole( build, numbers, seed, 'shells', { coarse: 3.4 } ),
	tribereef: ( build, numbers, seed ) => whole( build, numbers, seed, 'reef', { coarse: 3.4, age: 0.6 } ),
	tribepits: ( build, numbers, seed ) => whole( build, numbers, seed, 'pits', { coarse: 3.4 } ),
	tribespirit: ( build, numbers, seed ) => whole( build, numbers, seed, 'spirit', { coarse: 4 } ),
	// A hut of mammoth bones: 5.9 by 4.6 m
	tribebones: ( build, numbers, seed ) => whole( build, numbers, seed, 'bones', { coarse: 1.4, age: 0.6 } ),
	tribestoneroom: ( build, numbers, seed ) => whole( build, numbers, seed, 'stoneroom', { coarse: 2.4, age: 0.7 } ),
	// ---- between the houses, and the villages
	tribelookout: ( build, numbers, seed ) => whole( build, numbers, seed, 'lookout', { coarse: 2.6 } ),
	tribestockade: ( build, numbers, seed ) => whole( build, numbers, seed, 'stockade', { coarse: 2.6, age: 0.6 } ),
	triberacks: ( build, numbers, seed ) => whole( build, numbers, seed, 'racks', { coarse: 1.4 } ),
	tribefirehouse: ( build, numbers, seed ) => whole( build, numbers, seed, 'firehouse', { coarse: 2.4 } ),
	tribelanding: ( build, numbers, seed ) => whole( build, numbers, seed, 'landing', { coarse: 1.8 } ),
	tribewalk: ( build, numbers, seed ) => whole( build, numbers, seed, 'waterwalk', { coarse: 1.8 } ),
	tribefields: ( build, numbers, seed ) => whole( build, numbers, seed, 'stonefields', { coarse: 4, age: 0.7 } ),
	tribewatervillage: ( build, numbers, seed ) => whole( build, numbers, seed, 'watervillage', { coarse: 7 } ),
	tribebeachvillage: ( build, numbers, seed ) => whole( build, numbers, seed, 'beachvillage', { coarse: 7 } ),
} as const satisfies Record<string, Sample<typeof TRIBE_WORKS>>;
export const TRIBE_WORK_SAMPLES: Readonly<Record<keyof typeof samples, Sample<typeof TRIBE_WORKS>>> = samples;

const green = {
	// ---- long after the last one went: the roof is gone, the walls stand as high as the wind left them
	tribereefleft: ( build, _numbers, seed ) => left( build, seed, leftReef, 3 ),
} as const satisfies Record<string, Sample<typeof TRIBE_GREEN_WORKS>>;
export const TRIBE_GREEN_SAMPLES: Readonly<Record<keyof typeof green, Sample<typeof TRIBE_GREEN_WORKS>>> = green;
