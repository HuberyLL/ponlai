// The eel: a scan of a real one, stretched out straight.
import { fishBase } from '../fishbase.mjs';

export default fishBase( 'eel', {
	credit: '"ニホンウナギ Japanese Eel" ( Anguilla japonica ) by ffish.asia / floraZia.com, CC0 1.0', x: 0.02,
	knots: { snout: [ 0.03, 11.22 ], eye: [ 0.08, 10.85 ], gape: [ 0.05, 10.45 ], nape: [ 0, 9 ], breast: [ 0.03, 7 ], waist: [ 0.05, 2 ], vent: [ 0.02, - 2 ], tip: [ - 0.02, - 12.3 ] },
	reach: { snout: 0.3, eye: 0.5, gape: 0.62, nape: 0.75, breast: 0.85, waist: 0.95, vent: 0.85, tip: 0.5 },
	eye: { at: [ 0.27, 0.14, 10.82 ], r: 0.08 }, odd: [ 'breast', 0.4 ], rise: 0.07, wide: 14,
	pairs: [ [ [ 0.72, - 0.1, 8.5 ], [ 0.24, 0.3, 0.5 ] ], [ [ 0.95, - 0.15, 8.1 ], 0.36 ] ],
} );
