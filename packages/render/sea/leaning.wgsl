// leaning.wgsl: which of a rough face's small facets an eye sees.

fn normal_share( x: f32 ) -> f32 {

	// (the normal distribution's sum, by Abramowitz and Stegun's 7.1.26)
	let z = abs( x ) * 0.7071067811865476;
	let t = 1.0 / ( 1.0 + 0.3275911 * z );
	let e = 1.0 - t * ( 0.254829592 + t * ( - 0.284496736 + t * ( 1.421413741 + t * ( - 1.453152027 + t * 1.061405429 ) ) ) ) * exp( - z * z );
	return 0.5 + 0.5 * select( e, - e, x < 0.0 );

}

fn normal_at( x: f32 ) -> f32 { return 0.3989422804014327 * exp( - 0.5 * x * x ); }

// How a facet leans towards the eye, in units of the slopes' spread. a: how high the eye stands over the face, in the same units.
// Facets that lean towards it show it more of themselves: their share goes as ( a + x ) times the normal curve. u: 0 to 1.
fn leaning( a: f32, u: f32 ) -> f32 {

	let least = - min( a, 6.0 );
	let low = normal_share( least );
	let none = a * low - normal_at( least );
	let want = none + u * ( a * normal_share( 6.0 ) - normal_at( 6.0 ) - none );

	// Seen along the face the leans are Rayleigh's, seen from right above the normal ones ( its inverse by Abramowitz and Stegun's 26.2.22 ): from between the two Newton's way is short.
	let far = sqrt( - 2.0 * log( max( 1.0 - u, 1e-7 ) ) );
	var x = sqrt( a * a + far * far );

	if ( a >= 0.0 ) {

		let s = clamp( low + u * ( 1.0 - low ), 1e-6, 1.0 - 1e-6 );
		let t = sqrt( - 2.0 * log( min( s, 1.0 - s ) ) );
		let z = t - ( 2.30753 + 0.27061 * t ) / ( 1.0 + t * ( 0.99229 + 0.04481 * t ) );
		x = mix( far, select( z, - z, s < 0.5 ), a / ( a + 0.8 ) );

	}

	x = clamp( x, least, 6.0 );

	for ( var i = 0; i < 3; i ++ ) {

		let g = normal_at( x );
		x = clamp( x - clamp( ( a * normal_share( x ) - g - want ) / max( ( a + x ) * g, 1e-5 ), - 0.4, 0.4 ), least, 6.0 );

	}

	return x;

}
