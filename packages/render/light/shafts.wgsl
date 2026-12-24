// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, sun.wgsl, sky.wgsl, air.wgsl, probes.wgsl
// The mist between the eye and what it sees: along each pixel's ray, how much of the sun is seen
// from there and what the probes know of the rest. A shaft of light is nothing more than a gap.
//
// The nine terms of the light at a place, turned toward the eye, miss what is narrow: the sky round the
// sun, the bright one low down. What they miss is found from the sky itself and from how much of it is
// seen from there, which nine terms do tell. For each pixel the sky is gone through once, for either
// end of its way through the mist.

const STEPS = 96u;

struct March { frame: u32 }

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> how: March;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 3 ) var<storage, read_write> sum: array<vec4f>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) || mist.thick == 0 ) { return; }
	let ray = rayOf( eye, id.xy );
	let d = normalize( ray );
	let near = textureLoad( depth, id.xy, 0 );
	var end = length( ray ) * eye.at.w / max( near, 1e-9 );
	var start = 0.0;
	if ( eye.at.y > mist.top ) { start = select( end, ( mist.top - eye.at.y ) / d.y, d.y < 0 ); }
	else if ( d.y > 0 ) { end = min( end, ( mist.top - eye.at.y ) / d.y ); }
	end = min( end, start + mist.far );
	if ( start >= end ) { return; }
	// (each pixel's steps lie a little further than its neighbour's: Jimenez, Next Generation Post Processing, 2014)
	let shift = fract( 52.9829189 * fract( dot( vec2f( id.xy ), vec2f( 0.06711056, 0.00583715 ) ) ) + f32( how.frame ) * 0.618034 );
	let terms = termsOf( d );
	let sunward = turnedBy( dot( d, mist.toward ) );
	let bend = array<f32, 3>( 1, mist.ahead, mist.ahead * mist.ahead );
	let ends = array<vec3f, 2>( eye.at.xyz + d * start, eye.at.xyz + d * end );
	var missed: array<array<vec3f, 9>, 2>;
	for ( var i = 0u; i < skies.directions; i ++ ) {

		let toward = wides[ i ].toward.xyz;
		let its = termsOf( toward );
		let c = dot( d, toward );
		let known = ( bend[ 0 ] + 3 * bend[ 1 ] * c + bend[ 2 ] * ( 7.5 * c * c - 2.5 ) ) / ( 4 * PI );
		for ( var e = 0u; e < 2; e ++ ) {

			let way = wayFrom( ends[ e ], toward );
			let turned = wides[ i ].light.rgb * ( turnedAfter( c, way ) - leftAfter( way ) * known );
			for ( var k = 0u; k < 9; k ++ ) { missed[ e ][ k ] += turned * its[ k ]; }

		}

	}
	var light = vec3f( 0 );
	var clear = 1.0;
	for ( var i = 0u; i < STEPS && clear > 0.003; i ++ ) {

		// (short steps near by, where shafts look wide)
		let a = f32( i ) / f32( STEPS );
		let b = f32( i + 1 ) / f32( STEPS );
		let t0 = start + ( end - start ) * mix( a, a * a, 0.6 );
		let t1 = start + ( end - start ) * mix( b, b * b, 0.6 );
		let t = mix( t0, t1, shift );
		let p = eye.at.xyz + d * t;
		let along = ( t - start ) / ( end - start );
		let level = min( levelOf( p ), LEVELS - 1 );
		let free = max( freeAt( level, p ), 0.02 );
		let round = fieldAt( level, ALL, p );
		var even = vec3f( 0 );
		for ( var k = 0u; k < 9; k ++ ) { even += round[ k ].rgb * ( terms[ k ] * bend[ select( select( 2u, 1u, k < 4 ), 0u, k == 0 ) ] ) + mix( missed[ 0 ][ k ], missed[ 1 ][ k ], along ) * round[ k ].w; }
		let glowing = max( even / free, vec3f( 0 ) ) + mist.light * ( sunInAir( p ) * beamAt( p ) * sunward );
		let next = clear * exp( - mist.thick * ( t1 - t0 ) );
		light += glowing * ( clear - next );
		clear = next;

	}
	sum[ id.y * size.x + id.x ] += vec4f( light, 0 );

}
