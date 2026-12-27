// The pixiu of a mausoleum: a winged beast of stone, its head thrown up, its mouth wide open. x to its left, y up, z ahead. Of its head alone a shape is made ( lay.mjs, `only` ); its beard and what lies along its skull are left out.
export default {
	file: 'thin/pixiu-even.mesh',
	credit: '"Mausoleum Pi Xiu Sculpture" by CGTOMY ( CC BY 4.0 )',
	near: 0.4,
	one: true,
	only: true,
	ridges: {
		upperLip: [ [ 0, 10.9, 60.1 ], [ 9.1, 10.8, 59.6 ], [ 15.7, 10.8, 58.1 ], [ 21.5, 12.7, 55.2 ], [ 22, 12.1, 54.1 ], [ 22.4, 7.2, 47.7 ], [ 23.6, 1.7, 45.1 ], [ 24.7, - 4.1, 40.6 ], [ 22.6, - 8.3, 36.4 ], [ 22.4, - 9.5, 36.7 ] ],
		lowerLip: [ [ 0, - 10.6, 63.1 ], [ 5.6, - 11, 63 ], [ 12.4, - 10.6, 61.6 ], [ 15.7, - 12.1, 59.1 ], [ 18.9, - 14.4, 52.4 ], [ 20.9, - 12.4, 48 ], [ 23, - 12, 41.7 ], [ 22.4, - 9.7, 36.8 ], [ 22.4, - 9.5, 36.7 ] ],
	},
	inside: {
		at: [ 3.1, - 3.2, 48.3 ],
		within: [ 'upperLip', 'lowerLip' ],
	},
	joints: {
		nose: [ 0, 23.9, 57.8 ],
		jaw: [ 0, 0.2, 16.1 ],
		chin: [ 0, - 19.4, 59.2 ],
		ear: [ 24.2, 7.7, 6.3 ],
		earTip: [ 23.5, 9.7, - 2.2 ],
		nape: [ [ 0, 0, 0 ] ],
	},
	places: {
		eye: [ [ 11.7, 22.1, 39.7 ], [ 12.2, 26.7, 36.7 ], [ 14.5, 28.6, 30.5 ], [ 19, 27.4, 27.7 ], [ 23.1, 23.7, 26.5 ], [ 23.3, 20.3, 30.9 ], [ 20.4, 18.2, 35.8 ], [ 16, 19.3, 38.8 ] ],
		nose: [ [ 0, 29.8, 54.5 ], [ 0, 24.6, 58.6 ], [ 0, 17.2, 58.5 ], [ 12.7, 25.6, 52.7 ] ],
		nostril: [ [ 7, 26.9, 56.9 ], [ 8.6, 28.2, 54.1 ], [ 12.6, 26.1, 52.9 ], [ 9.3, 28, 52.7 ] ],
		ear: [ [ 26.4, 10.6, 13 ], [ 22.9, 13.2, 7.5 ], [ 23.5, 9.7, - 2.2 ], [ 23.9, 5.8, - 2.1 ], [ 26.4, 6.2, 8.5 ] ],
	},
	beyond: [ { at: [ 0, - 3.9, - 10.8 ], way: [ 0, 0, - 1 ] }, { at: [ 0, - 30.1, 21.6 ], way: [ 0, - 1, 0 ] } ],
	away: [ { at: [ 0, - 30.1, 50.1 ], reach: 10 }, { at: [ 9.3, - 6.9, 62.5 ], reach: 5.4 } ],
	tail: false,
};
