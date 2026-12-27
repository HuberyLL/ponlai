// The tyrannosaur: a sculpted one, striding, its head turned to its right, its mouth open.
export default {
	file: 'thin/trex.mesh', credit: '"Tyrannosaurus rex – Animated" by Animal Animator ( CC BY 4.0 )', turn: [ 0, 0, 0 ],
	whole: {
		midline: [ [ 0.2, 0 ], [ 0.3, - 0.005 ], [ 0.36, - 0.028 ], [ 0.42, - 0.047 ], [ 0.5, - 0.078 ] ], ground: 0, high: 0.385, as: 385, cell: 2,
		bones: [
			[ null, [ 'pelvis' ], [ [ 0.32, 0 ], [ 0.31, - 0.06 ] ] ], [ 'pelvis', [ 'loin', 'back', 'chest' ], [ [ 0.32, 0 ], [ 0.3, 0.2 ] ] ], [ 'chest', [ 'neck1', 'neck2', 'neck3' ], [ [ 0.3, 0.2 ], [ 0.36, 0.33 ] ] ], [ 'neck3', [ 'head' ], [ [ 0.365, 0.34 ], [ 0.36, 0.49 ] ] ], [ 'head', [ 'jaw' ], [ [ 0.33, 0.36 ], [ 0.225, 0.46 ] ] ],
			[ 'pelvis', Array.from( { length: 10 }, ( _, k ) => `tail${ k + 1 }` ), [ [ 0.31, - 0.06 ], [ 0.29, - 0.2 ], [ 0.285, - 0.35 ], [ 0.22, - 0.495 ] ] ],
			[ 'pelvis', [ 'femur', 'tibia', 'foot', 'toes' ], [ [ 0.05, 0.29, 0 ], [ 0.09, 0.19, 0.085 ], [ 0.095, 0.095, 0.045 ], [ 0.1, 0.025, 0.1 ], [ 0.115, 0.008, 0.16 ] ] ],
			[ 'chest', [ 'humerus', 'radius', 'hand', 'fingers' ], [ [ 0.055, 0.235, 0.225 ], [ 0.07, 0.205, 0.205 ], [ 0.075, 0.185, 0.214 ], [ 0.075, 0.172, 0.215 ], [ 0.075, 0.162, 0.213 ] ] ],
		],
		plugs: [ { at: [ 0.025, 0.379, 0.41 ], r: 0.0095 } ],
		eye: { at: [ 0.034, 0.379, 0.412 ], r: 0.0062, long: 1.1, open: 0.8, proud: 0.3 },
		fine: [ { at: [ 0, 0.34, 0.42 ], reach: 0.1, cell: 2.4 }, { at: [ 0.1, 0.03, 0.1 ], reach: 0.08, cell: 3 }, { at: [ 0.075, 0.19, 0.21 ], reach: 0.05, cell: 2 }, { at: [ 0, 0.3, 0.1 ], reach: 0.18, cell: 4 } ],
		bare: { mouth: [ { at: [ 0, 0.3, 0.42 ], r: [ 0.026, 0.05, 0.05 ] } ] },
		marks: { nose: [ 0.37, 0.499 ], chin: [ 0.215, 0.465 ], corner: [ 0.035, 0.31, 0.38 ], head: [ 0.405, 0.38 ], tail: [ 0.22, - 0.498 ] },
	},
};
