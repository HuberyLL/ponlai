// The hawk: a scan of a mounted one, perched upright, its head turned to its right.
export default {
	file: 'thin/hawk.mesh', credit: '"Red-tailed Hawk" by Innovation Studio, Carnegie Mellon University ( CC BY 4.0 )', turn: [ 0, 10, 0 ],
	// ( how far its face runs out ahead of its eyes where the beak was cut off, and how full it is there: animal.mjs, faced )
	face: { long: 1, full: 2 },
	sleeves: { hawk: {
		sort: 'body', side: 'left', stray: 0.12, plain: [ [ 'snout', 'tip' ] ],
		knots: { snout: [ - 0.03, 0.23, 0.118 ], eye: [ - 0.019, 0.237, 0.109 ], gape: [ - 0.012, 0.238, 0.102 ], nape: [ 0, 0.218, 0.083 ], breast: [ 0, 0.175, 0.055 ], waist: [ 0, 0.11, - 0.01 ], vent: [ 0, 0.055, - 0.09 ], tip: [ 0, 0.028, - 0.135 ] },
		reach: { snout: 0.04, eye: 0.045, gape: 0.048, nape: 0.06, breast: 0.1, waist: 0.105, vent: 0.08, tip: 0.05 },
		eye: { at: [ - 0.004, 0.242, 0.13 ], r: 0.0068 },
		without: [ { at: [ - 0.046, 0.222, 0.131 ], r: 0.026, over: true }, { at: [ - 0.03, - 0.02, - 0.02 ], r: 0.052, over: true }, { at: [ 0.045, - 0.02, - 0.02 ], r: 0.052, over: true }, { at: [ 0, - 0.12, 0.04 ], r: 0.09, over: true } ],
	} },
};
