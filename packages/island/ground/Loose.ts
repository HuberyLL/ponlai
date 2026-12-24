// The loose ground of the island: every surface and the stones that lie on them, as one set of numbers for any land.
import type { FloorNumbers } from '../../render/data.ts';
import { SANDS, SHORE_STONES } from './Beach.ts';
import { SOILS, SOIL_STONES } from './Path.ts';
import { PEBBLES, STREAM_STONES } from './Stream.ts';

export const LOOSE_GROUND: FloorNumbers = {
	surfaces: [ PEBBLES, ...SANDS, ...SOILS ],
	stones: [ ...STREAM_STONES, ...SHORE_STONES, ...SOIL_STONES ],
	winding: [ [ 2.4, 0.9 ], [ 0.8, 0.35 ], [ 0.27, 0.12 ] ], mixed: 0.3,
	holds: [ 0.75, 1.35 ], deep: 0.3,
	foot: [ 0.18, 0.5 ],
	tongues: { broad: 2.6, damp: 0.3, dries: 0.1 }, drift: [ { up: 1.03, wide: 0.006 }, { up: 2.4, wide: 0.016 } ],
};
