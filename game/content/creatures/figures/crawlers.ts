// Frogs, lizards, newts: what goes on four legs that stand out from its sides, each a scan of its own.
import type { Leather, Triple } from '../../../../packages/render/creatures.ts';
import type { Crawler } from '../Figure.ts';
import { STUFFS } from '../Coats.ts';

const WET = ( skin: Triple, lid: Triple, wet = 0.7 ): Record<string, Leather> => ( { skin: { colour: skin, rough: 0.42, grain: [ 1, 2.2 ], wet }, lid: { colour: lid, rough: 0.3, wet }, mouth: { colour: [ 0.42, 0.16, 0.14 ], rough: 0.4, wet: 0.7 } } );

export const CRAWLERS: readonly Crawler[] = [
	// The forest green tree frog ( Zhangixalus arboreus ): leaf green with a few dark specks, white beneath, its eye orange with a level slit.
	{
		name: 'tree-frog', thick: 0.032, body: { parts: { body: 'treefrog' } }, links: { trunk: [ 'pelvis', 'loin', 'chest' ], neck: 1 },
		flesh: { tones: { leaf: [ 0.055, 0.17, 0.028 ], moss: [ 0.03, 0.1, 0.02 ], lime: [ 0.16, 0.3, 0.06 ], cream: [ 0.62, 0.58, 0.42 ], brown: [ 0.07, 0.04, 0.02 ], rose: [ 0.42, 0.24, 0.13 ] }, paint: [
			{ tones: { leaf: 1 } }, { tones: { moss: 1 }, where: { high: [ 0.3, 1 ], soft: 0.4, ragged: 0.35, grain: 0.12 }, share: 0.6 }, { tones: { lime: 1 }, where: { high: [ - 0.4, 0.2 ], soft: 0.3, ragged: 0.2 }, share: 0.6 }, { tones: { cream: 1 }, where: { on: [ 'trunk', 'neck', 'head' ], high: [ - 1, - 0.42 ], soft: 0.12, ragged: 0.03 } }, { tones: { rose: 1 }, where: { on: [ 'fore', 'hind' ], along: [ 0.76, 1 ], soft: 0.1 }, share: 0.8 },
			{ tones: { brown: 1 }, where: { on: [ 'trunk', 'hind' ], high: [ 0.1, 1 ], soft: 0.1 }, spots: { apart: 40, size: 0.26, uneven: 0.9 } },
		] },
		eyes: { iris: [ 0.4, 0.16, 0.03 ], inner: [ 0.62, 0.36, 0.08 ], broad: 0.98, pupil: [ 0.74, 0.34 ], white: [ 0.1, 0.05, 0.02 ], threads: 1.2 }, hide: WET( [ 0.055, 0.17, 0.028 ], [ 0.07, 0.17, 0.035 ], 0.55 ),
	},
	// A fire-bellied newt's colours on a salamander: black above, a flank of orange blotches, a flame along the underside.
	{
		name: 'salamander', thick: 0.026, body: { parts: { body: 'salamander' } }, links: { trunk: [ 'pelvis', 'loin', 'spine2', 'back', 'chest' ], neck: 2 },
		flesh: { tones: { black: [ 0.018, 0.017, 0.019 ], brown: [ 0.07, 0.045, 0.03 ], flame: [ 0.6, 0.12, 0.012 ] }, paint: [
			{ tones: { black: 1 } }, { tones: { brown: 1 }, where: { high: [ - 0.2, 0.5 ], soft: 0.3, ragged: 0.2 }, share: 0.5 }, { tones: { flame: 1 }, where: { high: [ - 1, - 0.5 ], soft: 0.08, ragged: 0.06 } },
			{ tones: { flame: 1 }, where: { on: [ 'trunk', 'tail', 'neck', 'head' ], high: [ - 0.55, 0.6 ], soft: 0.1 }, spots: { apart: 70, size: 0.42, uneven: 0.7 } },
		] },
		eyes: { iris: [ 0.16, 0.08, 0.02 ], inner: [ 0.3, 0.18, 0.05 ], broad: 0.96, pupil: [ 0.6, 0.6 ], white: [ 0.02, 0.018, 0.016 ], threads: 0.4 }, hide: WET( [ 0.018, 0.017, 0.019 ], [ 0.03, 0.026, 0.026 ], 0.8 ),
	},
	// A monitor lizard ( Varanus ): beaded all over, dark with rings of yellow beads.
	{
		name: 'monitor', thick: 0.17, body: { parts: { body: 'monitor' } }, links: { trunk: [ 'pelvis', 'loin', 'back', 'chest' ], neck: 3 }, jaw: true, stride: 200, pace: 0.8,
		scales: {
			broad: 0.92, sag: 0, wild: 0.3, rough: 0.55, blend: 0,
			shapes: [ [ 3, { over: 0.98, across: 0.96, root: 0.9, belly: 0.5, point: 0.05, arch: 0.34, keel: 0, thick: 0.12, lift: 0 } ], [ 12, { over: 1, across: 0.96, root: 0.86, belly: 0.5, point: 0.1, arch: 0.3, keel: 0.02, thick: 0.1, lift: 1 } ] ],
			long: { nose: 4, lip: 4, chin: 4, bridge: 4.6, face: 4.6, brow: 5, crown: 5.4, cheek: 5, jowl: 5.4, jaw: 5, throat: 5.6, nape: 6, ruff: 6.4, bib: 6.4, back: 7, rump: 7, flank: 6.6, breast: 7.4, belly: 8, arm: 5.4, elbow: 5, foreleg: 4.6, forefoot: 4, thigh: 6, knee: 5.4, shank: 5, hindfoot: 4.2, tailRoot: 7, tail: 6.4, tailTip: 5 },
			tones: { slate: { along: [ [ 0.02, 0.018, 0.015 ], [ 0.04, 0.035, 0.028 ], [ 0.06, 0.053, 0.042 ], [ 0.075, 0.066, 0.052 ], [ 0.1, 0.088, 0.07 ] ], vary: 0.25 }, straw: { along: [ [ 0.16, 0.11, 0.03 ], [ 0.34, 0.24, 0.07 ], [ 0.5, 0.36, 0.11 ], [ 0.56, 0.41, 0.14 ], [ 0.6, 0.45, 0.17 ] ], vary: 0.15 }, bone: { along: [ [ 0.24, 0.2, 0.12 ], [ 0.4, 0.34, 0.21 ], [ 0.54, 0.47, 0.31 ], [ 0.6, 0.52, 0.35 ], [ 0.62, 0.54, 0.37 ] ], vary: 0.1 } },
			paint: [ { tones: { slate: 1 } }, { tones: { bone: 1 }, where: { high: [ - 1, - 0.55 ], soft: 0.1, ragged: 0.06 } }, { tones: { straw: 0.7, slate: 0.3 }, where: { on: [ 'trunk', 'neck', 'fore', 'hind' ], high: [ - 0.7, 0.96 ], soft: 0.06 }, spots: { apart: { else: 52, fore: 30, hind: 32, neck: 38 }, size: 0.72, open: 0.5, uneven: 0.4, broken: 0.3 } }, { tones: { straw: 0.8, slate: 0.2 }, where: { on: 'tail' }, stripes: { apart: 90, wide: 0.24, uneven: 0.4, swerve: [ 8, 200 ] } } ],
		},
		flesh: { tones: { dark: [ 0.03, 0.026, 0.02 ] }, paint: [ { tones: { dark: 1 } } ] },
		eyes: { iris: [ 0.2, 0.09, 0.02 ], inner: [ 0.42, 0.24, 0.06 ], broad: 0.94, pupil: [ 0.4, 0.4 ], white: [ 0.03, 0.024, 0.018 ], threads: 1 },
		hide: { skin: { colour: [ 0.03, 0.026, 0.02 ], rough: 0.6, grain: [ 0.4, 1.4 ] }, lid: { colour: [ 0.06, 0.05, 0.04 ], rough: 0.5 }, mouth: { colour: [ 0.42, 0.17, 0.16 ], rough: 0.4, wet: 0.7 } },
		horn: STUFFS,
	},
	// The Nile crocodile ( Crocodylus niloticus ): olive and black above, its scutes its own, straw beneath, its mouth open.
	{
		name: 'crocodile', thick: 0.5, body: { parts: { body: 'crocodile' } }, links: { trunk: [ 'pelvis', 'loin', 'back', 'chest' ], neck: 2 }, jaw: true, stride: 160, pace: 0.7,
		flesh: { tones: { olive: [ 0.085, 0.078, 0.04 ], black: [ 0.024, 0.022, 0.016 ], straw: [ 0.36, 0.3, 0.17 ], mud: [ 0.15, 0.12, 0.075 ] }, paint: [
			{ tones: { olive: 1 } }, { tones: { mud: 1 }, where: { high: [ - 0.4, 0.4 ], soft: 0.3, ragged: 0.3 }, share: 0.6 }, { tones: { black: 1 }, where: { on: [ 'trunk', 'neck', 'tail' ], high: [ - 0.35, 1 ], soft: 0.1 }, spots: { apart: 38, size: 0.66, uneven: 0.8, soft: 0.2 }, share: 0.75 }, { tones: { black: 1 }, where: { on: 'tail', high: [ - 0.6, 1 ], soft: 0.1 }, stripes: { apart: 84, wide: 0.36, uneven: 0.6, swerve: [ 8, 200 ] }, share: 0.7 },
			{ tones: { straw: 1 }, where: { high: [ - 1, - 0.5 ], soft: 0.14, ragged: 0.08 } }, { tones: { black: 1 }, where: { on: 'head', high: [ - 0.4, 1 ], soft: 0.2 }, spots: { apart: 16, size: 0.4, uneven: 0.9 }, share: 0.55 },
		] },
		eyes: { iris: [ 0.32, 0.26, 0.06 ], inner: [ 0.5, 0.44, 0.14 ], broad: 0.95, pupil: [ 0.12, 0.8 ], white: [ 0.08, 0.07, 0.04 ], threads: 1.2 },
		hide: { skin: { colour: [ 0.08, 0.075, 0.04 ], rough: 0.46, creases: [ 0.4, 6 ], wet: 0.2 }, lid: { colour: [ 0.07, 0.065, 0.035 ], rough: 0.5 }, mouth: { colour: [ 0.5, 0.32, 0.22 ], rough: 0.4, wet: 0.6 } },
	},
	// The tyrannosaur ( Tyrannosaurus rex ): umber with darker bars over its back, a paler throat and belly.
	{
		name: 'trex', thick: 2, body: { parts: { body: 'trex' } }, links: { trunk: [ 'pelvis', 'loin', 'back', 'chest' ], neck: 3 }, jaw: true, stride: 300, pace: 0.8,
		flesh: { tones: { umber: [ 0.12, 0.078, 0.046 ], dark: [ 0.04, 0.028, 0.02 ], clay: [ 0.24, 0.165, 0.1 ], straw: [ 0.38, 0.3, 0.2 ], rust: [ 0.2, 0.07, 0.03 ] }, paint: [
			{ tones: { umber: 1 } }, { tones: { clay: 1 }, where: { high: [ - 0.5, 0.3 ], soft: 0.4, ragged: 0.3 }, share: 0.6 }, { tones: { dark: 1 }, where: { on: [ 'trunk', 'neck', 'tail', 'hind' ], high: [ - 0.35, 1 ], soft: 0.15, ragged: 0.1 }, stripes: { apart: 46, wide: 0.42, uneven: 0.7, swerve: [ 16, 90 ] }, share: 0.75 },
			{ tones: { straw: 1 }, where: { high: [ - 1, - 0.55 ], soft: 0.2, ragged: 0.12 }, share: 0.8 }, { tones: { rust: 1 }, where: { on: 'head', high: [ 0.2, 1 ], soft: 0.25, ragged: 0.2 }, share: 0.6 },
		] },
		eyes: { iris: [ 0.5, 0.26, 0.03 ], inner: [ 0.66, 0.42, 0.08 ], broad: 0.94, pupil: [ 0.2, 0.7 ], white: [ 0.05, 0.035, 0.02 ], threads: 1.2 },
		hide: { skin: { colour: [ 0.12, 0.078, 0.046 ], rough: 0.62, creases: [ 0.4, 5 ] }, lid: { colour: [ 0.05, 0.034, 0.024 ], rough: 0.5 }, mouth: { colour: [ 0.4, 0.13, 0.11 ], rough: 0.38, wet: 0.7 } },
	},
];
