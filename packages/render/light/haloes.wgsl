// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, lamps.wgsl, evenly.wgsl
// The mist, or vapour that drifts, lit by fires and lamps, or by what glows: a halo round each, and dark
// streaks behind what stands before it.
//
// The mist right beside a lamp gets by far the most light, and turns it mostly onward. So the spots asked
// along a pixel's ray lie as close as the light that comes from there: even steps of the angle at which the
// lamp sees them (Kulla and Fajardo, Importance Sampling Techniques for Path Tracing in Participating Media,
// 2012), weighed by how much of its light the mist turns by that angle. What is left to ask is what stands
// between.

struct Halo { turn: u32, turning: array<vec4f, 17> }     // which frame of a picture it is; how much light goes to the eye from all angles up to one, in 64 steps

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> halo: Halo;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 3 ) var<storage, read_write> sum: array<vec4f>;

const WAYS = 8u;
const ANGLES = 64.0;

fn stepOf( i: u32 ) -> f32 { return halo.turning[ i / 4 ][ i % 4 ]; }

/** All that comes from angles below this one. */
fn turnedUpTo( angle: f32 ) -> f32 {

	let q = clamp( ( angle / PI + 0.5 ) * ANGLES, 0, ANGLES - 0.001 );
	return mix( stepOf( u32( q ) ), stepOf( u32( q ) + 1 ), fract( q ) );

}

/** The angle up to which so much comes. */
fn angleOf( much: f32 ) -> f32 {

	var low = 0u;
	for ( var half = u32( ANGLES ) / 2; half > 0; half /= 2 ) { if ( stepOf( low + half ) <= much ) { low += half; } }
	let a = stepOf( low );
	return ( ( f32( low ) + clamp( ( much - a ) / max( stepOf( low + 1 ) - a, 1e-9 ), 0, 1 ) ) / ANGLES - 0.5 ) * PI;

}

/** A lamp as a ray passes it: how far along the ray it is nearest and how near, and what comes from all angles before the first and the last mist. */
struct Passing { at: f32, near: f32, first: f32, last: f32 }

fn passing( i: u32, d: vec3f, span: vec2f ) -> Passing {

	let v = lampAt( i ) - eye.at.xyz;
	let at = dot( v, d );
	let near = max( length( v - d * at ), lampWide( i ) );
	return Passing( at, near, turnedUpTo( atan( ( span.x - at ) / near ) ), turnedUpTo( atan( ( span.y - at ) / near ) ) );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) || mist.thick == 0 ) { return; }
	let ray = rayOf( eye, id.xy );
	let d = normalize( ray );
	let begins = chances( vec3u( id.xy, 11 ), halo.turn );
	let span = hangsFrom( eye, d, length( ray ) * eye.at.w / max( textureLoad( depth, id.xy, 0 ), 1e-9 ), begins.y );
	if ( span.x >= span.y ) { return; }
	let list = lampsAlong();
	let many = min( list.y, LAMPS );
	var parts: array<f32, LAMPS>;
	var whole = 0.0;
	for ( var k = 0u; k < many; k ++ ) {

		let i = lampNth( list.x + k );
		let by = passing( i, d, span );
		parts[ k ] = brightness( lampSends( i ) ) * ( by.last - by.first ) / by.near;
		whole += parts[ k ];

	}
	if ( whole <= 0 ) { return; }
	var light = vec3f( 0 );
	var k = 0u;
	var before = 0.0;
	for ( var j = 0u; j < WAYS; j ++ ) {

		let at = ( f32( j ) + begins.x ) / f32( WAYS ) * whole;
		while ( k + 1 < many && before + parts[ k ] <= at ) {

			before += parts[ k ];
			k ++;

		}
		if ( parts[ k ] <= 0 ) { continue; }
		let i = lampNth( list.x + k );
		let by = passing( i, d, span );
		// (where in a lamp's part the step falls says where along the ray: one row of steps for both)
		let t = clamp( by.at + by.near * tan( angleOf( mix( by.first, by.last, clamp( ( at - before ) / parts[ k ], 0, 1 ) ) ) ), span.x, span.y );
		let p = eye.at.xyz + d * t;
		let there = hangsAt( p, t, span );
		if ( there <= 0 ) { continue; }
		let v = p - lampAt( i );
		let far = max( length( v ), 1e-3 );
		let spot = chances( vec3u( id.xy, 12 ), halo.turn * WAYS + j );
		let shake = chances( vec3u( id.xy, 13 ), halo.turn * WAYS + j );
		light += lampSends( i ) * ( lampAlong( i, v / far ) / brightness( lampSends( i ) ) * leftAfter( far ) * there * lampOpen( i, p, vec4f( 0 ), false, spot.xy, shake ) );

	}
	sum[ id.y * size.x + id.x ] += vec4f( light * hangsWhite() * ( whole / f32( WAYS ) ), 0 );

}
