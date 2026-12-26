// The tree frog: a scan of a real one, sitting. The numbered cube that lay beside it is left out.
export default {
	file: 'thin/tree-frog.mesh', credit: '"モリアオガエル Forest Green Tree Frog" ( Zhangixalus arboreus ) by ffish.asia / floraZia.com, CC0 1.0', turn: [ 0, 90, 0 ],
	whole: {
		side: 'right', ground: - 0.66, high: 0.84, as: 200, cell: 1.5, keep: [ [ - 2.5, - 1, - 1.7 ], [ 2.5, 1.2, 2.2 ] ],
		bones: [
			[ null, [ 'pelvis' ], [ [ 0.3, - 0.75 ], [ 0.1, - 1.25 ] ] ], [ 'pelvis', [ 'loin', 'chest' ], [ [ 0.3, - 0.75 ], [ 0.4, - 0.1 ], [ 0.42, 0.6 ] ] ], [ 'chest', [ 'neck1' ], [ [ 0.42, 0.6 ], [ 0.46, 0.85 ] ] ], [ 'neck1', [ 'head' ], [ [ 0.46, 0.85 ], [ 0.5, 1.95 ] ] ],
			[ 'pelvis', [ 'femur', 'tibia', 'foot', 'toes' ], [ [ 0.2, 0.08, - 1.05 ], [ 1.02, 0.18, - 0.33 ], [ 0.4, - 0.25, - 1.35 ], [ 1.25, - 0.5, - 0.7 ], [ 1.75, - 0.6, - 0.35 ] ] ],
			[ 'chest', [ 'humerus', 'radius', 'hand', 'fingers' ], [ [ 0.5, 0.3, 0.15 ], [ 0.88, - 0.2, 0.1 ], [ 0.92, - 0.4, 0.5 ], [ 0.98, - 0.5, 0.78 ], [ 1.03, - 0.62, 1.1 ] ] ],
		],
		eye: { at: [ 0.62, 0.78, 1.36 ], r: 0.185, long: 1.12, open: 0.94, proud: 0.62 },
		fine: [ { at: [ 0, 0.4, 1.3 ], reach: 0.8, cell: 2.4 }, { at: [ 1.2, - 0.5, - 0.6 ], reach: 1, cell: 2.6 }, { at: [ 1, - 0.5, 0.8 ], reach: 0.5, cell: 2.4 } ],
		marks: { nose: [ 0.52, 1.97 ], chin: [ 0.4, 1.8 ], corner: [ 0.5, 0.45, 1.1 ], head: [ 0.8, 1.2 ], tail: [ 0.1, - 1.38 ] },
	},
};
