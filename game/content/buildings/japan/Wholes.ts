// Whole buildings of Japan: each is a skeleton with its own numbers and the name of a list, and nothing else. They
// go by real ones, whose sizes stand beside them; where no published size was found the number is a guess from the
// rest of the frame. As samples they are laid as coarse as one sees them from across the road, or only the piece of
// them that one stands before.
import type { StructureBuild as Build, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Skeleton, rectangle } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { archedBridge } from './Bridges.ts';
import { raised } from './Building.ts';
import { gateSquare, keep, onRampart, rampart, shotWall } from './Castles.ts';
import { KEN, bays } from './Frames.ts';
import { gardenHouse, inn, row, steepHouse, teaHut } from './Houses.ts';
import { JAPAN } from './Lists.ts';
import { JAPAN_STONES } from './Stones.ts';
import { bellTower, greatHall, pagoda, raisedShrine, torii, wingedHall } from './Shrines.ts';

export const JAPAN_WHOLES = {
	// Himeji: the great keep, 1609. 13 by 10 bays on the lowest floor, 7 by 5 on the highest, six floors under five roofs, 31.5 m on a foot of 14.85 m.
	keep: { list: 'castle', plan: () => onRampart( keep( [
		{ wide: 13, deep: 10, high: 4.9, gables: [ { side: 1, wide: 3, rise: 1.1, curved: true } ] },
		{ wide: 13, deep: 10, high: 4.4, gables: [ { side: 0, wide: 5, rise: 1.5, curved: true }, { side: 1, wide: 8.4, rise: 4.6 }, { side: 3, wide: 8.4, rise: 4.6 } ] },
		{ wide: 11, deep: 8, high: 4.2, gables: [ { side: 0, wide: 4, at: - 2.2, rise: 2.3 }, { side: 0, wide: 4, at: 2.2, rise: 2.3 }, { side: 2, wide: 4, at: - 2.2, rise: 2.3 }, { side: 2, wide: 4, at: 2.2, rise: 2.3 } ] },
		{ wide: 9, deep: 6, high: 5.8, gables: [ { side: 0, wide: 3.4, rise: 1.9 }, { side: 2, wide: 3.4, rise: 1.9 }, { side: 1, wide: 3, rise: 1, curved: true }, { side: 3, wide: 3, rise: 1, curved: true } ] },
		{ wide: 7, deep: 5, high: 4, gables: [ { side: 0, wide: 2.8, rise: 0.95, curved: true }, { side: 2, wide: 2.8, rise: 0.95, curved: true } ] },
	] ), 13 * KEN.capital, 10 * KEN.capital, 14.85 ) },
	// An outer gate, a square and the great gate at a right angle behind it, as at the castles of Edo and Osaka, about 1630; a turret of two storeys on the corner.
	gatesquare: { list: 'castle', plan: () => gateSquare() },
	// Daigo-ji: the five-storeyed pagoda, 951. 38 m with a spire of about 13; the top storey is 0.617 of the lowest.
	pagoda: { list: 'temple', plan: () => pagoda( 6.63, { narrower: 0.886, high: 3.35, above: 1.4, part: 0.0145, steps: 3, spire: 12.8 } ) },
	// Todai-ji: the great hall as it was built again in 1709. 57.5 by 50.5 m, 48.7 high, seven bays under two eaves, a curved gable over the door.
	greathall: { list: 'temple', plan: () => greatHall( [ 1.6, 1.6, 1.75, 1.6, 1.6 ], [ 1.35, 1.35, 1.35, 1.35, 1.35 ], { part: 0.0385, around: 1.9 } ) },
	// Byodo-in: the hall of the phoenix, 1053. The middle hall 14.2 by 11.8 m with its lower eave, walks 3.94 m wide on either side of it.
	winged: { list: 'vermilion', plan: () => wingedHall( { to: 5 } ) },
	// Ise: the main sanctuary of the inner shrine. Three bays by two, ten logs on the ridge, the ends of the fork cut level.
	raised: { list: 'plain', plan: () => raisedShrine( [ 3.6, 4, 3.6 ], [ 2.72, 2.72 ] ) },
	// Itsukushima: the great gate in the sea, 1875. 10.9 m from post to post, 16.6 m high, each post held by two more.
	torii: { list: 'vermilion', plan: () => torii( 10.9, 16.6, { post: 0.15, tie: 0.3, tied: 0.8, lift: 0.045, held: 0.56, named: true, covered: true, far: 0.61, past: 0.37 } ) },
	// A street of the old capital: three merchants' houses, 3, 2.5 and 4 bays wide.
	street: { list: 'town', plan: () => row( [ { up: 1.75 }, { front: [ 'window', 'window', 'leaves', 'window', 'window' ], up: 2.35, rail: true, deep: 5 }, { front: [ 'window', 'window', 'window', 'leaves', 'leaves', 'window', 'window', 'window' ], up: 1.9, deep: 6 } ] ) },
	// Shirakawa: the house of the Wada, about 1800. 22.3 by 12.8 m, a roof of 60 degrees.
	steep: { list: 'village', plan: () => steepHouse( bays( 11, 22.3 / 11 ), bays( 6, 12.8 / 6 ) ) },
	// Jo-an, about 1618: two and a half mats and a host's mat, the gable to the front, a floor of earth beside it.
	teahut: { list: 'tea', plan: () => teaHut() },
	// Katsura: the three blocks along the pond, 1615 to 1662, each a step behind the last.
	garden: { list: 'garden', plan: () => gardenHouse( [ { at: [ 8.4, 0 ], front: 4, side: 5, across: true }, { at: [ 0, - 3.6 ], front: 5, side: 4 }, { at: [ - 9.6, - 7.2 ], front: 5, side: 4 } ] ) },
	// Dogo: the bath-house, 1894. Three storeys, a curved gable over the door, the drum's turret on the ridge.
	inn: { list: 'inn', plan: () => inn( 7, 5, { wing: 3.4 } ) },
	// Horyu-ji: the bell tower of the east temple, about 1250. Three bays by two over a skirt of boards.
	bell: { list: 'temple', plan: () => bellTower( [ 1.6, 1.75, 1.6 ], [ 1.7, 1.7 ] ) },
	// Kintai: five fields over 193.3 m, three of them arches of 35.1 m.
	arches: { list: 'bridge', plan: () => archedBridge( [ { long: 34.8, rise: 1.2, posts: 5 }, { long: 35.1, rise: 5.3 }, { long: 35.1, rise: 5.3 }, { long: 35.1, rise: 5.3 }, { long: 34.8, rise: 1.2, posts: 5 } ] ) },

} as const satisfies Readonly<Record<string, { list: Exclude<keyof typeof JAPAN, 'materials'>; plan: () => Skeleton }>>;

/** One of them, or what of it stands where `near` says. */
function whole( build: Build, numbers: typeof JAPAN, seed: number, name: keyof typeof JAPAN_WHOLES, coarse: number, { age = 0.4, near }: { age?: number; near?: ( at: Vec ) => boolean } = {} ): void {

	const { list, plan } = JAPAN_WHOLES[ name ];
	raised( build, { age, damp: 0.08, coarse }, seed, plan(), numbers[ list ] );
	if ( near ) build.lines.splice( 0, build.lines.length, ...build.lines.filter( ( { at } ) => near( at as unknown as Vec ) ) );

}
export const JAPAN_WHOLE_SAMPLES: Readonly<Record<string, Sample<typeof JAPAN>>> = {
	whitekeep: ( build, numbers, seed ) => whole( build, numbers, seed, 'keep', 7, { age: 0.25 } ),
	keeptop: ( build, numbers, seed ) => whole( build, numbers, seed, 'keep', 6.4, { age: 0.25, near: ( [ x, y, z ] ) => y > 25.5 && z > - 1.5 && x > - 9 } ),
	/** the corner of a castle's foot whose stones are cut to fit one another, with the wall that stands on it */
	fittedfoot: ( build, numbers, seed ) => raised( build, { age: 0.4, damp: 0.1, coarse: 5 }, seed, { ...rampart( rectangle( 12, 10 ), 6.5, { out: 2.2 } ), walls: [ shotWall( [ - 5.7, 4.7 ], [ 5.7, 4.7 ], 6.5 ), shotWall( [ 5.7, 4.7 ], [ 5.7, - 4.7 ], 6.5 ) ] }, { ...numbers.castle, rampart: JAPAN_STONES.cutRampart } ),
	gateyard: ( build, numbers, seed ) => whole( build, numbers, seed, 'gatesquare', 7.5 ),
	templepagoda: ( build, numbers, seed ) => whole( build, numbers, seed, 'pagoda', 6.5 ),
	templehall: ( build, numbers, seed ) => whole( build, numbers, seed, 'greathall', 9 ),
	wingedhall: ( build, numbers, seed ) => whole( build, numbers, seed, 'winged', 7, { age: 0.3 } ),
	raisedshrine: ( build, numbers, seed ) => whole( build, numbers, seed, 'raised', 6.4 ),
	shrinegate: ( build, numbers, seed ) => whole( build, numbers, seed, 'torii', 11, { age: 0.5 } ),
	slatstreet: ( build, numbers, seed ) => whole( build, numbers, seed, 'street', 5.4 ),
	steepfarm: ( build, numbers, seed ) => whole( build, numbers, seed, 'steep', 10 ),
	teahut: ( build, numbers, seed ) => whole( build, numbers, seed, 'teahut', 3.2 ),
	pondhouse: ( build, numbers, seed ) => whole( build, numbers, seed, 'garden', 6 ),
	bathinn: ( build, numbers, seed ) => whole( build, numbers, seed, 'inn', 6.5 ),
	skirtedtower: ( build, numbers, seed ) => whole( build, numbers, seed, 'bell', 5.5 ),
	archbridge: ( build, numbers, seed ) => whole( build, numbers, seed, 'arches', 8 ),
};
