// maps.wgsl: the summed waves as textures, a layer for each tile, and their smaller copies for a view from far off.
//   shape ( Dx, Dy, η, ∂Dx/∂y )    slope ( ∂η/∂x, ∂η/∂y, ∂Dx/∂x, ∂Dy/∂y )
// The numbers are the coefficients of a cubic B-spline: read.wgsl reads them back.

const TILES: u32 = 5u;

struct Side { n: u32, a: u32, b: u32, c: u32 };

@group( 0 ) @binding( 0 ) var<uniform> S: Side;
@group( 0 ) @binding( 1 ) var<storage, read> sums: array<vec2f>;
@group( 0 ) @binding( 2 ) var shape: texture_storage_2d_array<rgba32float, write>;
@group( 0 ) @binding( 3 ) var slope: texture_storage_2d_array<rgba32float, write>;

@compute @workgroup_size( 8, 8 )
fn gather( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= vec2u( S.n ) ) ) { return; }

	let at = ( id.z * S.n + id.y ) * S.n + id.x;
	let step = S.n * S.n * TILES;
	let q = sums[ at + step ];
	textureStore( shape, id.xy, id.z, vec4f( sums[ at ], q.x, q.y ) );
	textureStore( slope, id.xy, id.z, vec4f( sums[ at + 2u * step ], sums[ at + 3u * step ] ) );

}

@group( 0 ) @binding( 4 ) var large: texture_2d_array<f32>;
@group( 0 ) @binding( 5 ) var small: texture_storage_2d_array<rgba32float, write>;

@compute @workgroup_size( 8, 8 )
fn halve( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( small ) ) ) { return; }

	let p = id.xy * 2u;
	let q = textureLoad( large, p, id.z, 0 ) + textureLoad( large, p + vec2u( 1u, 0u ), id.z, 0 ) + textureLoad( large, p + vec2u( 0u, 1u ), id.z, 0 ) + textureLoad( large, p + vec2u( 1u, 1u ), id.z, 0 );
	textureStore( small, id.xy, id.z, 0.25 * q );

}

// How the waves fold the water, by itself and in numbers of half the length, which the texture unit can blend: what looks only for the crests that break ( whitecaps.wgsl ) reads a quarter as many of them.
//   bent ( ∂Dx/∂x, ∂Dy/∂y, ∂Dx/∂y )
@group( 0 ) @binding( 6 ) var shapes: texture_2d_array<f32>;
@group( 0 ) @binding( 7 ) var slopes: texture_2d_array<f32>;
@group( 0 ) @binding( 8 ) var bent: texture_storage_2d_array<rgba16float, write>;

@compute @workgroup_size( 8, 8 )
fn bend( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( bent ) ) ) { return; }
	textureStore( bent, id.xy, id.z, vec4f( textureLoad( slopes, id.xy, id.z, 0 ).zw, textureLoad( shapes, id.xy, id.z, 0 ).w, 0.0 ) );

}

// And the slopes with it, for the picture ( water.wgsl ): bent ( ∂z/∂x, ∂z/∂y ), and in as many layers after them what `bend` gives.
@compute @workgroup_size( 8, 8 )
fn lean( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( bent ) ) ) { return; }
	let s = textureLoad( slopes, id.xy, id.z, 0 );
	textureStore( bent, id.xy, id.z, vec4f( s.xy, 0.0, 0.0 ) );
	textureStore( bent, id.xy, id.z + textureNumLayers( slopes ), vec4f( s.zw, textureLoad( shapes, id.xy, id.z, 0 ).w, 0.0 ) );

}
