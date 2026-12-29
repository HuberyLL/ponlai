// A map that has gone on by whole texels, and by whole steps of its depth: what it still shows is where it was, only
// moved, and need not be drawn again (Maps.ts). What comes in is empty.
struct Slid { by: vec2i, deeper: f32 }     // so many texels to the right and down does what a texel shows lie in the older one; how much is added to its depth

@group( 0 ) @binding( 0 ) var<uniform> slid: Slid;
@group( 0 ) @binding( 1 ) var was: texture_depth_2d;

@vertex fn vs( @builtin( vertex_index ) i: u32 ) -> @builtin( position ) vec4f { return vec4f( f32( i & 1 ) * 4 - 1, f32( i >> 1 ) * 4 - 1, 0, 1 ); }

@fragment fn fs( @builtin( position ) at: vec4f ) -> @builtin( frag_depth ) f32 {

	let from_ = vec2i( at.xy ) + slid.by;
	if ( any( from_ < vec2i( 0 ) ) || any( from_ >= vec2i( textureDimensions( was ) ) ) ) { return 1; }
	let deep = textureLoad( was, from_, 0 );
	// (where nothing was, nothing is)
	return select( clamp( deep + slid.deeper, 0, 1 ), 1, deep >= 1 );

}
