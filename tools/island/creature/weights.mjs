// How much each point of a pulled skin follows each bone. The places it was pulled by know their bone; from
// them it passes over the one skin to all the rest, and from bone to bone as softly as the body is thick
// there. No point is asked which piece it belongs to: there are none.
import { add, dot, size, sub, unit } from '../../../packages/render/creature/Vec.ts';
import { lineOf } from './cuts.mjs';
import { edgesOf, solve } from './springs.mjs';

/**
 * `skin`: the left half of a pulled one, `middle` its points between the two. `pins`: the places it was pulled
 * by ( `corners`, `of`, `area` ), each with its `bone` ( none: it is not asked ) and `soft`, how far one bone's
 * pull passes into the next one's there. `names`: the skeleton's, a bone of the sides with `.L` and `.R`.
 * Gives for each the share at every point; together they are 1 everywhere.
 */
export function weightsOn( { P, I, middle }, pins, names ) {

	const n = P.length / 3, { a, b, w } = edgesOf( P, I ), known = pins.filter( ( p ) => p.bone ), area = new Float64Array( n );
	for ( let t = 0; t < I.length; t += 3 ) {

		const [ i, j, k ] = [ I[ t ] * 3, I[ t + 1 ] * 3, I[ t + 2 ] * 3 ], u = [ 0, 1, 2 ].map( ( c ) => P[ j + c ] - P[ i + c ] ), v = [ 0, 1, 2 ].map( ( c ) => P[ k + c ] - P[ i + c ] );
		const s = Math.hypot( u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ], u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ], u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ) / 6;
		area[ i / 3 ] += s; area[ j / 3 ] += s; area[ k / 3 ] += s;

	}
	const held = new Float64Array( n ), softs = new Float64Array( n ), near = w.map( ( v ) => v * 4 );
	for ( const p of known ) for ( let k = 0; k < 3; k ++ ) { held[ p.corners[ k ] ] += p.area * p.of[ k ]; softs[ p.corners[ k ] ] += p.area * p.of[ k ] * p.soft; }
	const soft = solve( held, a, b, near, softs, new Float64Array( n ).fill( 10 ) ), pass = w.map( ( v, e ) => v * ( ( soft[ a[ e ] ] + soft[ b[ e ] ] ) / 2 ) ** 2 / 2 );
	// ( `ends`: what is asked for comes to nought in the middle )
	const over = ( bone, ends ) => {

		const r = new Float64Array( n ), stop = ( d ) => ends ? d.map( ( v, i ) => middle[ i ] ? 1e9 : v ) : d, D = stop( held ), A = stop( area );
		for ( const p of known ) if ( p.bone === bone ) for ( let k = 0; k < 3; k ++ ) r[ p.corners[ k ] ] += p.area * p.of[ k ];
		let x = solve( D, a, b, near, r, new Float64Array( n ) );
		// ( evened out twice, so that no crease is left where one bone's places end )
		for ( let t = 0; t < 2; t ++ ) x = solve( A, a, b, pass, x.map( ( v, i ) => v * area[ i ] ), x.slice() );
		return x;

	};
	const asked = new Set( known.map( ( p ) => p.bone ) ), both = new Map(), none = new Float64Array( n );
	for ( const bone of asked ) {

		const sum = over( bone );
		if ( names.includes( bone ) ) { both.set( bone, sum ); continue; }
		if ( ! names.includes( `${ bone }.L` ) ) throw new Error( `a place of the skin follows '${ bone }', which is no bone of this animal` );
		// a bone of the sides pulls at both halves: what the two have together passes evenly over the middle, what the left
		// one has more than the right one is nought there
		const more = over( bone, true );
		both.set( `${ bone }.L`, sum.map( ( v, i ) => ( v + more[ i ] ) / 2 ) ).set( `${ bone }.R`, sum.map( ( v, i ) => ( v - more[ i ] ) / 2 ) );

	}
	const all = names.map( ( name ) => both.get( name ) ?? none.slice() );
	// ( what is too little to be seen goes to the others )
	for ( let i = 0; i < n; i ++ ) { let sum = 0; for ( const x of all ) { x[ i ] = x[ i ] < 2e-3 ? 0 : x[ i ]; sum += x[ i ]; } for ( const x of all ) x[ i ] /= sum; }
	return all;

}

/** How a point `u` links along a chain of so many follows them: each passes evenly into the next over its whole length, so that the chain bends in a curve and not in pieces. */
export function alongChain( u, links ) {

	const k = Math.max( 0, Math.min( links - 1, Math.floor( u ) ) ), f = u - k, before = k > 0 ? 0.5 * ( 1 - f ) ** 2 : 0, after = k < links - 1 ? 0.5 * f ** 2 : 0;
	return [ [ k - 1, before ], [ k, 1 - before - after ], [ k + 1, after ] ].filter( ( [ , w ] ) => w > 0 );

}

/** The same for a tail that came with the base: what of each point follows its links together is shared out by how far along `path` the point lies. `each`: as weightsOn gives them, changed in place. */
export function evenAlong( P, each, chain, path ) {

	const line = lineOf( path ), n = P.length / 3, of = chain.map( ( k ) => each[ k ] );
	for ( let i = 0; i < n; i ++ ) {

		const all = of.reduce( ( s, w ) => s + w[ i ], 0 );
		if ( all < 1e-3 ) continue;
		let best = 0, far = Infinity;
		const v = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];
		for ( let q = 0; q <= 64; q ++ ) { const d = size( sub( line.at( line.of( q / 64 ) ), v ) ); if ( d < far ) { far = d; best = q / 64; } }
		for ( let step = 1 / 128; step > 1e-4; step /= 2 ) for ( const s of [ best - step, best + step ] ) if ( s >= 0 && s <= 1 ) { const d = size( sub( line.at( line.of( s ) ), v ) ); if ( d < far ) { far = d; best = s; } }
		for ( const w of of ) w[ i ] = 0;
		for ( const [ k, w ] of alongChain( line.of( best ), chain.length ) ) of[ k ][ i ] = all * w;

	}
	return each;

}

/** How much of the throat's skin is stretched straight from the jaw to the breast, whatever the neck's bones do ( `taut`: a bird's not at all, its neck is a thing by itself ). */
const TAUT = 0.55;

/**
 * The skin of a neck. `chain`: the places among `each` of the chest, the neck's bones and the head; what follows them
 * together is shared out anew by how far a point lies from the neck's foot, a plane through `withers` and `breast`,
 * to its top, one through `poll` and `throat`: so the bend is spread over the whole of it, on the throat's short side
 * as on the nape's long one. And a throat's skin is not tied to the neck's bones: it is stretched from the jaw to the
 * breast, so the more a point lies to that side the more it goes straight between the two.
 */
export function alongNeck( P, each, chain, { withers, breast, poll, throat, taut: most = TAUT } ) {

	const plane = ( above, below, ahead ) => { const d = unit( sub( above, below ) ), n = [ 0, - d[ 2 ] * ahead, d[ 1 ] * ahead ]; return ( v ) => ( v[ 1 ] - below[ 1 ] ) * n[ 1 ] + ( v[ 2 ] - below[ 2 ] ) * n[ 2 ]; };
	const foot = plane( withers, breast, 1 ), top = plane( poll, throat, - 1 ), of = chain.map( ( k ) => each[ k ] ), links = chain.length, last = links - 1, n = P.length / 3, smooth = ( x ) => x * x * ( 3 - 2 * x );
	for ( let i = 0; i < n; i ++ ) {

		const all = of.reduce( ( s, w ) => s + w[ i ], 0 );
		if ( all < 1e-3 ) continue;
		const v = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], a = foot( v ), b = top( v ), t = a <= 0 ? 0 : b <= 0 ? 1 : a / ( a + b );
		// ( from the throat's line, 1, to the nape's, 0 )
		const above = add( withers, sub( poll, withers ), t ), below = add( breast, sub( throat, breast ), t ), under = Math.max( 0, Math.min( 1, dot( sub( above, v ), sub( above, below ) ) / dot( sub( above, below ), sub( above, below ) ) ) ), taut = most * smooth( under );
		for ( const w of of ) w[ i ] = 0;
		for ( const [ k, w ] of alongChain( t * links, links ) ) of[ k ][ i ] += all * w * ( 1 - taut );
		of[ 0 ][ i ] += all * taut * ( 1 - smooth( t ) );
		of[ last ][ i ] += all * taut * smooth( t );

	}
	return each;

}

/** Of numbers `wide` a point the `keep` largest, which they are and how much of their sum. */
export function strongest( w, wide, keep ) {

	const n = w.length / wide, bone = new Uint8Array( n * keep ), held = new Float32Array( n * keep ), order = Array.from( { length: wide }, ( _, k ) => k );
	for ( let i = 0; i < n; i ++ ) {

		const o = i * wide, best = order.filter( ( k ) => w[ o + k ] > 0 ).sort( ( a, b ) => w[ o + b ] - w[ o + a ] ).slice( 0, keep ), sum = best.reduce( ( s, k ) => s + w[ o + k ], 0 );
		best.forEach( ( k, q ) => { bone[ i * keep + q ] = k; held[ i * keep + q ] = w[ o + k ] / sum; } );

	}
	return { bone, held };

}
