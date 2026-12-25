// What hangs on the outside of a modern house.
import type { PartMaterial } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';

const MATERIALS: Record<string, PartMaterial> = {};

export const CITY_UNITS = { materials: MATERIALS };

export const CITY_UNIT_SAMPLES: Readonly<Record<string, Sample<typeof CITY_UNITS>>> = {};
