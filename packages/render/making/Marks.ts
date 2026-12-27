// What a mould, a hand or a tool leaves on a flat face: how far each place of it stands out or lies
// in, metres.
//
// A place on a face is given by where it lies from the face's middle, `u` along the part or its longer
// way and `v` across that, and the face by half its size. All of it is a function of the place and a
// seed, so a mark runs on over whatever has not been broken off.
import { noise3, smoothstep } from '../util/noise.ts';
import { chance } from '../ground/Mass.ts';

/** The rows of short grooves a chisel leaves on dressed stone: each struck by itself, deep where the edge bit and running out. */
export interface Strokes {
	kind: 'strokes';
	/** the way they run from `u`, radians; how far apart, how long and how deep one is, metres */
	way: number;
	apart: number;
	long: number;
	deep: number;
	/** how evenly they lie, 0 to 1, and how much of the field has them: between them the stone shows as it broke */
	sure: number;
	share: number;
	/** a border dressed flat first, its strokes square to the edge: how wide, and how far its strokes lie apart, metres; the field within stands out of it by `proud` */
	margin?: { wide: number; apart: number; proud: number };
}

/** The creases of a clot of clay thrown into a mould: they wander along the face, a lip on their upper side. */
export interface Folds {
	kind: 'folds';
	/** how far apart, how long before they bend or end, and how deep, metres; how much of the face has them, 0 to 1 */
	apart: number;
	long: number;
	deep: number;
	share: number;
}

/** What a board or a wire drawn along the soft face leaves: fine lines, and here and there the furrow of a grit it dragged. */
export interface Drawn {
	kind: 'drawn';
	apart: number;
	long: number;
	high: number;
	/** furrows: how many on a metre across the face, how long and how deep, metres */
	grit: { per: number; long: number; deep: number };
}

/** The print of the cloth the clay lay on. */
export interface Cloth {
	kind: 'cloth';
	apart: number;
	high: number;
}

/** The shallow arcs of a hand or a trowel that smoothed the soft face, each running over the last. */
export interface Swept {
	kind: 'swept';
	/** how broad one stroke is, how long before the next lies over it, and how high the ridge at its side stands, metres */
	wide: number;
	long: number;
	high: number;
	/** the lines in it that fingers or grit have drawn: how far apart and how deep, metres */
	lines?: { apart: number; deep: number };
}

/** The rings that fingers draw up a pot while the wheel turns: across the way the part runs, none as broad as the next, with the fine lines of the skin in them. */
export interface Thrown {
	kind: 'thrown';
	/** how far apart they lie and how high one stands, metres */
	apart: number;
	high: number;
}

export type Side = 'top' | 'under' | 'sides' | 'ends';
export type Mark = ( Strokes | Folds | Drawn | Cloth | Swept | Thrown ) & { on: readonly Side[] };

const key = ( i: number, j: number, seed: number ): number => Math.imul( i, 73856093 ) ^ Math.imul( j, 19349663 ) ^ seed;

/** One place in rows of strokes that run along `b`, as deep as 1. */
function struck( a: number, b: number, apart: number, long: number, sure: number, seed: number ): number {

	let deep = 0;
	const row = Math.floor( b / long ), loose = 1 - sure;
	for ( let r = row - 1; r <= row + 1; r ++ ) {

		// (each row was begun anew, a little aside of the last)
		const shift = chance( key( r, 0, seed ), 1 ), at = a / apart + shift + 0.5 * loose * noise3( b / long * 0.7, a / apart * 0.13, r + shift * 50 ), k = Math.floor( at );
		for ( let i = k - 1; i <= k + 1; i ++ ) {

			const h = key( r, i, seed ), off = at - i - 0.5 + 0.7 * loose * ( chance( h, 2 ) - 0.5 ), from = ( r + 0.7 * loose * ( chance( h, 3 ) - 0.5 ) ) * long, length = long * ( 0.95 + 0.6 * loose * ( chance( h, 4 ) - 0.5 ) ), t = ( b - from ) / length;
			if ( t <= 0 || t >= 1 ) continue;
			const wide = 0.46 + 0.22 * loose * ( chance( h, 5 ) - 0.5 ), side = 1 - Math.abs( off ) / wide;
			if ( side <= 0 ) continue;
			// (the edge skips on a hard grain)
			deep = Math.max( deep, Math.min( 1, side * 1.25 ) * Math.min( 1, t / 0.12 ) * ( 1 - 0.75 * t * t ) * ( 0.7 + 0.6 * chance( h, 6 ) ) * ( 0.85 + 0.9 * loose * noise3( b / 0.009, i * 3.7, r + 0.5 ) ) );

		}

	}
	return deep;

}

function strokes( n: Strokes, u: number, v: number, hu: number, hv: number, seed: number ): number {

	const c = Math.cos( n.way ), s = Math.sin( n.way ), o = seed % 983, here = smoothstep( - 0.08, 0.1, noise3( u / 0.085 + o, v / 0.06, 2.6 ) + 1.3 * n.share - 0.65 ), field = () => here > 0 ? - n.deep * here * struck( u * s - v * c, u * c + v * s, n.apart, n.long, n.sure, seed ) : 0;
	if ( ! n.margin ) return field();
	const { wide, apart, proud } = n.margin, eu = hu - Math.abs( u ), ev = hv - Math.abs( v ), e = Math.min( eu, ev ) + 0.0035 * noise3( u / 0.03, v / 0.03, seed % 97 );
	const within = smoothstep( wide - 0.0025, wide + 0.0025, e ), side = ( eu < ev ? 1 : 0 ) + ( ( eu < ev ? u : v ) > 0 ? 2 : 0 );
	const border = within < 1 ? - 0.3 * n.deep * struck( eu < ev ? v : u, e, apart, wide, n.sure, seed + 7 + side ) : 0;
	return within * ( proud + ( within > 0 ? field() : 0 ) ) + ( 1 - within ) * border;

}

function folds( n: Folds, u: number, v: number, seed: number ): number {

	const o = seed % 1009, U = u / n.long, V = v / n.apart, bend = 0.45 * noise3( U * 2.1, V * 0.7, o + 3.3 ), f = ( a: number, b: number ) => noise3( a, b, o );
	const here = smoothstep( - 0.1, 0.25, noise3( U * 0.9 + 5.1, V * 0.6, o + 9.7 ) + n.share * 1.2 - 0.6 );
	if ( here <= 0 ) return 0;
	const at = f( U, V + bend ), slope = ( f( U, V + bend + 0.06 ) - f( U, V + bend - 0.06 ) ) / ( 0.12 * n.apart ), off = at / ( Math.abs( slope ) + 0.25 / n.apart ), up = slope < 0 ? - off : off;
	// (what was folded over lies on what is under it: steep below, running out above)
	return n.deep * here * ( - Math.exp( - ( ( off / 0.0011 ) ** 2 ) ) + 0.55 * ( up > 0 ? Math.exp( - up / 0.0045 ) * smoothstep( 0, 0.0012, up ) : - 0.25 * Math.exp( up / 0.002 ) ) );

}

function drawn( n: Drawn, u: number, v: number, seed: number ): number {

	const o = seed % 1013, w = v + 0.004 * noise3( u / 0.12, v / 0.06, o );
	let h = n.high * ( 0.65 * noise3( w / n.apart, u / n.long, o + 1.7 ) + 0.5 * noise3( w / n.apart * 2.7, u / n.long * 1.9, o + 5.3 ) );
	const every = 1 / n.grit.per, i = Math.floor( w / every );
	for ( let k = i - 1; k <= i + 1; k ++ ) {

		const s = key( k, 1, seed ), at = ( k + chance( s, 1 ) ) * every, from = ( chance( s, 2 ) - 0.7 ) * 4 * n.grit.long, t = ( u - from ) / ( n.grit.long * ( 0.4 + 1.2 * chance( s, 3 ) ) ), wide = 0.0007 + 0.0016 * chance( s, 4 ) ** 2;
		if ( t <= 0 || t >= 1 ) continue;
		const d = Math.abs( w - at ) / wide;
		if ( d < 1.8 ) h += n.grit.deep * ( 0.4 + 0.8 * chance( s, 5 ) ) * Math.min( 1, 8 * ( 1 - t ) ) * Math.min( 1, 5 * t ) * ( d < 1 ? - ( 1 - d * d ) : 0.35 * ( 1 - Math.abs( d - 1.35 ) / 0.45 ) );

	}
	return h;

}

function cloth( n: Cloth, u: number, v: number, seed: number ): number {

	const o = seed % 997, a = ( u + 0.6 * n.apart * noise3( u / 0.03, v / 0.04, o ) ) / n.apart, b = ( v + 0.6 * n.apart * noise3( u / 0.04, v / 0.03, o + 7 ) ) / n.apart, over = ( Math.floor( a ) + Math.floor( b ) ) & 1, here = smoothstep( - 0.35, 0.2, noise3( u / 0.05, v / 0.05, o + 21 ) );
	return - n.high * here * ( over ? Math.sin( Math.PI * ( b - Math.floor( b ) ) ) : Math.sin( Math.PI * ( a - Math.floor( a ) ) ) );

}

function swept( n: Swept, u: number, v: number, seed: number ): number {

	const o = seed % 991, I = Math.floor( u / n.long ), J = Math.floor( v / n.wide );
	let top = - 1, h = 0;
	for ( let j = J - 2; j <= J + 2; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

		// (the stroke made last is the one that shows)
		const s = key( i, j, seed ), order = chance( s, 1 );
		if ( order <= top ) continue;
		const a = ( i + 0.5 + 0.6 * ( chance( s, 2 ) - 0.5 ) ) * n.long, b = ( j + 0.5 + 0.6 * ( chance( s, 3 ) - 0.5 ) ) * n.wide, way = 0.9 * ( chance( s, 4 ) - 0.5 ), c = Math.cos( way ), d = Math.sin( way ), x = ( u - a ) * c + ( v - b ) * d, y = ( v - b ) * c - ( u - a ) * d + 0.9 * x * x / n.long * ( chance( s, 5 ) - 0.5 );
		const across = y / ( 0.95 * n.wide ), along = x / ( 0.85 * n.long ), edge = Math.max( Math.abs( across ), Math.abs( along ) ** 3 );
		if ( edge >= 1 ) continue;
		top = order;
		h = n.high * ( - 0.5 * ( 1 - across * across ) + smoothstep( 0.8, 0.93, edge ) * smoothstep( 1, 0.95, edge ) + 0.35 * across * ( chance( s, 6 ) - 0.5 ) );
		if ( n.lines ) h -= n.lines.deep * Math.max( 0, noise3( y / n.lines.apart, x / n.long, o + j * 3.1 ) + 0.1 );

	}
	return h;

}

function thrown( n: Thrown, u: number, v: number, seed: number ): number {

	const o = seed % 1019, w = u / n.apart + 0.25 * noise3( u / 0.03, v / 0.12, o + 3 );
	return n.high * ( 0.9 * noise3( w, v / 0.4, o ) + 0.4 * noise3( w * 2.7, v / 0.3, o + 7 ) + 0.1 * noise3( w * 11, v / 0.2, o + 11 ) );

}

/** How far a face stands out at a place for one mark. */
export function markAt( n: Mark, u: number, v: number, hu: number, hv: number, seed: number ): number {

	switch ( n.kind ) {

		case 'strokes': return strokes( n, u, v, hu, hv, seed );
		case 'folds': return folds( n, u, v, seed );
		case 'drawn': return drawn( n, u, v, seed );
		case 'cloth': return cloth( n, u, v, seed );
		case 'swept': return swept( n, u, v, seed );
		case 'thrown': return thrown( n, u, v, seed );

	}

}
