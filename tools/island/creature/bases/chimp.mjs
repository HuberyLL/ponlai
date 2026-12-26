// The chimpanzee: a sculpted bare skin, upright, its arms held out.
export default {
	file: 'thin/chimp.mesh', credit: '"Male Chimpanzee Hairless: Rigged, Animated" by Animal Animator ( CC BY 4.0 )', turn: [ 0, 0, 0 ],
	whole: {
		ground: 0, high: 0.86, as: 452, cell: 2.2,
		bones: [
			[ null, [ 'pelvis' ], [ [ 0.5, - 0.06 ], [ 0.4, - 0.1 ] ] ], [ 'pelvis', [ 'loin', 'back', 'chest' ], [ [ 0.5, - 0.06 ], [ 0.6, - 0.04 ], [ 0.7, - 0.03 ], [ 0.8, - 0.02 ] ] ], [ 'chest', [ 'neck1', 'neck2', 'neck3', 'neck4' ], [ [ 0.81, 0 ], [ 0.875, 0.07 ] ] ], [ 'neck4', [ 'head' ], [ [ 0.88, 0.07 ], [ 0.85, 0.2 ] ] ], [ 'head', [ 'jaw' ], [ [ 0.84, 0.08 ], [ 0.79, 0.19 ] ] ],
			[ 'head', [ 'ear' ], [ [ 0.062, 0.9, 0.1 ], [ 0.088, 0.915, 0.1 ] ] ],
			[ 'pelvis', [ 'femur', 'tibia', 'foot', 'toes' ], [ [ 0.075, 0.42, - 0.05 ], [ 0.12, 0.23, 0.035 ], [ 0.14, 0.06, - 0.06 ], [ 0.15, 0.024, 0.015 ], [ 0.155, 0.012, 0.09 ] ] ],
			[ 'chest', [ 'scapula', 'humerus', 'radius', 'hand', 'fingers' ], [ [ 0.06, 0.84, - 0.06 ], [ 0.17, 0.79, - 0.03 ], [ 0.36, 0.725, - 0.06 ], [ 0.55, 0.73, 0 ], [ 0.63, 0.71, 0.03 ], [ 0.71, 0.66, 0.07 ] ] ],
		],
		eye: { at: [ 0.032, 0.888, 0.17 ], r: 0.0095, long: 1.1, open: 0.72, proud: 0.18 },
		fine: [ { at: [ 0, 0.87, 0.13 ], reach: 0.09, cell: 2.6 }, { at: [ 0.65, 0.7, 0.04 ], reach: 0.1, cell: 3 }, { at: [ 0.15, 0.03, 0.02 ], reach: 0.1, cell: 3.4 } ],
		bare: { face: [ { at: [ 0, 0.86, 0.19 ], r: [ 0.056, 0.066, 0.06 ] }, { at: [ 0.082, 0.905, 0.1 ], r: 0.036 }, { at: [ 0.66, 0.67, 0.06 ], r: [ 0.1, 0.05, 0.07 ] }, { at: [ 0.155, 0.01, 0.05 ], r: [ 0.06, 0.03, 0.08 ] } ] },
		marks: { nose: [ 0.86, 0.2 ], chin: [ 0.785, 0.19 ], corner: [ 0.035, 0.81, 0.17 ], head: [ 0.95, 0.1 ], tail: [ 0.4, - 0.17 ] },
	},
};
