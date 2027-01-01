// What the list of those who cultivate is written with: the layouts that cover their doors and pillars, the bands on
// their floors, and the few things that stand in cells. The makings themselves are
// general ( ../RoundWork.ts, Faces.ts, Cells.ts, Patterns.ts ).
import type { Carved, Form, Placed, Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { smithed } from '../Making.ts';
import type { Layout, Motif } from '../Patterns.ts';
import { type Thing, thing } from '../Put.ts';
import { COATED, lacquered } from '../china/Paints.ts';
import { type Look, jade } from './Looks.ts';

const PI = Math.PI;
/** One link of a chain that carries a bridge: it lies along x. */
export const LINK: Carved = smithed( { kind: 'limb', line: Array.from( { length: 21 }, ( _, k ) => { const a = PI / 2 + k / 20 * 2 * PI, x = 0.07 * Math.cos( a ); return [ x + Math.sign( Math.round( 9 * x / 0.07 ) ) * 0.075, 0.07 * Math.sin( a ), 0, 0.022 ] as const; } ) }, { fine: 0.007 } );

// ---- ornament, by how large it is cut: `line` is half its finest line
const m = ( as: Motif[ 'as' ], line: number, up: number, more: Partial<Motif> = {} ): Motif => ( { as, line, up, ...more } );
/** The ground of square spirals under everything else, much lower than that. */
const ground = ( line: number, up: number ): Motif => m( 'thunder', 0.55 * line, 0.4 * up, { every: 5.4 * line } );
/** What covers a gate: a border of hooked dragons, discs that roll, the beast's face as broad as the gate, clouds. `line`, `up`: how broad and how high its lines are, metres. */
export const beastly = ( line: number, up: number ): Layout => ( { border: { wide: 13 * line, of: [ m( 'hooks', 0.7 * line, 0.8 * up ) ] }, fillet: [ 1.1 * line, 1.2 * up ], fields: [ { share: 1, of: [ ground( line, up ), m( 'coil', line, up ) ] }, { share: 2.4, broad: 1.42, of: [ ground( line, up ), m( 'beast', line, up ) ] }, { share: 0.9, of: [ ground( line, up ), m( 'hooks', 1.7 * line, up, { every: 1.9 } ) ] } ] } );
/** A pillar's shaft: a face above, clouds under it, long blades at the foot. */
export const shafted = ( line: number, up: number ): Layout => ( { border: { wide: 6 * line, of: [] }, fillet: [ line, up ], fields: [ { share: 0.8, of: [ ground( line, up ), m( 'coil', line, up ) ] }, { share: 1.7, of: [ ground( line, up ), m( 'hooks', 1.2 * line, up, { upright: true, every: 1.7 } ) ] }, { share: 0.9, broad: 1.42, of: [ ground( line, up ), m( 'beast', line, up ) ] } ] } );
/** One row of frets or of clouds, for a cap, a foot, the edge of a slab. */
export const row = ( as: Motif[ 'as' ], line: number, up: number ): Layout => ( { fillet: [ line, up ], fields: [ { share: 1, of: [ m( as, line, up ) ] } ] } );
/** The same over a ground of square spirals: for a lintel. */
export const grounded = ( as: Motif[ 'as' ], line: number, up: number ): Layout => ( { fillet: [ 0.7 * line, up ], fields: [ { share: 1, of: [ ground( 0.7 * line, up ), m( as, line, up ) ] } ] } );
export const motif = m;

// ---- small things that stand in cells
const box = ( size: Vec, at: Vec ): Placed => ( { form: { kind: 'box', size }, at } ), joined = ( soft: number, ...of: Placed[] ): Form => ( { kind: 'joined', soft, of } ), twice = ( p: Point ): Point[] => [ p, p ];
/** Dark hardwood, rubbed with oil until it shines a little: shelves and cases. */
export const ROSEWOOD: Look = { ...COATED, layers: lacquered( [ [ 0.058, 0.0265, 0.0125 ], [ 0.046, 0.021, 0.01 ], [ 0.074, 0.035, 0.0165 ] ], { gesso: 0, lacquer: 0, dull: 0.15, rough: 0.42 } ) };
const dry = ( ...of: Vec[] ): Look => ( { ...COATED, marks: [], layers: lacquered( of, { gesso: 0, lacquer: 0, dull: 0.9, rough: 0.9 } ), edge: 0.0006, fine: 0.003 } );
const PAPER = dry( [ 0.6, 0.51, 0.36 ], [ 0.52, 0.43, 0.29 ], [ 0.66, 0.57, 0.42 ] ), BLUE = dry( [ 0.035, 0.055, 0.1 ], [ 0.028, 0.045, 0.082 ], [ 0.045, 0.07, 0.12 ] ), SILK = dry( [ 0.3, 0.2, 0.1 ], [ 0.24, 0.155, 0.075 ], [ 0.36, 0.25, 0.135 ] );
const pile = ( seed: number, heights: readonly number[] ): Array<{ y: number; h: number; x: number; turn: number; wide: number }> => { let y = 0; return heights.map( ( h, k ) => { const own = { y, h, x: 0.012 * Math.sin( 7.1 * k + seed ), turn: 0.07 * Math.sin( 3.7 * k + 2 * seed ), wide: 0.19 + 0.012 * Math.sin( 5.3 * k + seed ) }; y += h; return own; } ); };
/** Books that lie one on the other, each some thin volumes between covers of blue cloth: from the front one sees the paper's edges. */
const books = ( seed: number, ...piles: ReadonlyArray<readonly number[]> ): Thing => { const all = piles.flatMap( ( heights, i ) => pile( seed + 3 * i, heights ).map( ( b ) => ( { ...b, x: b.x + ( i - ( piles.length - 1 ) / 2 ) * 0.225 } ) ) ), turned = ( { x, turn, y }: { x: number; turn: number; y: number }, size: Vec, up: number ): Placed => ( { ...box( size, [ x, y + up, 0 ] ), turn: [ 0, turn, 0 ] } ); return thing( Math.max( ...all.map( ( b ) => b.y + b.h ) ), { ...PAPER, form: joined( 0, ...all.map( ( b ) => turned( b, [ b.wide - 0.014, b.h - 0.012, 0.25 ], b.h / 2 ) ) ) }, { ...BLUE, form: joined( 0, ...all.flatMap( ( b ) => [ turned( b, [ b.wide, 0.0075, 0.262 ], 0.0045 ), turned( b, [ b.wide, 0.0075, 0.262 ], b.h - 0.0045 ) ] ) ) } ); };
export const BOOKS: readonly Thing[] = [ books( 1, [ 0.05, 0.062, 0.044, 0.056 ], [ 0.06, 0.05, 0.048 ] ), books( 4, [ 0.07, 0.05 ], [ 0.055, 0.06, 0.05, 0.045 ] ), books( 8, [ 0.045, 0.055, 0.05, 0.06, 0.05 ], [ 0.06, 0.05, 0.055, 0.045 ] ) ];
/** Rolls of silk and paper in a heap, their ends to the front, a knob of wood in each. */
const rolls = ( r: number, ...rows: number[] ): Thing => { const at = rows.flatMap( ( n, j ) => Array.from( { length: n }, ( _, k ): readonly [ number, number, number ] => [ ( k - ( n - 1 ) / 2 ) * 2.06 * r, r + j * 1.76 * r, 0.012 * Math.sin( 9.1 * k + 4.3 * j ) ] ) ), along = ( [ x, y, z ]: readonly [ number, number, number ], line: readonly Point[] ): Placed => ( { form: { kind: 'turned', line }, at: [ x, y, z ], turn: [ 0, PI / 2, 0 ] } ), stick = 0.36 * r; return thing( r * ( 2 + 1.76 * ( rows.length - 1 ) ), { ...SILK, form: joined( 0.0006, ...at.map( ( p ) => along( p, [ [ - 0.13, 0 ], ...twice( [ - 0.13, r ] ), ...twice( [ 0.13, r ] ), [ 0.13, 0 ] ] ) ) ) }, { ...ROSEWOOD, fine: 0.003, form: joined( 0, ...at.map( ( p ) => along( p, [ [ - 0.15, 0 ], ...twice( [ - 0.15, stick ] ), ...twice( [ 0.15, stick ] ), [ 0.15, 0 ] ] ) ) ) } ); };
export const ROLLS: readonly Thing[] = [ rolls( 0.03, 7, 6, 5, 4 ), rolls( 0.036, 6, 5, 3 ) ];
/** Slips of jade in a rack, each a book. */
export const SLIPS: Thing = thing( 0.24, { ...ROSEWOOD, fine: 0.003, form: joined( 0.001, box( [ 0.24, 0.03, 0.12 ], [ 0, 0.015, 0 ] ), box( [ 0.24, 0.02, 0.012 ], [ 0, 0.09, - 0.03 ] ) ) }, { ...jade( 'leaf', { fine: 0.0016 } ), form: joined( 0, ...[ - 0.085, - 0.03, 0.03, 0.085 ].map( ( x, k ): Placed => ( { form: { kind: 'box', size: [ 0.036, 0.2 - 0.012 * k % 0.02, 0.012 ] }, at: [ x, 0.13, 0.004 * k ], turn: [ - 0.12, 0, 0.02 * ( k - 1.5 ) ] } ) ) ) } );
