// Rows of columns of an order in a building that has fallen. A column stands whole or is a stump that breaks at
// a joint between two of its drums; a stone that lies from one column to the next stays while both stand whole,
// and the higher it lay the sooner it went. What came down lies where it fell: the drums one behind another as
// a row of coins falls, blocks of the entablature before the place they lay over.
//
// Aged.ts asks here first, of buildings that have such columns; columns half in a wall go as the wall goes.
import type { Asked, PieceLine, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type Aging, ORDERS, type Post, type Skeleton } from '../../../packages/render/building.ts';
import { jog } from './Laying.ts';

interface Pillar { x: number; z: number; r: number; foot: number; head: number; /** how high it still goes */ top: number; by: Span[] }
/** From one column to the next. `loss`: more than everything where one of the two has fallen */
interface Span { ends: readonly [ Pillar, Pillar ]; loss: number }
/** From where to where a part goes in its own directions. */
interface Span3 { low: Vec; high: Vec }
export interface Columned {
	/** whether what goes up no higher than that belongs to the platform on which the columns next to it stand: it outlasts them */
	platform( x: number, z: number, top: number ): boolean;
	/** whether a piece is gone, or nothing where columns have no say. `half`: half its height as it lies */
	gone( sort: string, line: PieceLine, half: number ): boolean | undefined;
	/** lays down what has come off them */
	toppled( s: Structure, lost: ReadonlyArray<{ line: PieceLine; part: Asked }>, spanOf: ( part: Asked ) => Span3 ): void;
}

/** The three directions of a piece that lies along `x`, its upper side as near `y` as it can be. */
export const dirsOf = ( x: Readonly<Vec>, y: Readonly<Vec> ): readonly [ Vec, Vec, Vec ] => { const unit = ( v: number[] ) => { const l = Math.hypot( ...v ) || 1; return v.map( ( q ) => q / l ) as Vec; }, a = unit( [ ...x ] ), d = a[ 0 ] * y[ 0 ] + a[ 1 ] * y[ 1 ] + a[ 2 ] * y[ 2 ], b = unit( y.map( ( v, k ) => v - d * a[ k ] ) ); return [ a, b, [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ] ]; };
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

	// ( those of an upper storey stand on walls, which outlast nothing; of two that stand over one another the lower )
	const first = pillars.filter( ( p ) => ! posts.some( ( q ) => NAMES.has( q.of ?? '' ) && q.head[ 1 ] < p.foot + 0.1 && Math.hypot( q.foot[ 0 ] - p.x, q.foot[ 2 ] - p.z ) < 2 * p.r ) );
	const platform = ( x: number, z: number, top: number ): boolean => { if ( ! first.length ) return false; const far = first.map( ( p ) => apart( p, { x, z } ) ), next = Math.min( ...far ) + 0.5; return first.every( ( p, k ) => far[ k ] > next || top < p.foot + 0.06 ); };
	return {
		platform,
		gone( sort, { at: [ x, y, z ] }, half ) {

			if ( sort !== 'posts' && platform( x, z, y + half ) ) return false;
			// ( a ceiling is one slab, and nothing carries it when its columns have gone; a roof's timbers rot long before )
			if ( sort === 'floors' ) return y > least - 0.5 && aging.decay.fallen > 0.3 ? true : undefined;
			if ( sort === 'roofs' || sort === 'bars' ) {

				if ( aging.decay.fallen > 0.5 ) return true;
				// ( its eaves lie on the stones over the columns next to it: without these it has come down, up to its ridge )
				let best: Span | null = null, near = Infinity;
				for ( const o of spans ) { const [ p, q ] = o.ends, l = apart( p, q ), u = ( q.x - p.x ) / l, v = ( q.z - p.z ) / l, a = ( x - p.x ) * u + ( z - p.z ) * v, d = Math.abs( ( x - p.x ) * v - ( z - p.z ) * u ) + 3 * Math.max( 0, - a, a - l ); if ( d < near && y > p.head ) { near = d; best = o; } }
				return best && best.loss > BREAKS - 3 * SOONER ? true : undefined;

			}
			if ( sort === 'posts' ) { const p = pillars.find( ( o ) => apart( o, { x, z } ) < 0.5 * o.r && y > o.foot - 0.05 && y < o.head + 0.05 ); return p && y + 0.6 * half > p.top; }
			if ( sort !== 'bands' && sort !== 'corbels' && sort !== 'walls' ) return undefined;
			const on = between( x, z, y );
			if ( ! on ) return undefined;
			// ( what lies over one column alone stays while there is a stone on either side of it )
			const { span, t } = on, [ p, q ] = span.ends, holds = BREAKS - SOONER * Math.min( 3, ( y - p.head ) / ( 4 * p.r ) ), one = t < 0.14 ? p : t > 0.86 ? q : null;
			return ( one ? one.by : [ span ] ).every( ( o ) => o.loss > holds );

		},
		toppled( s, lost, spanOf ) {

			const lies: Array<readonly [ number, number, number ]> = [], ground = ( x: number, z: number ) => Math.max( aging.base, aging.walled( x, z ) ? aging.topAt( x, z ) ?? aging.base : aging.base ), room = ( x: number, z: number, r: number ) => lies.every( ( [ a, b, c ] ) => Math.hypot( a - x, b - z ) > 0.8 * ( r + c ) );
			const way = ( x: number, z: number, by: number ): readonly [ number, number ] => { const a = Math.atan2( z - mz, x - mx ), k = Math.PI / 2, b = Math.round( a / k ) * k + by; return [ Math.cos( b ), Math.sin( b ) ]; };
			const middle = ( { low, high }: Span3, [ u, v, w ]: readonly Vec[], size: number ): Vec => [ 0, 1, 2 ].map( ( i ) => size * ( u[ i ] * ( low[ 0 ] + high[ 0 ] ) + v[ i ] * ( low[ 1 ] + high[ 1 ] ) + w[ i ] * ( low[ 2 ] + high[ 2 ] ) ) / 2 ) as Vec;
			const pieces = lost.map( ( { line, part } ) => { const size = Math.hypot( ...line.x ), span = spanOf( part ), m = middle( span, dirsOf( line.x, line.y ), size ); return { line, part, size, span, at: line.at.map( ( v, k ) => v + m[ k ] ) as Vec, of: span.high.map( ( v, k ) => ( v - span.low[ k ] ) * size ) as Vec }; } );
			/** Lays one down with its middle over a place, its lowest point a little in the ground. */
			const lay = ( { line: { kind }, part, size, span }: typeof pieces[ number ], x: number, z: number, along: Vec, up: Vec, older: number ) => {

				const dirs = dirsOf( along, up ), m = middle( span, dirs, size ), round = ( part.of as { form?: { kind: string } } | undefined )?.form?.kind === 'turned', under = size * ( round ? Math.min( span.low[ 0 ] * dirs[ 0 ][ 1 ], span.high[ 0 ] * dirs[ 0 ][ 1 ] ) - span.high[ 1 ] * Math.hypot( dirs[ 0 ][ 0 ], dirs[ 0 ][ 2 ] ) : dirs.reduce( ( a, d, k ) => a + Math.min( span.low[ k ] * d[ 1 ], span.high[ k ] * d[ 1 ] ), 0 ) );
				s.place( kind, [ x - m[ 0 ], ground( x, z ) - 0.04 - under, z - m[ 2 ] ], along, up, { size, older } );

			};
			for ( const p of pillars ) if ( p.top < Infinity ) {

				// ( away from the middle, the long sides to the side and the short ones before and behind )
				const pair = p.by[ 0 ]?.ends.find( ( o ) => o !== p ), l = pair ? apart( p, pair ) : 1, n = pair ? [ ( pair.z - p.z ) / l, - ( pair.x - p.x ) / l ] : way( p.x, p.z, 0 ), side = Math.sign( n[ 0 ] * ( p.x - mx ) + n[ 1 ] * ( p.z - mz ) ) || 1, a = Math.atan2( side * n[ 1 ], side * n[ 0 ] ) + jog( s, 0.5 ), u = Math.cos( a ), v = Math.sin( a );
				for ( const piece of pieces.filter( ( { at } ) => apart( p, { x: at[ 0 ], z: at[ 2 ] } ) < 0.5 * p.r && at[ 1 ] > p.foot - 0.05 && at[ 1 ] < p.head + 0.05 ).sort( ( e, f ) => e.at[ 1 ] - f.at[ 1 ] ) ) {

					const { line, size, at, of } = piece, far = 1.5 * p.r + 0.96 * ( at[ 1 ] - p.foot ), x = p.x + u * far + jog( s, 0.12 * p.r ), z = p.z + v * far + jog( s, 0.12 * p.r ), drum = Math.abs( line.x[ 1 ] ) > 0.5 * size, b = a + jog( s, 0.22 ), long = drum ? of[ 0 ] : of[ 1 ];
					if ( s.rng() < 0.2 || ground( x, z ) > p.foot + 0.1 || ! room( x, z, 0.42 * long + 0.2 ) ) continue;
					lies.push( [ x, z, long / 2 ] );
					// ( a capital lies on its side, its upper side away )
					if ( drum ) lay( piece, x, z, [ Math.cos( b ), jog( s, 0.03 ), Math.sin( b ) ], [ jog( s, 0.5 ), 1, jog( s, 0.5 ) ], 0.25 );
					else lay( piece, x, z, [ - Math.sin( b ), jog( s, 0.04 ), Math.cos( b ) ], [ Math.cos( b ), - 0.2, Math.sin( b ) ], 0.25 );

				}

			}
			for ( const piece of pieces ) {

				const { line, size, at: [ x0, y0, z0 ], of: [ long, high ] } = piece, on = y0 > least - 0.05 && between( x0, z0, y0 );
				if ( ! on || long < 0.6 || high < 0.3 || Math.abs( line.x[ 1 ] ) > 0.2 * size || s.rng() > 0.42 ) continue;
				const [ p, q ] = on.span.ends, l = apart( p, q ), n = [ ( q.z - p.z ) / l, - ( q.x - p.x ) / l ], side = Math.sign( n[ 0 ] * ( x0 - mx ) + n[ 1 ] * ( z0 - mz ) ) || 1, far = side * ( 2.4 * p.r + s.rng() * 0.5 * ( y0 - p.foot ) ), x = x0 + n[ 0 ] * far + jog( s, 1 ), z = z0 + n[ 1 ] * far + jog( s, 1 ), b = Math.atan2( line.x[ 2 ], line.x[ 0 ] ) + jog( s, 0.9 );
				if ( ground( x, z ) > p.foot - 0.3 || ! room( x, z, 0.5 * long ) ) continue;
				lies.push( [ x, z, 0.5 * long ] );
				lay( piece, x, z, [ Math.cos( b ), jog( s, 0.05 ), Math.sin( b ) ], [ jog( s, 0.1 ), s.rng() < 0.6 ? 1 : - 1, jog( s, 0.1 ) ], 0.3 );

			}

		},
	};

}
