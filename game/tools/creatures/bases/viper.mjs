// The viper: a scan of a real one, lying straight, its scales and all. Its body is taken smooth: scales are grown on it. Its eye
// was sunk and its lip torn: both are drawn over.
export default {
	file: 'thin/viper.mesh', credit: '"Japanese Pit Viper" ( Gloydius blomhoffii ) by ffish.asia / floraZia.com, CC0 1.0', turn: [ 0, 90, 0 ],
	sleeves: { viper: {
		sort: 'body', side: 'left', plain: [ [ 'nape', 'tip' ] ],
		knots: { snout: [ 0.02, 0.18, 8.4 ], eye: [ 0, 0.19, 8.17 ], gape: [ 0, 0.18, 7.78 ], nape: [ 0, 0.18, 7.36 ], breast: [ 0, 0.1, 6 ], waist: [ 0, - 0.15, 0 ], vent: [ 0.25, 0.42, - 8.6 ], tip: [ 0.35, 1.05, - 11.5 ] },
		via: { vent: [ [ 0.3, 0.8, - 9.1 ], [ 0.34, 1.06, - 9.8 ], [ 0.38, 1.12, - 10.6 ] ] },
		reach: { snout: 0.4, eye: 0.5, gape: 0.6, nape: 0.6, breast: 0.7, waist: 0.9, vent: 0.6, tip: 0.2 },
		eye: { at: [ 0.17, 0.265, 8.17 ], r: 0.055 },
		without: [ { at: [ 0.22, 0.27, 8.17 ], r: 0.075 }, { at: [ - 0.22, 0.27, 8.17 ], r: 0.075 } ],
	} },
};
