// The carp: a scan of a real one, its mouth pushed out. The fins are left off its body: they are made anew ( fins.mjs ).
export default {
	file: 'thin/carp.mesh', credit: '"コイ Carp" ( Cyprinus carpio ) by ffish.asia / floraZia.com, CC0 1.0', turn: [ 0, 90, 0 ],
	sleeves: { carp: {
		sort: 'body', side: 'left', free: [ [ 'snout', 'tip' ] ], plain: [ [ 'breast', 'tip' ] ],
		knots: { snout: [ - 0.001, - 0.002, 0.1195 ], eye: [ 0, 0, 0.102 ], gape: [ 0, 0.001, 0.088 ], nape: [ 0, 0.003, 0.066 ], breast: [ 0, 0.004, 0.044 ], waist: [ 0, 0.004, 0 ], vent: [ - 0.0005, 0.001, - 0.046 ], tip: [ 0.0005, 0, - 0.092 ] },
		lip: 31,
		reach: { snout: 0.0165, eye: 0.024, gape: 0.034, nape: 0.046, breast: 0.05, waist: 0.068, vent: 0.042, tip: 0.026 },
		eye: { at: [ 0.0135, 0.0095, 0.1015 ], r: 0.0048 },
		fins: [ { from: [ 'breast', 0.34 ], to: 'tip', wide: 11, rise: 0.09 } ],
		without: [
			// ( the barbels; the eye's own ball; the fins at the breast and at the belly, with their roots )
			...[ 1, - 1 ].flatMap( ( s ) => [ { at: [ 0.0135 * s, - 0.002, 0.1245 ], r: 0.0046, over: true }, { at: [ 0.0135 * s, 0.0095, 0.1015 ], r: 0.0048, over: true },
				{ at: [ 0.0165 * s, - 0.0225, 0.064 ], r: 0.0065, over: true }, { at: [ 0.021 * s, - 0.027, 0.053 ], r: 0.014, over: true }, { at: [ 0.031 * s, - 0.038, 0.05 ], r: 0.02, over: true }, { at: [ 0.014 * s, - 0.021, 0.0585 ], r: 0.0085, over: true }, { at: [ 0.011 * s, - 0.043, 0.002 ], r: 0.0135, over: true }, { at: [ 0.0085 * s, - 0.031, 0.013 ], r: 0.008, over: true }, { at: [ 0.012 * s, - 0.036, - 0.006 ], r: 0.009, over: true } ] ),
		],
	} },
};
