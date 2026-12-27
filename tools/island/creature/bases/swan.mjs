// The swan: a scan of a mounted one, its neck held straight up, its head turned to its right.
export default {
	file: 'thin/swan.mesh', credit: '"Tundra Swan" by Innovation Studio, Carnegie Mellon University ( CC BY 4.0 )', turn: [ 0, - 78, 0 ],
	// ( how far its face runs out ahead of its eyes where the beak was cut off, and how full it is there: animal.mjs, faced )
	face: { long: 1.15, full: 2 },
	sleeves: { swan: {
		sort: 'body', side: 'left', stray: 0.12, plain: [ [ 'snout', 'tip' ] ],
		knots: { snout: [ - 0.036, 0.688, 0.11 ], eye: [ - 0.026, 0.694, 0.09 ], gape: [ - 0.018, 0.694, 0.077 ], nape: [ 0.004, 0.672, 0.054 ], breast: [ 0.025, 0.36, 0.09 ], waist: [ 0.025, 0.285, 0.01 ], vent: [ 0.018, 0.235, - 0.16 ], tip: [ 0.005, 0.19, - 0.235 ] },
		via: { nape: [ [ 0.012, 0.6, 0.05 ], [ 0.02, 0.5, 0.055 ], [ 0.023, 0.43, 0.075 ] ] },
		reach: { snout: 0.034, eye: 0.038, gape: 0.04, nape: 0.045, breast: 0.13, waist: 0.15, vent: 0.12, tip: 0.07 },
		eye: { at: [ - 0.005, 0.698, 0.1 ], r: 0.0056 },
		without: [ { at: [ - 0.058, 0.678, 0.155 ], r: 0.05, over: true }, { at: [ - 0.06, 0.12, - 0.06 ], r: 0.055, over: true }, { at: [ 0.1, 0.12, - 0.06 ], r: 0.055, over: true } ],
	} },
};
