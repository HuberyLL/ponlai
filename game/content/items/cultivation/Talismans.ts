// Three slips of yellow paper in a clasp of jade, each written over in one breath with cinnabar, and stamped at its foot
// with the seal of the one who wrote it.
import { type DrawnStroke as Stroke, type HeldItem as Item, type MadeVec as Vec, type Point, charmOf, hooks, laid, sealOf } from '../../../../packages/render/making.ts';
import { box } from '../../buildings/Making.ts';
import { jade } from '../../buildings/cultivation/Looks.ts';
import { DRAWN, FLAT, papered } from '../Looks.ts';

const LONG = 0.192, WIDE = 0.064, YELLOW = papered( [ 0.66, 0.41, 0.075 ], { thick: 0.00034, fine: 0.0014 } ), LEAN = [ 0.2, 0, - 0.21 ], FOOT = - LONG / 2 + 0.012;
const S = 0.0098, FRAME: Point[] = [ [ - S, - S ], [ S, - S * 0.98 ], [ S * 0.99, S ], [ - S, S * 0.97 ], [ - S, - S ] ];
/** the stamp: four signs in a frame, in the paler red of a paste */
const stamp = ( number: number ): Stroke[] => [ { ...FLAT, line: FRAME, straight: true, wide: 0.00065 }, ...[ [ 1, 1 ], [ 1, - 1 ], [ - 1, 1 ], [ - 1, - 1 ] ].flatMap( ( [ x, y ], k ) => laid( sealOf( number + k, { size: [ 0.0078, 0.0082 ], wide: 0.00042, look: FLAT } ), { at: [ x * 0.0045, y * 0.0045 ] } ) ) ];
/** each lies a little further round, about where they are held, and curls up at its far end */
const sheet = ( k: number ): Item[ 'pieces' ][ string ] => ( { by: 'laying', of: { ...YELLOW, wide: WIDE, along: 0.006 }, out: [ 0, 0, 1 ], line: Array.from( { length: 9 }, ( _, i ): Vec => { const f = i / 8; return [ 0, LONG * ( f - 0.5 ) - FOOT, 0.012 * f * f * ( 0.6 + 0.4 * k ) ]; } ), at: [ 0, FOOT, 0.0007 * k ], turn: [ 0, 0, LEAN[ k ] ] } );

export const talismans: Item = {
	pieces: {
		...Object.fromEntries( [ 0, 1, 2 ].flatMap( ( k ) => [
			[ `paper${ k }`, sheet( k ) ], [ `writing${ k }`, { by: 'tracing', of: { ...DRAWN.cinnabar, fine: 0.0009, ragged: 0.2, pools: 0.3 }, on: `paper${ k }`, strokes: laid( charmOf( 580 + 7 * k, { size: [ 0.05, 0.146 ], weight: 0.00125, look: FLAT } ), { at: [ 0, 0.0155 ] } ) } ],
			[ `stamp${ k }`, { by: 'tracing', of: { ...DRAWN.cinnabar, colours: [ [ 0.56, 0.1, 0.05 ] ], ragged: 0.4, pools: 0.4, fine: 0.0005 }, on: `paper${ k }`, strokes: laid( stamp( 591 ), { at: [ 0.0145, - 0.052 ], turn: 0.03 } ) } ],
		] ) ) as Item[ 'pieces' ],
		clasp: { by: 'forming', of: { ...jade( 'spinach', { fine: 0.0006 } ), edge: 0.0009, form: { kind: 'joined', of: [ { form: { kind: 'box', size: [ 0.074, 0.0125, 0.0066 ] }, carved: [ { on: 'front', of: [ ...hooks( { wide: 0.066, high: 0.0088, up: 0.0007, line: 0.0004 }, 4 ), ...[ 1, - 1 ].map( ( s ): Stroke => ( { line: [ [ - 0.0355, s * 0.0053 ], [ 0.0355, s * 0.0053 ] ], straight: true, wide: 0.0004, high: 0.0006 } ) ) ] } ] }, box( [ 0.084, 0.02, 0.0024 ], [ 0.004, 0.0055, 0 ], true ) ] } }, at: [ 0, FOOT - 0.002, 0.0008 ] },
	},
	grips: { fingers: { from: [ - 0.015, FOOT - 0.0062, 0.0008 ], to: [ 0.015, FOOT - 0.0062, 0.0008 ], palm: [ 0, 0, - 1 ] } },
	down: [ 0, 0, - 1 ],
};
