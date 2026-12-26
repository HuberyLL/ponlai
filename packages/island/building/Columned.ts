// Rows of columns of an order in a building that has fallen. A column stands whole or is a stump that breaks at
// a joint between two of its drums; a stone that lies from one column to the next stays while both stand whole,
// and the higher it lay the sooner it went. What came down lies where it fell: the drums one behind another as
// a row of coins falls, blocks of the entablature before the place they lay over.
//
// Aged.ts asks here first, of buildings that have such columns; columns half in a wall go as the wall goes.
import { type Aging, ORDERS, type PieceLine, type Post, type Skeleton, type Structure, type Vec } from '../../render/building.ts';
import { jog } from './Laying.ts';

interface Pillar { x: number; z: number; r: number; foot: number; head: number; /** how high it still goes */ top: number; by: Span[] }
/** From one column to the next. `loss`: more than everything where one of the two has fallen */
interface Span { ends: readonly [ Pillar, Pillar ]; loss: number }
export interface Columned {
	/** whether a piece is gone, or nothing where columns have no say. `half`: half its height as it lies */
	gone( sort: string, line: PieceLine, half: number ): boolean | undefined;
	/** lays down what has come off them */
	toppled( s: Structure, lost: ReadonlyArray<{ line: PieceLine; size: Vec }> ): void;
}

const NAMES = new Set( Object.values( ORDERS ).map( ( o ) => o.name ) );
/** At how much loss a column breaks, and by how much sooner goes what lies one entablature higher. */
const BREAKS = 0.74, SOONER = 0.1;

export function columned( { posts, walls }: Skeleton, aging: Aging ): Columned | null {

	/** whether it is half in a wall as high as itself; the wall of a gable stands on the columns and is none */
	const held = ( { foot: [ x, , z ], head: [ , top ], radius }: Post ) => walls.some( ( { from: a, to: b, thick, head, about } ) => {

		if ( a[ 1 ] > top - 0.5 || a[ 1 ] + Math.max( ...head.map( ( h ) => h[ 1 ] ) ) < top - 0.5 ) return false;
		const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ) || 1, u = ( b[ 0 ] - a[ 0 ] ) / l, v = ( b[ 2 ] - a[ 2 ] ) / l, s = ( x - a[ 0 ] ) * u + ( z - a[ 2 ] ) * v;
		return ( about ? Math.abs( Math.hypot( x - about.at[ 0 ], z - about.at[ 1 ] ) - Math.hypot( a[ 0 ] - about.at[ 0 ], a[ 2 ] - about.at[ 1 ] ) ) : Math.abs( ( x - a[ 0 ] ) * v - ( z - a[ 2 ] ) * u ) + Math.max( 0, - s, s - l ) ) < thick / 2 + 0.6 * radius;

	} );
	const free = posts.filter( ( p ) => NAMES.has( p.of ?? '' ) && ! p.wide && ! held( p ) );
	if ( ! aging.decay.fallen || free.length < 2 ) return null;
	const pillars = free.map( ( { foot, head, radius: r } ): Pillar => {

		const [ x, base, z ] = foot, l = aging.lost( x, z ), c = aging.chance( [ x, 0, z ], 4 );
		return { x, z, r, foot: base, head: head[ 1 ], top: l < BREAKS ? Infinity : base + ( head[ 1 ] - base ) * Math.max( 0.06, 0.7 * ( 1 - ( l - BREAKS ) / 0.4 ) - 0.3 * c ), by: [] };

	} );
	const apart = ( p: Pillar, q: { x: number; z: number } ) => Math.hypot( p.x - q.x, p.z - q.z ), spans: Span[] = [], [ mx, mz ] = [ 'x', 'z' ].map( ( k ) => pillars.reduce( ( a, p ) => a + p[ k as 'x' | 'z' ], 0 ) / pillars.length );
	const like = ( p: Pillar, q: Pillar ) => p !== q && Math.abs( p.head - q.head ) < 0.02 && Math.abs( p.r - q.r ) < 0.02, near = pillars.map( ( p ) => Math.min( ...pillars.filter( ( q ) => like( p, q ) ).map( ( q ) => apart( p, q ) ) ) );
	pillars.forEach( ( p, i ) => pillars.forEach( ( q, k ) => { if ( k > i && like( p, q ) && apart( p, q ) < 1.3 * Math.max( near[ i ], near[ k ] ) ) { const one: Span = { ends: [ p, q ], loss: p.top < Infinity || q.top < Infinity ? 9 : aging.lost( ( p.x + q.x ) / 2, ( p.z + q.z ) / 2 ) }; spans.push( one ); p.by.push( one ); q.by.push( one ); } } ) );
	const least = Math.min( ...pillars.map( ( p ) => p.head ) );
	/** the two columns a place over them lies between, and how far along from the one to the other */
	const between = ( x: number, z: number, y: number ) => {

		let best: { span: Span; t: number; off: number } | null = null;
		for ( const span of spans ) { const [ p, q ] = span.ends, l = apart( p, q ), u = ( q.x - p.x ) / l, v = ( q.z - p.z ) / l, a = ( x - p.x ) * u + ( z - p.z ) * v, off = Math.abs( ( x - p.x ) * v - ( z - p.z ) * u ) + Math.max( 0, - a, a - l ); if ( y > p.head - 0.05 && off < 2.6 * p.r && ( ! best || off < best.off ) ) best = { span, t: a / l, off }; }
		return best;

	};

	return {
		gone( sort, { at: [ x, y, z ] }, half ) {

			// ( a ceiling is one slab, and nothing carries it when its columns have gone; a roof's timbers rot long before )
			if ( sort === 'floors' ) return y > least - 0.5 && aging.decay.fallen > 0.3 ? true : undefined;
			if ( sort === 'roofs' || sort === 'bars' ) return aging.decay.fallen > 0.5 ? true : undefined;
			if ( sort === 'posts' ) { const p = pillars.find( ( o ) => apart( o, { x, z } ) < 0.5 * o.r && y > o.foot - 0.05 && y < o.head + 0.05 ); return p && y + 0.6 * half > p.top; }
			if ( sort !== 'bands' && sort !== 'corbels' && sort !== 'walls' ) return undefined;
			const on = between( x, z, y );
			if ( ! on ) return undefined;
			// ( what lies over one column alone stays while there is a stone on either side of it )
			const { span, t } = on, [ p, q ] = span.ends, holds = BREAKS - SOONER * Math.min( 3, ( y - p.head ) / ( 4 * p.r ) ), one = t < 0.14 ? p : t > 0.86 ? q : null;
			return ( one ? one.by : [ span ] ).every( ( o ) => o.loss > holds );

		},
		toppled( s, lost ) {

			const lies: Array<readonly [ number, number, number ]> = [], ground = ( x: number, z: number ) => Math.max( aging.base, aging.walled( x, z ) ? aging.topAt( x, z ) ?? aging.base : aging.base ), room = ( x: number, z: number, r: number ) => lies.every( ( [ a, b, c ] ) => Math.hypot( a - x, b - z ) > 0.8 * ( r + c ) );
			const way = ( x: number, z: number, by: number ): readonly [ number, number ] => { const a = Math.atan2( z - mz, x - mx ), k = Math.PI / 2, b = Math.round( a / k ) * k + by; return [ Math.cos( b ), Math.sin( b ) ]; };
			for ( const p of pillars ) if ( p.top < Infinity ) {

				// ( away from the middle, the long sides to the side and the short ones before and behind )
				const pair = p.by[ 0 ]?.ends.find( ( o ) => o !== p ), l = pair ? apart( p, pair ) : 1, n = pair ? [ ( pair.z - p.z ) / l, - ( pair.x - p.x ) / l ] : way( p.x, p.z, 0 ), side = Math.sign( n[ 0 ] * ( p.x - mx ) + n[ 1 ] * ( p.z - mz ) ) || 1, a = Math.atan2( side * n[ 1 ], side * n[ 0 ] ) + jog( s, 0.5 ), u = Math.cos( a ), v = Math.sin( a );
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
				const [ p, q ] = on.span.ends, l = apart( p, q ), n = [ ( q.z - p.z ) / l, - ( q.x - p.x ) / l ], side = Math.sign( n[ 0 ] * ( x0 - mx ) + n[ 1 ] * ( z0 - mz ) ) || 1, far = side * ( 2.4 * p.r + s.rng() * 0.5 * ( y0 - p.foot ) ), x = x0 + n[ 0 ] * far + jog( s, 1 ), z = z0 + n[ 1 ] * far + jog( s, 1 ), g = ground( x, z ), b = Math.atan2( line.x[ 2 ], line.x[ 0 ] ) + jog( s, 0.9 );
				if ( g > p.foot - 0.3 || ! room( x, z, 0.5 * long ) ) continue;
				lies.push( [ x, z, 0.5 * long ] );
				const up = s.rng() < 0.6;
				s.place( line.kind, [ x, g + ( up ? - 0.04 : 0.9 * size[ 1 ] * scale ), z ], [ Math.cos( b ) * scale, jog( s, 0.08 ) * scale, Math.sin( b ) * scale ], [ jog( s, 0.14 ) * scale, ( up ? 1 : - 1 ) * scale, jog( s, 0.14 ) * scale ], { older: 0.3 } );

			}

		},
	};

}
