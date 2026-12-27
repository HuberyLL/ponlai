// Which of all the trees are far away and in sight, for the eye and for the sun's widest squares: those get a picture each.
override NEAREST = 0.0;      // the least and the most of how far a tree is drawn whole, metres
override FARTHEST = 0.0;
override BEGINS = 1.0;       // from which part of that on it has its picture as well
struct Sift { planes: array<vec4f, 6>, eye: vec4f, how: vec4f, past: mat4x4f, wide: vec4f, near: vec4f }      // eye.w: how far a tree is drawn whole for each metre of its width; how: pixels a metre is a metre away, the least it may be, how many trees, 1 where also the near ones count; past: what the last picture was seen through; wide: as walk.wgsl's; near: how near anything may be, and 1 where the last picture says what is hidden
@group( 0 ) @binding( 0 ) var<uniform> sift: Sift;
@group( 0 ) @binding( 1 ) var<storage, read> trees: array<vec4f>;      // two for each: where it stands and how large it is; its sheet, how it is turned, how wide it is, a lot
@group( 0 ) @binding( 2 ) var<uniform> balls: array<vec4f, 32>;      // of each sheet: how high its middle is, how far it reaches
@group( 0 ) @binding( 3 ) var<storage, read_write> seen: array<u32>;
struct Args { corners: u32, many: atomic<u32>, first: u32, base: u32 }
@group( 0 ) @binding( 4 ) var<storage, read_write> args: Args;

@group( 0 ) @binding( 5 ) var farthest: texture_2d_array<f32>;      // how deep the farthest of 2 x 2 of its pixels lay, of 4 x 4, and so on ( the detail system's )

/** Whether all of a ball lay behind what was seen in the last picture ( as walk.wgsl has it ). */
fn behind( middle: vec3f, reach: f32 ) -> bool {

	let c = sift.past * vec4f( middle, 1 );
	if ( c.w - reach <= sift.near.x ) { return false; }
	let r = reach * sift.wide.xy;
	let high = c.xy + r;
	let low = c.xy - r;
	let to = high / select( vec2f( c.w + reach ), vec2f( c.w - reach ), high > vec2f( 0 ) );
	let at = low / select( vec2f( c.w + reach ), vec2f( c.w - reach ), low < vec2f( 0 ) );
	let deep = sift.near.x / ( c.w - reach );
	let a = vec2f( at.x * 0.5 + 0.5, 0.5 - to.y * 0.5 ) * sift.wide.zw - 1;
	let b = vec2f( to.x * 0.5 + 0.5, 0.5 - at.y * 0.5 ) * sift.wide.zw + 1;
	// ( of what was out of that picture nothing is known )
	if ( any( a < vec2f( 0 ) ) || any( b > sift.wide.zw ) ) { return false; }
	let size = max( b.x - a.x, b.y - a.y );
	let level = min( u32( max( ceil( log2( size / 3 ) ) - 1, 0 ) ), textureNumLevels( farthest ) - 1 );
	let most = vec2i( textureDimensions( farthest, level ) ) - 1;
	let texel = exp2( f32( level + 1 ) );
	let first = clamp( vec2i( floor( a / texel ) ), vec2i( 0 ), most );
	let last = clamp( vec2i( floor( b / texel ) ), vec2i( 0 ), most );
	for ( var y = first.y; y <= last.y; y ++ ) { for ( var x = first.x; x <= last.x; x ++ ) { if ( textureLoad( farthest, vec2i( x, y ), 0, level ).x < deep ) { return false; } } }
	return true;

}

@compute @workgroup_size( 64 ) fn clear( @builtin( global_invocation_id ) id: vec3u ) { if ( id.x == 0 ) { args.corners = 6; atomicStore( &args.many, 0 ); args.first = 0; args.base = 0; } }
@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= u32( sift.how.z ) ) { return; }
	let t = trees[ id.x * 2 ];
	let more = trees[ id.x * 2 + 1 ];
	let ball = balls[ u32( more.x ) ];
	let middle = t.xyz + vec3f( 0, ball.x * t.w, 0 );
	let r = ball.y * t.w;
	let far = distance( t.xyz, sift.eye.xyz );
	if ( far < BEGINS * clamp( more.z * sift.eye.w, NEAREST, FARTHEST ) && sift.how.w == 0 ) { return; }
	if ( r * sift.how.x < sift.how.y * far ) { return; }
	for ( var k = 0u; k < 6; k ++ ) { if ( dot( sift.planes[ k ], vec4f( middle, 1 ) ) < -r ) { return; } }
	if ( sift.near.y == 1 && behind( middle, r * 1.1 ) ) { return; }
	seen[ atomicAdd( &args.many, 1 ) ] = id.x;

}
