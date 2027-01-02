// needs: behind.wgsl, stand.wgsl, own.wgsl, sown.wgsl
// Which of all that have their pictures are far away and in sight, for the eye and for the sun's widest squares: those get a picture each.
override NEAREST = 0.0;      // the least of how far one is drawn whole, metres
override BEGINS = 1.0;       // from which part of that on it has its picture as well
struct Sift { planes: array<vec4f, 6>, eye: vec4f, how: vec4f }      // how: pixels a metre is a metre away, the least it may be, how many handfuls there are, 1 where none is drawn whole
@group( 0 ) @binding( 0 ) var<uniform> sift: Sift;
@group( 0 ) @binding( 1 ) var<storage, read> stands: array<Stand>;
@group( 0 ) @binding( 2 ) var<uniform> balls: array<vec4f, 256>;      // of each sheet: how high its middle is, how far it reaches; how many pixels wide one is where it is drawn whole for the last time, and the farthest that may be, metres
@group( 0 ) @binding( 3 ) var<storage, read_write> seen: array<u32>;
@group( 0 ) @binding( 5 ) var<storage, read> handfuls: array<u32>;      // which 64 of the stands each group looks at ( Far.ts )
struct Args { corners: u32, many: atomic<u32>, first: u32, base: u32 }
@group( 0 ) @binding( 4 ) var<storage, read_write> args: Args;

@compute @workgroup_size( 64 ) fn clear( @builtin( global_invocation_id ) id: vec3u ) { if ( id.x == 0 ) { args.corners = 6; atomicStore( &args.many, 0 ); args.first = 0; args.base = 0; } }
@compute @workgroup_size( 64 ) fn main( @builtin( local_invocation_index ) within: u32, @builtin( workgroup_id ) group: vec3u, @builtin( num_workgroups ) groups: vec3u ) {

	let g = group.x + group.y * groups.x;
	if ( g >= u32( sift.how.z ) ) { return; }
	let k = handfuls[ g ] * 64 + within;
	let t = stands[ k ];
	// ( a handful that is not full )
	if ( t.size == 0 ) { return; }
	let ball = vec4f( balls[ t.sheet ].xy, abs( balls[ t.sheet ].zw ) );
	let far = distance( t.at, sift.eye.xyz );
	let faint = select( 1, faintOf( ball.y * t.size, far, sift.how.x ), balls[ t.sheet ].z < 0 && sift.how.w == 0 );
	let middle = t.at + upOf( t ) * ball.x * t.size * faint;
	let r = ball.y * t.size * faint;
	if ( far < BEGINS * clamp( t.wide * sift.how.x / ball.z, NEAREST, ball.w ) && sift.how.w == 0 ) { return; }
	if ( r * sift.how.x < sift.how.y * far ) { return; }
	if ( faint > 1 && lotsOf( vec3u( bitcast<vec2u>( t.at.xz ), 5u ) ).x * faint * faint > 1 ) { return; }
	for ( var p = 0u; p < 6; p ++ ) { if ( dot( sift.planes[ p ], vec4f( middle, 1 ) ) < -r ) { return; } }
	// ( where it is sown round the eye: at the edge of that the sun sees some of them whole and the others not at all, the eye sees through all of them )
	if ( sowing.reach > 0 && f32( k ) >= sowing.kept ) { let there = treesAt( t.at ); if ( there <= select( 0.0, lotsOf( vec3u( bitcast<vec2u>( t.at.xz ), 3u ) ).x, sift.how.w == 1 ) ) { return; } }
	// ( what a look meets of it may lie as far out as its picture's corners )
	if ( hidden( middle, 1.42 * r ) ) { return; }
	seen[ atomicAdd( &args.many, 1 ) ] = k;

}
