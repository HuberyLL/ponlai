// What foam looks like from above as it grows old, as a square that repeats: foam is laid down whole, and the water that is still
// stirred under it sweeps it together into threads round holes that grow, by the way of the pipeline's sea ( packages/render/sea/foam.wgsl ),
// whose foam near the eye is worked out in its place. Here it is done once, and kept at a few ages.
//
// What is kept is no thickness but a rank: the share of the square on which the foam lies thicker. So a place is white where its rank is
// below how much foam there is, and as much of the square is white as that says, whatever the age. A smaller copy keeps the mean and
// the mean square, which say how much of what it covers is white, so that nothing changes with the distance.
// Threads are drawn out along the square's y.
const SIDE = 40.0;                      // metres
struct Stir { way: vec2f, turn: f32, runs: f32, whirl: f32, push: f32, swirl: f32, spare: f32 }      // a wave of the stirring: how often it fits into the square, its phase and how fast that goes on, by how much its whirls are ahead, and how fast it pushes and whirls
struct Now { time: f32, step: f32, many: f32, spare: f32, fades: array<vec4f, 2> }
@group( 0 ) @binding( 0 ) var<storage, read> stirs: array<Stir>;
@group( 0 ) @binding( 1 ) var<uniform> now: Now;
@group( 0 ) @binding( 2 ) var pushed: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 3 ) var pushes: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var again: sampler;
@group( 0 ) @binding( 5 ) var layer: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var layered: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 7 ) var<storage, read_write> counts: array<atomic<u32>>;
@group( 0 ) @binding( 8 ) var older: texture_2d<f32>;
@group( 0 ) @binding( 9 ) var<storage, read> ranks: array<u32>;        // of the older of two
@group( 0 ) @binding( 12 ) var<storage, read> younger: array<u32>;     // and of the younger
@group( 0 ) @binding( 10 ) var lace: texture_storage_2d<rgba8unorm, write>;
@group( 0 ) @binding( 11 ) var large: texture_2d<f32>;
const TAU = 6.2831853;
const BINS = 4096u;
const WAVES = 24u;                      // of one size

@compute @workgroup_size( 8, 8 ) fn stir( @builtin( global_invocation_id ) id: vec3u ) {

	let at = ( vec2f( id.xy ) + 0.5 ) / vec2f( textureDimensions( pushed ) );
	var u = vec2f( 0 );
	var spreads = 0.0;
	for ( var k = 0u; k < u32( now.many ); k ++ ) {

		let w = stirs[ k ];
		let size = k / WAVES;
		let fade = now.fades[ size / 4 ][ size % 4 ];
		let long = length( w.way );
		let p = TAU * dot( w.way, at ) + w.turn + w.runs * now.time;
		u += fade * ( w.push * w.way * sin( p ) + w.swirl * vec2f( -w.way.y, w.way.x ) * cos( p + w.whirl ) ) / long;
		spreads += fade * w.push * long * TAU / SIDE * cos( p );

	}
	textureStore( pushed, id.xy, vec4f( u, spreads, 0 ) );

}

@compute @workgroup_size( 8, 8 ) fn lay( @builtin( global_invocation_id ) id: vec3u ) {

	var h = ( id.x * 73856093u ) ^ ( id.y * 19349663u );
	h = ( h ^ ( h >> 15 ) ) * 2246822519u;
	textureStore( layered, id.xy, vec4f( 0.8 + 0.4 * f32( ( h >> 16 ) & 0xff ) / 255, 0, 0, 0 ) );

}

const FULL = 1.6;                       // it cannot be swept together thicker than bubbles stack
@compute @workgroup_size( 8, 8 ) fn carry( @builtin( global_invocation_id ) id: vec3u ) {

	let n = vec2f( textureDimensions( layered ) );
	let at = ( vec2f( id.xy ) + 0.5 ) / n;
	let half = at - 0.5 * now.step * textureSampleLevel( pushes, again, at, 0 ).xy / SIDE;
	let u = textureSampleLevel( pushes, again, half, 0 ).xyz;
	let from_ = at - now.step * u.xy / SIDE;
	var f = textureSampleLevel( layer, again, from_, 0 ).x * exp( -now.step * u.z );
	var more = -4 * max( f - FULL, 0.0 );
	for ( var k = 0; k < 4; k ++ ) { more += max( textureSampleLevel( layer, again, from_ + vec2f( array<vec2i, 4>( vec2i( 1, 0 ), vec2i( -1, 0 ), vec2i( 0, 1 ), vec2i( 0, -1 ) )[ k ] ) * 1.5 / n, 0 ).x - FULL, 0.0 ); }
	f += 0.24 * more;
	textureStore( layered, id.xy, vec4f( max( f - now.step * 0.03 * exp( -3 * f ), 0.0 ), 0, 0, 0 ) );

}

fn bin( f: f32 ) -> u32 { return min( u32( sqrt( f / 6 ) * f32( BINS ) ), BINS - 1 ); }
@compute @workgroup_size( 8, 8 ) fn count( @builtin( global_invocation_id ) id: vec3u ) { atomicAdd( &counts[ bin( textureLoad( layer, id.xy, 0 ).x ) ], 1u ); }
@compute @workgroup_size( 1 ) fn sum() {

	var all = 0u;
	for ( var k = BINS; k > 0; k -- ) { all += atomicLoad( &counts[ k - 1 ] ); atomicStore( &counts[ k - 1 ], all ); }

}
@compute @workgroup_size( 8, 8 ) fn rank( @builtin( global_invocation_id ) id: vec3u ) {

	let n = textureDimensions( layer );
	let all = f32( n.x * n.y );
	let v = vec2f( f32( younger[ bin( textureLoad( layer, id.xy, 0 ).x ) ] ), f32( ranks[ bin( textureLoad( older, id.xy, 0 ).x ) ] ) ) / all;
	textureStore( lace, id.xy, vec4f( v.x, v.x * v.x, v.y, v.y * v.y ) );

}
@compute @workgroup_size( 8, 8 ) fn halve( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( lace ) ) ) { return; }
	let p = id.xy * 2;
	textureStore( lace, id.xy, 0.25 * ( textureLoad( large, p, 0 ) + textureLoad( large, p + vec2u( 1, 0 ), 0 ) + textureLoad( large, p + vec2u( 0, 1 ), 0 ) + textureLoad( large, p + vec2u( 1, 1 ), 0 ) ) );

}
@compute @workgroup_size( 8, 8 ) fn keep( @builtin( global_invocation_id ) id: vec3u ) { textureStore( layered, id.xy, textureLoad( layer, id.xy, 0 ) ); }
