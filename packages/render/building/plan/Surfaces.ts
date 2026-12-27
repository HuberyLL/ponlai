// Surfaces that are bent both ways: a few drawn curves and what lies smoothly between them.
//
// Whoever designs one draws a row of curves, each through a few places, all the same way: the ribs of a hull, the
// contours of a hill, the edge of a roof and the line on the ground it comes down to. Between them the surface runs
// as a thin batten would, without a bend that jumps. A place given twice is a corner, and a curve given twice a
// crease from end to end. Seen from outside the curves go to the right, and the next one lies above the last.
//
// Everything else asks it, by two shares: so far along the curves ( `u` ) and so far from the first to the last
// ( `v` ), each from 0 to 1 and even in metres on the whole. Where is that place, which way does it look, how much is
// it bent there, how long is this line, where does it divide evenly, does the place lie in a cut. So panels, ribs, a
// net of glass, a stair or a course of stones lie on any surface alike, and no one is ever modelled by hand. It is a
// thing with a thickness: a place may be asked for so far under its face, and that is its inside.
//
// Vaults ( Vaults.ts ) are apart: they spring from the outline of a room and have no free edge. A surface is handed to
// what lays stones on those by `shellOf`.
import { type Vec, cross, dot, unit } from '../../vegetation/grown/Axis.ts';
import type { Point } from '../../making/Drawing.ts';
import type { Shell } from './Vaults.ts';

/** How it comes to one of its edges: `level`, as it runs out into the ground; `upright`, as it meets a wall; `x` or `z`, square to the plane that axis is square to, as it meets its own mirrored half there. */
export type End = 'level' | 'upright' | 'x' | 'z';
/** Something left out of it, round a closed line drawn on it in shares. `sharp`: that line has corners, or else it is bent smoothly through its places. */
export interface Cut { line: readonly Point[]; sharp?: boolean; of?: string }
export interface Curved {
	of?: string;
	/** its curves, each with as many places as the next: the same number along each belongs together */
	lines: ReadonlyArray<readonly Vec[]>;
	/** its curves close on themselves, the first place is not given again */
	round?: boolean;
	/** the last curve goes on to the first */
	ring?: boolean;
	/** how it comes to its first and its last curve, and to where the curves begin and end */
	ends?: { first?: End; last?: End; left?: End; right?: End };
	/** metres, inward from its face: the same all over, or so much from the first curve to the last */
	thick: number | readonly number[];
	cuts?: readonly Cut[];
	/** those of its edges that stand free and are seen: the first and the last curve, and where the curves begin and end */
	rims?: readonly Rim[];
	/** what lies on it or under it: rows of ribs, nets of bars, lines drawn on it */
	ribs?: readonly Ribbing[];
	nets?: readonly Meshing[];
	trails?: readonly Trail[];
	/** it is thought of only: ribs, nets and lines lie on it, but nothing covers it */
	bare?: boolean;
}
export type Rim = 'first' | 'last' | 'left' | 'right';
/** Ribs side by side, each going `across` from curve to curve or `along` as these do. Lists of numbers run evenly from its beginning to its end, or over the row, and change smoothly between. */
export interface Ribbing {
	of?: string;
	way: 'across' | 'along';
	/** how many, or how far apart at the most, metres; at both ends of the row there is one, unless it closes on itself */
	count?: number;
	apart?: number;
	/** where the row begins and ends, and where each rib does, in shares */
	row?: readonly [ number, number ];
	run?: readonly [ number, number ];
	/** how far it goes from its outer edge inward and how broad it is, metres, along its way */
	deep: readonly number[];
	wide: readonly number[];
	/** how far before the face its outer edge lies, metres, along its way */
	out?: readonly number[];
	/** how far before a cut it ends, metres: there is a frame round that */
	short?: number;
	/** how many times as deep and as far out one is as the next, over the row: no two alike */
	grows?: readonly number[];
}
/** How the cells of a net are shaped, and how large one is, along and across, metres. `triangles` and `rhombs` stand on their points where that is said by `stand`. */
export interface Netting { as: 'squares' | 'triangles' | 'rhombs' | 'six' | /** one cell for each cut, as large as that */ 'whole'; long: number; tall: number; within?: readonly [ number, number, number, number ]; /** how many cells further along the net has gone at the last curve */ lean?: number }

/** A net of bars over a part of it, and in its cells whatever its list says. */
export interface Meshing { of?: string; net: Netting; /** how far before the face the bars' outer edge lies, metres */ out?: number; /** it fills the surface's cuts, cut off where they end, instead of leaving them open */ fills?: boolean }
/** A line drawn on it in shares, for whatever goes along one: a strip of light, a gutter, a rail, a stair. */
export interface Trail { of?: string; line: readonly Point[]; closed?: boolean; sharp?: boolean; out?: number }

/** A surface that answers. */
export interface Surface {
	of: Curved;
	/** a place on it, `out` metres before its face, less than 0 behind it */
	at( u: number, v: number, out?: number ): Vec;
	/** which way it looks there */
	look( u: number, v: number ): Vec;
	/** where a step along its curves goes, and one across them: metres for a whole share */
	ways( u: number, v: number ): { along: Vec; across: Vec };
	/** how much it is bent along its curves and across them: one through the radius, above 0 where it stands out like a ball */
	bend( u: number, v: number ): Point;
	/** how far a place lies within a cut, metres, less than 0 outside all of them */
	open( u: number, v: number ): number;
	/** how thick it is there, metres */
	thick( u: number, v: number ): number;
	/** how long its curves are and how far it is across, metres, in the middle */
	long: number;
	wide: number;
	round: boolean;
	ring: boolean;
	/** where it is folded, in shares: corners that run across the curves, and creases that run along them */
	folds: { along: readonly number[]; across: readonly number[] };
	/** the line of each cut, in shares, with as many places as it takes */
	rounds: ReadonlyArray<readonly Point[]>;
}

const less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], far = ( a: Readonly<Vec>, b: Readonly<Vec> ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ), whole = ( v: number ) => v - Math.floor( v );
/** which of the three numbers of a place stand still at such an end */
const HELD: Readonly<Record<End, readonly number[]>> = { level: [ 1 ], upright: [ 0, 2 ], x: [ 1, 2 ], z: [ 0, 1 ] };

/** How fast a number changes at each of its knots, so that a curve through them bends without a jump. It is parted where two knots lie on one another. `still`: whether it stands still at its two ends; at a free end it goes on as it was bent. */
function slopes( knots: readonly number[], value: ( i: number ) => number, still: readonly [ boolean, boolean ], out: ( i: number, m: number ) => void ): void {

	const last = knots.length - 1;
	for ( let from = 0; from < last; ) {

		let to = from;
		while ( to < last && knots[ to + 1 ] - knots[ to ] > 1e-9 ) to ++;
		if ( to === from ) { if ( from === 0 || knots[ from ] - knots[ from - 1 ] < 1e-9 ) out( from, 0 ); from ++; continue; }
		const n = to - from, h = Array.from( { length: n }, ( _, k ) => knots[ from + k + 1 ] - knots[ from + k ] ), s = h.map( ( l, k ) => ( value( from + k + 1 ) - value( from + k ) ) / l ), free = [ ! ( still[ 0 ] && from === 0 ), ! ( still[ 1 ] && to === last ) ];
		if ( n === 1 && free[ 0 ] && free[ 1 ] ) { out( from, s[ 0 ] ); out( to, s[ 0 ] ); } else {

			// ( three numbers a row and what they come to, solved from the top down and back )
			const b: number[] = [], c: number[] = [], d: number[] = [];
			for ( let k = 0; k <= n; k ++ ) {

				const [ l, m, r, e ] = k === 0 ? ( free[ 0 ] ? ( n === 1 ? [ 0, 2, 1, 3 * s[ 0 ] ] : [ 0, 1, 1, 2 * s[ 0 ] ] ) : [ 0, 1, 0, 0 ] ) : k === n ? ( free[ 1 ] ? ( n === 1 ? [ 1, 2, 0, 3 * s[ 0 ] ] : [ 1, 1, 0, 2 * s[ n - 1 ] ] ) : [ 0, 1, 0, 0 ] ) : [ h[ k ], 2 * ( h[ k - 1 ] + h[ k ] ), h[ k - 1 ], 3 * ( h[ k ] * s[ k - 1 ] + h[ k - 1 ] * s[ k ] ) ];
				const w = k ? l / b[ k - 1 ] : 0;
				b.push( m - ( k ? w * c[ k - 1 ] : 0 ) );
				c.push( r );
				d.push( e - ( k ? w * d[ k - 1 ] : 0 ) );

			}
			let next = 0;
			for ( let k = n; k >= 0; k -- ) out( from + k, next = ( d[ k ] - ( k < n ? c[ k ] * next : 0 ) ) / b[ k ] );

		}
		from = to;
		if ( from < last ) from ++;

	}

}
/** how many places a closed curve is written on beyond where it closes, both ways, before its slopes are reckoned: what lies further off no longer tells */
const ON = 9;
/** The same for a row that may close on itself: the last knot is then the first again. */
function slopesRound( knots: readonly number[], value: ( i: number ) => number, round: boolean, still: readonly [ boolean, boolean ], out: ( i: number, m: number ) => void ): void {

	if ( ! round ) { slopes( knots, value, still, out ); return; }
	const n = knots.length - 1, all = knots[ n ], wide = Array.from( { length: n + 1 + 2 * ON }, ( _, k ) => { const i = k - ON, t = Math.floor( i / n ); return knots[ i - t * n ] + t * all; } );
	slopes( wide, ( k ) => value( ( ( k - ON ) % n + n ) % n ), [ false, false ], ( k, m ) => { if ( k >= ON && k <= ON + n ) out( k - ON, m ); } );

}

/** Where a value lies between its knots: which piece, and how far into it. */
function pieceOf( knots: readonly number[], t: number ): number {

	let a = 0, b = knots.length - 1;
	while ( b - a > 1 ) { const m = ( a + b ) >> 1; if ( knots[ m ] <= t ) a = m; else b = m; }
	// ( never one without a length: the last of several knots in one place begins the next piece )
	while ( a > 0 && knots[ a + 1 ] - knots[ a ] < 1e-9 ) a --;
	while ( a < knots.length - 2 && knots[ a + 1 ] - knots[ a ] < 1e-9 ) a ++;
	return a;

}
/** the shares of two places and two slopes in what lies between them, and of how fast that goes */
const between = ( s: number ) => [ ( 1 + 2 * s ) * ( 1 - s ) ** 2, s * ( 1 - s ) ** 2, s * s * ( 3 - 2 * s ), s * s * ( s - 1 ) ] as const, going = ( s: number ) => [ 6 * s * ( s - 1 ), ( 1 - s ) * ( 1 - 3 * s ), 6 * s * ( 1 - s ), s * ( 3 * s - 2 ) ] as const;

/** A smooth curve through places, by its length: the place at a share of the way. A place given twice is a corner. */
export function curveThrough( places: readonly Vec[], round = false ): ( t: number ) => Vec {

	const n = places.length, all = round ? [ ...places, places[ 0 ] ] : places, knots = [ 0 ];
	for ( let i = 1; i < all.length; i ++ ) knots.push( knots[ i - 1 ] + far( all[ i ], all[ i - 1 ] ) );
	const slope = all.map( (): Vec => [ 0, 0, 0 ] );
	for ( const e of [ 0, 1, 2 ] ) slopesRound( knots, ( i ) => all[ i % n ][ e ], round, [ false, false ], ( i, m ) => ( slope[ i ][ e ] = m ) );
	return ( t ) => {

		const s = ( round ? whole( t ) : Math.max( 0, Math.min( 1, t ) ) ) * knots[ knots.length - 1 ], i = pieceOf( knots, s ), h = knots[ i + 1 ] - knots[ i ] || 1, [ a, b, c, d ] = between( ( s - knots[ i ] ) / h );
		return [ 0, 1, 2 ].map( ( e ) => a * all[ i ][ e ] + b * h * slope[ i ][ e ] + c * all[ i + 1 ][ e ] + d * h * slope[ i + 1 ][ e ] ) as Vec;

	};

}

/** A number out of a list that runs evenly from 0 to 1, smoothly between. */
export function along( list: readonly number[], t: number ): number {

	if ( list.length < 2 ) return list[ 0 ] ?? 0;
	const x = Math.max( 0, Math.min( 1, t ) ) * ( list.length - 1 ), i = Math.min( list.length - 2, Math.floor( x ) ), s = x - i, [ p, a, b, q ] = [ i - 1, i, i + 1, i + 2 ].map( ( k ) => list[ Math.max( 0, Math.min( list.length - 1, k ) ) ] ), [ A, B, C, D ] = between( s );
	return A * a + B * ( b - p ) / 2 + C * b + D * ( q - a ) / 2;

}

/** Makes a drawn surface answer. */
export function surfaceOf( of: Curved ): Surface {

	const { lines, round = false, ring = false, ends = {}, cuts = [] } = of, rows = ring ? [ ...lines, lines[ 0 ] ] : lines, n = lines[ 0 ].length, columns = round ? n + 1 : n, m = rows.length;
	if ( rows.some( ( l ) => l.length !== n ) ) throw new Error( `the curves of '${ of.of ?? 'a surface' }' have not all the same number of places` );
	const on = ( j: number, i: number ) => rows[ j ][ i % n ], mean = ( count: number, step: ( k: number ) => number ) => { let t = 0; for ( let k = 0; k < count; k ++ ) t += step( k ); return t / count; };
	const us = [ 0 ], vs = [ 0 ];
	for ( let i = 1; i < columns; i ++ ) us.push( us[ i - 1 ] + mean( m, ( j ) => far( on( j, i ), on( j, i - 1 ) ) ) );
	for ( let j = 1; j < m; j ++ ) vs.push( vs[ j - 1 ] + mean( n, ( i ) => far( on( j, i ), on( j - 1, i ) ) ) );
	const long = us[ columns - 1 ], wide = vs[ m - 1 ], spot = ( j: number, i: number, e: number ) => 3 * ( j * columns + i ) + e, size = 3 * m * columns, P = new Float64Array( size ), Pu = new Float64Array( size ), Pv = new Float64Array( size ), Puv = new Float64Array( size ), held = ( end: End | undefined, e: number ) => end !== undefined && HELD[ end ].includes( e );
	for ( let j = 0; j < m; j ++ ) for ( let i = 0; i < columns; i ++ ) P.set( on( j, i ), spot( j, i, 0 ) );
	for ( const e of [ 0, 1, 2 ] ) {

		const u2 = [ held( ends.left, e ), held( ends.right, e ) ] as const, v2 = [ held( ends.first, e ), held( ends.last, e ) ] as const;
		for ( let j = 0; j < m; j ++ ) slopesRound( us, ( i ) => P[ spot( j, i, e ) ], round, u2, ( i, s ) => ( Pu[ spot( j, i, e ) ] = s ) );
		for ( let i = 0; i < columns; i ++ ) slopesRound( vs, ( j ) => P[ spot( j, i, e ) ], ring, v2, ( j, s ) => ( Pv[ spot( j, i, e ) ] = s ) );
		for ( let j = 0; j < m; j ++ ) slopesRound( us, ( i ) => Pv[ spot( j, i, e ) ], round, u2, ( i, s ) => ( Puv[ spot( j, i, e ) ] = s ) );

	}
	/** the place, and the ways along and across, metres a metre of the knots */
	const asked = ( u: number, v: number ): [ Vec, Vec, Vec ] => {

		const a = ( round ? whole( u ) : Math.max( 0, Math.min( 1, u ) ) ) * long, b = ( ring ? whole( v ) : Math.max( 0, Math.min( 1, v ) ) ) * wide, i = pieceOf( us, a ), j = pieceOf( vs, b ), hu = us[ i + 1 ] - us[ i ] || 1, hv = vs[ j + 1 ] - vs[ j ] || 1, s = ( a - us[ i ] ) / hu, t = ( b - vs[ j ] ) / hv, A = between( s ), B = between( t ), Ag = going( s ), Bg = going( t ), out: [ Vec, Vec, Vec ] = [ [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ];
		for ( let e = 0; e < 3; e ++ ) for ( let q = 0; q < 2; q ++ ) for ( let p = 0; p < 2; p ++ ) {

			const k = spot( j + q, i + p, e ), one = P[ k ], alongs = Pu[ k ] * hu, across = Pv[ k ] * hv, both = Puv[ k ] * hu * hv, x = 2 * p, y = 2 * q;
			out[ 0 ][ e ] += A[ x ] * B[ y ] * one + A[ x + 1 ] * B[ y ] * alongs + A[ x ] * B[ y + 1 ] * across + A[ x + 1 ] * B[ y + 1 ] * both;
			out[ 1 ][ e ] += ( Ag[ x ] * B[ y ] * one + Ag[ x + 1 ] * B[ y ] * alongs + Ag[ x ] * B[ y + 1 ] * across + Ag[ x + 1 ] * B[ y + 1 ] * both ) / hu;
			out[ 2 ][ e ] += ( A[ x ] * Bg[ y ] * one + A[ x + 1 ] * Bg[ y ] * alongs + A[ x ] * Bg[ y + 1 ] * across + A[ x + 1 ] * Bg[ y + 1 ] * both ) / hv;

		}
		return out;

	};
	const look = ( u: number, v: number ): Vec => {

		// ( where all curves run together in one place there is no way along: asked a little further in )
		for ( const e of [ 0, 1e-4, 1e-3, 1e-2, 5e-2 ] ) {

			const [ , a, b ] = asked( round ? u : u + ( u < 0.5 ? e : - e ), ring ? v : v + ( v < 0.5 ? e : - e ) ), w = cross( a, b ), l = Math.hypot( ...w );
			if ( l > 1e-3 * Math.max( 1e-3, Math.hypot( ...a ) * Math.hypot( ...b ) ) && Math.hypot( ...a ) > 1e-3 && Math.hypot( ...b ) > 1e-3 ) return [ w[ 0 ] / l, w[ 1 ] / l, w[ 2 ] / l ];

		}
		return [ 0, 1, 0 ];

	};
	const at = ( u: number, v: number, out = 0 ): Vec => { const p = asked( u, v )[ 0 ]; if ( ! out ) return p; const w = look( u, v ); return [ p[ 0 ] + out * w[ 0 ], p[ 1 ] + out * w[ 1 ], p[ 2 ] + out * w[ 2 ] ]; };
	const ways = ( u: number, v: number ) => { const [ , a, b ] = asked( u, v ); return { along: a.map( ( w ) => w * long ) as Vec, across: b.map( ( w ) => w * wide ) as Vec }; };
	const bend = ( u: number, v: number ): Point => {

		const w = look( u, v ), one = ( before: Vec, here: Vec, after: Vec ) => { const l = ( far( before, here ) + far( here, after ) ) / 2; return l < 1e-6 ? 0 : - dot( less( [ before[ 0 ] + after[ 0 ], before[ 1 ] + after[ 1 ], before[ 2 ] + after[ 2 ] ], [ 2 * here[ 0 ], 2 * here[ 1 ], 2 * here[ 2 ] ] ), w ) / ( l * l ); }, e = 0.01, U = round ? u : Math.max( e, Math.min( 1 - e, u ) ), V = ring ? v : Math.max( e, Math.min( 1 - e, v ) ), here = at( U, V );
		return [ one( at( U - e, V ), here, at( U + e, V ) ), one( at( U, V - e ), here, at( U, V + e ) ) ];

	};
	// ( a cut is asked in metres as they are in its own middle )
	const holes = cuts.map( ( { line, sharp } ) => {

		const curve = sharp ? null : curveThrough( line.map( ( [ u, v ] ): Vec => [ u * long, v * wide, 0 ] ), true ), ring2: Point[] = curve ? Array.from( { length: Math.max( 24, 6 * line.length ) }, ( _, k, ): Point => { const p = curve( k / Math.max( 24, 6 * line.length ) ); return [ p[ 0 ] / long, p[ 1 ] / wide ]; } ) : [ ...line ], u = ring2.map( ( p ) => p[ 0 ] ), v = ring2.map( ( p ) => p[ 1 ] ), box = [ Math.min( ...u ), Math.max( ...u ), Math.min( ...v ), Math.max( ...v ) ] as const, { along, across } = ways( ( box[ 0 ] + box[ 1 ] ) / 2, ( box[ 2 ] + box[ 3 ] ) / 2 ), ku = Math.max( 1e-3, Math.hypot( ...along ) ), kv = Math.max( 1e-3, Math.hypot( ...across ) );
		return { ring: ring2.map( ( [ a, b ] ): Point => [ a * ku, b * kv ] ), on: ring2, box, ku, kv };

	} );
	const open = ( u: number, v: number ): number => {

		let most = - 1e3;
		for ( const { ring: line, box: [ a0, a1, b0, b1 ], ku, kv } of holes ) for ( const turn of round ? [ 0, - 1, 1 ] : [ 0 ] ) {

			const a = ( u + turn ) * ku, b = v * kv, off = Math.max( a0 * ku - a, a - a1 * ku, b0 * kv - b, b - b1 * kv );
			if ( off > 1.5 ) { most = Math.max( most, - off ); continue; }
			let near = Infinity, inside = false;
			for ( let k = 0, l = line.length - 1; k < line.length; l = k ++ ) {

				const [ px, py ] = line[ l ], [ qx, qy ] = line[ k ], x = qx - px, y = qy - py, t = Math.max( 0, Math.min( 1, ( ( a - px ) * x + ( b - py ) * y ) / Math.max( 1e-12, x * x + y * y ) ) );
				near = Math.min( near, Math.hypot( px + x * t - a, py + y * t - b ) );
				if ( py > b !== qy > b && a < x * ( b - py ) / y + px ) inside = ! inside;

			}
			most = Math.max( most, inside ? near : - near );

		}
		return most;

	};
	const folded = ( knots: readonly number[] ) => knots.flatMap( ( k, i ) => i > 1 && i < knots.length - 1 && k - knots[ i - 1 ] < 1e-9 && k > 1e-6 && k < knots[ knots.length - 1 ] - 1e-6 ? [ k / knots[ knots.length - 1 ] ] : [] );
	return { of, rounds: holes.map( ( h ) => h.on ), folds: { along: folded( us ), across: folded( vs ) }, at, look, ways, bend, open, thick: ( _u, v ) => typeof of.thick === 'number' ? of.thick : along( of.thick, v ), long, wide, round, ring };

}

/** A line by its length: how long it is, and the share of it at which so many metres are gone. */
export function paced( line: ( t: number ) => Readonly<Vec>, steps = 64 ): { all: number; at: ( metres: number ) => number } {

	const run = [ 0 ];
	let last = line( 0 );
	for ( let i = 1; i <= steps; i ++ ) { const p = line( i / steps ); run.push( run[ i - 1 ] + far( p, last ) ); last = p; }
	const all = run[ steps ];
	return { all, at: ( s ) => { if ( all < 1e-9 ) return Math.max( 0, Math.min( 1, s ) ); const i = pieceOf( run, Math.max( 0, Math.min( all, s ) ) ); return ( i + Math.max( 0, Math.min( 1, ( s - run[ i ] ) / ( run[ i + 1 ] - run[ i ] || 1 ) ) ) ) / steps; } };

}

/** How a surface is divided into pieces: rows of `tall` one over another, pieces of `long` along each, metres, given way a little so that whole ones fill it. */
export interface Parting {
	long: number;
	tall: number;
	joint: number;
	/** how much further each row goes than the one under it, a share of a piece */
	shift?: number;
	/** each row has as many as go into it, and its joints stand anywhere over those of the next; if not, the joints run through from the first curve to the last */
	apart?: boolean;
	/** how many pieces further along the joints have gone when they come to the last curve: above 0 they lean to the right */
	lean?: number;
	/** the middle of a piece stands so many pieces' heights over its sides: a row of arrows */
	arrow?: number;
	/** the part of the surface that is laid, in shares: from where to where along it, and from where to where across */
	within?: readonly [ number, number, number, number ];
}
/** One of them: `to` says where a place on it, from 0 to 1 each way, lies on the surface. */
export interface Share { to: ( a: number, b: number ) => Point; long: number; tall: number; row: number; col: number }

/** Divides a surface. A piece that lies in a cut all over is left out. */
export function parts( s: Surface, { long, tall, joint, shift = 0, apart = false, lean = 0, arrow = 0, within = [ 0, 1, 0, 1 ] }: Parting ): Share[] {

	const [ u0, u1, v0, v1 ] = within, out: Share[] = [], on = ( v: number, steps = 64 ) => paced( ( t ) => s.at( u0 + ( u1 - u0 ) * t, v ), steps ), ups = [ 0.1, 0.35, 0.65, 0.9 ].map( ( t ) => paced( ( k ) => s.at( u0 + ( u1 - u0 ) * t, v0 + ( v1 - v0 ) * k ) ) ), up = ups.reduce( ( a, b ) => b.all > a.all ? b : a ), rows = Math.max( 1, Math.round( up.all / ( tall + joint ) ) ), v = ( k: number ) => v0 + ( v1 - v0 ) * ( k <= 0 ? 0 : k >= rows ? 1 : up.at( k * up.all / rows ) );
	const broadest = [ 0, 0.25, 0.5, 0.75, 1 ].map( ( k ) => on( v0 + ( v1 - v0 ) * k ) ).reduce( ( a, b ) => b.all > a.all ? b : a ), through = Math.max( 1, Math.round( broadest.all / ( long + joint ) ) ), closed = s.round && u0 === 0 && u1 === 1;
	for ( let row = 0; row < rows; row ++ ) {

		const middle = on( ( v( row ) + v( row + 1 ) ) / 2 ), count = apart ? Math.max( 1, Math.round( middle.all / ( long + joint ) ) ) : through, off = ( shift * row ) % 1, first = closed || off === 0 ? 0 : - 1;
		for ( let col = first; col < count; col ++ ) {

			/** a joint so many pieces along, at a height of so many rows */
			const line = ( k: number, h: number ): number => {

				const n = k + off + lean * h / rows, share = closed ? n / count : Math.max( 0, Math.min( 1, n / count ) );
				if ( ! apart ) return u0 + ( u1 - u0 ) * share;
				const t = Math.floor( share );
				return u0 + ( u1 - u0 ) * ( share >= 1 && ! closed ? 1 : t + middle.at( ( share - t ) * middle.all ) );

			}, m = line( col + 0.5, row + 0.5 ), w = far( s.at( line( col, row + 0.5 ), v( row + 0.5 ) ), s.at( line( col + 1, row + 0.5 ), v( row + 0.5 ) ) ), h = far( s.at( m, v( row ) ), s.at( m, v( row + 1 ) ) );
			if ( w < Math.max( 0.03, 2 * joint ) || h < 2 * joint ) continue;
			const to = ( a: number, b: number ): Point => {

				// ( half the joint is left on each side, as wide at the narrow end as at the broad one )
				const high = row + joint / 2 / h + b * ( 1 - joint / h ) + arrow * ( 1 - 2 * Math.abs( a - 0.5 ) ), V = v( high ), l = line( col, high ), r = line( col + 1, high ), room = Math.max( 1e-6, far( s.at( l, V ), s.at( r, V ) ) ), e = Math.min( 0.45, joint / 2 / room );
				return [ l + ( r - l ) * ( e + a * ( 1 - 2 * e ) ), V ];

			};
			if ( s.of.cuts?.length && [ 0, 0.25, 0.5, 0.75, 1 ].every( ( a ) => [ 0, 0.25, 0.5, 0.75, 1 ].every( ( b ) => s.open( ...to( a, b ) ) > 0 ) ) ) continue;
			out.push( { to, long: w - joint, tall: h - joint, row, col } );

		}

	}
	return out;

}

/** A line drawn on a surface: at a share of its way the place, the way on, the way the surface looks and the way to its left, so far before its face. */
export interface Track { long: number; closed: boolean; at: ( t: number, out?: number ) => { at: Vec; way: Vec; look: Vec; left: Vec; on: Point } }
/** `line`: its places in shares; it bends smoothly through them, or goes straight if there are two. */
export function trackOn( s: Surface, line: readonly Point[], { closed = false, sharp = false }: { closed?: boolean; sharp?: boolean } = {} ): Track {

	const all = closed ? [ ...line, line[ 0 ] ] : line, curve = sharp || line.length < 3 ? null : curveThrough( line.map( ( [ u, v ] ): Vec => [ u * s.long, v * s.wide, 0 ] ), closed ), run = [ 0 ];
	for ( let i = 1; i < all.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( ( all[ i ][ 0 ] - all[ i - 1 ][ 0 ] ) * s.long, ( all[ i ][ 1 ] - all[ i - 1 ][ 1 ] ) * s.wide ) );
	const raw = ( t: number ): Point => { if ( curve ) { const p = curve( t ); return [ p[ 0 ] / s.long, p[ 1 ] / s.wide ]; } const w = Math.max( 0, Math.min( 1, t ) ) * run[ run.length - 1 ], i = pieceOf( run, w ), k = ( w - run[ i ] ) / ( run[ i + 1 ] - run[ i ] || 1 ); return [ all[ i ][ 0 ] + ( all[ i + 1 ][ 0 ] - all[ i ][ 0 ] ) * k, all[ i ][ 1 ] + ( all[ i + 1 ][ 1 ] - all[ i ][ 1 ] ) * k ]; };
	const pace = paced( ( t ) => s.at( ...raw( t ) ), Math.max( 64, 8 * line.length ) ), on = ( t: number ) => raw( pace.at( ( closed ? whole( t ) : t ) * pace.all ) );
	return { long: pace.all, closed, at: ( t, out = 0 ) => {

		const p = on( t ), e = Math.min( 0.004, 0.02 / Math.max( 0.1, pace.all ) ), look = s.look( ...p ), way = unit( less( s.at( ...on( closed ? t + e : Math.min( 1, t + e ) ) ), s.at( ...on( closed ? t - e : Math.max( 0, t - e ) ) ) ) ), k = dot( way, look ), flat = unit( [ way[ 0 ] - k * look[ 0 ], way[ 1 ] - k * look[ 1 ], way[ 2 ] - k * look[ 2 ] ] );
		return { at: s.at( ...p, out ), way: flat, look, left: cross( look, flat ), on: p };

	} };

}

/** Where the ribs of a row lie: each a line on the surface in shares, how far over the row it stands from 0 to 1, and from where to where along its way it is: it stops where a cut is. */
export function ribsOf( s: Surface, { way, count, apart = 1, short = 0, row: [ r0, r1 ] = [ 0, 1 ], run: [ a, b ] = [ 0, 1 ] }: Ribbing ): Array<{ line: Point[]; over: number; from: number; to: number }> {

	const on = ( r: number, t: number ): Point => way === 'across' ? [ r, t ] : [ t, r ], closed = r1 - r0 > 0.9999 && ( way === 'across' ? s.round : s.ring ), row = [ 0.15, 0.5, 0.85 ].map( ( t ) => paced( ( k ) => s.at( ...on( r0 + ( r1 - r0 ) * k, a + ( b - a ) * t ) ), 96 ) ).reduce( ( p, q ) => q.all > p.all ? q : p ), n = count ?? Math.max( 1, Math.round( row.all / apart ) ) + ( closed ? 0 : 1 ), out: ReturnType<typeof ribsOf> = [];
	for ( let k = 0; k < n; k ++ ) {

		const over = closed ? k / n : n > 1 ? k / ( n - 1 ) : 0.5, r = r0 + ( r1 - r0 ) * ( n > 1 || closed ? row.at( over * row.all ) : 0.5 ), STEPS = 96, lies = ( t: number ) => ! s.of.cuts?.length || s.open( ...on( r, a + ( b - a ) * t ) ) <= - short, free = Array.from( { length: STEPS + 1 }, ( _, i ) => lies( i / STEPS ) );
		// ( just where it ends, between a place that is free and the next that is not )
		const end = ( i: number, j: number ) => { let [ p, q ] = [ i / STEPS, j / STEPS ]; for ( let k = 0; k < 7; k ++ ) { const m = ( p + q ) / 2; if ( lies( m ) ) p = m; else q = m; } return p; };
		for ( let i = 0; i <= STEPS; ) {

			if ( ! free[ i ] ) { i ++; continue; }
			let j = i;
			while ( j < STEPS && free[ j + 1 ] ) j ++;
			if ( j > i ) { const [ from, to ] = [ i ? end( i, i - 1 ) : 0, j < STEPS ? end( j, j + 1 ) : 1 ], m = Math.max( 2, Math.ceil( ( j - i ) / 4 ) ); out.push( { line: Array.from( { length: m + 1 }, ( _, q ) => on( r, a + ( b - a ) * ( from + ( to - from ) * q / m ) ) ), over, from, to } ); }
			i = j + 1;

		}

	}
	return out;

}

/** Its face as one of a vault's, for whatever is laid on those: courses of stone, tiles, straw. */
export const shellOf = ( s: Surface, inside = false ): Shell => { const p = s.at( 0.5, 0.5 ), w = s.look( 0.5, 0.5 ), e = - 1e3; return { patch: ( u, v ) => s.at( u, v, inside ? - s.thick( u, v ) : 0 ), round: s.round, faces: [ p[ 0 ] + e * w[ 0 ], p[ 1 ] + e * w[ 1 ], p[ 2 ] + e * w[ 2 ] ], away: ! inside, looks: ( u, v ) => { const l = s.look( u, v ), k = inside ? - 1 : 1; return [ k * l[ 0 ], k * l[ 1 ], k * l[ 2 ] ]; } }; };
