// ride.wgsl: the clouds as they are in the middle of the time for which their shapes are kept ( bake.wgsl ), between how they stand at both ends of a
// slice of time ( Slices.ts ); and as they will be a little later, for what takes a while to be told of them ( cells.wgsl ).

struct Ride {
	share: f32,			// how far the slice is on: over 1 is past its end
	many: u32,
	later: f32,			// and by then
	pad: u32,
	on: vec2f,			// m that their air will have gone by the first of these times: they are wanted where they are now
};
const PARTS = 6u;		// of four numbers each, a cloud ( shape.wgsl ); the last of the first two name its pages, and in the third are how much of the second page it shows and how wet it is
const COMES = 2.5;		// g/m3: what is so much wetter at the end was not there at first

@group( 0 ) @binding( 0 ) var<uniform> R: Ride;
@group( 0 ) @binding( 1 ) var<storage, read> begins: array<vec4u>;
@group( 0 ) @binding( 2 ) var<storage, read> ends_: array<vec4u>;
@group( 0 ) @binding( 3 ) var<storage, read_write> clouds_out: array<vec4u>;
@group( 0 ) @binding( 4 ) var<storage, read_write> later_out: array<vec4u>;

@compute @workgroup_size( 64 )
fn ride( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x >= R.many ) { return; }
	let third = g.x * PARTS + 2u;
	let share = select( vec2f( R.share, R.later ), min( vec2f( R.share, R.later ), vec2f( 1.0 ) ), bitcast<f32>( ends_[ third ].w ) - bitcast<f32>( begins[ third ].w ) > COMES );

	for ( var i = g.x * PARTS; i < ( g.x + 1u ) * PARTS; i ++ ) {

		let a = bitcast<vec4f>( begins[ i ] );
		let b = bitcast<vec4f>( ends_[ i ] );
		var both = array( mix( a, b, share.x ), mix( a, b, share.y ) );
		if ( i == third ) { both[ 0 ].z = clamp( both[ 0 ].z, 0.0, 1.0 ); both[ 1 ].z = clamp( both[ 1 ].z, 0.0, 1.0 ); }
		if ( i % PARTS == 0u ) { both[ 0 ] -= vec4f( R.on, 0.0, 0.0 ); }
		var now = bitcast<vec4u>( both[ 0 ] );
		var soon = bitcast<vec4u>( both[ 1 ] );
		if ( i % PARTS < 2u ) { now.w = begins[ i ].w; soon.w = now.w; }
		clouds_out[ i ] = now;
		later_out[ i ] = soon;

	}

}
