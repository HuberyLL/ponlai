// The farthest depth of each 2 x 2 pixels, and of each 2 x 2 of those. A picture of an odd size gets one more, for the rest.
@group( 0 ) @binding( 0 ) var before: texture_2d_array<f32>;
@group( 0 ) @binding( 1 ) var after: texture_storage_2d_array<r32float, write>;

override TURNED = false;      // `before` is a depth picture where the farther has the larger depth: it is read the other way round

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( after ) ) ) { return; }
	let most = textureDimensions( before ) - 1;
	let a = min( id.xy * 2, most );
	let b = min( id.xy * 2 + 1, most );
	if ( TURNED ) {

		let far = max( max( textureLoad( before, a, id.z, 0 ).x, textureLoad( before, b, id.z, 0 ).x ), max( textureLoad( before, vec2u( a.x, b.y ), id.z, 0 ).x, textureLoad( before, vec2u( b.x, a.y ), id.z, 0 ).x ) );
		textureStore( after, id.xy, id.z, vec4f( 1 - far ) );
		return;

	}
	var near = min( textureLoad( before, a, id.z, 0 ).x, textureLoad( before, b, id.z, 0 ).x );
	near = min( near, min( textureLoad( before, vec2u( a.x, b.y ), id.z, 0 ).x, textureLoad( before, vec2u( b.x, a.y ), id.z, 0 ).x ) );
	textureStore( after, id.xy, id.z, vec4f( near ) );

}
