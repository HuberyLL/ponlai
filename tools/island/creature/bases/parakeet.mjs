// The parakeet: a scan of a mounted one, feather by feather, its head turned a little to its right: its body is taken smooth.
export default {
	file: 'thin/parakeet.mesh', credit: '"Cotorra argentina (Myiopsitta monachus)" by Museo [UV] Historia Natural ( CC BY 4.0 )', turn: [ 0, 5, 0 ],
	// ( how far its face runs out ahead of its eyes where the beak was cut off, and how full it is there: animal.mjs, faced )
	face: { long: 0.92, full: 2.2 },
	sleeves: { parakeet: {
		sort: 'body', side: 'left', stray: 0.12, plain: [ [ 'snout', 'tip' ] ],
		knots: { snout: [ - 77.36, - 1.265, 12.375 ], eye: [ - 77.345, - 1.25, 12.33 ], gape: [ - 77.335, - 1.25, 12.29 ], nape: [ - 77.32, - 1.3, 12.2 ], breast: [ - 77.29, - 1.39, 12.09 ], waist: [ - 77.28, - 1.515, 11.99 ], vent: [ - 77.27, - 1.63, 11.86 ], tip: [ - 77.26, - 1.69, 11.77 ] },
		reach: { snout: 0.1, eye: 0.115, gape: 0.12, nape: 0.14, breast: 0.17, waist: 0.19, vent: 0.14, tip: 0.09 },
		eye: { at: [ - 77.275, - 1.235, 12.36 ], r: 0.017 },
		without: [ { at: [ - 77.375, - 1.31, 12.42 ], r: 0.062, over: true }, { at: [ - 77.36, - 1.75, 12.09 ], r: 0.09, over: true }, { at: [ - 77.19, - 1.75, 12.09 ], r: 0.09, over: true } ],
	} },
};
