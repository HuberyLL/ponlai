// The keelback: a scan of a model of one, its head held high: a head longer and narrower than a viper's, for the snakes without a pit.
// Of its body the first third is told, for the rest is the viper's.
export default {
	file: 'thin/keelback.mesh', credit: '"Tiger Keelback Snake, R. tigrinus" by ffish.asia / floraZia.com, CC0 1.0',
	sleeves: { keelback: {
		sort: 'body', side: 'right', stray: 0.1, plain: [ [ 'nape', 'tip' ] ],
		knots: { snout: [ - 9.5, 4.43, 2.22 ], eye: [ - 9.1, 4.48, 2.26 ], gape: [ - 8.5, 4.48, 2.38 ], nape: [ - 7.9, 4.43, 2.45 ], breast: [ - 6.6, 4.1, 2.6 ], waist: [ - 3, 2.5, 1.7 ], vent: [ - 0.6, 2.3, 2.75 ], tip: [ 1, 1.65, 2.5 ] },
		via: { waist: [ [ - 5.6, 3.85, 2.45 ], [ - 4.9, 3.4, 2.1 ], [ - 4.2, 2.85, 1.5 ] ], vent: [ [ - 2, 2.42, 2.3 ] ], tip: [ [ 0.3, 2.1, 2.8 ] ] },
		reach: { snout: 0.4, eye: 0.5, gape: 0.6, nape: 0.6, breast: 0.7, waist: 0.8, vent: 0.8, tip: 0.8 },
		eye: { at: [ - 9.11, 4.58, 2.48 ], r: 0.075 },
		without: [ { at: [ - 9.8, 4.35, 2.2 ], r: 0.29 } ],
	} },
};
