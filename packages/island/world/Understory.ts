import { uniform } from 'three/tsl';
import type { PlantInstances } from '../../render/index.ts';

// The understory's density: the share of the herbs and the ferns kept.
//
// The share is the tier's `understoryDensity` (IslandQuality.ts). Each herb's kind and the ferns
// keep the plants whose fixed rank lies under the share (vegetation/PlantInstances.ts `share`), in
// their culls and in the cameras that draw every plant whole (the sun's map), so a share draws what
// a fresh load with it draws without laying the plants out again, and a plant left out casts no
// shadow either.
// The rain's collision map, drawn at load and again after a resource changes (ResourceView.ts),
// holds every plant whatever the share (`atFullUnderstory`).
// The trees are never thinned: they make the island's layers. Nor are the shrubs: they are
// resources the game's rules count and that block the ground (Resources.ts), so every one is drawn
// on every tier (things/shrub/Draw.ts). The grass's density is the meadow's own (Grass.ts `setMeadowDensity`).

/** The share of the understory's plants kept, which the kinds read (1: all). */
export const understoryShare = uniform( 1 );

/** Sets the share kept (0 to 1) for `kinds`, on a running page too: their culls run again at their
 * next draw. True when it changed (the sun's map then holds plants no longer drawn: redraw it). */
export function setUnderstoryDensity( kinds: readonly PlantInstances[], share: number ): boolean {

	if ( ! ( share > 0 && share <= 1 ) ) throw new RangeError( `Understory: a share of ${ share }` );
	if ( share === understoryShare.value ) return false;
	understoryShare.value = share;
	for ( const kind of kinds ) kind.cull.invalidate();
	return true;

}

/** Runs `draw` (a one-time bake: the rain's collision map, which the haze's cover reads) with
 * every herb and fern kept, so the bake holds the same plants whatever the setting and a
 * page switched on the run holds what a fresh load holds. */
export function atFullUnderstory<T>( draw: () => T ): T {

	const share = understoryShare.value;
	understoryShare.value = 1;
	try {

		return draw();

	} finally {

		understoryShare.value = share;

	}

}
