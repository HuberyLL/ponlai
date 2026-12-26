// needs: frame.wgsl, air.wgsl, and the bindings `dome`, the clouds from below ( Clouds.ts ), `sky`, the sky as the eye sees it, `around`, its light, and `smoothly`
// What the sky gives: its light on a face, how bright it is along a way, and what is left of light that has come far.

fn skyLight( n: vec3f ) -> vec3f {

	// ( the nine numbers folded with the cosine )
	return max( vec3f( 0 ), around[ 0 ].rgb * 0.886227 + 1.023328 * ( around[ 1 ].rgb * n.y + around[ 2 ].rgb * n.z + around[ 3 ].rgb * n.x )
		+ 0.858086 * ( around[ 4 ].rgb * n.x * n.y + around[ 5 ].rgb * n.y * n.z + around[ 7 ].rgb * n.x * n.z ) + around[ 6 ].rgb * ( 0.743125 * n.z * n.z - 0.247708 ) + 0.429043 * around[ 8 ].rgb * ( n.x * n.x - n.y * n.y ) );

}

fn clearSky( way: vec3f ) -> vec3f { return textureSampleLevel( sky, smoothly, skyAt( way, frame.sun.xyz, GROUND + max( 0.002, frame.eye.y / 1000 ) ), 0 ).rgb; }
/** with the clouds, as something that is not quite smooth mirrors it */
fn bright( way: vec3f ) -> vec3f {

	let up = vec3f( way.x, max( way.y, 0.004 ), way.z );
	let p = up.xz / ( abs( up.x ) + up.y + abs( up.z ) );
	let c = textureSampleLevel( dome, smoothly, vec2f( p.x + p.y, p.x - p.y ) * 0.5 + 0.5, 0 );
	return clearSky( way ) * c.a + c.rgb;

}

/** what is left of light that comes so far through the air */
fn cleared( start: vec3f, way: vec3f, far: f32 ) -> vec3f {

	let d = far / 1000;
	let y = max( 0.0, start.y ) / 1000;
	let e = way.y * d;
	let thin = vec2f( 1.0 / 8.0, 1.0 / 1.2 );
	let q = e * thin;
	let sum = exp( -y * thin ) * select( ( 1 - exp( -q ) ) / q, vec2f( 1 ) - q / 2, abs( q ) < vec2f( 1e-3 ) ) * d;
	return exp( -( BLUE * sum.x + ( DUST + DUST_TAKES ) * frame.world.y * sum.y ) );

}

/** the froxels' third way: 0 at the eye, 1 as far as they reach */
fn slice( far: f32 ) -> f32 { return log2( 1 + far / 12.0 ) / log2( 1 + 12000 / 12.0 ); }
