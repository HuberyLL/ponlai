// The eagle: a scan of a mounted one on a log, feather by feather, its head turned to its right: its body is taken smooth.
export default {
	file: 'thin/eagle.mesh', credit: '"Golden eagle" by Virtual Museums of Małopolska, CC0 1.0', turn: [ 0, - 32, 0 ],
	// ( how far its face runs out ahead of its eyes where the beak was cut off, and how full it is there: animal.mjs, faced )
	face: { long: 1, full: 2 },
	sleeves: { eagle: {
		sort: 'body', side: 'left', stray: 0.12, plain: [ [ 'snout', 'tip' ] ],
		knots: { snout: [ - 0.105, 0.772, 0.3 ], eye: [ - 0.075, 0.79, 0.29 ], gape: [ - 0.045, 0.8, 0.28 ], nape: [ 0.03, 0.785, 0.21 ], breast: [ 0.05, 0.67, 0.09 ], waist: [ 0.045, 0.51, - 0.04 ], vent: [ 0.03, 0.38, - 0.2 ], tip: [ 0.01, 0.28, - 0.32 ] },
		reach: { snout: 0.085, eye: 0.1, gape: 0.105, nape: 0.13, breast: 0.22, waist: 0.27, vent: 0.21, tip: 0.11 },
		eye: { at: [ - 0.08, 0.786, 0.335 ], r: 0.013 },
		without: [ { at: [ - 0.146, 0.745, 0.31 ], r: 0.046, over: true }, { at: [ - 0.1, 0.2, 0.05 ], r: 0.12, over: true }, { at: [ 0.13, 0.2, - 0.02 ], r: 0.12, over: true } ],
	} },
};
