// The buildings of those who cultivate, whole: each a plan and the name of a list, nothing else. All have
// stood for some hundred years in the mountains' mist: the glaze has lost its shine, the stone is stained.
import type { StructureBuild as Build } from '../../../../packages/render/making.ts';
import type { Skeleton } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { founded } from './Building.ts';
import { CULTIVATION } from './Lists.ts';
import { ancestorHall, bronzeGate, bookHouse, giantsGate, highCourts, hoopTower, pillaredGate } from './Plans.ts';

type Lists = typeof CULTIVATION;
const whole = ( build: Build, numbers: Lists, seed: number, list: keyof Lists, plan: Skeleton, coarse: number, age = 0.62 ): void => founded( build, { age, damp: 0.45, coarse }, seed, plan, numbers[ list ] );
export const CULTIVATION_SAMPLES = {
	cultgate: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', pillaredGate(), 5 ),
	culttower: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', hoopTower(), 6 ),
	cultcourts: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', highCourts(), 5 ),
	cultbookhouse: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', bookHouse(), 4, 0.5 ),
	cultbronze: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', bronzeGate(), 5 ),
	cultgiantsgate: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', giantsGate(), 5 ),
	cultancestors: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', ancestorHall(), 7 ),
} as const satisfies Record<string, Sample<Lists>>;
