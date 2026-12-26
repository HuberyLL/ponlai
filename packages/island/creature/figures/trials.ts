// A trial of a dragon's bare body: a crocodile's head on a viper, on a monitor lizard's feet ( Figure.ts, Spliced ).
import { HORNS } from '../Palette.ts';
import type { Crawler } from '../Figure.ts';

export const TRIAL_DRAGON: Crawler = {
	name: 'trial-dragon', thick: 0.7, links: { trunk: [ 'pelvis', ...Array.from( { length: 12 }, ( _, k ) => `spine${ k + 1 }` ), 'chest' ], neck: 4 }, jaw: true,
	body: { spliced: { parts: { head: 'crocodile', trunk: 'viper', fore: 'monitor', hind: 'monitor' }, long: { trunk: 0.42, neck: 0.7, tail: 1.1 }, grow: { legs: 1.7 }, at: { fore: 0.07, hind: 0.88 }, line: { neck: [ 26, 48 ], trunk: [ - 6, 10 ], tail: [ 4, 24 ] }, cell: 3.6, links: 14 } },
	scales: {
		broad: 0.86, sag: 0, wild: 0.4, rough: 0.34, metal: 0.25, film: [ 440, 520 ],
		shapes: [ [ 5, { over: 1.2, across: 1.05, root: 0.7, belly: 0.5, point: 0.3, arch: 0.2, keel: 0.02, thick: 0.05, lift: 1.5 } ], [ 20, { over: 1.5, across: 1.12, root: 0.55, belly: 0.46, point: 0.6, arch: 0.14, keel: 0.07, thick: 0.035, lift: 6 } ] ],
		where: [ { on: [ 'neck', 'trunk', 'tail', 'fore', 'hind' ], soft: 0.01, ragged: 0 }, { on: 'head', along: [ 1.3, 2 ], soft: 0.06, ragged: 0.04 } ],
		long: { crown: 7, cheek: 8, jowl: 9, jaw: 8, brow: 6, face: 6, nose: 5, throat: 11, nape: 14, ruff: 17, bib: 17, back: 21, rump: 21, flank: 20, breast: 22, belly: 24, arm: 13, elbow: 11, foreleg: 9, forefoot: 6, thigh: 14, knee: 11, shank: 9, hindfoot: 6, tailRoot: 19, tail: 15, tailTip: 9 },
		tones: HORNS, paint: [ { tones: { jade: 0.6, teal: 0.4 } }, { tones: { bronze: 1 }, where: { high: [ 0.75, 1 ], soft: 0.12 }, share: 0.7 }, { tones: { pearl: 0.7, celadon: 0.3 }, where: { high: [ - 1, - 0.45 ], soft: 0.08, ragged: 0 } } ],
	},
	flesh: { tones: { teal: [ 0.03, 0.09, 0.085 ], pearl: [ 0.36, 0.38, 0.33 ], bronze: [ 0.12, 0.085, 0.04 ] }, paint: [ { tones: { teal: 1 } }, { tones: { pearl: 1 }, where: { high: [ - 1, - 0.3 ], soft: 0.15 } }, { tones: { bronze: 1 }, where: { on: 'head', high: [ 0.4, 1 ], soft: 0.3, ragged: 0.2 }, share: 0.6 } ] },
	eyes: { iris: [ 0.5, 0.28, 0.03 ], inner: [ 0.72, 0.5, 0.1 ], broad: 0.95, pupil: [ 0.16, 0.78 ], white: [ 0.08, 0.06, 0.03 ], threads: 1.2 },
	hide: { skin: { colour: [ 0.03, 0.09, 0.085 ], rough: 0.4, creases: [ 0.35, 6 ], wet: 0.2 }, lid: { colour: [ 0.03, 0.06, 0.055 ], rough: 0.5 }, mouth: { colour: [ 0.46, 0.16, 0.14 ], rough: 0.4, wet: 0.7 } },
};
