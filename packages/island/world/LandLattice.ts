// The island's land: a bit lattice, and the starting island a world seed floods onto it.
//
// The island's land: a bit lattice (`LandLattice`, 0.25 m cells over +-96 m, saved with `toBytes`)
// and the one island a world seed makes on it (`startingLand`), generated once when the world
// loads (docs/design/game-design.md, "The island"). Worker-safe (no three).
//
// The land follows a fixed hidden relief, a warped fractal sum (coastlines as the level sets of a
// fractal surface after Mandelbrot, *The Fractal Geometry of Nature*, 1982; islands shaped from
// noise as in Amit Patel's *Making maps with noise* (Red Blob Games); the domain warp after Inigo
// Quilez's *Domain warping*). The island is a priority flood over the sea from the world's centre
// (invasion percolation after Wilkinson and Willemsen, *Invasion percolation: a new form of
// percolation theory*, J. Phys. A 16, 1983; the flood's queue as in Barnes, Lehman and Mulla,
// *Priority-Flood*, Computers & Geosciences 62, 2014): the front climbs the relief, held compact by
// its distance from the centre, so it stops on a contour of the relief and the coast is a natural
// one. The flood is rounded (a morphological close, then open), kept to the component of its
// deepest point, and its lakes filled.
//
// Exact arithmetic only (+ - * /, square roots, floor; no library transcendentals), so a seed
// makes the same island in every engine: directions come from polynomials (`turn`) and the flood's
// ties break by cell index. `LAND` holds every parameter.

import { Field2D, roundCorners } from './Field2D.ts';
import { fbm2, hash3i, mulberry32 } from '../../render/data.ts';

export const LAND = {
	cell: 0.25, // the land lattice's cell (m)
	half: 96, // its half extent (m)
	// the hidden relief (m): a warped fractal sum, a broad low octave and a gentle dome toward the
	// world's centre
	warpAmp: 5, warpFreq: 0.03,
	noiseAmp: 28, noiseFreq: 0.025, noiseOctaves: 5,
	lowAmp: 12, lowFreq: 0.008,
	dome: 0.35, // m per m from the centre
	// the flood's priority is the relief less pull times the elliptic distance from the centre
	area: 1000, // m^2
	pull: 1.2, // about the relief's slope: the flood follows its contours into headlands and bays
	aspect: [ 1, 1.4 ], // the island is up to this much longer along its axis than across it
	close: 4, open: 3, // no inlet narrower than about 8 m, no neck narrower than about 6 m
	// windows (m): the flood's reach from the centre, and how far beyond the flood the rounding may
	// change the land
	floodReach: 48, settleReach: 8,
} as const;

const CELL = LAND.cell;
const N = Math.round( 2 * LAND.half / CELL ); // 768
const X0 = - LAND.half;
const ROW_WORDS = N / 32;
const WORDS = N * ROW_WORDS;

// cells [ i0, i1 ) x [ j0, j1 ) of the lattice
export interface Window { i0: number; j0: number; i1: number; j1: number }
export interface Box { xMin: number; zMin: number; xMax: number; zMax: number }

const centre = ( i: number ) => X0 + ( i + 0.5 ) * CELL;

function clip( w: Window ): Window {

	return { i0: Math.max( 0, w.i0 ), j0: Math.max( 0, w.j0 ), i1: Math.min( N, w.i1 ), j1: Math.min( N, w.j1 ) };

}

const pad = ( w: Window, n: number ): Window => clip( { i0: w.i0 - n, j0: w.j0 - n, i1: w.i1 + n, j1: w.j1 + n } );

export class LandLattice {

	words: Uint32Array;

	constructor( words = new Uint32Array( WORDS ) ) {

		this.words = words;

	}

	has( i: number, j: number ): boolean {

		const k = j * N + i;
		return ( ( this.words[ k >>> 5 ] >>> ( k & 31 ) ) & 1 ) === 1;

	}

	set( i: number, j: number ): void {

		const k = j * N + i;
		this.words[ k >>> 5 ] |= 1 << ( k & 31 );

	}

	inside( x: number, z: number ): boolean {

		const i = Math.floor( ( x - X0 ) / CELL ), j = Math.floor( ( z - X0 ) / CELL );
		return i >= 0 && j >= 0 && i < N && j < N && this.has( i, j );

	}

	// the land's signed distance (m, negative inside) over a window, by Field2D's exact EDT
	signedDistance( w: Window ): Field2D {

		const nx = w.i1 - w.i0, nz = w.j1 - w.j0;
		const f = new Field2D( X0 + w.i0 * CELL, X0 + w.j0 * CELL, nx, nz, CELL );
		for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) f.data[ j * nx + i ] = this.has( w.i0 + i, w.j0 + j ) ? - 1 : 1;
		return f.signedDistance();

	}

	// the window of the land's cells
	cells(): Window {

		let i0 = N, j0 = N, i1 = 0, j1 = 0;
		for ( let j = 0; j < N; j ++ ) for ( let q = 0; q < ROW_WORDS; q ++ ) {

			const v = this.words[ j * ROW_WORDS + q ];
			if ( v === 0 ) continue;
			j0 = Math.min( j0, j ); j1 = j + 1;
			i0 = Math.min( i0, q * 32 + 31 - Math.clz32( v & - v ) );
			i1 = Math.max( i1, q * 32 + 32 - Math.clz32( v ) );

		}

		return { i0, j0, i1, j1 };

	}

	bounds(): Box {

		const w = this.cells();
		return { xMin: X0 + w.i0 * CELL, zMin: X0 + w.j0 * CELL, xMax: X0 + w.i1 * CELL, zMax: X0 + w.j1 * CELL };

	}

	toBytes(): Uint8Array {

		return new Uint8Array( this.words.buffer.slice( this.words.byteOffset, this.words.byteOffset + WORDS * 4 ) );

	}

	static fromBytes( bytes: Uint8Array ): LandLattice {

		return new LandLattice( new Uint32Array( bytes.slice( 0, WORDS * 4 ).buffer ) );

	}

}

// The hidden relief (m) of a world seed: land comes where the flood climbs it.
export function relief( seed: number ): ( x: number, z: number ) => number {

	const G = LAND;
	const ox = hash3i( seed, 1, 11 ) * 160, oz = hash3i( seed, 2, 13 ) * 160;
	return ( x, z ) => {

		const f = G.warpFreq;
		const ux = x + fbm2( x * f + ox + 3.1, z * f + oz - 1.7, 3 ) * G.warpAmp * 2;
		const uz = z + fbm2( x * f + ox - 5.3, z * f + oz + 8.9, 3 ) * G.warpAmp * 2;
		return fbm2( ux * G.noiseFreq + ox + 0.37, uz * G.noiseFreq + oz + 4.1, G.noiseOctaves ) * 2 * G.noiseAmp
			+ fbm2( ux * G.lowFreq + ox - 7.7, uz * G.lowFreq + oz + 2.2, 2 ) * 2 * G.lowAmp
			- G.dome * Math.sqrt( x * x + z * z );

	};

}

// A unit vector t turns anticlockwise from +x (toward +z): the quarter turn's Taylor series to the
// 13th and 14th powers (within 1e-11), normalised, then turned by whole quarters.
function turn( t: number ): [ number, number ] {

	t -= Math.floor( t );
	const q = Math.floor( t * 4 ), a = ( t * 4 - q ) * ( Math.PI / 2 ), a2 = a * a;
	let s = a * ( 1 - a2 / 6 * ( 1 - a2 / 20 * ( 1 - a2 / 42 * ( 1 - a2 / 72 * ( 1 - a2 / 110 * ( 1 - a2 / 156 ) ) ) ) ) );
	let c = 1 - a2 / 2 * ( 1 - a2 / 12 * ( 1 - a2 / 30 * ( 1 - a2 / 56 * ( 1 - a2 / 90 * ( 1 - a2 / 132 * ( 1 - a2 / 182 ) ) ) ) ) );
	const l = Math.sqrt( s * s + c * c );
	s /= l; c /= l;
	return q === 0 ? [ c, s ] : q === 1 ? [ - s, c ] : q === 2 ? [ - c, - s ] : [ s, - c ];

}

const lerp = ( r: readonly [ number, number ], t: number ) => r[ 0 ] + t * ( r[ 1 ] - r[ 0 ] );

// A max-heap of cells by priority; equal priorities pop the lower cell index first, so the flood
// does not depend on the order cells were queued in.
class Heap {

	k: number[] = [];
	p: number[] = [];

	before( p: number, k: number, q: number, l: number ): boolean {

		return p > q || ( p === q && k < l );

	}

	push( k: number, p: number ): void {

		const K = this.k, P = this.p;
		let i = K.length;
		K.push( k ); P.push( p );
		while ( i > 0 ) {

			const j = ( i - 1 ) >> 1;
			if ( ! this.before( p, k, P[ j ], K[ j ] ) ) break;
			K[ i ] = K[ j ]; P[ i ] = P[ j ]; i = j;

		}

		K[ i ] = k; P[ i ] = p;

	}

	pop(): number {

		const K = this.k, P = this.p, top = K[ 0 ];
		const k = K.pop() as number, p = P.pop() as number;
		if ( K.length ) {

			let i = 0;
			for ( ;; ) {

				let c = 2 * i + 1;
				if ( c >= K.length ) break;
				if ( c + 1 < K.length && this.before( P[ c + 1 ], K[ c + 1 ], P[ c ], K[ c ] ) ) c ++;
				if ( ! this.before( P[ c ], K[ c ], p, k ) ) break;
				K[ i ] = K[ c ]; P[ i ] = P[ c ]; i = c;

			}

			K[ i ] = k; P[ i ] = p;

		}

		return top;

	}

}

// The flood: from the world's centre over the sea, highest priority first, until it covers `target`
// m^2; returns the lattice indices of the cells it took.
function flood( height: ( x: number, z: number ) => number, target: number, aspect: number, ax: number, az: number ): number[] {

	const i0 = Math.floor( - X0 / CELL ), j0 = Math.floor( - X0 / CELL );
	const reach = Math.ceil( LAND.floodReach / CELL );
	const w = clip( { i0: i0 - reach, j0: j0 - reach, i1: i0 + reach + 1, j1: j0 + reach + 1 } );
	const nx = w.i1 - w.i0;
	const queued = new Uint8Array( nx * ( w.j1 - w.j0 ) );
	const prio = ( i: number, j: number ) => {

		const x = centre( i ), z = centre( j );
		const u = ax * x + az * z, v = ( az * x - ax * z ) * aspect;
		return height( x, z ) - LAND.pull * Math.sqrt( u * u + v * v );

	};
	const heap = new Heap(), out: number[] = [];
	queued[ ( j0 - w.j0 ) * nx + i0 - w.i0 ] = 1;
	heap.push( j0 * N + i0, prio( i0, j0 ) );
	const need = target / ( CELL * CELL );
	while ( out.length < need && heap.k.length ) {

		const k = heap.pop(), i = k % N, j = ( k - i ) / N;
		out.push( k );
		for ( let n = 0; n < 4; n ++ ) {

			const ii = i + ( n === 0 ? 1 : n === 1 ? - 1 : 0 ), jj = j + ( n === 2 ? 1 : n === 3 ? - 1 : 0 );
			if ( ii < w.i0 || jj < w.j0 || ii >= w.i1 || jj >= w.j1 ) continue;
			const q = ( jj - w.j0 ) * nx + ii - w.i0;
			if ( queued[ q ] ) continue;
			queued[ q ] = 1;
			heap.push( jj * N + ii, prio( ii, jj ) );

		}

	}

	return out;

}

// 4-connected flood fill over a window's grid from the given cells, through cells where pass( q )
function fill( nx: number, nz: number, seeds: number[], pass: ( q: number ) => boolean ): Uint8Array {

	const seen = new Uint8Array( nx * nz ), stack: number[] = [];
	for ( const q of seeds ) if ( ! seen[ q ] ) { seen[ q ] = 1; stack.push( q ); }
	while ( stack.length ) {

		const q = stack.pop() as number, i = q % nx, j = ( q - i ) / nx;
		const next = [ i + 1 < nx ? q + 1 : - 1, i > 0 ? q - 1 : - 1, j + 1 < nz ? q + nx : - 1, j > 0 ? q - nx : - 1 ];
		for ( const r of next ) if ( r >= 0 && ! seen[ r ] && pass( r ) ) { seen[ r ] = 1; stack.push( r ); }

	}

	return seen;

}

// The land the flood makes once settled: rounded (close, then open) in a window around it, kept to
// the component of its deepest point, the lakes it closes filled.
function settle( flooded: number[] ): LandLattice {

	const G = LAND;
	let fi0 = N, fj0 = N, fi1 = 0, fj1 = 0;
	for ( const k of flooded ) {

		const i = k % N, j = ( k - i ) / N;
		fi0 = Math.min( fi0, i ); fj0 = Math.min( fj0, j ); fi1 = Math.max( fi1, i + 1 ); fj1 = Math.max( fj1, j + 1 );

	}

	const inner = pad( { i0: fi0, j0: fj0, i1: fi1, j1: fj1 }, Math.ceil( G.settleReach / CELL ) );
	// the rounding's four distance transforms read up to 2 ( close + open ) from a cell
	const outer = pad( inner, Math.ceil( 2 * ( G.close + G.open ) / CELL ) + 2 );
	const ox = outer.i1 - outer.i0, oz = outer.j1 - outer.j0;
	const union = new Field2D( X0 + outer.i0 * CELL, X0 + outer.j0 * CELL, ox, oz, CELL );
	union.data.fill( 1 );
	for ( const k of flooded ) union.data[ ( Math.floor( k / N ) - outer.j0 ) * ox + k % N - outer.i0 ] = - 1;
	const rounded = roundCorners( union.signedDistance(), G.close, G.open ).data;

	// inside the inner window: 1 land, 0 sea
	const nx = inner.i1 - inner.i0, nz = inner.j1 - inner.j0;
	const m = new Uint8Array( nx * nz );
	let deepest = - 1;
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const q = j * nx + i, r = rounded[ ( j + inner.j0 - outer.j0 ) * ox + i + inner.i0 - outer.i0 ];
		m[ q ] = r < 0 ? 1 : 0;
		if ( m[ q ] === 1 && ( deepest < 0 || r < rounded[ deepest ] ) ) deepest = ( j + inner.j0 - outer.j0 ) * ox + i + inner.i0 - outer.i0;

	}

	const kept = fill( nx, nz, [ ( Math.floor( deepest / ox ) + outer.j0 - inner.j0 ) * nx + deepest % ox + outer.i0 - inner.i0 ], ( q ) => m[ q ] > 0 );

	// lakes: sea the open sea cannot reach, over the inner window and a cell round it
	const all = pad( inner, 1 );
	const ax = all.i1 - all.i0, az = all.j1 - all.j0;
	const solid = new Uint8Array( ax * az );
	for ( let j = 0; j < az; j ++ ) for ( let i = 0; i < ax; i ++ ) {

		const ii = all.i0 + i - inner.i0, jj = all.j0 + j - inner.j0;
		solid[ j * ax + i ] = ii >= 0 && jj >= 0 && ii < nx && jj < nz && m[ jj * nx + ii ] === 1 && kept[ jj * nx + ii ] === 1 ? 1 : 0;

	}

	const border: number[] = [];
	for ( let i = 0; i < ax; i ++ ) border.push( i, ( az - 1 ) * ax + i );
	for ( let j = 0; j < az; j ++ ) border.push( j * ax, j * ax + ax - 1 );
	const sea = fill( ax, az, border.filter( ( q ) => solid[ q ] === 0 ), ( q ) => solid[ q ] === 0 );

	// the land: the kept cells and the filled lakes
	const land = new LandLattice();
	for ( let q = 0; q < ax * az; q ++ ) if ( solid[ q ] === 1 || ! sea[ q ] ) land.set( q % ax + all.i0, Math.floor( q / ax ) + all.j0 );
	return land;

}

/** The island of a world seed: a flood from the world's centre, settled. */
export function startingLand( seed: number ): LandLattice {

	const rng = mulberry32( ( hash3i( seed, 0, 101 ) * 4294967296 ) >>> 0 );
	const aspect = lerp( LAND.aspect, rng() );
	const [ ax, az ] = turn( rng() * 0.5 );
	return settle( flood( relief( seed ), LAND.area, aspect, ax, az ) );

}
