// The gorilla: a sculpted bare skin, on its knuckles and its feet.
export default {
	file: 'thin/gorilla.mesh', credit: '"Free Gorilla" by Filip ( CC BY 4.0 )', turn: [ 0, 0, 0 ],
	whole: {
		ground: - 114, high: 372, as: 452, cell: 3.2,
		bones: [
			[ null, [ 'pelvis' ], [ [ 80, - 55 ], [ 30, - 85 ] ] ], [ 'pelvis', [ 'loin', 'back', 'chest' ], [ [ 80, - 55 ], [ 165, - 25 ], [ 245, 10 ], [ 330, 45 ] ] ], [ 'chest', [ 'neck1', 'neck2', 'neck3', 'neck4' ], [ [ 335, 45 ], [ 400, 90 ] ] ], [ 'neck4', [ 'head' ], [ [ 402, 92 ], [ 390, 200 ] ] ], [ 'head', [ 'jaw' ], [ [ 385, 115 ], [ 342, 190 ] ] ],
			[ 'head', [ 'ear' ], [ [ 52, 424, 142 ], [ 66, 438, 132 ] ] ],
			[ 'pelvis', [ 'femur', 'tibia', 'foot', 'toes' ], [ [ 45, 45, - 60 ], [ 105, 70, 95 ], [ 78, - 78, - 20 ], [ 80, - 100, 55 ], [ 85, - 107, 95 ] ] ],
			[ 'chest', [ 'scapula', 'humerus', 'radius', 'hand', 'fingers' ], [ [ 55, 370, 25 ], [ 115, 315, 70 ], [ 132, 165, 125 ], [ 98, - 20, 222 ], [ 92, - 75, 248 ], [ 85, - 108, 250 ] ] ],
		],
		eye: { at: [ 27, 416, 178 ], r: 11, long: 1.12, open: 0.66, proud: 0.2, slant: 2, out: [ 0.24, - 0.04, 1 ] },
		fine: [ { at: [ 0, 400, 150 ], reach: 90, cell: 3 }, { at: [ 90, - 80, 245 ], reach: 60, cell: 4 }, { at: [ 82, - 98, 40 ], reach: 80, cell: 5 } ],
		bare: { face: [ { at: [ 0, 398, 200 ], r: [ 48, 58, 60 ] }, { at: [ 60, 430, 136 ], r: 24 }, { at: [ 92, - 88, 262 ], r: 46 }, { at: [ 84, - 112, 70 ], r: [ 40, 22, 60 ] } ], nose: [ { at: [ 0, 388, 205 ], r: [ 26, 18, 24 ] } ] },
		marks: { nose: [ 388, 208 ], chin: [ 340, 190 ], corner: [ 22, 358, 188 ], head: [ 440, 120 ], tail: [ 20, - 108 ] },
	},
};
