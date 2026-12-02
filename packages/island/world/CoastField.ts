// The coast's kinds (sea cliff, beach, grass bank), derived from the island's shape.
//
// The coast's kinds (sea cliff, beach, grass bank) derived from the island's shape, the waves and the
// rock, on a 2 m world grid.
//
// Which stretch of coast is which kind is not placed: it follows from three inputs, each a field
// over the world (docs/design/island.md, The coast):
// - convexity, from the shape: half less the share of land within a disc round the point (two
//   radii, 12 m and 30 m), so a headland is convex, a bay concave and a straight coast neither;
// - the waves, from the swell's direction (look/Swell.ts SWELL_HEADING, the one the sea draws) and
//   the shelter the island gives: the open water (fetch, up to FETCH m) along rays toward where the
//   swell comes from, within 60 degrees of it, weighted by the cosine of their angle;
// - the rock's hardness: the world's overall hardness and a slow noise of the seed.
// The rules (`kindsOf`): a convex, exposed coast of hard rock is a cliff; a bay is a beach; a
// straight, exposed coast of soft rock is a beach; a straight, sheltered coast is a grass bank; a
// convex, sheltered coast is a low cliff on hard rock and a grass bank on soft. Two cases the rules
// leave open follow the same reasoning: a straight, exposed coast of hard rock is a cliff of middle
// height (the waves cut hard rock into cliffs, as on a headland), and a convex, exposed coast of
// soft rock is a low cliff (the waves keep a soft headland cut back into a bluff). Each input
// enters through a smooth step, so the kinds grade into each other.
// The kinds and the values that go with them (the cliff's top, the beach's width, the bank's
// height, the waves) are found at the coast's cells, averaged along the coast over about 12 m and
// carried out from it to SPREAD m, so a point's values are its nearest coast's.
//
// The grid covers the land lattice (`COAST_CELL` cells, cell ( i, j ) centred on
// ( -LAND.half + ( i + 0.5 ) COAST_CELL, likewise z )). It is built once per world from the land
// alone and the seed, in exact arithmetic (+ - * /, square roots, floor; noise and hashes from
// render/data.ts), and every reader samples it by world index (`sampleCoast`), so every chunk reads
// the same bits at a point.

import { Field2D } from './Field2D.ts';
import { fbm2, hash3i, smoothstep } from '../../render/data.ts';
import { LAND, LAND_N, type LandLattice, turn } from './LandLattice.ts';
import { mid, stream } from './IslandShape.ts';
import { SWELL_HEADING } from '../look/Swell.ts';

export const COAST_CELL = 2;
const PER = COAST_CELL / LAND.cell; // lattice cells per coast cell along a side
/** The coast grid's cells along a side. */
export const COAST_N = LAND_N / PER;
// the open water a ray reads toward the swell (m), and its step
const FETCH = 240, RAY_STEP = 2;
// how far the coast's values are carried from it (m)
const SPREAD = 64;
// how much of the island's median convexity is taken from each coast point's
const MEDIAN_SHARE = 1;

// The channels per cell.
export const COAST = { cliff: 0, beach: 1, bank: 2, cliffTop: 3, beachWidth: 4, bankHeight: 5, waves: 6, convexity: 7 } as const;
export const COAST_CHANNELS = 8;

/** The coast field: COAST_CHANNELS floats per cell, rows of COAST_N cells. */
export interface CoastField { data: Float32Array }

/** One point's coast: the kinds' weights (summing to 1) and their values. */
export interface CoastSample {
	cliff: number; beach: number; bank: number;
	cliffTop: number; // the cliff's top above the sea (m)
	beachWidth: number; // from the waterline to the foot of the dune ridge (m)
	bankHeight: number; // the grass bank's earth step (m)
	waves: number; // 0 sheltered .. 1 open to the swell
	convexity: number;
}

/** The world's draws the coast reads: the swell's direction (toward where it comes from) and the
 * rock's overall hardness. */
export interface CoastDraw { swell: [ number, number ]; hardness: number; seed: number }

export function drawCoast( seed: number ): CoastDraw {

	const rng = stream( seed, 2 );
	// (the stream's first draw is left unread, so each seed's hardness is the one it drew)
	rng();
	return { swell: turn( SWELL_HEADING / 360 ), hardness: mid( rng, - 0.25, 0.25 ), seed };

}

/** A coast sample to fill. */
export const coastSample = (): CoastSample => ( { cliff: 0, beach: 0, bank: 1, cliffTop: 2, beachWidth: 10, bankHeight: 0.5, waves: 0, convexity: 0 } );

/** The coast at ( x, z ), bilinear by world index (the edge continued), into `out`. */
export function sampleCoast( field: CoastField, x: number, z: number, out: CoastSample ): CoastSample {

	const fx = ( x + LAND.half ) / COAST_CELL - 0.5, fz = ( z + LAND.half ) / COAST_CELL - 0.5;
	let i = Math.floor( fx ), j = Math.floor( fz ), tx = fx - i, tz = fz - j;
	if ( i < 0 ) { i = 0; tx = 0; } else if ( i > COAST_N - 2 ) { i = COAST_N - 2; tx = 1; }
	if ( j < 0 ) { j = 0; tz = 0; } else if ( j > COAST_N - 2 ) { j = COAST_N - 2; tz = 1; }
	const d = field.data, a = ( j * COAST_N + i ) * COAST_CHANNELS, b = a + COAST_CHANNELS, c = a + COAST_N * COAST_CHANNELS, e = c + COAST_CHANNELS;
	const w00 = ( 1 - tx ) * ( 1 - tz ), w10 = tx * ( 1 - tz ), w01 = ( 1 - tx ) * tz, w11 = tx * tz;
	const at = ( k: number ) => d[ a + k ] * w00 + d[ b + k ] * w10 + d[ c + k ] * w01 + d[ e + k ] * w11;
	out.cliff = at( 0 ); out.beach = at( 1 ); out.bank = at( 2 );
	out.cliffTop = at( 3 ); out.beachWidth = at( 4 ); out.bankHeight = at( 5 ); out.waves = at( 6 ); out.convexity = at( 7 );
	return out;

}

// ------------------------------------------------------------------ the rules

/** The kinds' weights at a coast point from its convexity, waves (0 .. 1) and hardness (0 .. 1),
 * with the share of the tall, the middle and the low cliff, into `out` (7 numbers: cliff, beach,
 * bank, tall, middle, low, the bay's strength). */
export function kindsOf( convexity: number, waves: number, hardness: number, out: number[] ): number[] {

	const convex = smoothstep( 0.008, 0.04, convexity ), concave = smoothstep( 0.008, 0.04, - convexity );
	const straight = 1 - convex - concave;
	const high = smoothstep( 0.3, 0.55, waves ), low = 1 - high;
	const hard = smoothstep( 0.42, 0.58, hardness ), soft = 1 - hard;
	const tall = convex * high * hard; // convex, exposed, hard: the cliff
	const middle = straight * high * hard; // straight, exposed, hard (the rules' gap): a cliff of middle height
	const lowCliff = convex * low * hard + convex * high * soft; // convex and sheltered on hard rock; exposed on soft (the gap)
	const beach = concave + straight * high * soft;
	const bank = straight * low + convex * low * soft;
	// the kinds sharpened (each weight to the fourth power, normalised), so a coast is mostly one
	// kind and the kinds grade into each other along the coast rather than mix everywhere
	const cliff = tall + middle + lowCliff;
	const c2 = cliff * cliff, b2 = beach * beach, k2 = bank * bank, c4 = c2 * c2, b4 = b2 * b2, k4 = k2 * k2, sum = c4 + b4 + k4;
	out[ 0 ] = c4 / sum; out[ 1 ] = b4 / sum; out[ 2 ] = k4 / sum;
	out[ 3 ] = tall; out[ 4 ] = middle; out[ 5 ] = lowCliff; out[ 6 ] = smoothstep( 0.01, 0.08, - convexity );
	return out;

}

// the cliff's top (m above the sea) by its kind, from a slow noise along the coast (0 .. 1)
const CLIFF_TOP = { tall: [ 2.9, 4 ], middle: [ 2.5, 3.1 ], low: [ 2.1, 2.4 ] } as const;
// the beach's width (m): a straight beach's, a bay head's (with the along-coast noise's 15 % either
// way, at most 18.4 m, so the beach's band, Heights.ts `bandWidth`, stays inside LAND_REACH)
const BEACH_WIDTH = [ 7, 16 ] as const;
const BANK_HEIGHT = [ 0.3, 0.8 ] as const;

// ------------------------------------------------------------------ the field

// A box blur of half width r cells over a grid, outside the grid 0, in place (rows then columns).
function boxBlur( v: Float64Array, n: number, r: number ): void {

	const line = new Float64Array( n ), w = 2 * r + 1;
	for ( let pass = 0; pass < 2; pass ++ ) {

		const stride = pass === 0 ? 1 : n, step = pass === 0 ? n : 1;
		for ( let l = 0; l < n; l ++ ) {

			const o = l * step;
			let s = 0;
			for ( let k = 0; k <= r && k < n; k ++ ) s += v[ o + k * stride ];
			for ( let k = 0; k < n; k ++ ) {

				line[ k ] = s / w;
				if ( k + r + 1 < n ) s += v[ o + ( k + r + 1 ) * stride ];
				if ( k - r >= 0 ) s -= v[ o + ( k - r ) * stride ];

			}
			for ( let k = 0; k < n; k ++ ) v[ o + k * stride ] = line[ k ];

		}

	}

}

/** The coast field of a land: the kinds and their values at the coast, carried out to SPREAD m.
 * `fine` is the land lattice's own signed distance over the whole lattice (computed if not given). */
export function buildCoastField( land: LandLattice, draw: CoastDraw, fine: Field2D = land.signedDistance( { i0: 0, j0: 0, i1: LAND_N, j1: LAND_N } ) ): CoastField {

	const n = COAST_N, H = LAND.half, C = COAST_CELL;
	const cx = ( i: number ) => - H + ( i + 0.5 ) * C;
	// the land's share of each cell
	const frac = new Float64Array( n * n );
	const w = land.cells();
	for ( let j = w.j0; j < w.j1; j ++ ) for ( let i = w.i0; i < w.i1; i ++ ) if ( land.has( i, j ) ) frac[ Math.floor( j / PER ) * n + Math.floor( i / PER ) ] += 1 / ( PER * PER );
	const mask = new Field2D( - H, - H, n, n, C );
	for ( let k = 0; k < n * n; k ++ ) mask.data[ k ] = frac[ k ] >= 0.5 ? - 1 : 1;
	const dist = mask.signedDistance().data;
	const inside = ( i: number, j: number ) => i >= 0 && j >= 0 && i < n && j < n && frac[ j * n + i ] >= 0.5;

	// convexity at two radii (12 m, 30 m: half widths of 3 and 7 cells, blurred twice), and the
	// seaward normal from the smaller
	const m1 = frac.slice(), m2 = frac.slice();
	boxBlur( m1, n, 5 ); boxBlur( m1, n, 5 );
	boxBlur( m2, n, 10 ); boxBlur( m2, n, 10 );

	// the swell's rays: within 60 degrees of its direction, cosine weighted
	const rays: [ number, number, number ][] = [];
	for ( let k = - 4; k <= 4; k ++ ) {

		const a = k / 4 / 6, [ c, s ] = turn( a ), [ ux, uz ] = draw.swell;
		const [ wc ] = turn( a );
		rays.push( [ ux * c - uz * s, ux * s + uz * c, wc ] );

	}
	const rayWeight = rays.reduce( ( t, r ) => t + r[ 2 ], 0 );
	const { seed } = draw, ho = hash3i( seed, 5, 23 ) * 512, no = hash3i( seed, 6, 29 ) * 512;

	// the inputs at the coast's cells (within 2 m of it)
	const cells: number[] = [], conv: number[] = [], wave: number[] = [];
	for ( let j = 1; j < n - 1; j ++ ) for ( let i = 1; i < n - 1; i ++ ) {

		const k = j * n + i;
		if ( Math.abs( dist[ k ] ) > 2 ) continue;
		const x = cx( i ), z = cx( j ), d0 = fine.sample( x, z );
		// the land's share round the coast's point nearest the cell, from the cell's own: the share
		// falls seaward by its gradient, and a cell 1 m off the coast reads a share as far from a half
		// as a real bay or headland does
		const g1x = m1[ k - 1 ] - m1[ k + 1 ], g1z = m1[ k - n ] - m1[ k + n ], g1 = Math.sqrt( g1x * g1x + g1z * g1z ) / ( 2 * C );
		const g2x = m2[ k - 1 ] - m2[ k + 1 ], g2z = m2[ k - n ] - m2[ k + n ], g2 = Math.sqrt( g2x * g2x + g2z * g2z ) / ( 2 * C );
		const convexity = 0.55 * ( 0.5 - m1[ k ] - g1 * d0 ) + 0.45 * ( 0.5 - m2[ k ] - g2 * d0 );
		let gx = g1x, gz = g1z;
		const gl = Math.sqrt( gx * gx + gz * gz );
		if ( gl > 1e-9 ) { gx /= gl; gz /= gl; }
		// the open water toward the swell from just off the coast
		let open = 0;
		for ( const [ rx, rz, rw ] of rays ) {

			let t = 0;
			const x0 = x + gx * 3, z0 = z + gz * 3;
			for ( ; t < FETCH; t += RAY_STEP ) {

				const px = x0 + rx * t, pz = z0 + rz * t;
				if ( inside( Math.floor( ( px + H ) / C ), Math.floor( ( pz + H ) / C ) ) ) break;

			}
			open += rw * Math.min( t, FETCH ) / FETCH;

		}
		cells.push( k ); conv.push( convexity ); wave.push( open / rayWeight );

	}
	// A whole island's coast bends outward: its convexity is read against the island's own median
	// (by MEDIAN_SHARE), so a bay is a bay on any island, not only on a long straight one.
	const sorted = conv.slice().sort( ( p, q ) => p - q );
	const median = sorted.length ? sorted[ ( sorted.length - 1 ) >> 1 ] : 0;

	// the kinds and their values at the coast's cells
	const num = new Float64Array( n * n * COAST_CHANNELS ), den = new Float64Array( n * n );
	const kinds: number[] = [];
	for ( let q = 0; q < cells.length; q ++ ) {

		const k = cells[ q ], i = k % n, j = ( k - i ) / n, x = cx( i ), z = cx( j );
		const convexity = conv[ q ] - MEDIAN_SHARE * median, waves = wave[ q ];
		const hardness = 0.5 + draw.hardness + 1.6 * fbm2( x / 90 + ho, z / 90 - ho, 3 );
		kindsOf( convexity, waves, hardness, kinds );
		const along = 0.5 + 1.6 * fbm2( x / 35 + no, z / 35 - no, 2 ); // about 0 .. 1 along the coast
		const a = Math.min( 1, Math.max( 0, along ) ), cliff = kinds[ 3 ] + kinds[ 4 ] + kinds[ 5 ];
		const T = CLIFF_TOP;
		const top = cliff > 1e-6
			? ( kinds[ 3 ] * ( T.tall[ 0 ] + a * ( T.tall[ 1 ] - T.tall[ 0 ] ) ) + kinds[ 4 ] * ( T.middle[ 0 ] + a * ( T.middle[ 1 ] - T.middle[ 0 ] ) )
				+ kinds[ 5 ] * ( T.low[ 0 ] + a * ( T.low[ 1 ] - T.low[ 0 ] ) ) ) / cliff
			: T.low[ 0 ];
		const width = ( BEACH_WIDTH[ 0 ] + kinds[ 6 ] * ( BEACH_WIDTH[ 1 ] - BEACH_WIDTH[ 0 ] ) ) * ( 0.85 + 0.3 * a );
		const bank = BANK_HEIGHT[ 0 ] + ( 1 - a ) * ( BANK_HEIGHT[ 1 ] - BANK_HEIGHT[ 0 ] );
		const o = k * COAST_CHANNELS;
		num[ o ] = kinds[ 0 ]; num[ o + 1 ] = kinds[ 1 ]; num[ o + 2 ] = kinds[ 2 ];
		num[ o + 3 ] = top; num[ o + 4 ] = width; num[ o + 5 ] = bank; num[ o + 6 ] = waves; num[ o + 7 ] = convexity;
		den[ k ] = 1;

	}

	// averaged along the coast (normalised convolution: half width 3 cells, twice)
	const channel = new Float64Array( n * n );
	const smooth = new Float64Array( n * n * COAST_CHANNELS );
	const weight = den.slice();
	boxBlur( weight, n, 3 ); boxBlur( weight, n, 3 );
	for ( let c = 0; c < COAST_CHANNELS; c ++ ) {

		for ( let k = 0; k < n * n; k ++ ) channel[ k ] = num[ k * COAST_CHANNELS + c ];
		boxBlur( channel, n, 3 ); boxBlur( channel, n, 3 );
		for ( let k = 0; k < n * n; k ++ ) smooth[ k * COAST_CHANNELS + c ] = weight[ k ] > 1e-4 ? channel[ k ] / weight[ k ] : 0;

	}

	// carried out from the coast ring by ring: a cell takes the mean of its defined neighbours
	const known = new Uint8Array( n * n );
	for ( let k = 0; k < n * n; k ++ ) known[ k ] = weight[ k ] > 1e-4 ? 1 : 0;
	for ( let ring = 0; ring < SPREAD / C; ring ++ ) {

		const next: number[] = [];
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			const k = j * n + i;
			if ( known[ k ] ) continue;
			let count = 0;
			for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) {

				const ii = i + di, jj = j + dj;
				if ( ii >= 0 && jj >= 0 && ii < n && jj < n && known[ jj * n + ii ] === 1 ) count ++;

			}
			if ( count > 0 ) next.push( k );

		}
		if ( next.length === 0 ) break;
		for ( const k of next ) {

			const i = k % n, j = ( k - i ) / n;
			let count = 0;
			for ( let c = 0; c < COAST_CHANNELS; c ++ ) channel[ c ] = 0;
			for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) {

				const ii = i + di, jj = j + dj;
				if ( ii < 0 || jj < 0 || ii >= n || jj >= n || known[ jj * n + ii ] !== 1 ) continue;
				count ++;
				for ( let c = 0; c < COAST_CHANNELS; c ++ ) channel[ c ] += smooth[ ( jj * n + ii ) * COAST_CHANNELS + c ];

			}
			for ( let c = 0; c < COAST_CHANNELS; c ++ ) smooth[ k * COAST_CHANNELS + c ] = channel[ c ] / count;

		}
		for ( const k of next ) known[ k ] = 1;

	}
	const data = new Float32Array( n * n * COAST_CHANNELS );
	const fallback = coastSample();
	for ( let k = 0; k < n * n; k ++ ) {

		const o = k * COAST_CHANNELS;
		if ( known[ k ] ) for ( let c = 0; c < COAST_CHANNELS; c ++ ) data[ o + c ] = smooth[ o + c ];
		else {

			data[ o ] = fallback.cliff; data[ o + 1 ] = fallback.beach; data[ o + 2 ] = fallback.bank;
			data[ o + 3 ] = fallback.cliffTop; data[ o + 4 ] = fallback.beachWidth; data[ o + 5 ] = fallback.bankHeight;

		}

	}
	return { data };

}
