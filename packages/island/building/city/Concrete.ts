// Concrete as a modern city shows it.
import type { PartMaterial } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';

const MATERIALS: Record<string, PartMaterial> = {};

export const CITY_CONCRETE = { materials: MATERIALS };

export const CITY_CONCRETE_SAMPLES: Readonly<Record<string, Sample<typeof CITY_CONCRETE>>> = {};
