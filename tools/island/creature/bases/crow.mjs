// The crow: a scan of a mounted one, its beak to the ground.
export default {
	file: 'thin/crow.mesh', credit: '"American Crow" by Innovation Studio, Carnegie Mellon University ( CC BY 4.0 )', turn: [ 0, - 58, 0 ],
	// ( how far its face runs out ahead of its eyes where the beak was cut off, and how full it is there: animal.mjs, faced )
	face: { long: 0.95, full: 1.9 },
	sleeves: { crow: {
		sort: 'body', side: 'left', stray: 0.12, plain: [ [ 'snout', 'tip' ] ],
		knots: { snout: [ - 0.079, 0.042, 0.222 ], eye: [ - 0.071, 0.059, 0.211 ], gape: [ - 0.066, 0.066, 0.2 ], nape: [ - 0.055, 0.068, 0.165 ], breast: [ - 0.045, 0.056, 0.12 ], waist: [ - 0.044, 0.042, 0.05 ], vent: [ - 0.044, 0.042, - 0.03 ], tip: [ - 0.046, 0.034, - 0.07 ] },
		reach: { snout: 0.034, eye: 0.04, gape: 0.042, nape: 0.05, breast: 0.065, waist: 0.075, vent: 0.06, tip: 0.04 },
		eye: { at: [ - 0.048, 0.062, 0.213 ], r: 0.0046 },
		without: [ { at: [ - 0.084, 0.012, 0.228 ], r: 0.027, over: true }, { at: [ - 0.064, - 0.022, 0.05 ], r: 0.028, over: true }, { at: [ - 0.006, - 0.016, 0.05 ], r: 0.028, over: true }, { at: [ - 0.03, 0, - 0.085 ], r: 0.034, over: true } ],
	} },
};
