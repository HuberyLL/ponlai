// The cat: a sculpted bare skin, standing, its mouth shut, its tail straight behind it. Its own units; x to its left, y up, z ahead.
// Its eyes are holes, each with a clean rim, which an animal's own lids are drawn from ( refine.mjs ); its claws are apart from the skin.
export default {
	file: 'scans/cat_model.glb', credit: '"Cat Model" by Lova Dahn ( CC BY 4.0 )', nodes: [ 'Object_4', 'Object_5' ], horn: [ 'Object_7' ], scale: 1000,
	mouth: { gums: [ 'Object_15' ], tongue: [ 'Object_25' ], teeth: { head: [ 'Object_23' ], jaw: [ 'Object_21' ] } },
	// the lips' edges, from the middle to the corner, and a place in the mouth between them ( it is shut )
	ridges: {
		upperLip: [ [ 0, 421, 475.6 ], [ 6, 418.4, 473 ], [ 12, 416.4, 466.4 ], [ 18, 417, 458 ], [ 24, 423, 444.6 ], [ 28, 424, 434 ] ],
		lowerLip: [ [ 0, 422, 471 ], [ 6, 421.4, 468 ], [ 12, 421.6, 460 ], [ 18, 421.6, 448 ], [ 24, 425, 439 ], [ 28, 424, 434 ] ],
	},
	inside: { at: [ 3, 461, 428 ], within: [ 'upperLip', 'lowerLip' ] },
	joints: {
		tail: [ [ 0, 424, - 285 ], [ 0, 421, - 498 ], [ 0, 421, - 711 ] ], croup: [ 0, 450, - 150 ], loin: [ 0, 450, - 40 ], back: [ 0, 436, 90 ],
		nape: [ [ 0, 398, 250 ], [ 0, 440, 300 ], [ 0, 478, 345 ] ],
		nose: [ 0, 441, 487 ], jaw: [ 0, 450, 375 ], chin: [ 0, 420, 462 ], ear: [ 58, 505, 385 ], earTip: [ 84, 586, 418 ], eye: [ 35.2, 474.9, 439 ], look: [ 37.4, 474.9, 450 ],
		blade: [ 22, 452, 215 ], shoulder: [ 58, 338, 255 ], elbow: [ 55, 236, 182 ], wrist: [ 47, 68, 196 ], knuckle: [ 56, 22, 222 ], finger: [ 59, 9, 254 ],
		hip: [ 42, 392, - 205 ], knee: [ 62, 262, - 152 ], hock: [ 58, 128, - 300 ], ball: [ 60, 22, - 262 ], toe: [ 62, 9, - 222 ],
	},
	neck: { withers: [ 0, 465, 238 ], breast: [ 0, 343, 270 ], poll: [ 0, 540, 352 ], throat: [ 0, 411, 380 ] },
	marks: { nose: [ '', 0, 443, 487 ], chin: [ '', 0, 410, 460 ], corner: [ '', 27, 422, 431 ], head: [ '', 0, 478, 460 ] },
	eye: { at: [ 35.2, 474.9, 439 ], ball: 16.3 },
	// places that every shape has that the shared skin is laid onto ( lay.mjs ): the lids' edge, from the inner corner over the top to the outer one and
	// back below; the nose's upper edge, its tip, its foot, its side; the nostril's inner end, its roof, its outer end, its floor; the ear's rim: where it begins before, its
	// front edge, the tip, the outer edge, the notch
	places: {
		eye: [ [ 20.6, 469, 451.2 ], [ 21.6, 477.8, 451.5 ], [ 39.1, 483.9, 456.6 ], [ 48.5, 482.8, 451.6 ], [ 50.4, 479.1, 448 ], [ 48.2, 471.6, 450.7 ], [ 39.1, 464.3, 453.1 ], [ 27.5, 463.5, 451.5 ] ],
		nose: [ [ 0, 449, 482.5 ], [ 0, 441, 487 ], [ 0, 428, 481 ], [ 14.5, 441.5, 478 ] ], nostril: [ [ 4.6, 434.8, 487.7 ], [ 9, 437, 486.7 ], [ 13, 440.3, 480.3 ], [ 6.5, 433, 480.6 ] ],
		ear: [ [ 56.6, 514.8, 401.3 ], [ 52.7, 566.1, 415.7 ], [ 86.2, 587, 420.4 ], [ 97.8, 551.8, 390.7 ], [ 86, 505.9, 386.5 ] ],
	},
	cell: 4,
	fine: [ { at: [ 35, 476, 448 ], reach: 24, cell: 0.9 }, { at: [ 0, 443, 478 ], reach: 26, cell: 1 }, { at: [ 0, 464, 452 ], reach: 58, cell: 1.2 }, { at: [ 0, 452, 430 ], reach: 80, cell: 2 }, { at: [ 74, 540, 398 ], reach: 60, cell: 1.8 }, { at: [ 57, 14, 232 ], reach: 40, cell: 1.8 }, { at: [ 61, 14, - 244 ], reach: 40, cell: 1.8 } ],
	bare: {
		// ( the black of the lips, along both their edges )
		lip: [ { kind: 'cord', name: 'upper', points: [ [ 0, 421, 475.6 ], [ 6, 418.4, 473 ], [ 12, 416.4, 466.4 ], [ 18, 417, 458 ], [ 24, 423, 444.6 ], [ 28, 424, 434 ] ], r: [ 1.2, 1.4, 1.6, 1.7, 1.8, 1.8 ], base: true }, { kind: 'cord', name: 'lower', points: [ [ 0, 422, 471 ], [ 6, 421.4, 468 ], [ 12, 421.6, 460 ], [ 18, 421.6, 448 ], [ 24, 425, 439 ], [ 28, 424, 434 ] ], r: [ 1.8, 2, 2.2, 2.2, 2, 1.8 ], base: true } ],
		nose: [ { kind: 'ball', name: 'nose', at: [ 0, 445, 484 ], r: [ 10, 8.5, 10 ], base: true } ],
		pad: [ { kind: 'ball', name: 'fore', at: [ 57, - 1, 232 ], r: [ 26, 6, 34 ], base: true }, { kind: 'ball', name: 'hind', at: [ 61, - 1, - 244 ], r: [ 26, 6, 34 ], base: true } ],
	},
	soft: { nose: 2, pad: 1.4 },
};
