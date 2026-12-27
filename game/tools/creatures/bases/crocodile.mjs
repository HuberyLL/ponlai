// The crocodile: a sculpted one of the Nile, its mouth open.
export default {
	file: 'thin/crocodile.mesh', credit: '"Nile Crocodile (Crocodylus niloticus) Animated" by Animal Animator ( CC BY 4.0 )', turn: [ 0, 0, 0 ],
	whole: {
		ground: 0, high: 0.21, as: 210, cell: 1.6,
		bones: [
			[ null, [ 'pelvis' ], [ [ 0.13, - 0.02 ], [ 0.12, - 0.06 ] ] ], [ 'pelvis', [ 'loin', 'back', 'chest' ], [ [ 0.13, - 0.02 ], [ 0.135, 0.05 ], [ 0.135, 0.12 ], [ 0.14, 0.19 ] ] ], [ 'chest', [ 'neck1', 'neck2' ], [ [ 0.14, 0.19 ], [ 0.16, 0.3 ] ] ], [ 'neck2', [ 'head' ], [ [ 0.175, 0.3 ], [ 0.215, 0.485 ] ] ], [ 'head', [ 'jaw' ], [ [ 0.15, 0.31 ], [ 0.112, 0.48 ] ] ],
			[ 'pelvis', Array.from( { length: 10 }, ( _, k ) => `tail${ k + 1 }` ), [ [ 0.12, - 0.06 ], [ 0.09, - 0.15 ], [ 0.05, - 0.3 ], [ 0.01, - 0.49 ] ] ],
			[ 'pelvis', [ 'femur', 'tibia', 'foot', 'toes' ], [ [ 0.05, 0.12, - 0.035 ], [ 0.115, 0.085, - 0.005 ], [ 0.12, 0.035, - 0.045 ], [ 0.125, 0.012, - 0.01 ], [ 0.135, 0.004, 0.03 ] ] ],
			[ 'chest', [ 'humerus', 'radius', 'hand', 'fingers' ], [ [ 0.05, 0.115, 0.22 ], [ 0.115, 0.085, 0.185 ], [ 0.12, 0.03, 0.215 ], [ 0.125, 0.012, 0.24 ], [ 0.135, 0.004, 0.265 ] ] ],
		],
		eye: { at: [ 0.034, 0.221, 0.361 ], r: 0.0092, long: 1.1, open: 0.8, proud: 0.4 },
		fine: [ { at: [ 0, 0.17, 0.4 ], reach: 0.12, cell: 2 }, { at: [ 0, 0.18, 0.08 ], reach: 0.18, cell: 2.6 }, { at: [ 0.12, 0.02, 0.1 ], reach: 0.18, cell: 3 }, { at: [ 0, 0.06, - 0.28 ], reach: 0.2, cell: 3 } ],
		bare: { mouth: [ { at: [ 0, 0.16, 0.37 ], r: [ 0.03, 0.026, 0.05 ] }, { at: [ 0, 0.155, 0.43 ], r: [ 0.02, 0.036, 0.05 ] } ] },
		marks: { nose: [ 0.225, 0.485 ], chin: [ 0.108, 0.485 ], corner: [ 0.05, 0.165, 0.32 ], head: [ 0.215, 0.33 ], tail: [ 0.005, - 0.49 ] },
	},
};
