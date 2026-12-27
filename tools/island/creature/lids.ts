// An eye's lids: the two edges of its opening, on the ball that they arch over. The body's skin is pulled
// onto them, and the short hair round the eye is laid by them.
import { add, blend, type Vec, unit } from '../../../packages/render/creature/Vec.ts';

export interface Lids {
	/** the eyeball's middle and its radius, and how far from its middle the lids arch over it */
	at: Vec;
	ball: number;
	lid: number;
	/** which way they open, and the way from their inner corner to the outer one */
	out: Vec;
	across: Vec;
	/** how high the upper one's edge and the lower one's stand along that way; the first and the last are the corners */
	edge: { at: number; top: number; bottom: number }[];
	/** which way is up there: straight up, if it is not told; square to the other two, where an eye looks up or down */
	up?: Vec;
}

/** How an eye is cut against another: so many times as long from corner to corner and as wide open, its outer corner so many degrees higher. */
export interface Cut { long?: number; open?: number; slant?: number }

/** How far over and under its ball's middle an eye may open, in the ball's radius: beyond that one sees past the ball into the head. */
const OPEN = 0.88;

export function recut<L extends Pick<Lids, 'at' | 'ball' | 'edge' | 'up'>>( lids: L, { long = 1, open = 1, slant = 0 }: Cut ): L {

	const rise = Math.tan( slant * Math.PI / 180 ), edge = lids.edge.map( ( { at, top, bottom } ) => ( { at: at * long, top: top * open + at * long * rise, bottom: bottom * open + at * long * rise } ) );
	// ( an eye that opens far more to one side of its corners than to the other: the ball sits in the middle of the opening, as far as it has to )
	const most = OPEN * lids.ball, top = Math.max( ...edge.map( ( e ) => e.top ) ), bottom = Math.min( ...edge.map( ( e ) => e.bottom ) ), middle = ( top + bottom ) / 2, by = top > most ? Math.max( 0, Math.min( top - most, middle ) ) : bottom < - most ? Math.min( 0, Math.max( bottom + most, middle ) ) : 0, less = Math.min( 1, most / Math.max( top - by, by - bottom ) );
	return { ...lids, at: add( lids.at, lids.up ?? [ 0, 1, 0 ], by ), edge: edge.map( ( e ) => ( { at: e.at, top: ( e.top - by ) * less, bottom: ( e.bottom - by ) * less } ) ) };

}

/** The two edges, from the inner corner to the outer one: on the ball, and off it straight at the corners, where both end in one point. */
export function lidLines( { at, lid, out, across, edge, up: high = [ 0, 1, 0 ] }: Lids ): { above: Vec[]; below: Vec[] } {

	const O = unit( out ), A = unit( across ), near = 0.73 * lid, height = Math.sqrt( lid ** 2 - near ** 2 ), deep = ( r: number ) => r < near ? Math.sqrt( lid ** 2 - r * r ) : height - ( r - near ) * near / height;
	const place = ( along: number, up: number ) => add( add( add( at, A, along ), high, up ), O, deep( Math.hypot( along, up ) ) ), above = edge.map( ( e ) => place( e.at, e.top ) ), below = edge.map( ( e ) => place( e.at, e.bottom ) );
	for ( const i of [ 0, edge.length - 1 ] ) above[ i ] = below[ i ] = blend( above[ i ], below[ i ], 0.5 );
	return { above, below };

}
