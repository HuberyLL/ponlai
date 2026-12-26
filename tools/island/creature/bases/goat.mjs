// The goat: a sculpted bare skin, standing, its mouth open, on cloven hooves. Its own units; x to its left, y up, z ahead.
// Its lids are the skin's own, about an eyeball that the model has apart from it; so are its hooves.
export default {
	file: 'scans/goat_model.glb', credit: '"Goat Model" by Lova Dahn ( CC BY 4.0 )', nodes: [ 'Object_14', 'Object_15', 'Object_16' ], scale: 1000,
	joints: {
		tail: [ [ 0, 652, - 418 ], [ 0, 645, - 465 ], [ 0, 633, - 516 ] ], croup: [ 0, 672, - 262 ], loin: [ 0, 664, - 98 ], back: [ 0, 640, 70 ],
		nape: [ [ 0, 612, 262 ], [ 0, 668, 332 ], [ 0, 738, 392 ], [ 0, 806, 440 ] ],
		nose: [ 0, 742, 664 ], jaw: [ 0, 794, 498 ], chin: [ 0, 688, 630 ], ear: [ 58, 858, 482 ], earTip: [ 136, 892, 488 ], eye: [ 46.1, 836, 557.6 ], look: [ 63.3, 835, 567.6 ],
		blade: [ 44, 694, 168 ], shoulder: [ 86, 520, 296 ], elbow: [ 84, 418, 200 ], wrist: [ 60, 246, 204 ], knuckle: [ 58, 72, 200 ], finger: [ 58, 6, 256 ],
		hip: [ 70, 604, - 330 ], knee: [ 98, 432, - 236 ], hock: [ 92, 268, - 372 ], ball: [ 98, 72, - 364 ], toe: [ 98, 6, - 306 ],
	},
	// the lips' edges, from the middle to the corner, and a place in the mouth between them
	ridges: {
		upper: [ [ 0, 717, 665 ], [ 17, 723, 656 ], [ 24, 729, 640 ], [ 26, 735, 622 ], [ 27, 733, 607 ], [ 26, 725, 599.5 ] ],
		lower: [ [ 0, 683, 640 ], [ 11.5, 687, 637 ], [ 15, 697, 624 ], [ 19.5, 708, 610 ], [ 24, 719, 601 ], [ 26, 725, 599.5 ] ],
	},
	inside: { at: [ 4, 700, 612 ], within: [ 'upper', 'lower' ] },
	// ( the rest is told of it with its mouth shut )
	neck: { withers: [ 0, 727, 196 ], breast: [ 0, 517, 347 ], poll: [ 0, 855, 436 ], throat: [ 0, 735, 458 ] },
	marks: { nose: [ '', 0, 735, 677 ], chin: [ '', 0, 706, 648 ], corner: [ '', 26, 725, 599.5 ], head: [ '', 0, 832, 560 ] },
	eye: { at: [ 46.1, 836, 557.6 ], ball: 14.6 },
	// ( its hooves are taken as they are, feet.mjs )
	hooves: true, tail: false,
	places: {
		eye: [ [ 46.3, 830.5, 573.7 ], [ 49.5, 838.1, 571.3 ], [ 57.9, 844.4, 567.9 ], [ 62.9, 842.2, 560 ], [ 60.3, 835.1, 551.1 ], [ 57, 828.1, 553.2 ], [ 55, 825.4, 564.9 ], [ 48.9, 826.6, 570.9 ] ],
		nose: [ [ 0, 752, 673 ], [ 0, 738, 677 ], [ 0, 729, 676 ], [ 24, 757, 645 ] ], nostril: [ [ 4.5, 733.5, 676.4 ], [ 13, 745.5, 672.5 ], [ 21.5, 757, 647.5 ], [ 15, 742.5, 658.3 ] ],
		ear: [ [ 69.5, 858.3, 514.1 ], [ 104, 895.1, 503.2 ], [ 136.2, 895.3, 477.6 ], [ 112.2, 860.1, 482 ], [ 57.7, 845.8, 501 ] ],
	},
	cell: 4.6,
	fine: [ { at: [ 46, 836, 558 ], reach: 26, cell: 1 }, { at: [ 0, 732, 665 ], reach: 34, cell: 1.3 }, { at: [ 0, 780, 580 ], reach: 120, cell: 2.4 }, { at: [ 100, 876, 486 ], reach: 60, cell: 2 }, { at: [ 58, 20, 236 ], reach: 46, cell: 2.2 }, { at: [ 98, 20, - 328 ], reach: 46, cell: 2.2 } ],
	bare: {
		nose: [ { kind: 'ball', name: 'nose', at: [ 0, 733, 673 ], r: [ 21, 14, 14 ], base: true } ],
		lid: [ { kind: 'ball', name: 'lid', at: [ 46.1, 836, 557.6 ], r: [ 16.6, 16.6, 16.6 ], base: true } ],
		hoof: [ { kind: 'ball', name: 'fore', at: [ 58, 2, 238 ], r: [ 42, 40, 44 ], base: true }, { kind: 'ball', name: 'hind', at: [ 98, 2, - 326 ], r: [ 42, 40, 44 ], base: true } ],
	},
	soft: { hoof: 1.6, lid: 0.8, nose: 5 },
};
