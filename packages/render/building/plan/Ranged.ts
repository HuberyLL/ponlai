// A front in bays and storeys: windows one over the other in rows, all alike or two kinds by turns, each storey as
// high as it is said, with mouldings between them, columns laid flat on the wall if there are any, a balcony along
// a whole storey, small houses for windows on the roof, chimneys in a row.
//
// It is the way nearly every town house and palace since the sixteenth century is told, whatever it is built of. A
// house so planned is a carried one ( Carried.ts ); only where its openings come is worked out here, from how many
// bays a side has.
import { type Vec, along as moved, UP } from '../../vegetation/grown/Axis.ts';
import type { ArchShape } from './Arches.ts';
import { sideOf } from './Blocks.ts';
import { type Carried, type Opens, type Roofing, type Storey, box, carried, moveOut } from './Carried.ts';
import { and, ringWall } from './Fronted.ts';
import { moved as put } from './Moved.ts';
import { type Colonnade, type Order, entablature, highOf, sizesOf } from './Orders.ts';
import type { Corner } from './Roof.ts';
import { type Skeleton, type Wall, bones, together } from './Skeleton.ts';

/** A row of openings: what stands in each, by turns if there are several; on which sides ( all, if not said ), and in which bays of how many. */
export interface Row { as: string | readonly string[]; wide: number; high: number; foot?: number; arch?: ArchShape; rise?: number; ring?: number; rests?: number; round?: boolean; sunk?: number; sides?: readonly number[]; bays?: ( k: number, n: number ) => boolean }
export interface Tier extends Omit<Storey, 'opens'> { rows?: readonly Row[] }
export interface Ranged extends Omit<Carried, 'storeys' | 'on'> { on: readonly Corner[]; /** how many bays each side has, 0 for a blind one; and how far the first and the last keep from its ends */ bays: readonly number[]; ends?: number; tiers: readonly Tier[] }

/** The middles of so many like bays along a side. */
export const bayPlaces = ( n: number, long: number, ends = 0 ): number[] => Array.from( { length: n }, ( _, k ) => ends + ( long - 2 * ends ) * ( k + 0.5 ) / n );
const longs = ( on: readonly Corner[] ) => on.map( ( [ x, z ], i ) => { const [ u, v ] = on[ ( i + 1 ) % on.length ]; return Math.hypot( u - x, v - z ); } );
export function ranged( { on, bays, ends = 0, tiers, ...plan }: Ranged, foot = 0 ): Skeleton {

	const long = longs( on );
	return carried( { ...plan, on, storeys: tiers.map( ( { rows = [], ...tier } ): Storey => ( { ...tier, opens: on.map( ( _, i ) => rows.filter( ( r ) => ! r.sides || r.sides.includes( i ) ).flatMap( ( { as, bays: which, sides, ...row } ): Opens[] => { const names = typeof as === 'string' ? [ as ] : as, n = bays[ i ] ?? 0, at = bayPlaces( n, long[ i ], ends ); void sides; return names.map( ( name, q ): Opens => ( { ...row, as: name, at: at.filter( ( _p, k ) => k % names.length === q && ( ! which || which( k, n ) ) ) } ) ).filter( ( o ) => ( o.at as number[] ).length ); } ) ) } ) ) }, foot );

}

/** Columns laid flat on the faces of a ring, or half in them, with what they carry: where along each side they stand, none where a side has none; the entablature goes round the sides that have some, or all. `flat`: how far they stand out, a share of their breadth. */
export function pilastered( on: readonly Corner[], at: ReadonlyArray<readonly number[] | null>, order: Order, { foot, high, d, load = 1, flat = 0.16, pedestal = 0, parts, of = `${ order.name } flat`, round = true }: { foot: number; high: number; /** of a shaft with its base and head */ d: number; load?: number; flat?: number; pedestal?: number; parts?: Colonnade[ 'parts' ]; of?: string; /** the entablature goes round all sides */ round?: boolean } ): Skeleton {

	const out = bones(), sizes = sizesOf( order, d, { high, load } ), top = foot + pedestal + sizes.column, runs: Wall[] = [];
	on.forEach( ( _, i ) => {

		const side = sideOf( on, i ), places = at[ i ];
		for ( const a of places ?? [] ) { const base = side.put( a, 0, foot + pedestal ); if ( pedestal ) out.posts.push( { of: 'pedestal', foot: side.put( a, 0, foot ), head: base, radius: 0.72 * d, corner: false, way: side.along, wide: [ 0.69 * d, ( flat + 0.16 ) * d ] } ); out.posts.push( { of, foot: base, head: side.put( a, 0, top ), radius: d / 2, corner: false, way: side.along, wide: [ d / 2, flat * d ] } ); }
		if ( round || places?.length ) runs.push( { as: 'wall', from: side.put( 0, 0, top ), to: side.put( side.long, 0, top ), thick: 2 * Math.min( flat, order.face ) * d * load, head: [ [ 0, 9 ], [ 999, 9 ] ], out: side.out } );

	} );
	return and( out, entablature( order, runs, d * load, { parts } ) );

}
/** How high the entablature of columns so thick is. */
export const loadHigh = ( order: Order, d: number, load = 1 ): number => ( highOf( order.architrave ) + order.frieze.high + highOf( order.cornice ) ) * d * load;

/** A walk along the outside of a wall, round its corners: a slab, what carries it, a rail. `sides`: which of the ring's, one after the other; `from`, `to`: how far from their first end and from their last it begins and stops; `every`: a bracket so often. */
export function walkRound( on: readonly Corner[], sides: readonly number[], { top, deep, thick, from = 0, to = 0, rail = 1, of = 'balcony', every }: { top: number; deep: number; thick: number; from?: number; to?: number; rail?: number; of?: string; every?: number } ): Skeleton {

	const outer = moveOut( on, ( i ) => sides.includes( i ) ? deep : 0 ), n = on.length, line: Corner[] = [], inner: Corner[] = [], out = bones();
	sides.forEach( ( i, k ) => {

		const side = sideOf( on, i ), last = k === sides.length - 1, a = ! k ? from : 0, b = last ? to : 0;
		if ( ! k ) { inner.push( side.flat( a, 0 ) ); line.push( side.flat( a, 0 ), side.flat( a, deep ) ); }
		if ( last ) { inner.push( side.flat( side.long - b, 0 ) ); line.push( side.flat( side.long - b, deep ), side.flat( side.long - b, 0 ) ); } else { inner.push( on[ ( i + 1 ) % n ] ); line.push( outer[ ( i + 1 ) % n ] ); }
		if ( every ) { const l = side.long - a - b, m = Math.max( 1, Math.round( l / every ) ); out.corbels.push( { of: `${ of } bracket`, places: Array.from( { length: m }, ( _, q ) => { const at = side.put( a + l * ( q + 0.5 ) / m, 0, top - thick ); return { at, along: side.along, out: side.out, further: 1 }; } ), size: 1 } ); }

	} );
	const edge = moveOut( [ ...line, ...[ ...inner ].reverse().slice( 1, - 1 ) ], () => 0 );
	out.floors.push( { as: 'floor', of, corners: edge, holes: [], top, thick, way: sideOf( on, sides[ 0 ] ).out } );
	if ( rail ) out.rails.push( { as: 'rail', of: `${ of } rail`, line: line.map( ( [ x, z ] ): Vec => [ x, top, z ] ), high: rail } );
	return out;

}

export interface Dormer { /** its front: how wide and how high to its own roof, what window it has and how large */ wide: number; high: number; window: string; opening: readonly [ wide: number, high: number, foot: number ]; arch?: ArchShape; rise?: number; roof?: Omit<Roofing, 'closing'> & { closing?: Roofing[ 'closing' ] } | null; of?: string }
/** Small houses on a roof, each for a window: `at`: along the side; how far behind its face their fronts stand, how high, and how far back they go into the roof. */
export function dormers( on: readonly Corner[], i: number, at: readonly number[], { wide, high, window, opening: [ w, h, sill ], arch, rise, roof, of = 'dormer' }: Dormer, { back, foot, deep }: { back: number; foot: number; deep: number } ): Skeleton {

	const side = sideOf( on, i ), turn = Math.atan2( side.out[ 0 ], side.out[ 2 ] );
	const one = carried( { on: box( wide, deep ), of: [ of, `${ of } side`, null, `${ of } side` ], thick: [ 0.16, 0.1, 0.1, 0.1 ], storeys: [ { high, opens: [ [ { as: window, at: wide / 2, wide: w, high: h, foot: sill, arch, rise, ring: 0, rests: 0 } ] ] } ], ...roof ? { roof: { ...roof, closing: roof.closing ?? { as: 'gables', over: 0.08 }, toward: true, of: roof.of ?? `${ of } roof` } } : {} } );
	return together( ...at.map( ( a ) => { const [ x, z ] = side.flat( a, - back - deep / 2 ); return put( one, [ x, foot, z ], turn ); } ) );

}
/** A chimney: its shaft from a height to another, a head that stands out a little, and its pots in a row or two. */
export function stack( [ x, z ]: Corner, { wide, deep, foot, high, pots, rows = 1, of = 'stack', cap = 0.35, turned = false }: { wide: number; deep: number; foot: number; high: number; pots: number; rows?: number; of?: string; cap?: number; /** its long side goes from front to back */ turned?: boolean } ): Skeleton {

	const one = bones( { walls: [ ...ringWall( box( wide, deep ), { foot, high: high - cap, thick: Math.min( wide, deep ) / 2 - 0.02, of } ), ...ringWall( box( wide + 0.14, deep + 0.14 ), { foot: foot + high - cap, high: cap, thick: Math.min( wide, deep ) / 2 + 0.05, of } ) ], corbels: [ { of: 'chimney pot', places: Array.from( { length: pots * rows }, ( _, k ) => ( { at: [ - wide / 2 + wide * ( ( k % pots ) + 0.5 ) / pots, foot + high, rows > 1 ? ( Math.floor( k / pots ) - ( rows - 1 ) / 2 ) * deep / rows : 0 ] as Vec, along: [ 1, 0, 0 ] as Vec, out: [ 0, 0, 1 ] as Vec, further: 1 } ) ) } ], floors: [ { as: 'floor', of: 'stack top', corners: box( wide + 0.12, deep + 0.12 ), holes: [], top: foot + high + 0.03, thick: 0.05, way: [ 1, 0, 0 ] } ] } );
	return put( one, [ x, 0, z ], turned ? Math.PI / 2 : 0 );

}
/** One piece of ornament or several alike, each with the middle of its foot at a place and its face to `out`: as `corbels`, for a list to say what stands there. */
export const pieces = ( of: string, places: ReadonlyArray<readonly [ at: Vec, out: Vec ]>, size = 1 ): Skeleton => bones( { corbels: [ { of, size, places: places.map( ( [ at, o ] ) => ( { at, along: [ o[ 2 ], 0, - o[ 0 ] ] as Vec, out: o, further: 1 } ) ) } ] } );
/** A place on a side of a ring, for `pieces`. */
export const onFace = ( on: readonly Corner[], i: number, a: number, y: number, off = 0 ): readonly [ Vec, Vec ] => { const side = sideOf( on, i ); return [ moved( side.put( a, off, 0 ), UP, y ), side.out ]; };
