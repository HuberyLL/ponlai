// The ground of a small made-up world, from a height at every place: the tiles that a cooked world has on the disk
// ( land/format.ts ), each made when it is asked for, and the maps of all of it seen from above.
//
// Each level has the same number of tiles round the middle, so that the ground is fine there and coarse far out. A tile that is
// level all over has only as many quads as its quarters ask for.
import { ACROSS, BEFORE, bytesOf, cellOf, HEM, MAP, sideOf, STEPS, TALL, type Tile, TOP, VERTEX } from '../land/format.ts';
import type { Read } from '../land/Tiles.ts';

/** How high the ground lies at a place, metres. */
export type High = ( x: number, z: number ) => number;
/** how wide a small world is, metres: as wide as a cooked one, so that all that goes by the distance is as it is there */
export const SIZE = 8192;
/** so many tiles each way from the middle has every level */
const AROUND = SIZE / 2 / sideOf( TOP );
/** what the ground is at a corner: its rock pale, no bed of it unlike another, all of it loose where it is not steep, and dry */
const WHAT = 51 + 128 * 256 + 255 * 65536;
/** between the places at which the maps ask how high it lies, metres, where they need no finer */
const COARSE = 16;

const byte = ( v: number ): number => Math.round( 255 * Math.min( 1, Math.max( 0, v ) ) );

/** One tile: a grid of `STEPS` each way, or of two where it is level; each corner with the one of the coarser ground that it goes over into; and a hem round its edge. */
function tileOf( level: number, i: number, j: number, high: High ): { tile: Tile; bytes: ArrayBuffer } {

	// ( one place more all round, for the way it faces at its edge )
	const side = sideOf( level ), cell = cellOf( level ), x0 = i * side - SIZE / 2, z0 = j * side - SIZE / 2, row = STEPS + 3, heights = new Float32Array( row * row );
	let low = Infinity, most = - Infinity;
	for ( let v = 0; v < row; v ++ ) for ( let u = 0; u < row; u ++ ) { const y = heights[ v * row + u ] = high( x0 + ( u - 1 ) * cell, z0 + ( v - 1 ) * cell ); low = Math.min( low, y ); most = Math.max( most, y ); }
	const flat = most - low < 1e-4, n = flat ? 2 : STEPS, apart = STEPS / n, own = ( n + 1 ) ** 2, hem = 4 * n, vertices = own + hem, quads = n * n + hem;
	const step = side / ACROSS, tall = TALL * step, base = Math.floor( ( low - 3 * cell ) / tall ) * tall, bytes = new ArrayBuffer( bytesOf( { vertices, quads } ) ), out = new Uint32Array( bytes, 0, vertices * VERTEX ), faces = new Uint16Array( bytes, vertices * VERTEX * 4 );
	const put = ( to: number, u: number, v: number, down: number ): void => {

		// ( a grid's corner goes over into the last one before it that the coarser grid has too )
		[ [ u, v ], flat ? [ u, v ] : [ u - u % 2, v - v % 2 ] ].forEach( ( [ a, b ], k ) => {

			const x = x0 + a * apart * cell, z = z0 + b * apart * cell, h = ( b * apart + 1 ) * row + a * apart + 1, nx = ( heights[ h - 1 ] - heights[ h + 1 ] ) / ( 2 * cell ), nz = ( heights[ h - row ] - heights[ h + row ] ) / ( 2 * cell ), long = Math.hypot( nx, 1, nz ), l = Math.abs( nx ) + 1 + Math.abs( nz ), o = to * VERTEX + k * 3;
			const across = ( at: number, from: number ): number => Math.round( ( at - from ) / step ) + BEFORE;
			out[ o ] = across( x - nx / long * down, x0 ) + Math.round( ( heights[ h ] - down / long - base ) / tall ) * 65536;
			out[ o + 1 ] = across( z - nz / long * down, z0 ) + byte( nx / l * 0.5 + 0.5 ) * 65536 + byte( nz / l * 0.5 + 0.5 ) * 16777216;
			out[ o + 2 ] = WHAT;

		} );

	};
	for ( let v = 0; v <= n; v ++ ) for ( let u = 0; u <= n; u ++ ) put( v * ( n + 1 ) + u, u, v, 0 );
	// ( round the edge, against the clock as seen from above, and under each of its corners one of the hem )
	const round = Array.from( { length: hem }, ( _, k ) => { const s = k % n; return [ [ 0, s ], [ s, n ], [ n, n - s ], [ n - s, 0 ] ][ Math.floor( k / n ) ]; } );
	round.forEach( ( [ u, v ], k ) => put( own + k, u, v, HEM * cell ) );
	const half = n / 2, quarters: number[] = [];
	let to = 0;
	for ( let q = 0; q < 4; q ++ ) {

		const from = to, u0 = q % 2 * half, v0 = Math.floor( q / 2 ) * half, inside = ( u: number, v: number ): boolean => u >= u0 && u < u0 + half && v >= v0 && v < v0 + half;
		for ( let v = v0; v < v0 + half; v ++ ) for ( let u = u0; u < u0 + half; u ++ ) { const a = v * ( n + 1 ) + u; faces.set( [ a, a + n + 1, a + n + 2, a + 1 ], to ); to += 4; }
		round.forEach( ( [ u, v ], k ) => {

			const next = ( k + 1 ) % hem, [ s, t ] = round[ next ];
			if ( ! inside( Math.min( u, s, n - 1 ), Math.min( v, t, n - 1 ) ) ) return;
			faces.set( [ t * ( n + 1 ) + s, v * ( n + 1 ) + u, own + k, own + next ], to );
			to += 4;

		} );
		quarters.push( ( to - from ) / 4 );

	}
	return { tile: { level, i, j, at: 0, vertices, quads, base, low: low - HEM * cell, high: most, error: 0, quarters, firsts: [ 0, 0, 0, 0 ] }, bytes };

}

/** The tiles round the middle, and who hands out what each holds. */
export function tilesOf( high: High ): { list: Tile[]; read: Read } {

	const list: Tile[] = [], bytes: ArrayBuffer[] = [];
	for ( let level = TOP; level >= 0; level -- ) {

		const middle = SIZE / 2 / sideOf( level );
		for ( let j = middle - AROUND; j < middle + AROUND; j ++ ) for ( let i = middle - AROUND; i < middle + AROUND; i ++ ) { const one = tileOf( level, i, j, high ); list.push( { ...one.tile, at: bytes.length } ); bytes.push( one.bytes ); }

	}
	// ( where a tile lies is here its number )
	return { list, read: ( { at } ) => Promise.resolve( bytes[ at ] ) };

}

/** How high all of it lies, and that it is open to the sky, without a wood and hardly damp. Nearer to the middle than `reach` it is asked at every place. */
export function mapsOf( high: High, reach: number ): { height: Float32Array; above: Uint8Array } {

	const height = new Float32Array( MAP * MAP ), cell = SIZE / MAP, many = COARSE / cell, side = MAP / many + 1, rough = new Float32Array( side * side ), at = ( k: number ): number => ( k + 0.5 ) * cell - SIZE / 2;
	for ( let j = 0; j < side; j ++ ) for ( let i = 0; i < side; i ++ ) rough[ j * side + i ] = high( at( i * many ), at( j * many ) );
	for ( let j = 0; j < MAP; j ++ ) for ( let i = 0; i < MAP; i ++ ) {

		if ( Math.abs( at( i ) ) < reach && Math.abs( at( j ) ) < reach ) { height[ j * MAP + i ] = high( at( i ), at( j ) ); continue; }
		const a = Math.floor( i / many ), b = Math.floor( j / many ), u = i / many - a, v = j / many - b, k = b * side + a;
		height[ j * MAP + i ] = ( rough[ k ] * ( 1 - u ) + rough[ k + 1 ] * u ) * ( 1 - v ) + ( rough[ k + side ] * ( 1 - u ) + rough[ k + side + 1 ] * u ) * v;

	}
	return { height, above: new Uint8Array( Uint32Array.from( { length: MAP * MAP }, () => 255 + 70 * 65536 + 255 * 16777216 ).buffer ) };

}
