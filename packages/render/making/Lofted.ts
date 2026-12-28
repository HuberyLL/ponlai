// Two forms for what has no straight edge and no axis: a body with a section of its own at every place along a line ( a
// robe, a beard, a rib, the trunk of a dragon ), and cloth that hangs straight down from a line ( the sleeve under an arm,
// a scarf, a banner of stone ).
//
// Both are unrolled into one sheet, round them or from end to end across and along them down, and what is worked on that
// sheet is told there: folds that begin at a belt and grow deeper on their way down, a lapel, scales, the strands of a
// beard. The sheet's heights are worked out once on a lattice and read from it, so a robe with a hundred folds is asked as
// quickly as a bare one.
import { mulberry32, noise3, smax, smoothstep } from '../util/noise.ts';
import { type Vec, cross, unit } from '../vegetation/grown/Axis.ts';
import type { Body } from './Net.ts';

/** A place on the unrolled sheet. Of a body: how far round, in turns from its front ( - 0.5 to 0.5, above 0 toward its `side` ), and how far along, 0 to 1. Of what hangs: how far along its line, 0 to 1, above 0 on the face that looks to the left of the way the line goes and below 0 on the other, and how far down, 0 to 1. */
export type Spot2 = readonly [ round: number, along: number ];

/** A fold, a seam, a band: a line on the sheet with a breadth and a height at its two ends, metres. */
export interface Fold {
	line: readonly Spot2[];
	/** half its breadth, and how far it stands out ( below 0: it lies in ), at its beginning and at its end */
	wide: number | readonly [ number, number ];
	high: number | readonly [ number, number ];
	/** which of its sides is the steep one: - 1 the left of the way it goes, 1 the right, 0 neither */
	lean?: number;
	/** as cloth it is round on its back with a sharp valley beside it; a band is flat with a rim; a groove is a line cut in */
	as?: 'cloth' | 'band' | 'groove';
	/** it stands on whatever lies there, and not on the sheet */
	on?: boolean;
}

/** A part of the sheet that lies higher or lower than the rest: the inner robe where the outer one stands open. */
export interface Patch { outline: readonly Spot2[]; high: number; /** how broad the step at its rim is, metres */ rim: number }

/** Scales in rows, each row lying over the next one along; or, with `plates`, the broad shields of a belly. They keep their number round the body, so they grow small where it does. */
export interface Scales {
	/** how many go round, how long one is against its breadth, and how far its tip stands out, metres where the body is thickest */
	count: number;
	long: number;
	high: number;
	/** where round the body they lie, turns from its front to either side: from here to there */
	from: number;
	to: number;
	plates?: boolean;
	/** their free ends point to the beginning of the line and not to its end */
	back?: boolean;
}

/** Hair: so many strands round it, how deep the lines between them are where it is broad, metres, and how much they wave, turns. */
export interface Strands { count: number; deep: number; waves: number; from?: number; to?: number; own?: number }

export interface Worked { folds?: readonly Fold[]; patches?: readonly Patch[]; scales?: readonly Scales[]; strands?: readonly Strands[] }

/** One place of a body's line: where it is, half its breadth there, how far it reaches to its front and to its back ( the same without it ), metres. */
export type Station = readonly [ x: number, y: number, z: number, wide: number, front: number, back?: number ];

/** A body along a line. Its front is square to the line and to its `side` ( side by line, as x by y is z ). */
export interface Lofted {
	kind: 'lofted';
	line: readonly Station[];
	/** the way its breadth goes, for all of it or at each place */
	side: Vec | readonly Vec[];
	/** 2 its section is an ellipse; above it, squarer */
	square?: number;
	/** straight from place to place, and not smoothly through them */
	straight?: boolean;
	/** how it ends: cut straight across, or round */
	ends?: readonly [ 'cut' | 'round', 'cut' | 'round' ];
	/** hollow from its far end: how deep, and how thick its wall, metres */
	open?: { deep: number; wall: number };
	worked?: Worked;
}

/** Cloth that hangs straight down from a line. */
export interface Hanging {
	kind: 'hanging';
	/** what it hangs from: where, and half how thick it is there, metres */
	line: readonly ( readonly [ x: number, y: number, z: number, thick: number ] )[];
	/** how far it falls at each of those places, metres */
	falls: readonly number[];
	/** half its thickness from its upper edge down to its hem, evenly apart, as shares of what it has at the line */
	thick: readonly number[];
	/** how far its hem has swung from under the line, metres along x and z */
	drift?: readonly [ number, number ];
	/** half its edges' roundness, metres */
	soft?: number;
	worked?: Worked;
}

/** What Form.ts asks of a form. */
export interface Lofts { far: Body; low: Vec; high: Vec }

const mixed = ( a: number, b: number, t: number ) => a + ( b - a ) * t;
/** Between four numbers in a row, from the second to the third, on a smooth curve through all. */
const through = ( a: number, b: number, c: number, d: number, t: number ) => 0.5 * ( 2 * b + ( c - a ) * t + ( 2 * a - 5 * b + 4 * c - d ) * t * t + ( 3 * b - a - 3 * c + d ) * t ** 3 );

/** Rows of numbers with more between them, on a smooth curve through all. */
function finer( rows: readonly ( readonly number[] )[], each: number ): number[][] {

	const near = ( i: number ) => rows[ Math.max( 0, Math.min( rows.length - 1, i ) ) ], out: number[][] = [];
	for ( let i = 0; i + 1 < rows.length; i ++ ) for ( let k = 0; k < each; k ++ ) out.push( rows[ i ].map( ( _, e ) => through( near( i - 1 )[ e ], near( i )[ e ], near( i + 1 )[ e ], near( i + 2 )[ e ], k / each ) ) );
	return [ ...out, [ ...rows[ rows.length - 1 ] ] ];

}

/** The heights of a sheet, on a lattice. */
interface Sheet { nu: number; nv: number; u0: number; high: Float32Array; most: number; least: number; wraps: boolean }

/** `girth`: how broad the sheet is at a place along it, metres; `long`: how long at a place across it. */
function sheetOf( worked: Worked | undefined, girth: ( v: number ) => number, long: ( u: number ) => number, wraps: boolean, fine: number ): Sheet | null {

	if ( ! worked ) return null;
	const ROUND = wraps ? 0.5 : 1, ts = Array.from( { length: 33 }, ( _, k ) => k / 32 ), broad = Math.max( ...ts.map( girth ) ), tall = Math.max( ...ts.map( ( t ) => long( ( 2 * t - 1 ) * ROUND ) ) ), step = Math.max( 0.6 * fine, broad / 3000, tall / 4000 );
	const nu = Math.max( 16, Math.ceil( broad / step ) + 1 ), nv = Math.max( 16, Math.ceil( tall / step ) + 1 ), high = new Float32Array( nu * nv ), uOf = ( i: number ) => ( i / ( nu - 1 ) * 2 - 1 ) * ROUND, vOf = ( j: number ) => j / ( nv - 1 ), wide = Float64Array.from( { length: nv }, ( _, j ) => girth( vOf( j ) ) ), down = Float64Array.from( { length: nu }, ( _, i ) => long( uOf( i ) ) );
	const { patches = [], folds = [], scales = [], strands = [] } = worked, both = ( a: number | readonly [ number, number ] ) => typeof a === 'number' ? [ a, a ] : a;
	for ( const { outline, high: h, rim } of patches ) for ( let j = 0; j < nv; j ++ ) for ( let i = 0; i < nu; i ++ ) {

		const u = uOf( i ), v = vOf( j );
		let within = false, d = Infinity;
		for ( let a = 0, b = outline.length - 1; a < outline.length; b = a ++ ) {

			const [ x0, y0 ] = outline[ a ], [ x1, y1 ] = outline[ b ];
			if ( y0 > v !== y1 > v && u < ( x1 - x0 ) * ( v - y0 ) / ( y1 - y0 ) + x0 ) within = ! within;
			const ex = ( x1 - x0 ) * wide[ j ], ey = ( y1 - y0 ) * down[ i ], px = ( u - x0 ) * wide[ j ], py = ( v - y0 ) * down[ i ], t = Math.max( 0, Math.min( 1, ( px * ex + py * ey ) / ( ex * ex + ey * ey || 1e-12 ) ) );
			d = Math.min( d, Math.hypot( px - t * ex, py - t * ey ) );

		}
		high[ i + j * nu ] += h * smoothstep( - rim, rim, within ? d : - d );

	}
	for ( const { line, wide: w, high: h, lean = 0, as = 'cloth', on } of folds ) {

		const pts = line.length > 2 ? finer( line, 7 ) : line, [ w0, w1 ] = both( w ), [ h0, h1 ] = both( h ), most = Math.max( w0, w1 ), run = [ 0 ];
		for ( let k = 1; k < pts.length; k ++ ) run.push( run[ k - 1 ] + Math.hypot( ( pts[ k ][ 0 ] - pts[ k - 1 ][ 0 ] ) * girth( Math.max( 0, Math.min( 1, pts[ k ][ 1 ] ) ) ), ( pts[ k ][ 1 ] - pts[ k - 1 ][ 1 ] ) * tall ) );
		const all = run[ run.length - 1 ] || 1, thin = Math.min( ...wide ) || 1e-3, cells = new Map<number, readonly [ number, number, number ]>();
		// (how far each place near it lies from its line, on which side, and how far along)
		for ( let k = 0; k + 1 < pts.length; k ++ ) {

			const [ ua, va ] = pts[ k ], [ ub, vb ] = pts[ k + 1 ], mid = girth( Math.max( 0, Math.min( 1, ( va + vb ) / 2 ) ) ), ru = 1.15 * most / Math.max( thin, 0.6 * mid ), rv = 1.15 * most / ( 0.5 * tall );
			for ( let j = Math.max( 0, Math.floor( ( Math.min( va, vb ) - rv ) * ( nv - 1 ) ) ); j <= Math.min( nv - 1, Math.ceil( ( Math.max( va, vb ) + rv ) * ( nv - 1 ) ) ); j ++ ) for ( let i = Math.floor( ( ( Math.min( ua, ub ) - ru ) / ROUND + 1 ) / 2 * ( nu - 1 ) ); i <= Math.ceil( ( ( Math.max( ua, ub ) + ru ) / ROUND + 1 ) / 2 * ( nu - 1 ) ); i ++ ) {

				const I = wraps ? ( i % ( nu - 1 ) + nu - 1 ) % ( nu - 1 ) : i;
				if ( I < 0 || I >= nu ) continue;
				const ex = ( ub - ua ) * wide[ j ], ey = ( vb - va ) * down[ I ], px = ( uOf( i ) - ua ) * wide[ j ], py = ( vOf( j ) - va ) * down[ I ], t = Math.max( 0, Math.min( 1, ( px * ex + py * ey ) / ( ex * ex + ey * ey || 1e-12 ) ) ), dx = px - t * ex, dy = py - t * ey, d = Math.hypot( dx, dy );
				if ( d > most ) continue;
				const p = I + j * nu, had = cells.get( p );
				if ( ! had || d < had[ 0 ] ) cells.set( p, [ d, ex * py - ey * px > 0 ? 1 : - 1, ( run[ k ] + t * ( run[ k + 1 ] - run[ k ] ) ) / all ] );

			}

		}
		for ( const [ p, [ d, hand, t ] ] of cells ) {

			const s = Math.min( 1, d / Math.max( 1e-6, mixed( w0, w1, t ) ) ), tall_ = mixed( h0, h1, t );
			if ( s >= 1 ) continue;
			let rise: number;
			if ( as === 'cloth' ) {

				// (its crest stands nearer its steep side)
				const x = - s * hand, c = 0.72 * lean, q = x < c ? ( x + 1 ) / ( c + 1 ) : ( 1 - x ) / ( 1 - c );
				rise = 1 - ( 1 - q ) ** 2;

			} else rise = as === 'band' ? 1 - s ** 6 : ( 1 - s * s ) ** 2;
			if ( on || as === 'groove' ) high[ p ] += tall_ * rise;
			else if ( tall_ > 0 ) high[ p ] = Math.max( high[ p ], tall_ * rise );
			else high[ p ] += tall_ * rise;

		}
		if ( wraps ) for ( let j = 0; j < nv; j ++ ) high[ nu - 1 + j * nu ] = high[ j * nu ];

	}
	for ( const { count, long: l, high: h, from, to, plates, back } of scales ) {

		// (rows of them, each as long as the body is thick there)
		let row = 0;
		for ( let j = 0; j < nv; j ++ ) {

			const size = wide[ j ] / count, tip = h * wide[ j ] / broad;
			row += tall / ( nv - 1 ) / ( size * l );
			for ( let i = 0; i < nu; i ++ ) {

				const u = uOf( i ), off = Math.abs( u ), here = smoothstep( from - 0.2 / count, from + 0.2 / count, off + ( from <= 0 ? 1 : 0 ) ) * smoothstep( to + 0.2 / count, to - 0.2 / count, off );
				if ( here <= 0 ) continue;
				const b = back ? - row : row;
				let up = 0;
				if ( plates ) { const f = b - Math.floor( b ); up = 0.25 + 0.75 * f * smoothstep( 1, 0.86, f ); }
				// (the first of the rows that reaches so far lies uppermost)
				else for ( let k = Math.floor( b ) - 1; k <= Math.floor( b ) + 1; k ++ ) {

					const a = u * count + ( k & 1 ) * 0.5, x = ( a - Math.round( a ) ) / 0.56, reach = 1.62 * Math.sqrt( Math.max( 0, 1 - x * x ) ), y = b - k;
					if ( y < 0 || y > reach ) continue;
					const edge = Math.min( 1, ( reach - y ) / 0.16 );
					up = ( 0.3 + 0.7 * y / 1.62 ) * ( 0.55 + 0.45 * Math.sqrt( edge ) ) * ( 1 - 0.3 * x * x );
					break;

				}
				high[ i + j * nu ] += here * tip * up;

			}

		}

	}
	for ( const { count, deep, waves, from = 0, to = 1, own = 1 } of strands ) for ( let j = 0; j < nv; j ++ ) for ( let i = 0; i < nu; i ++ ) {

		const u = uOf( i ), v = vOf( j ), off = Math.abs( u ), here = smoothstep( from - 0.01, from + 0.01, off + ( from <= 0 ? 1 : 0 ) ) * smoothstep( to + 0.01, to - 0.01, off );
		if ( here <= 0 ) continue;
		// (a lock keeps together and parts from the next; within it the finer lines run beside one another)
		const c = Math.cos( u * 2 * Math.PI ), s = Math.sin( u * 2 * Math.PI ), a = u + waves * ( noise3( 1.6 * c + own, 1.6 * s, 2.2 * v ) + 0.4 * noise3( 4 * c, 4 * s + own, 5 * v ) ), lock = Math.abs( Math.sin( Math.PI * count * a ) ), hair = Math.abs( Math.sin( Math.PI * count * 3.02 * a + 1 ) );
		high[ i + j * nu ] -= here * deep * Math.min( 1, 1.25 * wide[ j ] / broad ) * ( 0.72 * ( 1 - lock ) ** 2.2 + 0.28 * ( 1 - hair ) ** 2 );

	}
	let most = 0, least = 0;
	for ( const h of high ) {

		most = Math.max( most, h );
		least = Math.min( least, h );

	}
	return { nu, nv, u0: ROUND, high, most, least, wraps };

}

function readSheet( { nu, nv, u0, high }: Sheet, u: number, v: number ): number {

	const x = Math.max( 0, Math.min( nu - 1.001, ( u / u0 + 1 ) / 2 * ( nu - 1 ) ) ), y = Math.max( 0, Math.min( nv - 1.001, v * ( nv - 1 ) ) ), i = Math.floor( x ), j = Math.floor( y ), a = x - i, b = y - j, p = i + j * nu;
	return ( high[ p ] * ( 1 - a ) + high[ p + 1 ] * a ) * ( 1 - b ) + ( high[ p + nu ] * ( 1 - a ) + high[ p + nu + 1 ] * a ) * b;

}

/** The numbers of one place along a body, as they are kept: where ( 0 to 2 ), its section ( 3 to 5 ), its side ( 6 to 8 ), its front ( 9 to 11 ), the way it goes ( 12 to 14 ), how far along ( 15 ), and how fast its section grows there ( 16 to 18 ). */
const HAS = 19;
/** how many pieces of a line are passed over at once where all of them are far */
const LOT = 6;

export function loftedOf( n: Lofted, edge: number, fine: number ): Lofts {

	const many = Array.isArray( n.side[ 0 ] ), sides = ( many ? n.side : [ n.side ] ) as readonly Vec[], rows = n.line.map( ( [ x, y, z, w, f, b = f ], k ) => [ x, y, z, w, f, b, ...sides[ Math.min( sides.length - 1, k ) ] ] ), fineRows = n.straight ? rows : finer( rows, Math.max( 4, Math.min( 12, Math.ceil( 90 / rows.length ) ) ) ), count = fineRows.length, at = new Float64Array( count * HAS );
	const { square: p = 2, ends = [ 'cut', 'cut' ], open } = n, low: Vec = [ Infinity, Infinity, Infinity ], high: Vec = [ - Infinity, - Infinity, - Infinity ];
	let long = 0;
	fineRows.forEach( ( r, k ) => {

		const before = fineRows[ Math.max( 0, k - 1 ) ], after = fineRows[ Math.min( count - 1, k + 1 ) ], way = unit( [ after[ 0 ] - before[ 0 ], after[ 1 ] - before[ 1 ], after[ 2 ] - before[ 2 ] ] ), s: Vec = [ r[ 6 ], r[ 7 ], r[ 8 ] ], along = s[ 0 ] * way[ 0 ] + s[ 1 ] * way[ 1 ] + s[ 2 ] * way[ 2 ], side = unit( [ s[ 0 ] - along * way[ 0 ], s[ 1 ] - along * way[ 1 ], s[ 2 ] - along * way[ 2 ] ] );
		if ( k ) long += Math.hypot( r[ 0 ] - before[ 0 ], r[ 1 ] - before[ 1 ], r[ 2 ] - before[ 2 ] );
		at.set( [ r[ 0 ], r[ 1 ], r[ 2 ], Math.max( 1e-5, r[ 3 ] ), Math.max( 1e-5, r[ 4 ] ), Math.max( 1e-5, r[ 5 ] ), ...side, ...cross( side, way ), ...way, long, 0, 0, 0 ], k * HAS );

	} );
	for ( let k = 0; k < count; k ++ ) {

		const a = Math.max( 0, k - 1 ) * HAS, b = Math.min( count - 1, k + 1 ) * HAS, l = at[ b + 15 ] - at[ a + 15 ] || 1;
		for ( let e = 0; e < 3; e ++ ) at[ k * HAS + 16 + e ] = ( at[ b + 3 + e ] - at[ a + 3 + e ] ) / l;

	}
	const girthAt = Float64Array.from( { length: count }, ( _, k ) => { const w = at[ k * HAS + 3 ], d = ( at[ k * HAS + 4 ] + at[ k * HAS + 5 ] ) / 2, h = ( ( w - d ) / ( w + d ) ) ** 2; return Math.PI * ( w + d ) * ( 1 + 3 * h / ( 10 + Math.sqrt( 4 - 3 * h ) ) ) * ( 1 + 0.06 * ( p - 2 ) ); } );
	const sheet = sheetOf( n.worked, ( v ) => { const s = v * long; let k = 1; while ( k < count - 1 && at[ k * HAS + 15 ] < s ) k ++; const a = at[ ( k - 1 ) * HAS + 15 ], b = at[ k * HAS + 15 ]; return mixed( girthAt[ k - 1 ], girthAt[ k ], Math.max( 0, Math.min( 1, ( s - a ) / ( b - a || 1 ) ) ) ); }, () => long, true, fine ), most = sheet?.most ?? 0;
	for ( let k = 0; k < count; k ++ ) for ( let a = 0; a < 3; a ++ ) {

		// (as far as its section reaches along each of the three axes)
		const o = k * HAS, cap = ( ends[ 0 ] === 'round' && k === 0 ) || ( ends[ 1 ] === 'round' && k === count - 1 ) ? Math.min( at[ o + 3 ], at[ o + 4 ] ) : 0, r = Math.hypot( at[ o + 3 ] * at[ o + 6 + a ], Math.max( at[ o + 4 ], at[ o + 5 ] ) * at[ o + 9 + a ] ) * ( p > 2 ? 2 ** ( 0.5 - 1 / p ) : 1 ) + Math.max( 0, most ) + cap;
		low[ a ] = Math.min( low[ a ], at[ o + a ] - r );
		high[ a ] = Math.max( high[ a ], at[ o + a ] + r );

	}
	// (a box round every few pieces of its line)
	const lots = Math.ceil( ( count - 1 ) / LOT ), box = new Float64Array( lots * 6 );
	for ( let l = 0; l < lots; l ++ ) for ( let a = 0; a < 3; a ++ ) {

		let lo = Infinity, hi = - Infinity;
		for ( let k = l * LOT; k <= Math.min( count - 1, ( l + 1 ) * LOT ); k ++ ) {

			lo = Math.min( lo, at[ k * HAS + a ] );
			hi = Math.max( hi, at[ k * HAS + a ] );

		}
		box[ l * 6 + a ] = lo;
		box[ l * 6 + 3 + a ] = hi;

	}
	const K = 1.7 * edge, grown = ( a: number, b: number, e: number, l: number, t: number ): number => {

		// (as round between two places as at them, or light would catch every step)
		const p0 = at[ a + e ], p1 = at[ b + e ];
		return n.straight ? p0 + ( p1 - p0 ) * t : p0 + ( p1 - p0 ) * t * t * ( 3 - 2 * t ) + l * t * ( 1 - t ) * ( at[ a + 13 + e ] * ( 1 - t ) - at[ b + 13 + e ] * t );

	};
	return { low, high, far: ( x, y, z ) => {

		// (the place of its line that is nearest, and the section there)
		let near = Infinity, a = 0, raw = 0;
		for ( let l = 0; l < lots; l ++ ) {

			const o = l * 6, bx = Math.max( box[ o ] - x, x - box[ o + 3 ], 0 ), by = Math.max( box[ o + 1 ] - y, y - box[ o + 4 ], 0 ), bz = Math.max( box[ o + 2 ] - z, z - box[ o + 5 ], 0 );
			if ( bx * bx + by * by + bz * bz >= near ) continue;
			for ( let k = l * LOT; k < Math.min( count - 1, ( l + 1 ) * LOT ); k ++ ) {

				const p0 = k * HAS, p1 = p0 + HAS, ex = at[ p1 ] - at[ p0 ], ey = at[ p1 + 1 ] - at[ p0 + 1 ], ez = at[ p1 + 2 ] - at[ p0 + 2 ], qx = x - at[ p0 ], qy = y - at[ p0 + 1 ], qz = z - at[ p0 + 2 ], r = ( qx * ex + qy * ey + qz * ez ) / ( ex * ex + ey * ey + ez * ez || 1e-12 ), t = Math.max( 0, Math.min( 1, r ) ), d2 = ( qx - t * ex ) ** 2 + ( qy - t * ey ) ** 2 + ( qz - t * ez ) ** 2;
				if ( d2 >= near ) continue;
				near = d2;
				a = p0;
				raw = r;

			}

		}
		const b = a + HAS, t = Math.max( 0, Math.min( 1, raw ) ), m = ( e: number ) => at[ a + e ] + t * ( at[ b + e ] - at[ a + e ] ), wx = x - m( 0 ), wy = y - m( 1 ), wz = z - m( 2 );
		const s = wx * m( 6 ) + wy * m( 7 ) + wz * m( 8 ), f = wx * m( 9 ) + wy * m( 10 ) + wz * m( 11 ), l = at[ b + 15 ] - at[ a + 15 ], wide = grown( a, b, 3, l, t ), deep = grown( a, b, f > 0 ? 4 : 5, l, t ), thin = Math.min( wide, deep ), bs = m( 15 ), end = a === 0 && raw < 0 ? 0 : a === ( count - 2 ) * HAS && raw > 1 ? 1 : - 1, c = end >= 0 ? Math.abs( wx * m( 12 ) + wy * m( 13 ) + wz * m( 14 ) ) : 0, cut = end >= 0 && ends[ end as 0 | 1 ] === 'cut';
		const su = Math.abs( s ) / wide, fu = Math.abs( f ) / deep, cu = cut ? 0 : c / thin;
		let best: number;
		if ( p === 2 ) {

			const u = Math.sqrt( su * su + fu * fu + cu * cu ), v = Math.hypot( su / wide, fu / deep, cu / thin );
			best = v < 1e-9 ? - thin : u * ( u - 1 ) / v;

		} else {

			const u = ( su ** p + fu ** p + cu ** p ) ** ( 1 / p ), v = u ** ( 1 - p ) * Math.hypot( su ** ( p - 1 ) / wide, fu ** ( p - 1 ) / deep, cu ** ( p - 1 ) / thin );
			best = u < 1e-6 ? - thin : ( u - 1 ) / v;

		}
		if ( sheet && best < 1.5 * most + 6 * fine ) best -= readSheet( sheet, Math.atan2( s / wide, f / deep ) / ( 2 * Math.PI ), bs / long );
		else best -= most;
		// (where it widens quickly its face leans, and lies nearer than straight across)
		const share = su * su / ( su * su + fu * fu || 1 ), grows = share * m( 16 ) + ( 1 - share ) * m( f > 0 ? 17 : 18 );
		best /= Math.sqrt( 1 + grows * grows );
		const wall = best;
		if ( end < 0 || cut ) {

			const o = end >= 0 ? c : - Math.min( ends[ 0 ] === 'cut' ? bs : Infinity, ends[ 1 ] === 'cut' ? long - bs : Infinity );
			if ( o > - Infinity ) best = smax( best, o, K );

		}
		if ( open && bs > long - open.deep - open.wall ) best = smax( best, - Math.max( wall + open.wall, long - open.deep - bs ), Math.min( K, 0.5 * open.wall ) );
		return best;

	} };

}

export function hangingOf( n: Hanging, edge: number, fine: number ): Lofts {

	const rows = finer( n.line.map( ( p, k ) => [ ...p, n.falls[ Math.min( n.falls.length - 1, k ) ] ] ), Math.max( 4, Math.ceil( 40 / n.line.length ) ) ), count = rows.length, run = [ 0 ], thick = finer( n.thick.map( ( t ) => [ t ] ), 6 ).map( ( r ) => r[ 0 ] ), [ dx, dz ] = n.drift ?? [ 0, 0 ];
	for ( let k = 1; k < count; k ++ ) run.push( run[ k - 1 ] + Math.hypot( rows[ k ][ 0 ] - rows[ k - 1 ][ 0 ], rows[ k ][ 2 ] - rows[ k - 1 ][ 2 ] ) );
	const long = run[ count - 1 ] || 1e-6, fallAt = ( u: number ) => { const s = Math.abs( u ) * long; let k = 1; while ( k < count - 1 && run[ k ] < s ) k ++; return Math.max( 1e-3, mixed( rows[ k - 1 ][ 4 ], rows[ k ][ 4 ], Math.max( 0, Math.min( 1, ( s - run[ k - 1 ] ) / ( run[ k ] - run[ k - 1 ] || 1 ) ) ) ) ); };
	// (across the sheet both of its faces lie side by side)
	const sheet = sheetOf( n.worked, () => 2 * long, fallAt, false, fine ), most = Math.max( 0, sheet?.most ?? 0 ), K = Math.max( 1.7 * edge, n.soft ?? 0 ), stout = Math.max( ...thick ), low: Vec = [ Infinity, Infinity, Infinity ], high: Vec = [ - Infinity, - Infinity, - Infinity ], mean = rows.reduce( ( s, r ) => s + r[ 1 ], 0 ) / count, drop = rows.reduce( ( s, r ) => s + r[ 4 ], 0 ) / count;
	for ( const [ x, y, z, r, f ] of rows ) {

		const w = r * stout + most;
		low[ 0 ] = Math.min( low[ 0 ], x - w + Math.min( 0, dx ) );
		high[ 0 ] = Math.max( high[ 0 ], x + w + Math.max( 0, dx ) );
		low[ 2 ] = Math.min( low[ 2 ], z - w + Math.min( 0, dz ) );
		high[ 2 ] = Math.max( high[ 2 ], z + w + Math.max( 0, dz ) );
		low[ 1 ] = Math.min( low[ 1 ], y - f );
		high[ 1 ] = Math.max( high[ 1 ], y );

	}
	return { low, high, far: ( X, y, Z ) => {

		const swung = Math.max( 0, Math.min( 1, ( mean - y ) / drop ) ) ** 1.4, x = X - dx * swung, z = Z - dz * swung;
		let near = Infinity, k0 = 0, t0 = 0, over = 0, hand = 1;
		for ( let k = 0; k + 1 < count; k ++ ) {

			const a = rows[ k ], b = rows[ k + 1 ], ex = b[ 0 ] - a[ 0 ], ez = b[ 2 ] - a[ 2 ], px = x - a[ 0 ], pz = z - a[ 2 ], l2 = ex * ex + ez * ez || 1e-12, raw = ( px * ex + pz * ez ) / l2, t = Math.max( 0, Math.min( 1, raw ) ), d = Math.hypot( px - t * ex, pz - t * ez );
			if ( d >= near ) continue;
			near = d;
			k0 = k;
			t0 = t;
			hand = ez * px - ex * pz > 0 ? 1 : - 1;
			over = k === 0 && raw < 0 ? - raw * Math.sqrt( l2 ) : k === count - 2 && raw > 1 ? ( raw - 1 ) * Math.sqrt( l2 ) : 0;

		}
		const a = rows[ k0 ], b = rows[ k0 + 1 ], top = mixed( a[ 1 ], b[ 1 ], t0 ), falls = Math.max( 1e-3, mixed( a[ 4 ], b[ 4 ], t0 ) ), v = Math.max( 0, Math.min( 1, ( top - y ) / falls ) ), i = Math.min( thick.length - 2, Math.floor( v * ( thick.length - 1 ) ) ), half = mixed( a[ 3 ], b[ 3 ], t0 ) * mixed( thick[ i ], thick[ i + 1 ], v * ( thick.length - 1 ) - i );
		// (past its ends it is as far off as they are, and its faces are asked straight across)
		const across = over > 0 ? Math.sqrt( Math.max( 0, near * near - over * over ) ) : near, u = hand * mixed( run[ k0 ], run[ k0 + 1 ], t0 ) / long, rise = sheet && across < half + 1.5 * most + 6 * fine ? readSheet( sheet, u, v ) : most;
		let d = across - half - rise;
		d = smax( d, Math.max( y - top, top - falls - y ), K );
		return over > 0 || k0 === 0 || k0 === count - 2 ? smax( d, over > 0 ? over : - Math.min( k0 === 0 ? t0 * ( run[ 1 ] - run[ 0 ] ) : Infinity, k0 === count - 2 ? ( 1 - t0 ) * ( run[ count - 1 ] - run[ count - 2 ] ) : Infinity ), K ) : d;

	} };

}

/** The folds of cloth that hangs: they begin at different heights between `from` and `sets`, fewest at the top, and grow broader and deeper on their way down to `to`. `left` and `right` say between which places of the sheet they lie ( turns, or shares along a line ), `lean` how far a fold drifts to the side on its way. None is as broad as the next. */
export function pleats( { left, right, count, from, sets = 0.35, to = 1, wide, high, lean = 0, bunched = 0.5, seed = 1 }: { left: number; right: number; count: number; from: number; sets?: number; to?: number; /** half the breadth, and the height, of a fold at the hem, metres */ wide: number; high: number; lean?: number; /** how unlike each other they are, 0 to 1 */ bunched?: number; seed?: number } ): Fold[] {

	const rng = mulberry32( seed * 7919 + 13 ), shares = Array.from( { length: count }, () => 1 + bunched * ( 2 * rng() - 1 ) ), all = shares.reduce( ( a, b ) => a + b, 0 ), out: Fold[] = [];
	let at = 0;
	shares.forEach( ( s, k ) => {

		const mid = left + ( right - left ) * ( at + s / 2 ) / all, w = wide * s * ( 0.9 + 0.2 * rng() ), begins = from + sets * ( k % 3 === 0 ? 0.1 : k % 3 === 1 ? 0.55 : 1 ) * ( 0.6 + 0.6 * rng() ), side = lean * ( mid - ( left + right ) / 2 ) + 0.12 * ( right - left ) / count * ( 2 * rng() - 1 ), middle = mixed( begins, to, 0.5 );
		at += s;
		out.push( { line: [ [ mid - side, begins ], [ mid - 0.45 * side, middle ], [ mid, to + 0.02 ] ], wide: [ 0.35 * w, w ], high: [ 0.03 * high, high * ( 0.7 + 0.5 * rng() ) ], lean: ( rng() < 0.5 ? - 1 : 1 ) * ( 0.25 + 0.5 * rng() ) } );

	} );
	return out;

}

/** The folds of cloth held up at both sides: each a bow that hangs between two places, one under the other, deeper and further apart as they go down. */
export function bows( { left, right, count, from, to, sag, wide, high, lean = 0.6, seed = 1 }: { left: number; right: number; count: number; from: number; to: number; /** how far the middle of the lowest hangs below its ends, a share of the sheet's length */ sag: number; wide: number; high: number; lean?: number; seed?: number } ): Fold[] {

	const rng = mulberry32( seed * 6151 + 29 );
	return Array.from( { length: count }, ( _, k ): Fold => {

		const t = count > 1 ? k / ( count - 1 ) : 0.5, y = from + ( to - from ) * t ** 1.15, d = sag * ( 0.45 + 0.55 * t ), mid = ( left + right ) / 2 + 0.06 * ( right - left ) * ( 2 * rng() - 1 ), half = ( right - left ) / 2 * ( 0.86 + 0.14 * t );
		return { line: [ [ mid - half, y - 0.45 * d ], [ mid - 0.62 * half, y + 0.18 * d ], [ mid, y + 0.55 * d ], [ mid + 0.62 * half, y + 0.18 * d ], [ mid + half, y - 0.45 * d ] ], wide: wide * ( 0.8 + 0.4 * t ), high: high * ( 0.75 + 0.4 * rng() ), lean };

	} );

}

/** What is worked on a sheet, `k` times as large. */
const workedAs = ( { folds, patches, scales, strands }: Worked, k: number ): Worked => {

	const by = ( v: number | readonly [ number, number ] ) => typeof v === 'number' ? v * k : [ v[ 0 ] * k, v[ 1 ] * k ] as const;
	return { folds: folds?.map( ( f ) => ( { ...f, wide: by( f.wide ), high: by( f.high ) } ) ), patches: patches?.map( ( p ) => ( { ...p, high: p.high * k, rim: p.rim * k } ) ), scales: scales?.map( ( s ) => ( { ...s, high: s.high * k } ) ), strands: strands?.map( ( s ) => ( { ...s, deep: s.deep * k } ) ) };

};
/** The same form, `k` times as large. */
export function asLarge<T extends Lofted | Hanging>( n: T, k: number ): T {

	const line = n.line.map( ( p ) => p.map( ( v ) => ( v ?? 0 ) * k ) ), worked = n.worked && workedAs( n.worked, k );
	return ( n.kind === 'lofted' ? { ...n, line, worked, open: n.open && { deep: n.open.deep * k, wall: n.open.wall * k } } : { ...n, line, worked, falls: n.falls.map( ( f ) => f * k ), drift: n.drift?.map( ( d ) => d * k ), soft: n.soft && n.soft * k } ) as unknown as T;

}
/** The same seen in a mirror that stands across x. */
export function otherHand<T extends Lofted | Hanging>( n: T ): T {

	// (the front stays the front only if the side is turned about, so what lay to its side now lies to the other)
	const w = n.worked, flip = ( l: readonly Spot2[] ): Spot2[] => l.map( ( [ u, v ] ) => [ - u, v ] ), worked = w && { ...w, folds: w.folds?.map( ( f ) => ( { ...f, line: flip( f.line ), lean: f.lean && - f.lean } ) ), patches: w.patches?.map( ( p ) => ( { ...p, outline: flip( p.outline ) } ) ) };
	if ( n.kind === 'hanging' ) return { ...n, worked, line: n.line.map( ( [ x, ...rest ] ) => [ - x, ...rest ] ), drift: n.drift && [ - n.drift[ 0 ], n.drift[ 1 ] ] } as T;
	const turned = ( [ x, y, z ]: Vec ): Vec => [ x, - y, - z ], many = Array.isArray( n.side[ 0 ] );
	return { ...n, worked, line: n.line.map( ( [ x, ...rest ] ) => [ - x, ...rest ] ), side: many ? ( n.side as readonly Vec[] ).map( turned ) : turned( n.side as Vec ) } as T;

}
