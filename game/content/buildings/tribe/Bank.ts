// Earth heaped against a wall from outside, level with its head and then down to the ground in the shape it holds by
// itself, grass on it: how a room of stone is kept warm, and what the foot of a low roof stands in.
//
// It is planned as a floor is: its corners are where it runs out, its first hole is what it lies against, any other
// is left open; its top is how high it lies there.
import { type Bundle, type Structure, type ThinSheet, type MadeVec as Vec, growBundle, growSheet } from '../../../../packages/render/making.ts';
import type { Floor } from '../../../../packages/render/building.ts';
import { noise3, smoothstep } from '../../../../packages/render/data.ts';
import { Y, jog, seenBy } from '../Laying.ts';

/** `lumps`: how uneven it lies, metres. `sown`: what grows on it, how many to a square metre. */
export interface Banked { as: 'bank'; look: ThinSheet; lumps: number; sown?: Bundle; many?: number }
/** How high it still is a share of the way out. */
export const bankAt = ( t: number ): number => 1 - smoothstep( 0.18, 1, t );

type Spot = readonly [ number, number ];
/** How far a place lies within an outline, less than 0 outside. */
function inside( ring: readonly Spot[], x: number, z: number ): number {

	let far = Infinity, is = false;
	ring.forEach( ( [ a, b ], i ) => { const [ c, d ] = ring[ ( i + 1 ) % ring.length ], u = c - a, v = d - b, t = Math.max( 0, Math.min( 1, ( ( x - a ) * u + ( z - b ) * v ) / ( u * u + v * v ) ) ); far = Math.min( far, Math.hypot( x - a - u * t, z - b - v * t ) ); if ( ( b > z ) !== ( d > z ) && x < a + u * ( z - b ) / v ) is = ! is; } );
	return is ? far : - far;

}
/** Where a line from a place outward leaves an outline. */
function leaves( ring: readonly Spot[], [ x, z ]: Spot, a: number ): number {

	const [ c, s ] = [ Math.cos( a ), Math.sin( a ) ];
	let far = 0;
	ring.forEach( ( [ p, q ], i ) => { const [ m, n ] = ring[ ( i + 1 ) % ring.length ], u = m - p, v = n - q, k = c * v - s * u; if ( Math.abs( k ) < 1e-9 ) return; const l = ( ( p - x ) * v - ( q - z ) * u ) / k, t = ( ( p - x ) * s - ( q - z ) * c ) / k; if ( l > 0 && t >= - 1e-6 && t <= 1 + 1e-6 ) far = Math.max( far, l ); } );
	return far;

}
export function banked( s: Structure, name: string, { corners, holes: [ within, ...open ], top }: Floor, { look, lumps, sown, many = 30 }: Banked ): void {

	const mid: Spot = [ within.reduce( ( a, c ) => a + c[ 0 ], 0 ) / within.length, within.reduce( ( a, c ) => a + c[ 1 ], 0 ) / within.length ], own = s.rng() * 90, n = seenBy( s, look ), away = ( a: number ) => [ leaves( within, mid, a ), leaves( corners, mid, a ) ] as const, mean = away( 0.7 ), round = Math.PI * ( mean[ 0 ] + mean[ 1 ] ), out = mean[ 1 ] - mean[ 0 ];
	const at = ( a: number, t: number ): Vec => { const [ lo, hi ] = away( a ), l = lo + ( hi - lo ) * t, x = mid[ 0 ] + l * Math.cos( a ), z = mid[ 1 ] + l * Math.sin( a ); return [ x, top * bankAt( t ) + lumps * ( noise3( x * 0.7, z * 0.7, own ) + 0.4 * noise3( x * 2.3, z * 2.3, own ) ) * Math.min( 1, 0.4 + 2 * t ) - 0.04 * smoothstep( 0.8, 1, t ), z ]; }, cut = ( x: number, z: number ) => open.reduce( ( v, ring ) => Math.max( v, inside( ring, x, z ) ), - 1 );
	s.place( s.kind( name, [ round, out ], 1, ( mesh, seed ) => growSheet( mesh, { ...n, unshut: true }, [ round, out ], ( u, v ) => at( - 2 * Math.PI * u / round, 0.5 - v / out ), seed, open.length ? ( u, v ) => { const [ x, , z ] = at( - 2 * Math.PI * u / round, 0.5 - v / out ); return cut( x, z ); } : undefined ), { ...look, unshut: true } ), [ 0, 0, 0 ], [ 1, 0, 0 ], Y );
	if ( ! sown ) return;
	const kind = s.kind( `${ name } grass`, [], 8, ( mesh, seed ) => growBundle( mesh, sown, seed ), sown );
	for ( let k = 0, all = Math.round( many * round * out ); k < all; k ++ ) {

		const a = 2 * Math.PI * s.rng(), t = 0.02 + 1.02 * Math.sqrt( s.rng() * 0.98 + 0.02 ), [ x, y, z ] = at( a, t );
		if ( cut( x, z ) > - 0.05 || noise3( x * 0.5, z * 0.5, own + 9 ) < - 0.42 ) continue;
		s.place( kind, [ x, y + 0.02, z ], [ jog( s, 0.7 ), 1, jog( s, 0.7 ) ], [ Math.cos( 6.28 * s.rng() ), 0, Math.sin( 6.28 * s.rng() ) ], { size: 0.45 + 0.6 * s.rng(), older: jog( s, 0.4 ) } );

	}

}
