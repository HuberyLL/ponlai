// The salamander: a scan of a real one, straight. The numbered cube that lay beside it is left out.
export default {
	file: 'thin/salamander.mesh', credit: '"Salamander" by ffish.asia / floraZia.com, CC0 1.0', turn: [ 0, 90, 0 ],
	whole: {
		middle: 0.05, ground: - 0.6, high: 0.4, as: 300, cell: 2.4, keep: [ [ - 2, - 1, - 4.6 ], [ 2, 1, 3 ] ],
		bones: [
			[ null, [ 'pelvis' ], [ [ 0.15, - 0.7 ], [ 0.15, - 1.05 ] ] ], [ 'pelvis', [ 'loin', 'spine2', 'back', 'chest' ], [ [ 0.15, - 0.7 ], [ 0.2, - 0.1 ], [ 0.16, 0.45 ], [ 0.12, 0.9 ], [ 0.07, 1.35 ] ] ], [ 'chest', [ 'neck1', 'neck2' ], [ [ 0.07, 1.35 ], [ 0.04, 1.8 ] ] ], [ 'neck2', [ 'head' ], [ [ 0.04, 1.8 ], [ - 0.05, 2.64 ] ] ],
			[ 'pelvis', Array.from( { length: 8 }, ( _, k ) => `tail${ k + 1 }` ), [ [ 0.15, - 1.05 ], [ 0.08, - 2 ], [ - 0.18, - 3 ], [ - 0.48, - 3.8 ] ] ],
			[ 'pelvis', [ 'femur', 'tibia', 'foot', 'toes' ], [ [ 0.15, 0.05, - 0.95 ], [ 0.6, 0.06, - 1 ], [ 0.85, - 0.25, - 1.1 ], [ 0.95, - 0.45, - 0.95 ], [ 1.05, - 0.58, - 0.8 ] ] ],
			[ 'chest', [ 'humerus', 'radius', 'hand', 'fingers' ], [ [ 0.2, 0, 1.3 ], [ 0.58, - 0.03, 1.2 ], [ 0.75, - 0.4, 1.24 ], [ 0.82, - 0.5, 1.32 ], [ 0.9, - 0.58, 1.4 ] ] ],
		],
		eye: { at: [ 0.27, 0.02, 2.44 ], r: 0.075, proud: 0.4 },
		fine: [ { at: [ 0, 0, 2.3 ], reach: 0.5, cell: 2.8 }, { at: [ 0.85, - 0.45, 1.3 ], reach: 0.3, cell: 2.8 }, { at: [ 0.95, - 0.45, - 0.95 ], reach: 0.35, cell: 2.8 } ],
		marks: { nose: [ - 0.04, 2.68 ], chin: [ - 0.14, 2.6 ], corner: [ 0.3, - 0.1, 2.1 ], head: [ 0.15, 2.2 ], tail: [ - 0.5, - 3.85 ] },
	},
};
