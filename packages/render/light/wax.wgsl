// needs: common.wgsl, still.wgsl
// How strongly each light of what glows does so now (still.wgsl `waxing`). Three rows are one light (glows.wgsl
// `Glow`): where it is, what it brings, and at the end what it is a part of.
@group( 0 ) @binding( 0 ) var<storage, read> steady: array<vec4f>;
@group( 0 ) @binding( 1 ) var<storage, read_write> glows: array<vec4f>;

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let first = id.x * 3;
	if ( first >= arrayLength( &steady ) ) { return; }
	let own = steady[ first + 1 ];
	glows[ first + 1 ] = vec4f( own.rgb * waxing( steady[ first ].xyz, bitcast<u32>( steady[ first + 2 ].w ) & 255 ), own.w );

}
