// Adds one frame to a picture's sum.
struct How { first: u32 }      // 1: starts the sum anew

@group( 0 ) @binding( 0 ) var<uniform> how: How;
@group( 0 ) @binding( 1 ) var<storage, read> frame: array<vec4f>;
@group( 0 ) @binding( 2 ) var<storage, read_write> sum: array<vec4f>;

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u, @builtin( num_workgroups ) groups: vec3u ) {

	let i = id.y * groups.x * 64 + id.x;
	if ( i >= arrayLength( &sum ) ) { return; }
	sum[ i ] = frame[ i ] + select( sum[ i ], vec4f( 0 ), how.first == 1 );

}
