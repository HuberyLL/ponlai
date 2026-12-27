// Railings that are the same thing again and again: turned balusters of stone between a foot and a rail, and panels
// of cast iron, each a drawing of a few curves poured in one mould.
//
// Both go along the line of a skeleton's rail and round its corners, on a slope as well, and fill the length between
// two turns with as many like pieces as come nearest.
import { type Point, type Structure, type ThinSheet, type BuildingVec as Vec, growPipe, limp, touched, wayOf } from '../../../packages/render/building.ts';
import { type Look, type Member, coarseOf, drawnAlong, keyOf, oblong, strip } from './Drawn.ts';
import { Y, carved, from, jog } from './Laying.ts';
import type { Stone } from './Orders.ts';
import { type Wear, weathered } from './Wear.ts';

/** Balusters. `line`: one of them as it is turned, shares of its height: how high, how thick; `apart`: from one to the next, a share of its height; `sill`, `rail`: how high and how broad; `pier`: a square one so broad at every turn and after so many metres. */
export interface Balustrade { as: 'balusters'; stone: Stone; line: readonly Point[]; apart: number; sill: readonly [ high: number, wide: number ]; rail: readonly [ high: number, wide: number ]; pier: { wide: number; every: number } }
/** A drawing in a field one high: lines through places, and how thick each is, a share of the height. */
export interface Casting { wide: number; of: ReadonlyArray<{ line: readonly Point[]; r: number; straight?: boolean; /** closed */ ring?: boolean }> }
/** Panels of cast iron. `rail`, `foot`: bars along the top and so far over the ground; `posts`: an upright so thick between two panels, its head a ball or a spear so high. */
export interface CastRail { as: 'cast'; look: Look; wear?: Wear; panel: Casting; rail: readonly [ high: number, wide: number ]; foot?: number; thick?: number; posts?: { every: number; thick: number; head?: number; spear?: boolean } }

export const BALUSTER: readonly Point[] = [ [ 0, 0.15 ], [ 0.08, 0.15 ], [ 0.09, 0.1 ], [ 0.14, 0.085 ], [ 0.2, 0.13 ], [ 0.32, 0.17 ], [ 0.44, 0.15 ], [ 0.6, 0.085 ], [ 0.76, 0.07 ], [ 0.8, 0.1 ], [ 0.84, 0.1 ], [ 0.87, 0.085 ], [ 0.91, 0.14 ], [ 1, 0.14 ] ];
const ring = ( x: number, y: number, r: number, n = 10 ): Point[] => Array.from( { length: n }, ( _, k ): Point => [ x + r * Math.cos( k / n * 2 * Math.PI ), y + r * Math.sin( k / n * 2 * Math.PI ) ] );
const curl = ( x: number, y: number, r: number, from: number, turn: number, n = 9 ): Point[] => Array.from( { length: n }, ( _, k ): Point => { const t = k / ( n - 1 ), q = r * ( 1 - 0.72 * t ), a = from + turn * t; return [ x + q * Math.cos( a ), y + q * Math.sin( a ) ]; } );
const P = Math.PI;
/** Drawings for panels, the field from 0 to 1 upward and as wide as it says. */
export const CASTINGS = {
	/** plain uprights with a ring over every two */
	bars: { wide: 0.26, of: [ { line: [ [ 0.065, 0 ], [ 0.065, 1 ] ], r: 0.011, straight: true }, { line: [ [ 0.195, 0 ], [ 0.195, 1 ] ], r: 0.011, straight: true }, { line: ring( 0.13, 0.9, 0.052 ), r: 0.008, ring: true } ] },
	/** scrolls back to back about a stem: a balcony of a great street */
	scrolls: { wide: 0.56, of: [ { line: [ [ 0.28, 0 ], [ 0.28, 1 ] ], r: 0.012, straight: true }, ...[ - 1, 1 ].flatMap( ( e ) => [ { line: [ [ 0.28 + e * 0.02, 0.5 ] as Point, ...curl( 0.28 + e * 0.13, 0.68, 0.12, e > 0 ? P : 0, - e * 1.9 * P ) ], r: 0.013 }, { line: [ [ 0.28 + e * 0.02, 0.5 ] as Point, ...curl( 0.28 + e * 0.13, 0.3, 0.12, e > 0 ? P : 0, e * 1.9 * P ) ], r: 0.013 } ] ), { line: ring( 0.28, 0.5, 0.05, 8 ), r: 0.016, ring: true }, { line: [ [ 0, 0.88 ], [ 0.56, 0.88 ] ], r: 0.009, straight: true }, { line: [ [ 0, 0.1 ], [ 0.56, 0.1 ] ], r: 0.009, straight: true }, { line: [ [ 0.02, 0.1 ], [ 0.02, 0.88 ] ], r: 0.009, straight: true } ] },
	/** a row of pointed bars, as before the area of a town house */
	spears: { wide: 0.13, of: [ { line: [ [ 0.065, 0 ], [ 0.065, 1.1 ] ], r: 0.011, straight: true } ] },
	/** loops that cross: under a gallery, round a market */
	loops: { wide: 0.36, of: [ { line: [ [ 0, 0.06 ], [ 0.1, 0.5 ], [ 0.18, 0.94 ], [ 0.26, 0.5 ], [ 0.36, 0.06 ] ], r: 0.013 }, { line: [ [ 0, 0.94 ], [ 0.1, 0.5 ], [ 0.18, 0.06 ], [ 0.26, 0.5 ], [ 0.36, 0.94 ] ], r: 0.013 }, { line: ring( 0.18, 0.5, 0.05, 8 ), r: 0.012, ring: true } ] },
} as const satisfies Readonly<Record<string, Casting>>;

type Line = { line: readonly Vec[]; high: number };
/** The straight pieces of a rail's line: from where to where, whether it is closed. */
const legsOf = ( said: readonly Vec[] ) => said.slice( 1 ).map( ( b, i ) => { const a = said[ i ], d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], flat = Math.hypot( d[ 0 ], d[ 2 ] ); return { a, b, flat, way: [ d[ 0 ] / ( flat || 1 ), 0, d[ 2 ] / ( flat || 1 ) ] as Vec, rise: d[ 1 ] / ( flat || 1 ) }; } ).filter( ( l ) => l.flat > 0.04 );
const closed = ( line: readonly Vec[] ) => line.length > 3 && Math.hypot( ...[ 0, 1, 2 ].map( ( e ) => line[ 0 ][ e ] - line[ line.length - 1 ][ e ] ) ) < 0.03;

/** A row of balusters. */
export function balustered( s: Structure, { line, high }: Line, { stone, line: turned, apart, sill, rail, pier }: Balustrade ): void {

	const tall = Math.round( ( high - sill[ 0 ] - rail[ 0 ] ) * 1000 ) / 1000, own = keyed( stone, `${ tall }`, () => ( { ...stone, form: { kind: 'joined' as const, of: [ { form: { kind: 'turned' as const, line: turned.map( ( [ y, r ] ): Point => [ y * tall, r * tall ] ) }, turn: [ 0, 0, Math.PI / 2 ] as Vec }, ...[ [ 0.03, 0.31 ], [ 0.97, 0.3 ] ].map( ( [ y, w ] ) => ( { form: { kind: 'box' as const, size: [ w * tall, 0.06 * tall, w * tall ] as Vec }, at: [ 0, y * tall, 0 ] as Vec } ) ) ] } } ) );
	const legs = legsOf( line ), ends = closed( line ), blocks = ( name: string, w: number, h: number ) => keyed( stone, `${ name } ${ w } ${ h }`, () => ( { ...stone, form: { kind: 'box' as const, size: [ w, h, w ] as Vec } } ) );
	const run = ( [ h, w ]: readonly [ number, number ], y: number, more: number ): void => { const m = member( stone, h, w, more ); drawnAlong( s, 'balustrade rail', m, ( ends ? line.slice( 0, - 1 ) : line ).map( ( p ) => from( p, Y, y ) ), { closed: ends, most: 2.2, joint: 0.003 } ); };
	run( sill, 0, 0 );
	run( rail, high - rail[ 0 ], 0.02 );
	legs.forEach( ( { a, way, flat, rise }, i ) => {

		const parts = Math.max( 1, Math.round( flat / pier.every ) ), at = ( t: number, y: number ): Vec => [ a[ 0 ] + way[ 0 ] * t, a[ 1 ] + rise * t + y, a[ 2 ] + way[ 2 ] * t ];
		for ( let k = 0; k < parts + ( i === legs.length - 1 && ! ends ? 1 : 0 ); k ++ ) s.place( carved( s, 'pier', blocks( 'pier', pier.wide, high ), 3 ), at( flat * k / parts, high / 2 ), way, Y, { older: jog( s, 0.1 ) } );
		for ( let k = 0; k < parts; k ++ ) { const room = flat / parts - pier.wide, n = Math.max( 1, Math.round( room / ( apart * tall ) ) ); for ( let q = 0; q < n; q ++ ) s.place( carved( s, 'baluster', own, 2 ), at( flat * k / parts + pier.wide / 2 + room * ( q + 0.5 ) / n, sill[ 0 ] ), way, Y, { older: jog( s, 0.1 ) } ); }

	} );

}
const KEPT = new WeakMap<object, Map<string, unknown>>();
const keyed = <T>( owner: object, key: string, make: () => T ): T => { let all = KEPT.get( owner ); if ( ! all ) KEPT.set( owner, all = new Map() ); let one = all.get( key ) as T | undefined; if ( one === undefined ) all.set( key, one = make() ); return one; };
const member = ( stone: Stone, h: number, w: number, more: number ): Member => keyed( stone, `rail ${ h } ${ w } ${ more }`, () => [ strip( stone, oblong( - w / 2, w / 2, 0, h ), undefined, 0.012, { fine: 0.02, along: 0.09 } ), ...more ? [ strip( stone, oblong( - w / 2 - more, w / 2 + more, 0.35 * h, 0.8 * h ), undefined, 0.012, { fine: 0.02, along: 0.09 } ) ] : [] ] );

/** Panels of iron along a line. */
export function castRailed( s: Structure, { line, high }: Line, kit: CastRail ): void {

	const { look, wear, panel, rail: [ h, w ], foot = 0, thick = 0.011, posts } = kit, coarse = coarseOf( s ), legs = legsOf( line ), ends = closed( line ), tall = Math.round( ( high - foot - h ) * 1000 ) / 1000, base = ends ? line.slice( 0, - 1 ) : line, more = { fine: 0.012, along: 0.12 };
	const sheet = ( r: number ): ThinSheet => ( { face: {}, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.4, 0.39 ], share: 0 }, thick: 0, waves: [], ...look, fine: 2 * P * r / ( coarse < 2.5 ? 8 : 4 ), along: Math.min( 0.03 * Math.sqrt( coarse ), 0.08 * tall ) } );
	const bar = ( a: number, b: number ) => keyed( kit, `${ a } ${ b }`, () => [ strip( look, oblong( - b / 2, b / 2, - a, 0 ), wear, 0.002, more ) ] );
	drawnAlong( s, 'hand rail', bar( h, w ), base.map( ( p ) => from( p, Y, high ) ), { closed: ends, most: 4 } );
	if ( foot ) drawnAlong( s, 'foot rail', bar( 0.8 * h, 0.8 * w ), base.map( ( p ) => from( p, Y, foot ) ), { closed: ends, most: 4 } );
	const grown = ( name: string, wide: number, lines: ReadonlyArray<{ line: readonly Vec[]; r: number; ring?: boolean; straight?: boolean }>, rise: number ) => s.kind( name, [ keyOf( kit ), tall, wide, rise, coarse ].map( ( v ) => Math.round( v * 100 ) / 100 ), 2, ( mesh, own ) => { const first = mesh.surface( look.surface ).count; lines.forEach( ( l, k ) => { const pts = l.ring ? [ ...l.line, l.line[ 0 ], l.line[ 1 ] ] : l.line; growPipe( mesh, sheet( l.r ), wayOf( l.straight ? pts : limp( pts, coarse < 2.5 ? 5 : 2 ), [ 0.01, 0.02, - 1 ] ), l.r, own + k ); } ); if ( wear ) touched( mesh, look.surface, ( p ) => weathered( p, wear, own % 97 ), first ); } );
	for ( const [ i, { a, way, flat, rise } ] of legs.entries() ) {

		const n = Math.max( 1, Math.round( flat / ( panel.wide * tall ) ) ), wide = Math.round( flat / n * 1000 ) / 1000, k = wide / panel.wide, lean = Math.round( rise * 200 ) / 200, one = grown( 'cast panel', wide, panel.of.map( ( { line: l, r, ...how } ) => ( { ...how, r: Math.max( thick * 0.6, r * tall ), line: l.map( ( [ x, y ] ): Vec => [ x * k - wide / 2, y * tall + ( x * k - wide / 2 ) * lean, 0 ] ) } ) ), lean );
		for ( let q = 0; q < n; q ++ ) { const t = flat * ( q + 0.5 ) / n; s.place( one, [ a[ 0 ] + way[ 0 ] * t, a[ 1 ] + rise * t + foot, a[ 2 ] + way[ 2 ] * t ], way, Y, { older: jog( s, 0.1 ) } ); }
		if ( posts ) { const m = Math.max( 1, Math.round( flat / posts.every ) ), { thick: r, head = 0, spear } = posts, up = high + head, post = grown( 'rail post', up, [ { line: [ [ 0, 0, 0 ], [ 0, up - ( head ? 0.4 * head : 0 ), 0 ] ], r, straight: true }, ...head ? spear ? [ { line: [ [ 0, up - 0.45 * head, 0 ], [ 0, up - 0.2 * head, 0 ] ] as Vec[], r: 1.6 * r, straight: true }, { line: [ [ 0, up - 0.2 * head, 0 ], [ 0, up, 0 ] ] as Vec[], r: 0.8 * r, straight: true } ] : [ { line: [ [ 0, up - 0.5 * head, 0 ], [ 0, up, 0 ] ] as Vec[], r: 1.9 * r, straight: true } ] : [] ], 0 ); for ( let q = 0; q < m + ( i === legs.length - 1 && ! ends ? 1 : 0 ); q ++ ) { const t = flat * q / m; s.place( post, [ a[ 0 ] + way[ 0 ] * t, a[ 1 ] + rise * t, a[ 2 ] + way[ 2 ] * t ], way, Y, { older: jog( s, 0.1 ) } ); } }

	}

}

