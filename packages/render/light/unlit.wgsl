// needs: common.wgsl, still.wgsl, mist.wgsl, gloss.wgsl, thing.wgsl, volume.wgsl
// What comes to the eye from where it was sent, lit by nothing: the light of things that glow, and behind
// all things the sky and the face of a great moon.
struct Behind {
	toward: vec3f,    // the middle of the moon's face
	across: f32,      // one over how wide half of it is, a metre away; 0: there is none
	u: vec3f,         // and along what its picture runs: to the right for one who looks at it, and up
	sky: f32,         // how much of the sky's light the eye sees; 0: the sky is left out
	v: vec3f,
}

@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;
@group( 0 ) @binding( 10 ) var glow: texture_2d<u32>;           // what each pixel's thing sends of itself (volume.wgsl `squeezed`)
@group( 0 ) @binding( 11 ) var<uniform> behind: Behind;
@group( 0 ) @binding( 12 ) var face: texture_2d<f32>;           // as bright as the moon is seen, nothing beside it
@group( 0 ) @binding( 13 ) var skyPicture: texture_2d<f32>;     // as in sky.wgsl
@group( 0 ) @binding( 14 ) var skyBlend: sampler;
@group( 0 ) @binding( 15 ) var smooth_: sampler;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	var light = vec3f( 0 );
	if ( textureLoad( kind, id.xy, 0 ).x > 0 ) { light = opened( textureLoad( glow, id.xy, 0 ).x ); }
	else if ( behind.sky > 0 ) {

		let d = normalize( rayOf( eye, id.xy ) );
		light = textureSampleLevel( skyPicture, skyBlend, vec2f( atan2( - d.z, d.x ) / ( 2 * PI ), acos( clamp( d.y, - 1, 1 ) ) / PI ), 0 ).rgb * behind.sky;
		let ahead = dot( d, behind.toward );
		let spot = vec2f( dot( d, behind.u ), dot( d, behind.v ) ) * ( behind.across / max( ahead, 1e-3 ) );
		if ( ahead > 0 && all( abs( spot ) < vec2f( 1 ) ) ) {

			// (the sky's light is the air's, and the air lies before the moon)
			light += textureSampleLevel( face, smooth_, vec2f( spot.x, - spot.y ) * 0.5 + 0.5, 0 ).rgb;

		}

	}
	if ( any( light > vec3f( 0 ) ) ) { sum[ id.y * size.x + id.x ] += vec4f( light * leftOnTheWay( id.xy ), 0 ); }

}
