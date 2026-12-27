// The houses of the first builders after such as have stood or stand somewhere: for each its numbers and the name of
// a list, and nothing else. Sizes that were published stand as such beside them; every other one is a guess from
// photographs.
import { type Skeleton, bones, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import type { TRIBE_LISTS } from './Lists.ts';
import { type Hand, type RoundHand, handHouse, oval, placed, porched, roundHouse, setAlong } from './Planning.ts';
import { boneHut, stoneRoom, wedgeHall } from './Rooms.ts';

export interface TribeHouse { list: keyof typeof TRIBE_LISTS; plan: () => Skeleton }

/** A boat turned over, on the ground: a house of the Li, Baicha. 14.7 m long, 6 m wide at the eaves and 4.7 at the walls, its ridge 3.2 m high, the eaves 0.8; three posts under the ridge. */
export const BOAT: Hand = { long: 12.6, wide: 4.7, wall: 1.35, ridge: 3.15, bow: 0.75, eave: 0.62, front: { over: 1.1, leans: 0.45 }, back: { over: 0.9, leans: 0.35 }, porch: [ 1.9, 1.5 ], bay: 2.1, post: 0.075, middle: 3, thick: 0.14, doors: { at: 0.75, wide: 0.8, high: 1.7, back: true }, holds: [ [ 'jar', 0.9, 0.55, 0.5 ], [ 'jar', 0.93, 0.36, 0.38, 60 ], [ 'hearth', - 0.1, 0.1, 0.28 ], [ 'cooking pot', - 0.06, 0.1, 0.3 ] ] };
/** The same on short piles, its floor half a metre up, its walls of split wood; a terrace before it two thirds as deep as it is wide. */
export const BOAT_RAISED: Hand = { ...BOAT, long: 9.6, wide: 4.2, floor: 0.6, wall: 1.05, ridge: 2.75, bow: 0.85, eave: 0.75, porch: [ 1.4, 0 ], front: { over: 0.8, leans: 0.35 }, back: { over: 0.4 }, bay: 1.6, thick: 0.08, doors: { at: 0.35, wide: 0.75, high: 1.45, shut: 'stave door', ajar: 1.9 }, terrace: [ 1.7, 4.2 ], climb: 'trunk', holds: [ [ 'jar', 0.82, - 0.62, 0.5 ], [ 'jar', 0.86, - 0.4, 0.36 ] ] };
/** A long house on piles, Hemudu, seven thousand years old: more than 23 m long, 6.4 m deep with a porch of 1.3, its floor 0.8 to 1 m up, posts of 2.6 m. Here twelve metres of it. */
export const PILED: Hand = { long: 12, wide: 6.4, floor: 0.95, wall: 1.15, ridge: 5.1, eave: 0.95, front: { over: 1.5, leans: 0.22 }, back: { over: 0.6 }, rows: [ 1.6 ], bay: 2, post: 0.09, middle: 2, porch: [ 1.3, 0 ], thick: 0.07, doors: { at: - 0.95, wide: 0.9, high: 1.7, shut: 'mat door', ajar: 1.7 }, terrace: [ 2.2, 6.4 ], climb: 'ladder', rail: true, horns: 0.55, holds: [ [ 'cooking pot', 0.86, 0.5, 0.3 ], [ 'jar', 0.86, - 0.62, 0.46 ] ] };
/** A house of a village in a lake, Unteruhldingen, three thousand years old: seven metres by ten, three or four rows of piles. The water stands at 0. */
export const LAKE: Hand = { long: 7.6, wide: 5, floor: 1.55, deep: 2.6, wall: 1.75, ridge: 5.2, eave: 0.85, front: { over: 0.9, leans: 0.12 }, back: { over: 0.6 }, lifted: { corner: 0.5, over: 3.4 }, bay: 1.9, post: 0.095, middle: 2, thick: 0.13, doors: { at: 0, wide: 0.85, high: 1.65, shut: 'stave door', ajar: 1.4 }, terrace: [ 2.6, 6 ], climb: null, horns: 0.6, holds: [] };
/** A long house of the Haudenosaunee: 6 to 7 m wide, about 4.6 high, a family every six metres; platforms along both sides. */
export const LONG: Hand = { long: 18, wide: 6.2, wall: 2.1, ridge: 4.6, bow: 0.9, eave: 0.12, front: { over: 0.08 }, back: { over: 0.08 }, rows: [ 1.55 ], bay: 3, post: 0.08, middle: 0, thick: 0.05, sides: 'wall', ends: 'wall', doors: { at: 0, wide: 1, high: 1.8, shut: 'mat door', ajar: 0.9, back: true }, holds: [ [ 'hearth', 0.62, 0, 0.28 ], [ 'hearth', 0, 0, 0.28 ], [ 'hearth', - 0.62, 0, 0.28 ], [ 'cooking pot', 0.66, 0.12, 0.3 ], [ 'jar', 0.4, 0.5, 0.5 ] ] };
/** A guest house of Samoa: 9.6 by 8.4 m, its ridge 6.1 m up; no walls, blinds between the posts. */
export const OPEN: Hand = { long: 2, wide: 7, floor: 0, wall: 1.95, ridge: 5.2, bow: 0.7, eave: 0.75, front: 'round', back: 'round', bay: 1.35, post: 0.085, middle: 1, sides: 'blind', ends: 'blind', thick: 0.05 };
/** A house under seaweed, Rongcheng: bays of three metres, 3.6 to 4 m deep, walls of boulders 0.4 to 0.5 m thick and 2.5 high, a roof of fifty degrees whose ends stand higher than its middle. */
export const WEEDED: Hand = { frame: false, entry: 'side', long: 9.4, wide: 3.9, wall: 2.45, ridge: 4.75, eave: 0.42, front: { over: 0.28 }, back: { over: 0.28 }, lifted: { corner: 0.3, over: 3.4 }, bay: 3, post: 0.085, thick: 0.45, doors: { at: 0, wide: 0.95, high: 1.95, shut: 'stave door', ajar: 0.7 }, windows: [ [ - 2.9, 0.95, 0.95, 0.95 ], [ 2.9, 0.95, 0.95, 0.95 ] ] };
/** A house of oyster shells, Xiaozhou and Xunpu: walls 0.6 m thick, rows of shells 8 to 11 cm apart, none in the lowest half metre. The real ones carry tiles; here it has straw. */
export const SHELLED: Hand = { ...WEEDED, long: 7.6, wide: 4.4, wall: 2.6, ridge: 4.9, eave: 0.6, front: { over: 0.35 }, back: { over: 0.35 }, lifted: undefined, thick: 0.5, doors: { at: - 0.9, wide: 0.95, high: 1.95, shut: 'stave door', ajar: 0.5 }, windows: [ [ 1.7, 0.7, 1.15, 0.8 ] ] };
/** A house of reef stone, Penghu: walls 0.36 to 0.45 m thick, 3.3 to 3.6 m to the ridge, a door of 1.06 by 1.97 m. */
export const REEF: Hand = { ...WEEDED, long: 8.4, wide: 4.2, wall: 2.3, ridge: 4.5, eave: 0.4, lifted: undefined, thick: 0.42, doors: { at: 0, wide: 1.06, high: 1.97, shut: 'stave door', ajar: 0.9 }, windows: [ [ - 2.5, 0.6, 1.1, 0.7 ], [ 2.5, 0.6, 1.1, 0.7 ] ] };
/** The round house of Banpo, six thousand years old: four to five metres across, posts round a hearth. */
export const ROUND: RoundHand = { radius: 2.4, wall: 1.15, ridge: 3.75, bow: 0.25, eave: 0.55, posts: 13, post: 0.06, inner: 0.95, thick: 0.13, door: { wide: 0.7, high: 1.05 }, porch: [ 1.3, 1.1, 1.75, 0.62 ], holds: [ [ 'hearth', 0, 0, 0.26 ], [ 'jar', 0.5, - 0.35, 0.45 ] ] };
/** The square one: a pit of 0.7 m under a roof that begins at the ground on all four sides; a passage slopes down into it. */
export const SQUARE: Hand = { long: 4.6, wide: 4.6, wall: 0.3, ridge: 3.6, eave: 0.3, front: 'hip', back: 'hip', bay: 1.5, post: 0.06, middle: 0, sides: null, ends: null };

const stoneFoot = ( rx: number, rz: number ) => together( setAlong( 'boulder', oval( rx, rz, [ 0, 0 ], - 0.16 ), 0.52, 0.46, { closed: true } ), setAlong( 'boulder', oval( rx + 0.75, rz + 0.75, [ 0, 0 ], - 0.3 ), 0.6, 0.46, { closed: true } ) );
export const TRIBE_HOUSES = {
	boat: { list: 'grass', plan: () => handHouse( BOAT ) },
	boatraised: { list: 'staved', plan: () => handHouse( BOAT_RAISED ) },
	piled: { list: 'matted', plan: () => handHouse( PILED ) },
	lake: { list: 'daubed', plan: () => placed( [ [ handHouse( LAKE ), - 3.2, 0 ], [ handHouse( { ...LAKE, long: 6.2, wide: 4.4, ridge: 4.8, doors: { ...LAKE.doors!, at: 0.3 } } ), 3.3, 0.9 ] ] ) },
	bark: { list: 'bark', plan: () => handHouse( LONG ) },
	open: { list: 'open', plan: () => together( placed( [ [ handHouse( { ...OPEN, floor: 0 } ), 0, 0, 0, 0.3 ] ] ), stoneFoot( 4.6, 5.6 ), bones( { floors: [ { as: 'floor', of: 'gravel', corners: oval( 4.75, 5.75 ).map( ( [ x, , z ] ) => [ x, z ] ), holes: [], top: 0.3, thick: 0.3, way: [ 1, 0, 0 ] } ] } ) ) },
	seaweed: { list: 'seaweed', plan: () => handHouse( WEEDED ) },
	shells: { list: 'shelled', plan: () => handHouse( SHELLED ) },
	reef: { list: 'reef', plan: () => handHouse( REEF ) },
	pits: { list: 'grass', plan: () => placed( [ [ roundHouse( ROUND ), - 2.9, 0, 12 ], [ porched( handHouse( SQUARE ), [ 1.5, 1.3, 1.85, 0.04 ], 2.5 ), 3.6, - 0.8, - 14 ] ] ) },
	/** A spirit house of the Abelam: a triangle seen from above and from before, up to 25 m high, plaited stuff two to three metres high at the foot of its painted front. */
	spirit: { list: 'spirit', plan: () => wedgeHall( { wide: 8.4, long: 19, high: 15, leans: 0.3, hood: 1, skirt: 2.7, bands: [ [ 'scales', 0.38 ], [ 'gaze', 1.65 ], [ 'waves', 0.46 ], [ 'gaze', 1.65 ], [ 'leaves', 0.42 ], [ 'gaze', 1.65 ], [ 'waves', 0.46 ], [ 'gaze', 1.65 ], [ 'scales', 1.15 ], [ 'waves', 1.38 ] ] } ) },
	/** A dwelling of mammoth bones, Mezhyrich, fifteen thousand years old: 5.85 by 4.6 m, lower jaws in rows round its foot. */
	bones: { list: 'bones', plan: () => boneHut( { radius: 2.65, high: 2.6 } ) },
	/** A room of Skara Brae, five thousand years old: four to six metres across, a door of 1.1 by 0.6, walls that still stand 2.4 m high. */
	stoneroom: { list: 'flags', plan: () => stoneRoom( { long: 5.4, wide: 5, corner: 1.3, thick: 1.15, high: 2.2, door: { wide: 0.62, high: 1.12 }, passage: [ 3.2, 0.75 ], bank: 4.2, holds: [ [ 'kerb', 0, 0, 0.24 ], [ 'stone bed', - 0.62, 0, 1.25, 90 ], [ 'stone bed', 0.62, 0, 1.25, - 90 ], [ 'shelves', 0, - 0.86, 1.35 ], [ 'jar', 0.3, 0.45, 0.4 ], [ 'stone', - 0.3, 0.3, 0.3 ] ] } ) },
} as const satisfies Record<string, TribeHouse>;
