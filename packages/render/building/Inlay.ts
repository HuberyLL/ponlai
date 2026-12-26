// A face put together of flat pieces in a bed: tiles cut to a pattern, square tiles that are painted, bricks some
// of which are glazed, sheets of lead side by side.
//
// Every piece is a polygon with a colour of its own, its edges a little lower than its middle, a joint round it
// through which one sees the bed. No piece is drawn finer than its own corners, so a whole field of a wall costs
// no more than a brick or two. What is painted on a tile is a piece as well, that lies a hair higher.
//
// It lies in x and y, its face toward z; or it is bent as it is laid, round a tower or over a dome.
import { mulberry32 } from '../util/noise.ts';
import { type Vec, cross, unit } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Point } from './Drawing.ts';
import { insetRing } from './plan/Stars.ts';

/** `tint`: which of the colours it has; `over`: painted on the piece before it, so many layers up; `lies`: lower ( less than 0 ) or higher than the others, metres. */
export interface InlayPiece { line: readonly Point[]; tint: number; over?: number; lies?: number }
/** `colours`: one of these for each piece, by chance; `gone`: how much of its glaze is not there, 1 for bare clay; `lost`: how many of its pieces have come off, a share. */
export interface InlayTint { colours: ReadonlyArray<readonly [ number, number, number ]>; rough: number; gone?: number; lost?: number }
export interface Inlay {
	surface: string;
	/** one repeat, its middle at 0 */
	size: readonly [ number, number ];
	pieces: readonly InlayPiece[];
	tints: readonly InlayTint[];
	bed: { surface: string; colour: readonly [ number, number, number ]; deep: number };
	/** half a joint, how broad the slope along an edge is and how much lower it is there, metres; how far a piece leans, radians; how much lighter one is than another of its colour */
	joint: number;
	edge: readonly [ broad: number, low: number ];
	leans: number;
	differ: number;
}

const areaOf = ( line: readonly Point[] ) => line.reduce( ( s, [ x, y ], i ) => { const [ u, v ] = line[ ( i + 1 ) % line.length ]; return s + x * v - u * y; }, 0 ) / 2;
/** The triangles of a polygon that runs against the clock, by cutting off its corners one after the other. */
export function triangled( line: readonly Point[] ): Array<readonly [ number, number, number ]> {

	const left = line.map( ( _, i ) => i ), out: Array<readonly [ number, number, number ]> = [], turn = ( a: Point, b: Point, c: Point ) => ( b[ 0 ] - a[ 0 ] ) * ( c[ 1 ] - a[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( c[ 0 ] - a[ 0 ] );
	while ( left.length > 3 ) {

		const n = left.length, at = ( i: number ) => line[ left[ ( i + n ) % n ] ];
		let k = - 1, best = - Infinity;
		for ( let i = 0; i < n; i ++ ) {

			const a = at( i - 1 ), b = at( i ), c = at( i + 1 ), t = turn( a, b, c );
			if ( t <= 1e-14 ) { if ( t > - 1e-14 && best < - 1 ) { k = i; best = - 1; } continue; }
			// (the roundest of those that hold no other corner)
			if ( left.some( ( v, j ) => { if ( j === i || j === ( i + 1 ) % n || j === ( i + n - 1 ) % n ) return false; const p = line[ v ]; return turn( a, b, p ) >= - 1e-15 && turn( b, c, p ) >= - 1e-15 && turn( c, a, p ) >= - 1e-15 && Math.hypot( p[ 0 ] - a[ 0 ], p[ 1 ] - a[ 1 ] ) > 1e-9 && Math.hypot( p[ 0 ] - c[ 0 ], p[ 1 ] - c[ 1 ] ) > 1e-9; } ) ) continue;
			const l = Math.max( Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ), Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ), Math.hypot( a[ 0 ] - c[ 0 ], a[ 1 ] - c[ 1 ] ) ), q = t / l / l;
			if ( q > best ) { best = q; k = i; }

		}
		if ( k < 0 ) break;
		if ( best > 0 ) out.push( [ left[ ( k + n - 1 ) % n ], left[ k ], left[ ( k + 1 ) % n ] ] );
		left.splice( k, 1 );

	}
	if ( left.length === 3 && turn( line[ left[ 0 ] ], line[ left[ 1 ] ], line[ left[ 2 ] ] ) > 1e-14 ) out.push( [ left[ 0 ], left[ 1 ], left[ 2 ] ] );
	return out;

}

/** What of a polygon lies in an oblong round 0; nothing if none of it does. */
export function clippedTo( line: readonly Point[], [ x0, x1, y0, y1 ]: readonly [ number, number, number, number ] ): Point[] {

	const cut = ( p: readonly Point[], k: 0 | 1, at: number, side: 1 | - 1 ): Point[] => p.flatMap( ( a, i ): Point[] => { const b = p[ ( i + 1 ) % p.length ], u = side * ( a[ k ] - at ), v = side * ( b[ k ] - at ), t = u / ( u - v ), x: Point[] = ( u < 0 ) !== ( v < 0 ) ? [ [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ] ] : []; return u < 0 ? x : [ a, ...x ]; } );
	return cut( cut( cut( cut( line, 0, x0, 1 ), 0, x1, - 1 ), 1, y0, 1 ), 1, y1, - 1 );

}

/** What of a polygon lies within something: `within` says how far inside it a place is, metres, less than 0 outside. Cut straight from edge to edge, which is as near as it needs to be where a piece is small beside the arch that cuts it. */
export function croppedTo( line: readonly Point[], within: ( x: number, y: number ) => number ): Point[] {

	const at = line.map( ( p ) => within( p[ 0 ], p[ 1 ] ) );
	if ( at.every( ( v ) => v >= - 1e-6 ) ) return [ ...line ];
	if ( at.every( ( v ) => v <= 1e-6 ) ) return [];
	return line.flatMap( ( a, i ): Point[] => {

		const j = ( i + 1 ) % line.length, b = line[ j ], u = at[ i ], v = at[ j ], out: Point[] = u >= 0 ? [ a ] : [];
		if ( ( u >= 0 ) === ( v >= 0 ) ) return out;
		// (the edge may end at a corner: the place is looked for)
		let low = 0, high = 1;
		for ( let k = 0; k < 18; k ++ ) { const m = ( low + high ) / 2; if ( ( within( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * m, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * m ) >= 0 ) === ( u >= 0 ) ) low = m; else high = m; }
		return [ ...out, [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * low, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * low ] ];

	} );

}

/** `laid`: where a place of a repeat comes to lie, so far out of its face; `within`: how far inside the field a place is, what lies outside being cut off; `flat`: seen from so far that no edge, joint or side is told; `fine`: how long a piece may be before it is divided, so that a long one follows what it is bent over instead of sinking into it, and is cut where an opening is narrower than it; `open`: with nothing behind it. */
export interface InlayHow { laid?: ( x: number, y: number, out: number ) => Vec; within?: ( x: number, y: number ) => number; flat?: boolean; fine?: number; open?: boolean }
/** Divides a triangle until none of its sides is longer than so. Whether a side is halved depends on that side alone, so two triangles that share one stay joined. */
function divided( [ a, b, c ]: readonly [ Point, Point, Point ], fine: number, out: Array<readonly [ Point, Point, Point ]> ): void {

	const long = ( p: Point, q: Point ) => Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) > fine, mid = ( p: Point, q: Point ): Point => [ ( p[ 0 ] + q[ 0 ] ) / 2, ( p[ 1 ] + q[ 1 ] ) / 2 ], ab = long( a, b ), bc = long( b, c ), ca = long( c, a ), n = + ab + + bc + + ca;
	if ( ! n ) { out.push( [ a, b, c ] ); return; }
	if ( n === 3 ) { const p = mid( a, b ), q = mid( b, c ), r = mid( c, a ); for ( const t of [ [ a, p, r ], [ p, b, q ], [ r, q, c ], [ p, q, r ] ] as const ) divided( t, fine, out ); return; }
	// (turned so that the first side is one that is halved, and the last one not if two are)
	const [ p, q, w ] = n === 1 ? ab ? [ a, b, c ] : bc ? [ b, c, a ] : [ c, a, b ] : ! ca ? [ a, b, c ] : ! ab ? [ b, c, a ] : [ c, a, b ], m = mid( p, q );
	if ( n === 1 ) { divided( [ p, m, w ], fine, out ); divided( [ m, q, w ], fine, out ); return; }
	const o = mid( q, w );
	divided( [ m, q, o ], fine, out ); divided( [ p, m, o ], fine, out ); divided( [ p, o, w ], fine, out );

}
/** Grows one repeat. */
export function growInlay( mesh: GrownMesh, n: Inlay, seed: number, { laid = ( x, y, z ) => [ x, y, z ], within, flat = false, fine = 0, open = false }: InlayHow = {} ): void {

	const rng = mulberry32( seed ), out = mesh.surface( n.surface ), under = mesh.surface( n.bed.surface ), [ W, H ] = n.size, e = 0.002;
	/** how a face lies at a place: out of it, and along x and y */
	const ways = ( x: number, y: number ): [ Vec, Vec, Vec ] => { const o = laid( x, y, 0 ), p = laid( x + e, y, 0 ), q = laid( x, y + e, 0 ), u = unit( [ p[ 0 ] - o[ 0 ], p[ 1 ] - o[ 1 ], p[ 2 ] - o[ 2 ] ] ), v = unit( [ q[ 0 ] - o[ 0 ], q[ 1 ] - o[ 1 ], q[ 2 ] - o[ 2 ] ] ); return [ unit( cross( u, v ) ), u, v ]; };
	for ( const { line: whole, tint: k, over = 0, lies = 0 } of n.pieces ) {

		const { colours, rough, gone = 0, lost = 0 } = n.tints[ k ], a = rng(), b = rng(), c = rng(), d = rng(), l = rng(), own = rng();
		if ( l < lost ) continue;
		const large = fine > 0 && [ 0, 1 ].some( ( i ) => Math.max( ...whole.map( ( q ) => q[ i ] ) ) - Math.min( ...whole.map( ( q ) => q[ i ] ) ) > fine ), cut = within && ! large ? croppedTo( whole, within ) : whole, line = areaOf( cut ) < 0 ? [ ...cut ].reverse() : cut;
		if ( line.length < 3 || areaOf( line ) < 1e-6 ) continue;
		const mid: Point = [ line.reduce( ( s, p ) => s + p[ 0 ], 0 ) / line.length, line.reduce( ( s, p ) => s + p[ 1 ], 0 ) / line.length ];
		const rim = over || flat ? line : insetRing( line, n.joint ), broad = over ? 0.3 * n.edge[ 0 ] : n.edge[ 0 ], top = flat ? rim : insetRing( rim, broad ), face = flat || top.every( ( p, i ) => { const o = top[ ( i + 1 ) % top.length ], r = rim[ i ], q = rim[ ( i + 1 ) % rim.length ]; return ( o[ 0 ] - p[ 0 ] ) * ( q[ 0 ] - r[ 0 ] ) + ( o[ 1 ] - p[ 1 ] ) * ( q[ 1 ] - r[ 1 ] ) > 0; } ) && areaOf( top ) > 0.1 * areaOf( rim ) ? top : rim;
		if ( areaOf( rim ) < 1e-6 ) continue;
		const dim = 1 + n.differ * ( 2 * a - 1 ), [ r, g, bl ] = colours[ Math.floor( b * colours.length ) ], tone = [ r * dim, g * dim, bl * dim, Math.min( 1, rough * ( 0.85 + 0.3 * c ) ) ] as [ number, number, number, number ], lean: Point = [ n.leans * ( 2 * c - 1 ), n.leans * ( 2 * d - 1 ) ], up = ( [ x, y ]: Point ) => lies + 0.0004 * over * ( flat ? 4 : 1 ) + ( over ? 0 : lean[ 0 ] * ( x - mid[ 0 ] ) + lean[ 1 ] * ( y - mid[ 1 ] ) ), first = out.count;
		const put = ( p: Point, z: number, tilt: number, edge: number, off?: Point ) => { const [ m, u, v ] = ways( p[ 0 ], p[ 1 ] ), w: Point = off ?? [ p[ 0 ] - mid[ 0 ], p[ 1 ] - mid[ 1 ] ], q = Math.hypot( ...w ) || 1; out.vertex( laid( p[ 0 ], p[ 1 ], z ), unit( [ 0, 1, 2 ].map( ( i ) => m[ i ] + u[ i ] * ( tilt * w[ 0 ] / q - ( over ? 0 : lean[ 0 ] ) ) + v[ i ] * ( tilt * w[ 1 ] / q - ( over ? 0 : lean[ 1 ] ) ) ) as Vec ), edge, gone, tone, 0, 0, own ); };
		if ( large ) {

			const at = new Map<string, number>(), node = ( p: Point ) => { const key = `${ p[ 0 ].toFixed( 5 ) } ${ p[ 1 ].toFixed( 5 ) }`; let i = at.get( key ); if ( i === undefined ) { at.set( key, i = out.count ); put( p, up( p ), 0, 0.5 ); } return i; }, deep = Math.min( lies, 0 ) - n.bed.deep - 0.002, sides = ! over && ! ( flat && lies < 0.004 ), low = face !== rim ? n.edge[ 1 ] : 0;
			const wall = ( p: Point, q: Point, drop: number, tilt: number ) => { const i = out.count, off: Point = [ q[ 1 ] - p[ 1 ], p[ 0 ] - q[ 0 ] ]; put( p, up( p ) - drop, tilt, 0.62, off ); put( q, up( q ) - drop, tilt, 0.62, off ); put( p, deep, 40, 0.9, off ); put( q, deep, 40, 0.9, off ); out.index.push( i, i + 2, i + 3, i, i + 3, i + 1 ); };
			const all: Array<readonly [ Point, Point, Point ]> = [];
			for ( const [ i, j, q ] of triangled( face ) ) divided( [ face[ i ], face[ j ], face[ q ] ], fine, all );
			for ( const t of all ) {

				const c = within ? croppedTo( t, within ) : t;
				if ( c.length < 3 ) continue;
				for ( let q = 2; q < c.length; q ++ ) out.index.push( node( c[ 0 ] ), node( c[ q - 1 ] ), node( c[ q ] ) );
				// (where it is cut off one sees how thick it is)
				if ( sides && within && t.some( ( p ) => within( p[ 0 ], p[ 1 ] ) < - 1e-6 ) ) c.forEach( ( p, i ) => { const q = c[ ( i + 1 ) % c.length ]; if ( Math.abs( within( p[ 0 ], p[ 1 ] ) ) < 2e-4 && Math.abs( within( q[ 0 ], q[ 1 ] ) ) < 2e-4 ) wall( p, q, 0, 0.3 ); } );

			}
			if ( sides ) rim.forEach( ( p, i ) => {

				const q = rim[ ( i + 1 ) % rim.length ], u = face[ i ], v = face[ ( i + 1 ) % rim.length ], m = Math.max( 1, Math.ceil( Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) / fine ) ), on = ( g: Point, h: Point, t: number ): Point => [ g[ 0 ] + ( h[ 0 ] - g[ 0 ] ) * t, g[ 1 ] + ( h[ 1 ] - g[ 1 ] ) * t ];
				for ( let k = 0; k < m; k ++ ) {

					let t0 = k / m, t1 = ( k + 1 ) / m;
					if ( within ) {

						const deepAt = ( t: number ) => within( ...on( p, q, t ) ), a0 = deepAt( t0 ) >= 0, a1 = deepAt( t1 ) >= 0;
						if ( ! a0 && ! a1 ) continue;
						if ( a0 !== a1 ) { let x = t0, y = t1; for ( let e = 0; e < 14; e ++ ) { const h = ( x + y ) / 2; if ( ( deepAt( h ) >= 0 ) === a0 ) x = h; else y = h; } if ( a0 ) t1 = x; else t0 = y; }

					}
					const a = on( p, q, t0 ), b = on( p, q, t1 );
					if ( face !== rim ) { const c = node( on( u, v, t0 ) ), d = node( on( u, v, t1 ) ), i = out.count; put( a, up( a ) - low, 0.9, 0.62 ); put( b, up( b ) - low, 0.9, 0.62 ); out.index.push( c, i, i + 1, c, i + 1, d ); }
					wall( a, b, low, 0.9 );

				}

			} );
			continue;

		}
		face.forEach( ( p ) => put( p, up( p ), 0, 0.5 ) );
		for ( const [ i, j, q ] of triangled( face ) ) out.index.push( first + i, first + j, first + q );
		if ( over || ( flat && lies < 0.004 ) ) continue;
		const low = first + face.length, count = rim.length;
		rim.forEach( ( p ) => put( p, up( p ) - ( face !== rim ? n.edge[ 1 ] : 0 ), face !== rim ? 0.9 : 0.3, 0.62 ) );
		// (its sides go down into the bed)
		rim.forEach( ( p ) => put( p, Math.min( lies, 0 ) - n.bed.deep - 0.002, 40, 0.9 ) );
		for ( let i = 0; i < count; i ++ ) { const j = ( i + 1 ) % count; if ( face !== rim ) out.index.push( first + i, low + i, low + j, first + i, low + j, first + j ); out.index.push( low + i, low + count + i, low + count + j, low + i, low + count + j, low + j ); }

	}
	if ( open ) return;
	// (what is seen between them)
	const nx = Math.max( 2, Math.ceil( W / 0.16 ) ), ny = Math.max( 2, Math.ceil( H / 0.16 ) ), [ r, g, b ] = n.bed.colour, at = ( i: number, j: number ): Point => [ W * ( i / nx - 0.5 ), H * ( j / ny - 0.5 ) ];
	for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const cell = [ at( i, j ), at( i + 1, j ), at( i + 1, j + 1 ), at( i, j + 1 ) ], line = within ? croppedTo( cell, within ) : cell, first = under.count;
		if ( line.length < 3 ) continue;
		for ( const [ x, y ] of line ) under.vertex( laid( x, y, - n.bed.deep ), ways( x, y )[ 0 ], 0.6, 1, [ r, g, b, 0.95 ], 0, 0, 0 );
		for ( let q = 2; q < line.length; q ++ ) under.index.push( first, first + q - 1, first + q );

	}

}
