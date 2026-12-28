// The buildings of those who cultivate, whole: each a plan and the name of a list, nothing else.
import type { StructureBuild as Build } from '../../../../packages/render/making.ts';
import type { Skeleton } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { founded } from './Building.ts';
import { CULTIVATION } from './Lists.ts';
import { driftingCourt, hoopTower, lampHall, lightGate, mountainDoor, wardedHall } from './Plans.ts';

type Lists = typeof CULTIVATION;
const whole = ( build: Build, numbers: Lists, seed: number, list: keyof Lists, plan: Skeleton, coarse: number, age = 0.3 ): void => founded( build, { age, damp: 0.1, coarse }, seed, plan, numbers[ list ] );
export const CULTIVATION_SAMPLES = {
	cultgate: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', lightGate(), 5 ),
	culttower: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', hoopTower(), 6 ),
	cultadrift: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', driftingCourt(), 5 ),
	cultlamps: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', lampHall(), 3, 0.2 ),
	cultcave: ( build, numbers, seed ) => whole( build, numbers, seed, 'stone', mountainDoor(), 2, 0.5 ),
	cultward: ( build, numbers, seed ) => whole( build, numbers, seed, 'sect', wardedHall(), 5 ),
} as const satisfies Record<string, Sample<Lists>>;
