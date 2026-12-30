// Bowls: water that stands level, each stretch of it in a bowl whose rim it has built itself, one over the other.
//
// They are found on the first level and taken as given on the finer ones, as streams and hollows are. A place belongs to the
// bowl whose water it is farthest in; whoever draws the water goes by the same rule ( packages/world/water/rivers.wgsl ), so
// that the water of each ends inside its rim. From that alone the ground is known at every place, however closely one looks.
import { layered, mix, ramp } from './maths.ts';

/** Its water lies round a line from a to b, `half` metres to all sides, and stands at `level`. It runs over at `out`, so `wide`, into the one that `to` lies in; or nowhere, with `wide` 0. */
export interface Bowl { a: [ number, number ]; b: [ number, number ]; half: number; level: number; deep: number; out: [ number, number ]; to: [ number, number ]; wide: number }

/** how wide a rim is between two of them, how high it stands over the water, how steeply it falls to a lower one, and how uneven its line is, metres; and how far its shore may reach into the water, against half its width */
const RIM = 5, OVER = 0.45, FALLS = 3.2, UNEVEN = 1.5, REACHES = 0.6;
/** so far round its water a bowl shapes the ground, metres, and over the last so many of them that sinks away under what lies there */
const ROUND = 9, ENDS = 3;
/** the side of the squares in which it is kept which are near, metres */
const SQUARE = 64;

/** how far a place is from the edge of a bowl's water, metres; below 0 in it */
export function pastOf( { a, b, half }: Bowl, x: number, z: number ): number {

	const dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ], l = dx * dx + dz * dz;
	let t = l > 0 ? ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / l : 0;
	t = t < 0 ? 0 : t > 1 ? 1 : t;
	const ex = x - a[ 0 ] - dx * t, ez = z - a[ 1 ] - dz * t;
	return Math.sqrt( ex * ex + ez * ez ) - half;

}

const nets = new WeakMap<Bowl[], Map<number, Bowl[]>>(), NONE: Bowl[] = [];
const keyOf = ( i: number, j: number ): number => ( i + 32768 ) * 65536 + j + 32768;

/** Those that may shape the ground at a place. */
export function bowlsNear( all: Bowl[], x: number, z: number ): Bowl[] {

	if ( ! all.length ) return NONE;
	let net = nets.get( all );
	if ( ! net ) {

		nets.set( all, net = new Map() );
		for ( const o of all ) {

			const r = o.half + ROUND + RIM, on = ( v: number ): number => Math.floor( v / SQUARE );
			for ( let j = on( Math.min( o.a[ 1 ], o.b[ 1 ] ) - r ); j <= on( Math.max( o.a[ 1 ], o.b[ 1 ] ) + r ); j ++ ) for ( let i = on( Math.min( o.a[ 0 ], o.b[ 0 ] ) - r ); i <= on( Math.max( o.a[ 0 ], o.b[ 0 ] ) + r ); i ++ ) {

				const list = net.get( keyOf( i, j ) );
				if ( list ) list.push( o ); else net.set( keyOf( i, j ), [ o ] );

			}

		}

	}
	return net.get( keyOf( Math.floor( x / SQUARE ), Math.floor( z / SQUARE ) ) ) ?? NONE;

}

/** The bowl that a place belongs to, and how far it is from the edge of its water; null where none is near. */
export function bowlAt( all: Bowl[], x: number, z: number ): { bowl: Bowl; past: number } | null {

	let bowl: Bowl | null = null, past = Infinity;
	for ( const o of bowlsNear( all, x, z ) ) { const p = pastOf( o, x, z ); if ( p < past ) { past = p; bowl = o; } }
	return bowl && { bowl, past };

}

/** How high the ground lies that bowls have shaped, metres, or - Infinity where they have not. */
export function shapedAt( all: Bowl[], x: number, z: number, seed: number ): number {

	const own = bowlAt( all, x, z );
	if ( ! own || own.past > ROUND ) return - Infinity;
	const { bowl, past } = own, wander = UNEVEN * layered( x, z, 11, 3, seed + 151 );
	let near = Infinity, high = - Infinity;
	for ( const o of bowlsNear( all, x, z ) ) if ( o !== bowl ) {

		const off = 0.5 * ( pastOf( o, x, z ) - past );
		near = Math.min( near, off );
		// (a higher one's rim falls down to this one's floor)
		if ( o.level > bowl.level ) high = Math.max( high, o.level + OVER - FALLS * Math.max( 0, off + wander * 0.4 ) );

	}
	// (how far inside its water's edge)
	const inside = Math.min( near - 0.5 * RIM, - past ) + wander - REACHES * bowl.half * Math.max( 0, 0.1 + 1.1 * layered( x, z, 1.2 * bowl.half + 6, 3, seed + 153 ) );
	const dx = x - bowl.out[ 0 ], dz = z - bowl.out[ 1 ], lip = bowl.wide ? 1 - ramp( 0.5 * bowl.wide, bowl.wide, Math.sqrt( dx * dx + dz * dz ) ) : 0;
	let y = bowl.level + ( inside > 0 ? - bowl.deep * ramp( - 1.5, 0.5 * bowl.half, inside ) : mix( 0, OVER * ( 1 + 0.6 * layered( x, z, 5, 2, seed + 152 ) ), Math.min( 1, - inside ) ) );
	if ( lip > 0 ) y = mix( y, Math.min( y, bowl.level - 0.25 ), lip );
	return Math.max( y, high ) - 2.5 * Math.max( 0, past - ROUND + ENDS );

}

/** Those that shape the ground in a square. */
export const bowlsIn = ( all: Bowl[], x0: number, z0: number, x1: number, z1: number ): Bowl[] => {

	const near = ( { a, b, half }: Bowl ): boolean => { const r = half + ROUND + RIM; return Math.max( a[ 0 ], b[ 0 ] ) + r > x0 && Math.min( a[ 0 ], b[ 0 ] ) - r < x1 && Math.max( a[ 1 ], b[ 1 ] ) + r > z0 && Math.min( a[ 1 ], b[ 1 ] ) - r < z1; };
	return all.length ? all.filter( near ) : NONE;

};
