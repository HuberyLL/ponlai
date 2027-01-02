// The corners of a cooked world's tile as numbers, and a tile without the rocks that hang in the air, for whoever asks how high the land is
// without a graphics card ( Ground.ts, things/Sowing.ts ).
import { ACROSS, BEFORE, cellOf, HEM, numbered, riseOf, sideOf, type Tile, VERTEX } from '../land/format.ts';

/** by so much at least all of a rock lies over the land as the map has it, if it hangs in the air, metres */
const ADRIFT = 30;

/** A tile's corners as numbers: three to a place, from the world's middle. */
export function placesOf( t: Tile, d: Uint32Array, size: number ): Float64Array {

	const side = sideOf( t.level ), step = side / ACROSS, rise = riseOf( t ), x0 = t.i * side - size / 2, z0 = t.j * side - size / 2, out = new Float64Array( t.vertices * 3 );
	for ( let v = 0; v < t.vertices; v ++ ) {

		const o = v * VERTEX;
		out[ v * 3 ] = x0 + ( ( d[ o ] & 0xffff ) - BEFORE ) * step;
		out[ v * 3 + 1 ] = t.base + ( d[ o ] >>> 16 ) * rise;
		out[ v * 3 + 2 ] = z0 + ( ( d[ o + 1 ] & 0xffff ) - BEFORE ) * step;

	}
	return out;

}

function facing( bits: number, out: [ number, number, number ] ): void {

	let u = ( bits >>> 16 & 255 ) / 127.5 - 1, w = ( bits >>> 24 ) / 127.5 - 1;
	const y = 1 - Math.abs( u ) - Math.abs( w );
	if ( y < 0 ) { const a = ( 1 - Math.abs( w ) ) * ( u < 0 ? - 1 : 1 ); w = ( 1 - Math.abs( u ) ) * ( w < 0 ? - 1 : 1 ); u = a; }
	const l = Math.hypot( u, y, w ) || 1;
	out[ 0 ] = u / l; out[ 1 ] = y / l; out[ 2 ] = w / l;

}

/** Which corner of the ground each corner of a tile's hem hangs under, or - 1 ( land/format.ts `HEM` ). */
export function hemOf( t: Tile, at: ArrayLike<number>, d: Uint32Array, quads: ArrayLike<number> ): Int32Array {

	const out = new Int32Array( t.vertices ).fill( - 1 ), down = HEM * cellOf( t.level ), near = 0.02 * cellOf( t.level ) + 2 * riseOf( t ), step = sideOf( t.level ) / ACROSS, n: [ number, number, number ] = [ 0, 1, 0 ];
	// ( asked in the steps a tile tells places in: one that would lie past their end lies at it )
	const along = ( a: number, b: number, word: number, way: number ): boolean => Math.abs( Math.min( 65535, Math.max( 0, ( d[ a * VERTEX + word ] & 0xffff ) - way * down / step ) ) - ( d[ b * VERTEX + word ] & 0xffff ) ) * step < near;
	const hangs = ( a: number, b: number ): boolean => {

		// ( it faces as that does, and is the same ground )
		if ( d[ a * VERTEX + 1 ] >>> 16 !== d[ b * VERTEX + 1 ] >>> 16 || d[ a * VERTEX + 2 ] !== d[ b * VERTEX + 2 ] ) return false;
		facing( d[ a * VERTEX + 1 ], n );
		return Math.abs( at[ a * 3 + 1 ] - n[ 1 ] * down - at[ b * 3 + 1 ] ) < near && along( a, b, 0, n[ 0 ] ) && along( a, b, 1, n[ 2 ] );

	};
	for ( let q = 0; q < quads.length; q += 4 ) if ( hangs( quads[ q + 1 ], quads[ q + 2 ] ) && hangs( quads[ q ], quads[ q + 3 ] ) ) { out[ quads[ q + 2 ] ] = quads[ q + 1 ]; out[ quads[ q + 3 ] ] = quads[ q ]; }
	return out;

}

/** Which corners of a tile are of rocks that hang in the air, 1 each; null where none do. `land`: how high the land is there, as the map has it. */
function adriftOf( t: Tile, at: Float64Array, hem: Int32Array, quads: ArrayLike<number>, land: ( x: number, z: number ) => number ): Uint8Array | null {

	const root = Int32Array.from( { length: t.vertices }, ( _, k ) => k ), rootOf = ( k: number ): number => { while ( root[ k ] !== k ) k = root[ k ] = root[ root[ k ] ]; return k; };
	for ( let q = 0; q < quads.length; q += 4 ) for ( let e = 1; e < 4; e ++ ) { const a = rootOf( quads[ q ] ), b = rootOf( quads[ q + e ] ); if ( a !== b ) root[ Math.max( a, b ) ] = Math.min( a, b ); }
	const least = new Float32Array( t.vertices ).fill( Infinity ), out = new Uint8Array( t.vertices );
	for ( let v = 0; v < t.vertices; v ++ ) if ( hem[ v ] < 0 ) { const r = rootOf( v ); least[ r ] = Math.min( least[ r ], at[ v * 3 + 1 ] - land( at[ v * 3 ], at[ v * 3 + 2 ] ) ); }
	let any = false;
	for ( let v = 0; v < t.vertices; v ++ ) if ( least[ rootOf( v ) ] > ADRIFT ) { out[ v ] = 1; any = true; }
	return any ? out : null;

}

/** The tile as it is without the rocks that hang in the air, for whoever asks how high the land is; the same bytes where it has none. */
export function withoutAdrift( t: Tile, bytes: ArrayBuffer, size: number, land: ( x: number, z: number ) => number ): ArrayBuffer {

	const d = new Uint32Array( bytes, 0, t.vertices * VERTEX ), quads = numbered( t, new Uint16Array( bytes, t.vertices * VERTEX * 4, t.quads * 4 ) ), at = placesOf( t, d, size ), adrift = adriftOf( t, at, hemOf( t, at, d, quads ), quads, land );
	if ( ! adrift ) return bytes;
	const out = bytes.slice( 0 ), left = new Uint16Array( out, t.vertices * VERTEX * 4, t.quads * 4 );
	for ( let q = 0; q < quads.length; q += 4 ) if ( adrift[ quads[ q ] ] ) left.fill( left[ q ], q, q + 4 );
	return out;

}
