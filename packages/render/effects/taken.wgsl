// The frame as a picture that can be asked between its pixels, and the same twice as blurred at each further level.
@group( 0 ) @binding( 0 ) var<storage, read> frame: array<vec4f>;
@group( 0 ) @binding( 1 ) var out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 2 ) var finer: texture_2d<f32>;

/** Half floats go no higher than this. */
const MOST = 65000.0;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( out );
	if ( any( id.xy >= size ) ) { return; }
	textureStore( out, id.xy, min( frame[ id.y * size.x + id.x ], vec4f( MOST ) ) );

}

/** A tent four texels wide: what is blurred so does not look like steps when it is asked between its texels. */
@compute @workgroup_size( 8, 8 ) fn halve( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( out );
	if ( any( id.xy >= size ) ) { return; }
	let last = vec2i( textureDimensions( finer ) ) - 1;
	var sum = vec4f( 0 );
	for ( var y = - 1; y <= 2; y ++ ) { for ( var x = - 1; x <= 2; x ++ ) {

		let w = select( 0.125, 0.375, x == 0 || x == 1 ) * select( 0.125, 0.375, y == 0 || y == 1 );
		sum += w * textureLoad( finer, clamp( vec2i( id.xy ) * 2 + vec2i( x, y ), vec2i( 0 ), last ), 0 );

	} }
	textureStore( out, id.xy, sum );

}
