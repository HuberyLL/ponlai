// Puts what raster.wgsl has drawn where the card draws the rest: over all pixels at once, as deep as it is.
@group( 0 ) @binding( 0 ) var<uniform> look: Look;
@group( 0 ) @binding( 1 ) var<storage, read> nearest: array<vec2u>;
@group( 0 ) @binding( 2 ) var<storage, read> deepest: array<u32>;
struct Look { toClip: mat4x4f, eye: vec4f, begins: vec4u }

@vertex fn vs( @builtin( vertex_index ) k: u32 ) -> @builtin( position ) vec4f { return vec4f( f32( k & 1 ) * 4 - 1, f32( k >> 1 ) * 4 - 1, 0, 1 ); }
fn pixelOf( at: vec4f ) -> u32 { return u32( at.y ) * ( look.begins.w & 0xffff ) + u32( at.x ); }

struct Seen { @location( 0 ) id: u32, @builtin( frag_depth ) deep: f32 }
@fragment fn both( @builtin( position ) at: vec4f ) -> Seen {

	let v = nearest[ pixelOf( at ) ];
	if ( v.y == 0 ) { discard; }
	return Seen( v.x, bitcast<f32>( v.y ) );

}
@fragment fn deep( @builtin( position ) at: vec4f ) -> @builtin( frag_depth ) f32 {

	let v = deepest[ pixelOf( at ) ];
	if ( v == 0 ) { discard; }
	return bitcast<f32>( v );

}
