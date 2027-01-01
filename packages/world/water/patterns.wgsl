// The patterns that liquids are drawn with ( Liquids.ts ), as one square that repeats, worked out once: r something stirred into something else,
// g plates with cracks between them, b the net that light makes under waves, a stars. The first two are ranks: as much of the square lies
// under a number as that number says.
@group( 0 ) @binding( 0 ) var made: texture_storage_2d<rgba8unorm, write>;
@group( 0 ) @binding( 1 ) var large: texture_2d<f32>;
const TAU = 6.2831853;

fn lot( p: vec2i, n: i32, k: i32 ) -> vec2f {

	let q = ( p % n + n ) % n;
	var h = bitcast<u32>( q.x * 73856093 ) ^ bitcast<u32>( q.y * 19349663 ) ^ bitcast<u32>( k * 83492791 );
	h = ( h ^ ( h >> 15 ) ) * 2246822519u;
	h = ( h ^ ( h >> 13 ) ) * 3266489917u;
	h = h ^ ( h >> 16 );
	return vec2f( f32( h & 0xffff ), f32( h >> 16 ) ) / 65535;

}
/** Smooth noise, -1 to 1 about, that repeats after n cells ( Perlin ). */
fn wave( p: vec2f, n: i32, k: i32 ) -> f32 {

	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let u = f * f * f * ( f * ( f * 6 - 15 ) + 10 );
	var c = array<f32, 4>();
	for ( var q = 0; q < 4; q ++ ) {

		let o = vec2i( q & 1, q >> 1 );
		let a = TAU * lot( i + o, n, k ).x;
		c[ q ] = dot( vec2f( cos( a ), sin( a ) ), f - vec2f( o ) );

	}
	return 1.4 * mix( mix( c[ 0 ], c[ 1 ], u.x ), mix( c[ 2 ], c[ 3 ], u.x ), u.y );

}
fn waves( at: vec2f, n: i32, octaves: i32, k: i32 ) -> f32 {

	var sum = 0.0;
	var much = 1.0;
	var m = n;
	for ( var o = 0; o < octaves; o ++ ) { sum += much * wave( at * f32( m ), m, k + o ); much *= 0.5; m *= 2; }
	return sum;

}
/** the share of a bell curve that lies under so many of its widths */
fn ranked( x: f32 ) -> f32 { return 0.5 + 0.5 * tanh( clamp( x, -8.0, 8.0 ) * 0.88 ); }

/** How far a place lies from the cracks between the plates round it, in plates, and which is nearest ( Worley 1996; the distance to the edge itself, so all cracks are as wide ). */
fn plates( p: vec2f, n: i32, k: i32 ) -> f32 {

	let i = vec2i( floor( p ) );
	var near = vec2f( 0 );
	var least = 9.0;
	for ( var v = -1; v <= 1; v ++ ) { for ( var u = -1; u <= 1; u ++ ) {

		let d = vec2f( i + vec2i( u, v ) ) + 0.12 + 0.76 * lot( i + vec2i( u, v ), n, k ) - p;
		if ( dot( d, d ) < least ) { least = dot( d, d ); near = d; }

	} }
	var edge = 9.0;
	for ( var v = -2; v <= 2; v ++ ) { for ( var u = -2; u <= 2; u ++ ) {

		let d = vec2f( i + vec2i( u, v ) ) + 0.12 + 0.76 * lot( i + vec2i( u, v ), n, k ) - p;
		let across = d - near;
		if ( dot( across, across ) > 1e-5 ) { edge = min( edge, dot( 0.5 * ( near + d ), normalize( across ) ) ); }

	} }
	return edge;

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let n = vec2f( textureDimensions( made ) );
	let at = ( vec2f( id.xy ) + 0.5 ) / n;

	// ---- stirred: noise that is pushed about by noise, and that once more ( Quilez, domain warping )
	let a = vec2f( waves( at, 3, 3, 11 ), waves( at, 3, 3, 21 ) );
	let b = vec2f( waves( at + 0.075 * a, 5, 3, 31 ), waves( at + 0.075 * a, 5, 3, 41 ) );
	let stirred = ranked( waves( at + 0.07 * b + 0.05 * a, 4, 5, 51 ) / 0.42 );

	// ---- plates: large ones, each cracked once more, and none of their edges straight
	let bent = at + 0.011 * vec2f( waves( at, 12, 4, 61 ), waves( at, 12, 4, 71 ) );
	let first = plates( bent * 8, 8, 81 );
	let second = plates( bent * 21 + 0.3, 21, 82 );
	let cracked = clamp( 1 - exp( -5.2 * min( first, 0.09 + 0.9 * second ) ), 0.0, 1.0 );

	// ---- the net of light: where waves that go many ways throw it together
	let p = at * TAU * 2;
	var i = p;
	var light = 1.0;
	for ( var k = 0; k < 5; k ++ ) {

		let t = 23.7 * ( 1 - 3.5 / f32( k + 1 ) );
		i = p + vec2f( cos( t - i.x ) + sin( t + i.y ), sin( t - i.y ) + cos( t + i.x ) );
		light += 1 / length( vec2f( 1 / sin( i.x + t ), 1 / cos( i.y + t ) ) ) / ( 0.005 * 244 );

	}
	light = clamp( pow( abs( 1.17 - pow( light / 5, 1.4 ) ), 8.0 ), 0.0, 1.0 );

	// ---- stars: few that are bright and many that are not
	var stars = 0.0;
	const SKY = 40;
	let s = at * f32( SKY );
	for ( var v = -1; v <= 1; v ++ ) { for ( var u = -1; u <= 1; u ++ ) {

		let c = vec2i( floor( s ) ) + vec2i( u, v );
		let more = lot( c, SKY, 92 );
		if ( more.x > 0.55 ) { continue; }
		let d = ( s - vec2f( c ) - 0.15 - 0.7 * lot( c, SKY, 91 ) ) / f32( SKY ) * n.x;
		let bright = pow( more.y, 5.0 );
		stars += ( 0.12 + bright ) * exp( -dot( d, d ) / ( 1.1 + 2.6 * bright ) ) + 0.1 * bright * exp( -length( d ) / 5 );

	} }
	textureStore( made, id.xy, vec4f( stirred, cracked, light, min( stars, 1.0 ) ) );

}
@compute @workgroup_size( 8, 8 ) fn halve( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( made ) ) ) { return; }
	let p = id.xy * 2;
	textureStore( made, id.xy, 0.25 * ( textureLoad( large, p, 0 ) + textureLoad( large, p + vec2u( 1, 0 ), 0 ) + textureLoad( large, p + vec2u( 0, 1 ), 0 ) + textureLoad( large, p + vec2u( 1, 1 ), 0 ) ) );

}
