// What is laid of the sea of clouds over a place in the picture ( heaven.wgsl ), from its own smaller one: of the four texels round it those count
// that see as far as the place lies, so no light hems the mountains that stand before it.
@group( 0 ) @binding( 135 ) var pools_seen: texture_2d<f32>;
@group( 0 ) @binding( 136 ) var pools_far: texture_2d<f32>;

struct PoolSeen { seen: vec4f, far: f32 };
fn poolsBefore( uv: vec2f, stop: f32 ) -> PoolSeen {

	let n = vec2i( textureDimensions( pools_seen ) );
	let q = uv * vec2f( n ) - 0.5;
	let i = vec2i( floor( q ) );
	let f = q - floor( q );
	var sum = vec4f( 0 );
	var off = 0.0;
	var all_ = 0.0;
	for ( var k = 0; k < 4; k ++ ) {

		let o = vec2i( k & 1, k >> 1 );
		let at = clamp( i + o, vec2i( 0 ), n - 1 );
		let lies = textureLoad( pools_far, at, 0 ).xy * 1000.0;
		let ends = lies.y;
		let near = mix( 1.0 - f, f, vec2f( o ) );
		let w = ( near.x * near.y + 1e-3 ) * ( 1e-4 + exp( - 12.0 * abs( min( stop, 60000.0 ) - ends ) / max( min( stop, ends ), 1.0 ) ) );
		sum += w * textureLoad( pools_seen, at, 0 );
		off += w * lies.x;
		all_ += w;

	}
	return PoolSeen( sum / all_, off / all_ );

}
