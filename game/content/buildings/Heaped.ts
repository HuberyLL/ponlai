// Loose earth and sand heaped over something: how it lies follows from what is under it, how thick it was heaped and
// how steep it holds ( plan/Outfit.ts, `Mound` ). Over a round roof it is round; from there it goes down as steep as
// it can and runs out into the ground. With nothing under it, it is that ground itself: small pits, the ruts of
// wheels, and trampled places where people go in and out.
//
// A mesh carries only what is broader than a few of its own steps. Whatever is finer, a lump, a pit or the bands a
// machine printed, would come out as broken patches of light, so it fades from the form before the mesh gets too
// coarse for it, and bands ask for a mesh as fine as they need.
import type { Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import type { HeapedMound } from '../../../packages/render/building.ts';
import { growSheet, touched } from '../../../packages/render/making.ts';
import { noise3, smoothstep } from '../../../packages/render/data.ts';
import { type Look, coarseOf, keyOf, strip } from './Drawn.ts';
import { tinted } from './Wear.ts';

export interface HeapKit { look: Look; /** metres between two points near by */ fine?: number; /** how rough it lies, metres, and over what length */ rough?: readonly [ high: number, length: number ]; /** what lies open where it was dug or has slid */ fresh?: readonly [ number, number, number ]; /** small stones have fallen on it for a long time: how far one pit lies from the next, and how broad the largest is, metres */ pits?: readonly [ apart: number, largest: number ] }
const far = ( x: number, z: number, a: Readonly<Vec>, b: Readonly<Vec> ): readonly [ off: number, share: number ] => { const dx = b[ 0 ] - a[ 0 ], dz = b[ 2 ] - a[ 2 ], l = dx * dx + dz * dz, t = l < 1e-9 ? 0 : Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 2 ] ) * dz ) / l ) ); return [ Math.hypot( x - a[ 0 ] - dx * t, z - a[ 2 ] - dz * t ), t ]; };
/** How high the heap lies at a place, over nothing; below its ground where there is none of it. */
export function heapAt( { over, thick, slope, ground, open = [] }: HeapedMound, x: number, z: number ): number {

	if ( ! over.length ) return ground;
	const turn = Math.atan( slope ), sum: number[] = [];
	for ( const { from, to, radius } of over ) {

		const [ d, t ] = far( x, z, from, to ), R = radius + thick, y = from[ 1 ] + ( to[ 1 ] - from[ 1 ] ) * t, edge = R * Math.sin( turn );
		sum.push( d < edge ? y + Math.sqrt( R * R - d * d ) : y + R * Math.cos( turn ) - ( d - edge ) * slope );

	}
	// ( where two heaps meet the hollow between them fills )
	let most = sum.reduce( ( a, b ) => { const k = 1.1, h = Math.max( 0, Math.min( 1, 0.5 + ( b - a ) / 2 / k ) ); return a + ( b - a ) * h + k * h * ( 1 - h ); } );
	for ( const { from, to, radius } of open ) { const [ d ] = far( x, z, from, to ); most = Math.min( most, ground - 0.3 + Math.max( 0, d - radius ) * 2.6 ); }
	return most;

}
/** What has gone over the ground at a place: how far wheels pressed it down, and how much it was trampled, 0 to 1. */
export function goneOver( { ruts = [], trodden = [] }: HeapedMound, x: number, z: number ): readonly [ down: number, trampled: number ] {

	let down = 0, trampled = 0;
	for ( const { line, apart, wide, deep = 0.045 } of ruts ) {

		let d = Infinity;
		for ( let i = 1; i < line.length; i ++ ) d = Math.min( d, far( x, z, line[ i - 1 ], line[ i ] )[ 0 ] );
		const e = Math.abs( d - apart / 2 ) / ( wide / 2 );
		if ( e < 2 ) down += deep * ( ( 1 - smoothstep( 0.7, 1.1, e ) ) - 0.4 * smoothstep( 0.9, 1.3, e ) * ( 1 - smoothstep( 1.3, 1.9, e ) ) );

	}
	for ( const { from, to, radius } of trodden ) trampled = Math.max( trampled, 1 - smoothstep( 0.45 * radius, radius, far( x, z, from, to )[ 0 ] ) );
	return [ down, trampled ];

}
/** Pits, one to a field of a net, each in its own place there and with a low rim. */
function pitted( x: number, z: number, [ apart, largest ]: readonly [ number, number ], own: number, carried: ( length: number ) => number ): number {

	let y = 0;
	const lot = ( i: number, j: number, k: number ) => { const v = Math.sin( i * 127.1 + j * 311.7 + k * 74.7 + own ) * 43758.5453; return v - Math.floor( v ); }, i0 = Math.floor( x / apart ), j0 = Math.floor( z / apart );
	for ( let i = i0 - 1; i <= i0 + 1; i ++ ) for ( let j = j0 - 1; j <= j0 + 1; j ++ ) {

		// ( many small ones, few large )
		const r = largest / 2 * ( 0.12 + 0.88 * lot( i, j, 1 ) ** 4 ), d = Math.hypot( x - ( i + lot( i, j, 2 ) ) * apart, z - ( j + lot( i, j, 3 ) ) * apart ) / r;
		if ( d < 1.8 ) y += r * carried( r ) * ( d < 1 ? 0.34 * ( d * d - 1 ) + 0.07 : 0.07 * ( 1 - smoothstep( 1, 1.8, d ) ) );

	}
	return y;

}
export function heaped( s: Structure, m: HeapedMound, { look, fine = 0.07, rough = [ 0.05, 0.5 ], fresh, pits }: HeapKit ): void {

	const [ x0, x1, z0, z1 ] = m.size, tile = 4, nx = Math.max( 1, Math.ceil( ( x1 - x0 ) / tile ) ), nz = Math.max( 1, Math.ceil( ( z1 - z0 ) / tile ) ), key = keyOf( m ), own = key % 977;
	// ( earth is seen from nearer than what stands on it, down to one's feet, so it is less coarse than that )
	const every = fine * Math.sqrt( coarseOf( s ) );
	for ( let i = 0; i < nx; i ++ ) for ( let j = 0; j < nz; j ++ ) {

		const w = ( x1 - x0 ) / nx, d = ( z1 - z0 ) / nz, cx = x0 + ( i + 0.5 ) * w, cz = z0 + ( j + 0.5 ) * d;
		let high = - Infinity, gone = 0;
		for ( let a = - 3; a <= 3; a ++ ) for ( let b = - 3; b <= 3; b ++ ) { const x = cx + a / 6 * w, z = cz + b / 6 * d; high = Math.max( high, heapAt( m, x, z ) ); if ( ! gone ) { const [ e, f ] = goneOver( m, x, z ); gone = Math.abs( e ) + f; } }
		let step = every * ( m.near ? Math.max( 1, Math.hypot( cx - m.near[ 0 ], cz - m.near[ 2 ] ) / 12 ) : 1 );
		if ( gone ) step = Math.min( step, Math.max( 0.045, 0.5 * step ) );
		if ( m.layer ) step = Math.min( step, m.layer / m.slope / 5 );
		// ( where only a corner of it would be covered there would be no mesh at all )
		if ( high < m.ground - 0.2 + 1.6 * step * m.slope ) continue;
		const carried = ( length: number ) => smoothstep( 2.5, 5, length / step );
		const lies = ( x: number, z: number ): number => {

			const h = heapAt( m, x, z ), over = h - m.ground, l = rough[ 1 ], [ down, trampled ] = goneOver( m, x, z );
			let loose = rough[ 0 ] * ( carried( l ) * noise3( x / l, z / l, own ) + 0.5 * carried( l / 2.7 ) * noise3( x / l * 2.7, z / l * 2.7, own + 3 ) + 0.25 * carried( 0.09 ) * noise3( x / 0.09, z / 0.09, own + 5 ) );
			if ( pits ) loose += pitted( x, z, pits, own, carried ) * ( 1 - trampled );
			if ( trampled ) loose += trampled * 0.05 * carried( 0.24 ) * ( Math.min( 0, noise3( x / 0.24, z / 0.24, own + 7 ) ) + 0.5 * noise3( x / 0.13, z / 0.13, own + 8 ) );
			loose -= down;
			if ( ! m.over.length ) return h + loose;
			if ( ! m.layer || over < 0 ) return h + loose * smoothstep( - 0.1, 0.5, over );
			/** ( printed: it goes up in bands, each a little further in ) */
			const t = over / m.layer, k = Math.floor( t ), e = t - k;
			return m.ground + m.layer * ( k + smoothstep( 0.4, 1, e ) ) + 0.3 * loose;

		};
		s.place( s.kind( 'heap', [ key, i, j, keyOf( look ), Math.round( 1e4 * step ) ], 1, ( mesh, seed ) => {

			growSheet( mesh, { ...strip( look, [], undefined, 0, { fine: step, along: step } ).look, waves: [] }, [ w, d ], ( u, v ) => [ u, Math.max( m.ground - 0.25, lies( cx + u, cz + v ) ), v ], seed, ( u, v ) => ( m.ground - 0.2 - lies( cx + u, cz + v ) ) );
			touched( mesh, look.surface, ( p ) => {

				const x = cx + p.x, z = cz + p.z, k = 0.5 + 0.5 * noise3( x / 1.7, z / 1.7, own + 9 ) + 0.2 * noise3( x / 0.2, z / 0.2, own );
				tinted( p, [ 0.8 * p.r, 0.8 * p.g, 0.8 * p.b ], 0.6 * k );
				// ( what was turned over is darker than what has lain in the sun )
				if ( fresh ) { const [ down, trampled ] = goneOver( m, x, z ); tinted( p, [ ...fresh ], Math.max( m.over.length ? 0.7 * smoothstep( 0.7, 0.4, p.ny ) : 0, 0.6 * smoothstep( 0, 0.03, down ), 0.5 * trampled * ( 0.6 + 0.4 * k ) ) ); }

			} );

		} ), [ cx, 0, cz ], [ 1, 0, 0 ], [ 0, 1, 0 ] );

	}

}
