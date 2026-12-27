// What hangs on a house or is let down from it on iron: chains, a shop's sign, a lantern on its arm, the hook of
// a crane on its rope. A thing of several parts stands where a skeleton names it, as one.
import { type Carved, type LaidRope, type Structure, type MadeVec as Vec, layRope } from '../../../packages/render/making.ts';
import type { Bar } from '../../../packages/render/building.ts';
import { type CoatedTimber, X, Y, carved, from, jog, timber } from './Laying.ts';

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
