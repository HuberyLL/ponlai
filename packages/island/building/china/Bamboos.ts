// What is built with bamboo: the whole cane, the cane split, the strips woven, and how they are joined.
import { COMMON } from '../Common.ts';
import type { Sample } from '../Laying.ts';

export const BAMBOOS = { materials: COMMON.materials };

export const BAMBOO_SAMPLES: Readonly<Record<string, Sample<typeof BAMBOOS>>> = {};
