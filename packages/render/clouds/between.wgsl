// between.wgsl: the clear sky at a moment between two for which it was worked out ( LiveAir.ts ).

struct Between {
	share: f32,			// how far from the first to the second
	gains: vec2f,		// how much brighter the light of each is in the units of now
	turns: vec2f,		// the air's tables go round from the first lamp's way: how far, in whole turns, that of now lies on from that of each
};
@group( 0 ) @binding( 0 ) var<uniform> B: Between;
@group( 0 ) @binding( 1 ) var around: sampler;				// goes round across
@group( 0 ) @binding( 2 ) var world_a: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var world_b: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var light_a: texture_3d<f32>;
@group( 0 ) @binding( 5 ) var light_b: texture_3d<f32>;
@group( 0 ) @binding( 6 ) var left_a: texture_3d<f32>;
@group( 0 ) @binding( 7 ) var left_b: texture_3d<f32>;
@group( 0 ) @binding( 8 ) var world_out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 9 ) var light_out: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 10 ) var left_out: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 11 ) var<storage, read> first: array<vec4f>;
@group( 0 ) @binding( 12 ) var<storage, read> second: array<vec4f>;
@group( 0 ) @binding( 13 ) var<storage, read_write> out: array<vec4f>;

@compute @workgroup_size( 8, 8 )
fn world( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= textureDimensions( world_out ) ) ) { return; }
	textureStore( world_out, g.xy, vec4f( mix( B.gains.x * textureLoad( world_a, g.xy, 0 ).xyz, B.gains.y * textureLoad( world_b, g.xy, 0 ).xyz, B.share ), 0.0 ) );

}

@compute @workgroup_size( 4, 4, 4 )
fn air( @builtin( global_invocation_id ) g: vec3u ) {

	let n = textureDimensions( light_out );
	if ( any( g >= n ) ) { return; }
	let u = ( vec3f( g ) + 0.5 ) / vec3f( n );
	let a = u + vec3f( B.turns.x, 0.0, 0.0 );
	let b = u + vec3f( B.turns.y, 0.0, 0.0 );
	textureStore( light_out, g, vec4f( mix( B.gains.x * textureSampleLevel( light_a, around, a, 0.0 ).xyz, B.gains.y * textureSampleLevel( light_b, around, b, 0.0 ).xyz, B.share ), 0.0 ) );
	textureStore( left_out, g, vec4f( mix( textureSampleLevel( left_a, around, a, 0.0 ).xyz, textureSampleLevel( left_b, around, b, 0.0 ).xyz, B.share ), 0.0 ) );

}

// The lamp's light at its heights and the sky's on the ground.
@compute @workgroup_size( 17 )
fn lamps( @builtin( global_invocation_id ) g: vec3u ) { out[ g.x ] = mix( B.gains.x * first[ g.x ], B.gains.y * second[ g.x ], B.share ); }

@compute @workgroup_size( 64 )
fn leaves( @builtin( global_invocation_id ) g: vec3u ) { out[ g.x ] = mix( first[ g.x ], second[ g.x ], B.share ); }
