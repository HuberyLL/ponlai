// The snapping turtle: a scan of a real one, its mouth wide open, its neck stretched out and its long crested tail curled to one side.
// Its head, neck and tail are the body's, its flat shell with a jagged rear is unrolled on its own; for legs it is given another's.
const BOTH = [ 1, - 1 ];

export default {
	file: 'thin/snapper.mesh', credit: '"Snapping Turtle" by RISD Nature Lab, CC BY 4.0', turn: [ 0, - 40.6, 0 ],
	head: true, // ( its mouth gapes: its head is the scan's own, animal.mjs )
	sleeves: {
		snapper: {
			sort: 'body', side: 'left', thick: 74, plain: [ [ 'breast', 'vent' ] ],
			knots: { snout: [ 95, 66, 249 ], eye: [ 95, 64, 238 ], gape: [ 95, 57, 221 ], nape: [ 95, 45, 195 ], breast: [ 95, 18, 138 ], waist: [ 95, 24, 0 ], vent: [ 86, - 2, - 112 ], tip: [ 98, 13, - 224 ] },
			via: { vent: [ [ 76, - 5, - 132 ], [ 61, - 7, - 155 ], [ 54, - 5, - 180 ], [ 58, - 1, - 205 ], [ 74, 5, - 220 ] ] },
			reach: { snout: 24, eye: 32, gape: 38, nape: 50, breast: 60, waist: 50, vent: 24, tip: 6 },
			eye: { at: [ 109, 82, 240 ], r: 4.6 },
			without: [ { at: [ 95, 63, 246 ], r: [ 42, 8.5, 25 ], deep: 0.5 }, { at: [ 109, 82, 240 ], r: 5, over: true }, { at: [ 81, 82, 240 ], r: 5, over: true }, { at: [ 95, 24, 0 ], r: [ 92, 66, 132 ], over: true }, ...BOTH.map( ( s ) => ( { at: [ 95 + 62 * s, - 10, 120 ], r: [ 26, 40, 60 ], over: true } ) ) ],
		},
		'snapper-shell': {
			sort: 'shell', side: 'left', plain: [ [ 'front', 'back' ] ],
			knots: { front: [ 95, 24, 88 ], middle: [ 95, 24, 0 ], back: [ 95, 22, - 66 ] }, reach: { front: 98, middle: 108, back: 108 },
			without: [
				{ at: [ 95, 14, 165 ], r: [ 48, 46, 48 ], over: true }, { at: [ 88, - 2, - 128 ], r: [ 40, 27, 44 ], over: true }, { at: [ 60, - 4, - 180 ], r: 40, over: true },
				...BOTH.flatMap( ( s ) => [ [ 62, - 22, 78, 44, 32, 62 ], [ 74, - 18, 140, 46, 36, 40 ], [ 58, - 24, - 58, 46, 30, 76 ], [ 88, - 20, - 126, 40, 30, 40 ] ].map( ( [ x, y, z, ...r ] ) => ( { at: [ 95 + x * s, y, z ], r, over: true } ) ) ),
			],
		},
	},
};
