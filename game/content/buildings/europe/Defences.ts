// What was built of wood to be held: a stockade with a walk behind it, its gate, a tower to look out from, the
// boards hung out before a wall's head when an army was seen, a bridge that is drawn up on chains.
// ( what the numbers mean: Houses.ts; a trunk, a wall that stands by itself: Village.ts )
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Corner, type Post, type Skeleton, bones, box, carried, evenly, moved, roofed, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { loop, opens, pitched } from './Houses.ts';
import { free, laid, upright } from './Village.ts';

/** The door in an opening of a wall that stands by itself. */
const doorIn = ( [ x0, z0 ]: Corner, [ x1, z1 ]: Corner, as: string, thick: number, hole: { at: number; wide: number; foot: number; head: number } ): Skeleton[ 'openings' ][ number ] => { const l = Math.hypot( x1 - x0, z1 - z0 ), d: Vec = [ ( x1 - x0 ) / l, 0, ( z1 - z0 ) / l ], out: Vec = [ - d[ 2 ], 0, d[ 0 ] ]; return { as, at: [ x0 + d[ 0 ] * hole.at + out[ 0 ] * thick / 2, hole.foot, z0 + d[ 2 ] * hole.at + out[ 2 ] * thick / 2 ], along: d, out, thick, hole, of: 'palisade' }; };

/** A gate in a stockade: on which of its sides, how far along it, how wide and how high. */
export interface Gate { side: number; at: number; wide: number; high: number }
/** A stockade along a line, its outside to the right of who walks it: trunks hewn to points, behind them a walk on posts from which one looks over. */
export function stockade( line: readonly Corner[], { high = 3.2, walk = 1.75, deep = 1.15, gates = [], closed = false, every = 2.1 }: { high?: number; walk?: number; deep?: number; gates?: readonly Gate[]; closed?: boolean; every?: number } = {} ): Skeleton {

	const all = closed ? [ ...line, line[ 0 ] ] : line, posts: Post[] = [], bars: Bar[] = [], floors: Skeleton[ 'floors' ] = [], openings: Skeleton[ 'openings' ] = [], thick = 0.22, holes = all.slice( 1 ).map( ( _, k ) => gates.filter( ( g ) => g.side === k ).map( ( g ) => ( { at: g.at, wide: g.wide, foot: 0, head: g.high } ) ) );
	for ( let k = 1; k < all.length; k ++ ) {

		const [ a, b ] = [ all[ k - 1 ], all[ k ] ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), d: Corner = [ ( b[ 0 ] - a[ 0 ] ) / l, ( b[ 1 ] - a[ 1 ] ) / l ], at = ( s: number, inward: number ): Corner => [ a[ 0 ] + d[ 0 ] * s + d[ 1 ] * inward, a[ 1 ] + d[ 1 ] * s - d[ 0 ] * inward ], own = holes[ k - 1 ];
		for ( const hole of own ) openings.push( doorIn( a, b, 'stockadegate', thick, hole ) );
		// (over a gate the walk goes on, on the gate's own posts)
		if ( walk ) {

			const from = closed || k > 1 ? 0.12 : 0, to = l - ( closed || k < all.length - 1 ? deep + 0.2 : 0 ), n = Math.max( 1, Math.round( ( to - from ) / every ) );
			for ( let i = 0; i <= n; i ++ ) {

				const s = from + 0.15 + ( to - from - 0.3 ) * i / n, high0 = own.some( ( h ) => Math.abs( s - h.at ) < h.wide / 2 + 0.25 );
				if ( high0 ) continue;
				const [ x, z ] = at( s, deep ), [ i0, i1 ] = at( s, 0.32 ), [ u, v ] = at( s, 0.1 ), [ p, q ] = at( s, deep + 0.18 );
				posts.push( upright( x, z, - 0.3, walk - 0.3, 0.085 ) );
				bars.push( laid( [ u, walk - 0.31, v ], [ p, walk - 0.31, q ], 0.15 ), { ...laid( [ x, walk - 1.05, z ], [ i0, walk - 0.38, i1 ], 0.09 ), as: 'strut' } );

			}
			floors.push( { as: 'landing', of: 'deck', corners: [ at( from, 0.13 ), at( to, 0.13 ), at( to, deep + 0.12 ), at( from, deep + 0.12 ) ], holes: own.filter( ( h ) => h.head > walk - 0.3 ).map( ( h ) => [ at( h.at - h.wide / 2 - 0.2, 0.1 ), at( h.at + h.wide / 2 + 0.2, 0.1 ), at( h.at + h.wide / 2 + 0.2, deep + 0.2 ), at( h.at - h.wide / 2 - 0.2, deep + 0.2 ) ] ), top: walk, thick: 0.23, way: [ d[ 0 ], 0, d[ 1 ] ] } );

		}
		for ( const h of own ) for ( const e of [ - 1, 1 ] ) { const p = at( h.at + e * ( h.wide / 2 + 0.12 ), 0.14 ); posts.push( upright( ...p, - 0.5, high + 0.35, 0.15 ) ); if ( e > 0 ) { const [ q0, q1 ] = [ at( h.at - h.wide / 2 - 0.4, 0.02 ), at( h.at + h.wide / 2 + 0.4, 0.02 ) ]; bars.push( laid( [ q0[ 0 ], h.head + 0.1, q0[ 1 ] ], [ q1[ 0 ], h.head + 0.1, q1[ 1 ] ], 0.24 ) ); } }

	}
	return together( free( all, high, thick, 'palisade', { holes } ), bones( { posts, bars, floors, openings } ) );

}

/** A gate house of wood in a stockade: a way through between two rows of trunks, over it a room of boards with slits, a roof on that. It looks to the front. */
export function gateTower( { wide = 3.2, deep = 3.2, way = 3, room = 2.2, pitch = 44, out = 0.4 }: { wide?: number; deep?: number; way?: number; room?: number; pitch?: number; out?: number } = {} ): Skeleton {

	const x = wide / 2 + 0.2, z = deep / 2, zs = [ z - 0.12, 0, 0.12 - z ], w = wide + 0.7 + 2 * out, d = deep + 2 * out, slit = ( long: number, n: number ) => [ { ...loop( evenly( n, long, 0.75 ), 0.95, 0.75 ), wide: 0.16, sunk: undefined, ring: undefined } ];
	return together( bones( {
		posts: [ - x, x ].flatMap( ( a ) => zs.map( ( b ) => upright( a, b, - 0.5, way - 0.02, 0.17 ) ) ),
		bars: [ ...[ - x, x ].map( ( a ) => laid( [ a, way + 0.1, - d / 2 - 0.1 ], [ a, way + 0.1, d / 2 + 0.1 ], 0.26 ) ), ...[ zs[ 0 ], zs[ 2 ] ].map( ( b ) => laid( [ - x - 0.4, way - 0.12, b + 0.18 ], [ x + 0.4, way - 0.12, b + 0.18 ], 0.22 ) ), ...[ - x, x ].flatMap( ( a ) => [ [ zs[ 0 ], zs[ 1 ] ], [ zs[ 2 ], zs[ 1 ] ] ].map( ( [ b0, b1 ] ): Bar => ( { ...laid( [ a + 0.16 * Math.sign( a ), 0.5, b0 ], [ a + 0.16 * Math.sign( a ), way - 0.3, b1 ], 0.14 ), as: 'strut' } ) ) ) ],
		openings: [ { ...doorIn( [ - x, z - 0.3 ], [ x, z - 0.3 ], 'stockadegate', 0.2, { at: x, wide: 2 * x - 0.34, foot: 0, head: way - 0.35 } ) } ],
	} ), carried( { on: box( w, d ), of: 'breast', thick: 0.12, storeys: [ { high: room, floor: 0.22, opens: [ slit( w, 3 ), slit( d, 2 ), slit( w, 2 ), slit( d, 2 ) ] } ], roof: pitched( { as: 'half', upto: 0.3 * d, over: 0.25 }, pitch, 0.4, { purlins: [], purlin: 0.16 } ), gable: { of: 'breast' } }, way + 0.44 ) );

}

/** A tower of trunks: four legs that lean toward one another, crossed by others, a floor with a breastwork, a roof on four posts, a ladder. */
export function watchtower( { foot = 4, top = 3, high = 7, breast = 1.15, head = 2.25, pitch = 38, tiers = 2, out = 0.35 }: { foot?: number; top?: number; high?: number; breast?: number; head?: number; pitch?: number; tiers?: number; out?: number } = {} ): Skeleton {

	const at = ( y: number ) => ( foot + ( top - foot ) * y / high ) / 2, spots = [ [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ] ] as const, w = top + 2 * out, y0 = high + 0.02, bars: Bar[] = [];
	for ( let k = 0; k < tiers; k ++ ) {

		const lo = 0.35 + ( high - 0.8 ) * k / tiers, hi = 0.35 + ( high - 0.8 ) * ( k + 1 ) / tiers;
		spots.forEach( ( [ x, z ], i ) => {

			const [ u, v ] = spots[ ( i + 1 ) % 4 ], n: Corner = [ ( x + u ) / 2, ( z + v ) / 2 ], P = ( [ a, b ]: readonly [ number, number ], y: number, o: number ): Vec => [ a * at( y ) + n[ 0 ] * o, y, b * at( y ) + n[ 1 ] * o ];
			bars.push( { ...laid( P( [ x, z ], lo, 0.13 ), P( [ u, v ], hi, 0.13 ), 0.13 ), as: 'strut' }, { ...laid( P( [ u, v ], lo, 0.24 ), P( [ x, z ], hi, 0.24 ), 0.13 ), as: 'strut' }, laid( P( [ x * 1.06, z * 1.06 ], hi + ( i % 2 ? 0.1 : 0 ), 0.13 ), P( [ u * 1.06, v * 1.06 ], hi + ( i % 2 ? 0.1 : 0 ), 0.13 ), 0.14 ) );

		} );

	}
	const h = top / 2, b = w / 2 - 0.08;
	return together( bones( {
		posts: [ ...spots.map( ( [ x, z ] ): Post => ( { of: 'trunk', foot: [ x * foot / 2, - 0.4, z * foot / 2 ], head: [ x * h, high - 0.22, z * h ], radius: 0.15, corner: true } ) ), ...spots.map( ( [ x, z ] ) => upright( x * b, z * b, y0 - 0.1, y0 + head, 0.09 ) ) ],
		bars: [ ...bars, ...[ - h, h ].map( ( x ) => laid( [ x, high - 0.32, - w / 2 - 0.15 ], [ x, high - 0.32, w / 2 + 0.15 ], 0.22 ) ), ...[ b, - b ].flatMap( ( v ) => [ laid( [ - b - 0.2, y0 + head + 0.05, v ], [ b + 0.2, y0 + head + 0.05, v ], 0.15 ), laid( [ v, y0 + head + 0.03, - b - 0.2 ], [ v, y0 + head + 0.03, b + 0.2 ], 0.15 ) ] ) ],
		flights: [ { from: [ 0.2, 0, - foot / 2 - 1.5 ], to: [ 0.2, high, - w / 2 - 0.02 ], wide: 0.6, count: Math.round( high / 0.29 ), open: true } ],
	} ), carried( { on: box( w, w ), of: 'breast', thick: 0.1, storeys: [ { high: breast, floor: 0.22, opens: [ undefined, undefined, [ opens( 'bare', w / 2 - 0.2, 0.7, 0, breast + 0.3 ) ] ] } ] }, y0 ), roofed( box( w + 0.1, w + 0.1 ), y0 + head + 0.12, pitched( { as: 'hips' }, pitch, 0.4, { purlins: [], purlin: 0.14, rafter: 0.1 } ) ) );

}

/** Boards hung out before the head of a wall, for those who throw things down on whoever stands at its foot: a passage on beams that go through the wall, a roof over it and the walk. One looks at the wall from outside, its left end first. `top`: how high its walk is, `thick`: how thick it is. */
export function hoarding( [ x0, z0 ]: Corner, [ x1, z1 ]: Corner, top: number, thick: number, { out = 1.15, high = 2, pitch = 38, every = 1.6 }: { out?: number; high?: number; pitch?: number; every?: number } = {} ): Skeleton {

	const long = Math.hypot( x1 - x0, z1 - z0 ), n = Math.max( 2, Math.round( long / every ) + 1 ), xs = evenly( n, long, 0.25 ).map( ( x ) => x - long / 2 ), deep = out + thick, f = thick / 2 + out, slits = evenly( Math.max( 1, Math.round( long / 1.6 ) ), long, 0.8 );
	const one = together( bones( { bars: xs.flatMap( ( x ): Bar[] => [ laid( [ x, top - 0.32, - thick / 2 + 0.1 ], [ x, top - 0.32, f + 0.2 ], 0.2 ), { ...laid( [ x, top - 1.5, thick / 2 + 0.02 ], [ x, top - 0.38, f - 0.12 ], 0.14 ), as: 'strut' } ] ) } ), carried( { on: box( long, deep, [ 0, f - deep / 2 ] ), of: [ 'breast', 'breast', null, 'breast' ], thick: 0.09, storeys: [ { high, floor: 0.22, opens: [ [ { ...loop( slits, 1.05, 0.5 ), wide: 0.16, sunk: undefined, ring: undefined } ] ] } ], roof: pitched( { as: 'gables', over: 0.12 }, pitch, 0.35, { purlins: [], purlin: 0.14, rafter: 0.1 } ), gable: { of: 'breast' } }, top ), bones( { posts: xs.map( ( x ) => upright( x, - thick / 2 + 0.1, top, top + high - 0.05, 0.08 ) ), bars: [ laid( [ - long / 2, top + high - 0.02, 0.1 - thick / 2 ], [ long / 2, top + high - 0.02, 0.1 - thick / 2 ], 0.15 ) ] } ) );
	const d: Corner = [ ( x1 - x0 ) / long, ( z1 - z0 ) / long ];
	return moved( one, [ ( x0 + x1 ) / 2, 0, ( z0 + z1 ) / 2 ], Math.atan2( - d[ 1 ], d[ 0 ] ) );

}

/** A bridge that is drawn up: planks on three beams from the gate's sill outward, at their far corners the chains, which go up to two beams that swing over the gate. `sill`: where its hinge is, in front of the wall; `up`: how high over it the beams turn. */
export function drawbridge( { wide = 3, long = 4.6, up = 4.4, sill = [ 0, 0 ], high = 0.05, back = 2.2 }: { wide?: number; long?: number; up?: number; sill?: Corner; high?: number; back?: number } = {} ): Skeleton {

	const [ x, z ] = sill, e = wide / 2 - 0.12;
	return bones( {
		floors: [ { as: 'landing', of: 'deck', corners: box( wide, long, [ x, z + long / 2 ] ), holes: [], top: high, thick: 0.26, way: [ 1, 0, 0 ] } ],
		bars: [ ...[ - e, e ].flatMap( ( a ): Bar[] => [ { as: 'beam', of: 'beam', from: [ x + a, high + up, z - back ], to: [ x + a, high + up, z + long - 0.15 ], high: 0.26, wide: 0.2 }, { as: 'tie', of: 'chain', from: [ x + a, high + up - 0.13, z + long - 0.3 ], to: [ x + a, high + 0.02, z + long - 0.3 ], high: 0.1, wide: 0.1 } ] ), { as: 'beam', of: 'beam', from: [ x - e, high + up, z - back + 0.15 ], to: [ x + e, high + up, z - back + 0.15 ], high: 0.22, wide: 0.22 }, { as: 'beam', of: 'beam', from: [ x - e, high + up, z + long - 0.55 ], to: [ x + e, high + up, z + long - 0.55 ], high: 0.16, wide: 0.16 }, ...[ - 0.42, 0, 0.42 ].map( ( t ): Bar => ( { as: 'beam', of: 'beam', from: [ x + t * wide, high - 0.35, z ], to: [ x + t * wide, high - 0.35, z + long ], high: 0.2, wide: 0.18 } ) ) ],
	} );

}
