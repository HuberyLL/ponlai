// The bricks, tiles and thin stone a modern city is faced with.
import type { PartMaterial } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';

const MATERIALS: Record<string, PartMaterial> = {};

export const CITY_TILES = { materials: MATERIALS };

export const CITY_TILE_SAMPLES: Readonly<Record<string, Sample<typeof CITY_TILES>>> = {};
