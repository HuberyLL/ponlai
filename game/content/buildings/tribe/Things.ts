// What stands about a house of the first builders: pots, a hearth, a trunk cut into steps, a boat burned out of
// one, fish on a rack; and the bones of great beasts, where there was no wood to build with.
//
// Each is drawn in its own metres and set where a post of a skeleton stands, as large as that post is high.
import type { Carved, Form, Placed, Point, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { ASH, BONE, COBBLE, EMBER, FLAG, GREY_POT, HEWN, IVORY, POT, SKIN_OF_FISH } from './Stuffs.ts';

/** `high`: how high it is as it is drawn, or how long where it runs from its foot to its head. `climbs`: it does, its upper side away from what it leans on. */
export interface Thing { as: 'thing'; of: readonly Carved[]; high: number; climbs?: boolean; variants?: number; /** its thinnest wall, metres: it keeps that however far away it is seen from */ thin?: number }

const joined = ( ...of: Placed[] ): Form => ( { kind: 'joined', soft: 0.006, of } ), upright = ( line: Point[], at: Vec = [ 0, 0, 0 ], less = false ): Placed => ( { form: { kind: 'turned', line }, at, turn: [ 0, 0, Math.PI / 2 ], less } ), limb = ( ...line: Array<readonly [ number, number, number, number ]> ): Placed => ( { form: { kind: 'limb', line } } ), ball = ( size: Vec, at: Vec, less = false ): Placed => ( { form: { kind: 'ball', size }, at, less } ), box = ( size: Vec, at: Vec, less = false, turn?: Vec ): Placed => ( { form: { kind: 'box', size }, at, less, turn } );
const thing = ( high: number, ...of: Carved[] ): Thing => ( { as: 'thing', of, high } );
/** A pot from its outline: heights and radii from its foot up, as thick as said. */
const pot = ( look: Omit<Carved, 'form'>, line: readonly Point[], thick = 0.012 ): Carved => ( { ...look, form: joined( upright( [ [ line[ 0 ][ 0 ], 0 ], ...line, ...[ ...line ].reverse().map( ( [ y, r ] ): Point => [ Math.max( y - ( y === line[ line.length - 1 ][ 0 ] ? 0 : - 0.2 * thick ), line[ 0 ][ 0 ] + thick ), Math.max( 0.001, r - thick ) ] ), [ line[ 0 ][ 0 ] + thick, 0 ] ] ) ) } );
const JAR = pot( POT, [ [ 0, 0.09 ], [ 0.06, 0.15 ], [ 0.17, 0.2 ], [ 0.28, 0.19 ], [ 0.35, 0.13 ], [ 0.39, 0.105 ], [ 0.42, 0.13 ] ] ), COOKING = pot( GREY_POT, [ [ 0, 0.03 ], [ 0.03, 0.12 ], [ 0.1, 0.175 ], [ 0.17, 0.17 ], [ 0.21, 0.145 ], [ 0.24, 0.17 ] ] ), POINTED = pot( POT, [ [ 0, 0.012 ], [ 0.12, 0.07 ], [ 0.28, 0.125 ], [ 0.4, 0.125 ], [ 0.5, 0.06 ], [ 0.54, 0.045 ], [ 0.57, 0.06 ] ] );
/** What a fire leaves: ash, low and soft, so far about. */
const ashes = ( r: number, n: number ): Carved => ( { ...ASH, form: { kind: 'joined', soft: 0.05, of: [ ball( [ 1.9 * r, 0.07, 1.8 * r ], [ 0, 0, 0 ] ), ...Array.from( { length: n }, ( _, k ): Placed => { const a = 2.39996 * k, q = r * Math.sqrt( ( k + 0.5 ) / n ), d = 0.1 + 0.09 * Math.sin( 5.3 * k ) ** 2; return ball( [ 1.5 * d, 0.05 * ( 1.3 - q / r ) + 0.03, 1.2 * d ], [ q * Math.cos( a ), 0.015 + 0.03 * ( 1 - q / r ), q * Math.sin( a ) ] ); } ) ] } } );
/** Stones in a ring, ash and burnt ends of wood in it. */
const ringOf = ( n: number, r: number, size: number ): Placed[] => Array.from( { length: n }, ( _, k ): Placed => { const a = k / n * 2 * Math.PI, q = size * ( 0.85 + 0.3 * Math.sin( k * 2.7 ) ); return ball( [ 1.2 * q, 0.9 * q, q ], [ r * Math.cos( a ), 0.28 * q, r * Math.sin( a ) ] ); } );
const HEARTH = [ { ...COBBLE, form: joined( ...ringOf( 11, 0.44, 0.24 ) ) }, ashes( 0.36, 16 ), { ...EMBER, form: joined( limb( [ - 0.42, 0.13, - 0.1, 0.04 ], [ 0, 0.09, 0, 0.035 ], [ 0.12, 0.07, 0.04, 0.02 ] ), limb( [ 0.36, 0.15, - 0.2, 0.045 ], [ 0.02, 0.09, - 0.02, 0.035 ] ), limb( [ 0.1, 0.13, 0.42, 0.038 ], [ - 0.02, 0.1, 0.02, 0.03 ] ) ) } ] as const;
/** Four flags on edge round a fire, as in the houses of the north. */
const KERB = [ { ...FLAG, form: joined( ...[ [ 0, 0.62 ], [ 0, - 0.62 ] ].map( ( [ , z ] ) => box( [ 1.36, 0.24, 0.07 ], [ 0, 0.06, z ] ) ), ...[ 0.66, - 0.66 ].map( ( x ) => box( [ 0.07, 0.22, 1.2 ], [ x, 0.05, 0 ] ) ) ) }, ashes( 0.52, 22 ), { ...EMBER, form: joined( limb( [ - 0.42, 0.12, - 0.2, 0.034 ], [ 0, 0.1, 0, 0.03 ], [ 0.24, 0.09, 0.14, 0.018 ] ), limb( [ 0.34, 0.12, - 0.3, 0.03 ], [ 0.04, 0.1, 0.02, 0.026 ] ), limb( [ - 0.1, 0.1, 0.4, 0.028 ], [ 0.02, 0.11, 0.05, 0.02 ] ) ) } ];
/** Two shelves of flags on three uprights. */
const SHELVES = { ...FLAG, form: joined( ...[ - 0.78, 0, 0.78 ].flatMap( ( x ) => [ box( [ 0.11, 0.62, 0.38 ], [ x, 0.31, 0 ] ), box( [ 0.1, 0.5, 0.36 ], [ 0.94 * x, 0.94, 0 ] ) ] ), box( [ 1.86, 0.06, 0.46 ], [ 0, 0.65, 0 ] ), box( [ 1.8, 0.055, 0.44 ], [ 0.02, 1.21, 0 ] ) ) };
/** A bed: flags on edge round a place for heather, two uprights at its corners. */
const BED = { ...FLAG, form: joined( box( [ 1.75, 0.5, 0.08 ], [ 0, 0.2, 0.55 ] ), box( [ 0.08, 0.62, 1.05 ], [ - 0.86, 0.24, 0 ] ), box( [ 0.08, 0.56, 1.05 ], [ 0.86, 0.22, 0 ] ), box( [ 0.16, 1.3, 0.12 ], [ - 0.84, 0.6, 0.5 ] ), box( [ 0.14, 1.2, 0.12 ], [ 0.84, 0.55, 0.5 ] ) ) };
/** One trunk with steps cut into it, x up along it, its steps toward y. */
const NOTCHED = { ...HEWN, form: joined( limb( [ 0, 0, 0, 0.115 ], [ 1.1, 0.012, 0.01, 0.105 ], [ 2.4, 0, 0, 0.092 ] ), ...Array.from( { length: 7 }, ( _, k ): Placed => box( [ 0.2, 0.13, 0.4 ], [ 0.28 + 0.31 * k, 0.085, 0 ], true, [ 0, 0, - 0.38 ] ) ) ) };
/** A hull burned and hewn out of one trunk: x along it. */
const DUGOUT = { ...HEWN, fine: 0.018, form: joined( ball( [ 5.2, 0.86, 0.78 ], [ 0, 0.34, 0 ] ), box( [ 6, 0.6, 1.4 ], [ 0, 0.74, 0 ], true ), ball( [ 4.7, 0.74, 0.64 ], [ 0, 0.4, 0 ], true ), box( [ 0.09, 0.05, 0.6 ], [ - 0.9, 0.36, 0 ] ), box( [ 0.09, 0.05, 0.6 ], [ 1, 0.36, 0 ] ) ) };
const PADDLE = { ...HEWN, form: joined( limb( [ 0, 0, 0, 0.018 ], [ 1.1, 0, 0, 0.016 ] ), ball( [ 0.6, 0.025, 0.15 ], [ 1.35, 0, 0 ] ) ) };
/** A fish split open, hung by its tail: y up. */
const FISH = { ...SKIN_OF_FISH, form: joined( ball( [ 0.11, 0.34, 0.022 ], [ 0, - 0.24, 0 ] ), ball( [ 0.06, 0.12, 0.016 ], [ 0, - 0.05, 0 ] ), box( [ 0.09, 0.05, 0.008 ], [ 0, 0, 0 ] ) ) };
/** A stone as it came, round with the sea. */
const STONE = { ...COBBLE, form: joined( ball( [ 0.3, 0.2, 0.22 ], [ 0, 0.05, 0 ] ), ball( [ 0.2, 0.18, 0.2 ], [ 0.06, 0.07, 0.03 ] ) ) }, BOULDER = { ...COBBLE, fine: 0.018, form: joined( ball( [ 0.9, 0.7, 0.7 ], [ 0, 0.18, 0 ] ), ball( [ 0.6, 0.6, 0.62 ], [ 0.2, 0.2, 0.1 ] ) ) };
// ---- the great beasts' bones, y up
/** A tusk in its long bow, set in the ground by its root. */
const TUSK = { ...IVORY, form: joined( limb( ...Array.from( { length: 15 }, ( _, k ) => { const t = k / 14, a = 1.9 * t; return [ - 0.62 * ( 1 - Math.cos( a ) ), 1.55 * Math.sin( a ), 0.2 * t * t, 0.085 * ( 1 - 0.62 * t ) ] as const; } ) ) ) };
/** A lower jaw stood on its chin, its two branches up: each a crescent, thick where the teeth sat. */
const JAW = { ...BONE, form: joined( ...[ - 1, 1 ].map( ( e ) => limb( [ - 0.02, 0.04, 0, 0.06 ], [ 0.06, 0.12, e * 0.07, 0.085 ], [ 0.11, 0.25, e * 0.14, 0.095 ], [ 0.09, 0.39, e * 0.195, 0.085 ], [ 0.01, 0.51, e * 0.225, 0.062 ], [ - 0.09, 0.59, e * 0.235, 0.036 ] ) ) ) };
/** A bone of a leg, its two heads thick. */
const LEG = { ...BONE, form: joined( limb( [ 0, 0, 0, 0.1 ], [ 0, 0.12, 0, 0.075 ], [ 0.02, 0.45, 0.01, 0.06 ], [ 0, 0.78, 0, 0.078 ], [ 0, 0.9, 0, 0.1 ] ), ball( [ 0.24, 0.16, 0.2 ], [ 0, 0.92, 0 ] ), ball( [ 0.22, 0.16, 0.24 ], [ 0, 0, 0 ] ) ) };
/** A shoulder blade: a fan as thin as a board. */
const BLADE = { ...BONE, form: joined( { form: { kind: 'sawn', thick: 0.03, line: [ [ - 0.08, 0 ], [ 0.08, 0 ], [ 0.14, 0.2 ], [ 0.33, 0.62 ], [ 0.2, 0.74 ], [ - 0.2, 0.7 ], [ - 0.24, 0.5 ], [ - 0.12, 0.2 ] ] } }, limb( [ 0, 0, 0, 0.075 ], [ 0.02, 0.12, 0.02, 0.05 ], [ 0.03, 0.6, 0.05, 0.022 ] ) ) };

export const THINGS = {
	jar: { ...thing( 0.42, JAR ), thin: 0.012 }, 'cooking pot': { ...thing( 0.24, COOKING ), thin: 0.012 }, 'pointed jar': { ...thing( 0.57, POINTED ), thin: 0.012 }, hearth: thing( 0.3, ...HEARTH ), kerb: thing( 0.2, ...KERB ), shelves: thing( 1.24, SHELVES ), 'stone bed': thing( 1.2, BED ),
	'step trunk': { ...thing( 2.4, NOTCHED ), climbs: true }, dugout: thing( 0.44, DUGOUT ), paddle: { ...thing( 1.65, PADDLE ), climbs: true }, fish: { ...thing( 0.42, FISH ), variants: 4 }, stone: { ...thing( 0.2, STONE ), variants: 5 }, boulder: { ...thing( 0.55, BOULDER ), variants: 4 },
	tusk: { ...thing( 1.55, TUSK ), variants: 3 }, jaw: { ...thing( 0.6, JAW ), variants: 5 }, 'leg bone': { ...thing( 0.98, LEG ), variants: 4, climbs: false }, 'shoulder blade': { ...thing( 0.74, BLADE ), variants: 3 },
} as const satisfies Readonly<Record<string, Thing>>;
/** What hangs from the net on a roof. */
export const NET_STONE: Carved = STONE;
