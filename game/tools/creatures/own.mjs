// A body's own coordinates, read off its bare skin once: what a coat, a marking or a row of feathers is laid
// by, whatever animal it is.
//
// `high`: from -1 along the middle of the belly to 1 along the middle of the back, even in between.
// `far`: how far each point is from the nose along the skin; `away`: the way there, which hair, feathers and
// scales follow on every animal: back along the head, the neck and the trunk, down the legs, out along the
// ears and the tail.
import { normalsOf } from '../../../packages/render/creature/Skin.ts';
import { edgesOf, solve } from './springs.mjs';

/** By each point of the middle's edge its neighbours along it. */
function middleOf( { P, I, middle } ) {

	const n = P.length / 3, many = new Map(), next = new Map();
	for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) { const i = I[ t + k ], j = I[ t + ( k + 1 ) % 3 ]; if ( middle[ i ] && middle[ j ] ) { const key = i < j ? i * n + j : j * n + i; many.set( key, ( many.get( key ) ?? 0 ) + 1 ); } }
	for ( const [ key, c ] of many ) if ( c === 1 ) { const i = Math.floor( key / n ), j = key % n; for ( const [ a, b ] of [ [ i, j ], [ j, i ] ] ) { if ( ! next.has( a ) ) next.set( a, [] ); next.get( a ).push( b ); } }
	return next;

}

/** Those that hang together with one: a tail that hangs down against the legs may have a piece of the middle for itself. */
function alongMiddle( skin, from ) { const next = middleOf( skin ), seen = new Set( [ from ] ); for ( const i of seen ) for ( const j of next.get( i ) ?? [] ) seen.add( j ); return seen; }

/** The points along the middle from one of them to another, the two ways round. */
function waysRound( skin, from, to ) {

	const next = middleOf( skin );
	// ( the one way, and the other that shares no point with it: at a sharp tip a few points may hang together all round )
	const walk = ( shut ) => {

		const came = new Map( [ [ from, - 1 ] ] );
		for ( const i of came.keys() ) {

			if ( i === to ) { const way = []; for ( let q = i; q >= 0; q = came.get( q ) ) way.push( q ); return way.reverse(); }
			for ( const j of next.get( i ) ?? [] ) if ( ! came.has( j ) && ! shut.has( j ) ) came.set( j, i );

		}
		throw new Error( 'the skin\'s middle is not closed: there are not two ways round it' );

	}, one = walk( new Set() );
	return [ one, walk( new Set( one.slice( 1, - 1 ) ) ) ];

}

const nearestOf = ( P, at, fits ) => { let best = - 1, least = Infinity; for ( let i = 0; i < P.length / 3; i ++ ) { const d = ( P[ i * 3 ] - at[ 0 ] ) ** 2 + ( P[ i * 3 + 1 ] - at[ 1 ] ) ** 2 + ( P[ i * 3 + 2 ] - at[ 2 ] ) ** 2; if ( d < least && fits( i ) ) { least = d; best = i; } } return best; };

/** How far each point is from the seeds ( `[ point, how far that is already ]` ) along the skin: a front that marches over the triangles ( Kimmel & Sethian 1998 ). */
export function farFrom( P, I, seeds, limit = Infinity ) {

	const n = P.length / 3, start = new Uint32Array( n + 1 ), far = new Float64Array( n ).fill( Infinity ), done = new Uint8Array( n ), heap = [];
	for ( let i = 0; i < I.length; i ++ ) start[ I[ i ] + 1 ] ++;
	for ( let i = 0; i < n; i ++ ) start[ i + 1 ] += start[ i ];
	const of = new Uint32Array( I.length ), fill = start.slice();
	for ( let i = 0; i < I.length; i ++ ) of[ fill[ I[ i ] ] ++ ] = Math.floor( i / 3 );
	const push = ( d, i ) => { let k = heap.length; heap.push( [ d, i ] ); while ( k ) { const p = ( k - 1 ) >> 1; if ( heap[ p ][ 0 ] <= d ) break; heap[ k ] = heap[ p ]; k = p; } heap[ k ] = [ d, i ]; };
	const pop = () => { const top = heap[ 0 ], last = heap.pop(); if ( heap.length ) { let k = 0; for ( ;; ) { let c = 2 * k + 1; if ( c >= heap.length ) break; if ( c + 1 < heap.length && heap[ c + 1 ][ 0 ] < heap[ c ][ 0 ] ) c ++; if ( heap[ c ][ 0 ] >= last[ 0 ] ) break; heap[ k ] = heap[ c ]; k = c; } heap[ k ] = last; } return top; };
	const off = ( a, b ) => [ P[ a * 3 ] - P[ b * 3 ], P[ a * 3 + 1 ] - P[ b * 3 + 1 ], P[ a * 3 + 2 ] - P[ b * 3 + 2 ] ], dot = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
	for ( const [ i, d ] of seeds ) if ( d < far[ i ] ) { far[ i ] = d; push( d, i ); }
	while ( heap.length ) {

		const [ d, i ] = pop();
		if ( done[ i ] || d > limit ) continue;
		done[ i ] = 1;
		for ( let q = start[ i ]; q < start[ i + 1 ]; q ++ ) for ( let k = 0; k < 3; k ++ ) {

			const j = I[ of[ q ] * 3 + k ];
			if ( j === i || done[ j ] ) continue;
			const o = I[ of[ q ] * 3 ] + I[ of[ q ] * 3 + 1 ] + I[ of[ q ] * 3 + 2 ] - i - j, e = off( i, j ), a = dot( e, e );
			let best = d + Math.sqrt( a );
			if ( done[ o ] ) {

				// the front as a plane through both known corners, if it comes to this one from between them
				const f = off( o, j ), b = dot( e, f ), c = dot( f, f ), det = a * c - b * b;
				if ( det > 1e-12 ) {

					const p = c / det, r = - b / det, s = a / det, g = far[ o ], A = p + 2 * r + s, B = p * d + r * ( d + g ) + s * g, C = p * d * d + 2 * r * d * g + s * g * g - 1, D = B * B - A * C;
					if ( D > 0 ) { const t = ( B + Math.sqrt( D ) ) / A, u = d - t, v = g - t; if ( p * u + r * v < 0 && r * u + s * v < 0 ) best = Math.min( best, t ); }

				}

			}
			if ( best < far[ j ] ) { far[ j ] = best; push( best, j ); }

		}

	}
	return far;

}

/** `values` ( `wide` a point ) evened out along the skin, as heat would in the time it takes to pass over a length `reach`. */
export function evened( { P, I, middle }, edges, values, wide, reach, still = ( ) => false ) {

	const n = P.length / 3, { a, b, w } = edges, area = new Float64Array( n ), k = w.map( ( v ) => v * reach * reach / 2 ), out = new Float64Array( values.length );
	for ( let t = 0; t < I.length; t += 3 ) {

		const [ i, j, l ] = [ I[ t ] * 3, I[ t + 1 ] * 3, I[ t + 2 ] * 3 ], u = [ 0, 1, 2 ].map( ( c ) => P[ j + c ] - P[ i + c ] ), v = [ 0, 1, 2 ].map( ( c ) => P[ l + c ] - P[ i + c ] );
		const s = Math.hypot( u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ], u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ], u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ) / 6;
		area[ i / 3 ] += s; area[ j / 3 ] += s; area[ l / 3 ] += s;

	}
	for ( let c = 0; c < wide; c ++ ) {

		// ( what is nought in the middle stays so )
		const D = area.map( ( v, i ) => middle[ i ] && still( c ) ? 1e9 : Math.max( v, 1e-6 ) ), from = Float64Array.from( { length: n }, ( _, i ) => values[ i * wide + c ] ), x = solve( D, a, b, k, from.map( ( v, i ) => middle[ i ] && still( c ) ? 0 : v * D[ i ] ), from );
		for ( let i = 0; i < n; i ++ ) out[ i * wide + c ] = x[ i ];

	}
	return out;

}

/** `skin`: the left half: points, triangles, which lie in the `middle`, which `inside` the mouth. `marks`: where its nose's tip, its chin and its tail's tip are. */
export function ownOf( skin, marks ) {

	const { P, I, middle, inside } = skin, n = P.length / 3, edges = edgesOf( P, I ), { a, b, w } = edges, outer = ( i ) => middle[ i ] && ! inside?.[ i ];
	const nose = nearestOf( P, marks.nose, outer ), line = alongMiddle( skin, nose ), tip = nearestOf( P, marks.tail, ( i ) => outer( i ) && line.has( i ) ), ways = waysRound( skin, nose, tip ), height = ( way ) => way.reduce( ( s, i ) => s + P[ i * 3 + 1 ], 0 ) / way.length, [ top, under ] = height( ways[ 0 ] ) > height( ways[ 1 ] ) ? ways : [ ways[ 1 ], ways[ 0 ] ];
	const held = new Float64Array( n ), r = new Float64Array( n );
	for ( const i of under ) { held[ i ] = 1e6; r[ i ] = - 1e6; }
	for ( const i of top ) { held[ i ] = 1e6; r[ i ] = 1e6; }
	held[ nose ] = held[ tip ] = r[ nose ] = r[ tip ] = 0;
	const high = solve( held, a, b, w, r, new Float64Array( n ), 1e-7 );

	// from the nose, and from the chin as if one could go there straight
	const seeds = [], long = Math.max( ...marks.size ), about = 0.012 * long;
	for ( let i = 0; i < n; i ++ ) if ( ! inside?.[ i ] ) for ( const from of [ marks.nose, marks.chin ].filter( Boolean ) ) { const d = Math.hypot( P[ i * 3 ] - from[ 0 ], P[ i * 3 + 1 ] - from[ 1 ], P[ i * 3 + 2 ] - from[ 2 ] ); if ( d < about ) seeds.push( [ i, d + ( from === marks.chin ? 0.5 * Math.hypot( ...marks.nose.map( ( v, c ) => v - marks.chin[ c ] ) ) : 0 ) ] ); }
	const far = farFrom( P, I, seeds ), way = new Float64Array( n * 3 );
	for ( let t = 0; t < I.length; t += 3 ) {

		// ( a triangle's own slope of it, times its area )
		const [ i, j, k ] = [ I[ t ], I[ t + 1 ], I[ t + 2 ] ], u = [ 0, 1, 2 ].map( ( c ) => P[ j * 3 + c ] - P[ i * 3 + c ] ), v = [ 0, 1, 2 ].map( ( c ) => P[ k * 3 + c ] - P[ i * 3 + c ] ), uu = u[ 0 ] ** 2 + u[ 1 ] ** 2 + u[ 2 ] ** 2, vv = v[ 0 ] ** 2 + v[ 1 ] ** 2 + v[ 2 ] ** 2, uv = u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] + u[ 2 ] * v[ 2 ], det = uu * vv - uv * uv;
		if ( det < 1e-12 || ! Number.isFinite( far[ i ] + far[ j ] + far[ k ] ) ) continue;
		const p = far[ j ] - far[ i ], q = far[ k ] - far[ i ], s = ( p * vv - q * uv ) / det, m = ( q * uu - p * uv ) / det, g = [ 0, 1, 2 ].map( ( c ) => u[ c ] * s + v[ c ] * m ), l = Math.hypot( ...g ) || 1, weight = Math.sqrt( det ) / l;
		for ( const o of [ i, j, k ] ) for ( let c = 0; c < 3; c ++ ) way[ o * 3 + c ] += g[ c ] * weight;

	}
	for ( let i = 0; i < n; i ++ ) { const l = Math.hypot( way[ i * 3 ], way[ i * 3 + 1 ], way[ i * 3 + 2 ] ) || 1; for ( let c = 0; c < 3; c ++ ) way[ i * 3 + c ] /= l; }
	const away = evened( skin, edges, way, 3, 0.014 * long, ( c ) => c === 0 );
	for ( let i = 0; i < n; i ++ ) { const l = Math.hypot( away[ i * 3 ], away[ i * 3 + 1 ], away[ i * 3 + 2 ] ) || 1; for ( let c = 0; c < 3; c ++ ) away[ i * 3 + c ] /= l; }
	return { high: Float32Array.from( high ), far: Float32Array.from( far, ( v ) => Number.isFinite( v ) ? v : 0 ), away: Float32Array.from( away ) };

}

/** Which side of an ear's sheet each point lies on: 1 in its hollow, 0 on its back and everywhere else. `ear`: how much each point follows the ear's bone; `root`, `tip`: that bone's ends. */
export function hollowOf( skin, ear, root, tip ) {

	const { P, I } = skin, n = P.length / 3, N = normalsOf( P, I ), way = tip.map( ( v, c ) => v - root[ c ] ), long = way.reduce( ( s, v ) => s + v * v, 0 ), SLICES = 14, sum = new Float64Array( ( SLICES + 1 ) * 4 );
	const high = ( i ) => way.reduce( ( s, v, c ) => s + v * ( P[ i * 3 + c ] - root[ c ] ), 0 ) / long;
	// ( the middle of the sheet at each height lies in its hollow: whatever faces it is inside )
	for ( let i = 0; i < n; i ++ ) if ( ear[ i ] > 0.5 ) { const h = Math.max( 0, Math.min( 0.999, high( i ) ) ) * SLICES, k = Math.floor( h ); for ( const [ j, w ] of [ [ k, 1 - h + k ], [ k + 1, h - k ] ] ) { sum[ j * 4 + 3 ] += w; for ( let c = 0; c < 3; c ++ ) sum[ j * 4 + c ] += w * P[ i * 3 + c ]; } }
	const raw = Float64Array.from( { length: n }, ( _, i ) => {

		if ( ear[ i ] < 0.2 ) return 0;
		const h = Math.max( 0, Math.min( 0.999, high( i ) ) ) * SLICES, k = Math.floor( h ), f = h - k, d = [ 0, 1, 2 ].map( ( c ) => ( sum[ k * 4 + c ] / ( sum[ k * 4 + 3 ] || 1 ) ) * ( 1 - f ) + ( sum[ k * 4 + 4 + c ] / ( sum[ k * 4 + 7 ] || 1 ) ) * f - P[ i * 3 + c ] ), l = Math.hypot( ...d ) || 1;
		const t = Math.max( 0, Math.min( 1, ( d.reduce( ( s, v, c ) => s + v * N[ i * 3 + c ], 0 ) / l + 0.1 ) / 0.35 ) ), on = Math.max( 0, Math.min( 1, ( ear[ i ] - 0.35 ) / 0.4 ) );
		return t * t * ( 3 - 2 * t ) * on * on * ( 3 - 2 * on );

	} );
	return Float32Array.from( evened( skin, edgesOf( P, I ), raw, 1, 0.03 * Math.sqrt( long ) ), ( v ) => Math.max( 0, Math.min( 1, v ) ) );

}
