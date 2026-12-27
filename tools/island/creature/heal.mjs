// Spreads a skin evenly again where it was folded over, or drawn out far more one way than the other, as it was laid onto an animal ( lay.mjs ): there each point goes to the middle
// of those round it, as they were spaced before, and back onto the animal, over and over. What is held stays, and so does the skin a few steps away from the fold.
import { normalsOf, roundEach } from '../../../packages/render/creature/Skin.ts';
import { add, cross, dot, size, sub, times, unit } from '../../../packages/render/creature/Vec.ts';

const at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], smooth = ( t ) => { const x = Math.max( 0, Math.min( 1, t ) ); return x * x * ( 3 - 2 * x ); };

/** For each triangle how much more it was drawn out one way than the other since it lay as in `rest`, and whether it is turned over against the skin round it ( Infinity ). */
export function squeezed( P, I, rest ) {

	const N = normalsOf( P, I ), out = new Float64Array( I.length / 3 );
	for ( let t = 0; t < out.length; t ++ ) {

		const [ a, b, c ] = [ I[ t * 3 ], I[ t * 3 + 1 ], I[ t * 3 + 2 ] ], [ p, r ] = [ rest, P ].map( ( Q ) => [ sub( at( Q, b ), at( Q, a ) ), sub( at( Q, c ), at( Q, a ) ) ] ), u = size( p[ 0 ] ), x = times( p[ 0 ], 1 / ( u || 1 ) ), n = cross( p[ 0 ], p[ 1 ] ), y = cross( unit( n ), x ), vx = dot( p[ 1 ], x ), vy = dot( p[ 1 ], y );
		if ( ! ( vy > 1e-9 && u > 1e-9 ) ) continue;
		const A = times( r[ 0 ], 1 / u ), B = times( sub( r[ 1 ], times( A, vx ) ), 1 / vy ), aa = dot( A, A ), bb = dot( B, B ), w = ( aa + bb ) / 2, d = Math.sqrt( ( ( aa - bb ) / 2 ) ** 2 + dot( A, B ) ** 2 );
		out[ t ] = dot( cross( r[ 0 ], r[ 1 ] ), add( add( at( N, a ), at( N, b ) ), at( N, c ) ) ) < 0 ? Infinity : Math.sqrt( ( w + d ) / Math.max( 1e-12, w - d ) );

	}
	return out;

}

/** How many steps along the edges the skin gives way round a fold: all of it so far, then less and less. */
const NEAR = 4, FAR = 9;

/**
 * `edges`: the skin's, as edgesOf gives them for the places `rest`; `held`: points that stay; `onto( p, n )`: the animal's own place nearest to p that looks the way n does, or null where it has none near by; `most`: from how much on a triangle counts as drawn out too far.
 * Each fold by itself, and only where that leaves fewer of them. Gives the places, and how many triangles were such before and are after.
 */
export function healed( { P, I, middle }, rest, { edges: { a, b, w }, held, onto, most = 6 } ) {

	const n = P.length / 3, { start, round } = roundEach( I, n ), Q = Float64Array.from( P ), wrong = ( s ) => s === Infinity ? 3 : s > most ? 1 : 0, sum = ( s ) => s.reduce( ( k, v ) => k + ( v > most ? 1 : 0 ), 0 ), first = squeezed( Q, I, rest );
	let now = first;
	for ( let pass = 0; pass < 2; pass ++ ) {

		const steps = new Int32Array( n ).fill( FAR ), open = [];
		now.forEach( ( s, t ) => { if ( s > most ) for ( let k = 0; k < 3; k ++ ) { const i = I[ t * 3 + k ]; if ( steps[ i ] ) { steps[ i ] = 0; open.push( i ); } } } );
		for ( let k = 0; k < open.length; k ++ ) for ( let e = start[ open[ k ] ]; e < start[ open[ k ] + 1 ]; e ++ ) { const j = round[ e ], s = steps[ open[ k ] ] + 1; if ( s < steps[ j ] ) { steps[ j ] = s; open.push( j ); } }
		const give = Float64Array.from( steps, ( s, i ) => held[ i ] ? 0 : 1 - smooth( ( s - NEAR ) / ( FAR - NEAR ) ) ), some = Array.from( { length: n }, ( _, i ) => i ).filter( ( i ) => give[ i ] > 0 ), ties = Array.from( a, ( _, e ) => e ).filter( ( e ) => give[ a[ e ] ] > 0 || give[ b[ e ] ] > 0 ), was = Q.slice();
		for ( let turn = 0; turn < 150; turn ++ ) {

			const sum = new Float64Array( n * 3 ), all = new Float64Array( n );
			for ( const e of ties ) { const i = a[ e ], j = b[ e ], v = w[ e ]; all[ i ] += v; all[ j ] += v; for ( let c = 0; c < 3; c ++ ) { sum[ i * 3 + c ] += v * Q[ j * 3 + c ]; sum[ j * 3 + c ] += v * Q[ i * 3 + c ]; } }
			for ( const i of some ) for ( let c = 0; c < 3; c ++ ) if ( c || ! middle[ i ] ) Q[ i * 3 + c ] += 0.8 * give[ i ] * ( sum[ i * 3 + c ] / all[ i ] - Q[ i * 3 + c ] );
			if ( turn % 3 !== 2 ) continue;
			// ( back onto the animal, straight up or down and not aside )
			const N = normalsOf( Q, I );
			for ( const i of some ) { const q = at( Q, i ), up = at( N, i ), p = onto( q, up ); if ( p ) { const d = dot( sub( p, q ), up ); for ( let c = 0; c < 3; c ++ ) if ( c || ! middle[ i ] ) Q[ i * 3 + c ] += give[ i ] * d * up[ c ]; } }

		}
		// ( each patch that hangs together, by itself )
		const patch = new Int32Array( n ).fill( - 1 ), tried = squeezed( Q, I, rest ), better = [];
		for ( const s of some ) if ( patch[ s ] < 0 ) { const open = [ s ]; patch[ s ] = better.length; while ( open.length ) { const i = open.pop(); for ( let e = start[ i ]; e < start[ i + 1 ]; e ++ ) if ( patch[ round[ e ] ] < 0 && give[ round[ e ] ] > 0 ) { patch[ round[ e ] ] = patch[ s ]; open.push( round[ e ] ); } } better.push( 0 ); }
		for ( let t = 0; t < tried.length; t ++ ) { const k = Math.max( patch[ I[ t * 3 ] ], patch[ I[ t * 3 + 1 ] ], patch[ I[ t * 3 + 2 ] ] ); if ( k >= 0 ) better[ k ] += wrong( now[ t ] ) - wrong( tried[ t ] ); }
		for ( const i of some ) if ( better[ patch[ i ] ] <= 0 ) Q.set( at( was, i ), i * 3 );
		now = squeezed( Q, I, rest );
		if ( ! better.some( ( v ) => v > 0 ) ) break;

	}
	return { places: Q, before: sum( first ), after: sum( now ) };

}
