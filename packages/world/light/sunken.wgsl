// needs: frame.wgsl, `SINKS` and `UNDER` ( water/Liquids.ts ), liquids.wgsl, sea.wgsl, shallows.wgsl
// What of the lamp's light comes down through the water to each pixel that shows what lies under it, and how deep that is: the same for
// the light round the eye and for that of what lies far off.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 2 ) var fronts: texture_depth_2d;               // how deep the picture is with the water before it
@group( 0 ) @binding( 4 ) var faces: texture_2d<f32>;                   // that water's face ( water/surface.wgsl )
@group( 0 ) @binding( 3 ) var sunken: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 12 ) var<storage, read_write> nearest: array<atomic<u32>, 2>;       // how near the nearest water in sight lies, over the ground, and the nearest of all that the light round the eye lights: 1e6 over its metres ( Told.ts )

/** how the moving water leans at a place counted in a window's cells, whose rows go north */
fn leansIn( q: vec2f, k: i32 ) -> vec2f {

	let e = clamp( vec2i( floor( q ) ), vec2i( 0 ), vec2i( i32( shallows.side.x ) - 2 ) );
	let f = q - floor( q );
	return mix( mix( textureLoad( leans, e, k, 0 ).xy, textureLoad( leans, e + vec2i( 1, 0 ), k, 0 ).xy, f.x ), mix( textureLoad( leans, e + vec2i( 0, 1 ), k, 0 ).xy, textureLoad( leans, e + vec2i( 1, 1 ), k, 0 ).xy, f.x ), f.y );

}
/** The sun's light on the ground under waves: gathered where they are lenses, spread where they are not. */
fn netted( at: vec2f, deep: f32 ) -> f32 {

	// ( so deep it is even again )
	if ( deep < 0.02 || deep >= 14 ) { return 1; }
	let d = min( deep, 9.0 ) * 0.25;
	let e = 0.05 + 0.03 * deep;
	var j = vec4f( 0 );
	let whole = wavesAt( at );
	for ( var k = 2; k < 5; k ++ ) {

		let own = 1 / tides.tiles[ k ].x;
		let lod = log2( max( 1.0, ( e + 0.012 * deep * deep ) * own * 512 ) );
		let a = -tides.tiles[ k ].y;
		let w = whole * leftOf( k, deep );
		j += w * vec4f( textureSampleLevel( slopes, again, turnedBy( at + vec2f( e, 0 ), a ) * own, k, lod ).xy - textureSampleLevel( slopes, again, turnedBy( at - vec2f( e, 0 ), a ) * own, k, lod ).xy,
			textureSampleLevel( slopes, again, turnedBy( at + vec2f( 0, e ), a ) * own, k, lod ).xy - textureSampleLevel( slopes, again, turnedBy( at - vec2f( 0, e ), a ) * own, k, lod ).xy ) / ( 2 * e );

	}
	// ( and near the eye the water's own waves, which stand steep where it is shallow )
	if ( deep < 6 ) {

		let shares = sharesOf( at );
		for ( var k = 0; k < i32( shallows.side.y ); k ++ ) {

			if ( shares[ k ] <= 0 ) { continue; }
			let w = shallows.place[ k ];
			let q = ( vec2f( at.x, -at.y ) - w.xy ) / w.z - 0.5;
			j += shares[ k ] * vec4f( leansIn( q + vec2f( 1, 0 ), k ) - leansIn( q - vec2f( 1, 0 ), k ), leansIn( q - vec2f( 0, 1 ), k ) - leansIn( q + vec2f( 0, 1 ), k ) ) / ( 2 * w.z );

		}

	}
	let det = ( 1 - d * -j.x ) * ( 1 - d * -j.w ) - d * d * j.y * j.z;
	return mix( 1.0, min( 5.0, 1 / max( abs( det ), 0.12 ) ), 0.8 * smoothstep( 0.02, 0.3, deep ) * smoothstep( 14.0, 5.0, deep ) );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	let depth = textureLoad( depths, at.xy, 0 );
	let front = textureLoad( fronts, at.xy, 0 );
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	// ( one pixel in sixteen tells it for all )
	let tells = all( ( at.xy & vec2u( 3 ) ) == vec2u( 0 ) );
	let near = u32( 1e6 / max( distance( placeOf( &frame, uv, front ), frame.eye.xyz ), 1.0 ) );
	if ( front <= depth ) {

		if ( tells && front > 0 ) { atomicMax( &nearest[ 1 ], near ); }
		return;

	}
	if ( tells ) { atomicMax( &nearest[ 0 ], u32( 1e6 / max( distance( placeOf( &frame, uv, front ).xz, frame.eye.xz ), 1.0 ) ) ); }
	if ( depth == 0 ) { return; }
	let p = placeOf( &frame, uv, depth );
	let deep = max( 0.0, placeOf( &frame, uv, front ).y - p.y );
	let sun = frame.sun.xyz;
	let c = sqrt( 1 - ( 1 - sun.y * sun.y ) / 1.796 );
	let past = 0.02 + 0.98 * pow( 1 - max( sun.y, 0.0 ), 5.0 );
	let face = textureLoad( faces, at.xy, 0 );
	// ( behind what falls it is wet, and no deeper )
	if ( face.w >= 4.5 ) {

		if ( tells ) { atomicMax( &nearest[ 1 ], near ); }
		textureStore( sunken, at.xy, vec4f( 1, 1, 1, deepTold( 0, true ) ) );
		return;

	}
	let land = face.w >= 1.5;
	let takes = liquidRow( p.xz, land, 0 ).rgb;
	let told = deepTold( deep * dot( takes, vec3f( 1 ) ) / dot( takesUnder( select( 1.0, -1.0, land ) ), vec3f( 1 ) ), land );
	if ( tells && abs( told ) < SINKS ) { atomicMax( &nearest[ 1 ], near ); }
	textureStore( sunken, at.xy, vec4f( exp( -takes * deep / c ) * ( 1 - past ) * netted( p.xz - sun.xz / max( sun.y, 0.2 ) * deep * 0.6, deep ), told ) );

}
