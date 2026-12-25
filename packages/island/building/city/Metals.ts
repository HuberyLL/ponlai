// Steel and aluminium as a modern city uses them.
import type { PartMaterial } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';

const MATERIALS: Record<string, PartMaterial> = {};

export const CITY_METALS = { materials: MATERIALS };

export const CITY_METAL_SAMPLES: Readonly<Record<string, Sample<typeof CITY_METALS>>> = {};
