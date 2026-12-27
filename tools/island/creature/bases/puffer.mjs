// The grass puffer: a scan of a real one, half blown up, its beak shut.
import { fishBase } from '../fishbase.mjs';

export default fishBase( 'puffer', {
	credit: '"クサフグ Grass Puffer" ( Takifugu niphobles ) by ffish.asia / floraZia.com, CC0 1.0', x: 0.02,
	knots: { snout: [ 0.15, 2.86 ], eye: [ 0.05, 2.35 ], gape: [ 0, 1.95 ], nape: [ 0, 1.35 ], breast: [ 0, 0.7 ], waist: [ 0.1, - 0.3 ], vent: [ 0.22, - 1.3 ], tip: [ 0.27, - 2.95 ] },
	reach: { snout: 0.42, eye: 1.1, gape: 1.4, nape: 1.45, breast: 1.45, waist: 1.35, vent: 0.9, tip: 0.4 },
	eye: { at: [ 0.62, 0.62, 2.15 ], r: 0.15 }, odd: [ 'waist', 0.4 ], plain: [ [ 'waist', 'tip' ] ],
	pairs: [ [ [ 1.44, 0.3, 0.8 ], [ 0.42, 0.75, 0.85 ] ] ],
} );
