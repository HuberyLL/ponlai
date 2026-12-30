// needs: format.wgsl
// How much of each thing the last pictures have shown, and how finely it is drawn for that.
//
// Most of what stands in a wood is hidden but for a few pixels between the leaves before it. Were it all drawn as finely as what
// stands in the open, the card's time would go into what nobody sees, and the more so the more there grows. So the pixels that
// each thing has are counted, one in sixteen a picture and every one in turn, and a thing that shows hardly any may lie further
// from its finest. What comes into the picture, or has only just been there, is drawn as finely as any.
//
// Where a thing stands is its name from one picture to the next: the list of them is made anew whenever the eye goes on. Two that
// share a slot count as one that shows what both do.

struct Heed {
	planes: array<vec4f, 6>,     // the view's edges ( walk.wgsl `View` )
	eye: vec4f,                  // w: how many pixels a metre is, a metre away
	count: u32,                  // how many things stand at the front of `places`
	turn: u32,                   // which of each sixteen pixels is asked
	strays: f32,                 // how far anything may be from where it rests, metres
}
@group( 0 ) @binding( 0 ) var<uniform> heed: Heed;
@group( 0 ) @binding( 1 ) var<storage, read_write> places: array<Place>;
@group( 0 ) @binding( 2 ) var<storage, read> nodes: array<Node>;
@group( 0 ) @binding( 3 ) var<storage, read> picks: array<Pick>;
@group( 0 ) @binding( 4 ) var<storage, read_write> counted: array<atomic<u32>>;
/** for each slot how many pixels it has had lately, and the step it is at */
@group( 0 ) @binding( 5 ) var<storage, read_write> known: array<vec2f>;
@group( 0 ) @binding( 6 ) var ids: texture_2d<u32>;

/** a thing that shows so many pixels, or so large a part of all that it could, is drawn as finely as any */
const ENOUGH = 1500.0;
const SHARE = 0.06;
/** what has not been looked at yet counts as this many */
const UNKNOWN = 6000.0;
/** what is left after a picture of what was counted before */
const LASTS = 0.93;

fn slotOf( p: Place ) -> u32 {

	let h = ( bitcast<u32>( p.a.w ) * 1597334677u ) ^ ( bitcast<u32>( p.c.w ) * 3812015801u ) ^ ( bitcast<u32>( p.b.w ) * 2654435769u ) ^ p.node;
	return ( ( h ^ ( h >> 15 ) ) * 2246822519u ) >> 16;

}

/** Before things are picked: at which step each is drawn, into its place. */
@compute @workgroup_size( 64 ) fn judge( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= heed.count ) { return; }
	let p = places[ id.x ];
	let slot = slotOf( p );
	let all = nodes[ p.node ];
	let middle = stands( p, all.ball.xyz );
	let reach = all.hold * sizeOf( p ) + heed.strays;
	for ( var k = 0u; k < 6; k ++ ) { if ( dot( heed.planes[ k ], vec4f( middle, 1 ) ) < - reach ) { known[ slot ] = vec2f( UNKNOWN, 0 ); return; } }
	let wide = reach * heed.eye.w / max( distance( middle, heed.eye.xyz ) - reach, 0.01 );
	let has = known[ slot ];
	let share = max( has.x / ENOUGH, has.x / ( SHARE * 3.14 * wide * wide ) );
	let wants = clamp( - 2.5 * log2( max( share, 1e-4 ) ), 0, 15 );
	// (finer at once, coarser little by little, and neither for next to nothing: a thing that goes to and fro between two steps would flicker)
	var step_ = has.y;
	if ( wants < step_ - 1 ) { step_ = floor( wants ); } else if ( wants > step_ + 2 ) { step_ += 1; }
	known[ slot ].y = step_;
	places[ id.x ].thing = p.thing | ( u32( step_ ) << 20 );

}

/** After the picture: whose the pixels are. */
@compute @workgroup_size( 8, 8 ) fn mark( @builtin( global_invocation_id ) id: vec3u ) {

	let at = id.xy * 4 + vec2u( heed.turn & 3, ( heed.turn >> 2 ) & 3 );
	if ( any( at >= textureDimensions( ids ) ) ) { return; }
	let one = textureLoad( ids, at, 0 ).x;
	if ( one >= 0xfffffffe ) { return; }
	let root = places[ places[ picks[ one / MOST_TRIANGLES ].place ].thing & 0xfffff ];
	atomicAdd( &counted[ slotOf( root ) ], 16 );

}

/** And what that comes to with what was counted before. */
@compute @workgroup_size( 64 ) fn sum( @builtin( global_invocation_id ) id: vec3u ) {

	known[ id.x ].x = max( f32( atomicExchange( &counted[ id.x ], 0 ) ), known[ id.x ].x * LASTS );

}
