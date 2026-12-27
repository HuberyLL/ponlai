// The lion of stone that sits before a gate: a broad flat snout, eyes deep under a brow of curls, a mouth open to its corners. x to its left, y up, z ahead.
// Of its head alone a shape is made ( lay.mjs, `only` ); its ears hang among the curls of its mane and are left out.
export default {
	file: 'thin/stone-lion.mesh', credit: '"Stone Lion" by Game industry veteran ( CC BY 4.0 )', turn: [ 0, - 91.97, 1.37 ], scale: 10, move: [ 166.21, - 101.643, - 41.802 ], near: 0.5,
	only: true, tail: false, finest: 0.012,
	ridges: {
		upperLip: [ [ 0, - 16.2, 27.6 ], [ 8, - 16.7, 28.2 ], [ 15, - 17.6, 27.1 ], [ 19.6, - 16.8, 22 ], [ 20, - 14.2, 17.5 ], [ 20.9, - 13.1, 13 ], [ 21.8, - 11.7, 9 ], [ 21.5, - 9, 5 ], [ 22.7, - 6.6, 2 ], [ 25.5, - 5.2, - 1 ], [ 26.3, - 6.4, - 4 ], [ 23.9, - 9, - 5.2 ] ],
		lowerLip: [ [ 0, - 27, 16 ], [ 8, - 27, 14.4 ], [ 13.1, - 24.2, 12.4 ], [ 16.2, - 19.4, 8 ], [ 17.8, - 16.4, 4 ], [ 19.1, - 14.3, 0 ], [ 22, - 11, - 4 ], [ 23.9, - 9, - 5.2 ] ],
	},
	inside: { at: [ 3, - 19, 4 ], within: [ 'upperLip', 'lowerLip' ] },
	// ( its skull lies far back under the mane: the face is a mask before it )
	joints: { nape: [ [ 0, 2, - 68 ] ], nose: [ 0, - 8, 30 ], jaw: [ 0, - 6, - 42 ], chin: [ 0, - 32, 11 ] },
	places: {
		eye: [ [ 15.8, - 3.4, 25 ], [ 19.6, 0.6, 22 ], [ 21.5, 3.4, 18 ], [ 23.1, 5.3, 14.6 ], [ 22.6, 4.4, 12 ], [ 21, 0.6, 14.4 ], [ 19.3, - 2.4, 18 ], [ 17.2, - 4.8, 22 ] ],
		nose: [ [ 0, - 2.6, 33 ], [ 0, - 8, 35.1 ], [ 0, - 14.6, 30.4 ], [ 14.4, - 10, 30.5 ] ], nostril: [ [ 4.6, - 14.4, 29.8 ], [ 8.4, - 11.8, 33 ], [ 10.6, - 13, 32.2 ], [ 8, - 14.8, 30.5 ] ],
	},
	// ( the mane behind and above, the breast below; and the curls of its beard )
	beyond: [ { at: [ 0, 34, 22 ], way: [ 0, 0.8, - 0.6 ] }, { at: [ 0, - 38, 0 ], way: [ 0, - 1, 0 ] }, { at: [ 0, 0, - 14 ], way: [ 0, 0, - 1 ] } ],
	away: [ { at: [ 20, - 25, 4 ], reach: 6 }, { at: [ 22, - 22, - 1 ], reach: 6 }, { at: [ 24, - 18.5, - 7 ], reach: 6 } ],
};
