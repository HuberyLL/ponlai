// canopy.wgsl: what the wood lets through to the water, as the water asks for it (packages/render/sea/sunlit.wgsl, lands.wgsl): the share of the sun and of the sky's
// light that reaches each cell of its surface, all the light but the sun's that it gets, and whether there is water at all.

struct Canopy {
	to_wide: mat4x4f,		// the wood's colours are a screen's, the water's those of Rec. 2020
	sun: vec4f,				// the free sun's light on level ground
	open: vec4f,			// and the open sky's
	cells: vec2u,
	thick: f32,				// how much of a beam a metre of the mist stops, and how high that reaches: the far eye that asks looks through all of it
	top: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Canopy;
@group( 0 ) @binding( 1 ) var<storage, read> all_: array<vec4f>;		// what a white card there sends back of all the light; and of all but the sun's
@group( 0 ) @binding( 2 ) var<storage, read> round: array<vec4f>;
@group( 0 ) @binding( 3 ) var<storage, read> water: array<vec4f>;
@group( 0 ) @binding( 4 ) var into_shade: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 5 ) var into_around: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 6 ) var into_upward: texture_storage_2d<rgba16float, write>;

const BY_EYE = vec3f( 0.2627, 0.678, 0.0593 );

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let i = id.y * P.cells.x + id.x;
	let clear = 3.14159265 * exp( P.thick * max( P.top - water[ 2u * i ].z, 0.0 ) );
	let around = clear * ( P.to_wide * vec4f( round[ i ].rgb, 0.0 ) ).rgb;
	let beam = clear * ( P.to_wide * vec4f( all_[ i ].rgb - round[ i ].rgb, 0.0 ) ).rgb;
	// (the last number below nothing: nobody knows how high up the shade reaches)
	textureStore( into_shade, id.xy, vec4f( clamp( dot( beam, BY_EYE ) / max( dot( P.sun.rgb, BY_EYE ), 1e-9 ), 0.0, 1.0 ), min( dot( around, BY_EYE ) / dot( P.open.rgb, BY_EYE ), 1.0 ), 0.0, - 1.0 ) );
	textureStore( into_around, id.xy, vec4f( max( around, vec3f( 0.0 ) ), 1.0 ) );
	textureStore( into_upward, id.xy, vec4f( 0.0, 0.0, 0.0, select( 0.0, 1.0, water[ 2u * i + 1u ].z > 0.002 ) ) );

}
