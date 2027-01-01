// Terracing: water that is rich in lime leaves it wherever it runs over an edge, so every edge grows, and behind it the water
// stands. A slope that such water has run down for long is a stair of bowls, wide where it was gentle and narrow where it was
// steep, each running over into the next ( Hammer and others 2007 ).
//
// The first level finds where they are; the finer ones only clear the ground under them away, and the last lays them there.
import type { Chart, Process, Setting } from '../kernel/types.ts';
import { bowlAt, pastOf, shapedAt, type Bowl } from '../kernel/bowls.ts';
import { cellX, cellZ, smoothAt } from '../kernel/chart.ts';
import { holds } from '../kernel/lands.ts';
import { clamp, hash, mix } from '../kernel/maths.ts';
import { weigh, type Sketch } from '../kernel/sketch.ts';

export interface TerraceNumbers {
	where: Sketch;
	/** one is looked for in every square so wide, how much lower each lies than the one over it, half their width and how much longer they are than wide: from, to; metres */
	apart: number;
	step: number;
	wide: [ number, number ];
	long: [ number, number ];
}

/** steeper than this nothing holds, rise over run; how far off the way down is looked for, metres; and how far the ground under them is cleared away below their floors */
const STEEP = 0.32, LOOK = 90, UNDER = 1.5;

/** On the finer levels it needs no numbers. */
export function terrace( p: Partial<TerraceNumbers> ): Process {

	let first = false;
	return {
		name: 'terrace',
		within( land ) { const where = p.where && land.trim( p.where ); return where ? { ...p, where } : p.where ? null : p; },
		begin( _chart, _set, above ) { first = above === null; },
		end( chart, set ) {

			if ( first ) { if ( p.where ) chart.bowls.push( ...find( chart, set, p as TerraceNumbers ) ); return; }
			if ( ! chart.bowls.length ) return;
			for ( let k = 0; k < chart.rock.length; k ++ ) {

				const own = bowlAt( chart.bowls, cellX( chart, k ), cellZ( chart, k ) );
				if ( own && own.past < 6 ) chart.rock[ k ] = Math.min( chart.rock[ k ], own.bowl.level - own.bowl.deep - UNDER );

			}

		},
		fills: ( g, x, y, z ) => g.bowls.length ? 0.5 * ( y - shapedAt( g.bowls, x, z, g.set.seed ) ) : Infinity,
		spans( g, x, z, reach, out ) {

			for ( const o of g.bowls ) if ( pastOf( o, x, z ) < reach + 12 ) {

				out[ 0 ] = Math.min( out[ 0 ], o.level - o.deep - 6 );
				out[ 1 ] = Math.max( out[ 1 ], o.level + 4 );

			}

		},
	};

}

function find( chart: Chart, set: Setting, { where, apart, step, wide, long }: TerraceNumbers ): Bowl[] {

	const n = Math.ceil( set.size / 2 / apart ), high = ( x: number, z: number ): number => smoothAt( chart, chart.rock, x, z ), all: { bowl: Bowl; x: number; z: number; down: [ number, number ] }[] = [];
	for ( let j = - n; j < n; j ++ ) for ( let i = - n; i < n; i ++ ) {

		const lot = ( k: number ): number => hash( i, j, 160 + k, set.seed ), x = ( i + lot( 0 ) ) * apart, z = ( j + lot( 1 ) ) * apart;
		if ( ! holds( chart, x, z ) || weigh( where, x, z, set.seed ) < 0.35 + 0.3 * lot( 2 ) ) continue;
		const y = high( x, z ), gx = ( high( x + LOOK, z ) - high( x - LOOK, z ) ) / ( 2 * LOOK ), gz = ( high( x, z + LOOK ) - high( x, z - LOOK ) ) / ( 2 * LOOK ), s = Math.max( 1e-3, Math.sqrt( gx * gx + gz * gz ) );
		if ( s > STEEP || y < ( set.laws.sea ?? - Infinity ) + 2 ) continue;
		const half = clamp( 0.5 * step / s, ...wide ) * mix( 0.7, 1.3, lot( 3 ) ), far = half * mix( ...long, lot( 4 ) ), ax = - gz / s, az = gx / s, a: [ number, number ] = [ x - ax * far, z - az * far ], b: [ number, number ] = [ x + ax * far, z + az * far ];
		// (hard rock that stands there stays)
		if ( [ a, b, [ x, z ] ].some( ( [ u, v ] ) => ( set.rock.firm?.( u, v, 0, Infinity ) ?? - Infinity ) > y - 5 ) ) continue;
		all.push( { bowl: { a, b, half, level: y, deep: mix( 1.2, 2.4, lot( 5 ) ) + 0.03 * half, out: [ x, z ], to: [ x, z ], wide: 0 }, x, z, down: [ - gx / s, - gz / s ] } );

	}
	// the widest first; what would lie for the most part in one of those is none
	all.sort( ( p, q ) => q.bowl.half - p.bowl.half || p.x - q.x || p.z - q.z );
	const kept: typeof all = [];
	for ( const one of all ) if ( ! kept.some( ( { bowl } ) => [ one.bowl.a, [ one.x, one.z ], one.bowl.b ].some( ( [ u, v ] ) => pastOf( bowl, u, v ) < 0.45 * one.bowl.half ) ) ) kept.push( one );
	const bowls = kept.map( ( { bowl } ) => bowl );
	for ( const { bowl, x, z, down } of kept ) for ( let far = 0.5 * bowl.half; far < 1.5 * bowl.half + 8; far ++ ) {

		const u = x + down[ 0 ] * far, v = z + down[ 1 ] * far, next = bowlAt( bowls, u, v );
		if ( ! next || next.past > 3 ) break;
		if ( next.bowl === bowl ) continue;
		if ( next.bowl.level < bowl.level - 0.8 ) { bowl.out = [ u, v ]; bowl.to = [ u + 5 * down[ 0 ], v + 5 * down[ 1 ] ]; bowl.wide = 2 + 0.12 * bowl.half; }
		break;

	}
	return bowls;

}
