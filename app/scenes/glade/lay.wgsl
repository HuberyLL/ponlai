// lay.wgsl: hands pictures over between the wood's light, which keeps them in buffers and in a screen's colours, and the water, which keeps them in textures and in those of
// Rec. 2020: `take` a picture of the wood for the water to look up; `over` the wood's own the water that is seen in a frame, before the mist in front of both shines; and `add` the frame to the picture.
//!use eye.wgsl

struct Lay {
	turned: mat4x4f,
	size: vec2u,
	thick: f32,			// how much of a beam a metre of the mist stops, and how high it reaches
	top: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Lay;
@group( 0 ) @binding( 1 ) var<storage, read_write> frame: array<vec4f>;
@group( 0 ) @binding( 2 ) var into: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 3 ) var seen_: texture_2d<f32>;					// the water: its light times how much this pass counts there, and that; below nothing where there is none
@group( 0 ) @binding( 4 ) var<storage, read_write> all_: array<vec4f>;	// the picture's sum, and how much has been counted
@group( 0 ) @binding( 5 ) var<uniform> F: First;
@group( 0 ) @binding( 6 ) var flying: texture_2d<f32>;					// what flies before all that: its light times how much of a pixel it hides, and that
@group( 0 ) @binding( 7 ) var<uniform> E: Eye;
@group( 0 ) @binding( 8 ) var depth: texture_depth_2d;

@group( 0 ) @binding( 9 ) var<uniform> T: Taken;

struct First { first: u32, slack: vec3u };
struct Taken { turned: mat4x4f, size: vec2u, slack: vec2u };

@compute @workgroup_size( 8, 8 )
fn take( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= T.size ) ) { return; }

	let f = textureLoad( flying, id.xy, 0 );
	textureStore( into, id.xy, vec4f( ( T.turned * vec4f( frame[ id.y * T.size.x + id.x ].rgb, 0.0 ) ).rgb * ( 1.0 - f.a ) + f.rgb, 1.0 ) );

}

fn turned( c: vec3f ) -> vec3f { return ( P.turned * vec4f( c, 0.0 ) ).rgb; }

// What the mist leaves of the light of what is seen there.
fn clear( id: vec2u ) -> f32 {

	let near = textureLoad( depth, id, 0 );
	if ( near <= 0.0 || P.thick <= 0.0 ) { return 1.0; }
	let d = way_out( E, vec2f( id ) + 0.5 );
	let far = NEAR / near / dot( d, E.ahead.xyz );
	let end = E.at.z + d.z * far;
	let high = max( E.at.z, end );
	return exp( - P.thick * far * clamp( ( P.top - min( E.at.z, end ) ) / max( high - min( E.at.z, end ), 1e-3 ), 0.0, 1.0 ) );

}

@compute @workgroup_size( 8, 8 )
fn over( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.size ) ) { return; }

	let i = id.y * P.size.x + id.x;
	let w = textureLoad( seen_, id.xy, 0 );
	let f = textureLoad( flying, id.xy, 0 );
	if ( w.a < 0.0 && f.a <= 0.0 ) { return; }
	let left = clear( id.xy );
	let under = select( turned( w.rgb ) * left / max( w.a, 1e-6 ), frame[ i ].rgb, w.a < 0.0 );
	frame[ i ] = vec4f( under * ( 1.0 - f.a ) + turned( f.rgb ) * left, 1.0 );

}

@compute @workgroup_size( 8, 8 )
fn add( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.size ) ) { return; }

	let i = id.y * P.size.x + id.x;
	let w = textureLoad( seen_, id.xy, 0 ).a;
	all_[ i ] = select( all_[ i ], vec4f( 0.0 ), F.first > 0u ) + vec4f( frame[ i ].rgb, 1.0 ) * select( w, 1.0, w < 0.0 );

}
