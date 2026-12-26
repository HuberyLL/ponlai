// The dog: a sculpted bare skin in one piece, standing, its mouth open. Its own units; x to its left, y up, z ahead.
export default {
	file: 'scans/canine_model.glb', credit: '"Canine model" by Lova Dahn ( CC BY 4.0 )', nodes: [ 'Body' ], horn: [ 'Claws' ], scale: 1000,
	ridges: {
		// the lips' edges, from the middle to the corner of the mouth
		upperLip: [ [ 0, 311.8, 371 ], [ 8.2, 311, 368 ], [ 12.2, 310.3, 360 ], [ 14.9, 310.6, 352 ], [ 16.9, 311.9, 344 ], [ 17.6, 313.1, 336 ], [ 17, 312.6, 332.5 ] ],
		lowerLip: [ [ 0, 298.1, 363.6 ], [ 4.2, 297.8, 363.8 ], [ 8.4, 298.9, 360 ], [ 10.2, 300, 356 ], [ 10.6, 304.3, 348 ], [ 12.6, 309, 340 ], [ 13.9, 311.6, 335.6 ], [ 17, 312.6, 332.5 ] ],
	},
	inside: { at: [ 0, 331, 325 ], within: [ 'upperLip', 'lowerLip' ] },
	joints: {
		tail: [ [ 0, 312, - 185 ], [ 0, 308, - 307 ], [ 0, 306, - 430 ] ], croup: [ 0, 335, - 115 ], loin: [ 0, 332, - 45 ], back: [ 0, 338, 55 ],
		nape: [ [ 0, 315, 150 ], [ 0, 341, 203 ], [ 0, 362, 256 ] ],
		nose: [ 0, 329, 386.4 ], jaw: [ 0, 338, 288 ], chin: [ 0, 295, 358 ], ear: [ 36, 392, 282 ], earTip: [ 46.2, 446.8, 296 ],
		blade: [ 19, 361, 128 ], shoulder: [ 46, 262, 163 ], elbow: [ 40.5, 188, 126 ], wrist: [ 27.8, 58, 128 ], knuckle: [ 33.2, 14, 146 ], finger: [ 36, 7, 176 ],
		hip: [ 34, 302, - 148 ], knee: [ 44.1, 192, - 120 ], hock: [ 41, 100, - 213 ], ball: [ 49.7, 14, - 205 ], toe: [ 53, 7, - 164 ],
	},
	neck: { withers: [ 0, 371, 140 ], breast: [ 0, 262, 185 ], poll: [ 0, 399, 264 ], throat: [ 0, 308, 290 ] },
	places: {
		eye: [ [ 14.6, 360, 325.1 ], [ 16.1, 363.6, 325.7 ], [ 21.3, 365.4, 324.5 ], [ 24.6, 364.6, 322.5 ], [ 25.7, 362.2, 321.1 ], [ 23.9, 358.5, 322.4 ], [ 19.4, 357, 324.1 ], [ 15.9, 357.9, 324.7 ] ],
		nose: [ [ 0, 336.3, 380 ], [ 0, 329, 386.4 ], [ 0, 320.5, 380.3 ], [ 10.5, 330, 376 ] ], nostril: [ [ 2, 326.5, 384.3 ], [ 4.5, 328, 385.4 ], [ 9, 326, 380.5 ], [ 6, 322, 378.7 ] ],
		ear: [ [ 29.5, 391, 288.3 ], [ 29.9, 427.9, 291.3 ], [ 46.2, 446.4, 297.2 ], [ 54.7, 421, 289.8 ], [ 48.1, 387.6, 277.9 ] ],
	},
	// the bones that its lines, ears and paws go with, where that is not the head ( none: the skin passes there from one to the next )
	follows: { chin: 'jaw', tongue: 'jaw', lowerLip: 'jaw', ear: 'ear', earInner: null, earOuter: null, earRoot: null, earBack: null, tragus: null, fore: 'fingers', hind: 'toes' },
	// lines over its skin that every animal pulled from it gives its own of, joint for joint
	lines: {
		// in the middle: the nose's tip, its pad's upper edge, the bridge, the stop's foot, the brow, the crown, the back of the skull
		crest: [ [ 0, 329, 386.4 ], [ 0, 336.3, 380 ], [ 0, 338.5, 376 ], [ 0, 345, 365 ], [ 0, 353, 349 ], [ 0, 358, 338.5 ], [ 0, 366, 331.5 ], [ 0, 377, 325 ], [ 0, 387, 310 ], [ 0, 396, 294 ], [ 0, 401.5, 281 ], [ 0, 399.5, 265 ] ],
		// from the nose's tip over its foot to the upper lip
		furrow: [ [ 0, 329, 386.4 ], [ 0, 324.5, 383.6 ], [ 0, 320.5, 380.3 ], [ 0, 316, 375.3 ], [ 0, 312.3, 371.5 ] ],
		// from the lower lip round the chin and back under the jaw
		chin: [ [ 0, 298.1, 363.8 ], [ 0, 295, 364.3 ], [ 0, 292.3, 357 ], [ 0, 295.5, 341 ], [ 0, 301.5, 326 ], [ 0, 304.3, 311 ] ],
		// inside the mouth, in the middle: over the palate to the throat, and back over the tongue's bed to the lower lip
		palate: [ [ 0, 312.3, 370.6 ], [ 0, 318.9, 365.2 ], [ 0, 325.7, 353.5 ], [ 0, 330.3, 341.7 ], [ 0, 331.4, 337.8 ], [ 0, 331, 317.4 ], [ 0, 330.3, 313.2 ], [ 0, 325.1, 308.4 ], [ 0, 317.7, 304.9 ] ],
		tongue: [ [ 0, 313.6, 305.6 ], [ 0, 311.6, 326 ], [ 0, 303.2, 337 ], [ 0, 298.5, 347 ], [ 0, 295.2, 352.7 ], [ 0, 292.9, 355.7 ], [ 0, 296.4, 359.6 ], [ 0, 298.3, 363.6 ] ],
		// the ear's two edges from where it stands free down to the notch between them
		earInner: [ [ 23.7, 403, 285.8 ], [ 26, 394.4, 287.5 ], [ 30, 390.5, 288 ], [ 34.6, 387, 285.6 ], [ 38, 385, 281.5 ] ],
		earOuter: [ [ 53.3, 398, 280 ], [ 50, 393, 278 ], [ 49.5, 388, 278 ], [ 46, 386, 278.5 ], [ 38, 385, 281.5 ] ],
		// before the ear, from the notch down to the cheek's arch
		tragus: [ [ 39, 383, 283 ], [ 42, 377, 285.3 ], [ 45.5, 367, 290.7 ], [ 47, 356, 290.1 ], [ 47, 347, 287 ] ],
		// the outer side of the ear's foot, from its outer edge down to the cheek; and its back
		earRoot: [ [ 51.5, 390, 275 ], [ 50, 384, 274 ], [ 49, 380, 272 ], [ 47.8, 374, 274 ], [ 47.2, 366, 276 ], [ 48, 356, 281 ] ],
		earBack: [ [ 44.5, 392, 262 ], [ 45, 385, 262 ], [ 44.7, 378, 262 ], [ 44, 370, 262 ] ],
		// the lids' edges from the inner corner to the outer one
		lidAbove: [ [ 14.6, 360, 325.1 ], [ 15.3, 362.4, 325.4 ], [ 17.3, 364.2, 325.5 ], [ 19.9, 365.2, 325 ], [ 22.6, 365.3, 323.9 ], [ 24.6, 364.6, 322.5 ], [ 25.7, 362.2, 321.1 ] ],
		lidBelow: [ [ 14.6, 360, 325.1 ], [ 15.1, 358.7, 324.9 ], [ 17.1, 357.2, 324.5 ], [ 19.4, 357, 324.1 ], [ 21.7, 357.5, 323.4 ], [ 23.7, 358.6, 322.4 ], [ 25.2, 360.3, 321.5 ], [ 25.7, 362.2, 321.1 ] ],
		brow: [ [ 10, 372, 327 ], [ 18, 374.5, 324.5 ], [ 26, 373, 319 ], [ 32, 367, 312 ] ],
	},
	// its ears stand: the axis from the head to the tip; above `free` of its height an ear is a sheet all round
	ear: { foot: [ 33, 372, 303 ], tip: [ 46.2, 446.8, 296 ], free: 0.4, about: 26 },
	// its nose, with places on it that every animal has: down the middle from the tip up over the pad, and from the tip
	// down to the lip; the slit's end; the nostril's rim above, below, without and within; the wing, behind it, below it
	nose: { low: [ 0, 317, 375 ], high: [ 13, 342, 390 ], at: [ [ 0, 329, 386.4 ], [ 0, 333.5, 384 ], [ 0, 336.3, 380 ], [ 0, 338.5, 376 ], [ 0, 324.5, 383.6 ], [ 0, 320.5, 380.3 ], [ 0, 316, 375.3 ], [ 10.6, 326, 376.2 ], [ 4.5, 328.4, 385.5 ], [ 4.7, 322.3, 379.3 ], [ 7.2, 324.5, 380.5 ], [ 1.8, 326, 383.6 ], [ 9.3, 329, 380 ], [ 10.5, 330, 376 ], [ 8.1, 320, 377 ] ] },
	// its paws: the knuckles, and the box that holds what lies before them
	paws: {
		fore: { at: [ 35.5, 0, 141 ], low: [ 0, - 5, 133 ], high: [ 80, 22, 200 ] },
		hind: { at: [ 53, 0, - 196 ], low: [ 0, - 5, - 200 ], high: [ 100, 22, - 140 ] },
	},
};
