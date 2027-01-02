// keep.wgsl: what is looked after between the looks and the bricks that they ask for ( bake.wgsl ).
//!use stock.wgsl
//!use asks.wgsl

@group( 0 ) @binding( 39 ) var<storage, read_write> free: array<atomic<u32>>;	// how many are free, how many of them were taken ( bake.wgsl ); then which

const UNSEEN = vec2f( 15.0, 45.0 );	// frames, while there is hardly any room and while there is enough. ( Sixteen go through all texels of a tile, sight.wgsl. )
const ROOM = vec2f( 0.02, 0.1 );	// which is so much of the stock

// Which places of the stock may be given to other bricks: those that no look has come by for a while.
@compute @workgroup_size( 64 )
fn sweep( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x >= S.slots.x * S.slots.y * S.slots.z ) { return; }
	let unseen = u32( mix( UNSEEN.x, UNSEEN.y, smoothstep( ROOM.x, ROOM.y, bitcast<f32>( atomicLoad( &asked[ LEFT ] ) ) ) ) );
	if ( homes[ g.x ].home == 0u || S.frame - atomicLoad( &homes[ g.x ].seen ) > unseen ) { atomicStore( &free[ 2u + atomicAdd( &free[ 0 ], 1u ) ], g.x ); }

}

@group( 0 ) @binding( 36 ) var<uniform> B: vec4u;		// z: how many bricks a frame does

// If more bricks are too old than a frame can work out, all stand longer, each as many times as long as the others: else those that come last in
// the list would stand for ever. If the stock is full, looks ask for coarser bricks, and for finer ones as soon as there is room: slowly, since a brick
// that nobody asks for any more is only free after a while, and what is in a hurry goes too far and leaves the stock half empty.
const SPARE = 0.06;				// how much of the stock is to stay free
@compute @workgroup_size( 1 )
fn pace() {

	let slow = bitcast<f32>( atomicLoad( &asked[ SLOW ] ) );
	let missing = f32( atomicLoad( &asked[ BRICKS ] ) + atomicLoad( &asked[ NEEDED ] ) );
	let room = f32( B.z ) - min( missing, 0.7 * f32( B.z ) );
	atomicStore( &asked[ SLOW ], bitcast<u32>( clamp( max( slow, 1.0 ) * pow( clamp( f32( atomicLoad( &asked[ OLD ] ) ) / max( 1.2 * room, 1.0 ), 0.25, 4.0 ), 0.1 ), 1.0, 16.0 ) ) );
	let crowded = bitcast<f32>( atomicLoad( &asked[ CROWDED ] ) );
	let left = ( f32( atomicLoad( &free[ 0 ] ) ) - missing ) / f32( S.slots.x * S.slots.y * S.slots.z );
	atomicStore( &asked[ LEFT ], bitcast<u32>( left ) );
	atomicStore( &asked[ CROWDED ], bitcast<u32>( clamp( crowded + clamp( 0.02 * ( SPARE - left ), - 0.002, 0.01 ), 0.0, 2.0 ) ) );

}

// And as many places ask for their light as the list of them holds.
@compute @workgroup_size( 1 )
fn eager() {

	let eager_ = bitcast<f32>( atomicLoad( &asked[ EAGER ] ) );
	let lights = 0.8 * f32( UPTO[ LIGHT ] - LISTS[ LIGHT ] ) / max( f32( atomicLoad( &asked[ LIGHT ] ) ), 1.0 );
	atomicStore( &asked[ EAGER ], bitcast<u32>( select( 0.1, clamp( eager_ * clamp( lights, 0.5, 1.1 ), 0.002, 1.0 ), eager_ > 0.0 ) ) );

}
