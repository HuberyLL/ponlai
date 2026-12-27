// A bow of elm, 1.66 m from tip to tip, strung: broad flat limbs that bend and a narrow deep middle that does not. How
// it is bent, how tight its string is and what it asks of an arm come out of its wood and its thickness ( Strung.ts ).
// Its middle is wound with a strap of leather, its string with thread where the arrow sits.
import type { HeldItem as Item, Point } from '../../../packages/render/making.ts';
import { cord, joined, strap } from './Looks.ts';

/** half its width at places from the middle to the tip */
const HALF: Point[] = [ [ 0, 0.0128 ], [ 0.05, 0.013 ], [ 0.078, 0.0155 ], [ 0.135, 0.0222 ], [ 0.3, 0.022 ], [ 0.52, 0.0182 ], [ 0.7, 0.0118 ], [ 0.785, 0.0077 ], [ 0.815, 0.0068 ], [ 0.827, 0.0045 ] ];
const LIMBS = [ ...HALF.slice( 1 ).map( ( [ x, w ] ): Point => [ - x, w ] ).reverse(), ...HALF ], OUTLINE = [ ...LIMBS, ...LIMBS.map( ( [ x, w ] ): Point => [ x, - w ] ).reverse() ];
const LONG = 1.66, STRING = cord( 0.0029, { yarns: 6, age: 0.12, frayed: 0, uneven: 0.12, motley: 0.15, pitch: 4, fuzz: { per: 160, length: [ 0.0008, 0.002 ], thick: 0.00005 } } );

export const bow: Item = {
	pieces: {
		stave: { by: 'joinery', old: 0.2, of: joined( 'elm', {
			size: [ LONG, 0.028, 0.0444 ], edge: [ 0.0022, 0.0034 ], bowed: 0, checks: { per: 0, long: [ 0.02, 0.1 ], wide: [ 0.0002, 0.0005 ], deep: [ 0.05, 0.2 ] }, fine: [ 0.0018, 0.0011 ],
			form: { kind: 'joined', of: [
				{ form: { kind: 'sawn', line: OUTLINE, thick: 0.028 }, turn: [ Math.PI / 2, 0, 0 ] },
				// (two notches at each tip, cut slanting toward the archer, for the loops of the string)
				...[ 1, - 1 ].flatMap( ( s ) => [ 1, - 1 ].map( ( z ) => ( { form: { kind: 'limb' as const, line: [ [ s * 0.8, - 0.02, z * 0.0098, 0.0021 ], [ s * 0.812, 0.02, z * 0.0098, 0.0021 ] ] as const }, less: true, soft: 0.0006 } ) ) ),
			] },
		} ), stave: { long: LONG, grip: 0.12, wide: HALF.map( ( [ x, w ] ): Point => [ x / ( LONG / 2 ), 2 * w ] ), thick: [ [ 0, 0.031 ], [ 0.08, 0.0265 ], [ 0.17, 0.0143 ], [ 0.6, 0.0117 ], [ 1, 0.0102 ] ], stiff: 1.02e10, braced: 0.16, nock: 0.972 } },
		grip: { by: 'winding', of: strap( 0.016, 0.0017 ), on: [ 'stave' ], round: { from: [ - 0.07, 0, 0 ], to: [ 0.07, 0, 0 ], up: [ 0, 1, 0 ], passes: [ { at: 0.012, step: 0.0148, turns: 7.4 } ] } },
		string: { by: 'stringing', of: STRING, on: 'stave', loop: 0.05 },
		serving: { by: 'winding', of: cord( 0.0008, { strands: 2, yarns: 3, fine: 0.0006, columns: 3, frayed: 0, fuzz: { per: 0, length: [ 0, 0 ], thick: 0 } } ), on: [ 'string' ], round: { from: { on: 'string', at: [ - 0.06 ] }, to: { on: 'string', at: [ 0.06 ] }, up: [ 0, 1, 0 ], passes: [ { at: 0.02, step: 0.00088, turns: 84 } ] } },
	},
	grips: { bow: { from: [ - 0.048, 0, 0 ], to: [ 0.048, 0, 0 ], palm: [ 0, 1, 0 ], worn: 0.5 }, string: { from: { on: 'string', at: [ - 0.02 ] }, to: { on: 'string', at: [ 0.02 ] }, palm: [ 0, - 1, 0 ] } },
	down: [ 0, 0, - 1 ],
};
