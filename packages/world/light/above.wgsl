// needs: aloft.wgsl
// What the light round the eye ( Around.ts ) takes from the running sky: how much of the lamp's light the clouds let through round
// a place, and how bright the sky is any way, with the lamp's own light, for the processor to share out.
struct Asked {
	middle: vec4f,     // round which place; the fourth: how high the sea lies
	u: vec4f,          // two ways across the lamp's light, as long as the picture of the clouds' shade reaches
	v: vec4f,
	// what the air of the place makes of the light on its way down to it ( airs.wgsl `PastAir` )
	lamp: vec4f,
	round: vec4f,
	astray: vec4f,     // the fourth: what of the lamp's light that the clouds hold back comes down all the same, from all over
	glow: vec4f,
}
@group( 0 ) @binding( 0 ) var<uniform> asked: Asked;
@group( 0 ) @binding( 1 ) var veils_out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 2 ) var<storage, read_write> panorama: array<vec4f>;

@compute @workgroup_size( 8, 8 ) fn veiled_round( @builtin( global_invocation_id ) id: vec3u ) {

	let at = ( vec2f( id.xy ) + 0.5 ) / vec2f( textureDimensions( veils_out ) ) * 2 - 1;
	textureStore( veils_out, id.xy, vec4f( through_clouds( placed( asked.middle.xyz + asked.u.xyz * at.x + asked.v.xyz * at.y, asked.middle.w ), 0.0 ), 0, 0, 0 ) );

}

override ROUND_WIDE = 256u;
override ROUND_HIGH = 128u;
/** Rows from straight up, columns from the east by the north ( render/light/Sky.ts `Panorama` ); behind them the lamp's light at the place. */
@compute @workgroup_size( 8, 8 ) fn sky_round( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= vec2u( ROUND_WIDE, ROUND_HIGH ) ) ) { return; }
	let up = ( f32( id.y ) + 0.5 ) / f32( ROUND_HIGH ) * PI;
	let a = ( f32( id.x ) + 0.5 ) / f32( ROUND_WIDE ) * 2 * PI;
	let way = vec3f( sin( up ) * cos( a ), cos( up ), - sin( up ) * sin( a ) );
	let middle = placed( asked.middle.xyz, asked.middle.w );
	let straight = through_clouds( middle, 0.0 );
	panorama[ id.y * ROUND_WIDE + id.x ] = vec4f( asked.round.rgb * ( bright( way ) + THROUGH * max( V.sun.z, 0.0 ) * sunlight( 0.0 ) / PI ) + ( ( asked.astray.rgb * straight + asked.round.rgb * asked.astray.w * max( through_clouds( middle, 1.0 ) - straight, 0.0 ) * max( V.sun.z, 0.0 ) ) * sunlight( 0.0 ) + asked.glow.rgb ) / PI, 1 );
	if ( all( id.xy == vec2u( 0 ) ) ) { panorama[ ROUND_WIDE * ROUND_HIGH ] = vec4f( asked.lamp.rgb * sunlight( asked.middle.y - asked.middle.w ), 1 ); }

}
