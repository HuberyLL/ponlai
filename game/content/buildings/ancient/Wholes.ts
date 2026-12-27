// Whole buildings of the first ages of stone: each is a skeleton with its own numbers and the name of a list, and
// nothing else. They go by real ones, whose sizes stand beside them; where no published size was found the number
// is a guess from a photograph or from the rest.
import type { StructureBuild as Build, MadeVec as Vec } from '../../../../packages/render/making.ts';
import type { Decay, Skeleton } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { raised } from '../Massed.ts';
import { MENDED } from '../europe/Masonries.ts';
import { columnHall, pylon, pyramid, terraces } from './Egypt.ts';
import { type NichePlan, ropeBridge, terraceVillage, zigzag } from './Inca.ts';
import { ANCIENT } from './Lists.ts';
import { fourStairs, mosaicFront, panelPlatform, steepTemple } from './Maya.ts';
import { blueGate, reedHouse, templeHill } from './Mesopotamia.ts';

/** A house of one room on a terrace. */
const COTTAGE: NichePlan = { wide: 11, deep: 6.4, high: 4, thick: 0.82, pitch: 60, doors: [ 2, 1.16, 0.94, 2.1 ], niches: [ 6, 0.52, 0.42, 0.76, 1.3 ] };
export const ANCIENT_WHOLES = {
	// ---- Egypt and Mesopotamia
	// Luxor: the first gate of the temple, about 1250 BC. 65 m wide, 24 high; a needle of 25 m, seated figures of 14.
	pylon: { list: 'sandstone', plan: () => pylon( { wide: 65, high: 24, deep: 9, gate: [ 4.6, 11.5, 15.5 ], masts: 2, mast: 30, needle: 22.5, seated: 14 } ) },
	// Karnak: a piece of the great hall, about 1290 BC. The twelve columns of the middle 20 m high and 3.5 thick, the others 12.8 and 2.8.
	columnhall: { list: 'sandstone', plan: () => columnHall( { long: 42, middle: [ 20.2, 3.5, 7.9 ], side: [ 12.8, 2.8, 5.3 ], rows: 4, aisles: [ 9.8, 6.4, 5.4 ], beam: 1.9, roofed: 0.45 } ) },
	// Deir el-Bahari: the temple of the queen under the cliff, about 1470 BC. Three terraces, halls of square pillars, a ramp up the middle.
	terraces: { list: 'limestone', plan: () => terraces( { wide: 92, ramp: 10, stages: [ { high: 5.4, back: 0, rows: 2, apart: 2.75, pillar: 0.95 }, { high: 6.6, back: 42, rows: 2, apart: 2.75, pillar: 0.95 }, { high: 6, back: 26, rows: 1, apart: 2.75, pillar: 1, figures: true } ] } ) },
	// Giza: the great pyramid as it was built, about 2560 BC. A side of 230.3 m, five and a half hands across for an ell up: 146.6 m high.
	casedpyramid: { list: 'pyramid', plan: () => pyramid( { side: 230.3, hands: 5.5, cased: true, course: 1.2, seen: [ 0, 1 ] } ) },
	// The same as it stands: its coat gone, a hundred courses of the blocks under it.
	pyramid: { list: 'pyramid', plan: () => pyramid( { side: 230.3, hands: 5.5, cased: false, course: 1.2, seen: [ 0, 1 ] } ) },
	// Beside it: the first of the three small ones, a side of 49.5 m, about as high for its side.
	queenpyramid: { list: 'pyramid', plan: () => pyramid( { side: 49.5, hands: 5.5, cased: true, course: 0.8, seen: [ 0, 1, 2, 3 ] } ) },
	// Ur: the temple hill of the moon, about 2050 BC. 64 by 46 m, three stages, three stairs of a hundred steps to one gate.
	templehill: { list: 'brick', plan: () => templeHill( { stages: [ [ 62.5, 43, 11.5, 0 ], [ 36, 26, 4.6, 1 ], [ 20, 13, 2.4, 1 ] ], piers: { wide: 2.6, apart: 4.6, out: 0.42 }, lean: 0.12, stair: { wide: 3, run: 26, rise: 0.11 * 1.35 }, gate: 6.4, shrine: [ 9.5, 6.5, 4 ] } ) },
	// Babylon: the gate of the goddess, about 575 BC, as its front was put up again: 26.4 m wide, 14.7 high, 4.4 deep.
	bluegate: { list: 'glazed', plan: () => blueGate( { wide: 26.4, high: 12.4, deep: 3.6, tower: [ 6, 2.2, 1.6 ], arch: [ 4.5, 8.6 ], borders: [ 0.62, 0.26 ], rows: [ 1.7, 1.95, 5 ], beast: [ 1.75, 1.24 ], street: { long: 16, high: 9, apart: 20, lion: [ 2.07, 1.18 ] } } ) },
	// The marshes of the lower Euphrates: a guest house, still built so. Eleven arches, 15 m long, 5 high.
	reedhouse: { list: 'reed', plan: () => reedHouse( { arches: 11, bay: 1.5, wide: 5.2, high: 5, thick: [ 0.75, 0.42 ], posts: 6.4 } ) },
	// ---- the Maya, their neighbours and the Inca
	// Tikal: the first temple, about 740. 47 m high on 30 by 34, nine tiers, one stair, a comb on its roof.
	steeptemple: { list: 'forest', plan: () => steepTemple( { base: [ 34, 30 ], tiers: { count: 9, high: 3.35, lean: 0.82, out: 0.42 }, apron: [ 0.58, 0.28 ], stair: { wide: 9.6, out: 3.2, rise: 0.36 }, temple: [ 12.4, 8.2, 3.4 ], door: [ 2.6, 2.7 ], roof: 2.4, comb: [ 11.4, 10.6 ] } ) },
	// Chichen Itza: the pyramid with four stairs, about 1000. A side of 55.3 m, 24 m to its top and a temple of six on it.
	fourstairs: { list: 'forest', plan: () => fourStairs( { base: 55.3, tiers: { count: 9, high: 2.67, lean: 0.62, out: 1.3 }, panels: [ 5, 0.16 ], round: 2.6, stair: { wide: 7.4, cheek: 0.8, out: 5, rise: 0.264 }, temple: [ 13.4, 11.2, 6 ], door: [ 5.4, 2.7 ], heads: 1.25 } ) },
	// Uxmal: the long house of the governors, about 900. Three parts, 97 m, a wall without ornament below and a mosaic above.
	mosaicfront: { list: 'mosaic', plan: () => mosaicFront( { blocks: [ [ 17.5, 2 ], [ 54, 7 ], [ 17.5, 2 ] ], passage: 3.6, deep: 12, low: 3.5, high: 3.6, door: [ 1.9, 2.75 ], fret: 2.5, mask: 1.5, platform: [ 6, 9, 20 ] } ) },
	// Teotihuacan: a platform on the great street, about 500. A slope and a framed panel over it, four times.
	panelplatform: { list: 'plastered', plan: () => panelPlatform( { base: [ 26, 23 ], tiers: 4, slope: [ 0.74, 0.44 ], panel: [ 1.86, 0.24, 0.32, 0.22 ], out: 1.5, stair: { wide: 6.4, cheek: 0.95, out: 2.4, rise: 0.29 } } ) },
	// The same as such a one was once painted: rows of cats and snakes with feathers in its panels.
	paintedplatform: { list: 'plastered', plan: () => panelPlatform( { base: [ 20, 17 ], tiers: 3, slope: [ 0.74, 0.44 ], panel: [ 1.86, 0.24, 0.32, 0.22 ], out: 1.5, stair: { wide: 5, cheek: 0.95, out: 2.4, rise: 0.29 }, tiersOf: [ 'cat tier', 'snake tier' ] } ) },
	// Machu Picchu: houses with niches on their terraces, about 1450.
	nichehouse: { list: 'mountain', plan: () => terraceVillage( { hill: { wide: 36, steps: 5, high: 2.6, deep: 9 }, houses: [ [ { ...COTTAGE, wide: 10, open: true, hips: true, niches: [ 5, 0.52, 0.42, 0.76, 1.3 ] }, - 9.4, 2 ], [ { ...COTTAGE, wide: 11.6, niches: [ 6, 0.52, 0.42, 0.76, 1.3 ] }, 5.6, 3 ], [ { ...COTTAGE, wide: 10.4, high: 3.4, open: true, roofed: false, niches: [ 5, 0.52, 0.42, 0.76, 1.3 ] }, 9.6, 1 ] ] } ) },
	// Sacsayhuaman: the three walls over Cuzco, about 1450. Up to 6 m high, their largest stone 8.5 m, twenty-two teeth; three of these.
	zigzag: { list: 'giant', plan: () => zigzag( { teeth: [ 3, 15, 6.8 ], walls: [ [ 5.6, 0 ], [ 4.9, 9.4 ], [ 4.1, 8.4 ] ], lean: 0.12 } ) },
	// Q'eswachaka: the bridge of grass that is braided anew each year. 28 m long, 1.2 wide.
	ropebridge: { list: 'grass', plan: () => ropeBridge( { span: 28, sag: 2.4, wide: 1.2, cables: [ 4, 0.17 ], hands: [ 1.12, 0.1 ], head: [ 1.7, 4, 2.4 ], high: 6 } ) },
} as const satisfies Readonly<Record<string, { list: Exclude<keyof typeof ANCIENT, 'materials'>; plan: () => Skeleton }>>;

/** One of them, or what of it stands where `near` says; `decay`: as time has left it. */
function whole( build: Build, numbers: typeof ANCIENT, seed: number, name: keyof typeof ANCIENT_WHOLES, coarse: number, { age = 0.4, near, decay }: { age?: number; near?: ( at: Vec ) => boolean; decay?: Decay } = {} ): void {

	const { list, plan } = ANCIENT_WHOLES[ name ];
	raised( build, { age, damp: 0.05, coarse }, seed, plan(), numbers[ list ], decay && { ...MENDED, decay } );
	if ( near ) build.lines.splice( 0, build.lines.length, ...build.lines.filter( ( { at } ) => near( at as unknown as Vec ) ) );

}
const RUIN: Decay = { worn: 0.6, fallen: 0.6 };
export const ANCIENT_WHOLE_SAMPLES: Readonly<Record<string, Sample<typeof ANCIENT>>> = {
	gatetowers: ( build, numbers, seed ) => whole( build, numbers, seed, 'pylon', 9 ),
	/** the hall of columns from its floor, along its middle */
	columnfloor: ( build, numbers, seed ) => whole( build, numbers, seed, 'columnhall', 5 ),
	pillarterraces: ( build, numbers, seed ) => whole( build, numbers, seed, 'terraces', 9 ),
	/** the foot and one side of the great pyramid in its coat, and without it */
	casingfoot: ( build, numbers, seed ) => whole( build, numbers, seed, 'casedpyramid', 7, { near: ( [ x, y, z ] ) => y < 14 && x > 78 && z > 78 } ),
	templehill: ( build, numbers, seed ) => whole( build, numbers, seed, 'templehill', 9 ),
	pyramidruin: ( build, numbers, seed ) => whole( build, numbers, seed, 'queenpyramid', 9, { age: 0.6, decay: RUIN } ),
	/** where a tower of the blue gate meets the wall of the street before it */
	gatecorner: ( build, numbers, seed ) => whole( build, numbers, seed, 'bluegate', 1.2, { near: ( [ x ] ) => x < 8 } ),
	reedhall: ( build, numbers, seed ) => whole( build, numbers, seed, 'reedhouse', 4 ),
	steeptemple: ( build, numbers, seed ) => whole( build, numbers, seed, 'steeptemple', 9 ),
	steeptempleruin: ( build, numbers, seed ) => whole( build, numbers, seed, 'steeptemple', 9, { age: 0.6, decay: RUIN } ),
	fourstairs: ( build, numbers, seed ) => whole( build, numbers, seed, 'fourstairs', 11 ),
	/** two doors of the long house with the mosaic over them */
	mosaicpiece: ( build, numbers, seed ) => whole( build, numbers, seed, 'mosaicfront', 5, { near: ( [ x, y ] ) => x > - 18 && x < 13 && y > 5.4 } ),
	paintedtiers: ( build, numbers, seed ) => whole( build, numbers, seed, 'paintedplatform', 5 ),
	terracehouses: ( build, numbers, seed ) => whole( build, numbers, seed, 'nichehouse', 7 ),
	/** one tooth of the giant walls and what stands behind it */
	giantwall: ( build, numbers, seed ) => whole( build, numbers, seed, 'zigzag', 5, { near: ( [ x, , z ] ) => x > - 13 && x < 20 && z > - 13 } ),
	grassbridge: ( build, numbers, seed ) => whole( build, numbers, seed, 'ropebridge', 5 ),
};
