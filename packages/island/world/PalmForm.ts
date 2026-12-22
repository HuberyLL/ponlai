import type { PalmSite } from './PlantSites.ts';

// The palm's numbers and its crown's place and size over a site, without anything drawn.
//
// Palm.ts builds and draws the tree from them, and its header describes it; the birds fly over its
// crown and perch out from under it (life/birds/BirdsMotion.ts `plantStands`). This module imports no
// drawing code, so the birds' headless runs load it alone.

/** The palm: its prototypes' seeds (tidewater's 11 and one more), the record's trunk height (m),
 * the trunk's diameter for its load (m, at scale 1: tidewater's radius halfway up), the wind's
 * starting values. */
export const PALM = {
	seeds: [ 11, 7 ] as const,
	height: 10,
	trunk: 0.355,
	// how far the crown's fronds reach from its axis (m, at scale 1): its longest arching out, about
	// (`palmCrown`)
	reach: 5,
	wind: {
		// the yields ( 1 - stiffness ) of a frond on the crown and of its outer half on the frond
		// (Deform.ts branchBend, sprayBend)
		frond: 0.35, outer: 0.5,
		// the leaflets' flutter in a gust's core at a wing's edge (m: Deform.ts leafFlutter's A_l)
		flutter: 0.05,
	},
};

/** A palm's crown as `Palm` draws it, from its site: the trunk's top `lean` of its height out
 * along its turn and its height over the foot (Palm.ts `palmBend`'s curve ends there), and the fronds'
 * reach round it (m). What a bird flies over and keeps from under (life/birds/BirdAir.ts). */
export function palmCrown( site: PalmSite ): { x: number; z: number; height: number; reach: number } {

	const out = site.lean * site.height;
	return { x: site.x + Math.cos( site.yaw ) * out, z: site.z + Math.sin( site.yaw ) * out, height: site.height, reach: PALM.reach * site.scale };

}
