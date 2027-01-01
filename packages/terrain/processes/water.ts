// Running water: every cell drains downhill to an outlet, and each stream cuts down by how much
// water it carries, how steep it is and how readily the rock wears.
//
// The cut is the stream power law, solved from the outlets upwards so that a step of any length is
// stable ( Braun and Willett 2013 ). Pits are drained by flooding from the outlets inwards, the lowest
// place first ( Barnes and others 2014 ). Where they hold water it stands as high as the land that feeds it
// can keep it: up to the lowest place of the brim, and out over that, or lower, and then none leaves.
// Nothing is cut under it.
//
// On a finer level the coarser level's streams are given: they come down as curves and stay where
// they are, and the ground between them falls into parts that no water crosses. So a part can be
// worked out alone, in any order, and its neighbour fits.
import type { Chart, Process, Setting } from '../kernel/types.ts';
import { beside, cellAt, cellsIn, cellX, cellZ, DI, DIAGONAL, DJ, FAR, smoothAt } from '../kernel/chart.ts';
import { eachCell, shared } from '../kernel/crew.ts';
import { hash } from '../kernel/maths.ts';
import { newQueue, type Queue } from '../kernel/queue.ts';
import { reachOf, weigh } from '../kernel/sketch.ts';

/** the ground whose water makes a stream that the next level takes as given, m² */
const STREAM = 60000;

/** the longest stretch of stream that makes one part, cells */
const STRETCH = 10;

/** a pit of fewer cells is soon full of what is washed into it, and water less deep than this is none, metres; and it stands so far under the brim as the finer levels start from it, whose ground is uneven by about as much, metres */
const SMALL = 24, SHALLOW = 1, BOARD = 1.5;

/** where it hardly ever rains so much of the cutting is left: what a storm in a hundred years does */
const DRY = 0.03;

/** what the process keeps from step to step. `shut` marks water with no way out, `rain` tells how much of its work water does in a cell, and `firm` how high the hard rock reaches that stands in the ground there */
interface Scratch { springs: [ number, number ][]; key: Float64Array; queue: Queue; rank: Int32Array; order: Int32Array; wear: Float32Array; edge: Uint8Array; shut: Uint8Array; rain: Float32Array | null; firm: Float64Array | null; steps: number }

export interface WaterNumbers {
	/** how fast it cuts */
	cut: number;
	/** the ground whose water has to come together before it cuts at all, m² */
	gathers?: number;
	/** on the first level, how many times its own area of land standing water needs to feed it; with 0 every pit is full. Without it pits hold none, and fill with what is washed into them */
	lakes?: number;
	/** where water comes out of the ground, on the first level: x and z, metres, and as much as so much land gives, m² */
	springs?: { at: [ number, number ]; gives: number }[];
}

/** whether a cell lies under standing water, other than the sea */
const under = ( { rock, pool: level }: Chart, k: number ): boolean => rock[ k ] < level[ k ];

/** How readily the rock in a cell wears, and how high the hard rock in it reaches. */
type Wears = Pick<Scratch, 'wear' | 'rain' | 'firm'>;
const ask = ( chart: Chart, set: Setting, { wear, rain }: Wears, k: number, x: number, z: number ): void => { wear[ k ] = set.rock.wear( x, chart.rock[ k ], z, chart.cell ) * ( rain ? rain[ k ] : 1 ); };
const asks = shared<Wears>( 'how readily each cell wears', ( chart, set, wears, from, to ) => eachCell( chart, from, to, ( k, x, z ) => {

	if ( chart.part[ k ] < 0 ) return;
	ask( chart, set, wears, k, x, z );
	if ( wears.firm ) wears.firm[ k ] = set.rock.firm!( x, z, 0, Infinity );

} ) );

export function water( p: WaterNumbers ): Process {

	const least = p.gathers ?? 0;
	let s: Scratch;
	/** Where the water goes and where it stands, on the ground as it is now. */
	const find = ( chart: Chart, set: Setting ): void => {

		// (which of it has no way out is found anew: what was shut before would be a way out for the rest)
		if ( p.lakes !== undefined ) s.shut.fill( 0 );
		drain( chart, set, s );
		if ( p.lakes !== undefined ) fill( chart, set, s, p.lakes );

	};
	return {
		name: 'water',
		within: ( land ) => p.springs ? { ...p, springs: p.springs.filter( ( { at } ) => land.holds( at ) ) } : p,
		begin( chart, set, above ) {

			const n = chart.rock.length, key = beside( chart, Float64Array );
			s = { springs: above ? [] : ( p.springs ?? [] ).map( ( { at: [ x, z ], gives } ) => [ cellAt( chart, x, z ), gives ] ), key, queue: newQueue( key ), rank: beside( chart, Int32Array ), order: beside( chart, Int32Array ), wear: beside( chart, Float32Array ), edge: new Uint8Array( n ), shut: new Uint8Array( n ), rain: null, firm: set.rock.firm ? beside( chart, Float64Array ) : null, steps: 0 };
			const { dry } = set.laws;
			if ( dry ) {

				const { i0, j0, i1, j1 } = cellsIn( chart, reachOf( dry ) );
				s.rain = beside( chart, Float32Array ).fill( 1 );
				for ( let j = j0; j < j1; j ++ ) for ( let k = j * chart.w + i0; k < j * chart.w + i1; k ++ ) s.rain[ k ] = 1 - ( 1 - DRY ) * weigh( dry, cellX( chart, k ), cellZ( chart, k ), set.seed );

			}
			// (a finer level's slopes run down to the water that the coarser one has left standing, wherever that goes from there)
			if ( above ) for ( let k = 0; k < n; k ++ ) s.shut[ k ] = under( chart, k ) ? 1 : 0;
			if ( above ) layStreams( chart, above, s.edge );
			else for ( let k = 0, { part } = chart; k < n; k ++ ) {

				const i = k % chart.w, j = ( k - i ) / chart.w;
				// ( and what is outside begins beyond it: a land's own water leaves it there )
				if ( i === 0 || j === 0 || i === chart.w - 1 || j === chart.h - 1 || part[ k - 1 ] < 0 || part[ k + 1 ] < 0 || part[ k - chart.w ] < 0 || part[ k + chart.w ] < 0 ) s.edge[ k ] = 1;

			}
			drain( chart, set, s );

		},
		step( chart, set, years ) {

			find( chart, set );
			const { rock, to, flow, order, fixed, pool: level, cell } = chart, { firm } = s;
			if ( s.steps ++ % 4 === 0 ) asks( chart, set, { wear: s.wear, rain: s.rain, firm } );
			for ( let q = 0; q < order.length; q ++ ) {

				const k = order[ q ], r = to[ k ];
				if ( r === k || fixed[ k ] || under( chart, k ) || flow[ k ] <= least ) continue;
				const straight = Math.abs( r - k ) === 1 || Math.abs( r - k ) === chart.w;
				const f = p.cut * s.wear[ k ] * years * Math.sqrt( flow[ k ] - least ) / ( straight ? cell : cell * DIAGONAL );
				const y = ( rock[ k ] + f * Math.max( rock[ r ], level[ r ] ) ) / ( 1 + f );
				// ( what is soft is cut down to the hard rock in it, and from there on it goes as that lets it )
				if ( firm && rock[ k ] > firm[ k ] && y < firm[ k ] ) { rock[ k ] = firm[ k ]; ask( chart, set, s, k, cellX( chart, k ), cellZ( chart, k ) ); } else rock[ k ] = y;

			}

		},
		// (the last span has cut the ways out deeper, and what slid since may have moved a brim: the level goes with them)
		end( chart, set ) {

			if ( p.lakes !== undefined ) find( chart, set );

		},
		divide,
	};

}

/**
 * Of the neighbours already drained, the steepest way down, each weighed by a lot of its own: water that always took the
 * steepest of eight ways would run in straight lines along them ( Fairfield and Leymarie 1991 ).
 */
const chooses = shared<Pick<Scratch, 'key' | 'rank'>>( 'the way the water of each cell takes', ( { w, h, i0, j0, cell, part, fixed, to, flow }, { seed }, { key, rank }, from, up ) => {

	const n = w * h, step = DI.map( ( i, d ) => DJ[ d ] * w + i );
	for ( let j = from, k = from * w; j < up; j ++ ) for ( let i = 0; i < w; i ++, k ++ ) {

		const q = rank[ k ];
		if ( q === n ) continue;
		flow[ k ] = cell * cell;
		if ( to[ k ] === k ) continue;
		const all = i > 0 && i < w - 1 && j > 0 && j < h - 1, y = key[ k ], own = part[ k ];
		let best = 0;
		for ( let d = 0; d < 8; d ++ ) {

			const c = k + step[ d ];
			if ( ! all && ( c < 0 || c >= n || i + DI[ d ] < 0 || i + DI[ d ] >= w ) ) continue;
			if ( rank[ c ] >= q || ( part[ c ] !== own && ! fixed[ c ] ) ) continue;
			const steep = ( y - key[ c ] ) * ( d < 4 ? 1 : 1 / DIAGONAL );
			// ( no lot makes more of it than this )
			if ( steep * 1.45 <= best ) continue;
			const drop = steep * ( 0.55 + 0.9 * hash( i0 + i, j0 + j, 100 + d, seed ) );
			if ( drop > best ) {

				best = drop;
				to[ k ] = c;

			}

		}

	}

} );

/** Finds where the water of every cell goes: `to`, `flow` and `order`. */
function drain( chart: Chart, set: Setting, s: Scratch ): void {

	const { w, rock, fixed, part, to, flow, sinks } = chart, n = rock.length, sea = set.laws.sea;
	const { key, queue, rank, order } = s, step = DI.map( ( i, d ) => DJ[ d ] * w + i );
	let m = 0;
	/** whether all eight cells round one are on the chart */
	const within = ( k: number, i: number ): boolean => i > 0 && i < w - 1 && k >= w && k < n - w;

	const visit = ( k: number ): void => {

		const i = k % w, all = within( k, i ), y = key[ k ], own = fixed[ k ] ? - 1 : part[ k ];
		for ( let d = 0; d < 8; d ++ ) {

			const c = k + step[ d ];
			if ( ! all && ( c < 0 || c >= n || i + DI[ d ] < 0 || i + DI[ d ] >= w ) ) continue;
			if ( rank[ c ] >= 0 || ( own >= 0 && part[ c ] !== own ) ) continue;
			rank[ c ] = n;
			to[ c ] = k;
			// over level ground and through pits it wanders
			key[ c ] = rock[ c ] > y ? rock[ c ] : y + 1e-6 * ( 0.2 + hash( chart.i0 + i + DI[ d ], chart.j0 + ( k - i ) / w + DJ[ d ], 4, set.seed ) );
			queue.push( c );

		}

	};

	// ( what is outside is taken to have been looked at: a rank of n is none )
	for ( let k = 0; k < n; k ++ ) {

		rank[ k ] = part[ k ] < 0 ? n : - 1;
		if ( part[ k ] <= FAR ) continue;
		fixed[ k ] = s.edge[ k ] || sinks[ k ] || s.shut[ k ] || ( sea !== null && rock[ k ] <= sea ) ? 1 : 0;
		if ( ! fixed[ k ] ) continue;
		key[ k ] = s.shut[ k ] ? Math.max( rock[ k ], chart.pool[ k ] ) : rock[ k ];
		to[ k ] = k;
		rank[ k ] = m;
		order[ m ++ ] = k;

	}
	// ( most of these are open sea, and nothing comes to them but from the shore )
	for ( let q = 0; q < m; q ++ ) {

		const k = order[ q ], i = k % w, all = within( k, i );
		for ( let d = 0; d < 8; d ++ ) {

			const c = k + step[ d ];
			if ( ( all || ( c >= 0 && c < n && i + DI[ d ] >= 0 && i + DI[ d ] < w ) ) && rank[ c ] < 0 ) { queue.push( k ); break; }

		}

	}
	// from the lowest up, the outlets with the rest: one that stands higher than what is beside it must not have that first
	const flood = (): void => {

		while ( queue.size() ) {

			const k = queue.pop();
			if ( ! fixed[ k ] ) {

				rank[ k ] = m;
				order[ m ++ ] = k;

			}
			visit( k );

		}

	};
	flood();
	// a corner of a part that no stream touches is an outlet of its own
	for ( let k = 0; k < n; k ++ ) if ( rank[ k ] < 0 ) {

		key[ k ] = rock[ k ];
		to[ k ] = k;
		rank[ k ] = m;
		order[ m ++ ] = k;
		visit( k );
		flood();

	}

	chooses( chart, set, { key, rank } );
	for ( const [ k, gives ] of s.springs ) flow[ k ] += gives;
	for ( let q = m - 1; q >= 0; q -- ) {

		const k = order[ q ];
		if ( to[ k ] !== k ) flow[ to[ k ] ] += flow[ k ];

	}
	chart.order = order.subarray( 0, m );

}

/** A pit with water in it: its cells, the level it could stand at, the land that feeds it, m², and the lowest way out of that land as the finer levels see it. */
interface Pit { cells: number[]; brim: number; feeds: number; pass: number }

/** Lets water stand in the pits: finds how high in each, and tells its level where it lies, where it comes in and where it leaves. */
function fill( chart: Chart, set: Setting, s: Scratch, lakes: number ): void {

	const { w, h, rock, to, flow, fixed, pool: level, cell } = chart, n = rock.length, { key, shut } = s, pits: Pit[] = [], of = new Int32Array( n ).fill( - 1 );
	const round = ( k: number, tell: ( c: number ) => void ): void => {

		const i = k % w, j = ( k - i ) / w;
		for ( let d = 0; d < 8; d ++ ) if ( i + DI[ d ] >= 0 && j + DJ[ d ] >= 0 && i + DI[ d ] < w && j + DJ[ d ] < h ) tell( ( j + DJ[ d ] ) * w + i + DI[ d ] );

	};
	level.fill( - Infinity );
	shut.fill( 0 );
	// all that is flooded to one level hangs together, and each other cell belongs to the first pit its water comes to
	const wet = ( k: number ): boolean => ! fixed[ k ] && key[ k ] > rock[ k ] + 1e-3;
	for ( const k of chart.order ) {

		if ( of[ k ] < 0 && wet( k ) ) {

			const cells = [ k ];
			of[ k ] = pits.length;
			for ( let q = 0; q < cells.length; q ++ ) round( cells[ q ], ( c ) => { if ( of[ c ] < 0 && wet( c ) ) { of[ c ] = pits.length; cells.push( c ); } } );
			pits.push( { cells, brim: key[ k ], feeds: 0, pass: Infinity } );

		} else if ( of[ k ] < 0 && to[ k ] !== k ) of[ k ] = of[ to[ k ] ];

	}
	if ( ! pits.length ) return;
	for ( let k = 0; k < n; k ++ ) if ( of[ k ] >= 0 ) {

		const own = of[ k ], pit = pits[ own ];
		if ( pit.cells.length < SMALL ) continue;
		if ( wet( k ) && of[ to[ k ] ] !== own ) pit.feeds += flow[ k ];
		// ( its own height is asked for once, and those round it only where it is lower than the lowest way out so far )
		let y = NaN;
		round( k, ( c ) => {

			if ( of[ c ] === own ) return;
			if ( y !== y ) y = seen( chart, k );
			if ( y < pit.pass ) pit.pass = Math.min( pit.pass, Math.max( y, seen( chart, c ) ) );

		} );

	}
	let closed = false;
	for ( const { cells, brim, feeds, pass } of pits ) {

		if ( cells.length < SMALL ) continue;
		// (it covers its lowest cells, as many as it is fed)
		const least = cells.reduce( ( m, k ) => Math.min( m, rock[ k ] ), Infinity ), most = lakes > 0 ? Math.floor( feeds / lakes / ( cell * cell ) ) : Infinity;
		let y = Math.min( brim, pass - BOARD ), open = true;
		if ( most < cells.length ) {

			const down = cells.map( ( k ) => rock[ k ] ).sort( ( a, b ) => a - b );
			if ( down[ most ] < y ) { y = down[ most ]; open = false; }

		}
		if ( y - least < SHALLOW ) continue;
		let out = - 1;
		for ( const k of cells ) if ( rock[ k ] < y ) {

			level[ k ] = y;
			if ( ! open ) shut[ k ] = 1;
			else if ( rock[ to[ k ] ] >= y && ( out < 0 || flow[ k ] > flow[ out ] ) ) out = k;

		}
		closed ||= ! open;
		if ( out >= 0 ) for ( let c = to[ out ]; rock[ c ] >= y && to[ c ] !== c; c = to[ c ] ) level[ c ] = y;

	}
	if ( closed ) drain( chart, set, s );
	// two cells round it know its level as well: seen more finely, some of their ground lies under it. ( What is lower than it there lies behind a bar )
	for ( let ring = 0; ring < 2; ring ++ ) {

		const next: [ number, number ][] = [];
		for ( let k = 0; k < n; k ++ ) if ( level[ k ] > - Infinity ) round( k, ( c ) => { if ( level[ c ] === - Infinity && rock[ c ] >= level[ k ] ) next.push( [ c, level[ k ] ] ); } );
		for ( const [ c, y ] of next ) level[ c ] = y;

	}

}

/** how high a cell is as the finer levels see it, metres: they start from the coarse heights with their edges rounded */
const seen = ( c: Chart, k: number ): number => smoothAt( c, c.rock, cellX( c, k ), cellZ( c, k ) );

/** the neighbour that the most water comes to a cell from, or - 1 */
function feeder( { w, h, to, flow }: Chart, k: number ): number {

	const i = k % w, j = ( k - i ) / w;
	let most = - 1;
	for ( let d = 0; d < 8; d ++ ) {

		const a = i + DI[ d ], b = j + DJ[ d ], c = b * w + a;
		if ( a >= 0 && b >= 0 && a < w && b < h && to[ c ] === k && ( most < 0 || flow[ c ] > flow[ most ] ) ) most = c;

	}
	return most;

}

/** How high the bed of a stream lies in a cell: the way out of standing water is cut down to its level, through ground that is higher to both sides. */
function bedOf( c: Chart, k: number ): number {

	const y = c.pool[ k ];
	if ( y === - Infinity || under( c, k ) ) return Math.max( c.rock[ k ], y );
	// (where its water comes from: a stream that runs in, or past, knows the level too)
	let q = k;
	while ( q >= 0 && c.pool[ q ] === y && ! under( c, q ) ) q = feeder( c, q );
	return q >= 0 && c.pool[ q ] === y ? Math.min( c.rock[ k ], y ) : c.rock[ k ];

}

/** One part to each stretch of stream: the ground that drains to it without passing another. */
function divide( chart: Chart ): Int32Array {

	const { order, to, flow, fixed } = chart, part = new Int32Array( flow.length ).fill( - 1 ), run = new Int32Array( flow.length );
	const feeders = new Uint8Array( flow.length ), still = ( k: number ): boolean => fixed[ k ] === 1 || under( chart, k );
	for ( const k of order ) if ( to[ k ] !== k && flow[ k ] >= STREAM && feeders[ to[ k ] ] < 9 ) feeders[ to[ k ] ] ++;
	for ( const k of order ) {

		const r = to[ k ];
		if ( r === k || still( k ) ) {

			// ground under standing water and at the world's edge goes in squares: nothing runs there
			part[ k ] = still( k ) ? squares( chart, k ) : k;
			continue;

		}
		if ( flow[ k ] < STREAM ) part[ k ] = still( r ) ? coast( chart, k ) : part[ r ];
		else if ( still( r ) || feeders[ r ] > 1 || run[ r ] >= STRETCH ) part[ k ] = k;
		else {

			part[ k ] = part[ r ];
			run[ k ] = run[ r ] + 1;

		}

	}
	return part;

}

/** the first cell of the square of 16 x 16 cells a cell is in */
const squares = ( c: Chart, k: number ): number => {

	const i = k % c.w, j = ( k - i ) / c.w;
	return ( j - j % 16 ) * c.w + i - i % 16;

};

/** slopes that run straight into standing water belong to the shore's square */
const coast = ( c: Chart, k: number ): number => squares( c, c.to[ k ] );

/**
 * A stretch of a stream as finer levels see it: a smooth curve from `a` over `q` to `b`, each a place with the
 * height of the bed there. A stream's first stretch starts at its spring, `p`, straight from there to `a`.
 */
export interface Stretch { p: [ number, number, number ] | null; a: [ number, number, number ]; q: [ number, number, number ]; b: [ number, number, number ]; leaves: boolean; flow: number }

/** The stretches of the first level's streams that come near an area. */
export function streamsIn( above: Chart, x0: number, z0: number, x1: number, z1: number ): Stretch[] {

	const pad = 2 * above.cell, all: Stretch[] = [];
	const nudge = ( k: number, f: number ): number => 0.7 * above.cell * ( hash( above.i0 + k % above.w, above.j0 + Math.floor( k / above.w ), 20 + f, 0 ) - 0.5 );
	const a = cellAt( above, x0 - pad, z0 - pad ), b = cellAt( above, x1 + pad, z1 + pad );
	for ( let j = Math.floor( a / above.w ); j <= Math.floor( b / above.w ); j ++ ) for ( let i = a % above.w; i <= b % above.w; i ++ ) {

		// (a stream out of standing water starts at its level, from the last cell under it)
		const k = j * above.w + i, r = above.to[ k ], leaves = under( above, k );
		if ( r === k || above.flow[ k ] < STREAM || above.fixed[ k ] || ( leaves && under( above, r ) ) ) continue;
		const s = above.to[ r ], end = s === r || above.fixed[ r ] || under( above, r );
		// from the middle of this link, round the cell below, to the middle of the next: joins are smooth
		const px = cellX( above, k ) + nudge( k, 0 ), pz = cellZ( above, k ) + nudge( k, 1 ), qx = cellX( above, r ) + nudge( r, 0 ), qz = cellZ( above, r ) + nudge( r, 1 );
		const tx = end ? qx : cellX( above, s ) + nudge( s, 0 ), tz = end ? qz : cellZ( above, s ) + nudge( s, 1 );
		const hp = bedOf( above, k ), hq = bedOf( above, r ), ht = bedOf( above, s );
		const from = feeder( above, k ), head = leaves || from < 0 || above.flow[ from ] < STREAM;
		all.push( { p: head ? [ px, hp, pz ] : null, a: [ ( px + qx ) / 2, ( hp + hq ) / 2, ( pz + qz ) / 2 ], q: [ qx, hq, qz ], b: [ ( qx + tx ) / 2, ( hq + ht ) / 2, ( qz + tz ) / 2 ], leaves, flow: above.flow[ k ] } );

	}
	return all;

}

/** Lays the coarser level's streams on a finer chart: smooth curves with falling heights, fixed for good. */
function layStreams( chart: Chart, above: Chart, edge: Uint8Array ): void {

	const { cell, w, h, i0, j0, rock } = chart, x0 = i0 * cell, z0 = j0 * cell, n = Math.ceil( 3 * above.cell / cell );
	for ( const { p, a, q: m, b, leaves } of streamsIn( above, x0, z0, x0 + w * cell, z0 + h * cell ) ) for ( let q = p ? - n : 0; q <= n; q ++ ) {

		const t = q < 0 ? 0 : q / n, u = q < 0 ? - q / n : 0;
		const at = ( e: number ): number => q < 0 ? a[ e ] + ( p![ e ] - a[ e ] ) * u : ( 1 - t ) * ( 1 - t ) * a[ e ] + 2 * t * ( 1 - t ) * m[ e ] + t * t * b[ e ];
		const x = at( 0 ), z = at( 2 ), y = at( 1 ), c = Math.floor( x / cell ) - i0, e = Math.floor( z / cell ) - j0;
		if ( c < 0 || e < 0 || c >= w || e >= h ) continue;
		const o = e * w + c;
		rock[ o ] = edge[ o ] || leaves ? Math.min( rock[ o ], y ) : y;
		edge[ o ] = 1;

	}

}
