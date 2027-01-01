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

/** who stands under smoke looks through it at whatever lies over him farther than this, metres */
const UNDER_SMOKE = 5000.0;
/** over how many metres of height burning ground lights the clouds a third as much */
const HIGH_GLOW = 6000.0;
/** how many times more of the light that comes through them is seen of clouds right before the eye, and over how many metres that is lost */
const USED = 6.0;
const NEAR_EYE = 600.0;
/** What the air of the places makes of a cloud's light, and what the glow of their ground adds to it: the same whatever the cloud stands before, sky, land or sea. ( Where one of them was left out
 * it shone through a storm, and the mountains before it were black. ) */
struct CloudDims { keeps: vec3f, adds: vec3f };
fn cloudsDim( clouds: Clouds, way: vec3f ) -> CloudDims {

	if ( clouds.left >= 1.0 || placed_air.size.y <= 0.0 ) { return CloudDims( vec3f( 1.0 ), vec3f( 0.0 ) ); }
	let there = frame.eye.xz + way.xz * clouds.far;
	let a = airAt( there );
	// ( where the smoke over them is thin they are as any other: a single dark one against a bright sky looks cut out )
	// ( in a storm its own clouds hang so low that they hide the smoke, and are black as they are: no colour is laid on them )
	// ( and who stands under the smoke sees all clouds over him from there, those too that lie beyond it: else a near one is cut out of those behind. Only low over the horizon there is a way out )
	let here = frame.eye.xz + way.xz * min( clouds.far, UNDER_SMOKE );
	let near = airAt( here );
	let under = smoothstep( 0.6, 1.9, 2.0 * max( a.pall.w * a.pall.y, near.pall.w * near.pall.y * smoothstep( 0.12, 0.35, way.y ) ) ) * smoothstep( 1.4, 1.0, placed_air.size.w );
	let keeps = pastAirBy( a, a.lies.x ).round * mix( 1.0, sqrt( min( daySent( there ), daySent( here ) ) ), under );
	// ( and what of them the sky leaves dark looks down on the burning ground: the lower the more )
	let sky = skyLight( vec3f( 0.0, 1.0, 0.0 ) ).y / PI * ( 1.0 - clouds.left );
	let below = 1.0 - clouds.light.y / max( clouds.light.y + 0.25 * sky, 1e-9 );
	let over = max( frame.eye.y + way.y * clouds.far - a.lies.x, 0.0 );
	// ( what little comes through the thickest of them lights the land under it: so a storm is no blacker than that. And the eye of who is in one gets used to it: else there is nothing but black )
	let used = 1.0 + USED * exp( - clouds.far / NEAR_EYE );
	return CloudDims( keeps, ( 1.0 - clouds.left ) * ( used * through( way.y ) / PI + 0.06 * mix( 0.35, 1.0, below ) * exp( - over / HIGH_GLOW ) * under * max( a.glow.rgb, near.glow.rgb ) ) );

}
