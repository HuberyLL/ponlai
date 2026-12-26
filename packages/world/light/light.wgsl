// needs: frame.wgsl, air.wgsl, sky.wgsl, shadows.wgsl, sea.wgsl, spread.wgsl ( of the detail system )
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
@group( 0 ) @binding( 22 ) var dome: texture_2d<f32>;
@group( 0 ) @binding( 23 ) var clouds: texture_2d<f32>;                 // as they stand in this picture
@group( 0 ) @binding( 14 ) var maps: texture_2d<f32>;                  // the world from above: how open to the sky, how deep in the wood, how wet
@group( 0 ) @binding( 15 ) var fronts: texture_depth_2d;               // how deep the picture is with the water before it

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

/** The sun's light on the ground under waves: gathered where they are lenses, spread where they are not. */
fn netted( at: vec2f, deep: f32 ) -> f32 {

	if ( deep < 0.02 ) { return 1; }
	let d = min( deep, 9.0 ) * 0.25;
	let e = 0.05 + 0.03 * deep;
	var j = vec4f( 0 );
	for ( var k = 1; k < 4; k ++ ) {

		let own = 1 / tides.sizes[ k ];
		let lod = log2( max( 1.0, ( e + 0.012 * deep * deep ) * own * 256 ) );
		let a = -tides.turns[ k ];
		let w = leftOf( deep )[ k ];
		j += w * vec4f( textureSampleLevel( slopes, again, turnedBy( at + vec2f( e, 0 ), a ) * own, k, lod ).xy - textureSampleLevel( slopes, again, turnedBy( at - vec2f( e, 0 ), a ) * own, k, lod ).xy,
			textureSampleLevel( slopes, again, turnedBy( at + vec2f( 0, e ), a ) * own, k, lod ).xy - textureSampleLevel( slopes, again, turnedBy( at - vec2f( 0, e ), a ) * own, k, lod ).xy ) / ( 2 * e );

	}
	let det = ( 1 - d * -j.x ) * ( 1 - d * -j.w ) - d * d * j.y * j.z;
	return mix( 1.0, min( 5.0, 1 / max( abs( det ), 0.12 ) ), 0.8 * smoothstep( 0.02, 0.3, deep ) * smoothstep( 14.0, 5.0, deep ) );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	let depth = textureLoad( depths, at.xy, 0 );
	let way = wayOf( &frame, uv );
	let turn = woven( vec2f( at.xy ), frame.lens.z );
	if ( depth == 0 ) {

		var c = clearSky( way );
		let r = GROUND + max( 0.002, frame.eye.y / 1000 );
		// the sun's face, darker at its rim
		let off = acos( clamp( dot( way, frame.sun.xyz ), -1.0, 1.0 ) ) / frame.sun.w;
		if ( off < 1 ) { c += frame.sunlight.rgb * textureSampleLevel( through, smoothly, throughAt( r, way.y ), 0 ).rgb / ( PI * frame.sun.w * frame.sun.w ) * min( 1.0, 0.02 ) * pow( 1 - off * off, 0.3 ); }
		let cloud = textureSampleLevel( clouds, smoothly, uv, 0 );
		textureStore( lit, at.xy, vec4f( c * cloud.a + cloud.rgb, 1 ) );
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
	var sunny = around[ 9 ].rgb * shade;
	// under water the light has come through some of it, and its waves have gathered it into lines
	let front = textureLoad( fronts, at.xy, 0 );
	let sunk = front > depth;
	var left = vec3f( 1 );
	if ( sunk ) {

		let deep = max( 0.0, placeOf( &frame, uv, front ).y - p.y );
		let c = sqrt( 1 - ( 1 - sun.y * sun.y ) / 1.796 );
		left = exp( -vec3f( 0.36, 0.068, 0.043 ) * deep * 1.15 );
		sunny *= exp( -vec3f( 0.36, 0.068, 0.043 ) * deep / c ) * ( 1 - fresnel( max( sun.y, 0.0 ), 0.02 ) ) * netted( p.xz - sun.xz / max( sun.y, 0.2 ) * deep * 0.6, deep );

	}
	let leaf = throughOf( more.w );
	let agree = agreeOf( more.w );
	// ( a stand-in for many leaves faces many ways )
	let nl = select( max( dot( n, sun ), 0.0 ), litSolid( n, agree, v, sun ), agree < 1 );
	let nb = select( max( -dot( n, sun ), 0.0 ), litSolid( -n, agree, v, sun ), agree < 1 );

	// what little of it is open: hollows of the surface, what stands near, what the land hides; light goes on between bright walls ( Jimenez 2016 )
	// ( under the trees the crowns keep most of the sky )
	let crowns = map.g * smoothstep( 13.0, 2.0, p.y - textureSampleLevel( grounds, smoothly, p.xz / ( 2 * frame.world.x ) + 0.5, 0 ).r );
	let open = min( more.z, hollow.r ) * mix( 1.0, map.r, 0.85 ) * ( 1 - 0.68 * crowns );
	let much = max( vec3f( open ), ( ( open * ( 2.0404 * colour - 0.3324 ) + ( -4.7951 * colour + 0.6417 ) ) * open + ( 2.7552 * colour + 0.6903 ) ) * open );
	// the ground beside it, lit by the sun and the sky, lights what does not look up
	let ground = vec3f( 0.13, 0.12, 0.075 );
	let below = ground * ( around[ 9 ].rgb * max( 0.0, sun.y ) * mix( 0.35 - 0.3 * crowns, 1.0, shade ) * 0.75 + skyLight( vec3f( 0, 1, 0 ) ) * map.r * ( 1 - 0.68 * crowns ) );
	let around_ = mix( ( skyLight( vec3f( 0, 1, 0 ) ) + skyLight( vec3f( 0, -1, 0 ) ) ) * 0.5, skyLight( n ), agree );
	let given = left * around_ * much + below * ( 0.5 - 0.5 * n.y ) * mix( 0.4, 1.0, hollow.r );
	var c = colour * ( given + sunny * nl ) / PI * ( 1 - 0.04 );
	// through a leaf comes what it does not keep, yellower than what it throws back
	if ( leaf > 0 ) {

		let past = colour * vec3f( 1.25, 1.2, 0.55 ) * leaf;
		c += past * ( sunny * nb + ( skyLight( -n ) * much + below * ( 0.5 + 0.5 * n.y ) ) * 0.8 ) / PI;

	}
	let f0 = 0.04;
	if ( sunk ) {

		// ( what the air takes and adds is added at the water's face )
		textureStore( lit, at.xy, vec4f( c, 1 ) );
		return;

	}
	c += sunny * shine( n, v, sun, kept.a, f0 );
	let back = reflect( way, n );
	let rough = kept.a;
	c += bright( normalize( vec3f( back.x, abs( back.y ) + 0.02 + rough * 0.3, back.z ) ) ) * fresnel( max( dot( n, v ), 0.0 ), f0 ) * ( 1 - rough ) * ( 1 - rough * 0.5 ) * open;

	let air = textureSampleLevel( fog, smoothly, vec3f( uv, slice( far ) ), 0 );
	c = c * cleared( frame.eye.xyz, way, far ) * air.a + air.rgb;
	textureStore( lit, at.xy, vec4f( c, 1 ) );

}
