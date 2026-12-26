// Makes a pulled skin as fine as it is looked at, and gives its eyes their lids' edge.
//
// Edges too long for their place are halved. The new point does not lie half way along the edge but on the
// curve that both ends' normals ask for ( PN triangles, Vlachos 2001 ), so a coarse skin gets round, not only finer.
import { normalsOf, roundEach } from '../../../packages/render/creature/Skin.ts';

/** Halves every edge longer than `wanted` asks for at its middle, until none is. `skin`: points `P`, triangles `I`, which lie in the `middle`, and `fields`: numbers of its points, `wide` a point, that run straight from one to the next. */
export function refine( skin, wanted ) {

	let { P, I, middle, fields } = skin;
	for ( let turn = 0; turn < 8; turn ++ ) {

		const n = P.length / 3, N = normalsOf( P, I ), T = I.length / 3, id = new Map(), a = [], b = [], many = [], edge = new Int32Array( T * 3 );
		for ( let t = 0; t < T; t ++ ) for ( let k = 0; k < 3; k ++ ) {

			const i = I[ t * 3 + k ], j = I[ t * 3 + ( k + 1 ) % 3 ], key = i < j ? i * n + j : j * n + i;
			let e = id.get( key );
			if ( e === undefined ) { id.set( key, e = a.length ); a.push( i ); b.push( j ); many.push( 0 ); }
			many[ e ] ++;
			edge[ t * 3 + k ] = e;

		}
		const long = a.map( ( i, e ) => Math.hypot( P[ i * 3 ] - P[ b[ e ] * 3 ], P[ i * 3 + 1 ] - P[ b[ e ] * 3 + 1 ], P[ i * 3 + 2 ] - P[ b[ e ] * 3 + 2 ] ) ), half = new Int32Array( a.length ).fill( - 1 );
		// ( in the middle the skin runs square to it: there the other half goes on )
		for ( let i = 0; i < n; i ++ ) if ( middle[ i ] ) { const l = Math.hypot( N[ i * 3 + 1 ], N[ i * 3 + 2 ] ) || 1; N[ i * 3 ] = 0; N[ i * 3 + 1 ] /= l; N[ i * 3 + 2 ] /= l; }
		let some = false;
		a.forEach( ( i, e ) => { const j = b[ e ]; if ( long[ e ] > 1.35 * wanted( ( P[ i * 3 ] + P[ j * 3 ] ) / 2, ( P[ i * 3 + 1 ] + P[ j * 3 + 1 ] ) / 2, ( P[ i * 3 + 2 ] + P[ j * 3 + 2 ] ) / 2 ) ) { half[ e ] = 0; some = true; } } );
		if ( ! some ) break;
		// ( a triangle is never cut without its longest edge: so none gets thin )
		for ( let more = true; more; ) {

			more = false;
			for ( let t = 0; t < T * 3; t += 3 ) {

				const e = [ edge[ t ], edge[ t + 1 ], edge[ t + 2 ] ];
				if ( e.every( ( q ) => half[ q ] < 0 ) ) continue;
				const most = e.reduce( ( p, q ) => long[ q ] > long[ p ] ? q : p );
				if ( half[ most ] < 0 ) { half[ most ] = 0; more = true; }

			}

		}
		// the rims of its holes run on as a curve of their own
		const next = new Map(), last = new Map();
		for ( let t = 0; t < T * 3; t ++ ) { const i = I[ t ], j = I[ t % 3 === 2 ? t - 2 : t + 1 ]; if ( many[ edge[ t ] ] === 1 && ! ( middle[ i ] && middle[ j ] ) ) { next.set( i, j ); last.set( j, i ); } }
		const Q = Array.from( P ), mid = Array.from( middle ), names = Object.keys( fields ), more = names.map( ( f ) => Array.from( fields[ f ].data ) );
		a.forEach( ( i, e ) => {

			if ( half[ e ] < 0 ) return;
			const j = b[ e ], rim = many[ e ] === 1 && ! ( middle[ i ] && middle[ j ] );
			half[ e ] = Q.length / 3;
			if ( rim ) {

				const [ p, q ] = next.get( i ) === j ? [ i, j ] : [ j, i ], o = last.get( p ) ?? p, r = next.get( q ) ?? q;
				for ( let c = 0; c < 3; c ++ ) Q.push( ( 9 * ( P[ p * 3 + c ] + P[ q * 3 + c ] ) - P[ o * 3 + c ] - P[ r * 3 + c ] ) / 16 );

			} else {

				const d = [ 0, 1, 2 ].map( ( c ) => P[ j * 3 + c ] - P[ i * 3 + c ] ), u = d[ 0 ] * N[ i * 3 ] + d[ 1 ] * N[ i * 3 + 1 ] + d[ 2 ] * N[ i * 3 + 2 ], v = - ( d[ 0 ] * N[ j * 3 ] + d[ 1 ] * N[ j * 3 + 1 ] + d[ 2 ] * N[ j * 3 + 2 ] ), s = d.map( ( _, c ) => - ( u * N[ i * 3 + c ] + v * N[ j * 3 + c ] ) / 8 ), k = Math.min( 1, 0.2 * long[ e ] / ( Math.hypot( ...s ) || 1 ) );
				for ( let c = 0; c < 3; c ++ ) Q.push( ( P[ i * 3 + c ] + P[ j * 3 + c ] ) / 2 + s[ c ] * k );

			}
			mid.push( Number( many[ e ] === 1 && ! rim ) );
			names.forEach( ( name, f ) => { const { wide } = fields[ name ]; for ( let c = 0; c < wide; c ++ ) more[ f ].push( ( more[ f ][ i * wide + c ] + more[ f ][ j * wide + c ] ) / 2 ); } );

		} );
		const J = [];
		for ( let t = 0; t < T * 3; t += 3 ) {

			const h = [ half[ edge[ t ] ], half[ edge[ t + 1 ] ], half[ edge[ t + 2 ] ] ], cut = h.filter( ( v ) => v >= 0 ).length;
			if ( ! cut ) { J.push( I[ t ], I[ t + 1 ], I[ t + 2 ] ); continue; }
			// ( turned so that its longest edge comes first )
			const k = [ 0, 1, 2 ].reduce( ( p, q ) => long[ edge[ t + q ] ] > long[ edge[ t + p ] ] ? q : p ), [ A, B, C ] = [ 0, 1, 2 ].map( ( q ) => I[ t + ( k + q ) % 3 ] ), [ ab, bc, ca ] = [ 0, 1, 2 ].map( ( q ) => h[ ( k + q ) % 3 ] );
			if ( cut === 3 ) J.push( A, ab, ca, ab, B, bc, ca, bc, C, ab, bc, ca );
			else { if ( ca >= 0 ) J.push( A, ab, ca, ca, ab, C ); else J.push( A, ab, C ); if ( bc >= 0 ) J.push( ab, B, bc, ab, bc, C ); else J.push( ab, B, C ); }

		}
		P = Float64Array.from( Q ); I = Uint32Array.from( J ); middle = Uint8Array.from( mid ); fields = Object.fromEntries( names.map( ( name, f ) => [ name, { ...fields[ name ], data: Float64Array.from( more[ f ] ) } ] ) );

	}
	return { P, I, middle, fields };

}

/** `count` places set evenly along a line of points; `round`: a closed one, whose corners are rounded over that length. */
function evenly( line, count, round = 0 ) {

	const run = [ 0 ];
	for ( let i = 1; i < line.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( ...line[ i ].map( ( v, c ) => v - line[ i - 1 ][ c ] ) ) );
	const long = run[ run.length - 1 ], out = [];
	for ( let k = 0, i = 1; k < count; k ++ ) { const d = long * k / count; while ( i < line.length - 1 && run[ i ] < d ) i ++; const f = ( d - run[ i - 1 ] ) / ( run[ i ] - run[ i - 1 ] || 1 ); out.push( line[ i - 1 ].map( ( v, c ) => v + ( line[ i ][ c ] - v ) * f ) ); }
	if ( ! round ) return out;
	const wide = round * count / long, far = Math.ceil( wide * 3 );
	return out.map( ( _, k ) => { const p = [ 0, 0, 0 ]; let sum = 0; for ( let j = - far; j <= far; j ++ ) { const w = Math.exp( - 0.5 * ( j / wide ) ** 2 ), q = out[ ( k + j + count * 4 ) % count ]; sum += w; for ( let c = 0; c < 3; c ++ ) p[ c ] += w * q[ c ]; } return p.map( ( v ) => v / sum ); } );

}

/**
 * The lids: the rim of the eye's hole goes exactly onto their two lines ( `above`, `below`: finely drawn, both
 * from the inner corner to the outer ), the skin round it lies on the ball `lid` that they arch over, and from
 * the rim the same skin turns in over the lid's edge down to the eyeball ( its middle `at`, its radius `ball` )
 * and a little under it. Where a point near the rim goes is read from where it lies on the base ( the field
 * `rest` ): as far from the rim, beside the same place of it. So nothing folds in the corners, which no
 * smoothing can promise. The two corners are rounded over a length `corner`.
 */
export function lidsOn( skin, { at, ball, lid, above, below, corner = 0.4, edge = 1, reach = 8 } ) {

	const { P, I, middle, fields } = skin, n = P.length / 3, { start, round } = roundEach( I, n ), rest = fields.rest.data, on = new Map(), after = new Map();
	const far = ( i, p ) => Math.hypot( P[ i * 3 ] - p[ 0 ], P[ i * 3 + 1 ] - p[ 1 ], P[ i * 3 + 2 ] - p[ 2 ] ), minus = ( a, b ) => a.map( ( v, c ) => v - b[ c ] ), unit = ( a ) => { const l = Math.hypot( ...a ) || 1; return a.map( ( v ) => v / l ); };
	for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) { const i = I[ t + k ], j = I[ t + ( k + 1 ) % 3 ], key = i < j ? i * n + j : j * n + i; on.set( key, on.has( key ) ? null : [ i, j ] ); }
	for ( const e of on.values() ) if ( e && ! ( middle[ e[ 0 ] ] && middle[ e[ 1 ] ] ) ) after.set( e[ 1 ], e[ 0 ] );
	const first = [ ...after.keys() ].reduce( ( a, b ) => far( b, above[ 0 ] ) < far( a, above[ 0 ] ) ? b : a ), ring = [];
	for ( let i = first; ring.length === 0 || i !== first; i = after.get( i ) ) { if ( ! after.has( i ) || ring.length > n ) throw new Error( 'the eye\'s rim is not closed' ); ring.push( i ); }
	// round once from the inner corner over the upper lid and back over the lower one, or the other way, as the rim runs
	const R = ring.length, end = above[ above.length - 1 ], turn = ring.reduce( ( a, i, k ) => far( i, end ) < far( ring[ a ], end ) ? k : a, 0 ), up = far( ring[ turn >> 1 ], above[ above.length >> 1 ] ) < far( ring[ turn >> 1 ], below[ below.length >> 1 ] ), [ one, two ] = up ? [ above, below ] : [ below, above ];
	const smooth = evenly( [ ...one, ...two.slice( 0, - 1 ).reverse() ], 800, corner ), places = evenly( [ ...smooth, smooth[ 0 ] ], R ), centre = [ 0, 1, 2 ].map( ( c ) => places.reduce( ( s, p ) => s + p[ c ], 0 ) / R );
	const out = places.map( ( p ) => unit( minus( p, at ) ) ), deep = places.map( ( p ) => Math.hypot( ...minus( p, at ) ) ), away = places.map( ( p, k ) => {

		const w = minus( places[ ( k + 1 ) % R ], places[ ( k + R - 1 ) % R ] ), o = out[ k ], s = unit( [ w[ 1 ] * o[ 2 ] - w[ 2 ] * o[ 1 ], w[ 2 ] * o[ 0 ] - w[ 0 ] * o[ 2 ], w[ 0 ] * o[ 1 ] - w[ 1 ] * o[ 0 ] ] );
		return s.reduce( ( q, v, c ) => q + v * ( p[ c ] - centre[ c ] ), 0 ) < 0 ? s.map( ( v ) => - v ) : s;

	} );
	// what lies nearest to the rim, by how far and beside which place of it on the base, larger or smaller as the whole rim is
	const home = ( i ) => [ rest[ i * 3 ], rest[ i * 3 + 1 ], rest[ i * 3 + 2 ] ], rim = ring.map( home ), length = ( a ) => a.reduce( ( s, p, k ) => s + Math.hypot( ...minus( p, a[ ( k + 1 ) % R ] ) ), 0 ), size = length( places ) / length( rim ), Q = P.slice(), near = [], way = new Float64Array( n * 3 ), high = new Float64Array( n );
	for ( let i = 0; i < n; i ++ ) {

		if ( far( i, at ) > lid * 2.6 ) continue;
		const p = home( i ), q = minus( [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], at );
		let least = Infinity, s = 0;
		for ( let k = 0; k < R; k ++ ) { const a = rim[ k ], u = minus( rim[ ( k + 1 ) % R ], a ), v = minus( p, a ), f = Math.max( 0, Math.min( 1, ( u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] + u[ 2 ] * v[ 2 ] ) / ( u[ 0 ] ** 2 + u[ 1 ] ** 2 + u[ 2 ] ** 2 || 1 ) ) ), d = Math.hypot( v[ 0 ] - u[ 0 ] * f, v[ 1 ] - u[ 1 ] * f, v[ 2 ] - u[ 2 ] * f ); if ( d < least ) { least = d; s = k + f; } }
		const d = least * size;
		if ( d > reach ) continue;
		high[ i ] = Math.hypot( ...q );
		way.set( unit( q ), i * 3 );
		if ( d < edge ) {

			const k = Math.floor( s ) % R, j = ( k + 1 ) % R, f = s - Math.floor( s ), mix = ( a ) => a[ k ].map( ( v, c ) => v + ( a[ j ][ c ] - v ) * f ), o = unit( mix( out ) ), m = unit( mix( away ) );
			high[ i ] = deep[ k ] + ( deep[ j ] - deep[ k ] ) * f;
			way.set( o.map( ( v, c ) => Math.cos( d / high[ i ] ) * v + Math.sin( d / high[ i ] ) * m[ c ] ), i * 3 );

		}
		near.push( [ i, d ] );

	}
	// from there to where nothing changes, seen from the eye's middle: which way each point lies runs over as evenly as on the
	// base, and how far off it is as it was pulled, but over the ball, as a cloth does
	// ( where the base is drawn out about the eye the ball's nearness ends first: what has a neighbour beyond stays too, for all the others hang on it )
	const isNear = new Set( near.map( ( [ i ] ) => i ) ), within = ( i ) => { for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) if ( ! isNear.has( round[ k ] ) ) return false; return true; };
	const free = near.filter( ( [ i, d ] ) => d >= edge && d < reach * 0.9 && within( i ) ), tie = new Map(), key = ( i, j ) => i < j ? i * n + j : j * n + i;
	for ( let t = 0; t < I.length; t += 3 ) if ( isNear.has( I[ t ] ) ) for ( let k = 0; k < 3; k ++ ) { const i = I[ t + k ], j = I[ t + ( k + 1 ) % 3 ], o = home( I[ t + ( k + 2 ) % 3 ] ), u = minus( home( i ), o ), v = minus( home( j ), o ), cot = ( u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] + u[ 2 ] * v[ 2 ] ) / Math.max( 1e-9, Math.hypot( u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ], u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ], u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ) ); tie.set( key( i, j ), ( tie.get( key( i, j ) ) ?? 0 ) + cot ); }
	const ties = free.map( ( [ i ] ) => { const w = []; for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) if ( isNear.has( round[ k ] ) ) w.push( [ round[ k ], Math.min( 8, Math.max( 0.05, tie.get( key( i, round[ k ] ) ) ?? 0 ) ) ] ); const sum = w.reduce( ( s, q ) => s + q[ 1 ], 0 ); return w.map( ( [ j, v ] ) => [ j, v / sum ] ); } );
	const pulled = high.slice();
	for ( let t = 0; t < 500; t ++ ) free.forEach( ( [ i, d ], f ) => {

		let x = 0, y = 0, z = 0, h = 0;
		for ( const [ j, w ] of ties[ f ] ) { x += w * way[ j * 3 ]; y += w * way[ j * 3 + 1 ]; z += w * way[ j * 3 + 2 ]; h += w * high[ j ]; }
		const l = Math.hypot( x, y, z ), hold = 0.03 * Math.min( 1, ( d - edge ) / 3 );
		way[ i * 3 ] = x / l; way[ i * 3 + 1 ] = y / l; way[ i * 3 + 2 ] = z / l;
		high[ i ] = Math.max( lid, h * ( 1 - hold ) + pulled[ i ] * hold );

	} );
	for ( const [ i ] of near ) for ( let c = 0; c < 3; c ++ ) Q[ i * 3 + c ] = at[ c ] + way[ i * 3 + c ] * high[ i ];
	// the lid's edge: rounded over, down to the ball and back under the lid ( in the corners the two leave each other less room )
	const all = Array.from( Q ), tri = Array.from( I ), mid = Array.from( middle ), names = Object.keys( fields ), more = names.map( ( f ) => Array.from( fields[ f ].data ) ), thick = lid - ball;
	const half = places.reduce( ( a, p, k ) => Math.hypot( ...minus( p, end ) ) < Math.hypot( ...minus( places[ a ], end ) ) ? k : a, 0 ), room = places.map( ( p, k ) => 0.4 * Math.min( ...places.filter( ( _, j ) => j <= half !== k <= half ).map( ( q ) => Math.hypot( ...minus( p, q ) ) ) ) );
	let before = ring;
	for ( const [ share, over ] of [ [ 0.86, 0.18 ], [ 0.55, 0.36 ], [ 0.2, 0.4 ], [ 0, 0.25 ], [ 0, - 0.9 ] ] ) {

		const row = ring.map( ( i, k ) => {

			const r = ball + ( deep[ k ] - ball ) * share, a = - Math.sign( over ) * Math.min( Math.abs( over ) * thick, room[ k ] ), q = unit( out[ k ].map( ( v, c ) => v * r + away[ k ][ c ] * a ) );
			all.push( ...q.map( ( v, c ) => at[ c ] + v * r ) );
			mid.push( 0 );
			names.forEach( ( name, f ) => { const { wide } = fields[ name ]; for ( let c = 0; c < wide; c ++ ) more[ f ].push( more[ f ][ i * wide + c ] ); } );
			return all.length / 3 - 1;

		} );
		for ( let k = 0; k < R; k ++ ) { const j = ( k + 1 ) % R; tri.push( before[ k ], before[ j ], row[ j ], before[ k ], row[ j ], row[ k ] ); }
		before = row;

	}
	return { P: Float64Array.from( all ), I: Uint32Array.from( tri ), middle: Uint8Array.from( mid ), fields: Object.fromEntries( names.map( ( name, f ) => [ name, { ...fields[ name ], data: Float64Array.from( more[ f ] ) } ] ) ), rim: ring, added: all.length / 3 - n };

}
