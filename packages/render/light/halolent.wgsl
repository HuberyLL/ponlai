// needs: common.wgsl, lent.wgsl
// The haloes of fires and lamps, added to a picture: how much would come to each pixel, nothing standing between, as those
// of its neighbours tell that were asked (haloes.wgsl), over how much of it does, as they found that together.
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 3 ) var<storage, read_write> sum: array<vec4f>;
@group( 0 ) @binding( 4 ) var told: texture_2d<f32>;     // one for two by two pixels, asked by the last of them

/** By what part of its distance may a neighbour see further, or less far. */
const AS_FAR = 0.1;
/** And so little counts one that does not see as far, where no other does. */
const ELSE = 0.0001;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let across = vec2i( textureDimensions( told ) );
	let near = textureLoad( depth, id.xy, 0 );
	let at = ( vec2f( id.xy ) - 1 ) / 2;
	let first = vec2i( floor( at ) );
	let part = at - vec2f( first );
	var light = vec3f( 0 );
	var counts = 0.0;
	var much = 0.0;
	var close = 0.0;
	for ( var n = 0; n < 16; n ++ ) {

		let o = vec2i( n % 4, n / 4 ) - 1;
		let q = clamp( first + o, vec2i( 0 ), across - 1 );
		let there = textureLoad( told, q, 0 );
		let its = textureLoad( depth, min( vec2u( q ) * 2 + 1, size - 1 ), 0 );
		let off = ( its - near ) / ( AS_FAR * max( max( its, near ), 1e-9 ) );
		let w = exp( - off * off ) + ELSE;
		// (how much would come is blended between the nearest four)
		let beside = max( 1 - abs( vec2f( o ) - part ), vec2f( 0 ) );
		much += there.w * w * beside.x * beside.y;
		close += w * beside.x * beside.y;
		if ( there.w > 0 ) {

			light += there.rgb * w;
			counts += w;

		}

	}
	if ( counts > 0 ) { sum[ id.y * size.x + id.x ] += vec4f( light / counts * ( much / close ), 0 ); }

}
