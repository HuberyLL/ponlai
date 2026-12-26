// What is painted on a house of earth: nets, arrow heads, halves of a gourd, bands, in burnt red, black and white.
//
// Each is drawn as an inlay whose pieces are the painted fields ( ../../../render/building/Inlay.ts ): the lines
// between them are pressed into the mud before the colour is put on, so a joint is right for that too.
import type { Inlay, InlayPiece, InlayTint, Point } from '../../../render/building.ts';
import type { Lay } from '../desert/Fields.ts';
import { EARTH_PAINT } from './Stuffs.ts';

const tint = ( colours: InlayTint[ 'colours' ] ): InlayTint => ( { colours, rough: 0.93, gone: 1 } ), TINTS = [ tint( EARTH_PAINT.red ), tint( EARTH_PAINT.black ), tint( EARTH_PAINT.white ) ], RED = 0, BLACK = 1, WHITE = 2;
const of = ( size: readonly [ number, number ], pieces: InlayPiece[] ): Inlay => ( { surface: 'clayearth', size, pieces, tints: TINTS, bed: { surface: 'clayearth', colour: [ 0.16, 0.09, 0.055 ], deep: 0.004 }, joint: 0.004, edge: [ 0.007, 0.0022 ], leans: 0.003, differ: 0.12 } ), lay = ( inlay: Inlay ): Lay => ( { of: inlay, proud: 0.012 } );
const oblong = ( x0: number, y0: number, x1: number, y1: number, tint: number, over?: number ): InlayPiece => ( { line: [ [ x0, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ] ], tint, over } );
/** A net of lozenges, each cut in four, light against dark. */
const NETS = ( () => { const W = 0.44, H = 0.56, n = 2, w = W / n, h = H / n, out: InlayPiece[] = []; for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < n; j ++ ) { const x = - W / 2 + i * w, y = - H / 2 + j * h, m: Point = [ x + w / 2, y + h / 2 ], c: Point[] = [ [ x, y ], [ x + w, y ], [ x + w, y + h ], [ x, y + h ] ]; c.forEach( ( p, k ) => out.push( { line: [ p, c[ ( k + 1 ) % 4 ], m ], tint: k % 2 ? ( i + j ) % 2 ? RED : BLACK : WHITE } ) ); } return of( [ W, H ], out ); } )();
/** Arrow heads one over the other. */
const ARROWS = ( () => { const W = 0.38, H = 0.62, n = 2, h = H / n, out: InlayPiece[] = []; for ( let j = 0; j < n; j ++ ) { const y = - H / 2 + j * h; out.push( { line: [ [ - W / 2, y ], [ W / 2, y ], [ 0, y + h ] ], tint: j % 2 ? RED : BLACK }, { line: [ [ - W / 2, y ], [ 0, y + h ], [ - W / 2, y + h ] ], tint: WHITE }, { line: [ [ W / 2, y ], [ W / 2, y + h ], [ 0, y + h ] ], tint: WHITE } ); } return of( [ W, H ], out ); } )();
/** Halves of a gourd, back to back, on a dark ground. */
const CALABASH = ( () => { const W = 0.52, H = 0.52, half = ( x: number, e: number, r: number, t: number, over: number ): InlayPiece => ( { line: Array.from( { length: 11 }, ( _, k ): Point => { const a = Math.PI * k / 10; return [ x + r * Math.cos( a ), e * ( r * Math.sin( a ) ) - e * 0.235 ]; } ), tint: t, over } ); return of( [ W, H ], [ oblong( - W / 2, - H / 2, W / 2, H / 2, RED ), half( - W / 4, 1, 0.115, WHITE, 1 ), half( - W / 4, 1, 0.065, BLACK, 2 ), half( W / 4, - 1, 0.115, WHITE, 1 ), half( W / 4, - 1, 0.065, BLACK, 2 ), { line: [ [ - 0.012, - 0.24 ], [ 0.012, - 0.24 ], [ 0.012, 0.24 ], [ - 0.012, 0.24 ] ], tint: WHITE, over: 1 } ] ); } )();
/** A wall's foot rubbed black with a stone until it shines; a line of white; a frieze of red and white teeth for a tent. */
const DARK = of( [ 0.5, 0.42 ], [ oblong( - 0.25, - 0.21, 0.25, 0.21, BLACK ) ] ), LINE = of( [ 0.4, 0.1 ], [ oblong( - 0.2, - 0.05, 0.2, - 0.016, RED ), oblong( - 0.2, - 0.016, 0.2, 0.016, WHITE ), oblong( - 0.2, 0.016, 0.2, 0.05, RED ) ] );
export const HOUSE_PAINT = { other: null, dark: lay( DARK ), line: lay( LINE ), nets: lay( NETS ), arrows: lay( ARROWS ), calabash: lay( CALABASH ) } as const;
