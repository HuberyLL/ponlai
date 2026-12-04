// The island's swell heading: where the sea's distant swell comes from, which the coast is cut by.
//
// One heading for every world. The island's sea look (Sea.ts) sets the distant swell to it, and
// the world's generator places the beach and the sea cliffs by it (world/Beach.ts), so the exposed
// coast is where the swell the sea shows breaks and the beach's surf meets the coast it shaped; a
// heading of its own per world would face a beach away from the sea's swell. Changing it makes another world
// of every name (world/WorldSeed.ts `WORLD_GENERATOR`).
//
// No imports: the chunk worker loads it, and the look's folder is shared with the template.

/** Where the swell comes from (degrees, atan2( z, x ) in the world's x-z plane, as the sea's
 * headings). */
export const SWELL_HEADING = 20;
