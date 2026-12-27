// The great white shark: a sculpted one, its mouth open.
export default {
	file: 'thin/great-white.mesh', credit: '"Female Great White Shark - Rigged, 9 Animations" by Animal Animator ( CC BY 4.0 )', turn: [ 0, 0, 0 ],
	whole: {
		ground: - 0.55, high: 0.5, as: 200, cell: 1.8,
		bones: [
			[ null, [ 'pelvis' ], [ [ 0, - 0.55 ], [ 0, - 0.8 ] ] ], [ 'pelvis', [ 'spine1', 'spine2', 'spine3', 'chest' ], [ [ 0, - 0.55 ], [ 0, 0.55 ] ] ], [ 'chest', [ 'neck1' ], [ [ 0, 0.55 ], [ 0.05, 0.85 ] ] ], [ 'neck1', [ 'head' ], [ [ 0.1, 0.86 ], [ 0.4, 1.75 ] ] ], [ 'head', [ 'jaw' ], [ [ - 0.2, 1 ], [ - 0.5, 1.45 ] ] ],
			[ 'pelvis', [ 1, 2, 3, 4, 5, 6 ].map( ( k ) => `tail${ k }` ), [ [ 0, - 0.8 ], [ - 0.02, - 2.25 ] ] ],
			[ 'spine3', [ 'pectoral1', 'pectoral2' ], [ [ 0.5, - 0.33, 0.2 ], [ 0.85, - 0.6, 0.02 ], [ 1.15, - 0.92, - 0.2 ] ] ],
		],
		plugs: [ { at: [ 0.19, 0.31, 1.53 ], r: 0.055 } ],
		eye: { at: [ 0.23, 0.31, 1.56 ], r: 0.05, proud: 0.4, out: [ 0.86, 0.05, 0.5 ] },
		fine: [ { at: [ 0, 0, 1.4 ], reach: 0.55, cell: 2.4 }, { at: [ 0, 0.1, 0.4 ], reach: 0.7, cell: 4 }, { at: [ 0, 0, - 2.3 ], reach: 1, cell: 3.4 }, { at: [ 0.9, - 0.6, 0 ], reach: 0.5, cell: 3.4 }, { at: [ 0, 0.7, - 0.3 ], reach: 0.5, cell: 3 } ],
		bare: { mouth: [ { at: [ 0, - 0.12, 1.26 ], r: [ 0.3, 0.3, 0.24 ] }, { at: [ 0, - 0.3, 1.38 ], r: [ 0.2, 0.2, 0.18 ] }, { at: [ 0, 0.1, 1.36 ], r: [ 0.18, 0.04, 0.12 ] } ] },
		marks: { nose: [ 0.43, 1.79 ], chin: [ - 0.52, 1.5 ], corner: [ 0.4, - 0.1, 1.2 ], head: [ 0.45, 1.3 ], tail: [ 0, - 2.6 ] },
	},
};
