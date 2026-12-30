// needs: behind.wgsl, stand.wgsl
// Which of all that have their pictures are far away and in sight, for the eye and for the sun's widest squares: those get a picture each.
override NEAREST = 0.0;      // the least and the most of how far one is drawn whole, metres
override FARTHEST = 0.0;
override BEGINS = 1.0;       // from which part of that on it has its picture as well
struct Sift { planes: array<vec4f, 6>, eye: vec4f, how: vec4f }      // eye.w: how far one is drawn whole for each metre of its width; how: pixels a metre is a metre away, the least it may be, how many there are, 1 where none is drawn whole
@group( 0 ) @binding( 0 ) var<uniform> sift: Sift;
@group( 0 ) @binding( 1 ) var<storage, read> stands: array<Stand>;
@group( 0 ) @binding( 2 ) var<uniform> balls: array<vec4f, 128>;      // of each sheet: how high its middle is, how far it reaches
@group( 0 ) @binding( 3 ) var<storage, read_write> seen: array<u32>;
struct Args { corners: u32, many: atomic<u32>, first: u32, base: u32 }
@group( 0 ) @binding( 4 ) var<storage, read_write> args: Args;

@compute @workgroup_size( 64 ) fn clear( @builtin( global_invocation_id ) id: vec3u ) { if ( id.x == 0 ) { args.corners = 6; atomicStore( &args.many, 0 ); args.first = 0; args.base = 0; } }
@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u, @builtin( num_workgroups ) groups: vec3u ) {

	let k = id.x + id.y * groups.x * 64;
	if ( k >= u32( sift.how.z ) ) { return; }
	let t = stands[ k ];
	let ball = balls[ t.sheet ];
	let middle = t.at + upOf( t ) * ball.x * t.size;
	let r = ball.y * t.size;
	let far = distance( t.at, sift.eye.xyz );
	if ( far < BEGINS * clamp( t.wide * sift.eye.w, NEAREST, FARTHEST ) && sift.how.w == 0 ) { return; }
	if ( r * sift.how.x < sift.how.y * far ) { return; }
	for ( var p = 0u; p < 6; p ++ ) { if ( dot( sift.planes[ p ], vec4f( middle, 1 ) ) < -r ) { return; } }
	// ( what a look meets of it may lie as far out as its picture's corners )
	if ( hidden( middle, 1.42 * r ) ) { return; }
	seen[ atomicAdd( &args.many, 1 ) ] = k;

}
