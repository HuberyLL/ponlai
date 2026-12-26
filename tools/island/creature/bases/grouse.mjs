// The grouse: a scan of a mounted one in its stride, long in its body as fowls are.
export default {
	file: 'thin/grouse.mesh', credit: '"Sage Grouse" by Innovation Studio, Carnegie Mellon University ( CC BY 4.0 )', turn: [ 0, 46, 0 ],
	// ( how far its face runs out ahead of its eyes where the beak was cut off, and how full it is there: animal.mjs, faced )
	face: { long: 1, full: 1.9 },
	sleeves: { grouse: {
		sort: 'body', side: 'left', stray: 0.12, plain: [ [ 'snout', 'tip' ] ],
		knots: { snout: [ 0, 0.087, 0.208 ], eye: [ - 0.006, 0.093, 0.195 ], gape: [ - 0.01, 0.094, 0.183 ], nape: [ - 0.014, 0.08, 0.152 ], breast: [ - 0.006, 0.036, 0.095 ], waist: [ 0, 0.012, 0 ], vent: [ 0.01, 0.015, - 0.1 ], tip: [ 0.014, 0.01, - 0.145 ] },
		reach: { snout: 0.03, eye: 0.034, gape: 0.037, nape: 0.045, breast: 0.09, waist: 0.095, vent: 0.07, tip: 0.045 },
		eye: { at: [ 0.011, 0.097, 0.193 ], r: 0.0046 },
		without: [ { at: [ 0.008, 0.077, 0.226 ], r: 0.02, over: true }, { at: [ 0, - 0.095, 0 ], r: 0.036, over: true }, { at: [ 0.012, - 0.08, - 0.075 ], r: 0.04, over: true } ],
	} },
};
