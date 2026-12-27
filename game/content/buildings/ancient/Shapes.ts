// What the planners of the first stone buildings have in common: a body on its outline, what runs round its head, a
// flight of steps up it, a row of things.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Banding, type Bar, type Corner, type StairFlight as Flight, type Ground, type Recess, ringAt } from '../../../../packages/render/building.ts';

/** An oblong outline by its sides, its first side in front. */
export const oblong = ( x0: number, x1: number, z0: number, z1: number ): Corner[] => [ [ x0, z1 ], [ x1, z1 ], [ x1, z0 ], [ x0, z0 ] ];
/** The same about a middle. */
export const about = ( wide: number, deep: number, x = 0, z = 0 ): Corner[] => oblong( x - wide / 2, x + wide / 2, z - deep / 2, z + deep / 2 );
export const mass = ( of: string, corners: readonly Corner[], foot: number, high: number, by: Ground[ 'in' ] = 0, more: Partial<Ground> = {} ): Ground => ( { of, corners: [ ...corners ], foot, high, in: by, ...more } );
/** A moulding so high round the head of a body, or round it so high over its foot. */
export function crowned( g: Ground, of: string, high: number, at = g.high ): Banding {

	const ring = ringAt( g, at ), y = g.foot + at;
	return { of, at: 0, size: high, on: ring.map( ( [ x, z ], i ) => { const [ u, v ] = ring[ ( i + 1 ) % ring.length ]; return { from: [ x, y, z ] as Vec, to: [ u, y, v ] as Vec, thick: 0, head: [ [ 0, high ] ] as const }; } ) };

}
/** A round roll up each corner of a body. */
export function rolled( g: Ground, of: string, thick: number, corners: readonly number[] = g.corners.map( ( _, i ) => i ), high = g.high ): Bar[] {

	const head = ringAt( g, high );
	return corners.map( ( i ): Bar => ( { as: 'strut', of, from: [ g.corners[ i ][ 0 ], g.foot, g.corners[ i ][ 1 ] ], to: [ head[ i ][ 0 ], g.foot + high, head[ i ][ 1 ] ], high: thick, wide: thick } ) );

}
/** Steps from the ground up to an edge: `to` the middle of that edge, `away` the way they come down, their foot `run` metres out. */
export const flight = ( of: string, to: Vec, away: readonly [ number, number ], run: number, foot: number, wide: number, rise: number, more: Partial<Flight> = {} ): Flight => ( { of, from: [ to[ 0 ] + away[ 0 ] * run, foot, to[ 2 ] + away[ 1 ] * run ], to, wide, count: Math.max( 1, Math.round( ( to[ 1 ] - foot ) / rise ) ), open: false, ...more } );
/** `count` places about 0, so far apart. */
export const apart = ( count: number, by: number ): number[] => Array.from( { length: count }, ( _, k ) => ( k - ( count - 1 ) / 2 ) * by );
/** Hollows along one side of a body, all of one size. */
export const sunk = ( side: number, at: readonly number[], wide: Recess[ 'wide' ], foot: number, head: number, deep: number, more: Partial<Recess> = {} ): Recess[] => at.map( ( a ) => ( { side, at: a, wide, foot, head, deep, ...more } ) );
/** An outline whose square corners are taken in by two steps of so much: seen from afar the corner is round. */
export const notched = ( corners: readonly Corner[], by: number ): Corner[] => corners.flatMap( ( c, i ): Corner[] => {

	const n = corners.length, a = corners[ ( i + n - 1 ) % n ], b = corners[ ( i + 1 ) % n ], way = ( p: Corner ): Corner => { const l = Math.hypot( p[ 0 ] - c[ 0 ], p[ 1 ] - c[ 1 ] ); return [ ( p[ 0 ] - c[ 0 ] ) / l, ( p[ 1 ] - c[ 1 ] ) / l ]; }, u = way( a ), v = way( b ), put = ( p: number, q: number ): Corner => [ c[ 0 ] + ( u[ 0 ] * p + v[ 0 ] * q ) * by, c[ 1 ] + ( u[ 1 ] * p + v[ 1 ] * q ) * by ];
	return [ put( 2, 0 ), put( 2, 1 ), put( 1, 1 ), put( 1, 2 ), put( 0, 2 ) ];

} );
/** An outline with its corners rounded off in so many cuts. */
export const roundedOff = ( corners: readonly Corner[], by: number, cuts = 3 ): Corner[] => corners.flatMap( ( c, i ): Corner[] => {

	const n = corners.length, a = corners[ ( i + n - 1 ) % n ], b = corners[ ( i + 1 ) % n ], way = ( p: Corner ): Corner => { const l = Math.hypot( p[ 0 ] - c[ 0 ], p[ 1 ] - c[ 1 ] ); return [ ( p[ 0 ] - c[ 0 ] ) / l, ( p[ 1 ] - c[ 1 ] ) / l ]; }, u = way( a ), v = way( b );
	return Array.from( { length: cuts + 1 }, ( _, k ): Corner => { const t = k / cuts * Math.PI / 2, p = 1 - Math.sin( t ), q = 1 - Math.cos( t ); return [ c[ 0 ] + ( u[ 0 ] * p + v[ 0 ] * q ) * by, c[ 1 ] + ( u[ 1 ] * p + v[ 1 ] * q ) * by ]; } );

} );
