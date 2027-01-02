// needs: frame.wgsl
// The air that a place has of its own ( Airs.ts ): dust, ash or smoke that lies over its ground, a pall that hangs higher, and the light of
// a ground that glows. A small map of the whole world tells of all of it, so whoever asks what comes down through it reads four texels.
struct Airs {
	size: vec4f,            // the world's side, metres; 1 where any of it lies anywhere, else 0; the second it is; how much of the dust the wind has raised, 1 on a quiet day
	eye: vec4f,             // what is left of the lamp's light where the eye is, by colour; and the share of its face that is seen from there
	glows: vec4f,           // how many times brighter the grounds glow than at night; what of the lamp's light that the clouds hold back comes down all the same, from all over
}
@group( 0 ) @binding( 140 ) var<uniform> placed_air: Airs;
@group( 0 ) @binding( 141 ) var airs_lie: texture_2d_array<f32>;
@group( 0 ) @binding( 142 ) var airs_by: sampler;
/** what of it stands before the eye ( airsseen.wgsl ): the light, and what is left of what stands behind it */
@group( 0 ) @binding( 143 ) var airs_seen: texture_3d<f32>;

struct PlaceAir {
	dust: vec4f,            // its colour, the share of light that it sends on; how much of the light a metre of it takes out of its way at the ground
	lies: vec4f,            // how high that ground is, metres; over how many metres it thins to a third; the sea of clouds there, times what the weather gives; how uneven it is, 0 to 1
	glow: vec4f,            // the light of the ground; over how many metres that is lost
	pall: vec4f,            // how high the middle of what hangs there is, and half its depth, metres; how much more dust a storm raises there than elsewhere; as `dust` its fourth
}
fn airAt( at: vec2f ) -> PlaceAir {

	let uv = at / placed_air.size.x + 0.5;
	return PlaceAir( textureSampleLevel( airs_lie, airs_by, uv, 0, 0.0 ), textureSampleLevel( airs_lie, airs_by, uv, 1, 0.0 ), textureSampleLevel( airs_lie, airs_by, uv, 2, 0.0 ) * vec4f( placed_air.glows.xxx, 1.0 ), textureSampleLevel( airs_lie, airs_by, uv, 3, 0.0 ) );

}
/** two of those alone: the light of the ground, and what hangs over it */
fn glowAt( at: vec2f ) -> vec3f { return textureSampleLevel( airs_lie, airs_by, at / placed_air.size.x + 0.5, 2, 0.0 ).rgb * placed_air.glows.x; }
fn pallAt( at: vec2f ) -> vec4f { return textureSampleLevel( airs_lie, airs_by, at / placed_air.size.x + 0.5, 3, 0.0 ); }
/** how much of the day's light what hangs there sends on, 1 as much as the dust does */
fn daySent( at: vec2f ) -> f32 { return textureSampleLevel( airs_lie, airs_by, at / placed_air.size.x + 0.5, 4, 0.0 ).x; }
/** how far inside the country it is over which something hangs, 0 at its border to 1 */
fn underPall( at: vec2f ) -> f32 { return textureSampleLevel( airs_lie, airs_by, at / placed_air.size.x + 0.5, 4, 0.0 ).y; }
/** how much of the dust the wind has raised there, 1 on a quiet day */
fn raisedOf( a: PlaceAir ) -> f32 { return 1.0 + ( placed_air.size.w - 1.0 ) * a.pall.z; }
/** how much of the dust, and of the pall, stands over a height: 1 leaves a third of what goes straight through */
fn airsOver( a: PlaceAir, y: f32 ) -> vec2f {

	return vec2f( raisedOf( a ) * a.dust.w * a.lies.y * exp( - max( y - a.lies.x, 0.0 ) / a.lies.y ), a.pall.w * clamp( a.pall.x + a.pall.y - y, 0.0, 2.0 * a.pall.y ) );

}
fn airOver( a: PlaceAir, y: f32 ) -> f32 { let over = airsOver( a, y ); return over.x + over.y; }
/** a pall is a lid with open sides: so much of the light from all round comes in under it, from the sky beyond ( Airs.ts knows it too ) */
const SIDEWAYS = 0.3;

/** What it makes of the light on its way down to a place: of the lamp's, of the sky's, how much of the lamp's comes from all over instead, and what the ground's glow adds. ( Airs.ts `past` works the same out for the eye. ) */
struct PastAir { lamp: vec3f, round: vec3f, astray: vec3f, glow: vec3f }
fn pastAirBy( a: PlaceAir, y: f32 ) -> PastAir {

	// ( grains send most of the light on ahead, so it finds its way through much more of them than would hide what lies behind; at each turn some of its colour stays behind )
	let over = airsOver( a, y );
	let deep = over.x + over.y;
	let own = a.dust.rgb;
	// ( the more uneven it is the more comes in where it is thin )
	let loses = ( 1.0 - 0.6 * a.lies.w ) * sqrt( 3.0 * ( 1.0 - own ) * ( 1.0 - 0.7 * own ) );
	let round = exp( - over.x * loses ) * mix( exp( - over.y * loses ), vec3f( 1.0 ), SIDEWAYS * sqrt( own ) );
	let straight = exp( - 0.35 * deep / max( frame.sun.y, 0.15 ) );
	return PastAir( round * straight, round, round * ( 1.0 - straight ) * max( frame.sun.y, 0.0 ), a.glow.rgb * exp( - max( y - a.lies.x, 0.0 ) / a.glow.w ) );

}
const NO_AIR = PastAir( vec3f( 1 ), vec3f( 1 ), vec3f( 0 ), vec3f( 0 ) );
fn pastAir( p: vec3f ) -> PastAir {

	if ( placed_air.size.y <= 0.0 ) { return NO_AIR; }
	return pastAirBy( airAt( p.xz ), p.y );

}

/** What stands before the eye of it is kept in cells that grow with their distance, as the light in the clean air is ( aloft.wgsl ): how far they reach, metres, and where between the eye, 0, and there, 1, a distance lies. */
const AIRS_FAR = 50000.0;
const AIRS_FINE = 150.0;
fn airSlice( far: f32 ) -> f32 { return log2( 1.0 + far / AIRS_FINE ) / log2( 1.0 + AIRS_FAR / AIRS_FINE ); }
/** what it adds before so many metres of a way, and what it leaves */
fn airsBefore( uv: vec2f, far: f32 ) -> vec4f {

	if ( placed_air.size.y <= 0.0 ) { return vec4f( 0, 0, 0, 1 ); }
	let n = vec3f( textureDimensions( airs_seen ) );
	let w = airSlice( min( far, AIRS_FAR ) );
	return mix( vec4f( 0, 0, 0, 1 ), textureSampleLevel( airs_seen, airs_by, vec3f( uv, w ), 0.0 ), min( w * n.z * 2.0, 1.0 ) );

}
/** A light behind it as it is seen. ( Where it dims the clean air as well it takes light away: at the most in proportion, for behind a mountain there was less of that light than it knows of. ) */
fn airLaid( l: vec3f, it: vec4f ) -> vec3f {

	let left = max( l * it.a, vec3f( 0.0 ) );
	return left * left / max( left + max( - it.rgb, vec3f( 0.0 ) ), vec3f( 1e-7 ) ) + max( it.rgb, vec3f( 0.0 ) );

}
