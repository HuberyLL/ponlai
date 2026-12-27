// Lays a picture over a frame: what it sends is added, and what it hides is taken away.
@group( 0 ) @binding( 0 ) var over: texture_2d<f32>;       // w: how much it hides
@group( 0 ) @binding( 1 ) var<storage, read_write> frame: array<vec4f>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( over );
	if ( any( id.xy >= size ) ) { return; }
	let k = id.y * size.x + id.x;
	let own = textureLoad( over, id.xy, 0 );
	frame[ k ] = vec4f( frame[ k ].rgb * ( 1 - clamp( own.w, 0, 1 ) ) + own.rgb, frame[ k ].w );

}
