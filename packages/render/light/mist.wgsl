// needs: common.wgsl, volume.wgsl, levels.wgsl
// Mist: an even haze from the ground up to a height, that scatters light and swallows none. It dims
// what comes through it and shines itself. Declares its binding itself, beside the volume's.
struct Mist {
	toward: vec3f,    // the middle of the sun, and what all of it brings to a card that faces it
	thick: f32,       // how much of a beam a metre scatters; 0: no mist
	light: vec3f,
	top: f32,         // the height it reaches
	ahead: f32,       // how much it scatters forward: 0 evenly, near 1 hardly aside
	far: f32,         // no way through it is longer, metres: where it ends sideways
}

@group( 3 ) @binding( 3 ) var<uniform> mist: Mist;

/** How far light runs through the mist to a place, out of a direction that goes up, metres. */
fn wayFrom( p: vec3f, d: vec3f ) -> f32 { return min( max( mist.top - p.y, 0 ) / max( d.y, 0.001 ), mist.far ); }

/** What is left of the sun's beam at a place. */
fn beamAt( p: vec3f ) -> f32 { return exp( - mist.thick * wayFrom( p, mist.toward ) ); }

/** What is left after so many metres of light that comes from everywhere. What the mist turns only a
 * little is still on its way, so it counts as if it scattered less, but evenly to all sides (the
 * similarity relation: van de Hulst, Multiple Light Scattering, 1980). */
fn leftAfter( metres: f32 ) -> f32 { return exp( - mist.thick * ( 1 - mist.ahead ) * metres ); }

/** How much of the way from one place to another lies in the mist, metres. */
fn wayInMist( a: vec3f, b: vec3f ) -> f32 {

	let low = min( a.y, b.y );
	return min( length( b - a ) * clamp( ( mist.top - low ) / max( abs( b.y - a.y ), 1e-4 ), 0, 1 ), mist.far );

}

/** What part of the light the mist turns by an angle, for each steradian; `c`: the cosine of the angle (Henyey and Greenstein, 1941). */
fn turnedBy( c: f32 ) -> f32 {

	let g = mist.ahead;
	let k = 1 + g * g - 2 * g * c;
	return ( 1 - g * g ) / ( 4 * PI * k * sqrt( k ) );

}

/** The same for light that has come so many metres through the mist from the sky, with all the small turns on the
 * way (Goudsmit and Saunderson, 1940: turns by g, one after another, are one turn by g times g), over what
 * `leftAfter` leaves to the light from everywhere. */
fn turnedAfter( c: f32, metres: f32 ) -> f32 {

	let way = mist.thick * metres;
	var part = exp( - way );      // what has been turned so many times before
	var rest = leftAfter( metres );
	var sum = 0.0;
	var g = mist.ahead;
	for ( var i = 1u; i < 4; i ++ ) {

		let k = 1 + g * g - 2 * g * c;
		sum += part * ( 1 - g * g ) / ( k * sqrt( k ) );
		rest -= part;
		part *= way / f32( i );
		g *= mist.ahead;

	}
	return ( sum + rest ) / ( 4 * PI );

}

/** What a stretch of mist sends toward one who looks along `d`, over the part of the light it stops by
 * `leftAfter`: `even`, the light round it from everywhere, a mean; `sun`, how much of the sun it sees. */
fn mistSending( even: vec3f, sun: f32, d: vec3f ) -> vec3f {

	return even + mist.light * ( sun * turnedBy( dot( d, mist.toward ) ) / ( 1 - mist.ahead ) );

}
