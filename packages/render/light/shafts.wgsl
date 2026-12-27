// needs: common.wgsl, still.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, sun.wgsl, sky.wgsl, probes.wgsl, slices.wgsl
// The mist before the eye: how much of the sun is seen from there and what the probes know of the rest. A
// shaft of light is nothing more than a gap.
//
// What the mist sends is soft across the picture, so it is worked out for a block of cells before the eye,
// each a few pixels wide and longer the farther off it lies, and summed up along each column of them
// (Wronski, Volumetric Fog, 2014). A pixel then reads how much has come up to where its own ray ends
// (hazed.wgsl). No cell knows of the last picture: nothing trails behind what moves.
//
// The nine terms of the light at a place, turned toward the eye, miss what is narrow: the sky round the
// sun, the bright one low down. What they miss is found from the sky itself and from how much of it is
// seen from there, which nine terms do tell. For each column the sky is gone through once, for a few places
// along it.

struct March { frame: u32 }

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> how: March;
@group( 0 ) @binding( 2 ) var columns: texture_storage_3d<rgba16float, write>;

/** So many places along a column are asked what the nine terms miss, and in so many of a cell the sun is looked for. */
const KNOTS = 5u;
const LOOKS_IN = 4u;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( columns );
	if ( any( id.xy >= size.xy ) ) { return; }
	let d = normalize( rayAt( eye, ( vec2f( id.xy ) + 0.5 ) * WIDE_CELL ) );
	let span = spanSeen( eye, d, FOREVER );
	let long = min( span.y - span.x, longest() );
	let terms = termsOf( d );
	let bend = array<f32, 3>( 1, mist.ahead, mist.ahead * mist.ahead );
	var missed: array<array<vec3f, 9>, KNOTS>;
	var knots: array<vec3f, KNOTS>;
	for ( var e = 0u; e < KNOTS; e ++ ) { knots[ e ] = eye.at.xyz + d * ( span.x + min( metresAt( f32( e ) / f32( KNOTS - 1 ) ), long ) ); }
	for ( var i = 0u; i < skies.directions; i ++ ) {

		let toward = wides[ i ].toward.xyz;
		// (how much of the sky is seen is told by the terms of its half: volume.wgsl)
		let ways = termsOf( toward );
		var its: array<vec4f, 9>;
		for ( var k = 0u; k < 9; k ++ ) { its[ k ] = vec4f( ways[ k ] ); }
		onHalf( &its );
		let c = dot( d, toward );
		let known = ( bend[ 0 ] + 3 * bend[ 1 ] * c + bend[ 2 ] * ( 7.5 * c * c - 2.5 ) ) / ( 4 * PI );
		for ( var e = 0u; e < KNOTS; e ++ ) {

			let way = wayFrom( knots[ e ], toward );
			let turned = wides[ i ].light.rgb * ( turnedAfter( c, way ) - leftAfter( way ) * known );
			for ( var k = 0u; k < 9; k ++ ) { missed[ e ][ k ] += turned * its[ k ].x; }

		}

	}
	var light = vec3f( 0 );
	var clear = 1.0;
	for ( var z = 0u; z < size.z; z ++ ) {

		let t0 = metresAt( f32( z ) / f32( size.z ) );
		let t1 = min( metresAt( f32( z + 1 ) / f32( size.z ) ), long );
		if ( t0 < t1 && clear > 0.003 ) {

			let p = eye.at.xyz + d * ( span.x + ( t0 + t1 ) / 2 );
			let level = min( levelOf( p ), LEVELS - 1 );
			let free = max( freeAt( level, p ), 0.02 );
			let round = fieldAt( level, ALL, p, free );
			let at = ( f32( z ) + 0.5 ) / f32( size.z ) * f32( KNOTS - 1 );
			let a = min( u32( at ), KNOTS - 2 );
			var even = vec3f( 0 );
			for ( var k = 0u; k < 9; k ++ ) { even += round[ k ].rgb * ( terms[ k ] * bend[ select( select( 2u, 1u, k < 4 ), 0u, k == 0 ) ] ) + mix( missed[ a ][ k ], missed[ a + 1 ][ k ], at - f32( a ) ) * round[ k ].w; }
			var beams = vec3f( 0 );
			for ( var n = 0u; n < LOOKS_IN; n ++ ) {

				// (spread through the cell, elsewhere in each frame of a picture)
				let q = fract( vec3f( ( f32( n ) + 0.5 ) / f32( LOOKS_IN ), f32( n ) * 0.5 + 0.125 + f32( n / 2 ) * 0.25, f32( n ) * 0.25 + 0.375 ) + f32( how.frame ) * vec3f( 0.8191725, 0.6710436, 0.5497005 ) );
				let toward = normalize( rayAt( eye, ( vec2f( id.xy ) + q.yz ) * WIDE_CELL ) );
				beams += beamTurned( eye.at.xyz + toward * ( span.x + mix( t0, t1, q.x ) ), toward, how.frame * 11 + id.x * 5 + id.y * 3 + z * LOOKS_IN + n );

			}
			let glowing = max( even / free, vec3f( 0 ) ) + mist.light * beams / f32( LOOKS_IN );
			let next = clear * exp( - mist.thick * ( t1 - t0 ) );
			light += glowing * ( clear - next );
			clear = next;

		}
		textureStore( columns, vec3u( id.xy, z ), vec4f( light, 0 ) );

	}

}
