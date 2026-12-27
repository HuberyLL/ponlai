// The raised ground a house stands on: a face of masonry, long stones round its edge, paving inside them, and
// steps between two sloping stones. It takes any ring of straight sides.
import type { MasonryBlock as Block, Carved, Structure, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type Skeleton, type Stretch, courseOf, widened, within } from '../../../../packages/render/building.ts';
import { X, Y, block, carved, from, jog, moulded } from '../Laying.ts';
import { type Masonry, masoned } from '../Masonry.ts';
import { PART, STONES } from './Stones.ts';

/** What it is made of. `cap`: the stone along the edge, as long, high and deep as one is; `cheek`: what the sloping stones beside the steps are cut from. */
export interface GroundKit { face: Masonry; cap: Block; paving: Block; step: Block; cheek: Omit<Carved, 'form'>; base: Carved; /** where there is no raised ground: only the lowest posts have a stone, or none has, since they stand in the earth or on a wall; every post if not said */ stones?: 'lowest' | 'none'; /** the four stones of a face that swells and draws in, drawn in so many parts of its height; they need no edge stones */ plinth: Readonly<{ long: number; foot: Carved; lower: Carved; waist: Carved; upper: Carved }> }

const tidy = ( v: number ) => Math.round( v * 1000 ) / 1000, PLINTH = 0.176;
/** How far a place lies inside a ring. */
const inside = ( corners: readonly Corner[], x: number, z: number ): number => within( { corners, holes: [] }, x, z );

export function grounded( s: Structure, { grounds, steps }: Skeleton, { face, cap, paving, step, cheek, plinth }: GroundKit ): void {

	const [ , thick, deep ] = cap.size;
	for ( const { corners, foot, high, moulded: swells } of grounds ) {

		const ring = ( by: number, wide: number, y: number, tall: number ): Stretch[] => { const at = widened( corners, - by - wide / 2 ); return at.map( ( [ x, z ], i ): Stretch => { const [ u, v ] = at[ ( i + 1 ) % at.length ]; return { from: [ x, y, z ], to: [ u, y, v ], thick: wide, head: [ [ 0, tall ], [ 99, tall ] ] }; } ) };
		if ( swells ) {

			// (the furthest of its parts lies in the edge; it is walked with the outside to the right)
			const size = high / ( 51 * PART ), line = widened( corners, - 8.5 * PART * size ).map( ( [ x, z ] ): Vec => [ x, foot, z ] ), { foot: lowest, lower, waist, upper, long } = plinth;
			moulded( s, 'plinth', line, [ { part: lowest, high: 10 * PART }, { part: lower, high: 15 * PART }, { part: waist, high: 10 * PART }, { part: upper, high: 16 * PART } ], { long, size, closed: true } );

		} else if ( high - thick > 0.04 ) masoned( s, ring( 0.025, 0.3, foot, high - thick ), face );
		// (only the stones that look outward: the course goes round the inner side of its ring too)
		for ( const { at, along, out, long, end } of courseOf( ring( 0, 2 * deep, foot + high - thick, thick ), 0, 0, { size: cap.size, joint: 0.003 } ) ) {

			if ( swells || inside( corners, at[ 0 ], at[ 2 ] ) > 0.5 * deep ) continue;
			const l = tidy( Math.round( ( end ? deep : long ) * 50 ) / 50 );
			s.place( block( s, 'edge stone', { ...cap, size: [ l, thick, deep ] }, 3 ), from( from( at, Y, thick / 2 + jog( s, 0.001 ) ), out, - deep / 2 + jog( s, 0.0015 ) ), [ along[ 0 ], jog( s, 0.0012 ), along[ 2 ] ], Y, { older: jog( s, 0.15 ) } );

		}
		// the paving goes on a little under them, its upper side a hair lower
		const [ long, tall, broad ] = paving.size, xs = corners.map( ( c ) => c[ 0 ] ), zs = corners.map( ( c ) => c[ 1 ] ), x0 = Math.min( ...xs ), z0 = Math.min( ...zs ), across = Math.ceil( ( Math.max( ...xs ) - x0 ) / ( long + 0.003 ) ) + 1, up = Math.ceil( ( Math.max( ...zs ) - z0 ) / ( broad + 0.003 ) );
		for ( let j = 0; j <= up; j ++ ) for ( let i = 0; i <= across; i ++ ) {

			const x = x0 + ( i - ( j % 2 ) / 2 ) * ( long + 0.003 ), z = z0 + ( j + 0.5 ) * ( broad + 0.003 ), at = [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ].map( ( [ e, f ] ) => inside( corners, x + e * long / 2, z + f * broad / 2 ) );
			if ( Math.min( ...at ) < 0.012 || Math.max( ...at ) < ( swells ? 0.2 : deep - 0.01 ) ) continue;
			s.place( block( s, 'paving', paving, 12 ), [ x, foot + high - 0.004 - tall / 2 + jog( s, 0.0008 ), z ], [ s.rng() < 0.5 ? 1 : - 1, jog( s, 0.0015 ), jog( s, 0.002 ) ], Y, { older: jog( s, 0.2 ) } );

		}

	}
	for ( const { at, out, wide, high, count, tread } of steps ) {

		const rise = high / count, foot = at[ 1 ] - high, across: Vec = [ out[ 2 ], 0, - out[ 0 ] ], CHEEK = 0.26, run = ( count - 1 ) * tread;
		for ( let k = 1; k < count; k ++ ) {

			// (the joints of two steps do not meet; each lies a little under the next)
			const n = Math.max( 1, Math.round( wide / 1.1 ) ), slip = n > 1 ? ( k % 2 ? 0.09 : - 0.12 ) : 0, depth = tidy( tread + 0.05 ), cuts = Array.from( { length: n + 1 }, ( _, i ) => - wide / 2 + wide * i / n + ( i && i < n ? slip : 0 ) );
			for ( let i = 0; i < n; i ++ ) s.place( block( s, 'step', { ...step, size: [ tidy( cuts[ i + 1 ] - cuts[ i ] - 0.003 ), tidy( rise - 0.001 ), depth ] }, 2 ), from( from( [ at[ 0 ], foot + ( k - 0.5 ) * rise, at[ 2 ] ], out, ( count - k ) * tread - depth / 2 + jog( s, 0.0015 ) ), across, ( cuts[ i ] + cuts[ i + 1 ] ) / 2 ), from( [ 0, jog( s, 0.0012 ), 0 ], across, s.rng() < 0.5 ? 1 : - 1 ), Y, { older: jog( s, 0.15 ) } );

		}
		// (a sloping stone from the lowest step's foot to the edge of the ground)
		const line = [ [ - run - 0.14, 0 ], [ - run - 0.14, 0.045 ], [ - 0.004, high ], [ - 0.004, 0 ] ].flatMap( ( p ) => [ p, p ] ) as Array<[ number, number ]>, one: Carved = { ...cheek, form: { kind: 'sawn', straight: true, thick: CHEEK, line } };
		for ( const e of [ - 1, 1 ] ) s.place( carved( s, 'cheek', one, 2 ), from( [ at[ 0 ], foot, at[ 2 ] ], across, e * ( wide / 2 + CHEEK / 2 + 0.002 ) ), [ - out[ 0 ], 0, - out[ 2 ] ], Y );

	}

}

/** A stone under each post, as wide as the post wants it; gives how high it stands. */
export function based( s: Structure, { posts, grounds }: Skeleton, base: Carved, stones?: GroundKit[ 'stones' ] ): void {

	const raised = Math.max( ...grounds.map( ( g ) => g.foot + g.high ), - 1e3 ), floor = raised < - 99 && stones ? stones === 'none' ? 1e3 : Math.min( ...posts.map( ( p ) => p.foot[ 1 ] ) ) : raised;
	for ( const { foot, radius } of posts ) if ( Math.abs( foot[ 1 ] - floor ) < 0.05 || floor < - 99 ) { const size = 1.04 * radius / PLINTH; s.place( carved( s, 'base', base, 2 ), [ foot[ 0 ], foot[ 1 ] - 0.004, foot[ 2 ] ], X, Y, { size } ); }

}
export const BASE = STONES.bases[ 0 ];
