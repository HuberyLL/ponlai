// How far from the open water the wave maps can put a wave, as plain numbers.
//
// The wave maps (WaveMaps.ts) hold the long waves' height over water only: a texel whose floor
// stands above the sea level holds none (or a trough), and a lookup filters the four texels round
// the point. So a point reads a wave, or a mean level above the sea's, only within a texel's
// diagonal of a texel centred over water, at most the far map's (`WAVE_SPREAD`). Ground above the
// sea level and farther than that from the water is never under the water: the island draws it
// with a material that leaves the underwater light out (island/world/World.ts, its dry ground).
// Plain numbers that import nothing, for the island's chunk worker (data.ts).

// the wave maps' extents (m), near to far, and their texels across
export const WAVE_EXTENTS = [ 128, 1024 ] as const;
export const WAVE_RES = 512;
// the farthest (m), across, a point reads a texel from: the far map's texel diagonal
export const WAVE_SPREAD = Math.SQRT2 * WAVE_EXTENTS[ WAVE_EXTENTS.length - 1 ] / WAVE_RES;
