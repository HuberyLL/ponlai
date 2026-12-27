// What stands under columns and what stands behind them: steps of whole blocks round a ring or up to a door,
// and a storey of wall with half columns before it and an opening between every two.
//
// Both are walls ( Courses.ts ): a step is a wall one course high, and a row of seats is one that runs in a
// curve. So whatever lays a wall lays them, and they wear and fall as walls do.
import { type Vec, along, cross, UP } from '../../vegetation/grown/Axis.ts';
import type { ArchShape } from './Arches.ts';
import { type Opened, moveOut } from './Carried.ts';
import { type Hole, type Stretch, alongRun, longOf, roundRun, shifted } from './Courses.ts';
import { type Colonnade, type Order, entablature } from './Orders.ts';
import type { Corner } from './Roof.ts';
import { type Post, type Skeleton, type Wall, bones, together } from './Skeleton.ts';

const level = ( long: number, high: number ): Wall[ 'head' ] => [ [ 0, high ], [ long, high ] ];
/** A wall from a stretch: its outer side is on the right of who walks along it. */
export const walledAs = ( run: Stretch, of: string, as: Wall[ 'as' ] = 'wall' ): Wall => ( { ...run, as, of, out: cross( alongRun( run, longOf( run ) / 2 ).along, UP ) } );
/** Walls along a ring of outer faces, or along a circle, from a height up. */
export function ringWall( on: readonly Corner[] | { round: number; at?: Corner }, { foot = 0, high, thick, of }: { foot?: number; high: number; thick: number; of: string } ): Wall[] {

	if ( 'round' in on ) return [ walledAs( { ...roundRun( on.at ?? [ 0, 0 ], on.round - thick / 2, { thick, head: level( 99999, high ) }, { foot, from: 1.5 * Math.PI, turn: - 2 * Math.PI } ) }, of ) ];
	const inner = moveOut( on, () => - thick / 2 );
	return inner.map( ( a, i ) => { const b = inner[ ( i + 1 ) % inner.length ]; return walledAs( { from: [ a[ 0 ], foot, a[ 1 ] ], to: [ b[ 0 ], foot, b[ 1 ] ], thick, head: level( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), high ) }, of ); } );

}

/** Steps all round what stands on them; `on` is the edge of the uppermost, `high` all of them together. */
export function steppedUnder( on: readonly Corner[] | { round: number; at?: Corner }, { count, high, tread, foot = 0, of = 'step' }: { count: number; high: number; tread: number; foot?: number; of?: string } ): Skeleton {

	const each = high / count;
	return bones( { walls: Array.from( { length: count }, ( _, k ) => ringWall( 'round' in on ? { ...on, round: on.round + k * tread } : moveOut( on, () => k * tread ), { foot: foot + ( count - 1 - k ) * each, high: each, thick: tread + ( k ? 0.3 : 0.9 ), of } ) ).flat() } );

}
/** Steps up to an edge: `at` is the middle of that edge at the height they lead to, `count` how many times one steps up. */
export function stepsUp( at: Vec, out: Vec, { wide, high, count, tread, of = 'step' }: { wide: number; high: number; count: number; tread: number; of?: string } ): Skeleton {

	const way = cross( UP, out ), each = high / count;
	return bones( { walls: Array.from( { length: count - 1 }, ( _, k ): Wall => { const thick = tread + 0.12, m = along( along( at, UP, - ( k + 2 ) * each ), out, ( k + 1 ) * tread - thick / 2 ); return walledAs( { from: along( m, way, - wide / 2 ), to: along( m, way, wide / 2 ), thick, head: level( wide, each ) }, of ); } ) } );

}
/** Rows of seats that rise away from a middle, each a step in a curve, from one angle to another ( 0 looks along x and goes on toward z ). `radii`: how far from the middle each row's edge is, `rise`: how much higher than the last. */
export function seats( at: Corner, radii: readonly number[], rise: number, { from = 0, turn = Math.PI, foot = 0, of = 'seat' }: { from?: number; turn?: number; foot?: number; of?: string } = {} ): Skeleton {

	return bones( { walls: radii.map( ( r, k ) => { const thick = ( radii[ k + 1 ] ?? r + 0.9 ) - r + 0.12, run = roundRun( at, r + thick / 2, { thick, head: level( 99999, rise ) }, { foot: foot + k * rise, from, turn } ); return walledAs( run, of ); } ) } );

}

export interface Fronted {
	order: Order;
	/** how high the storey is, with what lies on its columns; how much of that a pedestal under each takes */
	high: number;
	foot?: number;
	pedestal?: number;
	/** how far from column to column, as near as the stretch divides; how thick the wall is */
	bay: number;
	thick: number;
	/** how deep a column is sunk in the wall, a share of its diameter: 0.5 is a half column */
	sunk?: number;
	/** what is between two columns: how wide, how high to the crown, from how far over the storey's foot; which bays have none */
	opens?: { as?: string; wide: number; high: number; foot?: number; arch?: ArchShape; rise?: number; ring?: number; round?: boolean; every?: readonly boolean[] };
	of?: string;
	posts?: string;
	load?: number;
	/** they are flat: how far they stand out, a share of their breadth */
	flat?: number;
	parts?: Colonnade[ 'parts' ];
	/** its columns' diameter, if it is not to fill the storey by its order's proportions */
	d?: number;
	/** no column at the beginning or the end of an open chain */
	ends?: readonly [ boolean, boolean ];
	/** no columns at all */
	bare?: boolean;
}
/** How thick the columns of a storey so high are when they are to have their order's proportions. */
export const columnFor = ( order: Order, high: number, load = 1 ): number => { const { architrave, frieze, cornice } = order, sum = ( m: Order[ 'cornice' ] ) => m.reduce( ( t, v ) => t + v[ 1 ], 0 ); return high / ( order.column + load * ( sum( architrave ) + frieze.high + sum( cornice ) ) ); };
/** A storey of wall behind half columns that carry its entablature, along a chain of stretches with their outside to the right: straight, turning, in a curve, closed. The chain is the line of the columns' axes. */
export function fronted( chain: readonly Stretch[], plan: Fronted ): Skeleton {

	const { order, high, foot = 0, pedestal = 0, bay, thick, sunk = 0.4, opens, of = 'front', posts: called = order.name, load = 1, flat, parts, ends = [ true, true ], bare } = plan, d = plan.d ?? columnFor( order, high - pedestal, load ), n = chain.length, meets = ( a: Vec, b: Vec ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 2 ] - b[ 2 ] ) < 0.02, closed = n > 1 && meets( chain[ n - 1 ].to, chain[ 0 ].from );
	const top = foot + pedestal + d * order.column, posts: Post[] = [], runs: Stretch[] = [], openings: Opened[] = [], walls: Wall[] = [];
	const raised = chain.map( ( r ): Stretch => ( { ...r, from: [ r.from[ 0 ], foot, r.from[ 2 ] ], to: [ r.to[ 0 ], foot, r.to[ 2 ] ], thick: 0.02, head: level( 99999, high ), holes: undefined } ) ), behind = shifted( raised, ( sunk - 0.5 ) * d - 0.01, thick, - 1 );
	raised.forEach( ( run, i ) => {

		const long = longOf( run ), m = Math.max( 1, Math.round( long / bay ) ), wall = behind[ i ], l = longOf( wall ), holes: Hole[] = [];
		for ( let k = 0; k <= m; k ++ ) {

			const { at, along: way } = alongRun( run, Math.min( long - 1e-6, Math.max( 1e-6, k * long / m ) ) ), last = i === n - 1 && k === m, first = ! i && ! k;
			if ( ! bare && ( k < m || last && ! closed ) && ! ( first && ! closed && ! ends[ 0 ] ) && ! ( last && ! ends[ 1 ] ) ) {

				if ( pedestal ) posts.push( { of: 'pedestal', foot: at, head: along( at, UP, pedestal ), radius: 0.72 * d, corner: ! k || k === m, way, wide: [ 0.69 * d, 0.69 * d ] } );
				posts.push( { of: called, foot: along( at, UP, pedestal ), head: [ at[ 0 ], top, at[ 2 ] ], radius: d / 2, corner: false, way, ...flat ? { wide: [ d / 2, flat * d ] } : {} } );

			}
			if ( k === m ) continue;
			const p = alongRun( run, k * long / m ).at, q = alongRun( run, ( k + 1 ) * long / m ).at;
			runs.push( { from: [ p[ 0 ], top, p[ 2 ] ], to: [ q[ 0 ], top, q[ 2 ] ], thick: 2 * order.face * d * load, head: level( long / m, high ), ...run.about ? { about: { at: run.about.at, turn: run.about.turn / m } } : {} } );
			if ( opens && ( opens.every?.[ k % opens.every.length ] ?? true ) ) {

				const { as = 'bare', wide, high: up, foot: sill = 0, arch = 'arc', rise = wide / 2, ring = 0.12 * wide, round } = opens, s = ( k + 0.5 ) * l / m, hole: Hole = { at: s, wide, foot: sill, head: sill + ( round ? wide / 2 : up - rise ), ...rise ? { rise: round ? wide / 2 : rise, arch } : { rests: 0.2 }, ring, ...round ? { round: true } : {} };
				holes.push( hole );
				if ( as !== 'bare' ) { const { at: u, along: way } = alongRun( wall, s ), out = cross( way, UP ); openings.push( { as, at: along( along( u, UP, sill ), out, thick / 2 ), along: way, out, thick, hole, of } ); }

			}

		}
		walls.push( walledAs( { ...wall, thick, head: level( l, high ), holes }, of ) );

	} );
	return bones( { posts, walls, openings, ...bare ? {} : entablature( order, runs, d * load, { parts } ) } );

}
/** The same with something else. */
export const and = ( s: Skeleton, more: Partial<Skeleton> ): Skeleton => together( s, bones( more ) );
