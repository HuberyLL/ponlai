// sky.wgsl: the sky as the sea mirrors it, laid out on a map of the upper half of all directions: across it the way round, up it
// the root of the height over the horizon, so that the low sky, which water shows most of, has the most room.
// `bake` makes it from a photograph without its sun, a veil of cloud before it and the air near the ground; `halve` its smaller
// copies; `backdrop` draws it behind a picture.
//!use air.wgsl
//!use eye.wgsl

struct Sky {
	photo_to_wide: mat4x4f,	// colours are the wide primaries of Rec. 2020: water lets through a purer green-blue than a screen's three can mix
	veil: vec4f,			// a thin high cloud's own light, and how much of the photograph it hides
	turn: f32,				// how far the photograph is turned, radians
	low: f32,				// how high the low air reaches, as the sine of a height
	edge: f32,				// over how much of it its top fades; 0: it thins out all the way up
	hides: f32,				// how much of the sky it hides
};

@group( 0 ) @binding( 0 ) var<uniform> S: Sky;
@group( 0 ) @binding( 1 ) var<uniform> A: Air;
@group( 0 ) @binding( 2 ) var photo: texture_2d<f32>;		// from the zenith down to the horizon
@group( 0 ) @binding( 3 ) var smooth_round: sampler;
@group( 0 ) @binding( 4 ) var into: texture_storage_2d<rgba16float, write>;

fn sky_light( d: vec3f ) -> vec3f {

	let a = atan2( d.y, d.x );
	let p = textureSampleLevel( photo, smooth_round, vec2f( 0.5 - ( a + S.turn ) / TAU, acos( clamp( d.z, 0.0, 1.0 ) ) / ( 0.5 * PI ) ), 0.0 ).rgb;
	let light = mix( ( S.photo_to_wide * vec4f( p, 0.0 ) ).rgb, S.veil.rgb, clamp( S.veil.a, 0.0, 1.0 ) );
	let hidden = select( exp( - d.z / max( S.low, 1e-4 ) ), 1.0 / ( 1.0 + exp( min( ( d.z - S.low ) / max( S.edge, 1e-6 ), 60.0 ) ) ), S.edge > 0.0 );
	return mix( light, air_light( A, d ), clamp( hidden * S.hides, 0.0, 1.0 ) );

}

@compute @workgroup_size( 8, 8 )
fn bake( @builtin( global_invocation_id ) id: vec3u ) {

	let n = textureDimensions( into );
	if ( any( id.xy >= n ) ) { return; }

	let u = ( vec2f( id.xy ) + 0.5 ) / vec2f( n );
	let z = u.y * u.y;
	textureStore( into, id.xy, vec4f( sky_light( vec3f( cis( TAU * ( u.x - 0.5 ) ) * sqrt( 1.0 - z * z ), z ) ), 1.0 ) );

}

@group( 0 ) @binding( 5 ) var large: texture_2d<f32>;

@compute @workgroup_size( 8, 8 )
fn halve( @builtin( global_invocation_id ) id: vec3u ) {

	let n = textureDimensions( into );
	if ( any( id.xy >= n ) ) { return; }

	let m = textureDimensions( large );
	var sum = vec4f( 0.0 );
	for ( var k = 0u; k < 4u; k ++ ) { sum += textureLoad( large, min( id.xy * 2u + vec2u( k & 1u, k >> 1u ), m - 1u ), 0 ); }
	textureStore( into, id.xy, 0.25 * sum );

}

@group( 0 ) @binding( 6 ) var<uniform> E: Eye;

@vertex
fn all_over( @builtin( vertex_index ) i: u32 ) -> @builtin( position ) vec4f {

	return vec4f( f32( i & 1u ) * 4.0 - 1.0, f32( i >> 1u ) * 4.0 - 1.0, 0.0, 1.0 );

}

@fragment
fn backdrop( @builtin( position ) p: vec4f ) -> @location( 0 ) vec4f {

	let d = way_out( E, p.xy );
	return vec4f( sky_light( normalize( vec3f( d.xy, max( d.z, 0.0 ) ) ) ), 1.0 );

}
