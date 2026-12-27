// A storage jar of stoneware, 26 cm high: thrown on the wheel in one, its rim folded over so that a cloth can be tied
// under it, two ears put on by hand, two lines and a row of nicks cut into it while it turned. Then it was dipped head
// down in a brown glaze, as far as the lines.
import type { HeldItem as Item, Point } from '../../../packages/render/making.ts';
import { glazed, sharp } from '../buildings/Making.ts';

/** Its wall: how high and how far from the middle, up outside, over the rim and down inside. */
const WALL: Point[] = [ ...sharp( [ 0, 0 ] ), [ 0.0004, 0.05 ], [ 0.0008, 0.0665 ], [ 0.0035, 0.0705 ], [ 0.012, 0.0725 ], [ 0.06, 0.0865 ], [ 0.12, 0.0995 ], [ 0.155, 0.1035 ], [ 0.176, 0.1025 ], [ 0.194, 0.0955 ], [ 0.21, 0.081 ], [ 0.219, 0.0715 ], [ 0.2255, 0.0682 ], [ 0.232, 0.0705 ], [ 0.2385, 0.0768 ], [ 0.246, 0.0798 ], [ 0.254, 0.0783 ], [ 0.2595, 0.073 ], [ 0.2595, 0.0665 ], [ 0.253, 0.0622 ], [ 0.236, 0.06 ], [ 0.222, 0.0605 ], [ 0.208, 0.0725 ], [ 0.19, 0.0875 ], [ 0.172, 0.0945 ], [ 0.15, 0.096 ], [ 0.11, 0.0905 ], [ 0.055, 0.0775 ], [ 0.02, 0.067 ], [ 0.0105, 0.056 ], [ 0.009, 0.03 ], ...sharp( [ 0.009, 0 ] ) ];
const line = ( up: number ) => ( { line: [ [ - 0.02, up ], [ 0.02, up ] ] as Point[], straight: true, cut: true, wide: 0.0007, high: 0.0007, swell: 'round' as const } );
const NICKS = 72;
const GLAZE = glazed( [ [ 0.37, 0.175, 0.042 ], [ 0.3, 0.13, 0.03 ], [ 0.43, 0.22, 0.06 ] ], [ 0.12, 0.042, 0.011 ], [ 0.54, 0.33, 0.13 ], 0.012 );

export const jar: Item = {
	pieces: {
		jar: { by: 'forming', turn: [ 0, 0, Math.PI / 2 ], weighs: 'cleanClay', of: {
			...GLAZE, surface: 'stoneware', form: { kind: 'joined', soft: 0.004, of: [
				{ form: { kind: 'turned', line: WALL, hollow: true }, carved: [ { on: 'round', times: 24, of: [ line( 0.1505 ), line( 0.1635 ) ] }, { on: 'round', times: NICKS, of: [ { line: [ [ - 0.0022, 0.1535 ], [ 0.0022, 0.1605 ] ], straight: true, cut: true, wide: 0.0009, high: 0.0008, swell: 'round' } ] } ] },
				...[ 1, - 1 ].map( ( s ) => ( { form: { kind: 'limb' as const, line: [ [ 0.181, - 0.038, s * 0.0935, 0.0085 ], [ 0.19, - 0.028, s * 0.11, 0.0078 ], [ 0.194, 0, s * 0.1195, 0.0074 ], [ 0.19, 0.028, s * 0.11, 0.0078 ], [ 0.181, 0.038, s * 0.0935, 0.0085 ] ] as const } } ) ),
			] },
			skin: { ...GLAZE.skin, beds: [ [ 0.56, 0.47, 0.35 ], [ 0.5, 0.41, 0.3 ], [ 0.61, 0.525, 0.4 ] ], differ: 0.05, mottle: [ [ 0.02, 0.05 ], [ 0.003, 0.08 ] ], coats: [ { colour: [ [ 0.42, 0.29, 0.18 ], [ 0.33, 0.21, 0.12 ] ], share: 0.16, cover: 0.4, length: 0.04, roughness: 0.7 } ], roughness: [ 0.34, 0.25 ] },
			face: { grain: { length: 0.03, high: 0.00012, fall: 0.5, least: 0.004 }, pits: [ { every: 0.016, radius: [ 0.0003, 0.0009 ], deep: 0.5, share: 0.2, crowd: 0.06 } ] },
			marks: [ { kind: 'thrown', on: [ 'sides' ], apart: 0.0085, high: 0.0003 } ], cracks: undefined, warped: { length: 0.16, high: 0.0012 }, edge: 0.0006, chips: { per: 0.12, deep: [ 0.0004, 0.0016 ], long: [ 3, 8 ] },
			layers: GLAZE.layers!.map( ( l ) => ( { ...l, cracks: undefined, off: { ...l.off, share: 0 }, poured: { to: 0.1475, wanders: 0.0022, drops: 9, long: 0.03, bead: 0.0006 } } ) ), fine: 0.0009,
		} },
	},
	grips: { ear: { from: [ - 0.018, 0.194, 0.119 ], to: [ 0.018, 0.194, 0.119 ], palm: [ 0, - 1, 0 ], worn: 0.3 }, other: { from: [ 0.018, 0.194, - 0.119 ], to: [ - 0.018, 0.194, - 0.119 ], palm: [ 0, - 1, 0 ], worn: 0.3 } },
	uses: [ { as: 'set down', high: 0.004, colour: [ 0.24, 0.19, 0.13 ], much: 0.5 } ],
	holds: { of: 'water', room: 0.0046 },
};
