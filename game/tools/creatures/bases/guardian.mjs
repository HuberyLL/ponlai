// The guardian of a tomb: a beast of glazed earthenware, its head up, its mouth wide open: a broad snout with its nostrils on top, a bulging brow, fangs. x to its left, y up, z ahead.
// Its head alone is used; its ears are small cups that lie on its cheeks.
export default {
	file: 'thin/tomb-guardian.mesh', credit: '"Tomb Guardian" by laurashea ( CC BY 4.0 )', turn: [ 0, 130.93, - 2.24 ], scale: 100, move: [ - 188.019, - 22.538, - 579.261 ], near: 0.6,
	only: true,
	ridges: {
		upperLip: [ [ 0, 553.4, 36.3 ], [ 6, 553.6, 34.9 ], [ 13, 555, 33.4 ], [ 18.4, 556.5, 31 ], [ 20.3, 554.4, 26.5 ], [ 21.7, 551.6, 22 ], [ 23, 548.2, 16.5 ], [ 23.5, 544.4, 11.5 ], [ 24.3, 540.6, 8 ], [ 25.2, 536.8, 6.2 ] ],
		lowerLip: [ [ 0, 531.2, 36.6 ], [ 7, 531.6, 35.8 ], [ 13, 531.4, 33.4 ], [ 18.3, 530.6, 28 ], [ 19.9, 530.8, 22 ], [ 21.1, 531, 16 ], [ 23.2, 532.2, 11.4 ], [ 24.5, 534.2, 8 ], [ 25.2, 536.8, 6.2 ] ],
	},
	inside: { at: [ 3, 542, 20 ], within: [ 'upperLip', 'lowerLip' ] },
	joints: { nape: [ [ 0, 556, - 28 ] ], nose: [ 0, 570, 33 ], jaw: [ 0, 552, - 13 ], chin: [ 0, 523, 31 ], ear: [ 25, 572, - 14 ], earTip: [ 29, 582, - 19 ] },
	places: {
		eye: [ [ 14.6, 574, 13 ], [ 16.4, 578.6, 11 ], [ 18.6, 579, 7.5 ], [ 20.2, 577.4, 4 ], [ 21.7, 574.6, 0.5 ], [ 21.8, 572.3, 3 ], [ 21, 571.4, 6.5 ], [ 18.4, 571.8, 10.5 ] ],
		nose: [ [ 0, 580.5, 32.4 ], [ 0, 571, 37.5 ], [ 0, 557, 37.7 ], [ 13, 574, 27.7 ] ], nostril: [ [ 6.6, 573, 31.9 ], [ 9, 577.6, 30.7 ], [ 12.6, 575.4, 28 ], [ 9.6, 573.4, 28.1 ] ],
		ear: [ [ 26.4, 574, - 8.8 ], [ 23.2, 580.8, - 12 ], [ 26.2, 582, - 19 ], [ 30.4, 575, - 21.5 ], [ 28.5, 565.4, - 13.5 ] ],
	},
	// ( its horns, the curls behind them, and the neck that stands under its chin )
	sawn: [ { at: [ 9.7, 587.8, - 3 ], way: [ 0, 1, 0.23 ], tip: [ 10, 630, - 3 ] }, { at: [ 14, 586, - 27 ], way: [ 0, 1, - 0.2 ], tip: [ 14, 591, - 27 ] }, { at: [ 0, 516, 0 ], way: [ 0, - 1, - 0.2 ], tip: [ 0, 480, 10 ] } ],
	// ( where its head ends: the neck below, the slab behind it; and its horns )
	beyond: [ { at: [ 0, 600, 0 ], way: [ 0, 1, 0 ] }, { at: [ 0, 514, 0 ], way: [ 0, - 1, 0 ] }, { at: [ 0, 0, - 23 ], way: [ 0, 0, - 1 ] } ],
	away: [ { at: [ 10.5, 597, - 3 ], reach: 10.5 }, { at: [ - 1, 593, 1 ], reach: 6.5 }, { at: [ 14, 592, - 27 ], reach: 10 } ],
};
