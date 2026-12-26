// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, lent.wgsl, lamps.wgsl, evenly.wgsl
// The mist, or vapour that drifts, lit by fires and lamps, or by what glows: a halo round each, and dark
// streaks behind what stands before it.
//
// The mist right beside a lamp gets by far the most light, and turns it mostly onward. So the spots asked
// along a pixel's ray lie as close as the light that comes from there: even steps of the angle at which the
// lamp sees them (Kulla and Fajardo, Importance Sampling Techniques for Path Tracing in Participating Media,
// 2012), weighed by how much of its light the mist turns by that angle. What is left to ask is what stands
// between: each asks a little of that, and those round it lend it the rest (halolent.wgsl).
//
// A halo has no fine lines of its own, so one pixel in two by two finds it, and the others take it from those that see as far.

/** `turn`: which frame of a picture it is; `turning`: how much light goes to the eye from all angles up to one, and how much more up to the next, in steps of the tangent of
 * half the angle: from a quarter turn before the lamp to one behind it that goes from - 1 to 1, and takes no more than a root to find. */
struct Halo { turn: u32, turning: array<vec4f, 64> }

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> halo: Halo;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 3 ) var told: texture_storage_2d<rgba16float, write>;     // one for two by two pixels: what comes to the eye, over what would, nothing standing between; w: how much that is

/** What the wind moves counts as at rest here (lamps.wgsl). */
fn blownAt( q: vec3f ) -> vec3f { return vec3f( 0 ); }

const WAYS = 2u;
const STEPS = 64.0;

/** All that comes from angles below this one; `half`: the tangent of half of it. */
fn turnedUpTo( half: f32 ) -> f32 {

	let q = clamp( ( half * 0.5 + 0.5 ) * STEPS, 0, STEPS - 0.001 );
	let step = halo.turning[ u32( q ) ];
	return step.x + step.y * fract( q );

}

/** The angle up to which so much comes, by the tangent of half of it. */
fn angleOf( much: f32 ) -> f32 {

	var low = 0u;
	for ( var half = u32( STEPS ) / 2; half > 0; half /= 2 ) { if ( halo.turning[ low + half ].x <= much ) { low += half; } }
	let step = halo.turning[ low ];
	return ( f32( low ) + clamp( ( much - step.x ) / max( step.y, 1e-9 ), 0, 1 ) ) / STEPS * 2 - 1;

}

/** A lamp as a ray passes it: how far along the ray it is nearest and how near, and what comes from all angles before the first and the last mist. */
struct Passing { at: f32, near: f32, first: f32, last: f32 }

fn passing( i: u32, d: vec3f, span: vec2f ) -> Passing {

	let v = lampAt( i ) - eye.at.xyz;
	let at = dot( v, d );
	let near = max( length( v - d * at ), lampWide( i ) );
	let ends = span - at;
	let half = ends / ( near + sqrt( near * near + ends * ends ) );
	return Passing( at, near, turnedUpTo( half.x ), turnedUpTo( half.y ) );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( told ) ) ) { return; }
	let out = haloesOn( min( id.xy * 2 + 1, textureDimensions( depth ) - 1 ), id.xy );
	textureStore( told, id.xy, out );

}

/** `at`: which of those that are asked it is. */
fn haloesOn( pixel: vec2u, at: vec2u ) -> vec4f {

	if ( mist.thick == 0 ) { return vec4f( 0 ); }
	let ray = rayOf( eye, pixel );
	let d = normalize( ray );
	let chance = chances( vec3u( at, 11 ), halo.turn );
	let begins = evenIn( at, chance.x );
	let span = hangsFrom( eye, d, length( ray ) * eye.at.w / max( textureLoad( depth, pixel, 0 ), 1e-9 ), chance.y );
	if ( span.x >= span.y ) { return vec4f( 0 ); }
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
	if ( whole <= 0 ) { return vec4f( 0 ); }
	var light = vec3f( 0 );
	var k = 0u;
	var before = 0.0;
	for ( var j = 0u; j < WAYS; j ++ ) {

		let upTo = ( f32( j ) + begins ) / f32( WAYS ) * whole;
		while ( k + 1 < many && before + parts[ k ] <= upTo ) {

			before += parts[ k ];
			k ++;

		}
		if ( parts[ k ] <= 0 ) { continue; }
		let i = lampNth( list.x + k );
		let by = passing( i, d, span );
		// (where in a lamp's part the step falls says where along the ray: one row of steps for both)
		let half = angleOf( mix( by.first, by.last, clamp( ( upTo - before ) / parts[ k ], 0, 1 ) ) );
		let t = clamp( by.at + by.near * 2 * half / max( 1 - half * half, 1e-6 ), span.x, span.y );
		let p = eye.at.xyz + d * t;
		let there = hangsAt( p, t, span );
		if ( there <= 0 ) { continue; }
		let v = p - lampAt( i );
		let far = max( length( v ), 1e-3 );
		let spot = chances( vec3u( at, 12 ), halo.turn * WAYS + j );
		let shake = chances( vec3u( at, 13 ), halo.turn * WAYS + j );
		light += lampSends( i ) * ( lampAlong( i, v / far ) / brightness( lampSends( i ) ) * leftAfter( far ) * there * lampOpen( i, p, vec3f( 0 ), vec4f( 0 ), false, spot.xy, shake ) );

	}
	return vec4f( light * hangsWhite() / f32( WAYS ), whole );

}
