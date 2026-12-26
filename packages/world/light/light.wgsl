// needs: frame.wgsl, air.wgsl, shadows.wgsl
// Puts the light together: what the sun, the sky and the ground beside it give each place that is seen, and what the
// air between takes of that and adds. Where nothing is, the sky itself.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var colours: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 5 ) var through: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var sky: texture_2d<f32>;
@group( 0 ) @binding( 7 ) var<storage, read> around: array<vec4f, 10>;
@group( 0 ) @binding( 8 ) var lit: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 12 ) var hollows: texture_2d<f32>;               // how much of the sky a place sees past what is near it, and the way that is open
@group( 0 ) @binding( 13 ) var fog: texture_3d<f32>;
@group( 0 ) @binding( 14 ) var maps: texture_2d<f32>;                  // the world from above: how open to the sky, how deep in the wood, how wet
@group( 0 ) @binding( 15 ) var repeating: sampler;

fn skyLight( n: vec3f ) -> vec3f {

	// ( the nine numbers folded with the cosine )
	return max( vec3f( 0 ), around[ 0 ].rgb * 0.886227 + 1.023328 * ( around[ 1 ].rgb * n.y + around[ 2 ].rgb * n.z + around[ 3 ].rgb * n.x )
		+ 0.858086 * ( around[ 4 ].rgb * n.x * n.y + around[ 5 ].rgb * n.y * n.z + around[ 7 ].rgb * n.x * n.z ) + around[ 6 ].rgb * ( 0.743125 * n.z * n.z - 0.247708 ) + 0.429043 * around[ 8 ].rgb * ( n.x * n.x - n.y * n.y ) );

}

fn fresnel( c: f32, f0: f32 ) -> f32 { return f0 + ( 1 - f0 ) * pow( 1 - c, 5.0 ); }
/** light that is thrown back, without its colour ( GGX, Smith's shadowing by Hammon 2017 ) */
fn shine( n: vec3f, v: vec3f, l: vec3f, rough: f32, f0: f32 ) -> f32 {

	let h = normalize( v + l );
	let a = max( 0.002, rough * rough );
	let nh = max( dot( n, h ), 0.0 );
	let nl = max( dot( n, l ), 0.0 );
	let nv = max( dot( n, v ), 1e-3 );
	let d = nh * nh * ( a * a - 1 ) + 1;
	return min( 40.0, a * a / ( PI * d * d ) * 0.5 / mix( 2 * nl * nv, nl + nv, a ) * fresnel( max( dot( v, h ), 0.0 ), f0 ) ) * nl;

}

fn bright( way: vec3f ) -> vec3f { return textureSampleLevel( sky, smoothly, skyAt( way, frame.sun.xyz, GROUND + max( 0.002, frame.eye.y / 1000 ) ), 0 ).rgb; }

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

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	let depth = textureLoad( depths, at.xy, 0 );
	let way = wayOf( &frame, uv );
	let turn = woven( vec2f( at.xy ), frame.lens.z );
	if ( depth == 0 ) {

		var c = bright( way );
		let r = GROUND + max( 0.002, frame.eye.y / 1000 );
		// the sun's face, darker at its rim
		let off = acos( clamp( dot( way, frame.sun.xyz ), -1.0, 1.0 ) ) / frame.sun.w;
		if ( off < 1 ) { c += frame.sunlight.rgb * textureSampleLevel( through, smoothly, throughAt( r, way.y ), 0 ).rgb / ( PI * frame.sun.w * frame.sun.w ) * min( 1.0, 0.02 ) * pow( 1 - off * off, 0.3 ); }
		textureStore( lit, at.xy, vec4f( c, 1 ) );
		return;

	}
	let p = placeOf( &frame, uv, depth );
	let far = distance( p, frame.eye.xyz );
	let kept = textureLoad( colours, at.xy, 0 );
	let more = textureLoad( facing, at.xy, 0 );
	let colour = kept.rgb * kept.rgb;
	let n = round8( more.xy );
	let v = -way;
	let sun = frame.sun.xyz;
	let map = textureSampleLevel( maps, smoothly, p.xz / ( 2 * frame.world.x ) + 0.5, 0 );
	let hollow = textureSampleLevel( hollows, smoothly, uv, 0 );
	let shade = sunAt( p, n, turn );
	let sunny = around[ 9 ].rgb * shade;
	let leaf = more.w;
	let nl = dot( n, sun );

	// what little of it is open: hollows of the surface, what stands near, what the land hides; light goes on between bright walls ( Jimenez 2016 )
	let open = min( more.z, hollow.r ) * mix( 1.0, map.r, 0.85 );
	let much = max( vec3f( open ), ( ( open * ( 2.0404 * colour - 0.3324 ) + ( -4.7951 * colour + 0.6417 ) ) * open + ( 2.7552 * colour + 0.6903 ) ) * open );
	// the ground beside it, lit by the sun and the sky, lights what does not look up
	let ground = vec3f( 0.13, 0.12, 0.075 );
	let below = ground * ( around[ 9 ].rgb * max( 0.0, sun.y ) * mix( 0.35, 1.0, shade ) * 0.75 + skyLight( vec3f( 0, 1, 0 ) ) * map.r );
	let given = skyLight( n ) * much + below * ( 0.5 - 0.5 * n.y ) * mix( 0.4, 1.0, hollow.r );
	var c = colour * ( given + sunny * max( nl, 0.0 ) ) / PI * ( 1 - 0.04 );
	// through a leaf comes what it does not keep, yellower than what it throws back
	if ( leaf > 0 ) {

		let past = colour * vec3f( 1.25, 1.2, 0.55 ) * leaf;
		c += past * ( sunny * max( -nl, 0.0 ) + ( skyLight( -n ) * much + below * ( 0.5 + 0.5 * n.y ) ) * 0.8 ) / PI;

	}
	let f0 = 0.04;
	c += sunny * shine( n, v, sun, kept.a, f0 );
	let back = reflect( way, n );
	let rough = kept.a;
	c += bright( normalize( vec3f( back.x, abs( back.y ) + 0.02 + rough * 0.3, back.z ) ) ) * fresnel( max( dot( n, v ), 0.0 ), f0 ) * ( 1 - rough ) * ( 1 - rough * 0.5 ) * open;

	let air = textureSampleLevel( fog, smoothly, vec3f( uv, slice( far ) ), 0 );
	c = c * cleared( frame.eye.xyz, way, far ) * air.a + air.rgb;
	textureStore( lit, at.xy, vec4f( c, 1 ) );

}
