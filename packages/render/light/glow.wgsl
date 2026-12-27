// needs: common.wgsl, volume.wgsl, levels.wgsl
// All the light a level's cells send, out of what the points left there (send.wgsl).

@group( 0 ) @binding( 0 ) var<uniform> part: Part;
@group( 0 ) @binding( 1 ) var<storage, read> sums: array<i32>;
@group( 0 ) @binding( 2 ) var<storage, read_write> glow: array<u32>;

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= part.many ) ) { return; }
	let o = boxAt( id, part.many ) * SENT;
	let index = cellAt( part.level, part.first + id ) * LIGHT_WORDS;
	var light: array<vec3f, 9>;
	for ( var k = 0u; k < 9; k ++ ) { light[ k ] = vec3f( vec3i( sums[ o + k * 3 ], sums[ o + k * 3 + 1 ], sums[ o + k * 3 + 2 ] ) ) * ( part.brightest / FINE_LIGHT ); }
	let words = packedLight( light );
	for ( var w = 0u; w < LIGHT_WORDS; w ++ ) { glow[ index + w ] = words[ w ]; }

}
