// A piece of land measured once, for the graphics card to draw a map from (ui.wgsl `terrain`): how
// high it stands, which way it falls and how well the player knows it, on a grid; and where trees are.
//
// Everything a map shows of the ground comes from here, so a map costs the same for any land, and
// moving over it costs nothing but where it lies.
import type { Land } from './Say.ts';

/** places across: finer than this a map is never looked at */
const ACROSS = 768;
export interface Survey { wide: number; high: number; /** height, its slope to the right and down, how well known: half floats */ ground: Uint16Array<ArrayBuffer>; wood: Uint8Array<ArrayBuffer>; /** its highest place, metres */ top: number }

const real = new Float32Array( 1 ), bits = new Uint32Array( real.buffer );
/** a number in half the room */
function half( v: number ): number {

	real[ 0 ] = v;
	const [ b ] = bits, sign = b >>> 16 & 0x8000, e = ( b >>> 23 & 255 ) - 112;
	return e <= 0 ? sign : e >= 31 ? sign | 0x7bff : sign | e << 10 | b >>> 13 & 1023;

}

const surveys = new WeakMap<Land, Survey>();
export function survey( land: Land ): Survey {

	const done = surveys.get( land );
	if ( done ) return done;
	const wide = ACROSS, step = land.wide / wide, high = Math.max( 2, Math.round( land.high / step ) ), h = new Float32Array( wide * high ), ground = new Uint16Array( wide * high * 4 ), wood = new Uint8Array( wide * high );
	let top = 0;
	for ( let j = 0, o = 0; j < high; j ++ ) for ( let i = 0; i < wide; i ++, o ++ ) {

		const x = ( i + 0.5 ) * step, y = ( j + 0.5 ) * step;
		top = Math.max( top, h[ o ] = land.ground( x, y ) );
		wood[ o ] = 255 * Math.min( 1, Math.max( 0, land.wood?.( x, y ) ?? 0 ) );
		ground[ o * 4 + 3 ] = half( land.known?.( x, y ) ?? 1 );

	}
	for ( let j = 0, o = 0; j < high; j ++ ) for ( let i = 0; i < wide; i ++, o ++ ) {

		const l = i > 0 ? 1 : 0, r = i < wide - 1 ? 1 : 0, u = j > 0 ? wide : 0, d = j < high - 1 ? wide : 0;
		ground[ o * 4 ] = half( h[ o ] );
		ground[ o * 4 + 1 ] = half( ( h[ o + r ] - h[ o - l ] ) / ( ( l + r ) * step ) );
		ground[ o * 4 + 2 ] = half( ( h[ o + d ] - h[ o - u ] ) / ( ( u + d ) / wide * step ) );

	}
	const made = { wide, high, ground, wood, top };
	surveys.set( land, made );
	return made;

}
