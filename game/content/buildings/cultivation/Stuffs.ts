// What the list of those who cultivate is written with: the layouts that cover their doors and pillars, the bands on
// their floors, and the few things that stand in cells. The makings themselves are
// general ( ../RoundWork.ts, Faces.ts, Cells.ts, Patterns.ts ).
import type { Carved, Form, Placed, Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { smithed } from '../Making.ts';
import type { Layout, Motif } from '../Patterns.ts';
import { type Thing, thing } from '../Put.ts';
import { COATED } from '../china/Paints.ts';
import { GREAT_BRONZE, jade } from './Looks.ts';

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
const turned = ( line: readonly Point[] ): Placed => ( { form: { kind: 'turned', line }, turn: [ 0, 0, PI / 2 ] } ), box = ( size: Vec, at: Vec ): Placed => ( { form: { kind: 'box', size }, at } ), joined = ( soft: number, ...of: Placed[] ): Form => ( { kind: 'joined', soft, of } ), twice = ( p: Point ): Point[] => [ p, p ];
const BOWL: Carved = { ...GREAT_BRONZE, fine: 0.0025, form: joined( 0.002, turned( [ [ 0, 0 ], ...twice( [ 0, 0.05 ] ), [ 0.012, 0.046 ], [ 0.03, 0.02 ], [ 0.07, 0.017 ], [ 0.1, 0.034 ], [ 0.125, 0.066 ], ...twice( [ 0.15, 0.078 ] ), ...twice( [ 0.15, 0.07 ] ), [ 0.128, 0.05 ], [ 0.12, 0 ] ] ) ) };
/** A lamp for a life: whoever it is lit for lives as long as it burns. */
export const SOUL_LAMP: Thing = thing( 0.23, BOWL );
/** A tablet with a name on it, on its foot. */
export const TABLET: Thing = thing( 0.3, { ...COATED, fine: 0.002, form: joined( 0.001, box( [ 0.13, 0.04, 0.07 ], [ 0, 0.02, 0 ] ), box( [ 0.09, 0.25, 0.022 ], [ 0, 0.165, 0 ] ), { form: { kind: 'box', size: [ 0.062, 0.19, 0.01 ] }, at: [ 0, 0.165, 0.012 ], less: true } ) } );
/** Slips of jade in a rack, each a book. */
export const SLIPS: Thing = thing( 0.24, { ...COATED, fine: 0.003, form: joined( 0.001, box( [ 0.24, 0.03, 0.12 ], [ 0, 0.015, 0 ] ), box( [ 0.24, 0.02, 0.012 ], [ 0, 0.09, - 0.03 ] ) ) }, { ...jade( 'leaf', { fine: 0.0016 } ), form: joined( 0, ...[ - 0.085, - 0.03, 0.03, 0.085 ].map( ( x, k ): Placed => ( { form: { kind: 'box', size: [ 0.036, 0.2 - 0.012 * k % 0.02, 0.012 ] }, at: [ x, 0.13, 0.004 * k ], turn: [ - 0.12, 0, 0.02 * ( k - 1.5 ) ] } ) ) ) } );
/** A small jar with its lid. */
export const JAR: Thing = thing( 0.2, { ...jade( 'fat', { fine: 0.002 } ), form: joined( 0.001, turned( [ [ 0, 0 ], ...twice( [ 0, 0.045 ] ), [ 0.04, 0.066 ], [ 0.1, 0.072 ], [ 0.14, 0.05 ], ...twice( [ 0.155, 0.03 ] ), ...twice( [ 0.158, 0.04 ] ), [ 0.178, 0.03 ], [ 0.19, 0.012 ], [ 0.2, 0.008 ], [ 0.2, 0 ] ] ) ) } );

