// A lion's head on a fountain, its mouth open: the face alone, which stands out of the wall half as far as a lion's would, and is drawn out by half here. x to its left, y up, z ahead. Of its head alone a shape is made ( lay.mjs, `only` ).
export default {
	file: 'thin/leo-even.mesh',
	credit: '"Meet Leo!" by JackMGlauser ( CC BY 4.0 )',
	near: 0.4,
	one: true,
	only: true,
	ridges: {
		upperLip: [ [ 0, - 41.5, 128.3 ], [ 7.1, - 44.7, 127.5 ], [ 14.7, - 46.1, 123.8 ], [ 21.1, - 45.8, 119.8 ], [ 24.7, - 44.8, 108 ], [ 25.7, - 42, 92.8 ], [ 28.9, - 39.9, 83.3 ], [ 28.6, - 48.8, 69.7 ], [ 29.8, - 59.7, 63.3 ] ],
		lowerLip: [ [ 0, - 69, 104 ], [ 5, - 68.6, 102.4 ], [ 10, - 68, 99 ], [ 16.7, - 67.9, 89.8 ], [ 21.5, - 66.1, 78.1 ], [ 25.9, - 63.8, 71.5 ], [ 29.8, - 59.7, 63.3 ] ],
	},
	inside: {
		at: [ 5.1, - 42.9, 82 ],
		within: [ 'upperLip', 'lowerLip' ],
	},
	joints: {
		nose: [ 0, - 19.7, 149.4 ],
		jaw: [ 0, - 49.7, 55.9 ],
		chin: [ 0, - 83.8, 103.9 ],
		ear: [ 51.1, 34.3, 56.4 ],
		earTip: [ 33.5, 54.8, 58.9 ],
		nape: [ [ 0, 0, 0 ] ],
	},
	places: {
		eye: [ [ 16.8, 8.1, 79.4 ], [ 19.6, 12.6, 81.4 ], [ 27.2, 15.7, 89.2 ], [ 32, 14.6, 82.8 ], [ 34, 12.1, 75.3 ], [ 34.5, 7.6, 83.5 ], [ 29.8, 4.3, 86.5 ], [ 22.8, 4.7, 86.4 ] ],
		nose: [ [ 0, - 11.9, 143.9 ], [ 0, - 22.1, 149.4 ], [ 0, - 29.6, 141.7 ], [ 10.4, - 15, 142.1 ] ],
		nostril: [ [ 6.4, - 18.2, 148.2 ], [ 7.9, - 17.2, 146.4 ], [ 10.4, - 15.9, 142.7 ], [ 7.2, - 25.5, 144.6 ] ],
	},
	beyond: [ { at: [ 0, - 24.9, 68.5 ], way: [ 0, 0, - 1 ] }, { at: [ 0, 54, 74.7 ], way: [ 0, 1, 0 ] }, { at: [ 0, - 78.9, 74.7 ], way: [ 0, - 1, 0 ] } ],
	tail: false,
};
