// The eagle ray: a scan of a real one, its wings raised, its whip of a tail curled round. The body is taken without the wings, which are made as fins.
import { fishBase } from '../fishbase.mjs';

export default { ...fishBase( 'ray', {
	credit: '"トビエイ Japanese Eagle Ray" ( Myliobatis tobijei ) by ffish.asia / floraZia.com, CC0 1.0', x: 0,
	knots: { snout: [ - 0.42, 4.7 ], eye: [ - 0.1, 3.6 ], gape: [ - 0.12, 3.05 ], nape: [ - 0.2, 2.1 ], breast: [ - 0.25, 1.1 ], waist: [ - 0.25, 0 ], vent: [ - 0.2, - 1.3 ], tip: [ - 0.12, - 5.9 ] },
	reach: { snout: 0.7, eye: 1.1, gape: 1.15, nape: 1.15, breast: 1.15, waist: 1.1, vent: 0.85, tip: 0.2 },
	eye: { at: [ 0.82, 0.22, 3.62 ], r: 0.15 }, odd: [ 'vent', 0.3 ],
	pairs: [ [ [ 2.9, 0.6, 0.5 ], [ 2.0, 1.9, 2.75 ] ], [ [ 1.3, - 0.4, - 2.4 ], [ 0.95, 0.7, 1.3 ] ] ],
} ), file: 'thin/eagle-ray.mesh' };
