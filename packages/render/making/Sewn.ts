// Pieces of leather or cloth cut flat, sewn together along their edges and filled: a water skin, a pouch, a bag, a boot.
//
// Only the cut is given. A piece cannot be stretched, only bent, so once it is filled there is a single shape its seams
// let it take, and the puckers along them, which nobody draws, come of that. It is found by letting it go: the pieces
// lie where they were put, their edges are drawn together, and air, water or stuffing presses from inside until nothing
// moves any more, first with few points and then with more.
//
// A piece has four sides, each a line: foot, right, head and left, the foot and the head from left to right, the others
// from the foot up. A place on it is told by two shares, from left to right and from the foot up.
import { mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, cross, dot, mix, unit } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Point } from './Drawing.ts';
import { type Band, growBand } from './Band.ts';
import { type Sheet, growSheet } from './Sheet.ts';
import { type Stitches, growStitches } from './Stitch.ts';
import type { Solid } from './Tie.ts';

export interface Cut {
	/** its four sides as it lies flat, metres; each line smooth, unless it has two points */
	foot: readonly Point[];
	right: readonly Point[];
	head: readonly Point[];
	left: readonly Point[];
	/** where it is held to begin with: the line its middle lies along from left to right, or from the foot up, and the way its other side goes */
	starts: { along: 'across' | 'up'; line: readonly Vec[]; other: Vec };
	/** the side of it that comes to lie outside is the one that looks the other way */
	turned?: boolean;
	/** what it is made of, if not of the same as the others */
	of?: Sheet;
}

/** A stretch of a piece's edge: which piece, which side, from and to which share of that side. */
export type Edge = readonly [ piece: string, side: 'foot' | 'right' | 'head' | 'left', from: number, to: number ];

export interface Sewn {
	of: Sheet;
	pieces: Readonly<Record<string, Cut>>;
	/** which edge is sewn to which, end to end */
	seams: ReadonlyArray<readonly [ Edge, Edge ]>;
	/** edges that are held on a line: a neck on its stopper, a rim on its hoop, metres */
	held?: ReadonlyArray<{ edge: Edge; line: readonly Vec[] }>;
	/** what presses from inside: how hard everywhere, pascals, and up to which height it is full of water, metres. Leather weighs little against either */
	fills: { air: number; water?: number };
	/** how much it weighs, kilograms on a square metre, how much it resists being bent, 0 cloth to 1 thick leather, and how far it gives when it is pulled, a share */
	weight: number;
	stiff: number;
	gives?: number;
	/** how little its seams pucker, 0 to 1: two thick edges sewn flat to one another stay a smooth line, where cloth is drawn into small folds */
	firm?: number;
	/** what it stands on: the height of that, metres */
	floor?: number;
	/** the distance between two points of the last and finest reckoning, metres */
	net: number;
}

/** One sewn thing as it came to lie. */
export interface Lain {
	/** The place at two shares of a piece, the way out there, and the way on from left to right and upward. */
	at: ( piece: string, s: number, t: number ) => { p: Vec; out: Vec; across: Vec; up: Vec };
	/** the line of a seam, with the way out of the thing along it */
	seam: ( k: number ) => { at: Vec[]; out: Vec[]; faces: Vec[] };
	/** how large a piece is, across and up, metres */
	size: ( piece: string ) => readonly [ number, number ];
	/** the two shares of a piece at which a place of its cut lies, as it was drawn flat, metres */
	shares: ( piece: string, x: number, y: number ) => readonly [ number, number ];
	/** what it holds, cubic metres */
	holds: number;
}

/** A line with places on it told by the share of its length. */
function lineOf( points: readonly Point[] ): { long: number; at: ( f: number ) => Point } {

	const fine: Point[] = [], n = points.length, near = ( i: number ) => points[ Math.max( 0, Math.min( n - 1, i ) ) ], EACH = n > 2 ? 16 : 1;
	for ( let i = 0; i + 1 < n; i ++ ) for ( let k = 0; k < EACH; k ++ ) {

		const t = k / EACH, [ a, b, c, d ] = [ near( i - 1 ), near( i ), near( i + 1 ), near( i + 2 ) ], w = ( e: 0 | 1 ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 );
		fine.push( [ w( 0 ), w( 1 ) ] );

	}
	fine.push( points[ n - 1 ] );
	const run = [ 0 ];
	for ( let i = 1; i < fine.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( fine[ i ][ 0 ] - fine[ i - 1 ][ 0 ], fine[ i ][ 1 ] - fine[ i - 1 ][ 1 ] ) );
	const long = run[ run.length - 1 ];
	return { long, at: ( f ) => {

		const s = Math.max( 0, Math.min( 1, f ) ) * long;
		let i = 1;
		while ( i < run.length - 1 && run[ i ] < s ) i ++;
		const t = ( s - run[ i - 1 ] ) / ( run[ i ] - run[ i - 1 ] || 1 );
		return [ fine[ i - 1 ][ 0 ] + ( fine[ i ][ 0 ] - fine[ i - 1 ][ 0 ] ) * t, fine[ i - 1 ][ 1 ] + ( fine[ i ][ 1 ] - fine[ i - 1 ][ 1 ] ) * t ];

	} };

}

const along3 = ( line: readonly Vec[], f: number ): Vec => {

	const run = [ 0 ];
	for ( let i = 1; i < line.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( line[ i ][ 0 ] - line[ i - 1 ][ 0 ], line[ i ][ 1 ] - line[ i - 1 ][ 1 ], line[ i ][ 2 ] - line[ i - 1 ][ 2 ] ) );
	const s = Math.max( 0, Math.min( 1, f ) ) * run[ run.length - 1 ];
	let i = 1;
	while ( i < run.length - 1 && run[ i ] < s ) i ++;
	const t = ( s - run[ i - 1 ] ) / ( run[ i ] - run[ i - 1 ] || 1 );
	return [ 0, 1, 2 ].map( ( a ) => line[ i - 1 ][ a ] + ( line[ i ][ a ] - line[ i - 1 ][ a ] ) * t ) as Vec;

};

/** A piece as a net of points: how many steps across and up, where its first point stands in the list of all, and where each lies when it is flat. */
interface Piece { name: string; nu: number; nv: number; first: number; flat: Float64Array; size: readonly [ number, number ]; cut: Cut }

/** Finds the shape. `on`: what is there already and it cannot go into, as a pocket lies on its bag. */
export function fillSewn( n: Sewn, seed: number, on?: Solid ): Lain {

	const names = Object.keys( n.pieces ), lines = Object.fromEntries( names.map( ( name ) => { const c = n.pieces[ name ]; return [ name, { foot: lineOf( c.foot ), right: lineOf( c.right ), head: lineOf( c.head ), left: lineOf( c.left ) } ]; } ) );
	/** Where a place of a piece lies in its cut: between its four sides. */
	const flatAt = ( name: string, s: number, t: number ): Point => {

		const { foot, right, head, left } = lines[ name ], b = foot.at( s ), h = head.at( s ), l = left.at( t ), r = right.at( t ), c = [ foot.at( 0 ), foot.at( 1 ), head.at( 0 ), head.at( 1 ) ];
		return [ 0, 1 ].map( ( e ) => ( 1 - t ) * b[ e ] + t * h[ e ] + ( 1 - s ) * l[ e ] + s * r[ e ] - ( 1 - s ) * ( 1 - t ) * c[ 0 ][ e ] - s * ( 1 - t ) * c[ 1 ][ e ] - ( 1 - s ) * t * c[ 2 ][ e ] - s * t * c[ 3 ][ e ] ) as unknown as Point;

	};
	const sizeOf = ( name: string ): readonly [ number, number ] => { const { foot, right, head, left } = lines[ name ]; return [ Math.max( foot.long, head.long, Math.abs( flatAt( name, 1, 0.5 )[ 0 ] - flatAt( name, 0, 0.5 )[ 0 ] ) ), Math.max( left.long, right.long, Math.abs( flatAt( name, 0.5, 1 )[ 1 ] - flatAt( name, 0.5, 0 )[ 1 ] ) ) ]; };
	let before: { pieces: Piece[]; P: Float64Array } | null = null, now: { pieces: Piece[]; P: Float64Array };
	const rng = mulberry32( seed ), own = rng() * 100, LEVELS = [ 4, 2, 1 ];
	const read = ( { pieces, P }: { pieces: Piece[]; P: Float64Array }, k: number, s: number, t: number ): Vec => {

		const { nu, nv, first } = pieces[ k ], x = Math.max( 0, Math.min( nu, s * nu ) ), y = Math.max( 0, Math.min( nv, t * nv ) ), i = Math.min( nu - 1, Math.floor( x ) ), j = Math.min( nv - 1, Math.floor( y ) ), u = x - i, v = y - j, out: Vec = [ 0, 0, 0 ];
		// (smooth through sixteen of its points; beyond its edge they go on as they went)
		const w = ( f: number ) => [ - 0.5 * f + f * f - 0.5 * f ** 3, 1 - 2.5 * f * f + 1.5 * f ** 3, 0.5 * f + 2 * f * f - 1.5 * f ** 3, - 0.5 * f * f + 0.5 * f ** 3 ], a = w( u ), b = w( v );
		const place = ( p: number, q: number, e: number ): number => {

			if ( p < 0 ) return 2 * place( 0, q, e ) - place( 1, q, e );
			if ( p > nu ) return 2 * place( nu, q, e ) - place( nu - 1, q, e );
			if ( q < 0 ) return 2 * place( p, 0, e ) - place( p, 1, e );
			if ( q > nv ) return 2 * place( p, nv, e ) - place( p, nv - 1, e );
			return P[ 3 * ( first + p + q * ( nu + 1 ) ) + e ];

		};
		for ( let e = 0; e < 3; e ++ ) for ( let q = 0; q < 4; q ++ ) for ( let p = 0; p < 4; p ++ ) out[ e ] += a[ p ] * b[ q ] * place( i + p - 1, j + q - 1, e );
		return out;

	};
	for ( const level of LEVELS ) {

		const h = n.net * level, pieces: Piece[] = [];
		let total = 0;
		for ( const name of names ) {

			const [ w, l ] = sizeOf( name ), nu = Math.max( 4, Math.round( w / h ) ), nv = Math.max( 4, Math.round( l / h ) ), flat = new Float64Array( 2 * ( nu + 1 ) * ( nv + 1 ) );
			for ( let j = 0; j <= nv; j ++ ) for ( let i = 0; i <= nu; i ++ ) flat.set( flatAt( name, i / nu, j / nv ), 2 * ( i + j * ( nu + 1 ) ) );
			pieces.push( { name, nu, nv, first: total, flat, size: [ w, l ], cut: n.pieces[ name ] } );
			total += ( nu + 1 ) * ( nv + 1 );

		}
		const P = new Float64Array( 3 * total ), pinned = new Uint8Array( total );
		pieces.forEach( ( p, k ) => {

			for ( let j = 0; j <= p.nv; j ++ ) for ( let i = 0; i <= p.nu; i ++ ) {

				const at = p.first + i + j * ( p.nu + 1 ), s = i / p.nu, t = j / p.nv;
				if ( before ) { P.set( read( before, k, s, t ), 3 * at ); continue; }
				const { along, line, other } = p.cut.starts, f = along === 'across' ? s : t, [ x, y ] = [ p.flat[ 2 * ( i + j * ( p.nu + 1 ) ) ], p.flat[ 2 * ( i + j * ( p.nu + 1 ) ) + 1 ] ], off = along === 'across' ? y : x, on = along3( line, f );
				// (a hair's unevenness, or a flat piece would not know which way to go)
				P.set( [ 0, 1, 2 ].map( ( a ) => on[ a ] + other[ a ] * off + 0.0004 * noise3( x / 0.03 + own, y / 0.03, 5.1 * k + a ) ) as Vec, 3 * at );

			}

		} );
		now = { pieces, P };
		// (points far apart cannot show the small folds in which it is crumpled at a seam: there it is let shrink instead)
		settle( n, pieces, P, pinned, before ? level === 1 ? 240 : 360 : 1100, h, level === 1 ? 0.25 : level === 2 ? 0.06 : 0.01, ! before, on );
		before = now;

	}
	const { pieces, P } = now!, number = new Map( names.map( ( name, k ) => [ name, k ] ) );
	const at = ( piece: string, s: number, t: number ) => {

		const k = number.get( piece );
		if ( k === undefined ) throw new Error( `nothing sewn here has a piece '${ piece }'` );
		const e = 0.25 / pieces[ k ].nu, f = 0.25 / pieces[ k ].nv, p = read( now, k, s, t ), a = read( now, k, Math.max( 0, s - e ), t ), b = read( now, k, Math.min( 1, s + e ), t ), c = read( now, k, s, Math.max( 0, t - f ) ), d = read( now, k, s, Math.min( 1, t + f ) ), across = unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] ), up = unit( [ d[ 0 ] - c[ 0 ], d[ 1 ] - c[ 1 ], d[ 2 ] - c[ 2 ] ] ), o = unit( cross( across, up ) );
		return { p, across, up, out: pieces[ k ].cut.turned ? [ - o[ 0 ], - o[ 1 ], - o[ 2 ] ] as Vec : o };

	};
	const onEdge = ( [ piece, side, from, to ]: Edge, f: number ) => { const g = from + ( to - from ) * f, [ s, t ] = side === 'foot' ? [ g, 0 ] : side === 'head' ? [ g, 1 ] : side === 'left' ? [ 0, g ] : [ 1, g ], q = at( piece, s, t ), way = ( side === 'foot' || side === 'right' ? 1 : - 1 ) * ( to > from ? 1 : - 1 ) * ( n.pieces[ piece ].turned ? - 1 : 1 ); return { ...q, /** the way out over that edge, square to it, where it runs along `on` */ over: ( on: Vec ): Vec => cross( on, q.out ).map( ( v ) => way * v ) as Vec }; };
	let holds = 0;
	for ( const { nu, nv, first, cut } of pieces ) for ( let j = 0; j < nv; j ++ ) for ( let i = 0; i < nu; i ++ ) {

		const a = first + i + j * ( nu + 1 ), v = ( p: number ): Vec => [ P[ 3 * p ], P[ 3 * p + 1 ], P[ 3 * p + 2 ] ], q = [ v( a ), v( a + 1 ), v( a + nu + 2 ), v( a + nu + 1 ) ];
		holds += ( cut.turned ? - 1 : 1 ) * ( dot( q[ 0 ], cross( q[ 1 ], q[ 2 ] ) ) + dot( q[ 0 ], cross( q[ 2 ], q[ 3 ] ) ) ) / 6;

	}
	const shares = ( name: string, x: number, y: number ): readonly [ number, number ] => {

		// (the cut told the other way round: a few steps of Newton's from its middle, and where a pointed cut leads those astray from the nearest of a few places)
		let s = 0.5, t = 0.5;
		const astray = () => { const [ a, b ] = flatAt( name, s, t ); return Math.hypot( x - a, y - b ); }, steps = () => {

			for ( let k = 0; k < 8; k ++ ) {

				const e = 1e-4, [ a, b ] = flatAt( name, s, t ), [ c, d ] = flatAt( name, s + e, t ), [ f, g ] = flatAt( name, s, t + e ), xs = ( c - a ) / e, ys = ( d - b ) / e, xt = ( f - a ) / e, yt = ( g - b ) / e, D = xs * yt - xt * ys || 1e-12;
				s = Math.max( 0, Math.min( 1, s + ( ( x - a ) * yt - ( y - b ) * xt ) / D ) );
				t = Math.max( 0, Math.min( 1, t + ( ( y - b ) * xs - ( x - a ) * ys ) / D ) );

			}

		};
		steps();
		const off = astray();
		if ( off > 1e-5 ) {

			const was = [ s, t ], near = [ 0.02, 0.2, 0.4, 0.6, 0.8, 0.98 ].flatMap( ( p ) => [ 0.02, 0.2, 0.4, 0.6, 0.8, 0.98 ].map( ( q ) => { [ s, t ] = [ p, q ]; return [ astray(), p, q ]; } ) ).sort( ( p, q ) => p[ 0 ] - q[ 0 ] )[ 0 ];
			[ s, t ] = [ near[ 1 ], near[ 2 ] ];
			steps();
			if ( astray() >= off ) [ s, t ] = was;

		}
		return [ s, t ];

	};
	return { at, shares, size: sizeOf, holds, seam: ( k ) => {

		const [ a, b ] = n.seams[ k ], long = lines[ a[ 0 ] ][ a[ 1 ] ].long * Math.abs( a[ 3 ] - a[ 2 ] ), count = Math.max( 8, Math.round( long / 0.003 ) ), pairs = Array.from( { length: count + 1 }, ( _, i ) => [ onEdge( a, i / count ), onEdge( b, i / count ) ] as const ), points = pairs.map( ( [ p, q ] ) => [ 0, 1, 2 ].map( ( c ) => ( p.p[ c ] + q.p[ c ] ) / 2 ) as Vec );
		// (where one of the two is folded over the edge both look the same way: what is told of the others there holds for them too)
		const faces = pairs.map( ( [ p, q ] ) => [ 0, 1, 2 ].map( ( c ) => p.out[ c ] - q.out[ c ] ) as Vec ), all = [ 0, 1, 2 ].map( ( c ) => faces.reduce( ( s, f ) => s + f[ c ], 0 ) ) as Vec, clear = faces.reduce( ( best, f, i ) => dot( f, all ) > dot( faces[ best ], all ) ? i : best, 0 );
		for ( const by of [ 1, - 1 ] ) for ( let i = clear + by; i >= 0 && i <= count; i += by ) if ( dot( faces[ i ], faces[ i - by ] ) < 0 ) faces[ i ] = faces[ i ].map( ( v ) => - v ) as Vec;
		// (square to the seam and to those, on the side where most of the leather is not)
		let side = 0;
		const across = points.map( ( _, i ) => {

			const c = points[ Math.max( 0, i - 1 ) ], d = points[ Math.min( count, i + 1 ) ], on = unit( [ d[ 0 ] - c[ 0 ], d[ 1 ] - c[ 1 ], d[ 2 ] - c[ 2 ] ] ), way = unit( cross( on, faces[ i ] ) );
			for ( const edge of pairs[ i ] ) side += dot( edge.over( on ), way );
			return way;

		} ), out = across.map( ( v ) => v.map( ( x ) => Math.sign( side ) * x ) as Vec );
		return { at: points, out: calmed( out ), faces: calmed( faces ) };

	} };

}

/** Rows of points, those that end where another begins made one. */
function joinedUp( rows: readonly number[][] ): number[][] {

	const out: number[][] = [];
	for ( let row of rows ) {

		for ( let k = 0; k < out.length; k ++ ) {

			const o = out[ k ], [ a, b, c, d ] = [ o[ 0 ], o[ o.length - 1 ], row[ 0 ], row[ row.length - 1 ] ];
			if ( a !== c && a !== d && b !== c && b !== d ) continue;
			const first = b === c || b === d ? o : [ ...o ].reverse(), then = first[ first.length - 1 ] === c ? row : [ ...row ].reverse();
			row = [ ...first, ...then.slice( 1 ) ];
			out.splice( k, 1 );
			k = - 1;

		}
		out.push( row );

	}
	return out;

}

/** The same directions, each a little like those beside it. */
function calmed( ways: readonly Vec[] ): Vec[] {

	return ways.map( ( _, i ) => {

		const sum: Vec = [ 0, 0, 0 ];
		for ( let k = - 4; k <= 4; k ++ ) { const v = ways[ Math.max( 0, Math.min( ways.length - 1, i + k ) ) ], w = 5 - Math.abs( k ); for ( let e = 0; e < 3; e ++ ) sum[ e ] += w * v[ e ]; }
		return unit( sum );

	} );

}

const GRAVITY = 9.81, WATER = 1000;

/** Lets it move until it rests. */
function settle( n: Sewn, pieces: readonly Piece[], P: Float64Array, pinned: Uint8Array, rounds: number, h: number, crumples: number, first: boolean, on?: Solid ): void {

	const count = P.length / 3, V = new Float64Array( P.length ), F = new Float64Array( P.length ), mass = new Float64Array( count );
	// the ties between neighbours: along both ways of the weave, across both corners of each cell, and past one point, which keeps it from folding
	const I: number[] = [], J: number[] = [], L: number[] = [], K: number[] = [], tie = ( a: number, b: number, long: number, kind: number ) => { I.push( a ); J.push( b ); L.push( long ); K.push( kind ); };
	for ( const { nu, nv, first, flat } of pieces ) {

		const m = nu + 1, far = ( a: number, b: number ) => Math.hypot( flat[ 2 * a ] - flat[ 2 * b ], flat[ 2 * a + 1 ] - flat[ 2 * b + 1 ] );
		for ( let j = 0; j <= nv; j ++ ) for ( let i = 0; i <= nu; i ++ ) {

			const a = i + j * m;
			if ( i < nu ) tie( first + a, first + a + 1, far( a, a + 1 ), 0 );
			if ( j < nv ) tie( first + a, first + a + m, far( a, a + m ), 0 );
			if ( i < nu && j < nv ) {

				tie( first + a, first + a + m + 1, far( a, a + m + 1 ), 1 );
				tie( first + a + 1, first + a + m, far( a + 1, a + m ), 1 );
				const area = far( a, a + 1 ) * far( a, a + m ) * n.weight / 4;
				for ( const q of [ a, a + 1, a + m, a + m + 1 ] ) mass[ first + q ] += area;

			}
			if ( i + 2 <= nu ) tie( first + a, first + a + 2, far( a, a + 2 ), 2 );
			if ( j + 2 <= nv ) tie( first + a, first + a + 2 * m, far( a, a + 2 * m ), 2 );

		}

	}
	const number = new Map( pieces.map( ( p ) => [ p.name, p ] ) ), stretch = ( [ piece, side, from, to ]: Edge ): { list: number[]; share: number[] } => {

		const { nu, nv, first } = number.get( piece )!, m = nu + 1, along = side === 'foot' || side === 'head' ? nu : nv, list: number[] = [], share: number[] = [];
		for ( let i = 0; i <= along; i ++ ) {

			const f = ( i / along - from ) / ( to - from );
			if ( f < - 1e-6 || f > 1 + 1e-6 ) continue;
			list.push( first + ( side === 'foot' ? i : side === 'head' ? i + nv * m : side === 'left' ? i * m : nu + i * m ) );
			share.push( f );

		}
		// (told in the order of its shares)
		if ( from > to ) { list.reverse(); share.reverse(); }
		return { list, share };

	};
	// (where a side is short its points crowd, and a line through all of them would have its bend there and not be smooth)
	const lies = ( p: number ): Point => { const { first, flat } = pieces.reduce( ( at, q ) => q.first <= p ? q : at ); return [ flat[ 2 * ( p - first ) ], flat[ 2 * ( p - first ) + 1 ] ]; };
	const apart = ( list: number[] ): number[] => { let last: Point = [ Infinity, 0 ]; return list.filter( ( p ) => { const q = lies( p ), far = Math.hypot( q[ 0 ] - last[ 0 ], q[ 1 ] - last[ 1 ] ) > 0.5 * h; if ( far ) last = q; return far; } ); };
	// each point of the finer edge is drawn to its place between two of the other's
	const sewn: Array<readonly [ a: number, b: number, c: number, f: number ]> = [];
	for ( const [ one, two ] of n.seams ) {

		let a = stretch( one ), b = stretch( two );
		if ( a.list.length > b.list.length ) [ a, b ] = [ b, a ];
		b.list.forEach( ( p, i ) => {

			let k = 0;
			while ( k < a.list.length - 2 && a.share[ k + 1 ] < b.share[ i ] ) k ++;
			sewn.push( [ p, a.list[ k ], a.list[ k + 1 ], Math.max( 0, Math.min( 1, ( b.share[ i ] - a.share[ k ] ) / ( a.share[ k + 1 ] - a.share[ k ] || 1 ) ) ) ] );

		} );

	}
	const { firm = 0 } = n, chains = firm > 0 ? joinedUp( n.seams.flatMap( ( s ) => s.map( ( e ) => stretch( e ).list ) ) ).map( apart ) : [], edged = new Set( chains.flat() ), span = Math.max( 1, Math.round( 0.008 / h ) );
	// (a firm seam is pressed together along itself before it folds)
	for ( let t = 0; t < I.length; t ++ ) if ( K[ t ] !== 1 && edged.has( I[ t ] ) && edged.has( J[ t ] ) ) K[ t ] = 3;
	const holds: Array<readonly [ number, Vec ]> = [];
	for ( const { edge, line } of n.held ?? [] ) { const { list, share } = stretch( edge ); list.forEach( ( p, i ) => { pinned[ p ] = 1; holds.push( [ p, along3( line, share[ i ] ) ] ); } ); }
	const way: Vec = [ 0, 0, 0 ], ties = I.length, hard = [ 1, 0.35, crumples * ( 0.1 + 1.6 * n.stiff ), 1 ], gives = 1 + ( n.gives ?? 0.01 ), before = Float64Array.from( P ), turned = pieces.map( ( p ) => p.cut.turned ? - 1 : 1 );
	// (where a piece runs to a point its cells are next to nothing, and would be thrown about)
	const least = 0.4 * mass.reduce( ( a, b ) => a + b, 0 ) / count, most = n.fills.air + ( n.fills.water === undefined ? 0 : WATER * GRAVITY * 0.35 );
	for ( let p = 0; p < count; p ++ ) mass[ p ] = Math.max( mass[ p ], least );
	// (a step in which the lightest point, pushed as hard as anything is, goes a sixth of the way to its neighbour)
	const quick = Math.sqrt( 2 * h / 6 / Math.max( GRAVITY, most * h * h / least ) );
	for ( let round = 0; round < rounds; round ++ ) {

		const pulls = Math.min( 1, ( round + 1 ) / ( 0.35 * rounds ) ), fills = Math.min( 1, round / ( 0.4 * rounds ) );
		// (once it has come near its shape the steps grow short, and what was stretched by the haste goes back to its length)
		const dt = quick * ( first ? mix( 1, 0.12, smoothstep( 0.45, 0.8, round / rounds ) ) : mix( 0.3, 0.1, round / rounds ) );
		F.fill( 0 );
		pieces.forEach( ( { nu, nv, first }, k ) => {

			for ( let j = 0; j < nv; j ++ ) for ( let i = 0; i < nu; i ++ ) {

				const a = 3 * ( first + i + j * ( nu + 1 ) ), b = a + 3, d = a + 3 * ( nu + 1 ), c = d + 3;
				const ex = P[ c ] - P[ a ], ey = P[ c + 1 ] - P[ a + 1 ], ez = P[ c + 2 ] - P[ a + 2 ], fx = P[ d ] - P[ b ], fy = P[ d + 1 ] - P[ b + 1 ], fz = P[ d + 2 ] - P[ b + 2 ], high = ( P[ a + 1 ] + P[ b + 1 ] + P[ c + 1 ] + P[ d + 1 ] ) / 4;
				const press = turned[ k ] * fills * ( n.fills.air + ( n.fills.water === undefined ? 0 : WATER * GRAVITY * Math.max( 0, n.fills.water - high ) ) ) / 8;
				const x = press * ( ey * fz - ez * fy ), y = press * ( ez * fx - ex * fz ), z = press * ( ex * fy - ey * fx );
				for ( const p of [ a, b, c, d ] ) { F[ p ] += x; F[ p + 1 ] += y; F[ p + 2 ] += z; }

			}

		} );
		before.set( P );
		const slows = round > 0.75 * rounds ? 0.8 : 0.93;
		for ( let p = 0; p < count; p ++ ) for ( let e = 0; e < 3; e ++ ) {

			V[ 3 * p + e ] = slows * V[ 3 * p + e ] + dt * ( F[ 3 * p + e ] / mass[ p ] - ( e === 1 ? GRAVITY : 0 ) );
			P[ 3 * p + e ] += dt * Math.max( - 0.4 * h / dt, Math.min( 0.4 * h / dt, V[ 3 * p + e ] ) );

		}
		for ( let pass = 0; pass < 10; pass ++ ) {

			for ( const [ p, a, b, f ] of sewn ) for ( let e = 0; e < 3; e ++ ) {

				// (the edges are drawn together little by little)
				const off = ( P[ 3 * p + e ] - P[ 3 * a + e ] * ( 1 - f ) - P[ 3 * b + e ] * f ) * pulls;
				P[ 3 * p + e ] -= 0.5 * off;
				P[ 3 * a + e ] += 0.5 * off * ( 1 - f );
				P[ 3 * b + e ] += 0.5 * off * f;

			}
			for ( let q = 0; q < ties; q ++ ) {

				const t = pass % 2 ? ties - 1 - q : q, a = 3 * I[ t ], b = 3 * J[ t ], kind = K[ t ], x = P[ b ] - P[ a ], y = P[ b + 1 ] - P[ a + 1 ], z = P[ b + 2 ] - P[ a + 2 ], l = Math.hypot( x, y, z ) || 1e-9, rest = L[ t ];
				// (it gives a little before it holds)
				const off = l > rest * gives ? l - rest * gives : l < rest && kind !== 3 ? ( l - rest ) * ( kind === 2 ? 1 : crumples ) : 0;
				if ( kind === 2 && off > 0 || off === 0 ) continue;
				const w = 0.5 * hard[ kind ] * off / l;
				P[ a ] += w * x;
				P[ a + 1 ] += w * y;
				P[ a + 2 ] += w * z;
				P[ b ] -= w * x;
				P[ b + 1 ] -= w * y;
				P[ b + 2 ] -= w * z;

			}
			for ( const [ p, to ] of holds ) for ( let e = 0; e < 3; e ++ ) P[ 3 * p + e ] += ( to[ e ] - P[ 3 * p + e ] ) * pulls;
			if ( n.floor !== undefined ) for ( let p = 0; p < count; p ++ ) if ( P[ 3 * p + 1 ] < n.floor ) P[ 3 * p + 1 ] = n.floor;

		}
		// (told by its outer face, so that its whole thickness lies over that; from the first on, for what has once gone through a cloth would be kept behind it)
		if ( on ) for ( let p = 0; p < count; p ++ ) if ( ! pinned[ p ] ) {

			const deep = n.of.thick + 0.0003 - on( P[ 3 * p ], P[ 3 * p + 1 ], P[ 3 * p + 2 ], way );
			if ( deep > 0 ) for ( let e = 0; e < 3; e ++ ) P[ 3 * p + e ] += deep * way[ e ];

		}
		// (smoothed and let out again by as much, so that only its bends go and not its length)
		for ( const list of chains ) for ( const by of [ 0.5 * firm, - 0.52 * firm ] ) {

			const was = list.map( ( p ): Vec => [ P[ 3 * p ], P[ 3 * p + 1 ], P[ 3 * p + 2 ] ] );
			for ( let i = 1; i < list.length - 1; i ++ ) { const d = Math.min( span, i, list.length - 1 - i ); for ( let e = 0; e < 3; e ++ ) P[ 3 * list[ i ] + e ] += by * ( 0.5 * ( was[ i - d ][ e ] + was[ i + d ][ e ] ) - was[ i ][ e ] ); }

		}
		for ( let p = 0; p < P.length; p ++ ) V[ p ] = ( P[ p ] - before[ p ] ) / dt;

	}
	// (the seams are shut for good)
	for ( const [ p, a, b, f ] of sewn ) for ( let e = 0; e < 3; e ++ ) P[ 3 * p + e ] = P[ 3 * a + e ] * ( 1 - f ) + P[ 3 * b + e ] * f;

}

/** Grows the pieces as they came to lie. `turnedIn`: how far their edges are drawn in at a seam sewn from inside, metres. */
export function growSewn( mesh: GrownMesh, n: Sewn, lain: Lain, seed: number, turnedIn = 0 ): void {

	Object.keys( n.pieces ).forEach( ( name, k ) => {

		const cut = n.pieces[ name ], of = cut.of ?? n.of, [ wide, long ] = lain.size( name ), half = of.thick / 2;
		growSheet( mesh, of, [ wide, long ], ( u, v ) => {

			// (a sheet looks up where its second number runs toward the viewer: it is laid head to foot)
			const s = u / wide + 0.5, t = ( cut.turned ? 1 : - 1 ) * v / long + 0.5, q = lain.at( name, s, t ), off = half + ( turnedIn ? turnedIn * Math.exp( - ( ( Math.min( s * wide, ( 1 - s ) * wide, t * long, ( 1 - t ) * long ) / ( 1.2 * turnedIn ) ) ** 2 ) ) : 0 );
			return [ q.p[ 0 ] - q.out[ 0 ] * off, q.p[ 1 ] - q.out[ 1 ] * off, q.p[ 2 ] - q.out[ 2 ] * off ];

		}, seed + 211 * k );

	} );

}

/** How a seam was made: `of` counts the seams as they are listed; several that go on from one to the next are finished in one, in that order. */
export type SeamFinish = { of: number | readonly number[] } & (
	/** both edges turned out and sewn flat to one another, as thick leather is: how far they stand out, metres, and at which share of that the thread runs */
	| { as: 'welted'; wide: number; stitches?: Stitches; at?: number }
	/** sewn from the inside and turned out: how far the edge is drawn in, metres, with a cord or a tape along it or none */
	| { as: 'turned'; in: number; piping?: Band }
);

/** Grows the pieces, their seams and every row of stitches on them. */
export function finishSewn( mesh: GrownMesh, n: Sewn, lain: Lain, finish: readonly SeamFinish[], rows: ReadonlyArray<{ piece: string; line: ReadonlyArray<readonly [ number, number ]>; of: Stitches }>, seed: number ): void {

	growSewn( mesh, n, lain, seed, finish.reduce( ( most, f ) => f.as === 'turned' ? Math.max( most, f.in ) : most, 0 ) );
	const faces = [ n.of, ...Object.values( n.pieces ).flatMap( ( c ) => c.of ?? [] ) ].map( ( o ) => o.surface ), sewn: Array<() => void> = [];
	finish.forEach( ( f, k ) => {

		const { at, out, faces: looks } = ( typeof f.of === 'number' ? [ f.of ] : f.of ).map( ( s ) => lain.seam( s ) ).reduce( ( a, b ) => {

			// (each is turned round so that it begins where the last one ended)
			const far = ( p: Readonly<Vec>, q: Readonly<Vec> ) => Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ), last = ( v: readonly Vec[] ) => v[ v.length - 1 ], round = ( v: Vec[], turns: boolean ) => turns ? [ ...v ].reverse() : v;
			const back = Math.min( far( a.at[ 0 ], b.at[ 0 ] ), far( a.at[ 0 ], last( b.at ) ) ) < Math.min( far( last( a.at ), b.at[ 0 ] ), far( last( a.at ), last( b.at ) ) ), end = back ? a.at[ 0 ] : last( a.at ), turns = far( end, last( b.at ) ) < far( end, b.at[ 0 ] );
			return { at: [ ...round( a.at, back ), ...round( b.at, turns ).slice( 1 ) ], out: calmed( [ ...round( a.out, back ), ...round( b.out, turns ).slice( 1 ) ] ), faces: calmed( [ ...round( a.faces, back ), ...round( b.faces, turns ).slice( 1 ) ] ) };

		} ), own = seed + 1301 * ( k + 1 ), moved = ( by: number, over = 0 ) => at.map( ( p, i ) => [ 0, 1, 2 ].map( ( a ) => p[ a ] + out[ i ][ a ] * by + looks[ i ][ a ] * over ) as Vec );
		if ( f.as === 'turned' ) {

			if ( f.piping ) growBand( mesh, f.piping, moved( 0.25 * f.piping.thick ), looks, own );
			return;

		}
		const t = n.of.thick, w = f.wide / 2 + 0.0015, i = at.length >> 1, on: Vec = [ 0, 1, 2 ].map( ( a ) => at[ i + 1 ][ a ] - at[ i - 1 ][ a ] ) as Vec, side = dot( cross( looks[ i ], on ), out[ i ] ) > 0 ? 1 : - 1, c = 0.25 * t;
		// (two edges side by side, with the line between them)
		const section = ( [ [ - w, - t ], [ w - c, - t ], [ w, - t + c ], [ w, - 0.16 * t ], [ w - 0.5 * t, 0 ], [ w, 0.16 * t ], [ w, t - c ], [ w - c, t ], [ - w, t ] ] as Point[] ).map( ( [ x, y ] ): Point => [ side * x, y ] );
		growBand( mesh, { ...n.of, wide: 2 * w, thick: 2 * t, section, r: 0.2 * t, waves: [ { long: 0.03, wide: 0.02, high: 0.0005 } ] }, moved( f.wide / 2 - 0.0015 ), looks, own );
		if ( f.stitches ) for ( const s of [ 1, - 1 ] ) sewn.push( () => growStitches( mesh, f.stitches!, moved( ( f.at ?? 0.45 ) * f.wide, s * t ), looks.map( ( v ) => [ s * v[ 0 ], s * v[ 1 ], s * v[ 2 ] ] as Vec ), faces, own + 17 ) );

	} );
	rows.forEach( ( { piece, line, of }, k ) => {

		const places = line.length > 2 ? lineOf( line ) : { long: 0, at: ( f: number ): Point => [ mix( line[ 0 ][ 0 ], line[ 1 ][ 0 ], f ), mix( line[ 0 ][ 1 ], line[ 1 ][ 1 ], f ) ] }, [ wide, long ] = lain.size( piece ), count = Math.max( 12, Math.round( Math.hypot( wide, long ) / 0.003 ) ), at = Array.from( { length: count + 1 }, ( _, i ) => lain.at( piece, ...places.at( i / count ) as [ number, number ] ) );
		sewn.push( () => growStitches( mesh, of, at.map( ( q ) => q.p ), at.map( ( q ) => q.out ), faces, seed + 2003 * ( k + 1 ) ) );

	} );
	for ( const sew of sewn ) sew();

}
