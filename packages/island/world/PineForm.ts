import type { BroadleafSite } from './PlantSites.ts';

// The pine's numbers, each prototype's form and its crown's size, without anything drawn.
//
// Pine.ts builds and draws the tree from them, and its header describes it; the birds fly over its
// crown and perch out from under it (life/birds/BirdsMotion.ts `plantStands`). This module imports no
// drawing code, so the birds' headless runs load it alone.

/** The tree: its height, the trunk, the whorls and branches, the crown's cone, its prototypes'
 * seeds and forms, the far level, the shoots and the wind. */
export const PINE = {
	height: 18,
	// the trunk's radius above its flare (m), for its stiffness and its level switch
	trunk: 0.3,
	// the whorls: the lowest's height, the step between them (m), the branches in each
	whorls: { from: 2.6, step: 0.62, branches: 6 },
	// a branch: the longest's length (m, the cone's at the lowest whorl), and its rise at the bottom
	// and the top (radians up from level: the lowest droop); the lowest whorls' branches shortened,
	// to `base[ 0 ]` of the cone's at the lowest and the full length `base[ 1 ]` m above it, so the
	// crown's foot draws in rather than spreading level as a table over the trunk
	branch: { length: 3.8, shortest: 0.35, rise: [ - 0.3, 0.4 ] as const, base: [ 0.7, 1.8 ] as const },
	// the needle sprays: their spacing along a branch (m), a card's size (m), the cards at each,
	// their fan to either side of the branch, their lift up from it and their roll about their shoot
	tufts: { spacing: 0.3, size: 1.25, cards: 3, fan: 1.4, lift: 0.25, roll: 1.2 },
	seeds: [ 3301, 3407, 3511 ] as const,
	// each prototype's form: its height and its longest branch, as shares of `height` and
	// `branch.length` (the first as they are, then a tall slender tree and a short broad one)
	forms: [ [ 1, 1 ], [ 1.12, 0.78 ], [ 0.84, 1.18 ] ] as const,
	far: { cards: 2 / 3 },
	// the share of the most exposed cards that are a new shoot's
	shoots: 0.2,
	wind: { limb: 0.15, clump: 0.5, flutter: 0.03 },
};

/** Prototype `k`'s form: its height and its longest branch (m), and its crown's cone as an
 * ellipsoid (for the cards' shading and the wind's load). */
export function pineForm( k: number ) {

	const [ h, w ] = PINE.forms[ k ];
	const height = PINE.height * h, length = PINE.branch.length * w, crown = height - PINE.whorls.from;
	return { height, length, crown: { centre: [ 0, PINE.whorls.from + crown * 0.4, 0 ], radii: [ length, crown * 0.55, length ] } };

}
export type PineForm = ReturnType<typeof pineForm>;

/** A pine's top over its foot and its crown's reach from its trunk (m: its longest branch), as
 * `Pine` draws it: what a bird flies over (life/birds/BirdAir.ts). */
export function pineCrown( site: BroadleafSite ): { height: number; reach: number } {

	const f = pineForm( site.prototype );
	return { height: f.height * site.scale, reach: f.length * site.scale };

}
