// Rows of columns of an order in a building that has fallen. A column stands whole or is a stump that breaks at
// a joint between two of its drums; a stone that lies from one column to the next stays while both stand whole,
// and the higher it lay the sooner it went. What came down lies where it fell: the drums one behind another as
// a row of coins falls, blocks of the entablature before the place they lay over.
//
// Aged.ts asks here first, of buildings that have such columns; columns half in a wall go as the wall goes.
import { type Aging, ORDERS, type PieceLine, type Post, type Skeleton, type Structure, type Vec } from '../../render/building.ts';
import { jog } from './Laying.ts';

interface Pillar { x: number; z: number; r: number; foot: number; head: number; /** how high it still goes */ top: number; by: Pillar[] }
export interface Columned {
	/** whether a piece is gone, or nothing where columns have no say. `half`: half its height as it lies */
	gone( sort: string, line: PieceLine, half: number ): boolean | undefined;
	/** lays down what has come off them */
	toppled( s: Structure, lost: ReadonlyArray<{ line: PieceLine; size: Vec }> ): void;
}

const NAMES = new Set( Object.values( ORDERS ).map( ( o ) => o.name ) );
/** At how much loss a column breaks, and by how much sooner goes what lies one entablature higher. */
const BREAKS = 0.74, SOONER = 0.1;

export function columned( { posts }: Skeleton, aging: Aging ): Columned | null {

	const free = posts.filter( ( p: Post ) => NAMES.has( p.of ?? '' ) && ! p.wide && ( aging.topAt( p.foot[ 0 ], p.foot[ 2 ] ) ?? - 1e9 ) < p.head[ 1 ] - 0.5 );
	if ( ! aging.decay.fallen || free.length < 2 ) return null;
	const pillars = free.map( ( { foot, head, radius: r } ): Pillar => {

		const [ x, base, z ] = foot, l = aging.lost( x, z ), c = aging.chance( [ x, 0, z ], 4 );
		return { x, z, r, foot: base, head: head[ 1 ], top: l < BREAKS ? Infinity : base + ( head[ 1 ] - base ) * Math.max( 0.06, 0.7 * ( 1 - ( l - BREAKS ) / 0.4 ) - 0.3 * c ), by: [] };

	} );
	const apart = ( p: Pillar, q: { x: number; z: number } ) => Math.hypot( p.x - q.x, p.z - q.z ), pairs: Array<readonly [ Pillar, Pillar ]> = [], [ mx, mz ] = [ 'x', 'z' ].map( ( k ) => pillars.reduce( ( a, p ) => a + p[ k as 'x' | 'z' ], 0 ) / pillars.length );
	const like = ( p: Pillar, q: Pillar ) => p !== q && Math.abs( p.head - q.head ) < 0.02 && Math.abs( p.r - q.r ) < 0.02, near = pillars.map( ( p ) => Math.min( ...pillars.filter( ( q ) => like( p, q ) ).map( ( q ) => apart( p, q ) ) ) );
	pillars.forEach( ( p, i ) => pillars.forEach( ( q, k ) => { if ( k > i && like( p, q ) && apart( p, q ) < 1.3 * Math.max( near[ i ], near[ k ] ) ) { pairs.push( [ p, q ] ); p.by.push( q ); q.by.push( p ); } } ) );
	const least = Math.min( ...pillars.map( ( p ) => p.head ) );
	/** the two columns a place over them lies between, and how far along from the one to the other */
	const between = ( x: number, z: number, y: number ) => {

		let best: { pair: readonly [ Pillar, Pillar ]; t: number; off: number } | null = null;
		for ( const pair of pairs ) { const [ p, q ] = pair, l = apart( p, q ), u = ( q.x - p.x ) / l, v = ( q.z - p.z ) / l, a = ( x - p.x ) * u + ( z - p.z ) * v, off = Math.abs( ( x - p.x ) * v - ( z - p.z ) * u ) + Math.max( 0, - a, a - l ); if ( y > p.head - 0.05 && off < 2.6 * p.r && ( ! best || off < best.off ) ) best = { pair, t: a / l, off }; }
		return best;

	};

	return {
		gone( sort, { at: [ x, y, z ] }, half ) {

			// ( a ceiling is one slab, and nothing carries it when its columns have gone )
			if ( sort === 'floors' ) return y > least - 0.5 && aging.decay.fallen > 0.3 ? true : undefined;
			if ( sort === 'posts' ) { const p = pillars.find( ( o ) => apart( o, { x, z } ) < 0.5 * o.r && y > o.foot - 0.05 && y < o.head + 0.05 ); return p && y + 0.6 * half > p.top; }
			if ( sort !== 'bands' && sort !== 'corbels' && sort !== 'walls' ) return undefined;
			const on = between( x, z, y );
			if ( ! on ) return undefined;
			const { pair: [ p, q ], t } = on, high = ( y - p.head ) / ( 4 * p.r );
			if ( aging.lost( x, z ) > BREAKS - SOONER * Math.min( 3, high ) ) return true;
			// ( what lies over one column alone needs that one and a stone beside it )
			const one = t < 0.14 ? p : t > 0.86 ? q : null;
			return one ? one.top < Infinity || one.by.every( ( o ) => o.top < Infinity ) : p.top < Infinity || q.top < Infinity;

		},
		toppled( s, lost ) {

			const lies: Array<readonly [ number, number, number ]> = [], ground = ( x: number, z: number ) => Math.max( aging.base, aging.walled( x, z ) ? aging.topAt( x, z ) ?? aging.base : aging.base ), room = ( x: number, z: number, r: number ) => lies.every( ( [ a, b, c ] ) => Math.hypot( a - x, b - z ) > 0.8 * ( r + c ) );
			const way = ( x: number, z: number, by: number ): readonly [ number, number ] => { const a = Math.atan2( z - mz, x - mx ), k = Math.PI / 2, b = Math.round( a / k ) * k + by; return [ Math.cos( b ), Math.sin( b ) ]; };
			for ( const p of pillars ) if ( p.top < Infinity ) {

				// ( away from the middle, the long sides to the side and the short ones before and behind )
				const pair = p.by[ 0 ], l = pair ? apart( p, pair ) : 1, n = pair ? [ ( pair.z - p.z ) / l, - ( pair.x - p.x ) / l ] : way( p.x, p.z, 0 ), side = Math.sign( n[ 0 ] * ( p.x - mx ) + n[ 1 ] * ( p.z - mz ) ) || 1, a = Math.atan2( side * n[ 1 ], side * n[ 0 ] ) + jog( s, 0.5 ), u = Math.cos( a ), v = Math.sin( a );
				const own = lost.filter( ( { line: { at } } ) => apart( p, { x: at[ 0 ], z: at[ 2 ] } ) < 0.5 * p.r && at[ 1 ] > p.foot - 0.05 && at[ 1 ] < p.head + 0.05 ).sort( ( e, f ) => e.line.at[ 1 ] - f.line.at[ 1 ] );
				for ( const { line, size } of own ) {

					const far = 1.5 * p.r + 0.96 * ( line.at[ 1 ] - p.foot ), x = p.x + u * far + jog( s, 0.12 * p.r ), z = p.z + v * far + jog( s, 0.12 * p.r ), scale = Math.hypot( ...line.x ), drum = Math.abs( line.x[ 1 ] ) > 0.5 * scale, g = ground( x, z ), b = a + jog( s, 0.22 ), long = drum ? size[ 0 ] * scale : p.r;
					if ( s.rng() < 0.2 || g > p.foot + 0.1 || ! room( x + u * long / 2, z + v * long / 2, 0.42 * long + 0.2 ) ) continue;
					lies.push( [ x + u * long / 2, z + v * long / 2, long / 2 ] );
					// ( a capital lies on its side, its upper side away )
					if ( drum ) s.place( line.kind, [ x, g + 0.93 * p.r, z ], [ scale * Math.cos( b ), jog( s, 0.03 ) * scale, scale * Math.sin( b ) ], [ jog( s, 0.5 ) * scale, scale, jog( s, 0.5 ) * scale ], { older: 0.25 } );
					else s.place( line.kind, [ x, g + 1.05 * p.r, z ], [ - Math.sin( b ) * scale, jog( s, 0.12 ) * scale, Math.cos( b ) * scale ], [ Math.cos( b ) * scale, 0.35 * scale, Math.sin( b ) * scale ], { older: 0.25 } );

				}

			}
			for ( const { line, size } of lost ) {

				const [ x0, y0, z0 ] = line.at, on = y0 > least - 0.05 && between( x0, z0, y0 ), scale = Math.hypot( ...line.x ), long = size[ 0 ] * scale;
				if ( ! on || long < 0.6 || size[ 1 ] * scale < 0.3 || Math.abs( line.x[ 1 ] ) > 0.2 * scale || s.rng() > 0.42 ) continue;
				const [ p, q ] = on.pair, l = apart( p, q ), n = [ ( q.z - p.z ) / l, - ( q.x - p.x ) / l ], side = Math.sign( n[ 0 ] * ( x0 - mx ) + n[ 1 ] * ( z0 - mz ) ) || 1, far = side * ( 2.4 * p.r + s.rng() * 0.5 * ( y0 - p.foot ) ), x = x0 + n[ 0 ] * far + jog( s, 1 ), z = z0 + n[ 1 ] * far + jog( s, 1 ), g = ground( x, z ), b = Math.atan2( line.x[ 2 ], line.x[ 0 ] ) + jog( s, 0.9 );
				if ( g > p.foot - 0.3 || ! room( x, z, 0.5 * long ) ) continue;
				lies.push( [ x, z, 0.5 * long ] );
				const up = s.rng() < 0.6;
				s.place( line.kind, [ x, g + ( up ? - 0.04 : 0.9 * size[ 1 ] * scale ), z ], [ Math.cos( b ) * scale, jog( s, 0.08 ) * scale, Math.sin( b ) * scale ], [ jog( s, 0.14 ) * scale, ( up ? 1 : - 1 ) * scale, jog( s, 0.14 ) * scale ], { older: 0.3 } );

			}

		},
	};

}
