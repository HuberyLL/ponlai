// Windows of panes in wooden bars, in a frame of boards nailed on the wall round them: plain, with two halves that
// slide, or with a carved board over them, one under them and a leaf to either side.
//
// Every one is drawn for its opening: the panes are shared out as the list says, the boards round it are as long as
// they have to be, only what is carved is drawn once and laid as wide as the window is.
import type { Carved, Point, Structure, MadeVec as Vec } from '../../../../packages/render/making.ts';
import type { Skeleton } from '../../../../packages/render/building.ts';
import { type CoatedTimber, Y, carved, from, jog, timber } from '../Laying.ts';
import { type Glazing, glazed } from '../Panes.ts';

/** `casing`: the boards round it, how broad and how thick; `sash`: the bars, how broad the outer ones are; `panes`: how many side by side, how many over one another; `slides`: it is in two halves, the upper one further out. `over`, `under`: what is carved, drawn for a window so wide. `leaves`: shutters open against the wall. `kicks`: so much of its height below is a panel of boards: a shop's door. */
export interface Sash { as: 'sash'; casing: { wood: CoatedTimber; broad: number; thick: number }; sash: { wood: CoatedTimber; broad: number; thin: number; deep: number }; panes: readonly [ number, number ]; glass: Glazing; slides?: boolean; kicks?: number; set?: number; over?: { of: Carved; wide: number }; under?: { of: Carved; wide: number }; leaves?: { wood: CoatedTimber; ledge: CoatedTimber } }
/** Two leaves that swing both ways and shut nothing but the middle of a doorway: slats in a frame. */
export interface Swinging { as: 'swinging'; casing: Sash[ 'casing' ]; wood: CoatedTimber; slat: CoatedTimber; foot: number; high: number; ajar: number }
/** Leaves of upright boards in a border of others, two more crosswise over them: the doors of a barn. They stand before the wall's face and are pushed aside along a rail. */
export interface Braced { as: 'braced'; leaves: 1 | 2; board: CoatedTimber; border: CoatedTimber; broad: number; cross?: 'x' | 'z'; shove?: number }
/** A board sawn into lace along its lower edge, nailed under an eave or along a gable. `edge`: one repeat of what is sawn, `wide` long: from its left end to its right, x as a share of that and y how far below the board's upper edge, metres; `holes`: what is sawn out of each. */
export interface Lace { as: 'lace'; of: Omit<Carved, 'form'>; thick: number; wide: number; edge: readonly Point[]; holes?: ReadonlyArray<readonly Point[]>; most?: number }
type Opened = Skeleton[ 'openings' ][ number ];

/** Along bars: each board's upper edge lies where the bar does, its face looks to the side. */
export function laced( s: Structure, name: string, bars: ReadonlyArray<{ from: Vec; to: Vec }>, { of, thick, wide, edge, holes = [], most = 2.4 }: Lace ): void {

	for ( const { from: a, to: b } of bars ) {

		const long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ), n = Math.max( 1, Math.round( long / wide ) ), step = long / n, k = Math.max( 1, Math.ceil( n * step / most ) ), d: Vec = [ ( b[ 0 ] - a[ 0 ] ) / long, ( b[ 1 ] - a[ 1 ] ) / long, ( b[ 2 ] - a[ 2 ] ) / long ], flat = Math.hypot( d[ 0 ], d[ 2 ] ) || 1, up: Vec = [ - d[ 0 ] * d[ 1 ] / flat, flat, - d[ 2 ] * d[ 1 ] / flat ];
		for ( let i = 0, done = 0; i < k; i ++ ) {

			// (whole repeats on every board, so that a joint falls between two of them)
			const m = Math.round( n * ( i + 1 ) / k ) - done, half = m * step / 2, line: Point[] = [ [ half - 0.001, 0 ], [ - half + 0.001, 0 ] ];
			for ( let j = 0; j < m; j ++ ) for ( const [ x, y ] of edge ) { const p: Point = [ - half + ( j + x ) * step, - y ], last = line[ line.length - 1 ]; if ( Math.hypot( p[ 0 ] - last[ 0 ], p[ 1 ] - last[ 1 ] ) > 1e-3 ) line.push( [ Math.max( - half + 0.001, Math.min( half - 0.001, p[ 0 ] ) ), p[ 1 ] ] ); }
			const board: Carved = { ...of, form: { kind: 'sawn', straight: true, thick, line, holes: Array.from( { length: m }, ( _, j ) => holes.map( ( h ) => h.map( ( [ x, y ] ): Point => [ - half + ( j + x ) * step, - y ] ) ) ).flat() } };
			s.place( carved( s, `${ name } ${ m } ${ Math.round( 200 * step ) }`, board, 2 ), from( a, d, ( done + m / 2 ) * step ), d, up, { older: jog( s, 0.12 ) } );
			done += m;

		}

	}

}

export function braced( s: Structure, { at, along, out, hole }: Opened, { leaves, board, border, broad, cross: way, shove = 0 }: Braced ): void {

	const wide = hole.wide / leaves, h = hole.head - hole.foot + 0.06, spot = ( x: number, y: number, z: number ): Vec => from( from( from( at, along, x ), Y, y ), out, z );
	for ( let k = 0; k < leaves; k ++ ) {

		const mid = ( k + 0.5 - leaves / 2 ) * wide + ( leaves > 1 ? k ? shove : - shove : shove ), n = Math.max( 2, Math.round( wide / 0.19 ) ), b = wide / n, piece = ( name: string, wood: CoatedTimber, a: Point, c: Point, z: number, deep: number, tall: number ) => { const l = Math.hypot( c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ] ), d: Vec = from( [ along[ 0 ] * ( c[ 0 ] - a[ 0 ] ) / l, 0, along[ 2 ] * ( c[ 0 ] - a[ 0 ] ) / l ], Y, ( c[ 1 ] - a[ 1 ] ) / l ); s.place( timber( s, name, { ...wood, size: [ Math.round( l * 50 ) / 50, deep, tall ] }, 4 ), spot( mid + ( a[ 0 ] + c[ 0 ] ) / 2, ( a[ 1 ] + c[ 1 ] ) / 2, z ), d, out, { older: jog( s, 0.12 ) } ); };
		for ( let i = 0; i < n; i ++ ) { const x = - wide / 2 + ( i + 0.5 ) * b; piece( 'door board', board, [ x, 0.02 ], [ x, h ], 0.045, 0.024, b - 0.003 ); }
		const w = wide / 2 - broad / 2 - 0.004, low = 0.02 + broad / 2, top = h - broad / 2;
		for ( const e of [ - 1, 1 ] ) piece( 'door border', border, [ e * w, 0.02 ], [ e * w, h ], 0.07, 0.024, broad );
		for ( const y of [ low, top, ...h > 2.4 ? [ ( low + top ) / 2 ] : [] ] ) piece( 'door border', border, [ - w + broad / 2, y ], [ w - broad / 2, y ], 0.069, 0.023, broad );
		if ( way ) for ( const [ y0, y1 ] of h > 2.4 ? [ [ low, ( low + top ) / 2 ], [ ( low + top ) / 2, top ] ] : [ [ low, top ] ] ) for ( const e of way === 'x' ? [ - 1, 1 ] : [ 1 ] ) { const [ p, q ] = [ w - broad / 2, broad / 2 ]; piece( 'door brace', border, [ - e * p, y0 + q ], [ e * p, y1 - q ], 0.069 + 0.004 * e, 0.018, 0.8 * broad ); }

	}

}

export function windowed( s: Structure, { at, along, out, hole, thick }: Opened, kit: Sash | Swinging ): void {

	const w = hole.wide / 2, h = hole.head - hole.foot, { wood, broad, thick: t } = kit.casing, spot = ( x: number, y: number, z: number ): Vec => from( from( from( at, along, x ), Y, y ), out, z );
	const stick = ( name: string, n: CoatedTimber, [ x0, y0 ]: Point, [ x1, y1 ]: Point, z: number, high: number, deep: number ) => { const l = Math.hypot( x1 - x0, y1 - y0 ), long = Math.round( l * 100 ) / 100, up = Math.abs( x1 - x0 ) < 1e-6; if ( l > 0.02 ) s.place( timber( s, name, { ...n, size: [ long, high, deep ] }, 4 ), spot( ( x0 + x1 ) / 2, ( y0 + y1 ) / 2, z ), up ? Y : along, up ? along : Y, { older: jog( s, 0.1 ) } ); };
	// ---- the boards round it; the upper one lies on the others
	const door = hole.foot < 0.05 || kit.as === 'swinging';
	for ( const e of [ - 1, 1 ] ) stick( 'casing', wood, [ e * ( w + broad / 2 - 0.02 ), door ? 0 : - 0.02 ], [ e * ( w + broad / 2 - 0.02 ), h ], t / 2, broad, t );
	stick( 'casing', wood, [ - w - broad, h + broad / 2 - 0.02 ], [ w + broad, h + broad / 2 - 0.02 ], t / 2 + 0.004, broad, t + 0.008 );
	if ( ! door ) stick( 'sill', wood, [ - w - broad - 0.02, - 0.045 ], [ w + broad + 0.02, - 0.045 ], 0.03, 0.05, t + 0.07 );
	if ( kit.as === 'swinging' ) {

		const { slat, foot, high, ajar } = kit, wide = w - 0.02, c = Math.cos( ajar ), q = Math.sin( ajar );
		for ( const e of [ - 1, 1 ] ) {

			// (each turns about its post, a little inward)
			const on = ( x: number, y: number ): Vec => spot( e * ( w - x * c ), y, - thick / 2 - x * q ), way = from( [ along[ 0 ] * - e * c, 0, along[ 2 ] * - e * c ], out, - q ), piece = ( name: string, n: CoatedTimber, a: Point, b: Point, tall: number, deep: number ) => { const [ p, r ] = [ on( ...a ), on( ...b ) ], l = Math.round( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) * 100 ) / 100, upright = a[ 0 ] === b[ 0 ]; s.place( timber( s, name, { ...n, size: [ l, tall, deep ] }, 3 ), [ ( p[ 0 ] + r[ 0 ] ) / 2, ( p[ 1 ] + r[ 1 ] ) / 2, ( p[ 2 ] + r[ 2 ] ) / 2 ], upright ? Y : way, upright ? way : Y, { older: jog( s, 0.1 ) } ); };
			for ( const x of [ 0.03, wide - 0.03 ] ) piece( 'leaf post', kit.wood, [ x, foot ], [ x, foot + high + ( x > 0.1 ? 0 : 0.12 ) ], 0.06, 0.035 );
			for ( const y of [ foot + 0.04, foot + high / 2, foot + high - 0.04 ] ) piece( 'leaf rail', kit.wood, [ 0.05, y ], [ wide - 0.05, y ], 0.08, 0.034 );
			for ( let y = foot + 0.11; y < foot + high - 0.08; y += 0.045 ) if ( Math.abs( y - foot - high / 2 ) > 0.06 ) piece( 'slat', slat, [ 0.055, y ], [ wide - 0.055, y ], 0.034, 0.008 );

		}
		return;

	}
	const { sash, panes: [ n, m ], glass, slides, kicks = 0, set = 0.05, over, under, leaves } = kit, B = sash.broad, half = h * kicks;
	/** one frame of panes from one height to another */
	const pane = ( y0: number, y1: number, rows: number, z: number ) => {

		for ( const e of [ - 1, 1 ] ) stick( 'stile', sash.wood, [ e * ( w - B / 2 ), y0 ], [ e * ( w - B / 2 ), y1 ], z, B, sash.deep );
		for ( const y of [ y0 + B / 2, y1 - B / 2 ] ) stick( 'rail', sash.wood, [ - w + B, y ], [ w - B, y ], z, B, sash.deep );
		for ( let i = 1; i < n; i ++ ) { const x = - w + B + ( 2 * w - 2 * B ) * i / n; stick( 'glazing bar', sash.wood, [ x, y0 + B ], [ x, y1 - B ], z, sash.thin, 0.8 * sash.deep ); }
		for ( let j = 1; j < rows; j ++ ) { const y = y0 + B + ( y1 - y0 - 2 * B ) * j / rows; stick( 'glazing bar', sash.wood, [ - w + B, y ], [ w - B, y ], z, sash.thin, 0.78 * sash.deep ); }
		for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < rows; j ++ ) { const x = ( k: number ) => - w + B + ( 2 * w - 2 * B ) * k / n, y = ( k: number ) => y0 + B + ( y1 - y0 - 2 * B ) * k / rows; glazed( s, glass, [ spot( x( i ), y( j ), z ), spot( x( i + 1 ), y( j ), z ), spot( x( i + 1 ), y( j + 1 ), z ), spot( x( i ), y( j + 1 ), z ) ] ); }

	};
	if ( slides ) { pane( 0, h / 2 + B / 2, m / 2, - set - sash.deep ); pane( h / 2 - B / 2, h, m / 2, - set ); }
	else pane( half, h, m, - set );
	if ( kicks ) { for ( const e of [ - 1, 1 ] ) stick( 'stile', sash.wood, [ e * ( w - B / 2 ), 0 ], [ e * ( w - B / 2 ), half ], - set, B, sash.deep ); stick( 'rail', sash.wood, [ - w + B, B ], [ w - B, B ], - set, 2 * B, sash.deep ); const k = Math.max( 1, Math.round( ( 2 * w - 2 * B ) / 0.16 ) ); for ( let i = 0; i < k; i ++ ) { const x = - w + B + ( 2 * w - 2 * B ) * ( i + 0.5 ) / k; stick( 'door board', sash.wood, [ x, 2 * B ], [ x, half ], - set - 0.008, ( 2 * w - 2 * B ) / k - 0.002, 0.5 * sash.deep ); } }
	const whole = 2 * ( w + broad );
	if ( over ) s.place( carved( s, 'window head', over.of, 2 ), spot( 0, h + 0.55 * broad, t ), along, Y, { size: whole / over.wide } );
	if ( under ) s.place( carved( s, 'window apron', under.of, 2 ), spot( 0, - 0.07, t ), along, Y, { size: whole / under.wide } );
	if ( leaves ) for ( const e of [ - 1, 1 ] ) { const wide = w, x0 = w + broad + 0.01, k = Math.max( 2, Math.round( wide / 0.15 ) ); for ( let i = 0; i < k; i ++ ) { const x = e * ( x0 + wide * ( i + 0.5 ) / k ); stick( 'shutter board', leaves.wood, [ x, 0 ], [ x, h ], 0.03, wide / k - 0.002, 0.022 ); } for ( const y of [ 0.16 * h, 0.84 * h ] ) stick( 'shutter ledge', leaves.ledge, [ e * x0 + ( e < 0 ? - wide : 0 ), y ], [ e * x0 + ( e < 0 ? 0 : wide ), y ], 0.05, 0.1, 0.02 ); }

}
