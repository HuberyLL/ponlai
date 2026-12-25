// The boards, floors and paints of modern rooms and fronts.
import type { PartMaterial } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';

const MATERIALS: Record<string, PartMaterial> = {};

export const CITY_BOARDS = { materials: MATERIALS };

export const CITY_BOARD_SAMPLES: Readonly<Record<string, Sample<typeof CITY_BOARDS>>> = {};
