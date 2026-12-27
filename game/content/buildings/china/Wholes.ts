// Whole buildings of old China as samples: each is a skeleton with its own numbers and a list of materials, and
// nothing else. They are laid as coarse as one sees them from across the road.
import type { StructureBuild as Build } from '../../../../packages/render/making.ts';
import { type Skeleton, bones, frameOf, rectangle, terraced, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { type HouseKit, housed } from './Building.ts';
import { memorial } from './Gates.ts';
import { all, courtHouse, lifted, palaceHall } from './Houses.ts';
import { HOUSES } from './Lists.ts';
import { cornerTower, crossed, roundHall, stilts } from './Storeys.ts';
import { caves, cityGate, coveredBridge } from './Works.ts';
import { deepHouse } from './Yards.ts';

/** A hall of seven bays as the Tang built them: board doors between two windows. */
const tangHall = (): Skeleton => { const h = palaceHall( [ 1.75, 1.95, 1.95, 1.95, 1.95, 1.95, 1.75 ], [ 1.75, 1.75, 1.75, 1.75 ], { as: 'hips' }, { part: 0.0205, steps: 4, rise: 0.21 } ); return frameOf( { ...h, fills: [ [ 'window', ...all( 5, 'boards' as const ), 'window' ], ...h.fills.slice( 1 ) ], floor: { ...h.floor!, high: 0.8, steps: { count: 5, tread: 0.32, bays: [ 3 ] } } } ); };
/** A house of the south between two gables that rise in a bow. */
const bowHouse = (): Skeleton => { const h = courtHouse( [ 3.6, 4.2, 3.6 ], { high: 0.85, slopes: [ 0.5, 0.6 ] } ); return frameOf( { ...h, wall: { ...h.wall!, past: { as: 'bow', high: 0.5, wide: 0.62 } } } ); };
const whole = ( build: Build, list: HouseKit, seed: number, coarse: number, skeleton: Skeleton, age = 0.4 ): void => housed( build, { age, damp: 0.08, coarse }, seed, skeleton, list );

export const WHOLE_SAMPLES: Readonly<Record<string, Sample<typeof HOUSES>>> = {
	tanghall: ( build, { old }, seed ) => whole( build, old, seed, 10, tangHall() ),
	bowhouse: ( build, { delta }, seed ) => whole( build, delta, seed, 5, bowHouse() ),
	cornertower: ( build, { palace }, seed ) => whole( build, palace, seed, 7, cityGate( 27, 27, 9, { passages: [], hall: lifted( cornerTower() ) } ), 0.25 ),
	bridgeofhalls: ( build, { hills }, seed ) => whole( build, hills, seed, 6, coveredBridge( [ 14, 14 ] ) ),
	coasthouse: ( build, { coast }, seed ) => whole( build, coast, seed, 6, deepHouse( [ 3.4, 4.2, 3.4 ], { rows: 1 } ) ),
	hillstilts: ( build, { hills }, seed ) => whole( build, hills, seed, 5, stilts( [ 3.4, 3.8, 3.4 ], [ 3, 3 ], { under: 2.6, out: 1.1, storeys: 2 } ) ),
	bamboostilts: ( build, { bamboo }, seed ) => whole( build, bamboo, seed, 5, stilts( [ 3, 3.4, 3 ], [ 3.2, 3.2 ], { under: 2.1, out: 1.5, slopes: [ 0.75, 0.95, 1.15 ], closing: { as: 'both', upto: 1.9, over: 0.4 } } ) ),
	streetarch: ( build, { palace }, seed ) => whole( build, palace, seed, 4.5, memorial( [ 4, 5.4, 4 ], { high: 7.6, tiers: 7, mouth: 0.055 } ), 0.3 ),
	stonearch: ( build, { stone }, seed ) => whole( build, stone, seed, 3.5, memorial( [ 3, 4.2, 3 ], { high: 6, through: true } ) ),
	eightsides: ( build, { green }, seed ) => whole( build, green, seed, 4.5, roundHall( 8, 3.6, 2, { mouth: 0.05, step: 0.3, drum: 0.5, slopes: [ 0.5, 0.7, 1 ], fill: 'seat', ground: 0.6 } ), 0.3 ),
	cliffhouse: ( build, { loess }, seed ) => whole( build, loess, seed, 4.5, caves( 3 ) ),
	stage: ( build, { green }, seed ) => whole( build, green, seed, 4.5, together( bones( terraced( rectangle( 10.6, 10.6 ), [ { high: 1.6, out: 0 } ] ) ), lifted( crossed( 6, { open: true } ), 1.6 ) ), 0.35 ),
};
