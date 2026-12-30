// needs: aloft.wgsl, frame.wgsl, airs.wgsl
// The light that the air of a place sends to the eye.
/** which way it sends light on ( Henyey and Greenstein ) */
fn grainSends( c: f32, lean: f32 ) -> f32 { return ( 1.0 - lean * lean ) / ( 4.0 * PI * pow( 1.0 + lean * lean - 2.0 * lean * c, 1.5 ) ); }
/** light that has been turned more than once: so many times what the first turn alone sends */
const AGAIN = 1.7;
/** The light that it sends to the eye where there is so much of it that nothing is seen through: of the lamp's that comes to its top, of what comes from all round there, `round`, and with the cosine between the way there and the lamp's. */
fn airSends( a: PlaceAir, past: PastAir, lamp_: vec3f, round: vec3f, c: f32 ) -> vec3f {

	return AGAIN * a.dust.rgb * ( lamp_ * past.lamp * mix( grainSends( c, 0.1 ), grainSends( c, 0.72 ), 0.55 ) + ( round + lamp_ * past.astray ) * 0.55 / PI );

}
/** A light of the sky as it is seen from a place through what lies over that, for what is mirrored and stands in no cells. `clouds`: the share of the lamp's light that the clouds leave there. */
fn airAcross( p: vec3f, way: vec3f, light: vec3f, clouds: f32 ) -> vec3f {

	if ( placed_air.size.y <= 0.0 ) { return light; }
	let a = airAt( p.xz );
	let past = pastAirBy( a, p.y );
	let left = exp( - airOver( a, p.y ) / max( way.y, 0.04 ) );
	return light * left + ( 1.0 - left ) * airSends( a, past, sunlight( p.y - frame.lens.w ) * clouds, skyLight( vec3f( 0, 1, 0 ) ) * past.round + past.glow, dot( way, frame.sun.xyz ) );

}
