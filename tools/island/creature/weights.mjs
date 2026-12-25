// How much each point of a pulled skin follows each bone. The places it was pulled by know their bone; from
// them it passes over the one skin to all the rest, and from bone to bone as softly as the body is thick
// there. No point is asked which piece it belongs to: there are none.
import { edgesOf } from './stretch.mjs';

/** Solves ( D + the edges' springs ) x = r for one number a point ( conjugate gradients, eased by the diagonal ). */
function solve( D, a, b, k, r0, x, close = 1e-6 ) {

	const n = D.length, m = a.length, r = r0.slice(), p = new Float64Array( n ), q = new Float64Array( n ), ease = new Float64Array( n );
	const times = ( u, out ) => { for ( let i = 0; i < n; i ++ ) out[ i ] = D[ i ] * u[ i ]; for ( let e = 0; e < m; e ++ ) { const f = k[ e ] * ( u[ a[ e ] ] - u[ b[ e ] ] ); out[ a[ e ] ] += f; out[ b[ e ] ] -= f; } };
	for ( let i = 0; i < n; i ++ ) ease[ i ] = D[ i ];
	for ( let e = 0; e < m; e ++ ) { ease[ a[ e ] ] += k[ e ]; ease[ b[ e ] ] += k[ e ]; }
	times( x, q );
	let now = 0, first = 0;
	for ( let i = 0; i < n; i ++ ) { r[ i ] -= q[ i ]; p[ i ] = r[ i ] / ease[ i ]; now += r[ i ] * p[ i ]; first += r0[ i ] ** 2 / ease[ i ]; }
	for ( let turn = 0; turn < 4000 && now > first * close * close && now > 1e-20; turn ++ ) {

		times( p, q );
		let pq = 0;
		for ( let i = 0; i < n; i ++ ) pq += p[ i ] * q[ i ];
		const step = now / pq;
		let next = 0;
		for ( let i = 0; i < n; i ++ ) { x[ i ] += step * p[ i ]; r[ i ] -= step * q[ i ]; next += r[ i ] * r[ i ] / ease[ i ]; }
		const beta = next / now;
		for ( let i = 0; i < n; i ++ ) p[ i ] = r[ i ] / ease[ i ] + beta * p[ i ];
		now = next;

	}
	return x;

}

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

/** Of numbers `wide` a point the `keep` largest, which they are and how much of their sum. */
export function strongest( w, wide, keep ) {

	const n = w.length / wide, bone = new Uint8Array( n * keep ), held = new Float32Array( n * keep ), order = Array.from( { length: wide }, ( _, k ) => k );
	for ( let i = 0; i < n; i ++ ) {

		const o = i * wide, best = order.filter( ( k ) => w[ o + k ] > 0 ).sort( ( a, b ) => w[ o + b ] - w[ o + a ] ).slice( 0, keep ), sum = best.reduce( ( s, k ) => s + w[ o + k ], 0 );
		best.forEach( ( k, q ) => { bone[ i * keep + q ] = k; held[ i * keep + q ] = w[ o + k ] / sum; } );

	}
	return { bone, held };

}
