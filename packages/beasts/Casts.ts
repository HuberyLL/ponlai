// What beasts do when they cast a spell: from afar, and without going at anybody.
//
// A blow is a tenth of a second and comes from the haunches; a spell is the other way about. It is done slowly and in one, its head or
// its wings lead and the rest is drawn after them, and whoever casts it is the stillest thing there is while it comes together:
//
//   - all of it closes round the place where that happens, before its mouth, at its horn, between its wings, under its feet ( `spell.from` );
//   - it is borne up, or stretches itself, and hangs there for longer than anything could that has to come down again;
//   - then one great motion opens all of it, and the spell goes from it; what is given out for a while bears it back a little;
//   - it ends as it began, without a jolt: it is let down, its head last.
//
// So its rows flow through their keys ( Fight.ts `flows` ), and where a blow has its weight to catch, a spell has nothing. Where the power comes together and
// how it goes is told with each, for whoever draws it. How to read the rows: Fight.ts.
import type { Move } from './Fight.ts';

/** For what goes on four legs: on the ground, or borne up over it. */
export const FROM_LEGS = {

	/** It draws in its breath, its head goes up and takes all of it along into the air; it hangs there with its feet treading nothing, bows its neck, breathes down and across, and is let down again. */
	hovers: {
		phases: [ { does: 'gathers', lasts: 0.75 }, { does: 'gathers', lasts: 1.25 }, { does: 'strikes', lasts: 0.4 }, { does: 'follows', lasts: 1.5 }, { does: 'recovers', lasts: 1.35 } ],
		spell: { from: 'mouth', goes: 'streams', forms: [ 0.5, 2.1 ], till: 3.75 },
		hits: [ { at: 2.45, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		lifts: [ [ 0.55, 0 ], [ 1.15, 0.4 ], [ 1.9, 1.1 ], [ 2.6, 1.2 ], [ 3.8, 1.05 ], [ 4.72, 0 ] ],
		parts: {
			hips: [ [ 0, 0 ], [ 0.5, - 0.16 ], [ 1.1, 0.02 ], [ 4.55, 0 ], [ 4.8, - 0.13 ], [ 5, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.5, - 0.2 ], [ 1, 0.06 ], [ 2, 0 ], [ 4.55, 0 ], [ 4.82, - 0.15 ], [ 5, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.5, 0 ], [ 1.3, 0.72 ], [ 1.95, 0.62 ], [ 2.6, 0.16 ], [ 3.7, 0.1 ], [ 4.2, 0.22 ], [ 4.7, 0.04 ], [ 5, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.5, 0.35 ], [ 1.4, - 0.3 ], [ 2.5, 0.36 ], [ 3.7, 0.24 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.45, - 0.5 ], [ 1.15, 0.42 ], [ 1.9, 0.5 ], [ 2.5, - 0.5 ], [ 3.6, - 0.42 ], [ 4.3, 0.12 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.45, - 0.45 ], [ 1.1, 0.42 ], [ 1.9, 0 ], [ 2.5, - 0.22 ], [ 3.6, - 0.16 ], [ 4.3, 0.1 ], [ 5, 0 ] ],
			neckYaw: [ [ 1.3, 0 ], [ 2.4, 0.56 ], [ 3.65, - 0.56 ], [ 4.7, 0 ] ],
			yaw: [ [ 1.3, 0 ], [ 2.5, 0.16 ], [ 3.75, - 0.18 ], [ 4.9, 0 ] ],
			roll: [ [ 1.3, 0 ], [ 2.4, - 0.1 ], [ 3.6, 0.1 ], [ 4.6, 0 ] ],
			ahead: [ [ 0, 0 ], [ 0.5, 0.06 ], [ 1.9, - 0.1 ], [ 2.5, 0.1 ], [ 3.6, - 0.25 ], [ 5, 0 ] ],
			jaw: [ [ 0.1, 0 ], [ 0.6, 0.3 ], [ 1.6, 0.12 ], [ 2, 0.2 ], [ 2.45, 0.85 ], [ 3.6, 0.75 ], [ 4.1, 0 ] ],
			ears: [ [ 0, 0 ], [ 2, 0.3 ], [ 2.5, 0.8 ], [ 3.7, 0.7 ], [ 4.8, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.5, - 0.15 ], [ 1.6, 0.25 ], [ 2.6, 0.75 ], [ 3.8, 0.45 ], [ 5, 0 ] ],
			tailSide: [ [ 1.2, 0 ], [ 2.4, - 0.5 ], [ 3.7, 0.5 ], [ 4.9, 0 ] ],
			shakes: [ [ 2.3, 0 ], [ 2.6, 0.3 ], [ 3.5, 0.25 ], [ 3.9, 0 ] ],
			wings: [ [ 0.3, 0 ], [ 1.1, 1 ], [ 4.3, 1 ], [ 5, 0 ] ],
			beats: [ [ 0.5, 0 ], [ 1.1, 0.9 ], [ 3.9, 0.5 ], [ 4.9, 0 ] ],
		},
	},

	/** It lays its breast down and draws its head in under its neck, and what comes together before its mouth makes all of it tremble; then the whole of it opens upward and flings that at him. */
	pearl: {
		phases: [ { does: 'gathers', lasts: 0.85 }, { does: 'gathers', lasts: 1.15 }, { does: 'strikes', lasts: 0.34 }, { does: 'follows', lasts: 0.7 }, { does: 'recovers', lasts: 0.95 } ],
		spell: { from: 'mouth', goes: 'flies', forms: [ 0.5, 2 ] },
		hits: [ { at: 2.8, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.9, - 0.02 ], [ 1.95, - 0.1 ], [ 2.9, - 0.04 ], [ 3.7, - 0.1 ], [ 5, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.9, - 0.24 ], [ 1.95, - 0.34 ], [ 2.85, 0.06, 'hits' ], [ 3.9, - 0.08 ], [ 5, 0 ] ],
			rears: [ [ 2, 0 ], [ 2.9, 0.34, 'hits' ], [ 3.25, 0.36 ], [ 3.9, 0 ] ],
			ahead: [ [ 0, 0 ], [ 0.9, - 0.16 ], [ 1.95, - 0.3 ], [ 2.85, 0.14, 'hits' ], [ 3.6, - 0.06 ], [ 5, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.9, 0.34 ], [ 1.95, 0.52 ], [ 2.85, - 0.4, 'hits' ], [ 3.9, - 0.05 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 1.95, - 0.42 ], [ 2.8, 0.6, 'hits' ], [ 3.3, 0.62 ], [ 4.3, 0.1 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.6 ], [ 1.95, - 0.75 ], [ 2.8, 0.2, 'hits' ], [ 3.3, 0.12 ], [ 4.4, 0 ] ],
			neckYaw: [ [ 0, 0 ], [ 0.9, - 0.12 ], [ 1.95, - 0.2 ], [ 2.85, 0.08, 'hits' ], [ 4, 0 ] ],
			jaw: [ [ 0.3, 0 ], [ 0.9, 0.35 ], [ 1.95, 0.55 ], [ 2.7, 0.95 ], [ 3.2, 0.7 ], [ 4, 0 ] ],
			ears: [ [ 0, 0 ], [ 1.9, 0.5 ], [ 2.9, 0.9 ], [ 4.4, 0 ] ],
			shakes: [ [ 0.9, 0 ], [ 1.9, 0.7 ], [ 2.4, 0.4 ], [ 2.9, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.9, 0.35 ], [ 1.95, 0.85 ], [ 2.9, - 0.3 ], [ 3.8, 0.3 ], [ 5, 0 ] ],
			wings: [ [ 0.3, 0 ], [ 1.9, 0.55 ], [ 2.85, 1 ], [ 3.6, 0.9 ], [ 4.9, 0 ] ],
		},
		feet: {
			fore: [ { off: [ 0.15, 0.62 ], ahead: [ [ 0.15, 0 ], [ 0.62, 0.16 ] ], up: [ [ 0.15, 0.04 ], [ 0.4, 0.14 ], [ 0.62, 0 ] ], aside: [ [ 0.15, 0 ], [ 0.62, 0.1 ] ], lands: [ 0.16, 0.12 ], quick: [ 0.16, 0.14 ] }, { off: [ 2.45, 3.75 ], ahead: [ [ 2.45, 0 ], [ 2.95, 0.4 ], [ 3.75, 0.1 ] ], up: [ [ 2.45, 0.05 ], [ 3, 0.5 ], [ 3.75, 0 ] ], lands: [ 0.1, 0.04 ], quick: [ 0.1, 0.16 ] } ],
			other: [ { off: [ 0.55, 1 ], ahead: [ [ 0.55, 0 ], [ 1, 0.1 ] ], up: [ [ 0.55, 0.04 ], [ 0.8, 0.12 ], [ 1, 0 ] ], aside: [ [ 0.55, 0 ], [ 1, 0.1 ] ], lands: [ 0.1, 0.12 ], quick: [ 0.16, 0.14 ] }, { off: [ 2.5, 3.6 ], ahead: [ [ 2.5, 0 ], [ 2.95, 0.2 ], [ 3.6, 0.02 ] ], up: [ [ 2.5, 0.05 ], [ 3, 0.36 ], [ 3.6, 0 ] ], lands: [ 0.02, 0.03 ], quick: [ 0.1, 0.16 ] } ],
			hind: [ { off: [ 3.3, 3.95 ], up: [ [ 3.3, 0.03 ], [ 3.6, 0.12 ], [ 3.95, 0 ] ], ahead: [ [ 3.3, 0 ], [ 3.95, 0.1 ] ], lands: [ 0.08, 0.04 ] } ],
		},
	},

	/** Its head sinks to the ground and comes up in one long pull that takes its breast and its fore feet along; it stands there on its hind legs with its face to the sky until that answers, and brings it down with its feet; and once more with its head. */
	storm: {
		phases: [ { does: 'gathers', lasts: 0.8 }, { does: 'gathers', lasts: 1 }, { does: 'gathers', lasts: 1.05 }, { does: 'strikes', lasts: 0.26 }, { does: 'follows', lasts: 1 }, { does: 'recovers', lasts: 0.8 } ],
		spell: { from: 'sky', goes: 'falls', forms: [ 1, 3 ] },
		hits: [ { at: 3.96, by: 'spell' }, { at: 4.62, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.9, - 0.2 ], [ 1.8, - 0.06 ], [ 3, 0 ], [ 4, 0.02, 'hits' ], [ 4.3, - 0.1 ], [ 6, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.8, - 0.2 ], [ 1.4, 0 ], [ 3.6, 0 ], [ 4, - 0.06, 'hits' ], [ 4.25, - 0.24, 'leaves' ], [ 4.65, - 0.02 ], [ 5.1, - 0.06 ], [ 6, 0 ] ],
			rears: [ [ 0.85, 0 ], [ 1.95, 0.94 ], [ 3, 1.04 ], [ 4, 0, 'hits' ] ],
			arch: [ [ 0, 0 ], [ 0.85, 0.4 ], [ 2, - 0.3 ], [ 3, - 0.44 ], [ 4, 0.4, 'hits' ], [ 4.7, - 0.14 ], [ 6, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.8, - 0.6 ], [ 1.7, 0.16 ], [ 2.9, 0.34 ], [ 4.05, - 0.5, 'hits' ], [ 4.58, 0.5 ], [ 5, 0.34 ], [ 6, 0 ] ],
			head: [ [ 0, 0 ], [ 0.8, - 0.4 ], [ 1.9, 0.3 ], [ 2.9, 0.46 ], [ 4.05, - 0.1, 'hits' ], [ 4.58, 0.5 ], [ 5, 0.2 ], [ 6, 0 ] ],
			neckYaw: [ [ 0, 0 ], [ 0.8, 0.2 ], [ 2, - 0.1 ], [ 3, 0.06 ], [ 4.1, 0.1 ], [ 4.6, - 0.24 ], [ 6, 0 ] ],
			roll: [ [ 0.9, 0 ], [ 2, 0.06 ], [ 3, - 0.06 ], [ 4, 0 ] ],
			jaw: [ [ 1, 0 ], [ 2, 0.3 ], [ 3, 0.7 ], [ 4.2, 0.3 ], [ 4.6, 0.8 ], [ 5.2, 0.1 ], [ 5.7, 0 ] ],
			ears: [ [ 0, 0 ], [ 0.8, 0.5 ], [ 2, 0 ], [ 4, 0.8 ], [ 6, 0 ] ],
			shakes: [ [ 1.8, 0 ], [ 2.9, 0.6 ], [ 3.5, 0.3 ], [ 4.02, 0.9 ], [ 4.4, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.8, 0.4 ], [ 2, - 0.3 ], [ 3, - 0.2 ], [ 4, 1 ], [ 4.7, 0.3 ], [ 6, 0 ] ],
			wings: [ [ 0.8, 0 ], [ 2, 1 ], [ 4.2, 1 ], [ 5.6, 0 ] ],
			beats: [ [ 1.2, 0 ], [ 1.9, - 0.9 ], [ 3.1, - 0.9 ], [ 3.5, 1 ], [ 4.4, 0 ] ],
		},
		feet: {
			fore: [ { off: [ 1, 3.97 ], ahead: [ [ 1, 0 ], [ 1.8, 0.44 ], [ 2.5, 0.56 ], [ 3.1, 0.6 ], [ 3.97, 0.5 ] ], up: [ [ 1, 0.05 ], [ 1.9, 0.6 ], [ 2.5, 0.52 ], [ 3.1, 0.7 ], [ 3.97, 0, 'hits' ] ], aside: [ [ 1, 0 ], [ 2, 0.08 ], [ 3.97, 0.04 ] ], lands: [ 0.24, 0.04 ], quick: [ 0.3, 0.06 ] } ],
			other: [ { off: [ 1.08, 3.93 ], ahead: [ [ 1.08, 0 ], [ 1.9, 0.3 ], [ 2.6, 0.42 ], [ 3.1, 0.5 ], [ 3.93, 0.4 ] ], up: [ [ 1.08, 0.05 ], [ 2, 0.44 ], [ 2.6, 0.42 ], [ 3.1, 0.54 ], [ 3.93, 0, 'hits' ] ], aside: [ [ 1.08, 0 ], [ 2, 0.08 ], [ 3.93, 0.04 ] ], lands: [ 0.14, 0.04 ], quick: [ 0.3, 0.06 ] } ],
			hind: [ { off: [ 1, 1.5 ], up: [ [ 1, 0.03 ], [ 1.25, 0.14 ], [ 1.5, 0 ] ], ahead: [ [ 1, 0 ], [ 1.5, 0.16 ] ], lands: [ 0.18, 0.06 ], quick: [ 0.16, 0.14 ] }, { off: [ 4.9, 5.5 ], up: [ [ 4.9, 0.02 ], [ 5.2, 0.1 ], [ 5.5, 0 ] ] } ],
			hindOther: [ { off: [ 1.6, 2.1 ], up: [ [ 1.6, 0.03 ], [ 1.85, 0.14 ], [ 2.1, 0 ] ], ahead: [ [ 1.6, 0 ], [ 2.1, 0.16 ] ], lands: [ 0.18, 0.06 ], quick: [ 0.16, 0.14 ] }, { off: [ 5.3, 5.85 ], up: [ [ 5.3, 0.02 ], [ 5.55, 0.1 ], [ 5.85, 0 ] ] } ],
		},
	},

	/** It lifts its head high with its mouth full, takes it over to one side and down to the ground there, and draws what it breathes along the ground to the other; its weight goes across with it, and its head comes up there again. */
	rakes: {
		phases: [ { does: 'gathers', lasts: 1.05 }, { does: 'strikes', lasts: 0.55 }, { does: 'follows', lasts: 1.35 }, { does: 'recovers', lasts: 1 } ],
		spell: { from: 'mouth', goes: 'streams', forms: [ 0.2, 1.2 ], till: 3.05 },
		hits: [ { at: 1.6, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.8, - 0.14 ], [ 1.8, - 0.04 ], [ 3, - 0.1 ], [ 4, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.8, 0.06 ], [ 1.7, - 0.28 ], [ 2.5, - 0.3 ], [ 3.1, - 0.02 ], [ 4, 0 ] ],
			aside: [ [ 0, 0 ], [ 0.7, - 0.06 ], [ 1.8, 0.14 ], [ 2.9, - 0.14 ], [ 4, 0 ] ],
			ahead: [ [ 0, 0 ], [ 0.8, - 0.16 ], [ 1.8, 0.06 ], [ 2.8, - 0.06 ], [ 4, 0 ] ],
			twist: [ [ 0, 0 ], [ 0.7, - 0.08 ], [ 1.7, 0.4 ], [ 2.9, - 0.4 ], [ 4, 0 ] ],
			yaw: [ [ 0.4, 0 ], [ 1.7, 0.14 ], [ 2.9, - 0.14 ], [ 4, 0 ] ],
			roll: [ [ 0, 0 ], [ 0.7, 0.06 ], [ 1.7, - 0.1 ], [ 2.9, 0.1 ], [ 4, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.8, - 0.2 ], [ 1.9, 0.3 ], [ 3.1, - 0.1 ], [ 4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.75, 0.62 ], [ 1.05, 0.5 ], [ 1.7, - 0.56 ], [ 2.5, - 0.6 ], [ 3.15, 0.4 ], [ 4, 0 ] ],
			head: [ [ 0, 0 ], [ 0.7, 0.14 ], [ 1.1, - 0.1 ], [ 1.7, - 0.1 ], [ 2.6, 0.04 ], [ 3.2, 0.34 ], [ 4, 0 ] ],
			neckYaw: [ [ 0, 0 ], [ 0.6, 0 ], [ 1.1, 0.5 ], [ 1.65, 0.82 ], [ 2.95, - 0.82 ], [ 3.4, - 0.5 ], [ 4, 0 ] ],
			headRoll: [ [ 0.6, 0 ], [ 1.5, 0.3 ], [ 2.8, - 0.3 ], [ 3.8, 0 ] ],
			jaw: [ [ 0.1, 0 ], [ 0.6, 0.25 ], [ 1.1, 0.2 ], [ 1.55, 0.85 ], [ 2.8, 0.8 ], [ 3.2, 0.3 ], [ 3.8, 0 ] ],
			ears: [ [ 0, 0 ], [ 1.2, 0.5 ], [ 1.7, 0.9 ], [ 3, 0.7 ], [ 4, 0 ] ],
			shakes: [ [ 1.4, 0 ], [ 1.8, 0.4 ], [ 2.8, 0.3 ], [ 3.2, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.8, - 0.1 ], [ 1.8, 0.6 ], [ 3, 0.4 ], [ 4, 0 ] ],
			tailSide: [ [ 0, 0 ], [ 1.6, - 0.6 ], [ 2.9, 0.6 ], [ 4, 0 ] ],
			wings: [ [ 0.3, 0 ], [ 1, 0.7 ], [ 3, 0.7 ], [ 3.9, 0 ] ],
		},
		feet: {
			fore: [ { off: [ 0.85, 1.45 ], ahead: [ [ 0.85, 0 ], [ 1.45, 0.12 ] ], up: [ [ 0.85, 0.04 ], [ 1.15, 0.2 ], [ 1.45, 0 ] ], aside: [ [ 0.85, 0 ], [ 1.45, 0.24 ] ], lands: [ 0.12, 0.26 ], quick: [ 0.18, 0.16 ] }, { off: [ 3.2, 3.8 ], up: [ [ 3.2, 0.03 ], [ 3.5, 0.14 ], [ 3.8, 0 ] ] } ],
			other: [ { off: [ 1.9, 2.4 ], ahead: [ [ 1.9, 0 ], [ 2.4, 0.1 ] ], up: [ [ 1.9, 0.04 ], [ 2.15, 0.18 ], [ 2.4, 0 ] ], aside: [ [ 1.9, 0 ], [ 2.4, 0.24 ] ], lands: [ 0.1, 0.26 ], quick: [ 0.18, 0.16 ] }, { off: [ 3.5, 3.98 ], up: [ [ 3.5, 0.03 ], [ 3.75, 0.12 ], [ 3.98, 0 ] ] } ],
		},
	},

	/** All of it is borne up with its head bowed and its feet drawn in under it, hangs, and is let fall: the ground gives what it has been struck for where he stands, and comes up there as it raises its head. */
	quakes: {
		phases: [ { does: 'gathers', lasts: 0.7 }, { does: 'gathers', lasts: 1.15 }, { does: 'gathers', lasts: 0.5 }, { does: 'strikes', lasts: 0.3 }, { does: 'follows', lasts: 1.1 }, { does: 'recovers', lasts: 0.8 } ],
		spell: { from: 'feet', goes: 'springs', forms: [ 0.6, 2.8 ], till: 4.9 },
		hits: [ { at: 3.98, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		lifts: [ [ 0.5, 0 ], [ 1.3, 0.55 ], [ 2, 0.82 ], [ 2.9, 0.9 ], [ 4, 0, 'hits' ] ],
		parts: {
			hips: [ [ 0, 0 ], [ 0.45, - 0.2 ], [ 1, 0 ], [ 3.95, 0 ], [ 4.16, - 0.3, 'leaves' ], [ 4.8, - 0.16 ], [ 6, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.45, - 0.2 ], [ 1, 0 ], [ 3.95, 0 ], [ 4.14, - 0.36, 'leaves' ], [ 4.7, - 0.14 ], [ 5.1, 0 ], [ 6, 0 ] ],
			rears: [ [ 0.5, 0 ], [ 1.4, 0.26 ], [ 2.4, 0.34 ], [ 3, 0.4 ], [ 3.9, 0, 'hits' ] ],
			arch: [ [ 0, 0 ], [ 0.5, 0.4 ], [ 1.4, 0.2 ], [ 2.9, 0.5 ], [ 4.1, 0.36 ], [ 5, - 0.2 ], [ 6, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.5, - 0.3 ], [ 1.4, 0.3 ], [ 2.9, 0.42 ], [ 4.08, - 0.5, 'hits' ], [ 4.4, - 0.5 ], [ 5, 0.46 ], [ 5.3, 0.4 ], [ 6, 0 ] ],
			head: [ [ 0, 0 ], [ 0.5, - 0.2 ], [ 1.5, - 0.6 ], [ 2.9, - 0.74 ], [ 4.1, - 0.2 ], [ 5, 0.24 ], [ 6, 0 ] ],
			neckYaw: [ [ 4.1, 0 ], [ 4.5, 0.14 ], [ 5, - 0.08 ], [ 6, 0 ] ],
			jaw: [ [ 3, 0 ], [ 4, 0.4 ], [ 4.9, 0.7 ], [ 5.6, 0 ] ],
			ears: [ [ 0, 0 ], [ 2, 0.5 ], [ 4.4, 0.9 ], [ 6, 0 ] ],
			shakes: [ [ 1.4, 0 ], [ 2.8, 0.35 ], [ 3.5, 0.2 ], [ 4.04, 1.2 ], [ 4.6, 0.3 ], [ 5, 0 ] ],
			tail: [ [ 0, 0 ], [ 1.4, - 0.2 ], [ 2.9, 0.1 ], [ 4, 1.1 ], [ 4.6, 0.2 ], [ 6, 0 ] ],
			wings: [ [ 0.4, 0 ], [ 1.3, 1 ], [ 3.9, 1 ], [ 5.3, 0 ] ],
			beats: [ [ 0.8, 0 ], [ 1.5, - 0.9 ], [ 3, - 0.9 ], [ 3.4, 1 ], [ 4.3, 0 ] ],
		},
	},

	/** It bows before him with its breast on the ground, and its tails rise behind it and stand open over its back, each trembling at its tip; then they bend over, again and again, and something flies from them each time. */
	fans: {
		phases: [ { does: 'gathers', lasts: 1 }, { does: 'gathers', lasts: 1 }, { does: 'strikes', lasts: 1.15 }, { does: 'follows', lasts: 0.5 }, { does: 'recovers', lasts: 0.9 } ],
		spell: { from: 'tail', goes: 'flies', forms: [ 0.6, 2 ] },
		hits: [ { at: 2.26, by: 'spell' }, { at: 2.58, by: 'spell' }, { at: 2.9, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.9, 0.02 ], [ 2, 0.04 ], [ 2.3, - 0.04 ], [ 3, 0 ], [ 5, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.9, - 0.34 ], [ 2, - 0.4 ], [ 2.26, - 0.3 ], [ 2.42, - 0.36 ], [ 2.58, - 0.28 ], [ 2.74, - 0.34 ], [ 2.9, - 0.24 ], [ 3.6, - 0.12 ], [ 5, 0 ] ],
			ahead: [ [ 0, 0 ], [ 0.9, - 0.12 ], [ 2, - 0.22 ], [ 3, 0 ], [ 5, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 2, - 0.4 ], [ 3, 0.1 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, 0.1 ], [ 2, 0.2 ], [ 2.26, - 0.1 ], [ 2.42, 0.1 ], [ 2.58, - 0.1 ], [ 2.74, 0.1 ], [ 2.9, - 0.16 ], [ 3.6, 0.3 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.2 ], [ 2, - 0.3 ], [ 3, 0 ], [ 3.6, 0.1 ], [ 5, 0 ] ],
			neckYaw: [ [ 0.5, 0 ], [ 1.2, 0.2 ], [ 1.9, - 0.16 ], [ 2.26, 0.1 ], [ 2.58, - 0.14 ], [ 2.9, 0.1 ], [ 4, 0 ] ],
			roll: [ [ 2, 0 ], [ 2.26, 0.07 ], [ 2.58, - 0.07 ], [ 2.9, 0.06 ], [ 3.6, 0 ] ],
			jaw: [ [ 1, 0 ], [ 2, 0.2 ], [ 2.3, 0.5 ], [ 3, 0.4 ], [ 3.8, 0 ] ],
			ears: [ [ 0, 0 ], [ 1.5, 0.4 ], [ 2.2, 0.9 ], [ 3.2, 0.7 ], [ 4.6, 0 ] ],
			shakes: [ [ 1, 0 ], [ 1.9, 0.5 ], [ 2.5, 0.3 ], [ 3.2, 0 ] ],
			tail: [ [ 0, 0 ], [ 1, 1.5 ], [ 2, 2.1 ], [ 2.28, 2.9 ], [ 2.42, 2 ], [ 2.6, 2.9 ], [ 2.74, 2 ], [ 2.92, 3 ], [ 3.5, 1.5 ], [ 5, 0 ] ],
			tailSide: [ [ 0.4, 0 ], [ 1.1, 0.3 ], [ 1.9, - 0.3 ], [ 2.28, 0.35 ], [ 2.6, - 0.35 ], [ 2.92, 0.2 ], [ 4, 0 ] ],
			wings: [ [ 0.4, 0 ], [ 1.4, 0.7 ], [ 3, 0.7 ], [ 4.4, 0 ] ],
		},
		feet: {
			fore: [ { off: [ 0.2, 0.75 ], ahead: [ [ 0.2, 0 ], [ 0.75, 0.3 ] ], up: [ [ 0.2, 0.04 ], [ 0.5, 0.14 ], [ 0.75, 0 ] ], lands: [ 0.3, 0.08 ], quick: [ 0.18, 0.16 ] }, { off: [ 3.2, 3.9 ], up: [ [ 3.2, 0.03 ], [ 3.5, 0.14 ], [ 3.9, 0 ] ] } ],
			other: [ { off: [ 0.45, 1 ], ahead: [ [ 0.45, 0 ], [ 1, 0.24 ] ], up: [ [ 0.45, 0.04 ], [ 0.75, 0.14 ], [ 1, 0 ] ], lands: [ 0.24, 0.1 ], quick: [ 0.18, 0.16 ] }, { off: [ 3.6, 4.4 ], up: [ [ 3.6, 0.03 ], [ 4, 0.14 ], [ 4.4, 0 ] ] } ],
		},
	},

	/** It sets its feet, lowers its head with its mouth as wide as it goes, and draws in all there is before it, and its body fills with that; then it shuts its jaws on it, throws up its head, and has swallowed. */
	swallows: {
		phases: [ { does: 'gathers', lasts: 0.8 }, { does: 'strikes', lasts: 2 }, { does: 'follows', lasts: 0.3 }, { does: 'recovers', lasts: 1.2 } ],
		spell: { from: 'mouth', goes: 'draws', forms: [ 0.5, 1.1 ], till: 2 },
		hits: [ { at: 1.15, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.9, - 0.2 ], [ 1.9, - 0.24 ], [ 2.4, - 0.06 ], [ 4, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.9, - 0.28 ], [ 1.9, - 0.16 ], [ 2.5, 0.02 ], [ 4, 0 ] ],
			ahead: [ [ 0, 0 ], [ 0.9, 0.06 ], [ 1.9, - 0.28 ], [ 2.5, - 0.1 ], [ 4, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.9, 0.3 ], [ 1.9, - 0.5 ], [ 2.6, 0.1 ], [ 4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.44 ], [ 1.9, - 0.16 ], [ 2.15, - 0.3 ], [ 2.75, 0.6 ], [ 3.2, 0.54 ], [ 4, 0 ] ],
			head: [ [ 0, 0 ], [ 0.8, 0.3 ], [ 1.9, 0.3 ], [ 2.1, - 0.1 ], [ 2.8, 0.4 ], [ 3.1, 0.1 ], [ 3.3, 0.24 ], [ 4, 0 ] ],
			neckYaw: [ [ 0.8, 0 ], [ 1.15, 0.24 ], [ 1.45, - 0.24 ], [ 1.75, 0.2 ], [ 2, 0 ] ],
			headRoll: [ [ 0.8, 0 ], [ 1.15, - 0.2 ], [ 1.45, 0.2 ], [ 1.75, - 0.16 ], [ 2, 0 ] ],
			jaw: [ [ 0.1, 0 ], [ 0.9, 1.05 ], [ 1.95, 1.15 ], [ 2.08, 0, 'hits' ], [ 2.5, 0.12 ], [ 3.2, 0 ] ],
			ears: [ [ 0, 0 ], [ 0.9, - 0.4 ], [ 1.9, - 0.4 ], [ 2.2, 0.8 ], [ 3.6, 0 ] ],
			shakes: [ [ 0.9, 0 ], [ 1.2, 0.5 ], [ 1.9, 0.9 ], [ 2.2, 0.2 ], [ 2.5, 0 ] ],
			tail: [ [ 0, 0 ], [ 1, 0.3 ], [ 1.9, 0.9 ], [ 2.3, - 0.2 ], [ 4, 0 ] ],
			tailSide: [ [ 0.8, 0 ], [ 1.2, 0.5 ], [ 1.6, - 0.5 ], [ 2, 0 ] ],
			wings: [ [ 0.3, 0 ], [ 1, 0.8 ], [ 2, 0.9 ], [ 3.2, 0 ] ],
		},
		feet: {
			fore: [ { off: [ 0.1, 0.6 ], ahead: [ [ 0.1, 0 ], [ 0.6, 0.12 ] ], up: [ [ 0.1, 0.04 ], [ 0.35, 0.16 ], [ 0.6, 0 ] ], aside: [ [ 0.1, 0 ], [ 0.6, 0.16 ] ], lands: [ 0.18, 0.18 ], quick: [ 0.16, 0.12 ] }, { off: [ 2.9, 3.5 ], up: [ [ 2.9, 0.03 ], [ 3.2, 0.12 ], [ 3.5, 0 ] ] } ],
			other: [ { off: [ 0.45, 0.95 ], ahead: [ [ 0.45, 0 ], [ 0.95, 0.1 ] ], up: [ [ 0.45, 0.04 ], [ 0.7, 0.16 ], [ 0.95, 0 ] ], aside: [ [ 0.45, 0 ], [ 0.95, 0.16 ] ], lands: [ 0.14, 0.18 ], quick: [ 0.16, 0.12 ] }, { off: [ 3.3, 3.9 ], up: [ [ 3.3, 0.03 ], [ 3.6, 0.12 ], [ 3.9, 0 ] ] } ],
		},
	},

	/** It draws in its chin until its horn or its brow is turned to him, with one fore foot held up; it leans into that, and holds against what goes out from there. */
	beams: {
		phases: [ { does: 'gathers', lasts: 0.95 }, { does: 'gathers', lasts: 0.9 }, { does: 'strikes', lasts: 0.3 }, { does: 'follows', lasts: 1.35 }, { does: 'recovers', lasts: 1 } ],
		spell: { from: 'brow', goes: 'streams', forms: [ 0.5, 2 ], till: 3.95 },
		hits: [ { at: 2.75, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.9, - 0.16 ], [ 1.95, - 0.24 ], [ 2.8, - 0.02 ], [ 3.9, - 0.1 ], [ 5, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.9, 0.06 ], [ 1.95, 0.1 ], [ 2.8, - 0.2 ], [ 3.9, - 0.16 ], [ 5, 0 ] ],
			rears: [ [ 0.3, 0 ], [ 1.9, 0.2 ], [ 2.7, 0, 'hits' ] ],
			ahead: [ [ 0, 0 ], [ 1.95, - 0.2 ], [ 2.8, 0.18 ], [ 3.9, - 0.04 ], [ 5, 0 ] ],
			arch: [ [ 0, 0 ], [ 1, - 0.1 ], [ 1.95, - 0.16 ], [ 2.8, 0.3 ], [ 3.9, 0.36 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, 0.5 ], [ 1.95, 0.62 ], [ 2.8, - 0.06 ], [ 3.85, - 0.02 ], [ 4.4, 0.24 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.5 ], [ 1.95, - 0.85 ], [ 2.8, - 0.62 ], [ 3.85, - 0.55 ], [ 4.5, 0.1 ], [ 5, 0 ] ],
			neckYaw: [ [ 2.6, 0 ], [ 3.1, 0.12 ], [ 3.75, - 0.12 ], [ 4.3, 0 ] ],
			ears: [ [ 0, 0 ], [ 1.9, 0.3 ], [ 2.8, 0.9 ], [ 4, 0.7 ], [ 5, 0 ] ],
			shakes: [ [ 1, 0 ], [ 1.9, 0.3 ], [ 2.8, 0.7 ], [ 3.7, 0.6 ], [ 4.1, 0 ] ],
			tail: [ [ 0, 0 ], [ 1.9, 0.4 ], [ 2.8, 0.9 ], [ 3.9, 0.7 ], [ 5, 0 ] ],
			wings: [ [ 0.5, 0 ], [ 1.9, 0.9 ], [ 3.9, 0.9 ], [ 4.9, 0 ] ],
		},
		feet: {
			fore: [ { off: [ 0.35, 2.72 ], ahead: [ [ 0.35, 0 ], [ 1.1, 0.34 ], [ 1.95, 0.42 ], [ 2.72, 0.5 ] ], up: [ [ 0.35, 0.04 ], [ 1.1, 0.5 ], [ 1.95, 0.56 ], [ 2.72, 0 ] ], lands: [ 0.34, 0.06 ], quick: [ 0.3, 0.14 ] }, { off: [ 4.1, 4.75 ], up: [ [ 4.1, 0.03 ], [ 4.4, 0.14 ], [ 4.75, 0 ] ] } ],
			hindOther: [ { off: [ 2.2, 2.9 ], ahead: [ [ 2.2, 0 ], [ 2.9, - 0.16 ] ], up: [ [ 2.2, 0.03 ], [ 2.55, 0.12 ], [ 2.9, 0 ] ], lands: [ - 0.16, 0.05 ], quick: [ 0.14, 0.12 ] }, { off: [ 4.3, 4.95 ], up: [ [ 4.3, 0.03 ], [ 4.6, 0.1 ], [ 4.95, 0 ] ] } ],
		},
	},

	/** It is borne up until it stands upright on nothing, its legs hanging and its face to the sky, and sways there as it sings; what it sings goes out from it to all sides. */
	sings: {
		phases: [ { does: 'gathers', lasts: 0.8 }, { does: 'gathers', lasts: 1.3 }, { does: 'strikes', lasts: 2.1 }, { does: 'recovers', lasts: 1.5 } ],
		spell: { from: 'body', goes: 'spreads', forms: [ 0.6, 2 ], till: 2.9 },
		hits: [ { at: 2.05, by: 'spell' }, { at: 2.45, by: 'spell' }, { at: 2.85, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		lifts: [ [ 0.6, 0 ], [ 1.3, 0.5 ], [ 2, 0.85 ], [ 2.5, 0.95 ], [ 3, 0.85 ], [ 3.72, 0 ] ],
		parts: {
			hips: [ [ 0, 0 ], [ 0.6, - 0.14 ], [ 1.2, 0 ], [ 3.6, 0 ], [ 3.8, - 0.1 ], [ 4, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.6, - 0.18 ], [ 1.2, 0 ], [ 3.6, 0 ], [ 3.82, - 0.12 ], [ 4, 0 ] ],
			rears: [ [ 0.5, 0 ], [ 1.5, 0.6 ], [ 2.1, 0.9 ], [ 2.9, 0.84 ], [ 3.65, 0.06 ], [ 4, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.6, 0.3 ], [ 2, - 0.34 ], [ 2.9, - 0.3 ], [ 4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.6, - 0.5 ], [ 1.5, 0.2 ], [ 2.1, 0.3 ], [ 2.9, 0.22 ], [ 3.5, - 0.2 ], [ 4, 0 ] ],
			head: [ [ 0, 0 ], [ 0.6, - 0.4 ], [ 1.5, 0.1 ], [ 2.1, 0.42 ], [ 2.9, 0.34 ], [ 3.5, - 0.24 ], [ 4, 0 ] ],
			neckYaw: [ [ 1.2, 0 ], [ 2.05, 0.34 ], [ 2.45, - 0.34 ], [ 2.85, 0.3 ], [ 3.5, 0 ] ],
			roll: [ [ 1.2, 0 ], [ 2.05, - 0.1 ], [ 2.45, 0.1 ], [ 2.85, - 0.08 ], [ 3.5, 0 ] ],
			yaw: [ [ 1.2, 0 ], [ 2.05, 0.12 ], [ 2.45, - 0.12 ], [ 2.85, 0.1 ], [ 3.5, 0 ] ],
			jaw: [ [ 1.7, 0 ], [ 2.05, 0.5 ], [ 2.25, 0.24 ], [ 2.45, 0.5 ], [ 2.65, 0.24 ], [ 2.85, 0.5 ], [ 3.3, 0 ] ],
			ears: [ [ 0, 0 ], [ 2, 0.4 ], [ 2.9, 0.4 ], [ 3.8, 0 ] ],
			tail: [ [ 0, 0 ], [ 1.5, 0.3 ], [ 2.5, 0.6 ], [ 3.3, 0.4 ], [ 4, 0 ] ],
			tailSide: [ [ 1.2, 0 ], [ 2.05, - 0.4 ], [ 2.45, 0.4 ], [ 2.85, - 0.3 ], [ 3.7, 0 ] ],
			wings: [ [ 0.5, 0 ], [ 1.5, 1 ], [ 3, 1 ], [ 3.9, 0 ] ],
			beats: [ [ 0.9, 0 ], [ 1.5, 0.5 ], [ 2.9, 0.3 ], [ 3.7, 0 ] ],
		},
	},

	/** It is borne up with its wings spread and raised over it as high as they go, its head bowed, and is as good as still; then it throws them down and forward, and all of itself after them: twice. */
	tempest: {
		phases: [ { does: 'gathers', lasts: 0.7 }, { does: 'gathers', lasts: 1.5 }, { does: 'strikes', lasts: 1.1 }, { does: 'follows', lasts: 0.5 }, { does: 'recovers', lasts: 1.1 } ],
		spell: { from: 'wings', goes: 'flies', forms: [ 0.7, 2 ] },
		hits: [ { at: 2.3, by: 'spell' }, { at: 2.82, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		lifts: [ [ 0.55, 0 ], [ 1.2, 0.6 ], [ 2, 1.15 ], [ 2.3, 1 ], [ 2.55, 1.2 ], [ 2.85, 1.05 ], [ 3.6, 1.05 ], [ 4.75, 0 ] ],
		parts: {
			hips: [ [ 0, 0 ], [ 0.5, - 0.16 ], [ 1, 0 ], [ 4.6, 0 ], [ 4.82, - 0.12 ], [ 5, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.5, - 0.2 ], [ 1, 0 ], [ 4.6, 0 ], [ 4.84, - 0.14 ], [ 5, 0 ] ],
			rears: [ [ 0.5, 0 ], [ 1.3, 0.34 ], [ 2, 0.5 ], [ 2.3, 0.04 ], [ 2.55, 0.34 ], [ 2.82, 0.06 ], [ 3.4, 0.24 ], [ 4.7, 0.04 ], [ 5, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.5, 0.3 ], [ 2, - 0.3 ], [ 2.3, 0.36 ], [ 2.55, - 0.16 ], [ 2.82, 0.36 ], [ 4, 0 ] ],
			ahead: [ [ 0, 0 ], [ 2, - 0.2 ], [ 2.3, 0.2 ], [ 2.55, 0 ], [ 2.82, 0.24 ], [ 3.8, - 0.1 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.5, - 0.4 ], [ 1.3, 0.25 ], [ 2, 0.3 ], [ 2.3, - 0.3 ], [ 2.55, 0 ], [ 2.82, - 0.4 ], [ 3.6, 0.2 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.5, - 0.2 ], [ 1.3, - 0.05 ], [ 2, - 0.2 ], [ 2.3, 0.1 ], [ 2.55, - 0.1 ], [ 2.82, 0.12 ], [ 4, 0 ] ],
			jaw: [ [ 1.9, 0 ], [ 2.25, 0.8 ], [ 3, 0.7 ], [ 3.7, 0 ] ],
			ears: [ [ 0, 0 ], [ 2, 0.5 ], [ 2.4, 0.9 ], [ 3.4, 0.6 ], [ 5, 0 ] ],
			shakes: [ [ 1.3, 0 ], [ 2, 0.4 ], [ 2.3, 0 ] ],
			tail: [ [ 0, 0 ], [ 1.3, - 0.1 ], [ 2, - 0.2 ], [ 2.35, 0.8 ], [ 2.6, 0.2 ], [ 2.9, 0.8 ], [ 4, 0.2 ], [ 5, 0 ] ],
			wings: [ [ 0.3, 0 ], [ 1, 1 ], [ 4.4, 1 ], [ 5, 0 ] ],
			beats: [ [ 0.4, 0 ], [ 0.8, 0.7 ], [ 1.2, - 1 ], [ 1.98, - 1 ], [ 2.06, 1.6 ], [ 2.9, 1.6 ], [ 3.3, 0.5 ], [ 4.6, 0 ] ],
		},
	},

	/** Its head goes down to one side and comes up past him to the other in one wide arc, its mane and its horns after it, and what flies from that is as wide as the arc; and back the other way. */
	tosses: {
		phases: [ { does: 'gathers', lasts: 0.95 }, { does: 'strikes', lasts: 1.1 }, { does: 'follows', lasts: 0.35 }, { does: 'recovers', lasts: 0.9 } ],
		spell: { from: 'brow', goes: 'flies', forms: [ 0.3, 1.1 ] },
		hits: [ { at: 1.3, by: 'spell' }, { at: 1.84, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.95, - 0.14 ], [ 1.3, 0 ], [ 1.58, - 0.08 ], [ 1.84, 0 ], [ 4, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.95, - 0.26 ], [ 1.3, 0.02 ], [ 1.56, - 0.2 ], [ 1.86, 0.06 ], [ 2.8, 0.02 ], [ 4, 0 ] ],
			aside: [ [ 0, 0 ], [ 0.9, 0.12 ], [ 1.32, - 0.1 ], [ 1.58, - 0.12 ], [ 1.88, 0.1 ], [ 4, 0 ] ],
			ahead: [ [ 0, 0 ], [ 0.9, - 0.14 ], [ 1.3, 0.1 ], [ 1.56, 0 ], [ 1.84, 0.14 ], [ 4, 0 ] ],
			twist: [ [ 0, 0 ], [ 0.9, 0.34 ], [ 1.32, - 0.3 ], [ 1.58, - 0.34 ], [ 1.88, 0.3 ], [ 4, 0 ] ],
			roll: [ [ 0, 0 ], [ 0.9, 0.12 ], [ 1.3, - 0.12 ], [ 1.58, - 0.12 ], [ 1.86, 0.12 ], [ 3.4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.7 ], [ 1.06, - 0.7 ], [ 1.3, 0.3 ], [ 1.4, 0.35 ], [ 1.58, - 0.6 ], [ 1.84, 0.4 ], [ 2.2, 0.46 ], [ 4, 0 ] ],
			neckYaw: [ [ 0, 0 ], [ 0.9, 0.7 ], [ 1.3, - 0.35 ], [ 1.48, - 0.7 ], [ 1.62, - 0.6 ], [ 1.84, 0.3 ], [ 2.3, 0.5 ], [ 4, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.35 ], [ 1.3, 0.3 ], [ 1.58, - 0.35 ], [ 1.84, 0.35 ], [ 2.4, 0.1 ], [ 4, 0 ] ],
			headRoll: [ [ 0, 0 ], [ 0.9, 0.5 ], [ 1.3, - 0.3 ], [ 1.58, - 0.5 ], [ 1.84, 0.3 ], [ 3, 0 ] ],
			jaw: [ [ 0.6, 0 ], [ 1.2, 0.45 ], [ 2, 0.4 ], [ 2.8, 0 ] ],
			ears: [ [ 0, 0 ], [ 0.9, 0.7 ], [ 2.2, 0.7 ], [ 3.6, 0 ] ],
			shakes: [ [ 0.5, 0 ], [ 0.95, 0.35 ], [ 1.2, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.9, 0.3 ], [ 1.4, 0.8 ], [ 2.2, 0.6 ], [ 4, 0 ] ],
			tailSide: [ [ 0.2, 0 ], [ 0.9, - 0.5 ], [ 1.4, 0.6 ], [ 1.9, - 0.6 ], [ 3.4, 0 ] ],
			wings: [ [ 0.3, 0 ], [ 1, 0.9 ], [ 2.2, 1 ], [ 3.6, 0 ] ],
		},
		feet: {
			fore: [ { off: [ 0.2, 0.75 ], ahead: [ [ 0.2, 0 ], [ 0.75, 0.06 ] ], up: [ [ 0.2, 0.04 ], [ 0.5, 0.16 ], [ 0.75, 0 ] ], aside: [ [ 0.2, 0 ], [ 0.75, 0.16 ] ], lands: [ 0.06, 0.18 ], quick: [ 0.16, 0.12 ] }, { off: [ 2.9, 3.6 ], up: [ [ 2.9, 0.03 ], [ 3.25, 0.12 ], [ 3.6, 0 ] ] } ],
			other: [ { off: [ 1.22, 1.52 ], ahead: [ [ 1.22, 0 ], [ 1.52, 0.1 ] ], up: [ [ 1.22, 0.05 ], [ 1.38, 0.2 ], [ 1.52, 0 ] ], aside: [ [ 1.22, 0 ], [ 1.52, 0.16 ] ], lands: [ 0.1, 0.18 ], quick: [ 0.1, 0.1 ] }, { off: [ 3.3, 3.95 ], up: [ [ 3.3, 0.03 ], [ 3.6, 0.12 ], [ 3.95, 0 ] ] } ],
		},
	},

	/** It lifts one fore foot before it and draws it in under its breast, its weight going back with it; what comes together lies under that foot, and it pushes it at him through the air, and leans after it. */
	palms: {
		phases: [ { does: 'gathers', lasts: 0.8 }, { does: 'gathers', lasts: 0.85 }, { does: 'strikes', lasts: 0.3 }, { does: 'follows', lasts: 0.65 }, { does: 'recovers', lasts: 0.8 } ],
		spell: { from: 'paw', goes: 'flies', forms: [ 0.5, 2 ] },
		hits: [ { at: 2.75, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.9, - 0.12 ], [ 1.95, - 0.26 ], [ 2.8, 0 ], [ 3.6, - 0.05 ], [ 5, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.9, 0.02 ], [ 1.95, 0 ], [ 2.8, 0.02 ], [ 3.7, - 0.08 ], [ 5, 0 ] ],
			rears: [ [ 0.1, 0 ], [ 0.95, 0.2 ], [ 1.95, 0.34 ], [ 2.8, 0.2 ], [ 3.3, 0.16 ], [ 4, 0 ] ],
			ahead: [ [ 0, 0 ], [ 0.9, - 0.12 ], [ 1.95, - 0.32 ], [ 2.8, 0.26 ], [ 3.5, 0.2 ], [ 5, 0 ] ],
			aside: [ [ 0, 0 ], [ 0.9, - 0.08 ], [ 2.8, - 0.04 ], [ 4, 0 ] ],
			arch: [ [ 0, 0 ], [ 1.95, 0.36 ], [ 2.8, - 0.3 ], [ 4, 0 ] ],
			twist: [ [ 0, 0 ], [ 1.95, 0.24 ], [ 2.8, - 0.26 ], [ 4, 0 ] ],
			roll: [ [ 0, 0 ], [ 1, - 0.08 ], [ 1.95, - 0.1 ], [ 2.8, 0.06 ], [ 4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, 0.1 ], [ 1.95, 0.22 ], [ 2.8, - 0.2 ], [ 3.6, 0 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 1.95, - 0.4 ], [ 2.8, 0.06 ], [ 5, 0 ] ],
			neckYaw: [ [ 0, 0 ], [ 1.95, 0.12 ], [ 2.8, - 0.1 ], [ 4, 0 ] ],
			jaw: [ [ 2, 0 ], [ 2.7, 0.7 ], [ 3.3, 0.5 ], [ 4, 0 ] ],
			ears: [ [ 0, 0 ], [ 1.9, 0.5 ], [ 2.8, 0.9 ], [ 4.4, 0 ] ],
			shakes: [ [ 1, 0 ], [ 1.95, 0.35 ], [ 2.5, 0 ] ],
			tail: [ [ 0, 0 ], [ 1.9, 0.6 ], [ 2.8, 0.2 ], [ 3.6, 0.4 ], [ 5, 0 ] ],
			wings: [ [ 0.4, 0 ], [ 1.9, 0.9 ], [ 3.6, 0.9 ], [ 4.8, 0 ] ],
		},
		feet: {
			fore: [ { off: [ 0.3, 4.3 ], ahead: [ [ 0.3, 0 ], [ 1, 0.42 ], [ 1.95, 0.24 ], [ 2.1, 0.24 ], [ 2.75, 0.74, 'hits' ], [ 3.4, 0.7 ], [ 4.3, 0.2 ] ], up: [ [ 0.3, 0.04 ], [ 1, 0.42 ], [ 1.95, 0.46 ], [ 2.75, 0.52 ], [ 3.3, 0.46 ], [ 4.3, 0 ] ], aside: [ [ 0.3, 0 ], [ 1.9, 0.08 ], [ 2.75, 0 ] ], lands: [ 0.16, 0.04 ], quick: [ 0.3, 0.2 ] } ],
			hindOther: [ { off: [ 2.05, 2.7 ], ahead: [ [ 2.05, 0 ], [ 2.7, 0.2 ] ], up: [ [ 2.05, 0.03 ], [ 2.4, 0.14 ], [ 2.7, 0 ] ], lands: [ 0.22, 0.05 ], quick: [ 0.12, 0.12 ] }, { off: [ 4.2, 4.9 ], up: [ [ 4.2, 0.03 ], [ 4.5, 0.1 ], [ 4.9, 0 ] ] } ],
		},
	},

	/** Three in a row, each with its whole neck: its head is drawn back and put forward at him, and his side of the air is full of them. */
	darts: {
		phases: [ { does: 'gathers', lasts: 0.85 }, { does: 'strikes', lasts: 1.35 }, { does: 'recovers', lasts: 0.9 } ],
		spell: { from: 'mouth', goes: 'flies', forms: [ 0.3, 0.95 ] },
		hits: [ { at: 1.15, by: 'spell' }, { at: 1.5, by: 'spell' }, { at: 1.85, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.9, - 0.14 ], [ 1.85, - 0.1 ], [ 3, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.9, - 0.06 ], [ 1.15, - 0.14 ], [ 1.32, - 0.06 ], [ 1.5, - 0.15 ], [ 1.67, - 0.05 ], [ 1.86, - 0.18 ], [ 3, 0 ] ],
			ahead: [ [ 0, 0 ], [ 0.95, - 0.2 ], [ 1.15, 0 ], [ 1.32, - 0.12 ], [ 1.5, 0.05 ], [ 1.67, - 0.1 ], [ 1.86, 0.14 ], [ 3, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.95, 0.35 ], [ 1.15, - 0.05 ], [ 1.32, 0.25 ], [ 1.5, - 0.05 ], [ 1.67, 0.25 ], [ 1.86, - 0.2 ], [ 3, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.95, 0.5 ], [ 1.16, - 0.4 ], [ 1.32, 0.3 ], [ 1.51, - 0.4 ], [ 1.67, 0.35 ], [ 1.87, - 0.5 ], [ 2.3, - 0.1 ], [ 3, 0 ] ],
			head: [ [ 0, 0 ], [ 0.95, - 0.4 ], [ 1.16, 0.2 ], [ 1.32, - 0.25 ], [ 1.51, 0.2 ], [ 1.67, - 0.25 ], [ 1.87, 0.25 ], [ 3, 0 ] ],
			neckYaw: [ [ 0.5, 0 ], [ 1.15, 0.28 ], [ 1.5, - 0.28 ], [ 1.85, 0 ], [ 3, 0 ] ],
			jaw: [ [ 0.5, 0 ], [ 0.95, 0.3 ], [ 1.15, 0.9 ], [ 1.32, 0.25 ], [ 1.5, 0.9 ], [ 1.67, 0.25 ], [ 1.85, 0.95 ], [ 2.3, 0.1 ], [ 2.8, 0 ] ],
			ears: [ [ 0, 0 ], [ 0.9, 0.6 ], [ 2, 0.8 ], [ 3, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.95, 0.5 ], [ 1.5, 0.7 ], [ 2, 0.5 ], [ 3, 0 ] ],
			wings: [ [ 0.3, 0 ], [ 1, 0.8 ], [ 2, 0.8 ], [ 2.9, 0 ] ],
		},
		feet: {
			fore: [ { off: [ 0.15, 0.65 ], ahead: [ [ 0.15, 0 ], [ 0.65, 0.14 ] ], up: [ [ 0.15, 0.04 ], [ 0.4, 0.14 ], [ 0.65, 0 ] ], aside: [ [ 0.15, 0 ], [ 0.65, 0.1 ] ], lands: [ 0.14, 0.1 ], quick: [ 0.16, 0.12 ] }, { off: [ 2.2, 2.85 ], up: [ [ 2.2, 0.03 ], [ 2.5, 0.12 ], [ 2.85, 0 ] ] } ],
		},
	},

	/** It turns its side to him, its tail drawn round the other way and its eyes back over its shoulder; and its tail comes round with all of its loins in it, and lets go. */
	whips: {
		phases: [ { does: 'gathers', lasts: 0.95 }, { does: 'strikes', lasts: 0.45 }, { does: 'follows', lasts: 0.6 }, { does: 'recovers', lasts: 0.95 } ],
		spell: { from: 'tail', goes: 'flies', forms: [ 0.3, 1.1 ] },
		hits: [ { at: 1.72, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.95, - 0.16 ], [ 1.7, 0.06 ], [ 2.5, - 0.06 ], [ 4, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.95, - 0.1 ], [ 1.7, - 0.22 ], [ 2.6, - 0.1 ], [ 4, 0 ] ],
			yaw: [ [ 0, 0 ], [ 0.95, 0.34 ], [ 1.72, - 0.5 ], [ 2.5, - 0.44 ], [ 4, 0 ] ],
			twist: [ [ 0, 0 ], [ 0.95, - 0.3 ], [ 1.72, 0.4 ], [ 2.6, 0.2 ], [ 4, 0 ] ],
			roll: [ [ 0, 0 ], [ 0.95, 0.1 ], [ 1.72, - 0.14 ], [ 3, 0 ] ],
			neckYaw: [ [ 0, 0 ], [ 0.95, - 0.1 ], [ 1.72, 0.55 ], [ 2.5, 0.5 ], [ 4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.95, - 0.2 ], [ 1.72, 0.1 ], [ 2.6, 0.2 ], [ 4, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.95, 1.2 ], [ 1.45, 1.5 ], [ 1.75, 1.15 ], [ 2.5, 1 ], [ 4, 0 ] ],
			tailSide: [ [ 0, 0 ], [ 0.95, - 1.1 ], [ 1.1, - 1.2 ], [ 1.72, 1.5, 'hits' ], [ 2.4, 1.1 ], [ 4, 0 ] ],
			jaw: [ [ 0.9, 0 ], [ 1.6, 0.5 ], [ 2.4, 0.3 ], [ 3, 0 ] ],
			ears: [ [ 0, 0 ], [ 0.9, 0.6 ], [ 2.2, 0.8 ], [ 3.6, 0 ] ],
			wings: [ [ 0.3, 0 ], [ 1, 0.7 ], [ 2.4, 0.8 ], [ 3.6, 0 ] ],
		},
		feet: {
			fore: [ { off: [ 0.15, 0.7 ], up: [ [ 0.15, 0.04 ], [ 0.45, 0.16 ], [ 0.7, 0 ] ], aside: [ [ 0.15, 0 ], [ 0.7, 0.16 ] ], lands: [ 0, 0.18 ], quick: [ 0.14, 0.12 ] }, { off: [ 3, 3.6 ], up: [ [ 3, 0.03 ], [ 3.3, 0.12 ], [ 3.6, 0 ] ] } ],
			hindOther: [ { off: [ 1.05, 1.5 ], up: [ [ 1.05, 0.04 ], [ 1.3, 0.18 ], [ 1.5, 0 ] ], aside: [ [ 1.05, 0 ], [ 1.5, 0.2 ] ], lands: [ 0, 0.24 ], quick: [ 0.1, 0.1 ] }, { off: [ 3.3, 3.95 ], up: [ [ 3.3, 0.03 ], [ 3.6, 0.12 ], [ 3.95, 0 ] ] } ],
			hind: [ { off: [ 0.5, 1 ], up: [ [ 0.5, 0.03 ], [ 0.75, 0.12 ], [ 1, 0 ] ], aside: [ [ 0.5, 0 ], [ 1, 0.1 ] ], lands: [ 0, 0.12 ] }, { off: [ 2.7, 3.25 ], up: [ [ 2.7, 0.03 ], [ 3, 0.12 ], [ 3.25, 0 ] ] } ],
		},
	},

	/** It draws itself together where it stands, and then is as large as it can be: what it has about it now keeps off what comes. */
	wards: {
		phases: [ { does: 'gathers', lasts: 0.35 }, { does: 'follows', lasts: 1.35 }, { does: 'recovers', lasts: 0.6 } ],
		spell: { from: 'body', goes: 'wards', forms: [ 0, 1.15 ], till: 2.1 },
		hits: [ { at: 1.1, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, anyway: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.85, - 0.24 ], [ 1.3, - 0.1 ], [ 1.9, - 0.12 ], [ 3, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.8, - 0.26 ], [ 1.25, 0.04 ], [ 1.9, 0 ], [ 3, 0 ] ],
			ahead: [ [ 0, 0 ], [ 0.9, - 0.1 ], [ 1.3, 0.04 ], [ 1.9, - 0.08 ], [ 3, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.85, 0.45 ], [ 1.3, 0.14 ], [ 2, 0.2 ], [ 3, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.8, - 0.34 ], [ 1.3, 0.4 ], [ 1.9, 0.34 ], [ 3, 0 ] ],
			head: [ [ 0, 0 ], [ 0.8, - 0.5 ], [ 1.3, - 0.4 ], [ 1.9, - 0.36 ], [ 3, 0 ] ],
			ears: [ [ 0, 0 ], [ 0.8, 0.9 ], [ 2, 0.8 ], [ 3, 0 ] ],
			shakes: [ [ 0.8, 0 ], [ 1.2, 0.5 ], [ 1.9, 0.4 ], [ 2.3, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.8, 0.2 ], [ 1.3, 1.2 ], [ 2, 1.1 ], [ 3, 0 ] ],
			wings: [ [ 0.2, 0 ], [ 0.9, 0.3 ], [ 1.3, 1 ], [ 2, 1 ], [ 3, 0 ] ],
		},
		feet: {
			fore: [ { off: [ 0.1, 0.95 ], up: [ [ 0.1, 0.04 ], [ 0.5, 0.2 ], [ 0.95, 0 ] ], ahead: [ [ 0.1, 0 ], [ 0.95, 0.1 ] ], aside: [ [ 0.1, 0 ], [ 0.95, 0.1 ] ], lands: [ 0.1, 0.12 ], quick: [ 0.12, 0.1 ] } ],
			other: [ { off: [ 0.9, 1.3 ], up: [ [ 0.9, 0.04 ], [ 1.1, 0.16 ], [ 1.3, 0 ] ], aside: [ [ 0.9, 0 ], [ 1.3, 0.1 ] ], lands: [ 0.04, 0.12 ], quick: [ 0.12, 0.1 ] } ],
		},
	},

	/** It leans to a side, and glides off there a hand's breadth over the ground without one step, its face to him. */
	slips: {
		phases: [ { does: 'gathers', lasts: 0.2 }, { does: 'follows', lasts: 0.75 }, { does: 'recovers', lasts: 0.45 } ],
		hits: [], far: [ 0, 1 ], flows: true, sided: true, anyway: true,
		sidles: 2.6, steps: [ 0.5, 2.1 ],
		lifts: [ [ 0.2, 0 ], [ 1.1, 0.24 ], [ 1.6, 0.22 ], [ 2.3, 0 ] ],
		parts: {
			hips: [ [ 0, 0 ], [ 0.6, - 0.14 ], [ 1.2, 0 ], [ 2.2, 0 ], [ 2.5, - 0.1 ], [ 3, 0 ] ],
			chest: [ [ 0, 0 ], [ 0.6, - 0.18 ], [ 1.2, 0 ], [ 2.2, 0 ], [ 2.5, - 0.14 ], [ 3, 0 ] ],
			roll: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 1.5, - 0.16 ], [ 2.1, 0.16 ], [ 3, 0 ] ],
			yaw: [ [ 0, 0 ], [ 1, 0.24 ], [ 2, - 0.1 ], [ 3, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.2 ], [ 1.8, 0.1 ], [ 3, 0 ] ],
			neckYaw: [ [ 0, 0 ], [ 1, - 0.3 ], [ 2, 0.1 ], [ 3, 0 ] ],
			ears: [ [ 0, 0 ], [ 0.8, 0.8 ], [ 2, 0.6 ], [ 3, 0 ] ],
			tail: [ [ 0, 0 ], [ 1, 0.4 ], [ 2, 0.5 ], [ 3, 0 ] ],
			tailSide: [ [ 0, 0 ], [ 1, - 0.9 ], [ 2, 0.3 ], [ 3, 0 ] ],
		},
	},

} as const satisfies Record<string, Move>;

/** For what has wings and two legs: in the air, where it hangs upright before him; one that stands goes up for it first. */
export const FROM_WINGS = {

	/** It draws itself upright, and its wings go up over it as slowly as they can, its head bowed between them; there it is still; and then they come down and forward, and its breast after them: what has come together between them goes from it, twice. */
	hallows: {
		phases: [ { does: 'gathers', lasts: 0.8, goes: 'holds' }, { does: 'gathers', lasts: 1.5, goes: 'holds' }, { does: 'strikes', lasts: 1.15, goes: 'holds' }, { does: 'follows', lasts: 0.6, goes: 'holds' }, { does: 'recovers', lasts: 0.9, goes: 'holds' } ],
		spell: { from: 'wings', goes: 'flies', forms: [ 0.7, 2 ] },
		hits: [ { at: 2.28, by: 'spell' }, { at: 2.8, by: 'spell' } ],
		far: [ 0, 12 ], over: 0.7, flows: true, sided: true,
		drives: { up: [ [ 0, 0 ], [ 1, 0.25 ], [ 2, 0.75 ], [ 2.3, 0.6 ], [ 2.55, 0.85 ], [ 2.85, 0.7 ], [ 4, 0.7 ], [ 5, 0.5 ] ], ahead: [ [ 0, 0 ], [ 1, - 0.15 ], [ 2, - 0.45 ], [ 2.3, - 0.1 ], [ 2.55, - 0.25 ], [ 2.85, 0.1 ], [ 4, - 0.1 ], [ 5, - 0.1 ] ] },
		parts: {
			wings: [ [ 0, 0 ], [ 0.6, 1 ], [ 4, 1 ], [ 5, 0 ] ],
			beats: [ [ 0, 0.2 ], [ 0.5, 0.7 ], [ 0.95, - 0.2 ], [ 1.2, - 1 ], [ 1.98, - 1 ], [ 2.06, 1.5 ], [ 2.9, 1.5 ], [ 3.3, 0.6 ], [ 5, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, 0.7 ], [ 2, 1.05 ], [ 2.28, 0.1 ], [ 2.55, 0.75 ], [ 2.82, 0.05 ], [ 3.5, 0.45 ], [ 5, 0 ] ],
			coils: [ [ 0, 0 ], [ 1, 0.3 ], [ 2, 0.75 ], [ 2.28, 0 ], [ 2.55, 0.4 ], [ 2.82, 0 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, 0.3 ], [ 2, - 0.1 ], [ 2.28, - 0.45 ], [ 2.55, 0 ], [ 2.82, - 0.45 ], [ 3.6, 0.1 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.2 ], [ 2, - 0.7 ], [ 2.28, 0.1 ], [ 2.55, - 0.2 ], [ 2.82, 0.1 ], [ 5, 0 ] ],
			legs: [ [ 0.1, 0 ], [ 1, 0.5 ], [ 2, 0.35 ], [ 3.4, 0.5 ], [ 5, 0 ] ],
			tail: [ [ 0, 0 ], [ 1, - 0.2 ], [ 2, - 0.45 ], [ 2.35, 0.45 ], [ 2.6, - 0.1 ], [ 2.9, 0.45 ], [ 4, 0 ] ],
			shakes: [ [ 1.3, 0 ], [ 2, 0.4 ], [ 2.25, 0 ] ],
		},
	},

	/** Its neck is drawn into a bow over its breast as its breast fills; then that goes out at him, and it takes it slowly from one side to the other, and all of it leans after. */
	rakes: {
		phases: [ { does: 'gathers', lasts: 0.7, goes: 'holds' }, { does: 'gathers', lasts: 1.05, goes: 'holds' }, { does: 'strikes', lasts: 0.45, goes: 'holds' }, { does: 'follows', lasts: 1.55, goes: 'holds' }, { does: 'recovers', lasts: 0.9, goes: 'holds' } ],
		spell: { from: 'mouth', goes: 'streams', forms: [ 0.5, 2.1 ], till: 3.8 },
		hits: [ { at: 2.5, by: 'spell' } ],
		far: [ 0, 12 ], over: 1, flows: true, sided: true,
		drives: { up: [ [ 0, 0 ], [ 2, 0.6 ], [ 2.6, 0.45 ], [ 5, 0.4 ] ], ahead: [ [ 0, 0 ], [ 2, - 0.35 ], [ 2.6, 0 ], [ 3.8, - 0.35 ], [ 5, - 0.35 ] ], aside: [ [ 2, 0 ], [ 2.7, - 0.15 ], [ 3.8, 0.25 ], [ 5, 0.1 ] ] },
		parts: {
			wings: [ [ 0, 0 ], [ 0.7, 1 ], [ 4, 1 ], [ 5, 0 ] ],
			beats: [ [ 0, 0.2 ], [ 0.8, 0.5 ], [ 1.6, 0.35 ], [ 2.5, 0.7 ], [ 3.8, 0.7 ], [ 5, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, 0.5 ], [ 1.95, 0.9 ], [ 2.5, 0 ], [ 3.8, 0.06 ], [ 5, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.9, 0.5 ], [ 1.95, 1 ], [ 2.5, 0 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, 0.35 ], [ 1.95, 0.5 ], [ 2.5, - 0.45 ], [ 3.8, - 0.38 ], [ 4.5, 0.1 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 1.95, - 0.25 ], [ 2.5, - 0.05 ], [ 3.8, 0 ], [ 5, 0 ] ],
			neckYaw: [ [ 1.3, 0 ], [ 2.45, 0.6 ], [ 3.8, - 0.6 ], [ 4.7, 0 ] ],
			yaw: [ [ 1.3, 0 ], [ 2.6, 0.2 ], [ 3.9, - 0.2 ], [ 4.9, 0 ] ],
			roll: [ [ 1.3, 0 ], [ 2.5, - 0.2 ], [ 3.8, 0.2 ], [ 4.8, 0 ] ],
			legs: [ [ 0.1, 0 ], [ 1, 0.45 ], [ 3.8, 0.35 ], [ 5, 0 ] ],
			tail: [ [ 0, 0 ], [ 1.95, - 0.4 ], [ 2.6, 0.3 ], [ 3.9, 0.2 ], [ 5, 0 ] ],
			tailSide: [ [ 1.3, 0 ], [ 2.6, - 0.3 ], [ 3.9, 0.3 ], [ 5, 0 ] ],
			shakes: [ [ 2.3, 0 ], [ 2.6, 0.5 ], [ 3.7, 0.4 ], [ 4, 0 ] ],
		},
	},

	/** Upright, its wings as wide as they go, it turns about where it hangs, slowly and then not, its tail drawn out round it; as it comes to face him all its feathers let go of what they have gathered. */
	plumes: {
		phases: [ { does: 'gathers', lasts: 0.7, goes: 'holds' }, { does: 'gathers', lasts: 1.9, goes: 'holds' }, { does: 'strikes', lasts: 0.3, goes: 'holds' }, { does: 'follows', lasts: 0.8, goes: 'holds' }, { does: 'recovers', lasts: 0.9, goes: 'holds' } ],
		spell: { from: 'wings', goes: 'spreads', forms: [ 0.5, 2 ] },
		hits: [ { at: 2.6, by: 'spell' } ],
		far: [ 0, 12 ], over: 0.9, flows: true, sided: true,
		spins: [ [ 0.5, 0 ], [ 2.4, 1 ] ],
		drives: { up: [ [ 0, 0 ], [ 0.9, 0.1 ], [ 2, 1 ], [ 2.7, 1.1 ], [ 5, 0.7 ] ] },
		parts: {
			wings: [ [ 0, 0 ], [ 0.7, 1 ], [ 4, 1 ], [ 5, 0 ] ],
			beats: [ [ 0, 0.3 ], [ 0.7, 0.5 ], [ 1.4, 0.3 ], [ 1.9, - 0.9 ], [ 2.5, - 0.9 ], [ 2.62, 1.2 ], [ 3.5, 0.7 ], [ 5, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, 0.9 ], [ 1.9, 1.15 ], [ 2.6, 0.55 ], [ 3.3, 0.6 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, 0.1 ], [ 1.9, 0.4 ], [ 2.6, - 0.35 ], [ 3.5, - 0.1 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 1.9, 0.1 ], [ 2.6, - 0.2 ], [ 5, 0 ] ],
			legs: [ [ 0.1, 0 ], [ 0.9, 0.4 ], [ 3, 0.3 ], [ 5, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 1.9, - 0.15 ], [ 2.6, 0.6 ], [ 3.6, 0.3 ], [ 5, 0 ] ],
			tailSide: [ [ 0.5, 0 ], [ 1.5, - 0.55 ], [ 2.5, 0.25 ], [ 3.6, 0 ] ],
			shakes: [ [ 1.5, 0 ], [ 2, 0.35 ], [ 2.5, 0 ] ],
		},
	},

	/** It bows deep, and all of it opens upward from there, its wings wide and its throat to the sky: what it cries for comes down from there. */
	storm: {
		phases: [ { does: 'gathers', lasts: 0.85, goes: 'holds' }, { does: 'gathers', lasts: 1.55, goes: 'holds' }, { does: 'strikes', lasts: 0.6, goes: 'holds' }, { does: 'follows', lasts: 0.9, goes: 'holds' }, { does: 'recovers', lasts: 0.9, goes: 'holds' } ],
		spell: { from: 'sky', goes: 'falls', forms: [ 1, 2.4 ] },
		hits: [ { at: 2.5, by: 'spell' }, { at: 3.3, by: 'spell' } ],
		far: [ 0, 12 ], over: 0.8, flows: true, sided: true,
		drives: { up: [ [ 0, 0 ], [ 0.9, - 0.2 ], [ 2, 0.8 ], [ 2.5, 0.6 ], [ 3.3, 0.7 ], [ 5, 0.5 ] ], ahead: [ [ 0, 0 ], [ 0.9, 0.1 ], [ 2, - 0.3 ], [ 2.6, 0 ], [ 5, - 0.1 ] ] },
		parts: {
			wings: [ [ 0, 0 ], [ 0.8, 0.5 ], [ 1.4, 1 ], [ 4, 1 ], [ 5, 0 ] ],
			beats: [ [ 0, 0.3 ], [ 0.9, 0.5 ], [ 1.3, 0.8 ], [ 1.7, - 0.8 ], [ 2.3, - 0.8 ], [ 2.5, 1.3 ], [ 3.4, 0.8 ], [ 5, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, - 0.35 ], [ 1.9, 1.1 ], [ 2.3, 1.15 ], [ 2.6, 0.3 ], [ 3.3, 0.7 ], [ 5, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.9, 0.6 ], [ 1.8, 0 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.5 ], [ 1.9, 0.4 ], [ 2.3, 0.45 ], [ 2.58, - 0.45 ], [ 3.3, 0.35 ], [ 4, 0.2 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.5 ], [ 1.9, 0.5 ], [ 2.3, 0.5 ], [ 2.58, - 0.1 ], [ 3.3, 0.45 ], [ 5, 0 ] ],
			legs: [ [ 0.1, 0 ], [ 1, 0.5 ], [ 2, 0.3 ], [ 3.4, 0.4 ], [ 5, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.9, 0.3 ], [ 2, - 0.5 ], [ 2.6, 0.5 ], [ 3.4, - 0.1 ], [ 5, 0 ] ],
			shakes: [ [ 1.4, 0 ], [ 1.9, 0.9 ], [ 2.3, 0.8 ], [ 2.7, 0.2 ], [ 3.3, 0.8 ], [ 3.8, 0 ] ],
		},
	},

	/** It hangs upright with its breast out and its wings only just beating, its neck swaying from note to note, and what it sings goes out to all sides. */
	sings: {
		phases: [ { does: 'gathers', lasts: 0.7, goes: 'holds' }, { does: 'gathers', lasts: 1.2, goes: 'holds' }, { does: 'strikes', lasts: 2, goes: 'holds' }, { does: 'recovers', lasts: 1.1, goes: 'holds' } ],
		spell: { from: 'body', goes: 'spreads', forms: [ 0.6, 2 ], till: 2.95 },
		hits: [ { at: 2.06, by: 'spell' }, { at: 2.46, by: 'spell' }, { at: 2.86, by: 'spell' } ],
		far: [ 0, 12 ], over: 0.6, flows: true, sided: true,
		drives: { up: [ [ 0, 0 ], [ 1, 0.2 ], [ 2, 0.55 ], [ 2.4, 0.45 ], [ 2.8, 0.6 ], [ 4, 0.4 ] ], aside: [ [ 1.4, 0 ], [ 2.06, 0.1 ], [ 2.46, - 0.1 ], [ 2.86, 0.1 ], [ 4, 0 ] ] },
		parts: {
			wings: [ [ 0, 0 ], [ 0.7, 1 ], [ 3, 1 ], [ 4, 0 ] ],
			beats: [ [ 0, 0.2 ], [ 0.8, 0.5 ], [ 3, 0.4 ], [ 4, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, 0.6 ], [ 2, 1 ], [ 2.9, 0.9 ], [ 4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.35 ], [ 2, 0.35 ], [ 2.25, 0.05 ], [ 2.46, 0.38 ], [ 2.66, 0.05 ], [ 2.86, 0.4 ], [ 4, 0 ] ],
			neckYaw: [ [ 1.2, 0 ], [ 2.06, 0.5 ], [ 2.46, - 0.5 ], [ 2.86, 0.4 ], [ 3.6, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.45 ], [ 2, 0.3 ], [ 2.25, - 0.1 ], [ 2.46, 0.3 ], [ 2.66, - 0.1 ], [ 2.86, 0.35 ], [ 4, 0 ] ],
			roll: [ [ 1.3, 0 ], [ 2.06, 0.16 ], [ 2.46, - 0.16 ], [ 2.86, 0.12 ], [ 3.7, 0 ] ],
			legs: [ [ 0.1, 0 ], [ 1, 0.45 ], [ 3, 0.35 ], [ 4, 0 ] ],
			tail: [ [ 0, 0 ], [ 1, - 0.25 ], [ 2, 0.15 ], [ 3, 0.3 ], [ 4, 0 ] ],
			tailSide: [ [ 1.3, 0 ], [ 2.06, - 0.3 ], [ 2.46, 0.3 ], [ 2.86, - 0.25 ], [ 3.8, 0 ] ],
			shakes: [ [ 1.95, 0 ], [ 2.06, 0.7 ], [ 2.25, 0.2 ], [ 2.46, 0.7 ], [ 2.66, 0.2 ], [ 2.86, 0.7 ], [ 3.2, 0 ] ],
		},
	},

	/** Its wings close before its breast round what comes together there, its head over that; they are flung open, and it goes from between them. */
	pearl: {
		phases: [ { does: 'gathers', lasts: 0.75, goes: 'holds' }, { does: 'gathers', lasts: 1.2, goes: 'holds' }, { does: 'strikes', lasts: 0.36, goes: 'holds' }, { does: 'follows', lasts: 0.8, goes: 'holds' }, { does: 'recovers', lasts: 0.8, goes: 'holds' } ],
		spell: { from: 'breast', goes: 'flies', forms: [ 0.7, 2.1 ] },
		hits: [ { at: 2.75, by: 'spell' } ],
		far: [ 0, 12 ], over: 0.7, flows: true, sided: true,
		drives: { up: [ [ 0, 0 ], [ 0.9, 0.35 ], [ 2, 0.3 ], [ 2.8, 0.6 ], [ 5, 0.5 ] ], ahead: [ [ 0, 0 ], [ 2, - 0.3 ], [ 2.75, 0.15 ], [ 3.6, - 0.4 ], [ 5, - 0.4 ] ] },
		parts: {
			wings: [ [ 0, 0 ], [ 0.5, 1 ], [ 1.2, 0.5 ], [ 1.9, - 0.45 ], [ 2.1, - 0.45 ], [ 2.75, 1, 'hits' ], [ 4, 1 ], [ 5, 0 ] ],
			beats: [ [ 0, 0.3 ], [ 0.5, 0.9 ], [ 1.1, 1 ], [ 2, 0.3 ], [ 2.75, 1 ], [ 3.6, 0.8 ], [ 5, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, 0.85 ], [ 2, 0.65 ], [ 2.75, 1.05 ], [ 3.4, 0.9 ], [ 5, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.9, 0.3 ], [ 2, 0.95 ], [ 2.75, 0 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, 0.3 ], [ 2, - 0.35 ], [ 2.75, 0.4 ], [ 3.4, 0.3 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 2, - 0.75 ], [ 2.75, 0.1 ], [ 3.6, 0 ], [ 5, 0 ] ],
			legs: [ [ 0.1, 0 ], [ 0.9, 0.5 ], [ 2, 0.75 ], [ 2.8, 0.3 ], [ 5, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 2, - 0.6 ], [ 2.8, 0.5 ], [ 3.6, 0.2 ], [ 5, 0 ] ],
			shakes: [ [ 1, 0 ], [ 2, 0.6 ], [ 2.5, 0.2 ], [ 2.8, 0 ] ],
		},
	},

	/** It lies over on one wing and cuts the air with the other, and then the other way: from each stroke goes an edge as long as the wing. */
	brushes: {
		phases: [ { does: 'gathers', lasts: 0.85, goes: 'holds' }, { does: 'strikes', lasts: 1.3, goes: 'holds' }, { does: 'follows', lasts: 0.4, goes: 'holds' }, { does: 'recovers', lasts: 0.8, goes: 'holds' } ],
		spell: { from: 'wings', goes: 'flies', forms: [ 0.3, 1 ] },
		hits: [ { at: 1.28, by: 'spell' }, { at: 1.86, by: 'spell' } ],
		far: [ 0, 12 ], over: 0.5, flows: true, sided: true,
		drives: { aside: [ [ 0, 0 ], [ 0.95, 0.3 ], [ 1.3, - 0.35 ], [ 1.58, - 0.55 ], [ 1.9, 0.25 ], [ 4, 0 ] ], up: [ [ 0, 0 ], [ 0.95, 0.35 ], [ 1.3, 0.1 ], [ 1.58, 0.35 ], [ 1.9, 0.1 ], [ 4, 0.2 ] ] },
		parts: {
			wings: [ [ 0, 0 ], [ 0.6, 1 ], [ 3, 1 ], [ 4, 0 ] ],
			beats: [ [ 0, 0.2 ], [ 0.5, - 0.9 ], [ 1.02, - 0.9 ], [ 1.1, 1.5 ], [ 2, 1.5 ], [ 2.6, 0.5 ], [ 4, 0 ] ],
			roll: [ [ 0, 0 ], [ 0.95, 0.85 ], [ 1.3, - 0.55 ], [ 1.56, - 0.9 ], [ 1.88, 0.55 ], [ 2.6, 0.1 ], [ 4, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.95, 0.75 ], [ 1.3, 0.3 ], [ 1.58, 0.7 ], [ 1.88, 0.25 ], [ 4, 0 ] ],
			yaw: [ [ 0, 0 ], [ 0.95, 0.35 ], [ 1.3, - 0.3 ], [ 1.56, - 0.35 ], [ 1.88, 0.3 ], [ 3.4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.95, 0.3 ], [ 1.3, - 0.3 ], [ 1.58, 0.2 ], [ 1.88, - 0.35 ], [ 4, 0 ] ],
			neckYaw: [ [ 0, 0 ], [ 0.95, - 0.3 ], [ 1.3, 0.25 ], [ 1.56, 0.3 ], [ 1.88, - 0.25 ], [ 3.4, 0 ] ],
			legs: [ [ 0.1, 0 ], [ 1, 0.5 ], [ 3, 0.3 ], [ 4, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.95, - 0.3 ], [ 1.35, 0.3 ], [ 1.58, - 0.2 ], [ 1.95, 0.4 ], [ 4, 0 ] ],
			tailSide: [ [ 0, 0 ], [ 1, - 0.4 ], [ 1.4, 0.5 ], [ 1.95, - 0.4 ], [ 3.4, 0 ] ],
		},
	},

	/** Its neck is drawn into a bow, and shot at him three times, and each time something has left its bill. */
	darts: {
		phases: [ { does: 'gathers', lasts: 0.85, goes: 'holds' }, { does: 'strikes', lasts: 1.35, goes: 'holds' }, { does: 'recovers', lasts: 0.8, goes: 'holds' } ],
		spell: { from: 'mouth', goes: 'flies', forms: [ 0.3, 0.95 ] },
		hits: [ { at: 1.15, by: 'spell' }, { at: 1.5, by: 'spell' }, { at: 1.85, by: 'spell' } ],
		far: [ 0, 12 ], over: 0.5, flows: true, sided: true,
		drives: { ahead: [ [ 0, 0 ], [ 0.95, - 0.2 ], [ 1.15, - 0.05 ], [ 1.32, - 0.2 ], [ 1.5, - 0.05 ], [ 1.67, - 0.25 ], [ 1.86, 0.05 ], [ 3, - 0.2 ] ], up: [ [ 0, 0 ], [ 1, 0.35 ], [ 3, 0.3 ] ] },
		parts: {
			wings: [ [ 0, 0 ], [ 0.7, 1 ], [ 2, 1 ], [ 3, 0 ] ],
			beats: [ [ 0, 0.3 ], [ 0.9, 0.8 ], [ 2, 0.9 ], [ 3, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.95, 0.8 ], [ 1.15, 0.5 ], [ 1.32, 0.75 ], [ 1.5, 0.5 ], [ 1.67, 0.8 ], [ 1.86, 0.35 ], [ 3, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.95, 1 ], [ 1.15, - 0.1 ], [ 1.32, 0.8 ], [ 1.5, - 0.1 ], [ 1.67, 0.9 ], [ 1.86, - 0.1 ], [ 3, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.95, 0.3 ], [ 1.15, - 0.5 ], [ 1.32, 0.15 ], [ 1.5, - 0.5 ], [ 1.67, 0.2 ], [ 1.86, - 0.6 ], [ 3, 0 ] ],
			neckYaw: [ [ 0.5, 0 ], [ 1.15, 0.3 ], [ 1.5, - 0.3 ], [ 1.85, 0 ] ],
			head: [ [ 0, 0 ], [ 0.95, - 0.25 ], [ 1.15, 0.05 ], [ 1.32, - 0.2 ], [ 1.5, 0.05 ], [ 1.67, - 0.2 ], [ 1.86, 0.05 ], [ 3, 0 ] ],
			legs: [ [ 0.1, 0 ], [ 0.9, 0.55 ], [ 2, 0.4 ], [ 3, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.95, - 0.35 ], [ 1.9, 0.2 ], [ 3, 0 ] ],
		},
	},

	/** Its wings come before it as a cloak does, and its head is behind them; then it holds them wide. */
	wards: {
		phases: [ { does: 'gathers', lasts: 0.35, goes: 'stays' }, { does: 'follows', lasts: 1.35, goes: 'stays' }, { does: 'recovers', lasts: 0.6, goes: 'stays' } ],
		spell: { from: 'body', goes: 'wards', forms: [ 0, 1.15 ], till: 2.1 },
		hits: [ { at: 1.1, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, anyway: true, sided: true, stands: true,
		parts: {
			wings: [ [ 0, 0 ], [ 0.5, 0.8 ], [ 0.95, - 0.5 ], [ 1.3, - 0.5 ], [ 1.7, 1 ], [ 2.1, 1 ], [ 3, 0 ] ],
			beats: [ [ 0, 0.4 ], [ 0.9, 0.8 ], [ 1.4, 0.4 ], [ 2, 0.9 ], [ 3, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, 0.75 ], [ 1.9, 0.9 ], [ 3, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.95, 0.9 ], [ 1.4, 0.8 ], [ 2, 0.2 ], [ 3, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.95, - 0.3 ], [ 1.4, - 0.2 ], [ 2, 0.3 ], [ 3, 0 ] ],
			head: [ [ 0, 0 ], [ 0.95, - 0.5 ], [ 2, - 0.2 ], [ 3, 0 ] ],
			legs: [ [ 0, 0 ], [ 0.9, 0.7 ], [ 2, 0.4 ], [ 3, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.95, - 0.5 ], [ 2, 0.3 ], [ 3, 0 ] ],
		},
	},

	/** It leans over on one wing, and is not there any more. */
	slips: {
		phases: [ { does: 'gathers', lasts: 0.18, goes: 'stays' }, { does: 'follows', lasts: 0.75, goes: 'stays' }, { does: 'recovers', lasts: 0.5, goes: 'stays' } ],
		hits: [], far: [ 0, 1 ], flows: true, sided: true, anyway: true,
		drives: { aside: [ [ 0, 0 ], [ 0.9, - 0.1 ], [ 2, 2.5 ], [ 3, 2.7 ] ], up: [ [ 0, 0 ], [ 1.4, - 0.1 ], [ 2, 0.3 ], [ 3, 0.3 ] ] },
		parts: {
			roll: [ [ 0, 0 ], [ 0.9, - 0.5 ], [ 1.4, - 0.9 ], [ 2, 0.25 ], [ 3, 0 ] ],
			wings: [ [ 0, 0 ], [ 0.8, 1 ], [ 2.2, 1 ], [ 3, 0 ] ],
			beats: [ [ 0, 0 ], [ 0.4, - 0.8 ], [ 0.9, - 0.8 ], [ 1.1, 1.2 ], [ 2, 0.8 ], [ 3, 0 ] ],
			rears: [ [ 0, 0 ], [ 1, 0.4 ], [ 2, 0.5 ], [ 3, 0 ] ],
			neckYaw: [ [ 0, 0 ], [ 1.1, - 0.4 ], [ 2, 0.1 ], [ 3, 0 ] ],
			tailSide: [ [ 0, 0 ], [ 1.2, - 0.5 ], [ 2.1, 0.4 ], [ 3, 0 ] ],
		},
	},

} as const satisfies Record<string, Move>;

/** For what goes through the air or the water in bends: a dragon, and a fish, whose body does less of the same. */
export const FROM_BENDS = {

	/** Its front is laid in a bend about what comes together before its jaws, closer and closer; then it is out of that bend, and it is flung. */
	pearl: {
		phases: [ { does: 'gathers', lasts: 0.9, goes: 'holds' }, { does: 'gathers', lasts: 1.3, goes: 'holds' }, { does: 'strikes', lasts: 0.38, goes: 'holds' }, { does: 'follows', lasts: 0.8, goes: 'holds' }, { does: 'recovers', lasts: 1, goes: 'holds' } ],
		spell: { from: 'mouth', goes: 'flies', forms: [ 0.6, 2.05 ] },
		hits: [ { at: 2.78, by: 'spell' } ],
		far: [ 0, 12 ], over: 0.6, flows: true, sided: true, faces: 0.8,
		drives: { ahead: [ [ 0, 0 ], [ 2, - 0.5 ], [ 2.8, 0.35 ], [ 4, 0 ], [ 5, 0 ] ], up: [ [ 0, 0 ], [ 2, 0.35 ], [ 2.8, 0.15 ], [ 5, 0.2 ] ] },
		parts: {
			coils: [ [ 0, 0 ], [ 0.9, 0.7 ], [ 2, 1.3 ], [ 2.8, - 0.1 ], [ 3.6, 0.1 ], [ 5, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, 0.6 ], [ 2, 1.1 ], [ 2.8, 0.15 ], [ 3.8, 0.35 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.25 ], [ 2, - 0.6 ], [ 2.8, - 0.05 ], [ 3.6, 0.2 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.2 ], [ 2, - 0.35 ], [ 2.75, 0.3 ], [ 3.6, 0.1 ], [ 5, 0 ] ],
			headRoll: [ [ 0.5, 0 ], [ 1.9, 0.3 ], [ 2.8, - 0.1 ], [ 4, 0 ] ],
			jaw: [ [ 0.3, 0 ], [ 1, 0.4 ], [ 2, 0.6 ], [ 2.7, 0.95 ], [ 3.3, 0.7 ], [ 4.2, 0 ] ],
			legs: [ [ 0, 0 ], [ 0.9, 0.7 ], [ 2, 1 ], [ 2.8, - 0.2 ], [ 4, 0.2 ], [ 5, 0 ] ],
			tail: [ [ 0.3, 0 ], [ 2, 0.35 ], [ 2.9, - 0.2 ], [ 4, 0 ] ],
			lash: [ [ 0.4, 0 ], [ 2, - 0.5 ], [ 2.9, 0.5 ], [ 4, 0 ] ],
			shakes: [ [ 1, 0 ], [ 2, 0.6 ], [ 2.5, 0.3 ], [ 2.9, 0 ] ],
			beats: [ [ 0, 0.3 ], [ 1.9, 0.1 ], [ 2.7, 0.9 ], [ 4, 0.3 ], [ 5, 0 ] ],
			wings: [ [ 0, 0 ], [ 0.9, 1 ], [ 4, 1 ], [ 5, 0 ] ],
		},
	},

	/** It goes round in a ring of its own, faster and faster, until there is a wind in that; comes out of it with its face to him, and gives him all of it in one breath. */
	rings: {
		phases: [ { does: 'gathers', lasts: 2.9, goes: 'loops', fast: 1, climbs: 0.12 }, { does: 'gathers', lasts: 0.55, goes: 'holds' }, { does: 'strikes', lasts: 0.4, goes: 'holds' }, { does: 'follows', lasts: 1.2, goes: 'holds' }, { does: 'recovers', lasts: 1, goes: 'holds' } ],
		spell: { from: 'mouth', goes: 'streams', forms: [ 0.3, 1.9 ], till: 3.9 },
		hits: [ { at: 2.5, by: 'spell' } ],
		far: [ 0, 14 ], over: 0.9, flows: true, sided: true, faces: 1,
		parts: {
			roll: [ [ 0, 0 ], [ 0.4, 0.6 ], [ 0.85, 0.6 ], [ 1.3, 0 ] ],
			rears: [ [ 0.9, 0 ], [ 1.9, 0.9 ], [ 2.5, 0.35 ], [ 3.8, 0.4 ], [ 5, 0 ] ],
			coils: [ [ 0.9, 0 ], [ 1.9, 0.6 ], [ 2.5, 0 ], [ 5, 0 ] ],
			neck: [ [ 0.9, 0 ], [ 1.9, 0.1 ], [ 2.5, - 0.4 ], [ 3.8, - 0.35 ], [ 5, 0 ] ],
			head: [ [ 0.9, 0 ], [ 1.9, 0.2 ], [ 2.5, - 0.05 ], [ 5, 0 ] ],
			neckYaw: [ [ 1.6, 0 ], [ 2.5, 0.25 ], [ 3.8, - 0.25 ], [ 4.6, 0 ] ],
			jaw: [ [ 0.3, 0 ], [ 0.9, 0.3 ], [ 1.9, 0.3 ], [ 2.4, 0.9 ], [ 3.8, 0.8 ], [ 4.4, 0 ] ],
			legs: [ [ 0, 0 ], [ 0.5, - 0.2 ], [ 1.9, 0.7 ], [ 3.8, 0.5 ], [ 5, 0 ] ],
			shakes: [ [ 2.3, 0 ], [ 2.6, 0.8 ], [ 3.7, 0.6 ], [ 4, 0 ] ],
			beats: [ [ 0, 0.5 ], [ 0.9, 1 ], [ 2, 0.3 ], [ 2.5, 0.8 ], [ 5, 0 ] ],
			tail: [ [ 1.6, 0 ], [ 2.6, 0.4 ], [ 3.9, 0.2 ], [ 5, 0 ] ],
		},
	},

	/** It rises with its head high, lays it over to one side, and draws what it breathes over all before it to the other; the bend of that goes down through its body after its head. */
	rakes: {
		phases: [ { does: 'gathers', lasts: 1.15, goes: 'holds' }, { does: 'strikes', lasts: 0.6, goes: 'holds' }, { does: 'follows', lasts: 1.6, goes: 'holds' }, { does: 'recovers', lasts: 1, goes: 'holds' } ],
		spell: { from: 'mouth', goes: 'streams', forms: [ 0.2, 1.1 ], till: 3.05 },
		hits: [ { at: 1.55, by: 'spell' } ],
		far: [ 0, 12 ], over: 1, flows: true, sided: true, faces: 0.9,
		drives: { ahead: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 1.7, 0 ], [ 3, - 0.3 ], [ 4, - 0.2 ] ], aside: [ [ 1, 0 ], [ 1.7, - 0.25 ], [ 3, 0.35 ], [ 4, 0.1 ] ] },
		parts: {
			rears: [ [ 0, 0 ], [ 0.9, 1.15 ], [ 1.6, 0.65 ], [ 2.9, 0.6 ], [ 3.3, 0.8 ], [ 4, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.9, 0.5 ], [ 1.6, 0 ], [ 4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, 0.35 ], [ 1.6, - 0.7 ], [ 2.8, - 0.65 ], [ 3.2, 0.1 ], [ 4, 0 ] ],
			neckYaw: [ [ 0.4, 0 ], [ 1.05, 0.35 ], [ 1.6, 0.7 ], [ 2.95, - 0.7 ], [ 4, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, 0.25 ], [ 1.6, - 0.05 ], [ 2.8, 0 ], [ 3.2, 0.3 ], [ 4, 0 ] ],
			headRoll: [ [ 0.6, 0 ], [ 1.5, 0.25 ], [ 2.9, - 0.25 ], [ 3.8, 0 ] ],
			jaw: [ [ 0.1, 0 ], [ 0.9, 0.3 ], [ 1.5, 0.9 ], [ 2.9, 0.8 ], [ 3.4, 0.1 ], [ 3.9, 0 ] ],
			shakes: [ [ 1.3, 0 ], [ 1.7, 0.7 ], [ 2.9, 0.5 ], [ 3.2, 0 ] ],
			legs: [ [ 0, 0 ], [ 0.9, 0.7 ], [ 1.7, 0.3 ], [ 3, 0.5 ], [ 4, 0 ] ],
			lash: [ [ 0.6, 0 ], [ 1.7, - 0.45 ], [ 3, 0.45 ], [ 4, 0 ] ],
			beats: [ [ 0, 0.3 ], [ 1, 0.2 ], [ 1.7, 0.7 ], [ 3, 0.5 ], [ 4, 0 ] ],
		},
	},

	/** It rears out of its own bends, its head thrown back to the sky, and calls; and each time it casts its head down it is answered. */
	storm: {
		phases: [ { does: 'gathers', lasts: 0.75, goes: 'holds' }, { does: 'gathers', lasts: 1.6, goes: 'holds' }, { does: 'strikes', lasts: 1.5, goes: 'holds' }, { does: 'follows', lasts: 0.5, goes: 'holds' }, { does: 'recovers', lasts: 1, goes: 'holds' } ],
		spell: { from: 'sky', goes: 'falls', forms: [ 0.9, 2.1 ] },
		hits: [ { at: 2.2, by: 'spell' }, { at: 2.55, by: 'spell' }, { at: 2.9, by: 'spell' } ],
		far: [ 0, 14 ], over: 1, flows: true, sided: true, faces: 1,
		drives: { up: [ [ 0, 0 ], [ 0.9, - 0.2 ], [ 2, 0.9 ], [ 3, 0.6 ], [ 5, 0.5 ] ], ahead: [ [ 0, 0 ], [ 2, - 0.3 ], [ 3, 0 ], [ 5, 0 ] ] },
		parts: {
			rears: [ [ 0, 0 ], [ 0.9, - 0.25 ], [ 1.8, 1.3 ], [ 2, 1.3 ], [ 2.2, 0.6 ], [ 2.38, 1.05 ], [ 2.55, 0.5 ], [ 2.72, 1.05 ], [ 2.92, 0.35 ], [ 3.6, 0.7 ], [ 5, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.9, 0.6 ], [ 1.9, 0.15 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.4 ], [ 1.8, 0.2 ], [ 2, 0.2 ], [ 2.2, - 0.5 ], [ 2.38, 0.05 ], [ 2.55, - 0.5 ], [ 2.72, 0.05 ], [ 2.92, - 0.6 ], [ 3.6, 0.1 ], [ 5, 0 ] ],
			neckYaw: [ [ 1.9, 0 ], [ 2.2, 0.4 ], [ 2.55, - 0.4 ], [ 2.92, 0.15 ], [ 4, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 1.8, 0.45 ], [ 2, 0.45 ], [ 2.25, - 0.15 ], [ 2.4, 0.2 ], [ 2.58, - 0.15 ], [ 2.75, 0.2 ], [ 2.95, - 0.2 ], [ 3.6, 0.1 ], [ 5, 0 ] ],
			jaw: [ [ 0.9, 0 ], [ 1.5, 0.7 ], [ 2, 0.85 ], [ 3, 0.7 ], [ 3.8, 0 ] ],
			shakes: [ [ 1.2, 0 ], [ 1.6, 0.9 ], [ 2, 0.6 ], [ 3, 0.5 ], [ 3.5, 0 ] ],
			legs: [ [ 0, 0 ], [ 0.9, 0.3 ], [ 1.9, 1 ], [ 3, 0.5 ], [ 5, 0 ] ],
			tail: [ [ 0.5, 0 ], [ 1.9, 0.4 ], [ 3, - 0.1 ], [ 5, 0 ] ],
			beats: [ [ 0, 0.3 ], [ 1.9, 0.5 ], [ 2.2, 1 ], [ 3, 0.8 ], [ 5, 0 ] ],
		},
	},

	/** It turns itself about, and what comes together at the end of its body is flung from there as from a sling. */
	flings: {
		phases: [ { does: 'gathers', lasts: 0.8, goes: 'holds' }, { does: 'gathers', lasts: 1, goes: 'holds' }, { does: 'strikes', lasts: 0.5, goes: 'holds' }, { does: 'follows', lasts: 0.7, goes: 'holds' }, { does: 'recovers', lasts: 1, goes: 'holds' } ],
		spell: { from: 'tail', goes: 'flies', forms: [ 0.5, 2 ] },
		hits: [ { at: 2.85, by: 'spell' } ],
		far: [ 0, 12 ], over: 0.5, flows: true, sided: true, faces: 1,
		drives: { ahead: [ [ 0, 0 ], [ 2, 0.3 ], [ 2.9, - 0.2 ], [ 5, 0 ] ], up: [ [ 0, 0 ], [ 2, - 0.2 ], [ 2.9, 0.3 ], [ 5, 0.1 ] ] },
		parts: {
			lash: [ [ 0, 0 ], [ 0.9, - 0.8 ], [ 2, - 1.3 ], [ 2.8, 2, 'hits' ], [ 3.5, 1.6 ], [ 5, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.9, 0.5 ], [ 2, 0.8 ], [ 2.8, 0.3 ], [ 5, 0 ] ],
			roll: [ [ 0, 0 ], [ 2, 0.5 ], [ 2.9, - 0.6 ], [ 4.4, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, 0.4 ], [ 2, 0.5 ], [ 2.9, 0.1 ], [ 3.8, 0.4 ], [ 5, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.9, 0.3 ], [ 2, 0.6 ], [ 2.9, - 0.3 ], [ 4, 0 ] ],
			neckYaw: [ [ 0, 0 ], [ 2, 0.3 ], [ 2.9, - 0.2 ], [ 4, 0 ] ],
			jaw: [ [ 1, 0 ], [ 2.4, 0.5 ], [ 3.4, 0.3 ], [ 4, 0 ] ],
			shakes: [ [ 1, 0 ], [ 2, 0.3 ], [ 2.5, 0 ] ],
			beats: [ [ 0, 0.3 ], [ 2, 0.3 ], [ 2.8, 1 ], [ 5, 0 ] ],
		},
	},

	/** Its front is laid back in a bend and shot at him three times, now from here and now from there. */
	darts: {
		phases: [ { does: 'gathers', lasts: 0.95, goes: 'holds' }, { does: 'strikes', lasts: 1.6, goes: 'holds' }, { does: 'recovers', lasts: 0.9, goes: 'holds' } ],
		spell: { from: 'mouth', goes: 'flies', forms: [ 0.3, 0.95 ] },
		hits: [ { at: 1.15, by: 'spell' }, { at: 1.5, by: 'spell' }, { at: 1.85, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true, faces: 0.8, over: 0.5,
		parts: {
			rears: [ [ 0, 0 ], [ 0.95, 1.1 ], [ 1.16, 0.55 ], [ 1.33, 0.95 ], [ 1.51, 0.5 ], [ 1.68, 1 ], [ 1.87, 0.4 ], [ 2.3, 0.5 ], [ 3, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.95, 0.85 ], [ 1.16, - 0.05 ], [ 1.33, 0.7 ], [ 1.51, - 0.05 ], [ 1.68, 0.8 ], [ 1.87, - 0.1 ], [ 3, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.95, - 0.15 ], [ 1.16, - 0.45 ], [ 1.33, - 0.1 ], [ 1.51, - 0.45 ], [ 1.68, - 0.1 ], [ 1.87, - 0.4 ], [ 3, 0 ] ],
			neckYaw: [ [ 0.5, 0 ], [ 1.15, 0.34 ], [ 1.5, - 0.34 ], [ 1.85, 0.05 ], [ 3, 0 ] ],
			head: [ [ 0, 0 ], [ 0.95, - 0.15 ], [ 1.16, 0.2 ], [ 1.33, - 0.1 ], [ 1.51, 0.2 ], [ 1.68, - 0.1 ], [ 1.87, 0.2 ], [ 3, 0 ] ],
			jaw: [ [ 0.5, 0 ], [ 0.95, 0.3 ], [ 1.15, 0.9 ], [ 1.33, 0.25 ], [ 1.5, 0.9 ], [ 1.68, 0.25 ], [ 1.85, 0.95 ], [ 2.4, 0 ] ],
			lash: [ [ 0.4, 0 ], [ 1, 0.35 ], [ 1.33, - 0.35 ], [ 1.68, 0.35 ], [ 2.1, - 0.2 ], [ 3, 0 ] ],
			legs: [ [ 0, 0 ], [ 0.95, 0.8 ], [ 1.9, 0.3 ], [ 3, 0 ] ],
			beats: [ [ 0, 0.3 ], [ 1, 0.3 ], [ 1.9, 0.8 ], [ 3, 0 ] ],
		},
	},

	/** It draws its bends in about itself, and lies behind them. */
	wards: {
		phases: [ { does: 'gathers', lasts: 0.4, goes: 'stays' }, { does: 'follows', lasts: 1.4, goes: 'stays' }, { does: 'recovers', lasts: 0.7, goes: 'stays' } ],
		spell: { from: 'body', goes: 'wards', forms: [ 0, 1.15 ], till: 2.1 },
		hits: [ { at: 1.1, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, anyway: true, sided: true,
		parts: {
			coils: [ [ 0, 0 ], [ 0.95, 1.3 ], [ 2, 1.2 ], [ 3, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.95, 0.7 ], [ 2, 0.9 ], [ 3, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.95, - 0.4 ], [ 2, - 0.3 ], [ 3, 0 ] ],
			head: [ [ 0, 0 ], [ 0.95, - 0.3 ], [ 2, - 0.1 ], [ 3, 0 ] ],
			lash: [ [ 0, 0 ], [ 1, 1.2 ], [ 2, 1.3 ], [ 3, 0 ] ],
			roll: [ [ 0, 0 ], [ 1, 0.4 ], [ 2, 0.2 ], [ 3, 0 ] ],
			legs: [ [ 0, 0 ], [ 0.9, 0.9 ], [ 2, 0.8 ], [ 3, 0 ] ],
			beats: [ [ 0, 0.4 ], [ 1, 0.9 ], [ 2, 0.5 ], [ 3, 0 ] ],
		},
	},

	/** It rolls over to a side, and the whole length of it pours after. */
	slips: {
		phases: [ { does: 'gathers', lasts: 0.2, goes: 'stays' }, { does: 'follows', lasts: 0.8, goes: 'stays' }, { does: 'recovers', lasts: 0.55, goes: 'stays' } ],
		hits: [], far: [ 0, 1 ], flows: true, sided: true, anyway: true,
		drives: { aside: [ [ 0, 0 ], [ 0.9, - 0.05 ], [ 2, 1.7 ], [ 3, 1.9 ] ], up: [ [ 0, 0 ], [ 1.5, 0.3 ], [ 3, 0.2 ] ] },
		parts: {
			roll: [ [ 0, 0 ], [ 0.9, - 0.6 ], [ 1.5, - 1 ], [ 2.2, 0.2 ], [ 3, 0 ] ],
			neckYaw: [ [ 0, 0 ], [ 1, 0.5 ], [ 1.8, - 0.3 ], [ 3, 0 ] ],
			coils: [ [ 0, 0 ], [ 1.2, 0.5 ], [ 2, - 0.2 ], [ 3, 0 ] ],
			lash: [ [ 0, 0 ], [ 1, - 0.4 ], [ 1.9, 0.5 ], [ 3, 0 ] ],
			beats: [ [ 0, 0.4 ], [ 1.2, 1 ], [ 2, 0.5 ], [ 3, 0 ] ],
		},
	},

} as const satisfies Record<string, Move>;

/** For what goes on its belly: it has only its front to rear, and the more of that. */
export const FROM_BELLY = {

	/** It rises and sways, wider each time, with its eyes on him, until what has come together before its mouth is as large as its head; and throws that. */
	pearl: {
		phases: [ { does: 'gathers', lasts: 0.8 }, { does: 'gathers', lasts: 1.7 }, { does: 'strikes', lasts: 0.32 }, { does: 'follows', lasts: 0.7 }, { does: 'recovers', lasts: 1 } ],
		spell: { from: 'mouth', goes: 'flies', forms: [ 0.7, 2.05 ] },
		hits: [ { at: 2.8, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true, faces: 0.8,
		parts: {
			rears: [ [ 0, 0 ], [ 0.9, 1.05 ], [ 1.95, 1.25 ], [ 2.8, 0.6 ], [ 3.5, 0.8 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.2 ], [ 1.95, 0.1 ], [ 2.8, - 0.6 ], [ 3.5, - 0.3 ], [ 5, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.9, 0.3 ], [ 1.95, 0.85 ], [ 2.8, - 0.05 ], [ 5, 0 ] ],
			neckYaw: [ [ 0.5, 0 ], [ 0.95, 0.25 ], [ 1.3, - 0.4 ], [ 1.65, 0.5 ], [ 2, - 0.2 ], [ 2.8, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.15 ], [ 1.95, - 0.3 ], [ 2.75, 0.2 ], [ 5, 0 ] ],
			headRoll: [ [ 0.5, 0 ], [ 0.95, - 0.2 ], [ 1.3, 0.25 ], [ 1.65, - 0.25 ], [ 2.2, 0 ] ],
			jaw: [ [ 0.6, 0 ], [ 1.9, 0.45 ], [ 2.7, 0.95 ], [ 3.3, 0.6 ], [ 4, 0 ] ],
			lash: [ [ 0.6, 0 ], [ 1.3, 0.35 ], [ 1.65, - 0.35 ], [ 2.1, 0.3 ], [ 2.9, - 0.3 ], [ 4, 0 ] ],
			shakes: [ [ 1.3, 0 ], [ 2, 0.5 ], [ 2.8, 0 ] ],
			wings: [ [ 0.2, 0 ], [ 0.9, 1 ], [ 3.6, 1 ], [ 4.8, 0 ] ],
			beats: [ [ 0.6, 0 ], [ 1.9, 0.4 ], [ 2.8, 0.9 ], [ 3.8, 0 ] ],
		},
	},

	/** From up there it bows its head to one side, and breathes over the ground to the other. */
	rakes: {
		phases: [ { does: 'gathers', lasts: 1.2 }, { does: 'strikes', lasts: 0.6 }, { does: 'follows', lasts: 1.6 }, { does: 'recovers', lasts: 1 } ],
		spell: { from: 'mouth', goes: 'streams', forms: [ 0.3, 1.1 ], till: 3.05 },
		hits: [ { at: 1.55, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true, faces: 0.9,
		parts: {
			rears: [ [ 0, 0 ], [ 0.95, 1.25 ], [ 1.6, 0.95 ], [ 2.9, 0.9 ], [ 3.3, 1.05 ], [ 4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.95, 0.15 ], [ 1.6, - 0.85 ], [ 2.8, - 0.8 ], [ 3.3, - 0.2 ], [ 4, 0 ] ],
			neckYaw: [ [ 0.4, 0 ], [ 1.1, 0.4 ], [ 1.6, 0.75 ], [ 2.95, - 0.75 ], [ 4, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.95, 0.4 ], [ 1.6, 0 ], [ 4, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, 0.25 ], [ 1.6, 0.05 ], [ 3.2, 0.25 ], [ 4, 0 ] ],
			jaw: [ [ 0.2, 0 ], [ 0.9, 0.25 ], [ 1.5, 0.9 ], [ 2.9, 0.8 ], [ 3.4, 0 ] ],
			shakes: [ [ 1.3, 0 ], [ 1.7, 0.7 ], [ 2.9, 0.5 ], [ 3.2, 0 ] ],
			lash: [ [ 0.8, 0 ], [ 1.7, - 0.35 ], [ 2.9, 0.35 ], [ 4, 0 ] ],
			wings: [ [ 0.2, 0 ], [ 0.9, 1 ], [ 3, 1 ], [ 3.9, 0 ] ],
		},
	},

	/** It goes up as high as it can, its mouth to the sky, and trembles there; and bows, twice. */
	storm: {
		phases: [ { does: 'gathers', lasts: 0.9 }, { does: 'gathers', lasts: 1.5 }, { does: 'strikes', lasts: 1 }, { does: 'follows', lasts: 0.4 }, { does: 'recovers', lasts: 1 } ],
		spell: { from: 'sky', goes: 'falls', forms: [ 0.9, 2.1 ] },
		hits: [ { at: 2.3, by: 'spell' }, { at: 2.85, by: 'spell' } ],
		far: [ 0, 14 ], flows: true, sided: true, faces: 1,
		parts: {
			rears: [ [ 0, 0 ], [ 0.9, 1 ], [ 1.8, 1.45 ], [ 2, 1.45 ], [ 2.3, 0.85 ], [ 2.55, 1.2 ], [ 2.88, 0.75 ], [ 3.6, 0.9 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.5 ], [ 1.8, 0.1 ], [ 2, 0.1 ], [ 2.3, - 0.7 ], [ 2.55, - 0.15 ], [ 2.88, - 0.75 ], [ 3.6, - 0.3 ], [ 5, 0 ] ],
			neckYaw: [ [ 1, 0 ], [ 1.5, 0.15 ], [ 2, - 0.1 ], [ 2.3, 0.35 ], [ 2.88, - 0.35 ], [ 4, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.2 ], [ 1.8, 0.55 ], [ 2, 0.5 ], [ 2.35, 0 ], [ 2.55, 0.25 ], [ 2.9, 0 ], [ 5, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.9, 0.5 ], [ 1.8, 0.1 ], [ 5, 0 ] ],
			jaw: [ [ 0.9, 0 ], [ 1.6, 0.85 ], [ 3, 0.7 ], [ 3.8, 0 ] ],
			shakes: [ [ 1.2, 0 ], [ 1.7, 0.9 ], [ 2.1, 0.5 ], [ 3, 0.4 ], [ 3.5, 0 ] ],
			lash: [ [ 1, 0 ], [ 1.5, 0.4 ], [ 2, - 0.4 ], [ 2.4, 0.4 ], [ 3, - 0.2 ], [ 4, 0 ] ],
			wings: [ [ 0.3, 0 ], [ 1, 1 ], [ 3.6, 1 ], [ 4.8, 0 ] ],
			beats: [ [ 1, 0 ], [ 1.6, 0.7 ], [ 3, 0.7 ], [ 3.8, 0 ] ],
		},
	},

	/** Its end rises and its front sinks; its end comes down, and the ground before him opens as its head comes up again. */
	quakes: {
		phases: [ { does: 'gathers', lasts: 0.8 }, { does: 'gathers', lasts: 1.2 }, { does: 'strikes', lasts: 0.35 }, { does: 'follows', lasts: 1.1 }, { does: 'recovers', lasts: 1 } ],
		spell: { from: 'feet', goes: 'springs', forms: [ 0.6, 2 ], till: 4 },
		hits: [ { at: 2.8, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true, faces: 0.9,
		parts: {
			rears: [ [ 0, 0 ], [ 0.9, 1.1 ], [ 2, 1.35 ], [ 2.8, 0.1, 'hits' ], [ 3.1, 0.1 ], [ 3.9, 1.1 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.2 ], [ 2, - 0.1 ], [ 2.8, - 0.25, 'hits' ], [ 3.9, - 0.1 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 2, - 0.5 ], [ 2.8, 0 ], [ 3.9, 0.3 ], [ 5, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.9, 0.3 ], [ 2, 0.6 ], [ 2.8, 0 ], [ 3.9, 0.3 ], [ 5, 0 ] ],
			lash: [ [ 0.3, 0 ], [ 1.9, 0.9 ], [ 2.8, - 0.6, 'hits' ], [ 4, 0 ] ],
			jaw: [ [ 1.5, 0 ], [ 2.7, 0.6 ], [ 3.8, 0.8 ], [ 4.4, 0 ] ],
			shakes: [ [ 1.2, 0 ], [ 2, 0.5 ], [ 2.84, 1 ], [ 3.3, 0.2 ], [ 3.9, 0.5 ], [ 4.4, 0 ] ],
			wings: [ [ 0.3, 0 ], [ 1, 1 ], [ 3.8, 1 ], [ 4.8, 0 ] ],
		},
	},

	/** Its front is laid back in a bend and shot at him three times, now from here and now from there. */
	darts: {
		phases: [ { does: 'gathers', lasts: 0.95 }, { does: 'strikes', lasts: 1.6 }, { does: 'recovers', lasts: 0.9 } ],
		spell: { from: 'mouth', goes: 'flies', forms: [ 0.3, 0.95 ] },
		hits: [ { at: 1.15, by: 'spell' }, { at: 1.5, by: 'spell' }, { at: 1.85, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true, faces: 0.8,
		parts: {
			rears: [ [ 0, 0 ], [ 0.95, 1.1 ], [ 1.16, 0.55 ], [ 1.33, 0.95 ], [ 1.51, 0.5 ], [ 1.68, 1 ], [ 1.87, 0.4 ], [ 2.3, 0.5 ], [ 3, 0 ] ],
			coils: [ [ 0, 0 ], [ 0.95, 0.85 ], [ 1.16, - 0.05 ], [ 1.33, 0.7 ], [ 1.51, - 0.05 ], [ 1.68, 0.8 ], [ 1.87, - 0.1 ], [ 3, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.95, - 0.15 ], [ 1.16, - 0.45 ], [ 1.33, - 0.1 ], [ 1.51, - 0.45 ], [ 1.68, - 0.1 ], [ 1.87, - 0.4 ], [ 3, 0 ] ],
			neckYaw: [ [ 0.5, 0 ], [ 1.15, 0.34 ], [ 1.5, - 0.34 ], [ 1.85, 0.05 ], [ 3, 0 ] ],
			head: [ [ 0, 0 ], [ 0.95, - 0.15 ], [ 1.16, 0.2 ], [ 1.33, - 0.1 ], [ 1.51, 0.2 ], [ 1.68, - 0.1 ], [ 1.87, 0.2 ], [ 3, 0 ] ],
			jaw: [ [ 0.5, 0 ], [ 0.95, 0.3 ], [ 1.15, 0.9 ], [ 1.33, 0.25 ], [ 1.5, 0.9 ], [ 1.68, 0.25 ], [ 1.85, 0.95 ], [ 2.4, 0 ] ],
			lash: [ [ 0.4, 0 ], [ 1, 0.35 ], [ 1.33, - 0.35 ], [ 1.68, 0.35 ], [ 2.1, - 0.2 ], [ 3, 0 ] ],
			wings: [ [ 0.2, 0 ], [ 0.9, 1 ], [ 2, 1 ], [ 3, 0 ] ],
		},
	},

	/** It lays itself about itself, its head low and behind that. */
	wards: {
		phases: [ { does: 'gathers', lasts: 0.4 }, { does: 'follows', lasts: 1.4 }, { does: 'recovers', lasts: 0.7 } ],
		spell: { from: 'body', goes: 'wards', forms: [ 0, 1.15 ], till: 2.1 },
		hits: [ { at: 1.1, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, anyway: true, sided: true,
		parts: {
			coils: [ [ 0, 0 ], [ 0.95, 1.2 ], [ 2, 1.1 ], [ 3, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.95, 0.45 ], [ 2, 0.65 ], [ 3, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.95, - 0.3 ], [ 2, - 0.3 ], [ 3, 0 ] ],
			lash: [ [ 0, 0 ], [ 1, 1.1 ], [ 2, 1.2 ], [ 3, 0 ] ],
			jaw: [ [ 0.8, 0 ], [ 1.3, 0.4 ], [ 2, 0.3 ], [ 2.5, 0 ] ],
			wings: [ [ 0, 0 ], [ 0.9, 1 ], [ 2, 1 ], [ 3, 0 ] ],
		},
	},

} as const satisfies Record<string, Move>;

/** For the one on a single leg. */
export const FROM_ONE_LEG = {

	/** It sinks, goes up straight with its throat to the sky, holds that, and bellows; it is answered as it bows. */
	storm: {
		phases: [ { does: 'gathers', lasts: 0.8 }, { does: 'gathers', lasts: 1.5 }, { does: 'strikes', lasts: 0.95 }, { does: 'follows', lasts: 0.4 }, { does: 'recovers', lasts: 0.9 } ],
		spell: { from: 'sky', goes: 'falls', forms: [ 0.9, 2.1 ] },
		hits: [ { at: 2.3, by: 'spell' }, { at: 2.85, by: 'spell' } ],
		far: [ 0, 14 ], flows: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.9, - 0.36 ], [ 1.7, 0.04 ], [ 2, 0.03 ], [ 2.3, - 0.2 ], [ 2.55, 0 ], [ 2.88, - 0.26 ], [ 3.6, - 0.08 ], [ 5, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, - 0.4 ], [ 1.7, 0.7 ], [ 2, 0.72 ], [ 2.3, - 0.2 ], [ 2.55, 0.35 ], [ 2.88, - 0.3 ], [ 3.6, 0.1 ], [ 5, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.9, 0.5 ], [ 1.8, - 0.4 ], [ 2.3, 0.3 ], [ 2.55, - 0.1 ], [ 2.88, 0.35 ], [ 5, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.6 ], [ 1.7, 0.55 ], [ 2, 0.55 ], [ 2.3, - 0.4 ], [ 2.55, 0.25 ], [ 2.88, - 0.5 ], [ 3.6, 0.1 ], [ 5, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 1.7, 0.45 ], [ 2, 0.45 ], [ 2.35, 0.1 ], [ 2.9, 0.1 ], [ 5, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 1.8, 0.9 ], [ 2.4, - 0.1 ], [ 2.6, 0.6 ], [ 3, - 0.1 ], [ 5, 0 ] ],
			shakes: [ [ 1.3, 0 ], [ 1.7, 1.5 ], [ 2, 1 ], [ 2.4, 0.4 ], [ 2.9, 1 ], [ 3.4, 0 ] ],
		},
	},

	/** It goes up with its leg drawn in under it, and all its weight comes down with what it has drawn together there. */
	quakes: {
		phases: [ { does: 'gathers', lasts: 1.1 }, { does: 'strikes', lasts: 0.75 }, { does: 'follows', lasts: 1 }, { does: 'recovers', lasts: 0.8 } ],
		spell: { from: 'feet', goes: 'springs', forms: [ 0.2, 1.8 ], till: 2.9 },
		hits: [ { at: 2, by: 'spell' } ],
		far: [ 0, 12 ],
		leaps: { phase: 1, steep: 1.5, high: 1.5, far: 0.3, press: 0.14, gives: 0.14 },
		parts: {
			hips: [ [ 0, 0 ], [ 0.85, - 0.45 ], [ 1.05, 0.03, 'hits' ], [ 1.8, 0 ], [ 2.25, - 0.36, 'leaves' ], [ 2.8, - 0.12 ], [ 4, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.85, - 0.45 ], [ 1.15, 0.6 ], [ 1.7, 0.4 ], [ 2.1, - 0.5, 'hits' ], [ 2.8, 0.35 ], [ 4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.85, - 0.5 ], [ 1.2, 0.5 ], [ 1.8, 0.35 ], [ 2.15, - 0.6, 'hits' ], [ 2.8, 0.45 ], [ 4, 0 ] ],
			head: [ [ 0, 0 ], [ 1.4, - 0.2 ], [ 2.2, 0.2 ], [ 2.8, 0.35 ], [ 4, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.85, 0.5 ], [ 1.2, - 0.4 ], [ 2.2, 0.45 ], [ 2.9, - 0.2 ], [ 4, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.85, - 0.3 ], [ 1.4, 0.9 ], [ 2.3, - 0.4 ], [ 2.9, 0.5 ], [ 4, 0 ] ],
			shakes: [ [ 0.3, 0 ], [ 0.9, 0.4 ], [ 1.98, 0.2 ], [ 2.1, 1.2 ], [ 2.8, 0 ] ],
		},
	},

	/** It lowers its head to him, and its voice goes out from there over all the ground before it. */
	rakes: {
		phases: [ { does: 'gathers', lasts: 1.1 }, { does: 'strikes', lasts: 0.5 }, { does: 'follows', lasts: 1.4 }, { does: 'recovers', lasts: 0.9 } ],
		spell: { from: 'mouth', goes: 'spreads', forms: [ 0.3, 1.1 ], till: 2.8 },
		hits: [ { at: 1.6, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, sided: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.9, 0.02 ], [ 1.6, - 0.3 ], [ 2.8, - 0.26 ], [ 4, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, 0.5 ], [ 1.6, - 0.4 ], [ 2.8, - 0.3 ], [ 3.3, 0.1 ], [ 4, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, 0.5 ], [ 1.6, - 0.45 ], [ 2.8, - 0.4 ], [ 3.3, 0.15 ], [ 4, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, 0.2 ], [ 1.6, 0.15 ], [ 2.8, 0.1 ], [ 4, 0 ] ],
			neckYaw: [ [ 0.7, 0 ], [ 1.6, 0.5 ], [ 2.85, - 0.5 ], [ 3.8, 0 ] ],
			arch: [ [ 0, 0 ], [ 0.9, - 0.3 ], [ 1.6, 0.4 ], [ 2.8, 0.3 ], [ 4, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.9, 0.3 ], [ 1.7, 1 ], [ 2.8, 0.7 ], [ 4, 0 ] ],
			tailSide: [ [ 1, 0 ], [ 1.7, - 0.4 ], [ 2.8, 0.4 ], [ 4, 0 ] ],
			shakes: [ [ 1.3, 0 ], [ 1.7, 1.4 ], [ 2.7, 1 ], [ 3.1, 0 ] ],
		},
	},

	/** It sinks on its leg with its brow to what comes. */
	wards: {
		phases: [ { does: 'gathers', lasts: 0.35 }, { does: 'follows', lasts: 1.35 }, { does: 'recovers', lasts: 0.6 } ],
		spell: { from: 'body', goes: 'wards', forms: [ 0, 1.15 ], till: 2.1 },
		hits: [ { at: 1.1, by: 'spell' } ],
		far: [ 0, 12 ], flows: true, anyway: true,
		parts: {
			hips: [ [ 0, 0 ], [ 0.9, - 0.36 ], [ 1.4, - 0.1 ], [ 2, - 0.14 ], [ 3, 0 ] ],
			rears: [ [ 0, 0 ], [ 0.9, - 0.35 ], [ 1.4, 0.25 ], [ 2, 0.2 ], [ 3, 0 ] ],
			neck: [ [ 0, 0 ], [ 0.9, - 0.4 ], [ 1.4, 0.3 ], [ 2, 0.25 ], [ 3, 0 ] ],
			head: [ [ 0, 0 ], [ 0.9, - 0.5 ], [ 1.4, - 0.3 ], [ 2, - 0.3 ], [ 3, 0 ] ],
			tail: [ [ 0, 0 ], [ 0.9, 0.2 ], [ 1.4, 1 ], [ 2, 0.9 ], [ 3, 0 ] ],
			shakes: [ [ 0.9, 0 ], [ 1.3, 0.8 ], [ 2, 0.6 ], [ 2.4, 0 ] ],
		},
	},

} as const satisfies Record<string, Move>;
