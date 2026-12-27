// Where scales and feathers stand: spots in rows over the skin, each row set half a spot aside from the one
// before it, as wide apart and as long as is asked at every place, and heading the way that is asked.
//
// No net is wrapped round the body. Every point of the skin holds the spot nearest to it, and agrees with
// the points round it on where that is ( a position field, after "Instant Field-Aligned Meshes", Jakob and
// others 2015 ): so rows close round a leg and a tail, and where the body widens one row becomes two.
import { mulberry32 } from '../util/noise.ts';
import { roundEach, type Skin } from './Skin.ts';
import { cross, dot, squareTo, unit, type Vec } from './Vec.ts';

export interface Spots {
	count: number;
	/** the triangle of the skin each stands on, and where in it */
	triangle: Uint32Array;
	corner: Float32Array;
	/** the way it heads along the skin, and the skin's normal there */
	way: Float32Array;
	out: Float32Array;
	/** how far it is to the next in its row, and to the next row */
	wide: Float32Array;
	long: Float32Array;
}

export interface Rows {
	seed: number;
	/** how often every point asks its neighbours */
	turns?: number;
}

/** The skin's triangles, split where they are too coarse for the spots; each remembers which of the skin's it lies in, and where. */
function denser( skin: Skin, flow: Float32Array, wide: Float32Array, long: Float32Array, need: number ) {

	const at = [ ...[ 0, 1, 2 ].map( ( k ) => Array.from( { length: wide.length }, ( _, i ) => skin.position[ i * 3 + k ] ) ), ...[ 0, 1, 2 ].map( ( k ) => Array.from( { length: wide.length }, ( _, i ) => skin.normal[ i * 3 + k ] ) ), ...[ 0, 1, 2 ].map( ( k ) => Array.from( { length: wide.length }, ( _, i ) => flow[ i * 3 + k ] ) ), Array.from( wide ), Array.from( long ) ];
	const [ X, Y, Z ] = at, W = at[ 9 ], L = at[ 10 ];
	let I: ArrayLike<number> = skin.index, of: ArrayLike<number> = Uint32Array.from( { length: skin.index.length / 3 }, ( _, t ) => t ), corners: ArrayLike<number> = Float32Array.from( { length: skin.index.length * 2 }, ( _, k ) => [ 1, 0, 0, 1, 0, 0 ][ k % 6 ] );
	for ( let turn = 0; turn < 3; turn ++ ) {

		const mids = new Map<number, number>(), index: number[] = [], from: number[] = [], place: number[] = [], n = X.length;
		const mid = ( a: number, b: number ) => {

			const key = a < b ? a * n + b : b * n + a, had = mids.get( key );
			if ( had !== undefined ) return had;
			for ( const field of at ) field.push( ( field[ a ] + field[ b ] ) / 2 );
			mids.set( key, X.length - 1 );
			return X.length - 1;

		};
		let split = 0;
		for ( let t = 0; t < I.length / 3; t ++ ) {

			const v = [ I[ t * 3 ], I[ t * 3 + 1 ], I[ t * 3 + 2 ] ], cell = Math.min( ...v.map( ( i ) => W[ i ] > 0 ? Math.min( W[ i ], L[ i ] ) : Infinity ) ), c = [ 0, 1, 2, 3, 4, 5 ].map( ( k ) => corners[ t * 6 + k ] );
			const most = Math.max( ...[ [ 0, 1 ], [ 1, 2 ], [ 2, 0 ] ].map( ( [ a, b ] ) => Math.hypot( X[ v[ a ] ] - X[ v[ b ] ], Y[ v[ a ] ] - Y[ v[ b ] ], Z[ v[ a ] ] - Z[ v[ b ] ] ) ) );
			if ( most * need <= cell ) { index.push( ...v ); from.push( of[ t ] ); place.push( ...c ); continue; }
			split ++;
			const m = [ mid( v[ 0 ], v[ 1 ] ), mid( v[ 1 ], v[ 2 ] ), mid( v[ 2 ], v[ 0 ] ) ], h = [ [ 0, 1 ], [ 1, 2 ], [ 2, 0 ] ].map( ( [ a, b ] ) => [ ( c[ a * 2 ] + c[ b * 2 ] ) / 2, ( c[ a * 2 + 1 ] + c[ b * 2 + 1 ] ) / 2 ] ), p = [ 0, 1, 2 ].map( ( k ) => [ c[ k * 2 ], c[ k * 2 + 1 ] ] );
			index.push( v[ 0 ], m[ 0 ], m[ 2 ], m[ 0 ], v[ 1 ], m[ 1 ], m[ 2 ], m[ 1 ], v[ 2 ], m[ 0 ], m[ 1 ], m[ 2 ] );
			from.push( of[ t ], of[ t ], of[ t ], of[ t ] );
			place.push( ...p[ 0 ], ...h[ 0 ], ...h[ 2 ], ...h[ 0 ], ...p[ 1 ], ...h[ 1 ], ...h[ 2 ], ...h[ 1 ], ...p[ 2 ], ...h[ 0 ], ...h[ 1 ], ...h[ 2 ] );

		}
		I = index; of = from; corners = place;
		if ( ! split ) break;

	}
	return { n: X.length, P: [ X, Y, Z ].map( ( a ) => Float64Array.from( a ) ), N: at.slice( 3, 6 ).map( ( a ) => Float64Array.from( a ) ), F: at.slice( 6, 9 ).map( ( a ) => Float64Array.from( a ) ), W: Float64Array.from( W ), L: Float64Array.from( L ), I: Uint32Array.from( I ), of: Uint32Array.from( of ), corners: Float32Array.from( corners ) };

}

/** Spots over the skin. `flow`: the way they head at each of its points, `wide` and `long`: how far apart they stand there in a row and from row to row; none stand where `wide` is nothing. */
export function rowsOn( skin: Skin, flow: Float32Array, wide: Float32Array, long: Float32Array, { seed, turns = 60 }: Rows ): Spots {

	const { n, P: [ X, Y, Z ], N: [ NX, NY, NZ ], F: [ FX, FY, FZ ], W, L, I, of, corners } = denser( skin, flow, wide, long, 2.6 ), { start, round } = roundEach( I, n ), rng = mulberry32( seed );
	// each point's own directions: along the way, and across it to the side
	const SX = new Float64Array( n ), SY = new Float64Array( n ), SZ = new Float64Array( n ), live = new Uint8Array( n );
	for ( let i = 0; i < n; i ++ ) {

		if ( W[ i ] <= 0 ) continue;
		live[ i ] = 1;
		const nn = unit( [ NX[ i ], NY[ i ], NZ[ i ] ] ), f = squareTo( [ FX[ i ], FY[ i ], FZ[ i ] ], nn ), s = cross( nn, f );
		[ NX[ i ], NY[ i ], NZ[ i ] ] = nn; [ FX[ i ], FY[ i ], FZ[ i ] ] = f; [ SX[ i ], SY[ i ], SZ[ i ] ] = s;

	}
	// the spot each point holds
	const OX = X.slice(), OY = Y.slice(), OZ = Z.slice();
	const hit = [ 0, 0, 0 ];
	// of the rows through ( ox, oy, oz ), as they run at the point `j`, the spot nearest to ( x, y, z ): into `hit`; true if it is that one itself
	const nearest = ( ox: number, oy: number, oz: number, j: number, x: number, y: number, z: number ) => {

		const dx = x - ox, dy = y - oy, dz = z - oz, a = ( dx * SX[ j ] + dy * SY[ j ] + dz * SZ[ j ] ) / W[ j ], b = ( dx * FX[ j ] + dy * FY[ j ] + dz * FZ[ j ] ) / L[ j ], low = Math.floor( b );
		const m0 = Math.round( a - low / 2 ) + low / 2, m1 = Math.round( a - ( low + 1 ) / 2 ) + ( low + 1 ) / 2, d0 = ( ( a - m0 ) * W[ j ] ) ** 2 + ( ( b - low ) * L[ j ] ) ** 2, d1 = ( ( a - m1 ) * W[ j ] ) ** 2 + ( ( b - low - 1 ) * L[ j ] ) ** 2;
		const k = d0 <= d1 ? low : low + 1, m = d0 <= d1 ? m0 : m1, u = m * W[ j ], v = k * L[ j ];
		hit[ 0 ] = ox + SX[ j ] * u + FX[ j ] * v; hit[ 1 ] = oy + SY[ j ] * u + FY[ j ] * v; hit[ 2 ] = oz + SZ[ j ] * u + FZ[ j ] * v;
		return k === 0 && m === 0;

	};
	// laid down first from one place on over the whole skin, ring by ring, so that far parts agree from the start
	const order = new Uint32Array( n ), seen = new Uint8Array( n );
	let many = 0;
	const begin = Array.from( { length: n }, ( _, i ) => i ).filter( ( i ) => live[ i ] ).sort( ( a, b ) => Y[ b ] - Y[ a ] );
	for ( const first of begin ) {

		if ( seen[ first ] ) continue;
		seen[ first ] = 1;
		let open = many;
		order[ many ++ ] = first;
		while ( open < many ) {

			const i = order[ open ++ ];
			for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) {

				const j = round[ k ];
				if ( seen[ j ] || ! live[ j ] ) continue;
				seen[ j ] = 1;
				nearest( OX[ i ], OY[ i ], OZ[ i ], j, X[ j ], Y[ j ], Z[ j ] );
				const off = ( hit[ 0 ] - X[ j ] ) * NX[ j ] + ( hit[ 1 ] - Y[ j ] ) * NY[ j ] + ( hit[ 2 ] - Z[ j ] ) * NZ[ j ];
				OX[ j ] = hit[ 0 ] - off * NX[ j ]; OY[ j ] = hit[ 1 ] - off * NY[ j ]; OZ[ j ] = hit[ 2 ] - off * NZ[ j ];
				order[ many ++ ] = j;

			}

		}

	}
	for ( let turn = 0; turn < turns; turn ++ ) for ( let q = 0; q < many; q ++ ) {

		const i = order[ turn & 1 ? many - 1 - q : q ];
		let x = OX[ i ], y = OY[ i ], z = OZ[ i ], w = 0;
		for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) {

			const j = round[ k ];
			if ( ! live[ j ] ) continue;
			nearest( OX[ j ], OY[ j ], OZ[ j ], j, x, y, z );
			w ++;
			x += ( hit[ 0 ] - x ) / w; y += ( hit[ 1 ] - y ) / w; z += ( hit[ 2 ] - z ) / w;
			const off = ( x - X[ i ] ) * NX[ i ] + ( y - Y[ i ] ) * NY[ i ] + ( z - Z[ i ] ) * NZ[ i ];
			x -= off * NX[ i ]; y -= off * NY[ i ]; z -= off * NZ[ i ];

		}
		if ( ! w ) continue;
		nearest( x, y, z, i, X[ i ], Y[ i ], Z[ i ] );
		OX[ i ] = hit[ 0 ]; OY[ i ] = hit[ 1 ]; OZ[ i ] = hit[ 2 ];

	}

	// points that hold the same spot go together, each weighed by the skin round it
	const area = new Float64Array( n ), up = Uint32Array.from( { length: n }, ( _, i ) => i ), top = ( i: number ) => { while ( up[ i ] !== i ) { up[ i ] = up[ up[ i ] ]; i = up[ i ]; } return i; };
	for ( let t = 0; t < I.length; t += 3 ) {

		const a = I[ t ], b = I[ t + 1 ], c = I[ t + 2 ], ux = X[ b ] - X[ a ], uy = Y[ b ] - Y[ a ], uz = Z[ b ] - Z[ a ], vx = X[ c ] - X[ a ], vy = Y[ c ] - Y[ a ], vz = Z[ c ] - Z[ a ], s = Math.hypot( uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx ) / 6;
		area[ a ] += s; area[ b ] += s; area[ c ] += s;

	}
	for ( let i = 0; i < n; i ++ ) if ( live[ i ] ) for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) {

		const j = round[ k ];
		if ( j <= i || ! live[ j ] ) continue;
		if ( nearest( OX[ i ], OY[ i ], OZ[ i ], i, OX[ j ], OY[ j ], OZ[ j ] ) && Math.hypot( OX[ i ] - OX[ j ], OY[ i ] - OY[ j ], OZ[ i ] - OZ[ j ] ) < 0.36 * Math.min( W[ i ], L[ i ] * 1.2 ) ) up[ top( i ) ] = top( j );

	}
	interface Heap { x: number; y: number; z: number; full: number; w: number; near: number; least: number }
	const heaps = new Map<number, Heap>();
	for ( let i = 0; i < n; i ++ ) if ( live[ i ] ) {

		const r = top( i ), w = area[ i ] / ( W[ i ] * L[ i ] ), h = heaps.get( r ) ?? { x: 0, y: 0, z: 0, full: 0, w: 0, near: i, least: Infinity };
		h.x += OX[ i ] * area[ i ]; h.y += OY[ i ] * area[ i ]; h.z += OZ[ i ] * area[ i ]; h.w += area[ i ]; h.full += w;
		heaps.set( r, h );

	}
	const all = [ ...heaps.values() ].filter( ( h ) => h.w > 0 ).map( ( h ) => ( { ...h, x: h.x / h.w, y: h.y / h.w, z: h.z / h.w } ) );
	const byTop = new Map<number, number>();
	[ ...heaps.keys() ].filter( ( r ) => heaps.get( r )!.w > 0 ).forEach( ( r, k ) => byTop.set( r, k ) );
	for ( let i = 0; i < n; i ++ ) if ( live[ i ] ) { const h = all[ byTop.get( top( i ) ) ?? - 1 ]; if ( ! h ) continue; const d = ( X[ i ] - h.x ) ** 2 + ( Y[ i ] - h.y ) ** 2 + ( Z[ i ] - h.z ) ** 2; if ( d < h.least ) { h.least = d; h.near = i; } }

	// the fullest first; what comes too near to one that stands is left out, and what stays bare gets one of its own
	const edge = W.reduce( ( a, b ) => Math.max( a, b ), 0 ) || 1, box = new Map<number, number[]>(), key = ( x: number, y: number, z: number ) => ( Math.floor( x / edge ) + 1024 ) * 4194304 + ( Math.floor( y / edge ) + 1024 ) * 2048 + Math.floor( z / edge ) + 1024, stood: { x: number; y: number; z: number; near: number }[] = [];
	const nearby = ( x: number, y: number, z: number, i: number ) => {

		let least = Infinity;
		for ( let a = - 1; a <= 1; a ++ ) for ( let b = - 1; b <= 1; b ++ ) for ( let c = - 1; c <= 1; c ++ ) for ( const k of box.get( key( x + a * edge, y + b * edge, z + c * edge ) ) ?? [] ) {

			const s = stood[ k ];
			if ( NX[ i ] * NX[ s.near ] + NY[ i ] * NY[ s.near ] + NZ[ i ] * NZ[ s.near ] < 0.1 ) continue;
			const dx = x - s.x, dy = y - s.y, dz = z - s.z, u = ( dx * SX[ i ] + dy * SY[ i ] + dz * SZ[ i ] ) / W[ i ], v = ( dx * FX[ i ] + dy * FY[ i ] + dz * FZ[ i ] ) / L[ i ];
			least = Math.min( least, Math.hypot( u, 0.9 * v ) );

		}
		return least;

	};
	const put = ( s: { x: number; y: number; z: number; near: number } ) => { const k = key( s.x, s.y, s.z ), b = box.get( k ); if ( b ) b.push( stood.length ); else box.set( k, [ stood.length ] ); stood.push( { x: s.x, y: s.y, z: s.z, near: s.near } ); };
	for ( const h of all.sort( ( a, b ) => b.full - a.full ) ) if ( h.full > 0.24 && nearby( h.x, h.y, h.z, h.near ) > 0.6 ) put( h );
	for ( let q = 0; q < many; q ++ ) { const i = order[ q ]; if ( nearby( X[ i ], Y[ i ], Z[ i ], i ) > 0.86 ) put( { x: X[ i ], y: Y[ i ], z: Z[ i ], near: i } ); }

	// each laid down on a triangle of the skin
	const about = Array.from( { length: n }, () => [] as number[] ), count = stood.length, out: Spots = { count, triangle: new Uint32Array( count ), corner: new Float32Array( count * 2 ), way: new Float32Array( count * 3 ), out: new Float32Array( count * 3 ), wide: new Float32Array( count ), long: new Float32Array( count ) };
	for ( let t = 0; t < I.length / 3; t ++ ) for ( let k = 0; k < 3; k ++ ) about[ I[ t * 3 + k ] ].push( t );
	stood.forEach( ( s, q ) => {

		let least = Infinity;
		const p: Vec = [ s.x, s.y, s.z ];
		for ( const t of about[ s.near ] ) {

			const [ a, b, c ] = [ 0, 1, 2 ].map( ( k ): Vec => { const i = I[ t * 3 + k ]; return [ X[ i ], Y[ i ], Z[ i ] ]; } ), [ u, v ] = shares( p, a, b, c ), w = 1 - u - v, at = [ 0, 1, 2 ].map( ( k ) => a[ k ] * u + b[ k ] * v + c[ k ] * w ), d = Math.hypot( at[ 0 ] - p[ 0 ], at[ 1 ] - p[ 1 ], at[ 2 ] - p[ 2 ] );
			if ( d >= least ) continue;
			least = d;
			out.triangle[ q ] = of[ t ];
			for ( let k = 0; k < 2; k ++ ) out.corner[ q * 2 + k ] = corners[ t * 6 + k ] * u + corners[ t * 6 + 2 + k ] * v + corners[ t * 6 + 4 + k ] * w;

		}
		const i = s.near, turn = 0.1 * ( rng() - 0.5 );
		out.way.set( unit( [ FX[ i ] + turn * SX[ i ], FY[ i ] + turn * SY[ i ], FZ[ i ] + turn * SZ[ i ] ] ), q * 3 );
		out.out.set( [ NX[ i ], NY[ i ], NZ[ i ] ], q * 3 );
		out.wide[ q ] = W[ i ]; out.long[ q ] = L[ i ];

	} );
	return out;

}

/** The shares of a triangle's first two corners at the place in it nearest to `p`. */
function shares( p: Vec, a: Vec, b: Vec, c: Vec ): [ number, number ] {

	const u: Vec = [ a[ 0 ] - c[ 0 ], a[ 1 ] - c[ 1 ], a[ 2 ] - c[ 2 ] ], v: Vec = [ b[ 0 ] - c[ 0 ], b[ 1 ] - c[ 1 ], b[ 2 ] - c[ 2 ] ], d: Vec = [ p[ 0 ] - c[ 0 ], p[ 1 ] - c[ 1 ], p[ 2 ] - c[ 2 ] ];
	const uu = dot( u, u ), uv = dot( u, v ), vv = dot( v, v ), du = dot( d, u ), dv = dot( d, v ), det = uu * vv - uv * uv || 1e-12;
	let s = Math.max( 0, ( du * vv - dv * uv ) / det ), t = Math.max( 0, ( dv * uu - du * uv ) / det );
	if ( s + t > 1 ) { const q = s + t; s /= q; t /= q; }
	return [ s, t ];

}
