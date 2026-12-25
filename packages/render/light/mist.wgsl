// needs: common.wgsl, volume.wgsl, levels.wgsl
// Mist: an even haze from the ground up to a height, that scatters light and swallows none. It dims
// what comes through it and shines itself. Declares its binding itself, beside the volume's.
struct Mist {
	toward: vec3f,    // the middle of the sun or the moon, and what all of it brings to a card that faces it
	thick: f32,       // how much of a beam a metre scatters; 0: no mist
	light: vec3f,
	top: f32,         // the height it reaches
	ahead: f32,       // how much it scatters forward: 0 evenly, near 1 hardly aside
	far: f32,         // and how far it reaches from the middle of the world, each way along x and z
	spread: f32,      // `ahead` once more, less by as much as the light's own breadth blurs what is scattered of it
}

@group( 3 ) @binding( 3 ) var<uniform> mist: Mist;

/** How far the mist goes on sideways from a place in it, metres along a direction. */
fn edgeFrom( p: vec3f, d: vec3f ) -> f32 {

	let ways = ( mist.far - sign( d.xz ) * p.xz ) / max( abs( d.xz ), vec2f( 1e-4 ) );
	return max( min( ways.x, ways.y ), 0 );

}

/** How far light runs through the mist to a place, out of a direction that goes up, metres. */
fn wayFrom( p: vec3f, d: vec3f ) -> f32 { return min( max( mist.top - p.y, 0 ) / max( d.y, 0.001 ), edgeFrom( p, d ) ); }

/** What is left at a place of a beam from far off. */
fn beamAt( p: vec3f, toward: vec3f ) -> f32 { return exp( - mist.thick * wayFrom( p, toward ) ); }

/** What is left after so many metres of light that comes from everywhere. What the mist turns only a
 * little is still on its way, so it counts as if it scattered less, but evenly to all sides (the
 * similarity relation: van de Hulst, Multiple Light Scattering, 1980). */
fn leftAfter( metres: f32 ) -> f32 { return exp( - mist.thick * ( 1 - mist.ahead ) * metres ); }

/** From where to where a ray so many metres long runs through the mist. */
fn spanInMist( p: vec3f, d: vec3f, metres: f32 ) -> vec2f {

	let over = mist.top - p.y;
	var span = vec2f( 0, min( metres, edgeFrom( p, d ) ) );
	if ( over < 0 ) { span.x = select( metres, over / d.y, d.y < 0 ); }
	else if ( d.y > 0 ) { span.y = min( span.y, over / d.y ); }
	return vec2f( min( span.x, span.y ), span.y );

}

/** The same along what a camera sees: one that stands under water sees nothing before the ray has left it. */
fn spanSeen( eye: Eye, d: vec3f, metres: f32 ) -> vec2f {

	let span = spanInMist( eye.at.xyz, d, metres );
	return vec2f( min( max( span.x, select( 0, ( eye.ahead.w - eye.at.y ) / max( d.y, 1e-6 ), d.y > 0 ) ), span.y ), span.y );

}

/** What part of the light the mist turns by an angle, for each steradian; `c`: the cosine of the angle, `g`: how far ahead it scatters (Henyey and Greenstein, 1941). */
fn turnedBy( c: f32, g: f32 ) -> f32 {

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

	return even + mist.light * ( sun * turnedBy( dot( d, mist.toward ), mist.spread ) / ( 1 - mist.ahead ) );

}
