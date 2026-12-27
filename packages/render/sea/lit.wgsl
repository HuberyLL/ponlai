// lit.wgsl: looks a facing up in the map of bright.wgsl, which a shader binds as `bright`.

fn folded( n: vec3f ) -> vec2f {

	let q = n.xy / ( abs( n.x ) + abs( n.y ) + abs( n.z ) );
	let u = select( ( 1.0 - abs( q.yx ) ) * select( vec2f( - 1.0 ), vec2f( 1.0 ), q >= vec2f( 0.0 ) ), q, n.z >= 0.0 );
	return 0.5 * u + 0.5;

}

fn bright_at( n: vec3f, below: bool ) -> vec3f {

	let m = f32( textureDimensions( bright ).y );
	let u = clamp( folded( n ) * m, vec2f( 0.5 ), vec2f( m - 0.5 ) );
	return textureSampleLevel( bright, smooth_round, vec2f( u.x + select( 0.0, m, below ), u.y ) / vec2f( 2.0 * m, m ), 0.0 ).rgb;

}

fn from_sky( n: vec3f ) -> vec3f { return bright_at( n, false ); }
fn from_sea( n: vec3f ) -> vec3f { return bright_at( n, true ); }
