// fresnel.wgsl: what a smooth face of water does with light.

const WATER = 1.34;			// how much slower light is in water

// The share that it mirrors, for light that no plane is preferred in. c: the cosine to the face; n: how much denser the other side is.
fn fresnel( c: f32, n: f32 ) -> f32 {

	let g = n * n - 1.0 + c * c;
	if ( g <= 0.0 ) { return 1.0; }

	let q = sqrt( g );
	let a = ( q - c ) / ( q + c );
	let b = ( c * ( q + c ) - 1.0 ) / ( c * ( q - c ) + 1.0 );
	return 0.5 * a * a * ( 1.0 + b * b );

}

// Beckmann's rough face: how its small facets lie round it. r: twice the variance of their slopes along one line; c: the cosine to a facet.
fn facets( c: f32, r: f32 ) -> f32 {

	if ( c <= 0.0 ) { return 0.0; }

	let k = c * c;
	return exp( ( k - 1.0 ) / ( k * r ) ) / ( 3.141592653589793 * r * k * k );

}

// How much of a facet's room others stand before, for light at this cosine to the face (Walter and others' fit of Smith's shadowing).
fn hidden( c: f32, r: f32 ) -> f32 {

	let t = sqrt( max( 1.0 - c * c, 0.0 ) ) / max( abs( c ), 1e-5 );
	let a = 1.0 / max( sqrt( r ) * t, 1e-5 );
	if ( a >= 1.6 ) { return 0.0; }
	return ( 1.0 - 1.259 * a + 0.396 * a * a ) / ( 3.535 * a + 2.181 * a * a );

}
