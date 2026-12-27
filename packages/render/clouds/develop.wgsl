// develop.wgsl: lays the film of a look ( look.wgsl ) into textures, for whatever draws the sky or mirrors it; and adds the light of one
// picture to another.

struct Size { size: vec2u, much: f32, pad: f32 };	// `much`: how much of the added light

@group( 0 ) @binding( 0 ) var<uniform> D: Size;
@group( 0 ) @binding( 1 ) var<storage, read> film: array<vec4f>;
@group( 0 ) @binding( 2 ) var light_out: texture_storage_2d<rgba16float, write>;	// the clouds' light; what is left of what stands behind
@group( 0 ) @binding( 3 ) var far_out: texture_storage_2d<rgba16float, write>;		// km, how far they are; how much they hide
@group( 0 ) @binding( 4 ) var one: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var other: texture_2d<f32>;

@compute @workgroup_size( 8, 8 )
fn develop( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= D.size ) ) { return; }

	let i = 2u * ( g.y * D.size.x + g.x );
	let far = film[ i + 1u ];
	let times = max( far.w, 1.0 );
	textureStore( light_out, g.xy, film[ i ] / times );
	textureStore( far_out, g.xy, vec4f( far.x / max( far.y, 1e-6 ) * 0.001, far.y / times, 0.0, 0.0 ) );

}

@compute @workgroup_size( 8, 8 )
fn add( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= D.size ) ) { return; }
	textureStore( light_out, g.xy, textureLoad( one, g.xy, 0 ) + vec4f( D.much * textureLoad( other, g.xy, 0 ).xyz, 0.0 ) );

}
