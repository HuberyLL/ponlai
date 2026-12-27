// Loose earth and sand heaped over something: how it lies follows from what is under it, how thick it was heaped and
// how steep it holds ( plan/Outfit.ts, `Mound` ). Over a round roof it is round; from there it goes down as steep as
// it can and runs out into the ground.
import type { HeapedMound, Structure, Vec } from '../../render/building.ts';
import { growSheet, touched } from '../../render/building.ts';
import { noise3, smoothstep } from '../../render/data.ts';
import { type Look, coarseOf, keyOf, strip } from './Drawn.ts';
import { tinted } from './Wear.ts';

export interface HeapKit { look: Look; /** metres between two points near by */ fine?: number; /** how rough it lies, metres, and over what length */ rough?: readonly [ high: number, length: number ]; /** what lies open where it was dug or has slid */ fresh?: readonly [ number, number, number ] }
const far = ( x: number, z: number, a: Readonly<Vec>, b: Readonly<Vec> ): readonly [ off: number, share: number ] => { const dx = b[ 0 ] - a[ 0 ], dz = b[ 2 ] - a[ 2 ], l = dx * dx + dz * dz, t = l < 1e-9 ? 0 : Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 2 ] ) * dz ) / l ) ); return [ Math.hypot( x - a[ 0 ] - dx * t, z - a[ 2 ] - dz * t ), t ]; };
/** How high the heap lies at a place, over nothing; below its ground where there is none of it. */
export function heapAt( { over, thick, slope, ground, open = [] }: HeapedMound, x: number, z: number ): number {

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
export function heaped( s: Structure, m: HeapedMound, { look, fine = 0.07, rough = [ 0.05, 0.5 ], fresh }: HeapKit ): void {

	const [ x0, x1, z0, z1 ] = m.size, tile = 4, coarse = coarseOf( s ), nx = Math.max( 1, Math.ceil( ( x1 - x0 ) / tile ) ), nz = Math.max( 1, Math.ceil( ( z1 - z0 ) / tile ) ), key = keyOf( m ), step = fine * coarse, own = key % 977;
	const lies = ( x: number, z: number ): number => { const h = heapAt( m, x, z ), over = h - m.ground, loose = rough[ 0 ] * ( noise3( x / rough[ 1 ], z / rough[ 1 ], own ) + 0.5 * noise3( x / rough[ 1 ] * 2.7, z / rough[ 1 ] * 2.7, own + 3 ) + 0.25 * noise3( x / 0.09, z / 0.09, own + 5 ) ); if ( ! m.layer || over < 0 ) return h + loose * smoothstep( - 0.1, 0.5, over ); /** ( printed: it goes up in bands, each a little further in ) */ const t = over / m.layer, k = Math.floor( t ), e = t - k; return m.ground + m.layer * ( k + smoothstep( 0.55, 1, e ) ) + 0.3 * loose; };
	for ( let i = 0; i < nx; i ++ ) for ( let j = 0; j < nz; j ++ ) {

		const w = ( x1 - x0 ) / nx, d = ( z1 - z0 ) / nz, cx = x0 + ( i + 0.5 ) * w, cz = z0 + ( j + 0.5 ) * d;
		let high = - Infinity;
		for ( let a = - 3; a <= 3; a ++ ) for ( let b = - 3; b <= 3; b ++ ) high = Math.max( high, heapAt( m, cx + a / 6 * w, cz + b / 6 * d ) );
		// ( where only a corner of it would be covered there would be no mesh at all )
		if ( high < m.ground - 0.2 + 1.6 * step * m.slope ) continue;
		s.place( s.kind( 'heap', [ key, i, j, keyOf( look ), coarse ], 1, ( mesh, seed ) => {

			growSheet( mesh, { ...strip( look, [], undefined, 0, { fine: step, along: step } ).look, waves: [] }, [ w, d ], ( u, v ) => [ u, Math.max( m.ground - 0.25, lies( cx + u, cz + v ) ), v ], seed, ( u, v ) => ( m.ground - 0.2 - lies( cx + u, cz + v ) ) );
			touched( mesh, look.surface, ( p ) => { const k = 0.5 + 0.5 * noise3( ( cx + p.x ) / 1.7, ( cz + p.z ) / 1.7, own + 9 ) + 0.2 * noise3( ( cx + p.x ) / 0.2, ( cz + p.z ) / 0.2, own ); tinted( p, [ 0.8 * p.r, 0.8 * p.g, 0.8 * p.b ], 0.6 * k ); if ( fresh ) tinted( p, [ ...fresh ], 0.7 * smoothstep( 0.7, 0.4, p.ny ) ); } );

		} ), [ cx, 0, cz ], [ 1, 0, 0 ], [ 0, 1, 0 ] );

	}

}
