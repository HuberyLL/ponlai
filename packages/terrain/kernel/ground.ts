// The ground of an area as one field: how far a place is from the surface, below 0 inside the rock.
//
// The parts of the area are put together, and each finer level is asked only as closely as somebody
// looks. Rock that stands between its cracks is known by its blocks, so its walls are exact however
// closely one looks; the rest is known by the heights of the chart.
import type { Blocks, Chart, Cracks, Ground, Heap, Piece, Process, Setting, Spot } from './types.ts';
import type { Part } from './evaluate.ts';
import { cellAt, cellX, cellZ, linearAt, newChart, smoothAt } from './chart.ts';
import { airAt, hollowsIn, POINT, wall } from './hollow.ts';
import { cracked, FREE } from './refine.ts';
import { clamp, layered, roundMax } from './maths.ts';

/** what the last level adds is seen by whoever looks closer than this, metres */
const CLOSE = 5;

/** deeper in the rock than this nobody is told how deep, or what lies far outside an area would count in it, metres */
const DEEP = 40;

const here = new Float64Array( 2 ), moved = new Float64Array( 2 ), inward = new Float64Array( 4 ), spot: Spot = { x: 0, y: 0, z: 0, i: 0, j: 0, u: 0, v: 0 };

/** Puts the parts of an area together. Each cell and block comes from the one part that owns it. */
export function join( set: Setting, above: Chart, cell: number, parts: Part[], x0: number, z0: number, x1: number, z1: number, close: Process[] ): Ground {

	const i0 = Math.floor( x0 / cell ), j0 = Math.floor( z0 / cell ), chart = newChart( cell, i0, j0, Math.ceil( x1 / cell ) - i0, Math.ceil( z1 / cell ) - j0 );
	chart.part.fill( - 1 );
	for ( const { id, chart: c } of parts ) for ( let k = 0; k < c.rock.length; k ++ ) {

		if ( c.part[ k ] !== id ) continue;
		const i = c.i0 + k % c.w - i0, j = c.j0 + Math.floor( k / c.w ) - j0, o = j * chart.w + i;
		if ( i < 0 || j < 0 || i >= chart.w || j >= chart.h ) continue;
		chart.rock[ o ] = c.rock[ k ];
		chart.low[ o ] = c.low[ k ];
		chart.flow[ o ] = c.flow[ k ];
		chart.fixed[ o ] = c.fixed[ k ];
		chart.sinks[ o ] = c.sinks[ k ];
		chart.part[ o ] = id;

	}
	for ( let k = 0; k < chart.rock.length; k ++ ) if ( chart.part[ k ] < 0 ) chart.rock[ k ] = chart.low[ k ] = smoothAt( above, above.rock, cellX( chart, k ), cellZ( chart, k ) );
	if ( cracked( set.rock, cell ) ) chart.blocks = joinBlocks( parts, set, chart );
	const g: Ground = { set, chart, heaps: parts.flatMap( ( p ) => p.heaps ), pieces: [], hollows: hollowsIn( above.hollows, x0, z0, x1, z1, DEEP ), close };
	settle( g );
	return g;

}

function joinBlocks( parts: Part[], set: Setting, chart: Chart ): Blocks {

	const c = set.rock.cracks!, s = new Float64Array( 2 );
	let a0 = Infinity, a1 = - Infinity, b0 = Infinity, b1 = - Infinity;
	for ( let j = 0; j <= chart.h; j += 4 ) for ( let i = 0; i <= chart.w; i += 4 ) {

		c.across( ( chart.i0 + i ) * chart.cell, ( chart.j0 + j ) * chart.cell, s );
		a0 = Math.min( a0, s[ 0 ] ); a1 = Math.max( a1, s[ 0 ] ); b0 = Math.min( b0, s[ 1 ] ); b1 = Math.max( b1, s[ 1 ] );

	}
	const i0 = c.index( 0, a0 ) - 2, j0 = c.index( 1, b0 ) - 2, w = c.index( 0, a1 ) + 3 - i0, h = c.index( 1, b1 ) + 3 - j0, n = w * h;
	const all: Blocks = { i0, j0, w, h, top: new Float64Array( n ).fill( - Infinity ), foot: new Float64Array( 4 * n ).fill( Infinity ), tired: new Float32Array( n ), part: new Int32Array( n ).fill( - 1 ), stands: new Uint8Array( n ) };
	for ( const { id, chart: { blocks: b } } of parts ) if ( b ) for ( let q = 0; q < b.top.length; q ++ ) {

		if ( b.part[ q ] !== id ) continue;
		const i = b.i0 + q % b.w - i0, j = b.j0 + Math.floor( q / b.w ) - j0, o = j * w + i;
		if ( i < 0 || j < 0 || i >= w || j >= h ) continue;
		all.top[ o ] = b.top[ q ];
		all.part[ o ] = id;
		all.stands[ o ] = b.stands[ q ];
		for ( let e = 0; e < 4; e ++ ) all.foot[ 4 * o + e ] = b.foot[ 4 * q + e ];

	}
	return all;

}

/** Fits the parts to each other: a wall goes down to its neighbour whichever part that is in, and the low ground has no steps. */
export function settle( g: Ground ): void {

	const { chart, set } = g, b = chart.blocks;
	if ( b ) {

		for ( let q = 0; q < b.top.length; q ++ ) for ( let e = 0; e < 4; e ++ ) {

			const o = beside( b, q, e );
			if ( o >= 0 && b.part[ o ] >= 0 ) b.foot[ 4 * q + e ] = Math.min( b.foot[ 4 * q + e ], b.top[ o ] );

		}
		standAtBorders( chart, b, set );

	}
	evenOut( chart );
	const bare = chart.low.slice();
	for ( const p of g.heaps ) layHeap( chart, bare, p, set );

}

/** A block that was level with its own part may still stand high above the next one. */
function standAtBorders( chart: Chart, b: Blocks, set: Setting ): void {

	const c = set.rock.cracks!, found = new Map<number, number>();
	for ( let q = 0; q < b.top.length; q ++ ) {

		if ( b.stands[ q ] || b.part[ q ] < 0 ) continue;
		const low = Math.min( b.foot[ 4 * q ], b.foot[ 4 * q + 1 ], b.foot[ 4 * q + 2 ], b.foot[ 4 * q + 3 ] );
		if ( b.top[ q ] - low > FREE ) found.set( q, low );

	}
	for ( const [ q, low ] of found ) {

		b.stands[ q ] = 1;
		c.centre( b.i0 + q % b.w, b.j0 + Math.floor( q / b.w ), here );
		const x = here[ 0 ], z = here[ 1 ], r = 1.2 * c.spacing, p = cellAt( chart, x - r, z - r ), e = cellAt( chart, x + r, z + r );
		for ( let j = Math.floor( p / chart.w ); j <= Math.floor( e / chart.w ); j ++ ) for ( let i = p % chart.w; i <= e % chart.w; i ++ ) {

			const k = j * chart.w + i;
			c.across( cellX( chart, k ), cellZ( chart, k ), here );
			if ( ( c.index( 1, here[ 1 ] ) - b.j0 ) * b.w + c.index( 0, here[ 0 ] ) - b.i0 === q ) chart.low[ k ] = Math.min( chart.low[ k ], low );

		}

	}

}

/** how far on each side of a border between parts the ground is evened out, cells */
const BLEND = 8;

/** how far beyond an area the ground has to be known for its parts to be joined right: the evening out passes on a cell each round, and a heap of rubble spreads */
export const seam = ( cell: number ): number => ( 2 * BLEND + 2 ) * cell + 24;

/** Evens out the open ground a little everywhere, and more towards a border, where each part has worn its own side. */
function evenOut( chart: Chart ): void {

	const { w, h, part, fixed, rock, low } = chart, n = w * h, hidden = Uint8Array.from( low, ( y, k ) => y < rock[ k ] - 1 ? 1 : 0 ), near = new Float32Array( n ).fill( 0.35 );
	let edge: number[] = [];
	const seen = new Uint8Array( n );
	const step = ( from: number[], far: number ): number[] => {

		const next: number[] = [];
		for ( const k of from ) for ( const o of [ k - 1, k + 1, k - w, k + w ] ) {

			if ( o < 0 || o >= n || seen[ o ] ) continue;
			seen[ o ] = 1;
			near[ o ] = Math.max( near[ o ], 1 - far / BLEND );
			next.push( o );

		}
		return next;

	};
	for ( let j = 1; j < h - 1; j ++ ) for ( let i = 1; i < w - 1; i ++ ) {

		const k = j * w + i, p = part[ k ];
		if ( ( part[ k + 1 ] === p && part[ k - 1 ] === p && part[ k + w ] === p && part[ k - w ] === p ) || fixed[ k ] ) continue;
		seen[ k ] = 1;
		near[ k ] = 1;
		edge.push( k );

	}
	for ( let far = 1; far < BLEND; far ++ ) edge = step( edge, far );
	for ( let round = 0; round < 2 * BLEND; round ++ ) {

		const now = low.slice();
		for ( let j = 1; j < h - 1; j ++ ) for ( let i = 1; i < w - 1; i ++ ) {

			const k = j * w + i;
			if ( fixed[ k ] || ( round > 2 && near[ k ] < 0.36 ) ) continue;
			// open ground and the ground under standing rock keep to themselves: what parts them is a wall
			const own = now[ k ], u = hidden[ k ];
			const sum = ( hidden[ k - 1 ] === u ? now[ k - 1 ] : own ) + ( hidden[ k + 1 ] === u ? now[ k + 1 ] : own ) + ( hidden[ k - w ] === u ? now[ k - w ] : own ) + ( hidden[ k + w ] === u ? now[ k + w ] : own );
			low[ k ] += near[ k ] * ( 0.25 * sum - own );

		}

	}

}

/** the block on one side of a block ( i - 1, i + 1, j - 1, j + 1 ), or - 1 */
export function beside( b: Blocks, q: number, side: number ): number {

	const i = q % b.w;
	if ( side === 0 ) return i > 0 ? q - 1 : - 1;
	if ( side === 1 ) return i < b.w - 1 ? q + 1 : - 1;
	if ( side === 2 ) return q >= b.w ? q - b.w : - 1;
	return q + b.w < b.top.length ? q + b.w : - 1;

}

/** Lays a heap of rubble on the bare ground: a cone, its side uneven. */
export function layHeap( chart: Chart, bare: Float64Array, p: Heap, set: Setting ): void {

	const base = bare[ cellAt( chart, p.x, p.z ) ], slope = set.rock.rests( p.x, base, p.z, chart.cell ), r = p.height / slope;
	const a = cellAt( chart, p.x - r, p.z - r ), b = cellAt( chart, p.x + r, p.z + r );
	for ( let j = Math.floor( a / chart.w ); j <= Math.floor( b / chart.w ); j ++ ) for ( let i = a % chart.w; i <= b % chart.w; i ++ ) {

		const k = j * chart.w + i, x = cellX( chart, k ), z = cellZ( chart, k ), dx = x - p.x, dz = z - p.z;
		const y = base + p.height - slope * Math.sqrt( dx * dx + dz * dz ) * ( 1 + 0.35 * layered( x, z, 17, 2, set.seed + 97 ) );
		if ( y > chart.low[ k ] ) chart.low[ k ] = y;

	}

}

/** metres of rock gone at a spot of the outside, as far as somebody looking this closely can tell */
function lost( g: Ground, s: Spot, width: number ): number {

	let sum = 0;
	for ( const p of g.close ) if ( p.at ) sum += p.at( g.set, s, width );
	return sum;

}

/** finds the block that a spot is on */
function onBlock( c: Cracks, s: Spot ): void {

	c.across( s.x, s.z, moved );
	s.i = c.index( 0, moved[ 0 ] );
	s.j = c.index( 1, moved[ 1 ] );
	const a = c.line( 0, s.i ), b = c.line( 1, s.j );
	s.u = ( moved[ 0 ] - a ) / ( c.line( 0, s.i + 1 ) - a );
	s.v = ( moved[ 1 ] - b ) / ( c.line( 1, s.j + 1 ) - b );

}

/** rock between two hollows feels the other one when that is further off by less than this, metres */
const BLADE = 6;

/** the distance to rock, once the hollows are taken out of it */
function hollowed( g: Ground, d: number, x: number, y: number, z: number, width: number ): number {

	if ( ! g.hollows.length ) return d;
	let air = airAt( g.hollows, x, y, z ), { under } = wall;
	// where two hollows meet, the blade of rock between them is worn round, and nothing drops off its edge or its tip would hang
	const blade = Math.max( 0, BLADE - wall.next );
	air -= blade * blade / ( 4 * BLADE );
	if ( width < CLOSE && air < 4 && under < 4 && d < 4 ) {

		under += uneven( g.set, x, z, width );
		if ( air > - 4 ) {

			spot.x = wall.x;
			spot.y = wall.y;
			spot.z = wall.z;
			if ( g.set.rock.cracks ) onBlock( g.set.rock.cracks, spot );
			air -= wall.per * lost( g, spot, width ) * Math.min( 1, wall.next / BLADE );

		}

	}
	return roundMax( d, - Math.max( air, under ), 1.5 );

}

/** how much higher or lower than the chart says open ground lies, for somebody who looks closely, metres */
const uneven = ( set: Setting, x: number, z: number, width: number ): number => width < CLOSE ? - 0.5 * layered( x, z, 7, 3, set.seed + 98, width ) : 0;

/** Signed distance to the ground of an area, without the pieces that have come away. */
function groundAt( g: Ground, x: number, y: number, z: number, width: number ): number {

	const { chart, set } = g, { low } = chart, e = chart.cell;
	const s = linearAt( chart, low, x, z ), sx = ( linearAt( chart, low, x + e, z ) - linearAt( chart, low, x - e, z ) ) / ( 2 * e ), sz = ( linearAt( chart, low, x, z + e ) - linearAt( chart, low, x, z - e ) ) / ( 2 * e );
	const over = y - s - uneven( set, x, z, width ), steep = sx * sx + sz * sz, d = over / Math.sqrt( 1 + Math.min( 9, steep ) );
	if ( ! chart.blocks ) {

		if ( width >= CLOSE || Math.abs( d ) >= 6 ) return d;
		// straight out of the slope
		const t = over / ( 1 + steep );
		spot.x = x + sx * t;
		spot.y = y - t;
		spot.z = z + sz * t;
		if ( set.rock.cracks ) onBlock( set.rock.cracks, spot );
		return d + lost( g, spot, width );

	}
	set.rock.cracks!.across( x, z, here );
	return Math.min( d, wornAt( g, chart.blocks, null, x, y, z, width, d ) );

}

/** Signed distance to a piece that has come away: the same rock, asked in the piece's own frame. */
export function pieceAt( g: Ground, s: Piece, x: number, y: number, z: number, width: number ): number {

	const dx = x - s.at[ 0 ], dy = y - s.at[ 1 ], dz = z - s.at[ 2 ], far = Math.sqrt( dx * dx + dy * dy + dz * dz ) - s.reach, a = s.axes;
	if ( far > 0 ) return far + 1;
	const px = s.centre[ 0 ] + dx * a[ 0 ] + dy * a[ 1 ] + dz * a[ 2 ];
	const py = s.centre[ 1 ] + dx * a[ 3 ] + dy * a[ 4 ] + dz * a[ 5 ];
	const pz = s.centre[ 2 ] + dx * a[ 6 ] + dy * a[ 7 ] + dz * a[ 8 ];
	g.set.rock.cracks!.across( px, pz, here );
	return hollowed( g, wornAt( g, s.blocks, s.under, px, py, pz, width, Infinity ), px, py, pz, width );

}

/** The same ground with only the pieces and hollows that reach into a stretch of it, for asking many places there. */
export function nearby( g: Ground, x0: number, z0: number, x1: number, z1: number ): Ground {

	const pieces = g.pieces.filter( ( { at, reach: r } ) => at[ 0 ] + r > x0 && at[ 0 ] - r < x1 && at[ 2 ] + r > z0 && at[ 2 ] - r < z1 );
	// a piece brings along what was hollow in it, from where it was
	const from = pieces.map( ( { centre: [ x, , z ], reach: r } ) => [ x - r, z - r, x + r, z + r ] ), all = [ [ x0, z0, x1, z1 ], ...from ];
	const box = all.reduce( ( a, b ) => [ Math.min( a[ 0 ], b[ 0 ] ), Math.min( a[ 1 ], b[ 1 ] ), Math.max( a[ 2 ], b[ 2 ] ), Math.max( a[ 3 ], b[ 3 ] ) ] );
	return { ...g, pieces, hollows: hollowsIn( g.hollows, box[ 0 ], box[ 1 ], box[ 2 ], box[ 3 ] ) };

}

/** Signed distance to everything there is in an area. */
export function solidAt( g: Ground, x: number, y: number, z: number, width: number ): number {

	let d = hollowed( g, groundAt( g, x, y, z, width ), x, y, z, width );
	for ( const s of g.pieces ) d = Math.min( d, pieceAt( g, s, x, y, z, width ) );
	for ( const p of g.close ) if ( p.fills ) d = Math.min( d, p.fills( g, x, y, z, width ) );
	return Math.max( - DEEP, d );

}

/** how far a block reaches into the ground beside it, metres */
const OVER = 3;

/** the middle of a block that stays whatever is taken from its sides, as a share of its least width; it is never thinner than somebody looking from far off can tell */
const MIDDLE = 0.3;

/**
 * Signed distance to blocks with what has dropped off them; `here` holds the place across the cracks.
 * `under` is where each ends below, if it does. Beyond `least` nobody asks.
 *
 * What is gone at a place is asked at the spot of the outside that lies straight out from the block's
 * middle through it. So a place that is still rock has rock all the way in to the middle, and nothing hangs.
 */
function wornAt( g: Ground, b: Blocks, under: Float64Array | null, x: number, y: number, z: number, width: number, least: number ): number {

	const c = g.set.rock.cracks!, sa = here[ 0 ], sb = here[ 1 ], i = c.index( 0, sa ) - b.i0, j = c.index( 1, sb ) - b.j0;
	// a crack is as wide as one can just make out from close by, and from further off it is not there
	const crack = width > 1.6 ? 0 : Math.max( 0.5, 0.85 * width );
	let best = least;
	for ( let v = j - 1; v <= j + 1; v ++ ) for ( let u = i - 1; u <= i + 1; u ++ ) {

		if ( u < 0 || v < 0 || u >= b.w || v >= b.h ) continue;
		const q = v * b.w + u;
		if ( ! b.stands[ q ] ) continue;
		const a0 = c.line( 0, b.i0 + u ), a1 = c.line( 0, b.i0 + u + 1 ), b0 = c.line( 1, b.j0 + v ), b1 = c.line( 1, b.j0 + v + 1 );
		const top = level( b, q, u, v, ( sa - a0 ) / ( a1 - a0 ), ( sb - b0 ) / ( b1 - b0 ) ), end = under ? under[ q ] : - Infinity;
		const half = 0.5 * Math.min( a1 - a0, b1 - b0, b.top[ q ] - end ), middle = Math.min( half, Math.max( MIDDLE * half, 0.5 * width ) );
		inward[ 0 ] = sa - a0; inward[ 1 ] = a1 - sa; inward[ 2 ] = sb - b0; inward[ 3 ] = b1 - sb;
		let d = blockAt( b, under, q, y, top, 0, 0 );
		// one with no free side is ground like any other
		if ( ! under && ! free( b, q ) ) d -= uneven( g.set, x, z, width );
		else if ( width < CLOSE && d > - half && d < Math.min( best + 1, 4 ) ) {

			const ca = clamp( sa, a0 + half, a1 - half ), cb = clamp( sb, b0 + half, b1 - half ), cy = Math.max( end + half, Math.min( y, b.top[ q ] - half ) );
			const m = Math.max( Math.abs( sa - ca ), Math.abs( sb - cb ), Math.abs( y - cy ) );
			if ( m > middle ) {

				const f = half / m, oa = ca + f * ( sa - ca ), ob = cb + f * ( sb - cb );
				c.step( oa - sa, ob - sb, moved );
				spot.x = x + moved[ 0 ];
				spot.y = cy + f * ( y - cy );
				spot.z = z + moved[ 1 ];
				spot.i = b.i0 + u;
				spot.j = b.j0 + v;
				spot.u = ( oa - a0 ) / ( a1 - a0 );
				spot.v = ( ob - b0 ) / ( b1 - b0 );
				d = Math.min( blockAt( b, under, q, y, top, lost( g, spot, width ), crack ), m - middle );

			}

		}
		if ( d < best ) best = d;

	}
	return best;

}

/** whether a block has a wall on any side */
const free = ( b: Blocks, q: number ): boolean => Math.min( b.foot[ 4 * q ], b.foot[ 4 * q + 1 ], b.foot[ 4 * q + 2 ], b.foot[ 4 * q + 3 ] ) < b.top[ q ] - 1.5;

/** Signed distance to one block, `inward` from its sides: `gone` is how much of its outside is lost, and `crack` half the gap to a neighbour. */
function blockAt( b: Blocks, under: Float64Array | null, q: number, y: number, top: number, gone: number, crack: number ): number {

	let d = y - top + 0.5 * gone;
	if ( under ) d = roundMax( d, under[ q ] - y + gone, 2 );
	for ( let e = 0; e < 4; e ++ ) {

		const foot = b.foot[ 4 * q + e ], o = beside( b, q, e ), beyond = under && b.stands[ o ] ? under[ o ] : - Infinity;
		// a neighbour that ends above this height leaves the side free below it
		const air = Math.max( y - foot, beyond - y );
		if ( air < - 4 || ( foot > b.top[ q ] - 1.5 && beyond <= y ) ) {

			// where the ground beside it is as high, it goes on a little under that, or a gap would be left between the two
			if ( inward[ e ] < 0 ) d = Math.max( d, - inward[ e ] - ( under || b.stands[ o ] ? 0 : OVER ) );
			continue;

		}
		const most = 0.24 * ( e < 2 ? inward[ 0 ] + inward[ 1 ] : inward[ 2 ] + inward[ 3 ] );
		d = roundMax( d, Math.min( Math.min( gone, most ) + ( b.stands[ o ] ? crack : 0 ) - inward[ e ], air ), 3.4 );

	}
	return d;

}

/** the top of a block, level with its neighbours' where those are about as high */
function level( b: Blocks, q: number, u: number, v: number, fu: number, fv: number ): number {

	const own = b.top[ q ], du = fu < 0.5 ? - 1 : 1, dv = fv < 0.5 ? - 1 : 1;
	const wu = Math.min( 1, Math.abs( fu - 0.5 ) ), wv = Math.min( 1, Math.abs( fv - 0.5 ) );
	const at = ( p: number, r: number ): number => {

		if ( p < 0 || r < 0 || p >= b.w || r >= b.h ) return own;
		const o = r * b.w + p;
		return b.stands[ o ] && Math.abs( b.top[ o ] - own ) < 3 ? b.top[ o ] : own;

	};
	return ( own * ( 1 - wu ) + at( u + du, v ) * wu ) * ( 1 - wv ) + ( at( u, v + dv ) * ( 1 - wu ) + at( u + du, v + dv ) * wu ) * wv;

}

/** the lowest and highest the surface can lie near a place, metres */
export function spanAt( g: Ground, x: number, z: number, reach: number, out: Float64Array ): void {

	const { chart } = g, { low } = chart, b = chart.blocks;
	let lo = Infinity, hi = - Infinity;
	const p = cellAt( chart, x - reach, z - reach ), q = cellAt( chart, x + reach, z + reach );
	for ( let j = Math.floor( p / chart.w ); j <= Math.floor( q / chart.w ); j ++ ) for ( let i = p % chart.w; i <= q % chart.w; i ++ ) {

		const y = low[ j * chart.w + i ];
		lo = Math.min( lo, y );
		hi = Math.max( hi, y );

	}
	if ( b ) {

		const c = g.set.rock.cracks!;
		c.across( x, z, here );
		const i = c.index( 0, here[ 0 ] ) - b.i0, j = c.index( 1, here[ 1 ] ) - b.j0;
		for ( let v = Math.max( 0, j - 1 ); v <= Math.min( b.h - 1, j + 1 ); v ++ ) for ( let u = Math.max( 0, i - 1 ); u <= Math.min( b.w - 1, i + 1 ); u ++ ) {

			const o = v * b.w + u;
			if ( ! b.stands[ o ] ) continue;
			hi = Math.max( hi, b.top[ o ] );
			lo = Math.min( lo, b.top[ o ] );

		}

	}
	for ( const { line } of g.hollows ) for ( let p = 0; p < line.length - POINT; p += POINT ) {

		const o = p + POINT, wide = Math.max( line[ p + 3 ], line[ o + 3 ] ) + reach + 6;
		if ( Math.max( line[ p ], line[ o ] ) + wide > x && Math.min( line[ p ], line[ o ] ) - wide < x && Math.max( line[ p + 2 ], line[ o + 2 ] ) + wide > z && Math.min( line[ p + 2 ], line[ o + 2 ] ) - wide < z ) lo = Math.min( lo, line[ p + 1 ], line[ o + 1 ] );

	}
	for ( const s of g.pieces ) {

		const dx = x - s.at[ 0 ], dz = z - s.at[ 2 ], r = s.reach + reach;
		if ( dx * dx + dz * dz < r * r ) hi = Math.max( hi, s.at[ 1 ] + s.reach );

	}
	out[ 0 ] = lo - 5;
	out[ 1 ] = hi + 5;

}
