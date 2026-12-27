// What the first builders paint on the front of a hall: rows of eyes, waves, scales and leaves in burnt red, white,
// black and yellow earth. The patterns are of our own; no people's signs are among them.
//
// Each is an inlay whose pieces are the painted fields ( packages/render/making/Inlay.ts ), drawn on sheets of
// bark: what lies between two fields is the bark itself.
import type { Colour, Inlay, InlayPiece, InlayTint, Point } from '../../../../packages/render/making.ts';
import type { Lay } from '../desert/Fields.ts';
import { EARTH_PAINT } from '../others/Stuffs.ts';

const tint = ( colours: readonly Colour[] ): InlayTint => ( { colours, rough: 0.95, gone: 1 } as InlayTint ), TINTS = [ tint( EARTH_PAINT.red ), tint( EARTH_PAINT.black ), tint( EARTH_PAINT.white ), tint( [ [ 0.42, 0.27, 0.075 ], [ 0.37, 0.235, 0.06 ] ] ) ], RED = 0, BLACK = 1, WHITE = 2, YELLOW = 3;
const lay = ( size: readonly [ number, number ], pieces: InlayPiece[] ): Lay => ( { of: { surface: 'clayPlaster', size, pieces, tints: TINTS, bed: { surface: 'clayPlaster', colour: [ 0.17, 0.11, 0.07 ], deep: 0.002 }, joint: 0.006, edge: [ 0.004, 0.0012 ], leans: 0.003, differ: 0.16 } as Inlay, proud: 0.014 } );
const oblong = ( x0: number, y0: number, x1: number, y1: number, t: number, over?: number ): InlayPiece => ( { line: [ [ x0, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ] ], tint: t, over } );
const oval = ( x: number, y: number, a: number, b: number, t: number, over: number, turn = 0 ): InlayPiece => ( { line: Array.from( { length: 20 }, ( _, k ): Point => { const u = Math.PI * k / 10, p = a * Math.cos( u ), q = b * Math.sin( u ); return [ x + p * Math.cos( turn ) - q * Math.sin( turn ), y + p * Math.sin( turn ) + q * Math.cos( turn ) ]; } ), tint: t, over } );
/** A seed, pointed above and below, or lying on its side: `fat`, how round it is. */
const seed = ( x: number, y: number, a: number, b: number, t: number, over: number, turn = 0, fat = 0.8 ): InlayPiece => ( { line: Array.from( { length: 24 }, ( _, k ): Point => { const u = 2 * Math.PI * k / 24, p = a * Math.sign( Math.cos( u ) ) * Math.abs( Math.cos( u ) ) ** ( 1 / fat ), q = b * Math.sin( u ); return [ x + p * Math.cos( turn ) - q * Math.sin( turn ), y + p * Math.sin( turn ) + q * Math.cos( turn ) ]; } ), tint: t, over } );
/** Something that looks at you out of a seed: two eyes in rings set aslant, a long nose that parts into two curls. */
const GAZE = ( () => {

	const W = 0.98, H = 1.72, out: InlayPiece[] = [ oblong( - W / 2, - H / 2, W / 2, H / 2, BLACK ) ];
	for ( const [ a, b, t ] of [ [ 0.46, 0.83, RED ], [ 0.41, 0.76, WHITE ], [ 0.375, 0.71, BLACK ], [ 0.34, 0.655, YELLOW ], [ 0.27, 0.56, RED ] ] as const ) out.push( seed( 0, 0, a, b, t, 1 + out.length ) );
	for ( const e of [ - 1, 1 ] ) for ( const [ a, b, t ] of [ [ 0.155, 0.105, WHITE ], [ 0.125, 0.08, BLACK ], [ 0.085, 0.06, YELLOW ], [ 0.042, 0.042, BLACK ] ] as const ) out.push( seed( e * 0.135, 0.17, a, b, t, 8 + out.length, e * 0.42, 1 ) );
	out.push( { line: [ [ - 0.022, 0.4 ], [ 0.022, 0.4 ], [ 0.03, 0.02 ], [ 0.055, - 0.2 ], [ 0, - 0.26 ], [ - 0.055, - 0.2 ], [ - 0.03, 0.02 ] ], tint: WHITE, over: 40 } );
	for ( const e of [ - 1, 1 ] ) out.push( seed( e * 0.1, - 0.3, 0.1, 0.032, WHITE, 41, - e * 0.7 ), seed( e * 0.07, - 0.42, 0.08, 0.026, YELLOW, 41, - e * 0.8 ), ...[ 1, - 1 ].map( ( f ) => seed( e * 0.41, f * 0.7, 0.05, 0.12, f > 0 ? YELLOW : WHITE, 41, - e * f * 0.5 ) ) );
	// ( as high as the bands it is made for, so that each shows it whole )
	return lay( [ 1.09 * W, 1.09 * H ], out.map( ( p ) => ( { ...p, line: p.line.map( ( [ x, y ] ): Point => [ 1.09 * x, 1.09 * y ] ) } ) ) );

} )();
/** Waves one over the other. */
const WAVES = ( () => { const W = 0.9, H = 0.48, n = 4, m = 14, out: InlayPiece[] = [], y = ( k: number, x: number ) => - H / 2 + k * H / n + 0.05 * Math.sin( 2 * Math.PI * x / W ) * ( k === 0 || k === n ? 0 : 1 ); for ( let k = 0; k < n; k ++ ) out.push( { line: [ ...Array.from( { length: m + 1 }, ( _, i ): Point => { const x = - W / 2 + i * W / m; return [ x, y( k, x ) ]; } ), ...Array.from( { length: m + 1 }, ( _, i ): Point => { const x = W / 2 - i * W / m; return [ x, y( k + 1, x ) ]; } ) ], tint: [ BLACK, WHITE, RED, YELLOW ][ k ] } ); return lay( [ W, H ], out ); } )();
/** Leaves to both sides of a stalk. */
const LEAVES = ( () => { const W = 0.62, H = 0.44, out: InlayPiece[] = [ oblong( - W / 2, - H / 2, W / 2, H / 2, BLACK ), oblong( - 0.016, - H / 2, 0.016, H / 2, YELLOW, 1 ) ]; for ( const e of [ - 1, 1 ] ) for ( let k = 0; k < 2; k ++ ) out.push( oval( e * 0.155, - H / 4 + k * H / 2, 0.135, 0.058, k ? WHITE : RED, 1, e * 0.5 ) ); return lay( [ W, H ], out ); } )();
/** Scales. */
const SCALES = ( () => { const W = 0.44, H = 0.4, out: InlayPiece[] = [ oblong( - W / 2, - H / 2, W / 2, H / 2, RED ) ]; [ [ - 0.11, - 0.1 ], [ 0.11, - 0.1 ], [ 0, 0.1 ] ].forEach( ( [ x, y ], k ) => { out.push( oval( x, y, 0.1, 0.092, k === 2 ? YELLOW : WHITE, 1 ), oval( x, y, 0.055, 0.05, BLACK, 2 ) ); } ); return lay( [ W, H ], out ); } )();
export const FRONT_PAINT = { other: null, gaze: GAZE, waves: WAVES, leaves: LEAVES, scales: SCALES } as const;
