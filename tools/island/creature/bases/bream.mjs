// The sea bream: a scan of a real one, high and narrow, its mouth almost shut.
import { fishBase } from '../fishbase.mjs';

export default fishBase( 'bream', {
	credit: '"チダイ Crimson Sea Bream" ( Evynnis tumifrons ) by ffish.asia / floraZia.com, CC0 1.0', x: 0.12,
	knots: { snout: [ - 0.85, 6.35 ], eye: [ 0, 4.9 ], gape: [ 0.2, 4.1 ], nape: [ 0.4, 2.3 ], breast: [ 0.45, 0.8 ], waist: [ 0.45, - 1 ], vent: [ 0.4, - 3.6 ], tip: [ 0.35, - 6.5 ] },
	reach: { snout: 1.05, eye: 2.3, gape: 3, nape: 3.6, breast: 3.6, waist: 3.6, vent: 2.5, tip: 0.9 },
	eye: { at: [ 0.88, 0.5, 4.75 ], r: 0.32 }, odd: [ 'nape', 0.04 ], rise: 0.035, wide: 3.5,
	pairs: [ [ [ 1.32, - 1.1, 1.6 ], [ 0.5, 0.85, 0.75 ] ], [ [ 1.95, - 1, 1.2 ], 0.82 ], [ [ 2.6, - 0.8, 0.6 ], 1 ], [ [ 1.7, - 1.2, 0.7 ], 0.62 ], [ [ 1.9, - 0.8, - 0.4 ], 0.7 ], [ [ 0.7, - 3.2, 0.4 ], [ 0.6, 0.65, 1.7 ] ] ],
} );
