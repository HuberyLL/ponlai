// What hangs on a house or is let down from it on iron: chains, a shop's sign, a lantern on its arm, the hook of
// a crane on its rope. A thing of several parts stands where a skeleton names it, as one.
import { type Carved, type Form, type LaidRope, type Placed, type Point, type Structure, type MadeVec as Vec, layRope } from '../../../../packages/render/making.ts';
import type { Bar } from '../../../../packages/render/building.ts';
import { type CoatedTimber, X, Y, carved, from, jog, timber } from '../Laying.ts';
import { plainSkin, sharp } from '../Making.ts';
import { TRIBE } from '../Tribe.ts';
import { EUROPE_FRAMES } from './Frames.ts';
import { EUROPE_METALS } from './Metals.ts';

/** Links in a row, each turned a quarter from the last: how far apart their middles are; how far the row hangs through, a share of its length. */
export interface Chain { as: 'chain'; link: Carved; every: number; sags: number }
/** A rope pulled straight. */
export interface Hauled { as: 'rope'; rope: LaidRope }
/** Several parts about one place, drawn with its foot at 0, x the way it looks; as it is drawn it is so high. */
export interface Group { as: 'group'; of: ReadonlyArray<{ name: string; of: Carved | CoatedTimber; at: Vec; x?: Vec; y?: Vec }>; high: number }

export function chained( s: Structure, { from: a, to: b, of }: Bar, { link, every, sags }: Chain ): void {

	const d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], l = Math.hypot( ...d ), flat = Math.hypot( d[ 0 ], d[ 2 ] ) / l, deep = sags * l * flat, n = Math.max( 1, Math.round( l * ( 1 + 2.6 * ( sags * flat ) ** 2 ) / every ) ), at = ( t: number ): Vec => { const p = from( a, d, t ); return [ p[ 0 ], p[ 1 ] - 4 * deep * t * ( 1 - t ), p[ 2 ] ]; }, side: Vec = flat > 0.05 ? [ - d[ 2 ], 0, d[ 0 ] ] : [ 1, 0, 0 ];
	for ( let k = 0; k < n; k ++ ) { const p = at( k / n ), q = at( ( k + 1 ) / n ), way: Vec = [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ], up: Vec = [ side[ 1 ] * way[ 2 ] - side[ 2 ] * way[ 1 ], side[ 2 ] * way[ 0 ] - side[ 0 ] * way[ 2 ], side[ 0 ] * way[ 1 ] - side[ 1 ] * way[ 0 ] ]; s.place( carved( s, of ?? 'chain', link, 4 ), from( p, way, 0.5 ), way, k % 2 ? side : up, { older: jog( s, 0.15 ) } ); }

}

export function hauled( s: Structure, { from: a, to: b, of }: Bar, { rope }: Hauled ): void {

	const way: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], l = Math.hypot( ...way ), n = Math.max( 1, Math.round( l / 1.5 ) ), long = Math.round( l / n * 1000 ) / 1000;
	for ( let k = 0; k < n; k ++ ) s.place( s.kind( of ?? 'rope', [ long ], 2, ( mesh, own ) => layRope( mesh, rope, [ 0, 1, 2, 3, 4 ].map( ( i ): Vec => [ long * i / 4, 0, 0 ] ), own ), rope ), from( a, way, k / n ), way, Math.abs( way[ 1 ] ) > 0.9 * l ? [ 1, 0, 0 ] : Y );

}

/** Puts a group with its foot at a place, looking the way it is told. */
export function grouped( s: Structure, foot: Vec, way: Vec, size: number, { of }: Group ): void {

	const z: Vec = [ way[ 1 ] * 0 - way[ 2 ], 0, way[ 0 ] ], turned = ( [ x, y, c ]: Vec ): Vec => [ x * way[ 0 ] + c * z[ 0 ], y, x * way[ 2 ] + c * z[ 2 ] ];
	for ( const { name, of: one, at, x = X, y = Y } of of ) s.place( 'size' in one ? timber( s, name, one, 2 ) : carved( s, name, one, 2 ), from( foot, turned( at ), size ), turned( x ), turned( y ), { size, older: jog( s, 0.1 ) } );

}

const iron = ( form: Form, more: Partial<Carved> = {} ): Carved => ( { ...EUROPE_METALS.ring.boss, carved: undefined, form, edge: 0.002, fine: 0.0016, ...more } );
const oval = ( long: number, wide: number, r: number ): Form => ( { kind: 'limb', line: Array.from( { length: 17 }, ( _, k ) => { const a = 2 * Math.PI * k / 16, c = Math.cos( a ), d = Math.sin( a ); return [ long / 2 * Math.sign( c ) * Math.abs( c ) ** 0.8, wide / 2 * Math.sign( d ) * Math.abs( d ) ** 0.6, 0, r ] as const; } ) } );
const rod = ( line: ReadonlyArray<readonly [ number, number, number ]>, r: number ): Placed => ( { form: { kind: 'limb', line: line.map( ( p ) => [ ...p, r ] as const ) } } );
/** A curl at the end of a rod: from where it leaves it, turning in. */
const curl = ( x: number, y: number, r: number, start: number, turns: number ): Array<readonly [ number, number, number ]> => Array.from( { length: 15 }, ( _, k ) => { const t = k / 14, a = start + turns * 2 * Math.PI * t, q = r * ( 1 - 0.72 * t ); return [ x + q * Math.cos( a ), y + q * Math.sin( a ), 0 ] as const; } );
/** An arm out of a wall: its bar, a brace that is bent, a curl over its end; `long` to where the thing hangs. */
const arm = ( long: number ): Carved => iron( { kind: 'joined', soft: 0.003, of: [ { form: { kind: 'box', size: [ long + 0.12, 0.024, 0.024 ] }, at: [ long / 2 + 0.06, 0.32, 0 ] }, { form: { kind: 'box', size: [ 0.014, 0.52, 0.05 ] }, at: [ 0.007, 0.16, 0 ] }, rod( [ [ 0.01, - 0.06, 0 ], [ 0.16 * long, - 0.02, 0 ], [ 0.42 * long, 0.12, 0 ], [ 0.6 * long, 0.31, 0 ] ], 0.009 ), rod( curl( long + 0.1, 0.375, 0.055, - Math.PI / 2, 1.3 ), 0.0075 ), rod( curl( 0.3 * long, 0.235, 0.05, Math.PI / 2, - 1.3 ), 0.0065 ) ] } );

const plank = ( high: number, wide: number, long = 1 ): CoatedTimber => ( { ...EUROPE_FRAMES.wood, size: [ long, high, wide ] } );
/** A board cut like a shield, or like a boot, a jug, a fish: whoever cannot read knows what is sold. */
const SIGNS: Readonly<Record<string, readonly Point[]>> = {
	shield: [ ...sharp( [ - 0.25, 0.3 ], [ 0.25, 0.3 ] ), [ 0.25, 0 ], [ 0.2, - 0.18 ], [ 0.1, - 0.3 ], ...sharp( [ 0, - 0.36 ] ), [ - 0.1, - 0.3 ], [ - 0.2, - 0.18 ], [ - 0.25, 0 ] ],
	jug: [ ...sharp( [ - 0.12, 0.3 ], [ 0.1, 0.3 ] ), [ 0.1, 0.24 ], [ 0.2, 0.26 ], [ 0.27, 0.16 ], [ 0.25, 0.02 ], [ 0.17, - 0.08 ], [ 0.16, - 0.2 ], ...sharp( [ 0.12, - 0.3 ], [ - 0.13, - 0.3 ] ), [ - 0.2, - 0.16 ], [ - 0.2, 0.02 ], [ - 0.11, 0.18 ] ],
	boot: [ ...sharp( [ - 0.16, 0.32 ], [ 0.06, 0.32 ] ), [ 0.05, 0.05 ], [ 0.1, - 0.08 ], [ 0.27, - 0.16 ], [ 0.31, - 0.24 ], ...sharp( [ 0.28, - 0.3 ], [ - 0.03, - 0.3 ], [ - 0.05, - 0.26 ], [ - 0.08, - 0.3 ], [ - 0.18, - 0.3 ] ), [ - 0.18, - 0.1 ] ],
	fish: [ ...sharp( [ - 0.33, 0.13 ] ), [ - 0.24, 0.04 ], [ - 0.08, 0.13 ], [ 0.12, 0.13 ], [ 0.27, 0.05 ], [ 0.34, - 0.02 ], [ 0.27, - 0.07 ], [ 0.1, - 0.14 ], [ - 0.1, - 0.13 ], [ - 0.24, - 0.05 ], ...sharp( [ - 0.34, - 0.14 ] ), [ - 0.28, 0 ] ],
};
const sign = ( line: readonly Point[] ): Group => { const top = Math.max( ...line.map( ( p ) => p[ 1 ] ) ), y = 0.32 - 0.16 - top, long = 0.62; return { as: 'group', high: 1, of: [ { name: 'sign arm', of: arm( long + 0.18 ), at: [ 0, 0, 0 ] }, ...[ - 0.09, 0.09 ].map( ( x ) => ( { name: 'sign link', of: CHAIN.link, at: [ long - 0.1 + x, 0.32 - 0.075, 0 ] as Vec, x: [ 0, 1, 0 ] as Vec, y: [ 1, 0, 0 ] as Vec } ) ), { name: 'sign board', of: { ...plank( 0.6, 0.035, 0.5 ), form: { kind: 'sawn', thick: 0.035, line: line.map( ( [ a, b ] ): Point => [ a, b ] ) } } as CoatedTimber, at: [ long - 0.1, y, 0 ] } ] }; };
const CHAIN: Chain = { as: 'chain', link: iron( oval( 0.13, 0.075, 0.0095 ) ), every: 0.104, sags: 0.05 }, SMALL_CHAIN: Chain = { ...CHAIN, link: iron( oval( 0.062, 0.036, 0.0045 ), { fine: 0.0012 } ), every: 0.05 };
/** A lantern of iron with panes of horn, on an arm. */
const LANTERN: Group = ( () => {

	const long = 0.42, y = - 0.12, h = 0.26, r = 0.085, at = [ - 1, 1 ];
	const cage = iron( { kind: 'joined', soft: 0.001, of: [ ...at.flatMap( ( a ) => at.map( ( b ): Placed => ( { form: { kind: 'box', size: [ 0.012, h, 0.012 ] }, at: [ a * r, 0, b * r ] } ) ) ), ...[ - h / 2, h / 2 ].flatMap( ( v ) => [ { form: { kind: 'box', size: [ 2 * r + 0.03, 0.012, 2 * r + 0.03 ] }, at: [ 0, v, 0 ] } as Placed ] ), { form: { kind: 'turned', line: [ [ 0, 1.35 * r ], [ 0.004, 1.35 * r ], [ 0.05, 0.75 * r ], [ 0.085, 0.3 * r ], [ 0.11, 0.24 * r ], [ 0.115, 0 ] ] }, at: [ 0, h / 2, 0 ], turn: [ 0, 0, Math.PI / 2 ] }, rod( curl( 0, h / 2 + 0.135, 0.026, - Math.PI / 2, 1 ), 0.004 ) ] } ), pane = { ...EUROPE_METALS.ring.boss, carved: undefined, surface: 'parchment', skin: plainSkin( [ [ 0.62, 0.47, 0.27 ], [ 0.55, 0.4, 0.21 ] ], { differ: 0.1, drift: [ 0.05, 0.12 ], mottle: [ [ 0.02, 0.1 ] ], roughness: [ 0.5, 0.2 ] } ), form: { kind: 'box', size: [ 2 * r - 0.01, h - 0.014, 0.004 ] }, edge: 0.0005, fine: 0.004 } as Carved;
	return { as: 'group', high: 1, of: [ { name: 'lantern arm', of: arm( long ), at: [ 0, 0, 0 ] }, { name: 'lantern', of: cage, at: [ long - 0.02, y, 0 ] }, ...[ 0, 1, 2, 3 ].map( ( k ) => { const a = k * Math.PI / 2; return { name: 'horn pane', of: pane, at: [ long - 0.02 + Math.sin( a ) * r, y, Math.cos( a ) * r ] as Vec, x: [ Math.cos( a ), 0, - Math.sin( a ) ] as Vec }; } ) ] };

} )();
/** A block of wood with its wheel, and the hook under it. */
const TACKLE: Group = { as: 'group', high: 1, of: [ { name: 'pulley', of: { ...plank( 0.3, 0.14, 0.2 ), form: { kind: 'sawn', thick: 0.12, line: [ [ - 0.07, - 0.16 ], [ 0.07, - 0.16 ], [ 0.1, 0 ], [ 0.07, 0.16 ], [ - 0.07, 0.16 ], [ - 0.1, 0 ] ] } } as CoatedTimber, at: [ 0, 0, 0 ] }, { name: 'hook', of: iron( { kind: 'limb', line: [ [ 0, 0, 0, 0.016 ], [ 0, - 0.2, 0, 0.016 ], [ 0.05, - 0.27, 0, 0.019 ], [ 0.05, - 0.36, 0, 0.022 ], [ - 0.02, - 0.41, 0, 0.02 ], [ - 0.09, - 0.36, 0, 0.014 ], [ - 0.1, - 0.3, 0, 0.006 ] ] } ), at: [ 0, 0, 0 ] } ] };

const ROPE: Hauled = { as: 'rope', rope: { ...TRIBE.rope, thick: 0.026, yarns: 14, fine: 0.004, frayed: 0, fuzz: { ...TRIBE.rope.fuzz, per: 700 } } };

export const EUROPE_HUNG = { rope: ROPE, chain: CHAIN, smallChain: SMALL_CHAIN, lantern: LANTERN, tackle: TACKLE, signs: { shield: sign( SIGNS.shield ), jug: sign( SIGNS.jug ), boot: sign( SIGNS.boot ), fish: sign( SIGNS.fish ) } };
