// What the list of those who cultivate is written with: the layouts that cover their doors and pillars, the bands on
// their floors, the light in their gates, and the few things that stand in cells. The makings themselves are
// general ( ../RoundWork.ts, Faces.ts, Shine.ts, Cells.ts, Patterns.ts ).
import type { Carved, Crag, Form, LightSheet, Placed, Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { smithed } from '../Making.ts';
import type { Layout, Motif } from '../Patterns.ts';
import { type Thing, thing } from '../Put.ts';
import type { Shine } from '../Shine.ts';
import { COATED } from '../china/Paints.ts';
import { GREAT_BRONZE, LIT, ROCK, glow, jade } from './Looks.ts';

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

// ---- light
const sheet = ( surface: string, colour: LightSheet[ 'colour' ], fine: number ): LightSheet => ( { surface, colour, fine } );
/** What fills a gate: threads of light that fall, gold or blue; before a niche it is thin. */
export const curtain = ( colour: keyof typeof LIT, wide: number, more: Partial<Extract<Shine, { of: 'curtain' }>> = {} ): Shine => ( { as: 'light', of: 'curtain', look: sheet( 'lightFall', LIT[ colour ], 0.06 ), even: 0.3, wide, rim: 0.34, ...more } );
export const shell = ( colour: keyof typeof LIT, radius: number, more: Partial<Extract<Shine, { of: 'shell' }>> = {} ): Shine => ( { as: 'light', of: 'shell', look: sheet( 'lightVeil', LIT[ colour ], 0.2 ), even: 0.24, radius, rim: 0.09, ...more } );
export const cords = ( colour: keyof typeof LIT, count: number, radius: number, thick = 0.012 ): Shine => ( { as: 'light', of: 'cords', look: sheet( 'lightCord', LIT[ colour ], 0.1 ), even: 0.1, count, radius, thick } );
export const rays = ( colour: keyof typeof LIT, foot: number, head: number, fades = 0.3 ): Shine => ( { as: 'light', of: 'round', look: sheet( 'thinFall', LIT[ colour ], 0.06 ), even: 0, radius: [ foot, head ], fades } );

// ---- rock
const { fine: _fine, edge: _edge, warped: _warped, chips: _chips, wears: _wears, ...LIVING } = ROCK;
/** Granite as it stands in the mountains where such people live: split upright far more than across, grey and warm by turns, dark where water runs down it, moss and short green on every ledge. */
export const rockOf = ( line: readonly Point[], more: Partial<Crag> = {} ): Crag => ( {
	...LIVING, line, uneven: { share: 0.16, high: 9 }, cracked: [ { apart: 3.2, beds: 7.5, out: 1.15, open: 0.2 }, { apart: 1.15, beds: 3.1, out: 0.42, open: 0.09 }, { apart: 0.46, beds: 1.1, out: 0.09, open: 0.03 } ], dips: 0.16, fine: 0.07,
	skin: {
		...LIVING.skin, beds: [ [ 0.25, 0.225, 0.19 ], [ 0.31, 0.275, 0.225 ], [ 0.2, 0.185, 0.165 ], [ 0.36, 0.315, 0.245 ], [ 0.27, 0.225, 0.17 ] ], band: 2.6, differ: 0.12, drift: [ 1.6, 0.24 ], mottle: [ [ 0.3, 0.12 ], [ 0.09, 0.1 ] ],
		coats: [ { colour: [ [ 0.075, 0.072, 0.066 ], [ 0.05, 0.05, 0.047 ] ], share: 0.34, cover: 0.62, length: 0.55, streak: 7, gather: [ 3, 0.7 ], roughness: 0.9 }, { colour: [ [ 0.115, 0.14, 0.05 ], [ 0.055, 0.082, 0.024 ] ], share: 0.5, cover: 0.94, length: 0.5, sharp: 2.4, up: 1.5, hollow: 0.5, gather: [ 4, 0.35 ], roughness: 0.95 } ],
	},
	...more,
} );

// ---- small things that stand in cells
const turned = ( line: readonly Point[] ): Placed => ( { form: { kind: 'turned', line }, turn: [ 0, 0, PI / 2 ] } ), box = ( size: Vec, at: Vec ): Placed => ( { form: { kind: 'box', size }, at } ), joined = ( soft: number, ...of: Placed[] ): Form => ( { kind: 'joined', soft, of } ), twice = ( p: Point ): Point[] => [ p, p ];
const flame = ( colour: keyof typeof LIT, at: number, r: number ): Carved => ( { ...glow( colour, 0.004 ), form: joined( 0.002, { ...turned( [ [ 0, 0 ], [ 0.12 * r, 0.7 * r ], [ 0.8 * r, r ], [ 1.9 * r, 0.62 * r ], [ 3.1 * r, 0.16 * r ], [ 3.4 * r, 0 ] ] ), at: [ 0, at, 0 ] } ) } );
const BOWL: Carved = { ...GREAT_BRONZE, fine: 0.0025, form: joined( 0.002, turned( [ [ 0, 0 ], ...twice( [ 0, 0.05 ] ), [ 0.012, 0.046 ], [ 0.03, 0.02 ], [ 0.07, 0.017 ], [ 0.1, 0.034 ], [ 0.125, 0.066 ], ...twice( [ 0.15, 0.078 ] ), ...twice( [ 0.15, 0.07 ] ), [ 0.128, 0.05 ], [ 0.12, 0 ] ] ) ) };
/** A lamp for a life: it burns as long as the one it is lit for lives. */
export const SOUL_LAMP: Thing = thing( 0.23, BOWL, flame( 'metal', 0.13, 0.02 ) ), LAMP_OUT: Thing = thing( 0.23, BOWL );
/** A tablet with a name on it, on its foot. */
export const TABLET: Thing = thing( 0.3, { ...COATED, fine: 0.002, form: joined( 0.001, box( [ 0.13, 0.04, 0.07 ], [ 0, 0.02, 0 ] ), box( [ 0.09, 0.25, 0.022 ], [ 0, 0.165, 0 ] ), { form: { kind: 'box', size: [ 0.062, 0.19, 0.01 ] }, at: [ 0, 0.165, 0.012 ], less: true } ) } );
/** Slips of jade in a rack, each a book. */
export const SLIPS: Thing = thing( 0.24, { ...COATED, fine: 0.003, form: joined( 0.001, box( [ 0.24, 0.03, 0.12 ], [ 0, 0.015, 0 ] ), box( [ 0.24, 0.02, 0.012 ], [ 0, 0.09, - 0.03 ] ) ) }, { ...jade( 'leaf', { fine: 0.0016 } ), form: joined( 0, ...[ - 0.085, - 0.03, 0.03, 0.085 ].map( ( x, k ): Placed => ( { form: { kind: 'box', size: [ 0.036, 0.2 - 0.012 * k % 0.02, 0.012 ] }, at: [ x, 0.13, 0.004 * k ], turn: [ - 0.12, 0, 0.02 * ( k - 1.5 ) ] } ) ) ) } );
/** A small jar with its lid. */
export const JAR: Thing = thing( 0.2, { ...jade( 'fat', { fine: 0.002 } ), form: joined( 0.001, turned( [ [ 0, 0 ], ...twice( [ 0, 0.045 ] ), [ 0.04, 0.066 ], [ 0.1, 0.072 ], [ 0.14, 0.05 ], ...twice( [ 0.155, 0.03 ] ), ...twice( [ 0.158, 0.04 ] ), [ 0.178, 0.03 ], [ 0.19, 0.012 ], [ 0.2, 0.008 ], [ 0.2, 0 ] ] ) ) } );

