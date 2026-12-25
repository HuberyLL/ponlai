// Plastic, rubber, felt and cloth on a modern building.
import type { PartMaterial } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';

const MATERIALS: Record<string, PartMaterial> = {};

export const CITY_PLASTICS = { materials: MATERIALS };

export const CITY_PLASTIC_SAMPLES: Readonly<Record<string, Sample<typeof CITY_PLASTICS>>> = {};
