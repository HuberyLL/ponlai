// The owl: a scan of a mounted one on a branch, its head turned to its right.
export default {
	file: 'thin/horned-owl.mesh', credit: '"Great Horned Owl" by Innovation Studio, Carnegie Mellon University ( CC BY 4.0 )', turn: [ 0, - 27, 0 ],
	// ( how far its face runs out ahead of its eyes where the beak was cut off, and how full it is there: animal.mjs, faced )
	face: { long: 0.78, full: 3 },
	sleeves: { owl: {
		sort: 'body', side: 'left', stray: 0.12, plain: [ [ 'snout', 'tip' ] ],
		knots: { snout: [ - 0.075, 0.108, 0.17 ], eye: [ - 0.058, 0.114, 0.155 ], gape: [ - 0.047, 0.118, 0.143 ], nape: [ - 0.026, 0.108, 0.105 ], breast: [ - 0.022, 0.092, 0.06 ], waist: [ - 0.022, 0.065, - 0.01 ], vent: [ - 0.02, 0.034, - 0.09 ], tip: [ - 0.015, 0.018, - 0.14 ] },
		reach: { snout: 0.055, eye: 0.085, gape: 0.1, nape: 0.105, breast: 0.1, waist: 0.105, vent: 0.08, tip: 0.05 },
		eye: { at: [ - 0.035, 0.122, 0.178 ], r: 0.012 },
		without: [ { at: [ - 0.09, 0.1, 0.182 ], r: 0.022, over: true }, { at: [ - 0.02, - 0.07, 0 ], r: 0.072, over: true }, { at: [ 0.09, - 0.02, 0 ], r: 0.05, over: true }, { at: [ 0.05, - 0.02, - 0.12 ], r: 0.05, over: true } ],
	} },
};
