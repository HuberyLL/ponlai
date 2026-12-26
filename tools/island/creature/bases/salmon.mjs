// The masu salmon: a scan of a real one, its mouth shut.
import { fishBase } from '../fishbase.mjs';

export default fishBase( 'salmon', {
	credit: '"ヤマメ・サクラマス Yamame Masu Salmon" ( Oncorhynchus masou ) by ffish.asia / floraZia.com, CC0 1.0', x: 0.05,
	knots: { snout: [ - 0.08, 5.32 ], eye: [ 0, 4.62 ], gape: [ 0, 4.25 ], nape: [ 0.12, 3.6 ], breast: [ 0.15, 2.3 ], waist: [ 0.15, 0.3 ], vent: [ 0.2, - 2 ], tip: [ 0.35, - 4.3 ] },
	stray: 0.33, reach: { snout: 0.42, eye: 0.85, gape: 1, nape: 1.2, breast: 1.4, waist: 1.5, vent: 1.05, tip: 0.6 },
	eye: { at: [ 0.5, 0.13, 4.62 ], r: 0.16 }, odd: [ 'breast', 0.2 ],
	pairs: [ [ [ 0.7, - 0.72, 3.1 ], 0.2 ], [ [ 0.97, - 0.9, 2.7 ], 0.36 ], [ [ 1.2, - 1.05, 2.3 ], 0.4 ], [ [ 0.4, - 1.3, - 0.4 ], [ 0.35, 0.36, 0.7 ] ] ],
} );
