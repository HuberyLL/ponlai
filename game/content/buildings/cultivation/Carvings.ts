// What is hewn as large as a house, in its stone: robed giants that stand beside a gate, columns with a dragon about
// them, beasts held by chains, the bones of something that died before anybody came, a hand out of the ground.
//
// Each comes out of a general making ( packages/render/building/plan ) by a few numbers; other numbers give another one.
// All stand on y = 0 and look toward + z.
import { type Carved, type StructureBuild as Build, type Coursed, type MadeVec as Vec, type Station, pleats } from '../../../../packages/render/making.ts';
import { type Coils, type Guardian, type Remains, type Robes, GRIPS, STANCES, bankOf, coiled, grouped, guardian, handOf, person, robed, shackles, sizedAs, skeletonOf } from '../../../../packages/render/building.ts';
import { RUST, forged, plainSkin } from '../Making.ts';
import type { Sample } from '../Laying.ts';
import { type Thing, put, setUp, thing } from '../Put.ts';
import { GREY, type Look, PALE } from './Looks.ts';

type Placed = ReturnType<typeof person>[ number ];
type Form = Carved[ 'form' ];
const joined = ( of: readonly Placed[], soft = 0 ): Form => ( { kind: 'joined', of, soft } );

// ---- the stone. What rain has done to it goes by the size of the thing: streaks as long as a man, patches as broad as a door
/** `size`: how large the figure is, metres; `fine`: metres between two points of its mesh. */
const hewn = ( look: Look, size: number, fine: number, { courses, lichen = 0.16, dark = 0.42 }: { courses?: Partial<Coursed> | false; lichen?: number; dark?: number } = {} ): Look => {

	const k = Math.max( 0.42, Math.min( 1, size / 20 ) );
	return {
		...look, fine, edge: 1.1 * fine, wears: 0.6 * k, marks: [], cracks: undefined, fresh: { ...look.fresh, share: 0.08 }, warped: { length: 0.9 * k, high: 0.35 * fine }, chips: { per: 0.5 / k, deep: [ 0.6 * fine, 2.6 * fine ], long: [ 2, 6 ] },
		face: { grain: { length: 0.35 * k, high: 0.22 * fine, fall: 0.75, least: 2.2 * fine } }, torn: { grain: { length: 0.2 * k, high: 0.4 * fine, fall: 0.7, least: 2 * fine } },
		skin: {
			...look.skin, band: 2.2 * k, differ: 0.03, drift: [ 2.4 * k, 0.11 ], mottle: [ [ 0.3 * k, 0.07 ], [ 0.07 * k, 0.06 ] ], iron: look.skin.iron && { ...look.skin.iron, share: 0.16, length: 0.8 * k }, grime: { ...look.skin.grime, most: 0.55, from: 0.06 }, edge: 0.13, top: 0.07,
			coats: [
				// (it runs down in long streaks, black where algae live in it)
				{ colour: [ [ 0.125, 0.12, 0.105 ], [ 0.07, 0.068, 0.06 ] ], share: dark, cover: 0.62, length: 0.24 * k, streak: 8, sharp: 1.3, gather: [ 2.2 * k, 0.75 ], roughness: 0.94 }, { colour: [ [ 0.3, 0.27, 0.205 ], [ 0.24, 0.205, 0.145 ] ], share: 0.26, cover: 0.4, length: 0.7 * k, streak: 2.5, gather: [ 3 * k, 0.6 ], roughness: 0.93 },
				// (lichen, pale and grey-green, and a little that is the colour of rust)
				{ colour: [ [ 0.36, 0.37, 0.28 ], [ 0.43, 0.43, 0.34 ] ], share: lichen, cover: 0.7, length: 0.13 * k, sharp: 3, gather: [ 1.6 * k, 0.75 ], up: 0.35, roughness: 0.95 }, { colour: [ [ 0.42, 0.26, 0.09 ], [ 0.36, 0.2, 0.06 ] ], share: 0.3 * lichen, cover: 0.6, length: 0.09 * k, sharp: 3, gather: [ 1.8 * k, 0.8 ], roughness: 0.95 },
			],
		},
		weathered: { courses: courses === false ? undefined : { high: 2, long: 2.7, wide: 1.15 * fine, deep: 0.85 * fine, differ: 0.09, ...courses }, settled: { reach: 0.5 * k, colour: [ 0.082, 0.076, 0.06 ], most: 0.74 } },
	};

};
/** What lay in the sun and the rain until all that was soft had gone from it: pale, checked along its length, grey below. */
const BONE: Look = { ...PALE, skin: plainSkin( [ [ 0.4, 0.335, 0.235 ], [ 0.33, 0.27, 0.185 ], [ 0.46, 0.395, 0.29 ] ], { roughness: [ 0.86, 0.3 ], grime: { colour: [ 0.11, 0.08, 0.05 ], most: 0.8, from: 0.06 }, edge: 0.12, top: 0.1 } ) };
/** Iron as thick as an arm, rusted right through. */
const IRON: Partial<Carved> = { skin: { ...RUST, beds: [ [ 0.115, 0.058, 0.032 ], [ 0.085, 0.046, 0.03 ], [ 0.16, 0.078, 0.038 ] ], drift: [ 0.6, 0.16 ], mottle: [ [ 0.09, 0.16 ], [ 0.02, 0.14 ] ] }, warped: { length: 0.2, high: 0.002 }, edge: 0.004, wears: 0.2 };

/** A block with a moulded foot and head for something to stand on, square, its top at `high`. */
const plinth = ( wide: number, deep: number, high: number, fine: number, look: Look, size: number ): Carved => { const box = ( w: number, h: number, y: number ): Placed => ( { form: { kind: 'box', size: [ wide + w * high, h * high, deep + w * high ] }, at: [ 0, ( y + h / 2 ) * high, 0 ], soft: 0.03 * high } ); return { ...hewn( look, size, fine, { courses: { high: 0.86 * high, long: 1.9, wide: 1.2 * fine } } ), form: joined( [ box( 0.34, 0.2, - 0.02 ), box( 0.17, 0.12, 0.17 ), box( 0, 0.6, 0.2 ), box( 0.17, 0.1, 0.76 ), box( 0.3, 0.16, 0.84 ) ] ) }; };

/** A giant `size` metres high on its block: the robe in courses of blocks, the head and the hands each from one stone and with a finer net. */
const giant = ( size: number, robes: Robes, look: Look = GREY ): Thing => {

	const { cloth, flesh, high } = robed( robes ), foot = 0.075 * size, sits = robes.stance === 'seated', fine = size / 500, wide = sits ? 0.72 : 0.47, deep = sits ? 0.6 : 0.47;
	return thing( foot + high * size, plinth( wide * size, deep * size, foot, fine, look, size ), { ...hewn( look, size, fine ), form: joined( sizedAs( cloth, size, [ 0, foot, sits ? - 0.03 * size : 0 ] ) ) }, { ...hewn( look, size, 0.42 * fine, { courses: false, dark: 0.36 } ), form: joined( sizedAs( flesh, size, [ 0, foot, sits ? - 0.03 * size : 0 ] ) ) } );

};
/** A column in one stone with its beast. */
const column = ( n: Coils, look: Look = GREY ): Thing => { const { column: shaft, beast, stout, high } = coiled( n ), fine = Math.max( 0.004, 0.045 * stout ), size = 9 * n.radius; return thing( high, { ...hewn( look, size, 1.5 * fine, { courses: false } ), form: joined( shaft ) }, { ...hewn( look, size, fine, { courses: false, dark: 0.34 } ), form: joined( beast ) } ); };
/** A beast `size` metres high as it lies, and the iron that holds it, a link's bar so thick. The rings are let into blocks in the ground. */
const chained = ( size: number, n: Guardian, link: number, rings: ReadonlyArray<readonly [ x: number, z: number ]>, look: Look = GREY ): Thing => {

	const { stone, collar, high } = guardian( n ), fine = size / 230, foot = 0.13, top = foot * size, rears = n.stance === 'rearing', [ wide, deep, back ] = rears ? [ 0.78, 0.95, - 0.13 ] : [ 0.92, 1.95, - 0.12 ], block: Vec = [ 0.34 * size, 0.24 * size, 0.34 * size ];
	const base = plinth( wide * size, deep * size, top, 1.4 * fine, look, size );
	return thing( ( foot + high ) * size, { ...base, form: joined( [ { form: base.form, at: [ 0, 0, back * size ] }, ...rings.map( ( [ x, z ] ): Placed => ( { form: { kind: 'box', size: block }, at: [ x * size, - 0.07 * size, z * size ], turn: [ 0, 0.3 * x - 0.2 * z, 0 ] } ) ) ] ) },
		{ ...hewn( look, size, fine, { courses: false, dark: 0.36 } ), form: joined( sizedAs( stone, size, [ 0, 0.98 * top, 0 ] ) ) },
		forged( joined( sizedAs( shackles( { ...collar, at: [ collar.at[ 0 ], collar.at[ 1 ] + 0.98 * foot, collar.at[ 2 ] ] }, rings.map( ( [ x, z ] ): Vec => [ x, 0.05, z ] ), { thick: link / size, seed: n.seed } ), size ) ), { ...IRON, fine: Math.max( 0.006, 0.21 * link ) } ) );

};
const remains = ( n: Remains ): Thing => { const { bones, skull } = skeletonOf( n ), fine = 0.014 * n.girth, look = ( f: number ): Look => hewn( BONE, 6 * n.girth, f, { courses: false, lichen: 0.12, dark: 0.3 } ); return thing( Math.max( ...n.line.map( ( [ , y ] ) => y ) ) + 0.75 * n.girth, { ...look( fine ), form: joined( bones ) }, { ...look( 0.7 * fine ), form: joined( skull ) } ); };
/** A hand `size` metres long that reaches out of the ground to the wrist and a sleeve's length more. */
const reaching = ( size: number, look: Look = GREY ): Thing => {

	const fine = size / 330, up = 0.62 * size, cuff: Station[] = [ [ 0.03 * size, - 0.14 * size, - 0.05 * size, 0.45 * size, 0.4 * size ], [ 0.02 * size, 0.08 * size, - 0.03 * size, 0.37 * size, 0.33 * size ], [ 0, 0.3 * size, - 0.02 * size, 0.31 * size, 0.275 * size ], [ - 0.045 * size, 0.47 * size, 0.045 * size, 0.29 * size, 0.25 * size ] ];
	return thing( up + size, { ...hewn( look, 3 * size, fine, { courses: { high: 1.5, long: 2.1, wide: 1.5 * fine } } ), form: joined( [
		...sizedAs( handOf( GRIPS.reaching ), size, [ 0, up, 0 ], [ - Math.PI / 2 + 0.12, Math.PI, 0.06 ] ), { form: { kind: 'limb', line: [ [ 0, 0.05 * size, - 0.01 * size, 0.17 * size ], [ 0, 0.4 * size, 0, 0.158 * size ], [ 0, 0.68 * size, 0, 0.152 * size ] ], flat: 0.8 }, soft: 0.06 * size },
		{ form: { kind: 'lofted', side: [ - 1, 0, 0 ], ends: [ 'cut', 'cut' ], open: { deep: 0.34 * size, wall: 0.045 * size }, line: cuff, worked: { folds: pleats( { left: - 0.5, right: 0.5, count: 13, from: 0.03, sets: 0.02, wide: 0.06 * size, high: 0.042 * size, bunched: 0.75, seed: 4 } ) } }, soft: 0.01 * size },
	] ) } );

};

const FOUR = [ [ 0.95, 0.95 ], [ - 0.98, 0.85 ], [ - 0.98, - 0.75 ], [ 0.95, - 0.65 ] ] as const;
export const CARVINGS = {
	/** the pair at a gate: they mirror one another and are not the same man */
	elder: giant( 20, { stance: 'folded', beard: 'long', dress: 'crown', holds: 'tablet', seed: 3 } ),
	scholar: giant( 20, { stance: 'folded', beard: 'short', dress: 'cap', holds: 'tablet', mirror: true, seed: 8 } ),
	bearer: giant( 24, { stance: 'raised', beard: 'long', dress: 'hood', holds: 'pearl', seed: 5 } ),
	swordsman: giant( 22, { stance: 'sword', beard: 'short', dress: 'knot', seed: 11 } ),
	maiden: giant( 16, { stance: 'seated', woman: true, dress: 'piled', holds: 'pearl', seed: 6 }, PALE ),
	/** columns: one before a great hall, one as high as a room, one with a plain serpent */
	dragonColumn: column( { radius: 0.9, high: 8.2, turns: 2.6, seed: 2 } ),
	roomColumn: column( { radius: 0.3, high: 3.5, turns: 2.3, head: 'down', foot: 'clouds', crown: 'block', seed: 5 }, PALE ),
	serpentColumn: column( { radius: 0.55, high: 5.6, turns: 3.6, as: 'serpent', clouds: 0, crown: 'block', seed: 3 } ),
	/** beasts in chains */
	couching: chained( 4.2, { stance: 'couching', hide: 'scales', head: { horns: 'one', snout: 0.4 }, looks: 0.2, seed: 2 }, 0.055, FOUR ),
	winged: chained( 3.4, { stance: 'couching', hide: 'curls', wings: true, seed: 7 }, 0.05, FOUR.slice( 0, 2 ), PALE ),
	rearing: chained( 3.6, { stance: 'rearing', hide: 'curls', seed: 5 }, 0.055, FOUR ),
	/** bones: thirty metres of them, and some that a man could step over */
	bones: remains( { line: [ [ - 14, - 0.1, - 5.5 ], [ - 9.5, 0.9, - 5.4 ], [ - 4, 2.3, - 4.2 ], [ 1, 2.6, - 2.2 ], [ 5, 1.9, 0.8 ], [ 7.6, 0.95, 3.6 ] ], girth: 2.3, skull: { long: 4.4, looks: 0.75, rolled: 0.07 }, seed: 4 } ),
	smallBones: remains( { line: [ [ - 2.6, 0, 0.8 ], [ - 1.7, 0.18, 0.1 ], [ - 0.7, 0.42, - 0.2 ], [ 0.3, 0.45, 0 ], [ 1.0, 0.24, 0.5 ] ], girth: 0.46, skull: { long: 0.75, looks: 1.1, rolled: 0.3, horns: 'ram', open: 0.12 }, lost: 0.3, seed: 9 } ),
	hand: reaching( 4.6 ),
	/** a bank of clouds in stone, half a ring five metres across: at the foot of a dial, of a throne */
	clouds: thing( 1.42, { ...hewn( PALE, 6, 0.012, { courses: false } ), form: joined( grouped( bankOf( Array.from( { length: 17 }, ( _, k ): Vec => { const a = ( k / 16 - 0.5 ) * Math.PI * 1.1; return [ 2.3 * Math.sin( a ), - 0.1, 2.3 * Math.cos( a ) - 1.6 ]; } ), { high: 1.5, size: 0.46, looks: ( [ x, , z ] ) => [ x, 0, z + 1.6 ], seed: 2 } ), 5, 0.02 ) ) } ),
	/** someone 1.7 m high, to stand beside them */
	someone: thing( 1.7, { ...GREY, surface: 'clay', face: {}, chips: undefined, marks: [], fine: 0.007, skin: plainSkin( [ [ 0.33, 0.07, 0.045 ] ], { roughness: [ 0.8, 0.3 ] } ), form: joined( sizedAs( person( STANCES.greeting, { head: 'knot', skirt: 1, wide: true } ), 1.7 ) ) } ),
} as const satisfies Record<string, Thing>;

type Put = readonly [ of: keyof typeof CARVINGS, x: number, z: number, turn?: number ];
/** Some of them side by side on the ground, and somebody at their foot. */
const show = ( build: Build, numbers: Readonly<Record<string, Thing>>, seed: number, ...things: readonly Put[] ): void => {

	const s = build.structure( { age: 0.6, damp: 0.1 }, seed );
	for ( const [ of, x, z, turn ] of things ) setUp( s, of, put( of, [ x, 0, z ], numbers[ of ].high, turn ), { ...numbers[ of ], variants: 1 } );

};
export const CARVING_SAMPLES: Readonly<Record<string, Sample<typeof CARVINGS>>> = {
	cultgiants: ( build, numbers, seed ) => show( build, numbers, seed, [ 'elder', - 9, 0, 0.12 ], [ 'scholar', 9, 0, - 0.12 ], [ 'someone', - 2.6, 6.5 ] ),
	cultbearer: ( build, numbers, seed ) => show( build, numbers, seed, [ 'bearer', 0, 0 ], [ 'someone', 5.4, 7 ] ),
	cultgiant: ( build, numbers, seed ) => show( build, numbers, seed, [ 'swordsman', 0, 0 ], [ 'someone', 5, 7 ] ),
	cultmaiden: ( build, numbers, seed ) => show( build, numbers, seed, [ 'maiden', 0, 0 ], [ 'someone', 6, 6.5 ] ),
	cultcoil: ( build, numbers, seed ) => show( build, numbers, seed, [ 'dragonColumn', - 1.7, 0 ], [ 'roomColumn', 2.1, 1 ], [ 'someone', 0.9, 1.6 ] ),
	cultserpent: ( build, numbers, seed ) => show( build, numbers, seed, [ 'serpentColumn', 0, 0 ], [ 'someone', 1.7, 0.8 ] ),
	cultbeast: ( build, numbers, seed ) => show( build, numbers, seed, [ 'couching', 0, 0, 0.5 ], [ 'someone', 3.4, 4.6 ] ),
	cultrearing: ( build, numbers, seed ) => show( build, numbers, seed, [ 'rearing', 0, 0, 0.4 ], [ 'someone', 3, 4.4 ] ),
	cultwinged: ( build, numbers, seed ) => show( build, numbers, seed, [ 'winged', 0, 0, 0.6 ], [ 'someone', 2.8, 3.8 ] ),
	cultbones: ( build, numbers, seed ) => show( build, numbers, seed, [ 'bones', 0, 0 ], [ 'smallBones', 3.4, 9.5 ], [ 'someone', - 0.5, 4.2 ] ),
	culthand: ( build, numbers, seed ) => show( build, numbers, seed, [ 'hand', 0, 0, 0.25 ], [ 'someone', 2.6, 2.8 ] ),
	cultcloud: ( build, numbers, seed ) => show( build, numbers, seed, [ 'clouds', 0, 0 ], [ 'someone', 0, - 1.2 ] ),
};
