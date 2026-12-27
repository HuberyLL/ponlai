// Whole buildings of India and of the lands east of it: each is a skeleton with its own numbers and the name of a list,
// and nothing else. They go by real ones, whose sizes stand beside them; where no published size was found the number is
// a guess from a photograph or from the rest.
import type { StructureBuild as Build, MadeVec as Vec } from '../../../../packages/render/making.ts';
import type { Decay, Skeleton } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { risen } from './Building.ts';
import { faceGate, goldenBell, layeredHall, saddleHouse, splitGate, tallTemple, templeMountain, terraceMountain } from './East.ts';
import { gateTower, mound, northTemple, pillarHall, southTower, stepWell, tomb, windowFront } from './India.ts';
import { INDIA } from './Lists.ts';

export const INDIA_WHOLES = {
	// ---- India
	// Khajuraho: the greatest temple, about 1030. 31 m to the top of its tower, 33 long and 18 wide, 84 small towers on the large one.
	manytowers: { list: 'buff', plan: () => northTemple( { platform: { wide: 44, deep: 31, high: 3.4 }, shrine: { x: - 8.6, half: 6.6, tower: 24.6 }, halls: [ { x: 1.6, half: [ 5.4, 5.6 ], roof: 8.6, balcony: 2.3 }, { x: 9, half: [ 3, 4 ], roof: 5.4 } ], porch: { x: 14, half: 2.5, roof: 3.6 } } ) },
	// Thanjavur: the tower of the great temple, 1010. A base 25 m square and 15 high in two storeys, thirteen storeys on it, 61 m in all; its last stone 7.8 m wide.
	southtower: { list: 'granite', plan: () => southTower( { half: 13.4, plinth: 4, storeys: [ 5.4, 5 ], tower: { count: 13, high: 34, curve: [ [ 0, 1 ], [ 0.25, 0.84 ], [ 0.5, 0.67 ], [ 0.75, 0.5 ], [ 1, 0.35 ] ] }, head: 4.1, halls: [ { x: 18.4, half: [ 5.4, 10.6 ], plinth: 3.6, storeys: [ 4.6, 3.6 ] }, { x: 36, half: [ 13, 9.4 ], plinth: 3, storeys: [ 4.4 ] } ] } ) },
	// Madurai: the south gate of the temple, 1559. 51.9 m high on a base of 33 by 20, nine storeys, some fifteen hundred figures.
	gatetower: { list: 'paintedGate', plan: () => gateTower( { half: [ 15.4, 9 ], plinth: 2.6, storeys: [ 4.6, 3.6 ], tower: { count: 9, high: 34.4, curve: [ [ 0, 1 ], [ 0.12, 0.88 ], [ 0.35, 0.72 ], [ 0.65, 0.57 ], [ 1, 0.46 ] ] }, door: [ 4.6, 7.4 ], head: 3.6 } ) },
	// Sanchi: the great mound, about 50 BC. The dome 36.6 m across and 16.5 high, less a little for its flat head, on a terrace of 4.9; the rail 3.2 m, four gates of about ten.
	mound: { list: 'moundstone', plan: () => mound( { dome: { radius: 17.6, high: 14.6 }, terrace: { radius: 20.4, high: 4.87 }, rail: { radius: 23.8, high: 3.2 }, gate: { out: 3.4, high: 9.6 } } ) },
	// Agra: the tomb, 1648. A plinth 95.5 m square and 6 high, a body of 57 m, portals of 33, all of it 73 m high; towers of 41.
	whitetomb: { list: 'marble', plan: () => tomb( { plinth: [ 95.5, 6 ], body: { side: 57, cut: 7.4, high: 21.5 }, portal: { wide: 20.4, high: 28.6, half: 6.7, spring: 17, rise: 7.6, deep: 8 }, dome: { radius: 12.4, drum: 8.2, high: 22, tip: 8.6 }, small: { out: 18.4, radius: 3.9 }, tower: { high: 41.6, radius: 2.25 }, pool: [ 13, 150, 26 ] } ) },
	// Jaipur: the front of the winds, 1799. 15 m high in five storeys, 953 windows; its breadth is a guess.
	windowfront: { list: 'rose', plan: () => windowFront( { bay: 1.7, bays: 13, rows: [ 3.9, 3.3, 3.2, 3, 2.8, 2.5 ], full: 3, deep: 4.6, wing: [ 5, 9.2 ] } ) },
	// Abhaneri: the stepped well, about 850. 35 m square, thirteen storeys and 19.5 m down, 3500 steps on three of its sides.
	stepwell: { list: 'wellstone', plan: () => stepWell( { rim: 17.5, floor: 6.2, terraces: 13, high: 1.5, flight: 2.7, gallery: 3 } ) },
	// Hampi: the open hall of the temple with the stone car, about 1550. 56 pillars of 3.6 m; its plan of about 30 m is a guess.
	pillarhall: { list: 'bundles', plan: () => pillarHall( { columns: 8, apart: 3.5, pillar: 3.6, plinth: 1.5, steps: 1 } ) },

	// Angkor: the heart of the great temple, about 1130. The upper level a square of 60 m on a foot of 11 to 13 m, a tower at each corner, the middle one 42 m over the level.
	templemountain: { list: 'greystone', plan: () => templeMountain( { base: { half: 31, high: 11.6, tiers: 3 }, stairs: { wide: 3, run: 8.6 }, gallery: { half: 23.4, wide: 4.6, high: 4.6 }, corner: { half: 4, body: 8, high: 17 }, middle: { half: 6, foot: 4, body: 11, high: 27 } } ) },
	// Angkor Thom: the south gate, about 1200. 23 m high, its passage 3.5 by 7 m; faces of some 3 m.
	facegate: { list: 'greystone', plan: () => faceGate( { passage: [ 3.5, 7 ], body: { half: [ 5.4, 5.8 ], high: 9 }, middle: { half: 2.5, face: 4.2, high: 9 }, side: { out: 5.6, half: 2, face: 3.4, high: 5 }, wall: [ 9, 6.6 ], giants: 7 } ) },
	// Borobudur, about 825: 118 m square and 35 high, five terraces with 432 niches, three round ones with 32, 24 and 16 bells; the bell on top 9.9 m across.
	terracemountain: { list: 'lava', plan: () => terraceMountain( { half: 50.8, foot: 2.6, terraces: { widths: [ 1, 0.9, 0.81, 0.725, 0.645 ], high: 4.1 }, rounds: [ [ 25.4, 32 ], [ 19.2, 24 ], [ 13, 16 ] ], round: 1.7, bell: { radius: 1.7, high: 3.6 }, crown: { radius: 4.95, high: 10 }, stair: 3 } ) },
	// Prambanan: the great temple, about 850: 34 m square and 47 high.
	talltemple: { list: 'lava', plan: () => tallTemple( { plinth: { half: 14.2, high: 3.4, rail: 2.4 }, body: { half: 5.6, storeys: [ 5.4, 4.6 ] }, tower: { count: 5, high: 26, curve: [ [ 0, 1 ], [ 0.2, 0.92 ], [ 0.45, 0.72 ], [ 0.7, 0.5 ], [ 1, 0.3 ] ] }, head: 4.4, stair: { wide: 3.4, run: 4.6 } } ) },
	// Rangoon: the great golden pagoda, as it is since 1775: 99 m high, 433 m round its foot, 64 small ones about it.
	goldenbell: { list: 'gold', plan: () => goldenBell( { half: 47, plinth: 6.4, around: 68, high: 99, small: 10.5 } ) },
	// Bangkok: the hall of the marble temple, 1911. Its sizes are guesses from photographs.
	layeredhall: { list: 'layered', plan: () => layeredHall( { half: 5, high: 6.4, plinth: 1.5, sections: [ [ 9.4, 11 ], [ 12.6, 9.6 ], [ 15.6, 8.2 ] ], layers: [ [ 0, 0.62, 0.35 ], [ 0.56, 1, 0.35 ], [ 0.94, 1.42, 0 ] ], pillars: 4, windows: 5 } ) },
	// Bali: a split gate and a tower of eleven roofs, as they stand at the great temples. Heights are guesses.
	splitgate: { list: 'tuff', plan: () => splitGate( { high: 8.4, tiers: 6, half: 3.1, deep: 2.6, gap: 1.7, tower: { x: 8.5, z: - 13, roofs: 11, wide: 6, base: 1.8 }, wall: [ 9, 2 ] } ) },
	// West Sumatra: a great house of the Minangkabau: some 30 m long on 30 posts, four horns and two of its porch. Its sizes are guesses.
	saddlehouse: { list: 'saddle', plan: () => saddleHouse( { long: 26.4, deep: 8.4, posts: [ 10, 5 ], floor: 1.9, wall: 2.7, roofs: [ { half: 14.2, lift: 4.6, ridge: 5.2, foot: 0, deep: 4.9 }, { half: 8, lift: 3.4, ridge: 4, foot: 2.2, deep: 3 } ], porch: { wide: 4, deep: 4.2 } } ) },
} as const satisfies Readonly<Record<string, { list: Exclude<keyof typeof INDIA, 'materials'>; plan: () => Skeleton }>>;

/** One of them, or what of it stands where `near` says; `decay`: as time has left it. */
function whole( build: Build, numbers: typeof INDIA, seed: number, name: keyof typeof INDIA_WHOLES, coarse: number, { age = 0.4, near, decay }: { age?: number; near?: ( at: Vec ) => boolean; decay?: Decay } = {} ): void {

	const { list, plan } = INDIA_WHOLES[ name ];
	risen( build, { age, damp: 0.05, coarse }, seed, plan(), numbers[ list ], decay );
	if ( near ) build.lines.splice( 0, build.lines.length, ...build.lines.filter( ( { at } ) => near( at as unknown as Vec ) ) );

}

const RUIN: Decay = { worn: 0.6, fallen: 0.55 };
export const INDIA_WHOLE_SAMPLES: Readonly<Record<string, Sample<typeof INDIA>>> = {
	spiretemple: ( build, numbers, seed ) => whole( build, numbers, seed, 'manytowers', 8 ),
	spiretempleruin: ( build, numbers, seed ) => whole( build, numbers, seed, 'manytowers', 8, { age: 0.6, decay: RUIN } ),
	/** the bands of figures on the wall of its shrine, from close by */
	figurebands: ( build, numbers, seed ) => whole( build, numbers, seed, 'manytowers', 3, { near: ( [ x, y, z ] ) => x > - 8 && x < 3 && y > 2 && y < 14.6 && z > 3 } ),
	figuregate: ( build, numbers, seed ) => whole( build, numbers, seed, 'gatetower', 7 ),
	/** a corner of the painted storeys */
	paintedcorner: ( build, numbers, seed ) => whole( build, numbers, seed, 'gatetower', 1.3, { near: ( [ x, y, z ] ) => x > 3 && y > 11 && y < 27 && z > - 3 } ),
	mounddome: ( build, numbers, seed ) => whole( build, numbers, seed, 'mound', 7 ),
	domedtomb: ( build, numbers, seed ) => whole( build, numbers, seed, 'whitetomb', 9 ),
	/** its great arch, the niches beside it, the stones let into the marble */
	tombarch: ( build, numbers, seed ) => whole( build, numbers, seed, 'whitetomb', 5, { near: ( [ x, y, z ] ) => z > 10 && z < 60 && ( Math.abs( x ) < 31 || y < 7 ) } ),
	/** the middle of the front of windows, its lower storeys */
	windowbays: ( build, numbers, seed ) => whole( build, numbers, seed, 'windowfront', 1.6, { near: ( [ x, y ] ) => Math.abs( x ) < 9 && y < 13.5 } ),
	stairwell: ( build, numbers, seed ) => whole( build, numbers, seed, 'stepwell', 4 ),
	pillarporch: ( build, numbers, seed ) => whole( build, numbers, seed, 'pillarhall', 5 ),
	budtowers: ( build, numbers, seed ) => whole( build, numbers, seed, 'templemountain', 10 ),
	/** a corner tower of the upper level with the gallery beside it */
	gallerytower: ( build, numbers, seed ) => whole( build, numbers, seed, 'templemountain', 5, { near: ( [ x, , z ] ) => x > - 4 && z > 4 } ),
	facedgate: ( build, numbers, seed ) => whole( build, numbers, seed, 'facegate', 5 ),
	goldspire: ( build, numbers, seed ) => whole( build, numbers, seed, 'goldenbell', 3 ),
	tieredhall: ( build, numbers, seed ) => whole( build, numbers, seed, 'layeredhall', 2 ),
	cleftgate: ( build, numbers, seed ) => whole( build, numbers, seed, 'splitgate', 5 ),
	hornhouse: ( build, numbers, seed ) => whole( build, numbers, seed, 'saddlehouse', 2 ),
	islandtempleruin: ( build, numbers, seed ) => whole( build, numbers, seed, 'talltemple', 9, { age: 0.6, decay: RUIN } ),
};
