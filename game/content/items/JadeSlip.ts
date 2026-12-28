// A slip of jade in which a method or a map is kept: as long as a hand and as wide as two fingers, a cloud cut in its
// head, two columns of signs down its face, and a hole for a cord. It is read with the mind and not with the eyes.
import { type HeldItem as Item, type Point, arc, laid, writtenOut } from '../../../packages/render/making.ts';
import { sharp } from '../buildings/Making.ts';
import { jade } from '../buildings/cultivation/Looks.ts';
import { cord } from './Looks.ts';

const LONG = 0.152, WIDE = 0.031, THICK = 0.0062, h = LONG / 2, w = WIDE / 2;
const OUTLINE: Point[] = [ ...sharp( [ - w, - h ], [ w, - h ], [ w, h - 0.013 ] ), [ 0.92 * w, h - 0.006 ], [ 0.5 * w, h - 0.0045 ], [ 0.28 * w, h - 0.0015 ], [ 0, h ], [ - 0.28 * w, h - 0.0015 ], [ - 0.5 * w, h - 0.0045 ], [ - 0.92 * w, h - 0.006 ], ...sharp( [ - w, h - 0.013 ] ) ];
const CUT = { high: 0.0005, cut: true, swell: 'round' } as const, signs = ( first: number ) => writtenOut( [ 0, 1, 2, 3, 4, 5, 6 ].map( ( k ) => first + k ), { size: [ 0.0088, 0.0118 ], lines: [ 5, 7 ], look: CUT }, { every: 0.0146 } );
const RIM: Point[] = [ [ - w + 0.0026, - h + 0.0026 ], [ w - 0.0026, - h + 0.0026 ], [ w - 0.0026, h - 0.0185 ], [ - w + 0.0026, h - 0.0185 ], [ - w + 0.0026, - h + 0.0026 ] ];

export const jadeSlip: Item = {
	pieces: {
		slip: { by: 'forming', of: {
			...jade( 'sea', { fine: 0.00045 } ), form: { kind: 'sawn', line: OUTLINE, straight: true, thick: THICK, holes: [ arc( 0, h - 0.0095, 0.0019, 0, 2 * Math.PI, 14 ) ] },
			carved: [ { on: 'front', of: [ ...laid( signs( 40 ), { at: [ 0.0056, - 0.0085 ] } ), ...laid( signs( 60 ), { at: [ - 0.0056, - 0.0085 ] } ), { ...CUT, line: RIM, straight: true, wide: 0.0004 } ] } ],
		} },
		cord: { by: 'laying', of: cord( 0.0017, { fuzz: { per: 120, length: [ 0.0006, 0.002 ], thick: 0.00004 } } ), line: [ [ 0, h - 0.0095, 0.012 ], [ 0, h - 0.0095, 0 ], [ 0, h - 0.0095, - 0.012 ] ] },
	},
	grips: { fingers: { from: [ 0, - 0.05, 0 ], to: [ 0, 0.02, 0 ], palm: [ 0, 0, - 1 ], worn: 0.15 } },
	down: [ 0, 0, - 1 ],
};
