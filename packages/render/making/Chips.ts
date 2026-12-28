// What the edges of a part have lost: shallow scoops, each a ball with a ragged face, taken out along an
// edge or off a corner.
//
// They are looked up by cells, so that a wall's worth of them costs a place no more than the few that
// can reach it.
import { noise3, type Rng } from '../util/noise.ts';
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { Span } from '../vegetation/grown/Ring.ts';

/** The chips of a part: how many on a metre of its edges, how deep one goes, metres, the small ones being the many, and how many times as long as deep. */
export interface Chips { per: number; deep: Span; long: Span }

/** A ball that takes a scoop out of an edge, ragged by `rag` in waves of `wave` metres. */
export interface Scoop { x: number; y: number; z: number; r: number; rag: number; wave: number; own: number }

/** the side of a cell, metres; a cliff's are larger, or there would be millions, and more than their numbers can tell apart */
const CELL = 0.012;

/** A scoop at a place on an edge that takes `deep` off it and is `wide` across there; `way` looks out of the part, a unit vector. */
export function scoopAt( at: Readonly<Vec>, way: Readonly<Vec>, deep: number, wide: number, rng: Rng ): Scoop {

	const r = Math.max( deep, ( wide * wide / 4 + deep * deep ) / ( 2 * deep ) ), k = r - deep;
	return { x: at[ 0 ] + way[ 0 ] * k, y: at[ 1 ] + way[ 1 ] * k, z: at[ 2 ] + way[ 2 ] * k, r, rag: 0.34 * deep, wave: Math.max( 0.004, 0.3 * wide ), own: rng() * 100 };

}

/** How far inside the deepest of the scoops a place lies, metres, far below 0 where there is none. `low` and `high`: the box the part lies in; `trusted`: how far off a scoop may be left out of the answer. */
export function scooped( scoops: readonly Scoop[], low: Readonly<Vec>, high: Readonly<Vec>, trusted: number ): ( x: number, y: number, z: number ) => number {

	const across = Math.max( ...[ 0, 1, 2 ].map( ( a ) => Math.max( Math.abs( low[ a ] ), Math.abs( high[ a ] ) ) ) ), cell = Math.max( CELL, across / 500, trusted > 0.1 ? trusted : 0 );
	const cells = new Map<number, Scoop[]>(), key = ( x: number, y: number, z: number ) => ( x + 512 ) * 1048576 + ( y + 512 ) * 1024 + z + 512;
	for ( const c of scoops ) {

		// (in every cell from which the net might miss it, and only where it can reach into the part)
		const reach = c.r + c.rag + trusted, at = [ c.x, c.y, c.z ], from = at.map( ( v, a ) => Math.floor( Math.max( v - reach, low[ a ] - cell ) / cell ) ), to = at.map( ( v, a ) => Math.floor( Math.min( v + reach, high[ a ] + cell ) / cell ) );
		for ( let x = from[ 0 ]; x <= to[ 0 ]; x ++ ) for ( let y = from[ 1 ]; y <= to[ 1 ]; y ++ ) for ( let z = from[ 2 ]; z <= to[ 2 ]; z ++ ) {

			// (a cell all of which lies outside the ball has none of it)
			if ( Math.hypot( ( x + 0.5 ) * cell - c.x, ( y + 0.5 ) * cell - c.y, ( z + 0.5 ) * cell - c.z ) > reach + 0.87 * cell ) continue;
			const k = key( x, y, z ), list = cells.get( k );
			if ( list ) list.push( c );
			else cells.set( k, [ c ] );

		}

	}
	return ( x, y, z ) => {

		let d = - Infinity;
		for ( const c of cells.get( key( Math.floor( x / cell ), Math.floor( y / cell ), Math.floor( z / cell ) ) ) ?? [] ) {

			const { wave: w, own: o } = c;
			d = Math.max( d, c.r - Math.hypot( x - c.x, y - c.y, z - c.z ) + c.rag * ( noise3( x / w + o, y / w, z / w ) + 0.45 * noise3( x / w * 2.7, y / w * 2.7 + o, z / w * 2.7 ) ) );

		}
		return d;

	};

}
