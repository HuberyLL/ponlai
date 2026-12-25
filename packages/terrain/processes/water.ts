// Running water: every cell drains downhill to an outlet, and each stream cuts down by how much
// water it carries, how steep it is and how readily the rock wears.
//
// The cut is the stream power law, solved from the outlets upwards so that a step of any length is
// stable ( Braun and Willett 2013 ). Pits are drained by flooding from the outlets inwards.
//
// On a finer level the coarser level's streams are given: they come down as curves and stay where
// they are, and the ground between them falls into parts that no water crosses. So a part can be
// worked out alone, in any order, and its neighbour fits.
import type { Chart, Process, Setting } from '../kernel/types.ts';
import { cellAt, cellX, cellZ, DI, DIAGONAL, DJ } from '../kernel/chart.ts';
import { hash } from '../kernel/maths.ts';

/** the ground whose water makes a stream that the next level takes as given, m² */
const STREAM = 60000;

/** the longest stretch of stream that makes one part, cells */
const STRETCH = 10;

interface Scratch { key: Float64Array; rank: Int32Array; heap: Int32Array; wear: Float32Array; edge: Uint8Array; steps: number }

export interface WaterNumbers {
	/** how fast it cuts */
	cut: number;
	/** the ground whose water has to come together before it cuts at all, m² */
	gathers?: number;
}

export function water( p: WaterNumbers ): Process {

	const least = p.gathers ?? 0;
	let s: Scratch;
	return {
		name: 'water',
		begin( chart, set, above ) {

			const n = chart.rock.length;
			s = { key: new Float64Array( n ), rank: new Int32Array( n ), heap: new Int32Array( n + 1 ), wear: new Float32Array( n ), edge: new Uint8Array( n ), steps: 0 };
			if ( above ) layStreams( chart, above, s.edge );
			else for ( let k = 0; k < n; k ++ ) {

				const i = k % chart.w, j = ( k - i ) / chart.w;
				if ( i === 0 || j === 0 || i === chart.w - 1 || j === chart.h - 1 ) s.edge[ k ] = 1;

			}
			drain( chart, set, s );

		},
		step( chart, set, years ) {

			const { rock, to, flow, order, fixed, cell } = chart;
			drain( chart, set, s );
			if ( s.steps ++ % 4 === 0 ) for ( let k = 0; k < rock.length; k ++ ) if ( chart.part[ k ] >= 0 ) s.wear[ k ] = set.rock.wear( cellX( chart, k ), rock[ k ], cellZ( chart, k ), cell );
			for ( let q = 0; q < order.length; q ++ ) {

				const k = order[ q ], r = to[ k ];
				if ( r === k || fixed[ k ] || flow[ k ] <= least ) continue;
				const straight = Math.abs( r - k ) === 1 || Math.abs( r - k ) === chart.w;
				const f = p.cut * s.wear[ k ] * years * Math.sqrt( flow[ k ] - least ) / ( straight ? cell : cell * DIAGONAL );
				rock[ k ] = ( rock[ k ] + f * rock[ r ] ) / ( 1 + f );

			}

		},
		divide,
	};

}

/** Finds where the water of every cell goes: `to`, `flow` and `order`. */
function drain( chart: Chart, set: Setting, s: Scratch ): void {

	const { w, h, rock, fixed, part, to, flow, cell } = chart, n = rock.length, sea = set.laws.sea;
	const { key, rank, heap } = s, order = chart.order.length === n ? chart.order : new Int32Array( n );
	let len = 0, m = 0;

	const less = ( a: number, b: number ): boolean => key[ a ] < key[ b ] || ( key[ a ] === key[ b ] && a < b );
	const push = ( k: number ): void => {

		let c = ++ len;
		while ( c > 1 ) {

			const q = c >> 1;
			if ( ! less( k, heap[ q ] ) ) break;
			heap[ c ] = heap[ q ];
			c = q;

		}
		heap[ c ] = k;

	};
	const pop = (): number => {

		const top = heap[ 1 ], last = heap[ len -- ];
		let c = 1;
		while ( c * 2 <= len ) {

			let q = c * 2;
			if ( q < len && less( heap[ q + 1 ], heap[ q ] ) ) q ++;
			if ( ! less( heap[ q ], last ) ) break;
			heap[ c ] = heap[ q ];
			c = q;

		}
		heap[ c ] = last;
		return top;

	};
	const visit = ( k: number ): void => {

		const i = k % w, j = ( k - i ) / w;
		for ( let d = 0; d < 8; d ++ ) {

			const a = i + DI[ d ], b = j + DJ[ d ];
			if ( a < 0 || b < 0 || a >= w || b >= h ) continue;
			const c = b * w + a;
			if ( rank[ c ] >= 0 || part[ c ] < 0 || ( ! fixed[ k ] && part[ c ] !== part[ k ] ) ) continue;
			rank[ c ] = n;
			to[ c ] = k;
			// over level ground and through pits it wanders
			key[ c ] = rock[ c ] > key[ k ] ? rock[ c ] : key[ k ] + 1e-6 * ( 0.2 + hash( chart.i0 + a, chart.j0 + b, 4, set.seed ) );
			push( c );

		}

	};

	rank.fill( - 1 );
	for ( let k = 0; k < n; k ++ ) {

		fixed[ k ] = s.edge[ k ] || ( sea !== null && rock[ k ] <= sea ) ? 1 : 0;
		if ( ! fixed[ k ] ) continue;
		key[ k ] = rock[ k ];
		to[ k ] = k;
		rank[ k ] = m;
		order[ m ++ ] = k;

	}
	for ( let q = 0, e = m; q < e; q ++ ) visit( order[ q ] );
	const flood = (): void => {

		while ( len ) {

			const k = pop();
			rank[ k ] = m;
			order[ m ++ ] = k;
			visit( k );

		}

	};
	flood();
	// a corner of a part that no stream touches is an outlet of its own
	for ( let k = 0; k < n; k ++ ) if ( rank[ k ] < 0 && part[ k ] >= 0 ) {

		key[ k ] = rock[ k ];
		to[ k ] = k;
		rank[ k ] = m;
		order[ m ++ ] = k;
		visit( k );
		flood();

	}

	// of the neighbours already drained, the steepest way down, each weighed by a lot of its own: water that
	// always took the steepest of eight ways would run in straight lines along them ( Fairfield and Leymarie 1991 )
	for ( let q = 0; q < m; q ++ ) {

		const k = order[ q ];
		flow[ k ] = cell * cell;
		if ( to[ k ] === k ) continue;
		const i = k % w, j = ( k - i ) / w;
		let best = 0;
		for ( let d = 0; d < 8; d ++ ) {

			const a = i + DI[ d ], b = j + DJ[ d ];
			if ( a < 0 || b < 0 || a >= w || b >= h ) continue;
			const c = b * w + a;
			if ( rank[ c ] < 0 || rank[ c ] >= q || ( part[ c ] !== part[ k ] && ! fixed[ c ] ) ) continue;
			const drop = ( key[ k ] - key[ c ] ) * ( d < 4 ? 1 : 1 / DIAGONAL ) * ( 0.55 + 0.9 * hash( chart.i0 + i, chart.j0 + j, 100 + d, set.seed ) );
			if ( drop > best ) {

				best = drop;
				to[ k ] = c;

			}

		}

	}
	for ( let q = m - 1; q >= 0; q -- ) {

		const k = order[ q ];
		if ( to[ k ] !== k ) flow[ to[ k ] ] += flow[ k ];

	}
	chart.order = m === order.length ? order : order.slice( 0, m );

}

/** One part to each stretch of stream: the ground that drains to it without passing another. */
function divide( chart: Chart ): Int32Array {

	const { order, to, flow, fixed } = chart, part = new Int32Array( flow.length ).fill( - 1 ), run = new Int32Array( flow.length );
	const feeders = new Uint8Array( flow.length );
	for ( const k of order ) if ( to[ k ] !== k && flow[ k ] >= STREAM && feeders[ to[ k ] ] < 9 ) feeders[ to[ k ] ] ++;
	for ( const k of order ) {

		const r = to[ k ];
		if ( r === k ) {

			// ground under the sea and at the world's edge goes in squares: nothing runs there
			part[ k ] = fixed[ k ] ? squares( chart, k ) : k;
			continue;

		}
		if ( flow[ k ] < STREAM ) part[ k ] = fixed[ r ] ? coast( chart, k ) : part[ r ];
		else if ( fixed[ r ] || feeders[ r ] > 1 || run[ r ] >= STRETCH ) part[ k ] = k;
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

/** slopes that run straight into the sea belong to the shore's square */
const coast = ( c: Chart, k: number ): number => squares( c, c.to[ k ] );

/** Lays the coarser level's streams on a finer chart: smooth curves with falling heights, fixed for good. */
function layStreams( chart: Chart, above: Chart, edge: Uint8Array ): void {

	const { cell, w, h, i0, j0, rock } = chart, x0 = i0 * cell, z0 = j0 * cell, x1 = x0 + w * cell, z1 = z0 + h * cell, pad = 2 * above.cell;
	const nudge = ( k: number, f: number ): number => 0.7 * above.cell * ( hash( above.i0 + k % above.w, above.j0 + Math.floor( k / above.w ), 20 + f, 0 ) - 0.5 );
	const a = cellAt( above, x0 - pad, z0 - pad ), b = cellAt( above, x1 + pad, z1 + pad );
	for ( let j = Math.floor( a / above.w ); j <= Math.floor( b / above.w ); j ++ ) for ( let i = a % above.w; i <= b % above.w; i ++ ) {

		const k = j * above.w + i, r = above.to[ k ];
		if ( r === k || above.flow[ k ] < STREAM || above.fixed[ k ] ) continue;
		const s = above.to[ r ], end = s === r || above.fixed[ r ];
		// from the middle of this link, round the cell below, to the middle of the next: joins are smooth
		const px = cellX( above, k ) + nudge( k, 0 ), pz = cellZ( above, k ) + nudge( k, 1 ), qx = cellX( above, r ) + nudge( r, 0 ), qz = cellZ( above, r ) + nudge( r, 1 );
		const tx = end ? qx : cellX( above, s ) + nudge( s, 0 ), tz = end ? qz : cellZ( above, s ) + nudge( s, 1 );
		const hp = above.rock[ k ], hq = above.rock[ r ], ht = above.rock[ s ];
		let head = true;
		for ( let d = 0; d < 8 && head; d ++ ) {

			const f = ( j + DJ[ d ] ) * above.w + i + DI[ d ];
			if ( above.to[ f ] === k && above.flow[ f ] >= STREAM ) head = false;

		}
		const n = Math.ceil( 3 * above.cell / cell );
		for ( let q = head ? - n : 0; q <= n; q ++ ) {

			// a stream's first link starts at its spring
			const t = q < 0 ? 0 : q / n, u = q < 0 ? - q / n : 0;
			const ax = ( px + qx ) / 2, az = ( pz + qz ) / 2, bx = ( qx + tx ) / 2, bz = ( qz + tz ) / 2;
			const x = q < 0 ? ax + ( px - ax ) * u : ( 1 - t ) * ( 1 - t ) * ax + 2 * t * ( 1 - t ) * qx + t * t * bx;
			const z = q < 0 ? az + ( pz - az ) * u : ( 1 - t ) * ( 1 - t ) * az + 2 * t * ( 1 - t ) * qz + t * t * bz;
			const y = q < 0 ? ( hp + hq ) / 2 + ( hp - hq ) / 2 * u : ( 1 - t ) * ( 1 - t ) * ( hp + hq ) / 2 + 2 * t * ( 1 - t ) * hq + t * t * ( hq + ht ) / 2;
			const c = Math.floor( x / cell ) - i0, e = Math.floor( z / cell ) - j0;
			if ( c < 0 || e < 0 || c >= w || e >= h ) continue;
			const o = e * w + c;
			rock[ o ] = edge[ o ] ? Math.min( rock[ o ], y ) : y;
			edge[ o ] = 1;

		}

	}

}
