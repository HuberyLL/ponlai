// The elephant: a sculpted bull, bare, its head turned a little to its left.
export default {
	file: 'thin/elephant-bull.mesh', credit: '"African Elephant Bull - Rigged & Animated" by Animal Animator ( CC BY 4.0 )', turn: [ 0, 0, 0 ],
	whole: {
		midline: [ [ 1.4, 0 ], [ 2, 0.04 ], [ 2.4, 0.07 ], [ 2.8, 0.12 ], [ 3.1, 0.16 ], [ 3.6, 0.17 ], [ 4, 0.09 ], [ 4.4, 0.02 ] ], ground: 0, high: 3.16, as: 452, cell: 2.6,
		bones: [
			[ null, [ 'pelvis' ], [ [ 2.6, - 0.6 ], [ 2.5, - 1.2 ] ] ], [ 'pelvis', [ 'loin', 'back', 'chest' ], [ [ 2.6, - 0.6 ], [ 2.5, - 0.1 ], [ 2.5, 0.5 ], [ 2.5, 1.1 ] ] ], [ 'chest', [ 'neck1', 'neck2', 'neck3', 'neck4' ], [ [ 2.55, 1.15 ], [ 2.75, 1.9 ] ] ], [ 'neck4', [ 'head' ], [ [ 2.75, 1.92 ], [ 2.5, 2.7 ] ] ], [ 'head', [ 'jaw' ], [ [ 2.35, 2.05 ], [ 1.95, 2.25 ] ] ],
			[ 'head', Array.from( { length: 8 }, ( _, k ) => `barbel${ k + 1 }` ), [ [ 2.5, 2.7 ], [ 2.2, 3.02 ], [ 1.75, 3.8 ], [ 1.36, 4.28 ] ] ],
			[ 'head', [ 'ear' ], [ [ 0.36, 2.75, 1.85 ], [ 0.85, 2.8, 1.3 ] ] ],
			[ 'pelvis', Array.from( { length: 8 }, ( _, k ) => `tail${ k + 1 }` ), [ [ 2.3, - 1.42 ], [ 1.95, - 1.52 ], [ 0.95, - 1.58 ] ] ],
			[ 'pelvis', [ 'femur', 'tibia', 'foot', 'toes' ], [ [ 0.33, 2.2, - 1 ], [ 0.42, 1.25, - 0.85 ], [ 0.4, 0.45, - 1.14 ], [ 0.4, 0.14, - 1.06 ], [ 0.4, 0.05, - 0.8 ] ] ],
			[ 'chest', [ 'scapula', 'humerus', 'radius', 'hand', 'fingers' ], [ [ 0.25, 2.9, 1.2 ], [ 0.45, 2.1, 1.25 ], [ 0.45, 1.45, 0.78 ], [ 0.42, 0.65, 0.95 ], [ 0.42, 0.2, 1 ], [ 0.42, 0.05, 1.22 ] ] ],
		],
		leaves: [ { at: [ 0.65, 2.75, 1.6 ], r: 0.85, thick: 3.6 } ],
		eye: { at: [ 0.35, 2.63, 2.46 ], r: 0.045, long: 1.2, open: 0.7, proud: 0.16 },
		fine: [ { at: [ 0, 2.6, 2.3 ], reach: 0.6, cell: 3.4 }, { at: [ 0.7, 2.8, 1.6 ], reach: 0.8, cell: 4 }, { at: [ 0, 1.9, 3.6 ], reach: 1, cell: 4 }, { at: [ 0.42, 0.2, 0 ], reach: 1.4, cell: 5.4 } ],
		bare: { tusk: [ [ 0.31, 2.13, 2.52, 0.13 ], [ 0.35, 1.98, 2.7, 0.15 ], [ 0.4, 1.88, 2.92, 0.15 ], [ 0.44, 1.85, 3.18, 0.14 ] ].map( ( [ x, y, z, r ] ) => ( { at: [ x, y, z ], r } ) ) },
		marks: { nose: [ 2.45, 2.85 ], chin: [ 1.88, 2.22 ], corner: [ 0.2, 2.15, 2.35 ], head: [ 3.2, 2.3 ], tail: [ 0.95, - 1.59 ] },
	},
};
