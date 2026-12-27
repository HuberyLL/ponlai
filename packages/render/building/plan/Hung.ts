// A cloth hung between poles and pulled by its ropes into the shape it takes: the roof of a tent, an awning, a
// sail, the cover of a stall, a banner.
//
// Nobody draws that shape. One says where the cloth is held, on a pole's head, along a beam, by a rope at its
// edge, and how hard its edges and its bands are pulled; where the rest of it comes to lie follows from that.
// It is found as the form of a net under tension whose every thread is told its pull for each metre of its
// length ( the force density method, Schek 1974 ): one set of linear equations, so the same cloth hangs the
// same way every time. A cloth that is slack or heavy sags, one in the wind bellies out.
//
// Everything is measured against the pull in the cloth itself. A rope sewn into the edge that pulls as hard as
// so many metres of cloth is an arc of that radius between two places where it is held: 1 is deeply cut in,
// 10 nearly straight.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { Named } from './Skeleton.ts';

/** A place on the cloth as it lay flat, 0 to 1 along it and 0 to 1 across. */
export type OnCloth = readonly [ along: number, across: number ];
/** Where a place of the cloth is held; with `to` everything between two places, along the straight line from the one to the other. */
export interface Held { on: OnCloth; at: Vec; to?: { on: OnCloth; at: Vec } }
/** A rope that pulls at it: from the cloth to a peg in the ground, to a pole, to a wall. `by`: it goes round something on its way; `slack`: how far its middle hangs under the straight line, metres. */
export interface Cord extends Named { from: Vec; by?: readonly Vec[]; to: Vec; thick: number; slack?: number }
export interface Hung extends Named {
	/** how long and how broad it is, metres, about: what it is drawn by, not what it is stretched to */
	size: readonly [ number, number ];
	held: readonly Held[];
	/** how hard its four edges are pulled, as metres of cloth: at its beginning, its end, and along its two sides; the same for all if one */
	rim?: number | readonly [ begins: number, ends: number, one: number, other: number ];
	/** bands sewn on across it or along it, which take the pull of the ropes */
	bands?: ReadonlyArray<{ along?: number; across?: number; pull: number }>;
	/** what a square metre weighs against its pull: a taut one 0.01, a slack one 0.1 */
	sags?: number;
	/** the wind's push on a square metre, against its pull */
	blown?: Vec;
	/** its beginning is sewn to its end: a cover that goes all round */
	closed?: boolean;
	/** broader than the line it hangs from: folds so far apart and so deep, which begin at the first of its sides and are whole at the other */
	folds?: { apart: number; deep: number };
	ropes?: readonly Cord[];
	/** how fine its net is, metres */
	cell?: number;
}
export interface Taut { nu: number; nv: number; closed: boolean; points: Float64Array }

const NETS = new WeakMap<Hung, Taut>();
/** The net a cloth comes to rest as. */
export function tautOf( n: Hung ): Taut {

	const known = NETS.get( n );
	if ( known ) return known;
	const { size: [ long, wide ], held, rim = 4, bands = [], sags = 0.015, blown = [ 0, 0, 0 ], closed = false, cell = Math.max( 0.08, Math.min( 0.3, Math.min( long, wide ) / 10 ) ) } = n, nu = Math.max( 4, Math.round( long / cell ) ), nv = Math.max( 4, Math.round( wide / cell ) ), du = long / nu, dv = wide / nv, m = closed ? nu : nu + 1, count = m * ( nv + 1 ), x = new Float64Array( 3 * count ), fast = new Uint8Array( count );
	const near = ( [ u, v ]: OnCloth ) => [ Math.round( u * nu ), Math.round( v * nv ) ] as const, hold = ( i: number, j: number, at: Vec ) => { const k = ( closed ? i % nu : i ) + j * m; fast[ k ] = 1; x.set( at, 3 * k ); };
	for ( const { on, at, to } of held ) {

		const [ i, j ] = near( on );
		if ( ! to ) { hold( i, j, at ); continue; }
		const [ p, q ] = near( to.on ), steps = Math.max( 1, Math.abs( p - i ), Math.abs( q - j ) );
		for ( let k = 0; k <= steps; k ++ ) { const t = k / steps; hold( Math.round( i + ( p - i ) * t ), Math.round( j + ( q - j ) * t ), [ at[ 0 ] + ( to.at[ 0 ] - at[ 0 ] ) * t, at[ 1 ] + ( to.at[ 1 ] - at[ 1 ] ) * t, at[ 2 ] + ( to.at[ 2 ] - at[ 2 ] ) * t ] ); }

	}
	// (what a thread pulls for each metre of its length: that of the breadth of cloth it stands for, half as much along an edge, and that of a rope or a band that runs in it)
	const edges = typeof rim === 'number' ? [ rim, rim, rim, rim ] : rim, alongAt = new Float64Array( nv + 1 ), acrossAt = new Float64Array( m );
	for ( let j = 0; j <= nv; j ++ ) alongAt[ j ] = ( j % nv ? 1 : 0.5 ) * dv / du + ( j ? j === nv ? edges[ 3 ] : 0 : edges[ 2 ] ) / du;
	for ( let i = 0; i < m; i ++ ) acrossAt[ i ] = ( closed || i % nu ? 1 : 0.5 ) * du / dv + ( closed || i % nu ? 0 : ( i ? edges[ 1 ] : edges[ 0 ] ) / dv );
	for ( const { along, across, pull } of bands ) { if ( across !== undefined ) alongAt[ Math.round( across * nv ) ] += pull / du; if ( along !== undefined ) acrossAt[ Math.round( along * nu ) % m ] += pull / dv; }
	const area = du * dv, load = [ blown[ 0 ] * area, ( blown[ 1 ] - sags ) * area, blown[ 2 ] * area ];
	/** what the threads do to a net: at every free place the sum of their pulls */
	const pulled = ( from: Float64Array, to: Float64Array, own: Float64Array, only: boolean ) => {

		to.fill( 0 );
		for ( let j = 0; j <= nv; j ++ ) for ( let i = 0; i < m; i ++ ) {

			const k = i + j * m, next = closed ? ( i + 1 ) % nu + j * m : i < nu ? k + 1 : - 1, over = j < nv ? k + m : - 1;
			for ( const [ o, q ] of [ [ next, alongAt[ j ] ], [ over, acrossAt[ i ] ] ] ) {

				if ( o < 0 ) continue;
				if ( ! only ) { own[ k ] += q; own[ o ] += q; }
				for ( let c = 0; c < 3; c ++ ) { const d = q * ( from[ 3 * k + c ] - from[ 3 * o + c ] ); if ( ! fast[ k ] ) to[ 3 * k + c ] += d; if ( ! fast[ o ] ) to[ 3 * o + c ] -= d; }

			}

		}

	};
	// (it begins at the middle of what holds it; then conjugate gradients, which such a net needs a few hundred steps of)
	let some = 0;
	const mid = [ 0, 0, 0 ];
	for ( let k = 0; k < count; k ++ ) if ( fast[ k ] ) { some ++; for ( let c = 0; c < 3; c ++ ) mid[ c ] += x[ 3 * k + c ]; }
	if ( ! some ) throw new Error( `nothing holds the cloth ${ n.of ?? '' }` );
	for ( let k = 0; k < count; k ++ ) if ( ! fast[ k ] ) for ( let c = 0; c < 3; c ++ ) x[ 3 * k + c ] = mid[ c ] / some;
	const own = new Float64Array( count ), r = new Float64Array( 3 * count ), z = new Float64Array( 3 * count ), p = new Float64Array( 3 * count ), a = new Float64Array( 3 * count ), dot = ( f: Float64Array, g: Float64Array ) => { let t = 0; for ( let i = 0; i < f.length; i ++ ) t += f[ i ] * g[ i ]; return t; };
	pulled( x, r, own, false );
	for ( let k = 0; k < count; k ++ ) for ( let c = 0; c < 3; c ++ ) { const i = 3 * k + c; r[ i ] = fast[ k ] ? 0 : load[ c ] - r[ i ]; p[ i ] = z[ i ] = r[ i ] / own[ k ]; }
	let rz = dot( r, z );
	const least = 1e-14 * Math.max( 1e-12, rz );
	for ( let turn = 0; turn < 6 * ( nu + nv ) + 200 && rz > least; turn ++ ) {

		pulled( p, a, own, true );
		const step = rz / dot( p, a );
		for ( let i = 0; i < x.length; i ++ ) { x[ i ] += step * p[ i ]; r[ i ] -= step * a[ i ]; z[ i ] = r[ i ] / own[ Math.floor( i / 3 ) ]; }
		const next = dot( r, z ), k = next / rz;
		for ( let i = 0; i < p.length; i ++ ) p[ i ] = z[ i ] + k * p[ i ];
		rz = next;

	}
	const out = { nu, nv, closed, points: x };
	NETS.set( n, out );
	return out;

}

/** A smooth way through four places in a row. */
const through = ( a: number, b: number, c: number, d: number, t: number ) => 0.5 * ( 2 * b + ( c - a ) * t + ( 2 * a - 5 * b + 4 * c - d ) * t * t + ( 3 * b - a - 3 * c + d ) * t * t * t );

/** Where a place of the cloth has come to lie, 0 to 1 along it and across. */
export function onCloth( { nu, nv, closed, points }: Taut, u: number, v: number ): Vec {

	const x = closed ? ( ( u % 1 ) + 1 ) % 1 * nu : Math.max( 0, Math.min( nu - 1e-9, u * nu ) ), y = Math.max( 0, Math.min( nv - 1e-9, v * nv ) ), i = Math.floor( x ), j = Math.floor( y ), m = closed ? nu : nu + 1, end = closed ? Infinity : nu;
	const at = ( a: number, b: number, c: number ): number => {

		// (beyond an edge it goes on as straight as it came there)
		if ( a < 0 && ! closed ) return 2 * at( 0, b, c ) - at( - a, b, c );
		if ( a > end ) return 2 * at( nu, b, c ) - at( 2 * nu - a, b, c );
		if ( b < 0 ) return 2 * at( a, 0, c ) - at( a, - b, c );
		if ( b > nv ) return 2 * at( a, nv, c ) - at( a, 2 * nv - b, c );
		return points[ 3 * ( ( closed ? ( a + nu ) % nu : a ) + b * m ) + c ];

	};
	return [ 0, 1, 2 ].map( ( c ) => { const row = ( b: number ) => through( at( i - 1, b, c ), at( i, b, c ), at( i + 1, b, c ), at( i + 2, b, c ), x - i ); return through( row( j - 1 ), row( j ), row( j + 1 ), row( j + 2 ), y - j ); } ) as Vec;

}

/** The way out of a cloth at a place of it: to the left of its length as one looks along it from above its first side. */
export function offCloth( net: Taut, u: number, v: number ): Vec {

	const e = 0.25 / net.nu, f = 0.25 / net.nv, a = onCloth( net, net.closed ? u - e : Math.max( 0, u - e ), v ), b = onCloth( net, net.closed ? u + e : Math.min( 1, u + e ), v ), c = onCloth( net, u, Math.max( 0, v - f ) ), d = onCloth( net, u, Math.min( 1, v + f ) );
	const p = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], q = [ d[ 0 ] - c[ 0 ], d[ 1 ] - c[ 1 ], d[ 2 ] - c[ 2 ] ], n: Vec = [ q[ 1 ] * p[ 2 ] - q[ 2 ] * p[ 1 ], q[ 2 ] * p[ 0 ] - q[ 0 ] * p[ 2 ], q[ 0 ] * p[ 1 ] - q[ 1 ] * p[ 0 ] ], l = Math.hypot( ...n ) || 1;
	return [ n[ 0 ] / l, n[ 1 ] / l, n[ 2 ] / l ];

}

const mix = ( a: Readonly<Vec>, b: Readonly<Vec>, t: number ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ], far = ( a: Readonly<Vec>, b: Readonly<Vec> ) => Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] );

/** The line an edge of a hanging cloth has come to: its first side, its last, its beginning or its end. */
export const edgeOf = ( cloth: Hung, edge: 'one' | 'other' | 'begins' | 'ends', n = 12, from = 0, to = 1 ): Vec[] => { const net = tautOf( cloth ); return Array.from( { length: n + 1 }, ( _, k ) => { const t = from + ( to - from ) * k / n; return edge === 'one' ? onCloth( net, t, 0 ) : edge === 'other' ? onCloth( net, t, 1 ) : edge === 'begins' ? onCloth( net, 0, t ) : onCloth( net, 1, t ); } ); };
const longOf = ( line: readonly Vec[] ) => line.slice( 1 ).reduce( ( t, p, i ) => t + far( line[ i ], p ), 0 );
/** Holds along lines through places: line `k` lies at its own share of the cloth, the places evenly over what is left. */
export const heldAlong = ( line: readonly Vec[], on: ( t: number ) => OnCloth ): Held[] => line.slice( 1 ).map( ( at, k ): Held => ( { on: on( k / ( line.length - 1 ) ), at: line[ k ], to: { on: on( ( k + 1 ) / ( line.length - 1 ) ), at } } ) );

/** A cloth over a row of poles, beside one another or all round: each a line from the top of the cloth to its foot, seen from outside from left to right. A pointed tent, a round one, a wagon's cover over its hoops. */
export const overPoles = ( poles: ReadonlyArray<readonly Vec[]>, { of = 'cover', closed = false, sags = 0.01, rim = 5, folds, between = 4, ropes }: { of?: string; closed?: boolean; /** how many cells of its net there are from pole to pole */ between?: number } & Pick<Hung, 'sags' | 'rim' | 'folds' | 'ropes'> = {} ): Hung => {

	const n = closed ? poles.length : poles.length - 1, across = ( t: number ) => { const at = poles.map( ( p ) => p[ Math.round( t * ( p.length - 1 ) ) ] ); return longOf( closed ? [ ...at, at[ 0 ] ] : at ); }, long = Math.max( across( 0 ), across( 1 ) ), wide = Math.max( ...poles.map( longOf ) );
	return { of, closed, sags, rim, folds, ropes, size: [ long, wide ], cell: Math.min( long / n / between, wide / 8 ), held: poles.flatMap( ( line, k ) => heldAlong( line, ( t ) => [ k / n, t ] ) ) };

};

/** A curtain, a banner, the side of a tent, the strip along an awning: it hangs from a line, down to a foot that is pegged along another. `foot`: that line, as many places as the first has, or how far it hangs straight down; `loose`: only its two lower corners are held. ( Something has to: a net under tension that nothing holds below draws itself up to where it hangs. ) */
export function curtain( top: readonly Vec[], foot: readonly Vec[] | number, { of = 'curtain', folds = { apart: 0.4, deep: 0.05 }, sags = 0.01, rim = 6, loose, blown, ropes }: { of?: string; loose?: boolean } & Pick<Hung, 'folds' | 'sags' | 'rim' | 'blown' | 'ropes'> = {} ): Hung {

	const low = typeof foot === 'number' ? top.map( ( [ x, y, z ] ): Vec => [ x, y - foot, z ] ) : foot, last = low.length - 1;
	return { of, size: [ longOf( top ), top.reduce( ( t, p, k ) => t + far( p, low[ k ] ), 0 ) / top.length ], held: [ ...heldAlong( top, ( t ) => [ t, 0 ] ), ...loose ? [ { on: [ 0, 1 ] as OnCloth, at: low[ 0 ] }, { on: [ 1, 1 ] as OnCloth, at: low[ last ] } ] : heldAlong( low, ( t ) => [ t, 1 ] ) ], folds, sags, rim, blown, ropes };

}

/** An awning before a front: laced along a line, as one sees that from outside, from left to right; carried at its outer edge by so many poles, or by the two arms of a frame; a strip of it hangs down there. `out`: how far it comes out and how much lower it is there. `heads`: the places of its outer edge that something has to hold. */
export function awning( from: Vec, to: Vec, [ x, y, z ]: Vec, { of = 'awning', poles = 2, skirt = 0.25, sags = 0.03, rim = 6 }: { of?: string; poles?: number; skirt?: number; sags?: number; rim?: number } = {} ): { cloths: Hung[]; heads: Vec[] } {

	const heads = Array.from( { length: poles }, ( _, k ): Vec => { const p = mix( from, to, k / ( poles - 1 ) ); return [ p[ 0 ] + x, p[ 1 ] + y, p[ 2 ] + z ]; } );
	const roof: Hung = { of, size: [ far( from, to ), Math.hypot( x, y, z ) ], held: [ { on: [ 0, 0 ], at: from, to: { on: [ 1, 0 ], at: to } }, ...heads.map( ( at, k ): Held => ( { on: [ k / ( poles - 1 ), 1 ], at } ) ) ], rim, sags };
	return { heads, cloths: skirt ? [ roof, curtain( edgeOf( roof, 'other' ), skirt, { of: `${ of } skirt`, folds: { apart: 0.34, deep: 0.02 } } ) ] : [ roof ] };

}

/** A sail or any cloth held only by its corners, three or four, bellying in the wind. `yard`: its head is laced along a spar. */
export const sail = ( corners: readonly [ Vec, Vec, Vec, Vec? ], { of = 'sail', rim = 5, blown = [ 0, 0, 0 ], sags = 0.005, yard = false, ropes }: { of?: string; yard?: boolean } & Pick<Hung, 'rim' | 'blown' | 'sags' | 'ropes'> = {} ): Hung => {

	// (one of three corners is drawn as if its foot were gathered in one place)
	const [ a, b, c, d = c ] = corners;
	return { of, size: [ ( far( a, b ) + far( d, c ) ) / 2, ( far( a, d ) + far( b, c ) ) / 2 ], held: [ ...yard ? [ { on: [ 0, 0 ] as OnCloth, at: a, to: { on: [ 1, 0 ] as OnCloth, at: b } } ] : [ { on: [ 0, 0 ] as OnCloth, at: a }, { on: [ 1, 0 ] as OnCloth, at: b } ], ...d === c ? [ { on: [ 0, 1 ] as OnCloth, at: c, to: { on: [ 1, 1 ] as OnCloth, at: c } } ] : [ { on: [ 1, 1 ] as OnCloth, at: c }, { on: [ 0, 1 ] as OnCloth, at: d } ] ], rim, blown, sags, ropes };

};
