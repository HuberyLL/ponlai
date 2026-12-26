// The smooth-hound: a scan of a real shark, its mouth shut beneath its flat snout. Its line runs on into the upper half of its tail; the lower half is a fin.
import { fishBase } from '../fishbase.mjs';

export default { ...fishBase( 'shark', {
	credit: '"シロザメ Spotless Smooth-hound" ( Mustelus griseus ) by ffish.asia / floraZia.com, CC0 1.0', x: 0.08,
	knots: { snout: [ 0.75, 12.95 ], eye: [ 0.5, 10.95 ], gape: [ 0.35, 10.1 ], nape: [ 0.3, 7.6 ], breast: [ 0.3, 5.2 ], waist: [ 0.3, 1 ], vent: [ 0.3, - 3 ], tip: [ 0, - 13.6 ] },
	stray: 0.33, reach: { snout: 0.5, eye: 1.4, gape: 1.6, nape: 1.9, breast: 2.1, waist: 1.8, vent: 1.1, tip: 0.28 },
	eye: { at: [ 1.02, 0.68, 10.95 ], r: 0.22 }, odd: [ 'nape', 0.3 ],
	pairs: [ [ [ 1.6, - 0.8, 6.6 ], [ 0.35, 0.42, 1.1 ] ], [ [ 2.25, - 1.5, 6 ], 1 ], [ [ 0.75, - 1.25, - 0.9 ], [ 0.55, 0.55, 1.2 ] ] ],
} ), file: 'thin/hound-shark.mesh' };
