// From a coarse level to a finer one: which part of the ground a place belongs to, and what the
// finer level starts from.
//
// The rock decides how a coarse step is read. Rock that holds a free wall as high as the step has
// a wall there, along its own cracks; other rock has a slope.
import type { Blocks, Chart, Rock, Setting } from './types.ts';
import { bowlsIn } from './bowls.ts';
import { cellAt, cellX, cellZ, DIAGONAL, newChart, smoothAt } from './chart.ts';
import { cutOpen, hollowsIn } from './hollow.ts';
import { filled, looseOn } from './laid.ts';
import { layered } from './maths.ts';

/** cracks matter on a chart whose cells are smaller than the blocks between them */
export const cracked = ( rock: Rock, cell: number ): boolean => rock.cracks !== null && rock.cracks.spacing > 2 * cell;

/** the coarse cell that a place takes its part from */
export function owner( above: Chart, set: Setting, cell: number, x: number, z: number, mid: Float64Array ): number {

	if ( cracked( set.rock, cell ) ) {

		const c = set.rock.cracks!;
		c.across( x, z, mid );
		c.centre( c.index( 0, mid[ 0 ] ), c.index( 1, mid[ 1 ] ), mid );
		return cellAt( above, mid[ 0 ], mid[ 1 ] );

	}
	// the border between parts wanders within a coarse cell
	const r = 0.6 * above.cell;
	return cellAt( above, x + r * layered( x, z, 40, 2, set.seed + 81 ), z + r * layered( x, z, 40, 2, set.seed + 82 ) );

}

/** how high a block with its middle at a place is where the coarse chart has a wall, or NaN where it has a slope */
function wallAt( above: Chart, set: Setting, x: number, z: number ): number {

	const k = cellAt( above, x, z ), i = k % above.w, j = ( k - i ) / above.w;
	let lo = Infinity, hi = - Infinity;
	for ( let b = Math.max( 0, j - 1 ); b <= Math.min( above.h - 1, j + 1 ); b ++ ) for ( let a = Math.max( 0, i - 1 ); a <= Math.min( above.w - 1, i + 1 ); a ++ ) {

		lo = Math.min( lo, above.rock[ b * above.w + a ] );
		hi = Math.max( hi, above.rock[ b * above.w + a ] );

	}
	return hi - lo > 0.12 * set.rock.stands( x, hi, z, above.cell ) ? above.rock[ k ] : NaN;

}

/** the blocks a chart touches, each with its top and its part */
function layBlocks( chart: Chart, above: Chart, set: Setting, parts: Int32Array, id: number ): Blocks {

	const c = set.rock.cracks!, s = new Float64Array( 2 );
	let a0 = Infinity, a1 = - Infinity, b0 = Infinity, b1 = - Infinity;
	for ( let k = 0; k < chart.rock.length; k ++ ) {

		if ( chart.part[ k ] < 0 ) continue;
		c.across( cellX( chart, k ), cellZ( chart, k ), s );
		a0 = Math.min( a0, s[ 0 ] ); a1 = Math.max( a1, s[ 0 ] ); b0 = Math.min( b0, s[ 1 ] ); b1 = Math.max( b1, s[ 1 ] );

	}
	const i0 = c.index( 0, a0 ) - 1, j0 = c.index( 1, b0 ) - 1, w = c.index( 0, a1 ) + 2 - i0, h = c.index( 1, b1 ) + 2 - j0, n = w * h;
	const blocks: Blocks = { i0, j0, w, h, top: new Float64Array( n ), lean: new Float64Array( 2 * n ), foot: new Float64Array( 4 * n ).fill( Infinity ), tired: new Float32Array( n ), part: new Int32Array( n ), stands: new Uint8Array( n ) };
	for ( let q = 0; q < n; q ++ ) {

		c.centre( i0 + q % w, j0 + Math.floor( q / w ), s );
		blocks.part[ q ] = parts[ cellAt( above, s[ 0 ], s[ 1 ] ) ] === id ? id : - 1;
		const y = wallAt( above, set, s[ 0 ], s[ 1 ] );
		blocks.top[ q ] = y === y ? y : smoothAt( above, above.rock, s[ 0 ], s[ 1 ] );

	}
	return blocks;

}

const bounds = new WeakMap<Int32Array, Map<number, [ number, number, number, number ]>>();

/** The first and last column and row of each part. A large world has tens of thousands of them, so they are all found in one pass. */
function boundsOf( above: Chart, parts: Int32Array ): Map<number, [ number, number, number, number ]> {

	let all = bounds.get( parts );
	if ( all ) return all;
	bounds.set( parts, all = new Map() );
	for ( let j = 0, k = 0; j < above.h; j ++ ) for ( let i = 0; i < above.w; i ++, k ++ ) {

		const b = all.get( parts[ k ] );
		if ( ! b ) all.set( parts[ k ], [ i, j, i, j ] );
		else {

			if ( i < b[ 0 ] ) b[ 0 ] = i;
			if ( i > b[ 2 ] ) b[ 2 ] = i;
			b[ 3 ] = j;

		}

	}
	return all;

}

/** A finer chart over one part of a coarse one and at least `halo` metres round it, ready for its first era. */
export function chartOfPart( above: Chart, parts: Int32Array, id: number, cell: number, set: Setting, halo: number ): Chart {

	const [ a0, b0, a1, b1 ] = boundsOf( above, parts ).get( id )!, x0 = ( above.i0 + a0 + 0.5 ) * above.cell, z0 = ( above.j0 + b0 + 0.5 ) * above.cell, x1 = ( above.i0 + a1 + 0.5 ) * above.cell, z1 = ( above.j0 + b1 + 0.5 ) * above.cell;
	const pad = Math.max( halo, 1.6 * above.cell ), i0 = Math.floor( ( x0 - pad ) / cell ), j0 = Math.floor( ( z0 - pad ) / cell );
	const chart = newChart( cell, i0, j0, Math.ceil( ( x1 + pad ) / cell ) - i0, Math.ceil( ( z1 + pad ) / cell ) - j0 );
	const mid = new Float64Array( 2 ), byBlock = cracked( set.rock, cell ), loose = looseOn( above );
	for ( let k = 0; k < chart.rock.length; k ++ ) {

		const x = cellX( chart, k ), z = cellZ( chart, k ), o = owner( above, set, cell, x, z, mid );
		chart.part[ k ] = parts[ o ] === id ? id : - 1;
		chart.pool[ k ] = above.pool[ o ];
		// where there is a wall the whole of a block is as high as its middle; a slope runs on through it
		const y = byBlock ? wallAt( above, set, mid[ 0 ], mid[ 1 ] ) : NaN;
		const even = y === y ? y : smoothAt( above, above.rock, x, z ), bump = 0.25 * cell * layered( x, z, 6 * cell, 2, set.seed + 91 );
		// the ground under what lies loose goes on beside it
		const thick = loose ? Math.max( 0, smoothAt( above, loose, x, z ) ) : 0, more = thick > 0 ? filled( bump, 0.25 * cell, thick ) : bump;
		chart.rock[ k ] = ( loose ? even - smoothAt( above, above.loose, x, z ) + thick : even ) + more;
		if ( thick > 0 ) chart.loose[ k ] = more - bump + thick;

	}
	if ( byBlock ) chart.blocks = layBlocks( chart, above, set, parts, id );
	chart.hollows = hollowsIn( above.hollows, x0 - pad, z0 - pad, x1 + pad, z1 + pad );
	cutOpen( chart, set );
	chart.bowls = bowlsIn( above.bowls, x0 - pad, z0 - pad, x1 + pad, z1 + pad );
	return chart;

}

/** the slope of a whole hillside is asked for at this width, metres */
const WIDE = 60;

/** a block stands free when it rises above the low ground by more than this, metres */
export const FREE = 5;

/**
 * Lays the low ground of a part: from every cell up at the slope that rubble rests at, and no higher.
 * What rises above it stands by its own strength.
 */
export function layLow( chart: Chart, set: Setting ): void {

	const { w, h, rock, part, low, cell, blocks: b } = chart, n = rock.length, rise = new Float32Array( n );
	// rock that does not part into blocks is all one ground
	if ( ! b ) return low.set( rock );
	for ( let k = 0; k < n; k ++ ) {

		low[ k ] = part[ k ] < 0 ? Infinity : rock[ k ];
		if ( part[ k ] >= 0 ) rise[ k ] = cell * set.rock.rests( cellX( chart, k ), rock[ k ], cellZ( chart, k ), WIDE );

	}
	const from = ( k: number, i: number, j: number, far: number ): void => {

		if ( i < 0 || j < 0 || i >= w || j >= h ) return;
		const y = low[ j * w + i ] + rise[ k ] * far;
		if ( y < low[ k ] ) low[ k ] = y;

	};
	for ( let round = 0; round < 2; round ++ ) {

		for ( let k = 0; k < n; k ++ ) if ( part[ k ] >= 0 ) {

			const i = k % w, j = ( k - i ) / w;
			from( k, i - 1, j, 1 ); from( k, i, j - 1, 1 ); from( k, i - 1, j - 1, DIAGONAL ); from( k, i + 1, j - 1, DIAGONAL );

		}
		for ( let k = n - 1; k >= 0; k -- ) if ( part[ k ] >= 0 ) {

			const i = k % w, j = ( k - i ) / w;
			from( k, i + 1, j, 1 ); from( k, i, j + 1, 1 ); from( k, i + 1, j + 1, DIAGONAL ); from( k, i - 1, j + 1, DIAGONAL );

		}

	}
	const c = set.rock.cracks!, s = new Float64Array( 2 );
	for ( let q = 0; q < b.top.length; q ++ ) {

		if ( b.part[ q ] < 0 ) continue;
		c.centre( b.i0 + q % b.w, b.j0 + Math.floor( q / b.w ), s );
		const y = low[ cellAt( chart, s[ 0 ], s[ 1 ] ) ];
		if ( b.top[ q ] - y > FREE ) b.stands[ q ] = 1;

	}
	for ( let k = 0; k < n; k ++ ) if ( part[ k ] >= 0 ) {

		c.across( cellX( chart, k ), cellZ( chart, k ), s );
		const q = ( c.index( 1, s[ 1 ] ) - b.j0 ) * b.w + c.index( 0, s[ 0 ] ) - b.i0;
		if ( ! b.stands[ q ] ) low[ k ] = rock[ k ];

	}

}

/** the parts that have ground in an area */
export function partsIn( above: Chart, parts: Int32Array, x0: number, z0: number, x1: number, z1: number ): number[] {

	const pad = 1.6 * above.cell, a = cellAt( above, x0 - pad, z0 - pad ), b = cellAt( above, x1 + pad, z1 + pad ), found = new Set<number>();
	for ( let j = Math.floor( a / above.w ); j <= Math.floor( b / above.w ); j ++ ) for ( let i = a % above.w; i <= b % above.w; i ++ ) {

		const id = parts[ j * above.w + i ];
		if ( id >= 0 ) found.add( id );

	}
	return [ ...found ].sort( ( p, q ) => p - q );

}
