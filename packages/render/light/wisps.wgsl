// needs: common.wgsl, still.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, sun.wgsl, probes.wgsl, vapour.wgsl
// Vapour that drifts, thick here and thin there, lit by the sun and the sky: low mist, smoke. It is laid
// over a frame's things before the even mist is; the light of fires and lamps on it is added next
// (haloes.wgsl). It shades itself where it is thick, but nothing else.
struct March { frame: u32 }

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> how: March;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 3 ) var<storage, read_write> sum: array<vec4f>;

const STEPS = 32u;
/** Whether each pixel of each frame asks at places of its own, for one that takes the mean of many frames. One that follows what it sees from frame to frame would take the grain for something that moves. */
override SHAKES = true;
/** At how many places along the way the light from everywhere is asked: it changes slowly. */
const ASKED = 4u;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let ray = rayOf( eye, id.xy );
	let d = normalize( ray );
	let metres = length( ray ) * eye.at.w / max( textureLoad( depth, id.xy, 0 ), 1e-9 );
	let span = vapourSpan( eye.at.xyz, d, metres );
	if ( span.x >= span.y ) { return; }
	let lot = fract( 52.9829189 * fract( dot( vec2f( id.xy ), vec2f( 0.06711056, 0.00583715 ) ) ) + f32( how.frame ) * 0.618034 );
	let shift = select( 0.5, lot, SHAKES );
	let turn = u32( lot * 64 );
	let terms = termsOf( d );
	let begins = spanSeen( eye, d, metres ).x;
	let long = span.y - span.x;
	var even: array<vec3f, ASKED>;
	var asked = false;
	var light = vec3f( 0 );
	var clear = 1.0;
	for ( var i = 0u; i < STEPS && clear > 0.003; i ++ ) {

		// (short steps near by, as in shafts.wgsl)
		let a = f32( i ) / f32( STEPS );
		let b = f32( i + 1 ) / f32( STEPS );
		let from_ = mix( a, a * a, 0.6 );
		let to = mix( b, b * b, 0.6 );
		let along = mix( from_, to, shift );
		let t = span.x + long * along;
		let p = eye.at.xyz + d * t;
		let thick = vapourAt( p );
		if ( thick <= 0 ) { continue; }
		if ( ! asked ) {

			for ( var n = 0u; n < ASKED; n ++ ) { even[ n ] = evenly( eye.at.xyz + d * ( span.x + long * f32( n ) / f32( ASKED - 1 ) ), terms ); }
			asked = true;

		}
		let q = along * f32( ASKED - 1 );
		let k = min( u32( q ), ASKED - 2 );
		let deep = vapourBefore( p );
		var beam = mist.light;
		if ( vapourAhead() < 0 ) { beam *= beamTurned( p, d, turn + i * 7 ); }
		else { beam *= beamReaching( p, turn + i * 7 ) * passedOn( deep.x, dot( d, mist.toward ) ); }
		let glowing = ( mix( even[ k ], even[ k + 1 ], q - f32( k ) ) * ( 0.25 * exp( - 0.12 * deep.y ) + 0.75 * exp( - 0.6 * deep.y ) ) + beam ) * vapourWhite() + vapourShines( p );
		let next = clear * exp( - thick * long * ( to - from_ ) );
		light += glowing * ( ( clear - next ) * exp( - mist.thick * max( t - begins, 0 ) ) );
		clear = next;

	}
	let k = id.y * size.x + id.x;
	sum[ k ] = vec4f( sum[ k ].rgb * clear + light, sum[ k ].w );

}

/** How much of the sun's light goes on toward the eye from a place that lies so deep in it. What has been turned aside before is not lost: it comes
 * on from more and more sides and is swallowed less (after Wrenninge, Kulla and Lundqvist, Oz: The Great and Volumetric, 2013). */
fn passedOn( deep: f32, c: f32 ) -> f32 {

	let ahead = vapourAhead();
	let straight = exp( - deep );
	var sum = straight * turnedBy( c, ahead );
	var part = 1.0;
	var less = 1.0;
	var g = ahead;
	for ( var i = 0; i < 3; i ++ ) {

		part *= 0.6;
		less *= 0.3;
		g *= 0.5;
		sum += part * ( exp( - less * deep ) - straight ) * turnedBy( c, g );

	}
	return sum;

}

/** What it sends on of the light from everywhere, as the mist does. */
fn evenly( p: vec3f, terms: array<f32, 9> ) -> vec3f {

	let level = min( levelOf( p ), widest() );
	let free = max( freeAt( level, p ), 0.02 );
	let field = fieldAt( level, ALL, p, free );
	var even = vec3f( 0 );
	for ( var k = 0u; k < 9; k ++ ) { even += field[ k ].rgb * ( terms[ k ] * select( select( mist.ahead * mist.ahead, mist.ahead, k < 4 ), 1, k == 0 ) ); }
	return max( even / free, vec3f( 0 ) );

}
