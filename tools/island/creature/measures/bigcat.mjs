// What a lion and a tiger have in common against the cat that they are made of: a body twice as heavy on hardly longer
// legs, great paws, a long broad muzzle, and eyes half as large in the head.
export const EYE = { at: [ 35.2, 474.9, 439 ], ball: 16.3, lid: 17.2, out: [ 0.36, 0.04, 0.93 ], across: [ 0.92, 0.12, - 0.36 ], edge: [
	{ at: - 15.6, top: - 7, bottom: - 7 }, { at: - 11, top: - 1.4, bottom: - 9.8 }, { at: - 5, top: 4.6, bottom: - 10 }, { at: 0.5, top: 7, bottom: - 8.4 }, { at: 6, top: 7.2, bottom: - 5.6 }, { at: 11, top: 5.2, bottom: - 2 }, { at: 15.4, top: 2, bottom: 2 },
] };

/** `muzzle`: how much longer still than a tiger's; `eyes`: against the head. */
export const face = ( { muzzle = 0, eyes = 0.76 } = {} ) => [
	{ at: [ 35.2, 474.9, 439 ], reach: [ 40, 40, 40 ], by: [ eyes, eyes, eyes ], move: [ - 2, 1, 0 ] },
	{ at: [ 0, 430, 468 ], reach: [ 54, 46, 46 ], by: [ 1.3, 1.22, 1.15 ], move: [ 0, - 1, 9 + muzzle ], both: false },
	{ at: [ 0, 444, 484 ], reach: [ 24, 20, 24 ], by: [ 1.4, 1.2, 1 ], move: [ 0, 0, 4 + 0.4 * muzzle ], both: false },
	{ at: [ 0, 474, 462 ], reach: [ 30, 26, 36 ], by: [ 1.14, 1, 1 ], move: [ 0, 1, 8 + 0.6 * muzzle ], both: false },
	{ at: [ 0, 412, 452 ], reach: [ 38, 22, 34 ], by: [ 1.25, 1.22, 1.1 ], move: [ 0, - 1, 5 + 0.6 * muzzle ], both: false },
	{ at: [ 46, 452, 400 ], reach: [ 34, 40, 44 ], by: [ 1.16, 1.1, 1.05 ], move: [ 6, - 2, 0 ] },
];

export const BUILD = {
	long: { pelvis: 1.06, loin: 1.14, back: 1.14, chest: 1.08, humerus: 0.98, radius: 0.94, hand: 1.02, fingers: 1.3, femur: 0.98, tibia: 0.96, foot: 0.96, toes: 1.3, neck: 1.08, head: 1.46, jaw: 1.46, ear: 0.62, tail: 0.96 },
	girth: {
		pelvis: [ 1.24, 1.1 ], loin: [ 1.24, 1.08 ], back: [ 1.3, 1.12 ], chest: [ 1.42, 1.2 ], neck1: [ 1.7, 1.45 ], neck2: [ 1.74, 1.5 ], neck3: [ 1.74, 1.52 ], neck4: [ 1.66, 1.5 ], head: [ 1.48, 1.4 ], jaw: [ 1.48, 1.4 ], ear: [ 1.2, 1.2 ],
		scapula: 1.36, humerus: [ 1.6, 1.46 ], radius: [ 1.8, 1.55 ], hand: [ 1.9, 1.66 ], fingers: [ 1.8, 1.6 ], femur: [ 1.5, 1.3 ], tibia: [ 1.5, 1.24 ], foot: [ 1.7, 1.44 ], toes: [ 1.7, 1.5 ], tail: 1.5,
	},
};
