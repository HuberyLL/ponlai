// What a modern city walks and drives on.
import type { PartMaterial } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';

const MATERIALS: Record<string, PartMaterial> = {};

export const CITY_GROUNDS = { materials: MATERIALS };

export const CITY_GROUND_SAMPLES: Readonly<Record<string, Sample<typeof CITY_GROUNDS>>> = {};
