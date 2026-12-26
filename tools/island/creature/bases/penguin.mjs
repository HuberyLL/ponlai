// The penguin: a scan of a mounted one, upright, its head turned to its right.
export default {
	file: 'thin/penguin.mesh', credit: '"Black-footed Penguin" by Innovation Studio, Carnegie Mellon University ( CC BY 4.0 )',
	// ( how far its face runs out ahead of its eyes where the beak was cut off, and how full it is there: animal.mjs, faced )
	face: { long: 0.95, full: 2 },
	sleeves: { penguin: {
		sort: 'body', side: 'left', stray: 0.12, plain: [ [ 'snout', 'tip' ] ], ups: { snout: [ 0, 1, 0 ], gape: [ 0.1, 1, 0 ], nape: [ 0.8, 0.5, - 0.35 ], breast: [ 0, 0.3, - 1 ], waist: [ 0, 0.15, - 1 ], tip: [ 0, 0.4, - 1 ] },
		knots: { snout: [ - 0.022, 0.182, 0.045 ], eye: [ - 0.006, 0.187, 0.042 ], gape: [ 0.004, 0.187, 0.04 ], nape: [ 0.014, 0.15, 0.036 ], breast: [ 0.016, 0.085, 0.022 ], waist: [ 0.018, 0, 0.012 ], vent: [ 0.02, - 0.1, - 0.022 ], tip: [ 0.02, - 0.145, - 0.055 ] },
		reach: { snout: 0.045, eye: 0.055, gape: 0.06, nape: 0.065, breast: 0.085, waist: 0.09, vent: 0.085, tip: 0.06 },
		eye: { at: [ - 0.012, 0.192, 0.072 ], r: 0.0055 },
		without: [ { at: [ - 0.05, 0.178, 0.05 ], r: 0.036, over: true }, { at: [ 0.105, - 0.01, 0.06 ], r: [ 0.028, 0.06, 0.09 ], over: true }, { at: [ - 0.075, - 0.02, 0.02 ], r: [ 0.026, 0.08, 0.06 ], over: true }, { at: [ - 0.03, - 0.17, 0.06 ], r: 0.05, over: true }, { at: [ 0.07, - 0.17, 0.06 ], r: 0.05, over: true } ],
	} },
};
