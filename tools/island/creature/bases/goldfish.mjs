// The goldfish, of the wild form: a scan of a real one, its mouth shut.
import { fishBase } from '../fishbase.mjs';

export default fishBase( 'goldfish', {
	credit: '"フナ類 Common Goldfish" ( Carassius auratus ) by ffish.asia / floraZia.com, CC0 1.0', x: 0.07,
	knots: { snout: [ - 0.02, 2.93 ], eye: [ 0.08, 2.42 ], gape: [ 0.1, 2.15 ], nape: [ 0.12, 1.55 ], breast: [ 0.1, 0.9 ], waist: [ 0.05, 0 ], vent: [ 0.05, - 1.25 ], tip: [ 0.07, - 2.7 ] },
	stray: 0.33, reach: { snout: 0.34, eye: 0.55, gape: 0.68, nape: 0.95, breast: 1.05, waist: 1.1, vent: 0.8, tip: 0.42 },
	eye: { at: [ 0.4, 0.13, 2.44 ], r: 0.14 }, odd: [ 'breast', 0.3 ],
	pairs: [ [ [ 0.47, - 0.52, 1.4 ], 0.12 ], [ [ 0.56, - 0.68, 1.15 ], 0.22 ], [ [ 0.63, - 0.85, 0.85 ], 0.25 ], [ [ 0.28, - 0.88, - 0.2 ], [ 0.2, 0.13, 0.42 ] ] ],
} );
