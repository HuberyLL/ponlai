// The catfish: a scan of a real one, its broad mouth a little open: it is shut. Its barbels are left out: they are made anew.
import { fishBase } from '../fishbase.mjs';

export default fishBase( 'catfish', {
	credit: '"ナマズ Amur Catfish" ( Silurus asotus ) by ffish.asia / floraZia.com, CC0 1.0', x: 0.08,
	knots: { snout: [ 0.42, 8.35 ], eye: [ 0.36, 7.7 ], gape: [ 0.3, 7 ], nape: [ 0.2, 5 ], breast: [ 0.2, 3.3 ], waist: [ 0.2, 1 ], vent: [ 0.2, - 1.2 ], tip: [ 0.75, - 10.6 ] },
	reach: { snout: 1.5, eye: 1.6, gape: 1.75, nape: 1.9, breast: 2, waist: 2.1, vent: 1.9, tip: 0.75 },
	eye: { at: [ 1.22, 0.72, 7.72 ], r: 0.17 }, odd: [ 'breast', 0.05 ], rise: 0.07, wide: 14,
	jaw: { hinge: [ - 0.05, 7.55 ], gap: [ 0.3, 8.8 ], by: 21 },
	pairs: [ [ [ 1.7, 0.12, 8.05 ], [ 0.5, 0.75, 0.75 ] ], [ [ 2.7, - 0.4, 7.5 ], 1.1 ], [ [ 0.85, - 1.35, 8.3 ], [ 0.7, 0.72, 0.6 ] ], [ [ 1.78, - 0.25, 4.9 ], [ 0.42, 0.42, 0.6 ] ], [ [ 2.35, - 0.3, 4 ], 0.8 ], [ [ 0.7, - 2.05, 0.4 ], [ 0.7, 0.85, 1 ] ] ],
} );
