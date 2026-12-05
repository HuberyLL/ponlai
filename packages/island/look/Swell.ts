// The look's swell heading: where the sea's distant swell comes from in a scene without a world.
//
// A world draws its own heading from its seed (world/IslandShape.ts `swellTurn`): the generator
// places the beach and the sea cliffs by it (world/Beach.ts) and the app hands it to the sea
// (render's ocean/OceanFFT.ts `setSwellDirection`), so the exposed coast is where the swell the sea
// shows breaks and the beach's surf meets the coast it shaped. The island's sea look (Sea.ts) sets
// the distant swell to this heading for every scene that has no world to take one from.
//
// No imports: the look's folder is shared with the template.

/** Where the swell comes from (degrees, atan2( z, x ) in the world's x-z plane, as the sea's
 * headings). */
export const SWELL_HEADING = 20;
