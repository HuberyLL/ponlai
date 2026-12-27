// The brown bear: a sculpted bare skin, standing on its soles, its mouth shut. It has no toes and no lower lip: the shared skin keeps its
// own there. x to its left, y up, z ahead. It gives a shape alone ( lay.mjs ).
export default {
	file: 'thin/bear.mesh', credit: '"Bear" by Pat Crandley ( CC BY 4.0 )', scale: 40, near: 0.4, one: true,
	ridges: {
		upperLip: [ [ 0, 274.4, 358.2 ], [ 8, 273.6, 356.3 ], [ 16, 273.2, 353.6 ], [ 20.8, 271.4, 341.5 ], [ 23.7, 274.9, 335.5 ], [ 24.2, 280.3, 327.3 ], [ 26.6, 284.1, 320.2 ], [ 23.4, 284.8, 309.2 ] ],
		lowerLip: [ [ 0, 286.6, 317 ], [ 6, 287, 313.5 ], [ 15.7, 285.5, 310.6 ], [ 23.4, 284.8, 309.2 ] ],
	},
	joints: {
		tail: [ [ 0, 292, - 344 ], [ 0, 264, - 360 ], [ 0, 236, - 374 ] ], croup: [ 0, 388, - 220 ], loin: [ 0, 392, - 120 ], back: [ 0, 400, - 12 ],
		nape: [ [ 0, 360, 104 ], [ 0, 368, 168 ], [ 0, 372, 224 ] ],
		nose: [ 0, 300, 377.7 ], jaw: [ 0, 324, 264 ], chin: [ 0, 280, 320 ], ear: [ 58, 398, 244 ], earTip: [ 58.2, 432.9, 244.3 ],
		blade: [ 44, 448, 64 ], shoulder: [ 104, 304, 124 ], elbow: [ 105, 164, 24 ], wrist: [ 109, 50, 62 ], knuckle: [ 113, 20, 100 ], finger: [ 109, 14, 144 ],
		hip: [ 75, 316, - 248 ], knee: [ 120, 168, - 200 ], hock: [ 136, 48, - 236 ], ball: [ 138.6, 20, - 172 ], toe: [ 136.5, 16, - 132 ],
	},
	neck: { withers: [ 0, 466, 64 ], breast: [ 0, 236, 144 ], poll: [ 0, 422, 224 ], throat: [ 0, 280, 248 ] },
	places: {
		eye: [ [ 24.6, 356.4, 322.3 ], [ 25.7, 361.6, 322.7 ], [ 31.4, 364.6, 321.4 ], [ 38.3, 361.8, 319.5 ], [ 42.7, 356.4, 316.2 ], [ 41.3, 352.7, 316 ], [ 35.5, 351.1, 320.5 ], [ 28.2, 351.7, 322 ] ],
		nose: [ [ 0, 311.2, 373.4 ], [ 0, 300, 377.7 ], [ 0, 289.6, 368.9 ], [ 20, 299.2, 364.6 ] ], nostril: [ [ 4.4, 292.8, 363.3 ], [ 10.4, 298.4, 374.4 ], [ 17.6, 293.6, 365.4 ], [ 10.4, 288.4, 362.8 ] ],
		ear: [ [ 47.4, 406.7, 246.1 ], [ 45.7, 424.6, 243 ], [ 58.2, 432.9, 244.3 ], [ 74.9, 418.6, 244.2 ], [ 66.8, 395.4, 240.2 ] ],
	},
	// the shared skin keeps its own paws; what is taken only roughly of it: no wave shorter than this, a share of the shoulder's height
	paws: false, broad: { jaw: 0.05 },
};
