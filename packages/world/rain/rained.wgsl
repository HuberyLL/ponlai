// needs: frame.wgsl
// How wet the rain has left a place, and what that does to what is seen there.
//
// What looks up gets the rain first and what hangs over gets least; under a crown less comes down, and what lies under a stone or a
// roof stays dry. That is told by one picture of what the rain meets on its way ( Roofs.ts ), each of its texels a line that a drop falls along.
@group( 0 ) @binding( 70 ) var roofs: texture_2d<f32>;

/** so wide is the square that it tells of, metres ( Roofs.ts ) */
const ROOFS = 96.0;
/** so rough is a film of water over what is rough itself */
const FILM = 0.17;

/** Up to which height the rain meets a crown on its way to a place and up to which something low or the ground, metres; the third: whether that is known there. */
fn roofsOver( p: vec3f ) -> vec3f {

	let q = ( p.xz + frame.falls.xy * p.y - frame.falls.zw ) / ROOFS;
	if ( frame.rain.w <= 0 || any( q < vec2f( 0 ) ) || any( q >= vec2f( 1 ) ) ) { return vec3f( -1e4, -1e4, 0 ); }
	return vec3f( textureLoad( roofs, vec2u( q * vec2f( textureDimensions( roofs ) ) ), 0 ).xy, 1 );

}

/** How wet a place is that faces this way; `pixel`: which one asks. */
fn rainedOn( p: vec3f, n: vec3f, pixel: vec2f ) -> f32 {

	if ( frame.rain.y <= 0 ) { return 0; }
	let wets = frame.rain.y * mix( 0.2, 1.0, smoothstep( -0.4, 0.3, n.y ) );
	// ( so far off that nobody knows of a roof )
	if ( roofsOver( p ).z <= 0 ) { return 0.9 * wets; }
	const TAPS = 4;
	let lot = vec2f( woven( pixel, frame.lens.z ), woven( pixel.yx + 17, frame.lens.z ) );
	var open = 0.0;
	for ( var k = 0; k < TAPS; k ++ ) {

		// ( drops splash and run: no shelter ends sharply )
		let turn = 2.39996 * f32( k ) + 6.2831853 * lot.x;
		let q = p + vec3f( 0, 0.04, 0 ) + n * 0.03 + vec3f( cos( turn ), 0, sin( turn ) ) * ( 0.17 * sqrt( ( f32( k ) + lot.y ) / f32( TAPS ) ) );
		let over = roofsOver( q );
		open += select( 0.8, ( 1 - 0.6 * smoothstep( 0.0, 1.5, over.x - q.y ) ) * ( 1 - smoothstep( 0.03, 0.2, over.y - q.y ) ), over.z > 0 ) / f32( TAPS );

	}
	return wets * mix( 0.5, 1.0, open );

}
/** how much of that has soaked in, and how much of a film stands on it, 0 to 1 */
fn soakOf( much: f32 ) -> f32 { return min( much / 0.6, 1.0 ); }
fn filmOf( much: f32 ) -> f32 { return smoothstep( 0.5, 0.95, much ); }

/** A colour that has taken in water: darker, and deeper. `takes`: how much of its light it loses when it is soaked. */
fn soaking( colour: vec3f, takes: f32 ) -> vec3f {

	let most = max( max( colour.r, max( colour.g, colour.b ) ), 1e-4 );
	return colour * ( 1 - takes ) * pow( max( colour / most, vec3f( 1e-3 ) ), vec3f( 0.73 * takes ) );

}
