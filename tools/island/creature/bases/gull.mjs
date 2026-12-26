// The gull: a scan of a mounted one, its beak open and its head turned a little to its left. Of a bird the body alone is unrolled, up to where
// the beak begins and back to where the tail's feathers stand, its shut wings with it: beak, legs and feathers are made anew ( plucked.mjs ).
export default {
	file: 'thin/gull.mesh', credit: '"Herring Gull" by Innovation Studio, Carnegie Mellon University ( CC BY 4.0 )', turn: [ 0, - 48, 0 ],
	// ( how far its face runs out ahead of its eyes where the beak was cut off, and how full it is there: animal.mjs, faced )
	face: { long: 0.92, full: 1.9 },
	sleeves: { gull: {
		sort: 'body', side: 'right', stray: 0.12, plain: [ [ 'snout', 'tip' ] ],
		knots: { snout: [ 0.012, 0.096, 0.172 ], eye: [ 0.003, 0.105, 0.155 ], gape: [ - 0.003, 0.107, 0.142 ], nape: [ - 0.012, 0.09, 0.1 ], breast: [ - 0.004, 0.045, 0.06 ], waist: [ 0, 0.015, 0 ], vent: [ 0.02, - 0.005, - 0.09 ], tip: [ 0.03, - 0.025, - 0.14 ] },
		reach: { snout: 0.045, eye: 0.05, gape: 0.05, nape: 0.06, breast: 0.095, waist: 0.11, vent: 0.09, tip: 0.05 },
		eye: { at: [ 0.026, 0.112, 0.15 ], r: 0.0062 },
		without: [ { at: [ 0.027, 0.084, 0.205 ], r: 0.043, over: true }, { at: [ - 0.01, - 0.08, 0 ], r: 0.034, over: true }, { at: [ 0.045, - 0.08, - 0.03 ], r: 0.034, over: true } ],
	} },
};
