// A slip of jade in which a method or a map is kept: as long as a hand and as wide as two fingers. It is worked like the
// plaques of the best jade cutters: a head sawn to the outline of a cloud with two dragons on it, a field let in, in
// which two columns of written signs were left standing, and running clouds at its foot. It is read with the mind and
// not with the eyes, and hangs from a cord of silk.
import { type HeldItem as Item, type Point, type DrawnStroke as Stroke, arc, column, doubled, disc, grains, laid, scroll, wisps } from '../../../../packages/render/making.ts';
import { sharp } from '../../buildings/Making.ts';
import { jade } from '../../buildings/cultivation/Looks.ts';
import { DYES, tassel } from '../Looks.ts';

const LONG = 0.142, WIDE = 0.036, THICK = 0.0074, h = LONG / 2, w = WIDE / 2, up = 0.0007;
const HEAD: Point[] = [ ...sharp( [ w, h - 0.0245 ], [ w + 0.0016, h - 0.0245 ] ), [ w + 0.002, h - 0.019 ], ...sharp( [ w - 0.0006, h - 0.0145 ] ), [ w - 0.0004, h - 0.0095 ], [ w - 0.0045, h - 0.0062 ], ...sharp( [ w - 0.0082, h - 0.0068 ] ), [ 0.0066, h - 0.0022 ], [ 0, h ] ];
const OUTLINE: Point[] = [ ...sharp( [ - w, - h ], [ w, - h ] ), ...HEAD, ...HEAD.slice( 0, - 1 ).map( ( [ x, y ] ): Point => [ - x, y ] ).reverse() ];
/** half of the head: a dragon that is one long hook, its eye, its crest, its foot */
const dragon: Stroke[] = [
	{ line: [ [ 0.0038, - 0.0062 ], [ 0.0072, - 0.0076 ], [ 0.0122, - 0.0062 ], [ 0.0154, - 0.0012 ], [ 0.0142, 0.0044 ], [ 0.0098, 0.0058 ], [ 0.0082, 0.0024 ], [ 0.0108, 0.0008 ] ], wide: [ 0.0005, 0.0013, 0.0016, 0.0016, 0.0014, 0.0012, 0.0009, 0.0003 ], high: up, swell: 'flat' }, { line: [ [ 0.0064, - 0.0076 ], [ 0.0122, - 0.0063 ], [ 0.0152, - 0.0012 ], [ 0.014, 0.0042 ] ], wide: 0.0003, high: 0.0004, cut: true },
	{ line: [ [ 0.0042, - 0.0038 ], [ 0.0074, - 0.0032 ], [ 0.0094, - 0.0024 ], [ 0.0084, - 0.0008 ] ], wide: [ 0.0003, 0.0009, 0.0007, 0.0002 ], high: up, swell: 'flat' }, disc( 0.0069, - 0.0072, 0.0005, { high: 0.0004, cut: true } ), { line: scroll( 0.0036, 0.0012, 0.0022, 0.0005, 3.4, - 1.3 ), wide: 0.0005, high: up }, { line: [ [ 0.0168, - 0.0052 ], [ 0.0172, - 0.0078 ], [ 0.0142, - 0.0088 ] ], wide: [ 0.0003, 0.0008, 0.0003 ], high: up },
];
const LOW = - h + 0.0195, UPPER = h - 0.0305, MID = ( LOW + UPPER ) / 2, IN = w - 0.0036;
const signs = ( first: number ) => column( [ 0, 1, 2, 3, 4, 5, 6 ].map( ( k ) => first + k ), { size: [ 0.0108, 0.0112 ], weight: 0.05, look: { high: 0.00075, on: true, swell: 'flat' } }, 0.0128 );
const FRONT: Stroke[] = [
	{ line: [ [ - IN, LOW ], [ IN, LOW ], [ IN, UPPER ], [ - IN, UPPER ] ], straight: true, filled: true, high: 0.0009, over: 0.0005, cut: true, swell: 'flat' }, ...laid( signs( 41 ), { at: [ 0.0066, MID ] } ), ...laid( signs( 61 ), { at: [ - 0.0066, MID ] } ),
	...laid( doubled( dragon ), { at: [ 0, h - 0.0165 ] } ), { line: [ [ - w - 0.001, h - 0.0268 ], [ w + 0.001, h - 0.0268 ] ], straight: true, wide: 0.0006, high: up },
	...laid( wisps( { wide: 0.032, high: 0.0098, up, line: 0.00058 }, 2 ), { at: [ 0, - h + 0.0098 ] } ), { line: [ [ - w, - h + 0.0033 ], [ w, - h + 0.0033 ] ], straight: true, wide: 0.0005, high: up }, { line: [ [ - w, LOW - 0.0026 ], [ w, LOW - 0.0026 ] ], straight: true, wide: 0.0005, high: up },
];

export const jadeSlip: Item = {
	pieces: {
		slip: { by: 'forming', of: {
			...jade( 'fat', { fine: 0.00045, rust: 0.13 } ), edge: 0.0007, form: { kind: 'sawn', line: OUTLINE, thick: THICK, holes: [ arc( 0, h - 0.0062, 0.0017, 0, 2 * Math.PI, 14 ).slice( 0, - 1 ) ] },
			carved: [ { on: 'front', of: FRONT }, { on: 'back', of: [ ...laid( doubled( dragon ), { at: [ 0, h - 0.0165 ] } ), ...laid( grains( { wide: 0.03, high: 0.104, up: 0.0008, line: 0.0004 }, 0.0052 ), { at: [ 0, - 0.0145 ] } ) ] } ],
		} },
		...tassel( 'tassel', { dye: DYES.pine, thick: 0.0016, wide: 0.0052, bead: jade( 'spinach' ), cord: [ [ 0, h - 0.0062, - 0.0055 ], [ 0, h - 0.0062, 0.0052 ], [ 0.001, h + 0.004, 0.0044 ], [ 0.004, h + 0.013, - 0.0005 ], [ 0.0085, h + 0.021, - 0.0012 ] ], ends: [ [ 0.0145, h + 0.031, - 0.0012 ], [ 0.024, h + 0.043, - 0.0012 ], [ 0.037, h + 0.053, - 0.0012 ] ] } ),
	},
	grips: { fingers: { from: [ 0, - 0.05, 0 ], to: [ 0, 0.02, 0 ], palm: [ 0, 0, - 1 ], worn: 0.15 } },
	down: [ 0, 0, - 1 ],
};
