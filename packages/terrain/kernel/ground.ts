// The ground of an area as one field: how far a place is from the surface, below 0 inside the rock.
//
// The parts of the area are put together, and each finer level is asked only as closely as somebody
// looks. Rock that stands between its cracks is known by its blocks, so its walls are exact however
// closely one looks; the rest is known by the heights of the chart.
import type { Blocks, Chart, Cracks, Ground, Heap, Piece, Process, Setting, Spot } from './types.ts';
import type { Part } from './evaluate.ts';
import { cellAt, cellX, cellZ, linearAt, newChart, smoothAt } from './chart.ts';
import { bowlsIn } from './bowls.ts';
import { airAt, hollowsIn, POINT, wall } from './hollow.ts';
import { filled } from './laid.ts';
import { cracked, FREE, owner } from './refine.ts';
import { clamp, layered, ramp, roundMax } from './maths.ts';

/** what the last level adds is seen by whoever looks closer than this, metres */
const CLOSE = 5;

/** deeper in the rock than this nobody is told how deep, or what lies far outside an area would count in it, metres */
const DEEP = 40;

/** the four sides of a block, as the way there from its middle: i - 1, i + 1, j - 1, j + 1 */
const P = [ - 1, 1, 0, 0 ], R = [ 0, 0, - 1, 1 ];

/** `lines` holds the cracks round the place across them that is asked about, six of either family, and `across` how far across each of the five blocks between them that lies: 0 to 1 in the block it is in */
const lines = new Float64Array( 12 ), across = new Float64Array( 10 );

const here = new Float64Array( 2 ), moved = new Float64Array( 2 ), inward = new Float64Array( 4 ), spot: Spot = { x: 0, y: 0, z: 0, inside: false, i: 0, j: 0, u: 0, v: 0 };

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
		chart.pool[ o ] = c.pool[ k ];
		chart.loose[ o ] = c.loose[ k ];
		chart.part[ o ] = id;

	}
	for ( let k = 0; k < chart.rock.length; k ++ ) if ( chart.part[ k ] < 0 ) chart.rock[ k ] = chart.low[ k ] = smoothAt( above, above.rock, cellX( chart, k ), cellZ( chart, k ) );
	if ( cracked( set.rock, cell ) ) chart.blocks = joinBlocks( parts, set, chart );
	const g: Ground = { set, chart, heaps: parts.flatMap( ( p ) => p.heaps ), pieces: [], hollows: hollowsIn( above.hollows, x0, z0, x1, z1, DEEP ), bowls: bowlsIn( above.bowls, x0, z0, x1, z1 ), close };
	settle( g );
	return g;

}

/** Standing water lies over the finer ground as far as it hangs together with what the coarser chart has under it. What else is as low lies behind a bar, and is dry. */
export function spread( chart: Chart, above: Chart, set: Setting ): void {

	const { cell, w, rock, pool } = chart, mid = new Float64Array( 2 ), wet = new Uint8Array( rock.length ), next: number[] = [];
	for ( let k = 0; k < rock.length; k ++ ) if ( rock[ k ] < pool[ k ] ) {

		const o = owner( above, set, cell, cellX( chart, k ), cellZ( chart, k ), mid );
		if ( above.rock[ o ] >= above.pool[ o ] ) continue;
		wet[ k ] = 1;
		next.push( k );

	}
	for ( const k of next ) for ( const c of [ k % w > 0 ? k - 1 : k, k % w < w - 1 ? k + 1 : k, k - w, k + w ] ) if ( rock[ c ] < pool[ c ] && ! wet[ c ] ) {

		wet[ c ] = 1;
		next.push( c );

	}
	for ( let k = 0; k < rock.length; k ++ ) if ( ! wet[ k ] ) pool[ k ] = - Infinity;

}

function joinBlocks( parts: Part[], set: Setting, chart: Chart ): Blocks {

	const c = set.rock.cracks!, s = new Float64Array( 2 );
	let a0 = Infinity, a1 = - Infinity, b0 = Infinity, b1 = - Infinity;
	for ( let j = 0; j <= chart.h; j += 4 ) for ( let i = 0; i <= chart.w; i += 4 ) {

		c.across( ( chart.i0 + i ) * chart.cell, ( chart.j0 + j ) * chart.cell, s );
		a0 = Math.min( a0, s[ 0 ] ); a1 = Math.max( a1, s[ 0 ] ); b0 = Math.min( b0, s[ 1 ] ); b1 = Math.max( b1, s[ 1 ] );

	}
	const i0 = c.index( 0, a0 ) - 2, j0 = c.index( 1, b0 ) - 2, w = c.index( 0, a1 ) + 3 - i0, h = c.index( 1, b1 ) + 3 - j0, n = w * h;
	const all: Blocks = { i0, j0, w, h, top: new Float64Array( n ).fill( - Infinity ), lean: new Float64Array( 2 * n ), foot: new Float64Array( 4 * n ).fill( Infinity ), tired: new Float32Array( n ), part: new Int32Array( n ).fill( - 1 ), stands: new Uint8Array( n ) };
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

		leaning( chart, b, set );
		for ( let q = 0; q < b.top.length; q ++ ) for ( let e = 0; e < 4; e ++ ) {

			// a crack that has opened between two blocks has its own floor, of which either has kept what is not over the other; or the one ends at the other
			const o = beside( b, q, e ), at = 4 * q + e, back = 4 * o + ( e ^ 1 );
			if ( o < q || b.part[ q ] < 0 || b.part[ o ] < 0 ) continue;
			const own = rim( b, q, P[ e ], R[ e ] ), other = rim( b, o, - P[ e ], - R[ e ] ), floor = Math.max( b.foot[ at ], b.foot[ back ] ), open = floor < Math.min( own, other ) - STEP;
			b.foot[ at ] = open ? floor : other;
			b.foot[ back ] = open ? floor : own;

		}
		standAtBorders( chart, b, set );

	}
	evenOut( chart );
	const bare = chart.low.slice();
	for ( const p of g.heaps ) layHeap( chart, bare, p, set );
	if ( ! b ) chart.rock.set( chart.low );

}

/** a step of less than this between two blocks is none, metres */
const STEP = 1.5;

/** how high the top of a block is at its edge, metres: at a corner, or where one of the two ways there is 0, in the middle of a side */
const rim = ( b: Blocks, q: number, p: number, r: number ): number => b.top[ q ] + 0.5 * ( p * b.lean[ 2 * q ] + r * b.lean[ 2 * q + 1 ] );

/**
 * Finds how the blocks' tops lean: as the ground does within each, but no more than towards the block on either
 * side, and not at all where the three do not agree. So a slope goes on from one to the next, and what has broken
 * off stays level.
 */
function leaning( chart: Chart, b: Blocks, set: Setting ): void {

	const c = set.rock.cracks!, wide = ( f: 0 | 1, k: number ): number => c.line( f, k + 1 ) - c.line( f, k );
	for ( let q = 0; q < b.top.length; q ++ ) if ( b.part[ q ] >= 0 ) for ( const f of [ 0, 1 ] as const ) {

		const at = [ b.i0 + q % b.w, b.j0 + Math.floor( q / b.w ) ], own = wide( f, at[ f ] );
		// (between two places in it that are clear of its cracks)
		c.centre( at[ 0 ], at[ 1 ], here );
		c.step( f ? 0 : own / 4, f ? own / 4 : 0, moved );
		let least = 2 * ( linearAt( chart, chart.rock, here[ 0 ] + moved[ 0 ], here[ 1 ] + moved[ 1 ] ) - linearAt( chart, chart.rock, here[ 0 ] - moved[ 0 ], here[ 1 ] - moved[ 1 ] ) );
		for ( const e of [ 2 * f, 2 * f + 1 ] ) {

			const o = beside( b, q, e ), way = e & 1 ? 1 : - 1;
			if ( o < 0 || b.part[ o ] < 0 ) continue;
			const rise = way * ( b.top[ o ] - b.top[ q ] ) * 2 * own / ( own + wide( f, at[ f ] + way ) );
			least = rise * least > 0 ? Math.abs( rise ) < Math.abs( least ) ? rise : least : 0;

		}
		b.lean[ 2 * q + f ] = least;

	}

}

/** A block that was level with its own part may still stand high above the next one. */
function standAtBorders( chart: Chart, b: Blocks, set: Setting ): void {

	const c = set.rock.cracks!, found = new Map<number, number>();
	for ( let q = 0; q < b.top.length; q ++ ) {

		if ( b.stands[ q ] || b.part[ q ] < 0 ) continue;
		let low = Infinity, wall = 0;
		for ( let e = 0; e < 4; e ++ ) { low = Math.min( low, b.foot[ 4 * q + e ] ); wall = Math.max( wall, rim( b, q, P[ e ], R[ e ] ) - b.foot[ 4 * q + e ] ); }
		if ( wall > FREE ) found.set( q, low );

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

/**
 * Evens out the open ground a little everywhere, and more towards a border, where each part has worn its
 * own side. Where blocks have come down it is known a block at a time, and what lies loose there has no
 * steps: that is evened out over the width of one.
 */
function evenOut( chart: Chart ): void {

	const { w, h, part, fixed, rock, low, blocks } = chart, n = w * h, hidden = Uint8Array.from( low, ( y, k ) => y < rock[ k ] - 1 ? 1 : 0 ), near = Float32Array.from( hidden, ( u ) => blocks && ! u ? 1 : 0.35 );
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

/** metres of rock gone at a spot of its face, as far as somebody looking this closely can tell */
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

		under += uneven( g.set, x, y, z, width );
		if ( air > - 4 ) {

			spot.x = wall.x;
			spot.y = wall.y;
			spot.z = wall.z;
			spot.inside = true;
			if ( g.set.rock.cracks ) onBlock( g.set.rock.cracks, spot );
			air -= wall.per * lost( g, spot, width ) * Math.min( 1, wall.next / BLADE );

		}

	}
	return roundMax( d, - Math.max( air, under ), 1.5 );

}

/** how far the bumps of open ground rise and fall, metres, and the wall that rock has to hold for them to be as high as that */
const BUMP = 0.5, HOLDS = 2;

/** how much higher or lower than the chart says open ground lies, for somebody who looks closely, metres */
const uneven = ( set: Setting, x: number, y: number, z: number, width: number ): number => width < CLOSE ? - BUMP * Math.min( 1, set.rock.stands( x, y, z, width ) / HOLDS ) * layered( x, z, 7, 3, set.seed + 98, width ) : 0;

/** as far as all that a closer look adds to the ground takes it up or down, metres */
const ROUGH = 2;

/** slopes under the first have no wall that could stand back, and over the second are all wall, rise over run */
const WALLS = [ 0.9, 2.2 ];

/** Signed distance to ground of which parts stand back ( `back` in types.ts ), where without that it is `s` high and rises by `sx` and `sz`: at its face as somebody can tell who looks this closely, and never more than it is anywhere near. */
function standsBack( g: Ground, back: NonNullable<Process[ 'back' ]>, x: number, y: number, z: number, width: number, s: number, sx: number, sz: number, slope: number, far: number ): number {

	const { chart } = g, ox = - sx / slope, oz = - sz / slope, highAt = ( out: number ): number => linearAt( chart, chart.low, x + ox * out, z + oz * out );
	// ( only what has as much rock behind it can: a blade or the tip of a peak would be cut down to a needle )
	const full = back.most * ramp( WALLS[ 0 ], WALLS[ 1 ], slope ), most = full * ramp( 0, 0.8 * slope * full + 1, highAt( - full ) - y );
	const least = Math.min( s, highAt( 0.5 * most ), highAt( most ) );
	if ( y <= least ) return ( y - least ) / far;
	const out = back.at( g.set, x, y, z, width ) * most / back.most;
	return clamp( ( y - Math.min( s, highAt( out ) ) ) / far, - 3 * width, 3 * width );

}

/** Signed distance to the ground of an area, without the pieces that have come away. */
function groundAt( g: Ground, x: number, y: number, z: number, width: number ): number {

	const { chart, set } = g, { low } = chart, e = chart.cell;
	const s = linearAt( chart, low, x, z ), sx = ( linearAt( chart, low, x + e, z ) - linearAt( chart, low, x - e, z ) ) / ( 2 * e ), sz = ( linearAt( chart, low, x, z + e ) - linearAt( chart, low, x, z - e ) ) / ( 2 * e );
	const loose = width < CLOSE ? linearAt( chart, chart.loose, x, z ) : 0, bump = uneven( set, x, s - loose - 0.5, z, width );
	const over = y - s - ( loose > 0 && chart.blocks ? filled( bump, ROUGH, loose ) : bump ), steep = sx * sx + sz * sz, far = Math.sqrt( 1 + Math.min( 9, steep ) ), d = over / far;
	if ( ! chart.blocks ) {

		if ( d < 0 && steep > WALLS[ 0 ] * WALLS[ 0 ] ) for ( const { back } of g.close ) if ( back ) return standsBack( g, back, x, y, z, width, s, sx, sz, Math.sqrt( steep ), far );
		if ( width >= CLOSE || Math.abs( d ) >= 6 ) return d;
		// straight out of the slope, and under what lies loose there
		const t = over / ( 1 + steep );
		spot.x = x + sx * t;
		spot.y = y - t - loose;
		spot.z = z + sz * t;
		spot.inside = false;
		if ( set.rock.cracks ) onBlock( set.rock.cracks, spot );
		const gone = lost( g, spot, width );
		return loose > 0 ? ( y - s - filled( bump - gone * far, ROUGH, loose ) ) / far : d + gone;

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
	return { ...g, pieces, hollows: hollowsIn( g.hollows, box[ 0 ], box[ 1 ], box[ 2 ], box[ 3 ] ), bowls: bowlsIn( g.bowls, x0, z0, x1, z1 ) };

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
	for ( let n = 0; n < 6; n ++ ) {

		lines[ n ] = c.line( 0, b.i0 + i + n - 2 );
		lines[ 6 + n ] = c.line( 1, b.j0 + j + n - 2 );

	}
	for ( let n = 0; n < 5; n ++ ) {

		across[ n ] = ( sa - lines[ n ] ) / ( lines[ n + 1 ] - lines[ n ] );
		across[ 5 + n ] = ( sb - lines[ 6 + n ] ) / ( lines[ 7 + n ] - lines[ 6 + n ] );

	}
	let best = least;
	for ( let m = 1; m < 4; m ++ ) for ( let n = 1; n < 4; n ++ ) {

		const u = i + n - 2, v = j + m - 2, q = v * b.w + u;
		if ( u < 0 || v < 0 || u >= b.w || v >= b.h || ! b.stands[ q ] ) continue;
		const a0 = lines[ n ], a1 = lines[ n + 1 ], b0 = lines[ 6 + m ], b1 = lines[ 7 + m ], top = even( b, q, u, v, n, m ), end = under ? under[ q ] : - Infinity;
		const half = 0.5 * Math.min( a1 - a0, b1 - b0, b.top[ q ] - end ), middle = Math.min( half, Math.max( MIDDLE * half, 0.5 * width ) );
		inward[ 0 ] = sa - a0; inward[ 1 ] = a1 - sa; inward[ 2 ] = sb - b0; inward[ 3 ] = b1 - sb;
		let d = blockAt( b, under, q, y, top, 0, 0 );
		// one with no free side is ground like any other
		if ( ! under && ! free( b, q ) ) d -= uneven( g.set, x, y, z, width );
		else if ( width < CLOSE && d > - half && d < Math.min( best + 1, 4 ) ) {

			const ca = clamp( sa, a0 + half, a1 - half ), cb = clamp( sb, b0 + half, b1 - half ), cy = Math.max( end + half, Math.min( y, top - half ) );
			const far = Math.max( Math.abs( sa - ca ), Math.abs( sb - cb ), Math.abs( y - cy ) );
			if ( far > middle ) {

				const f = half / far, oa = ca + f * ( sa - ca ), ob = cb + f * ( sb - cb );
				c.step( oa - sa, ob - sb, moved );
				spot.x = x + moved[ 0 ];
				spot.y = cy + f * ( y - cy );
				spot.z = z + moved[ 1 ];
				spot.inside = false;
				spot.i = b.i0 + u;
				spot.j = b.j0 + v;
				spot.u = ( oa - a0 ) / ( a1 - a0 );
				spot.v = ( ob - b0 ) / ( b1 - b0 );
				d = Math.min( blockAt( b, under, q, y, top, lost( g, spot, width ), crack ), far - middle );

			}

		}
		if ( d < best ) best = d;

	}
	return best;

}

/** whether a block has a wall on one of its sides */
const walled = ( b: Blocks, q: number, e: number ): boolean => b.foot[ 4 * q + e ] < rim( b, q, P[ e ], R[ e ] ) - STEP;
const free = ( b: Blocks, q: number ): boolean => walled( b, q, 0 ) || walled( b, q, 1 ) || walled( b, q, 2 ) || walled( b, q, 3 );

/** Signed distance to one block, `inward` from its sides: `gone` is how much of its outside is lost, and `crack` half the gap to a neighbour. */
function blockAt( b: Blocks, under: Float64Array | null, q: number, y: number, top: number, gone: number, crack: number ): number {

	const sa = b.lean[ 2 * q ] / ( inward[ 0 ] + inward[ 1 ] ), sb = b.lean[ 2 * q + 1 ] / ( inward[ 2 ] + inward[ 3 ] );
	let d = ( y - top ) / Math.sqrt( 1 + sa * sa + sb * sb ) + 0.5 * gone;
	if ( under ) d = roundMax( d, under[ q ] - y + gone, 2 );
	for ( let e = 0; e < 4; e ++ ) {

		const foot = b.foot[ 4 * q + e ], o = beside( b, q, e ), beyond = under && b.stands[ o ] ? under[ o ] : - Infinity;
		// a neighbour that ends above this height leaves the side free below it
		const air = Math.max( y - foot, beyond - y );
		if ( air < - 4 || ( beyond <= y && ! walled( b, q, e ) ) ) {

			// where the ground beside it is as high, it goes on a little under that, or a gap would be left between the two
			if ( inward[ e ] < 0 ) d = Math.max( d, - inward[ e ] - ( under || b.stands[ o ] ? 0 : OVER ) );
			continue;

		}
		const most = 0.24 * ( e < 2 ? inward[ 0 ] + inward[ 1 ] : inward[ 2 ] + inward[ 3 ] );
		d = roundMax( d, Math.min( Math.min( gone, most ) + ( b.stands[ o ] ? crack : 0 ) - inward[ e ], air ), 3.4 );

	}
	return d;

}

/** how high the top of a block would be at the place that is asked about, `n` and `m` blocks on from the first of those round it, if it went on that far */
const topAt = ( b: Blocks, q: number, n: number, m: number ): number => b.top[ q ] + b.lean[ 2 * q ] * ( across[ n ] - 0.5 ) + b.lean[ 2 * q + 1 ] * ( across[ 5 + m ] - 0.5 );

/** the same, and passing into the tops of its neighbours where the step to them is a small one */
function even( b: Blocks, q: number, u: number, v: number, n: number, m: number ): number {

	const own = topAt( b, q, n, m ), fu = across[ n ] - 0.5, fv = across[ 5 + m ] - 0.5, du = fu < 0 ? - 1 : 1, dv = fv < 0 ? - 1 : 1, wu = Math.min( 1, Math.abs( fu ) ), wv = Math.min( 1, Math.abs( fv ) );
	const at = ( p: number, r: number ): number => {

		if ( u + p < 0 || v + r < 0 || u + p >= b.w || v + r >= b.h ) return own;
		const o = q + r * b.w + p;
		return b.stands[ o ] && Math.abs( rim( b, o, - p, - r ) - rim( b, q, p, r ) ) < 3 ? topAt( b, o, n + p, m + r ) : own;

	};
	return ( own * ( 1 - wu ) + at( du, 0 ) * wu ) * ( 1 - wv ) + ( at( 0, dv ) * ( 1 - wu ) + at( du, dv ) * wu ) * wv;

}

/** the lowest and highest the surface can lie near a place, metres */
export function spanAt( g: Ground, x: number, z: number, reach: number, out: Float64Array ): void {

	const { chart } = g, { low } = chart, b = chart.blocks;
	let lo = Infinity, hi = - Infinity;
	// ( where a wall stands back the ground is as high as it is so far out from there )
	for ( const { back } of g.close ) if ( back ) reach += back.most;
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
			const more = 0.5 * ( Math.abs( b.lean[ 2 * o ] ) + Math.abs( b.lean[ 2 * o + 1 ] ) );
			hi = Math.max( hi, b.top[ o ] + more );
			lo = Math.min( lo, b.top[ o ] - more );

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
	for ( const p of g.close ) p.spans?.( g, x, z, reach, out );

}
