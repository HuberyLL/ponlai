// The glass of a modern city.
import type { PartMaterial } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';

const MATERIALS: Record<string, PartMaterial> = {};

export const CITY_GLASS = { materials: MATERIALS };

export const CITY_GLASS_SAMPLES: Readonly<Record<string, Sample<typeof CITY_GLASS>>> = {};
