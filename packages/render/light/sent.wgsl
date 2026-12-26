// needs: common.wgsl, volume.wgsl, levels.wgsl
// Turns what the points left (send.wgsl) into the light a level's cells send: what comes of the sun
// and the sky alone, to be kept.

struct Which { level: u32, brightest: f32 }

@group( 0 ) @binding( 0 ) var<uniform> which: Which;
@group( 0 ) @binding( 1 ) var<storage, read> sums: array<i32>;
@group( 0 ) @binding( 2 ) var<storage, read_write> straight: array<u32>;    // LIGHT_WORDS for each cell

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let o = boxAt( id ) * SENT;
	var light: array<vec3f, 9>;
	for ( var k = 0u; k < 9; k ++ ) { light[ k ] = vec3f( vec3i( sums[ o + k * 3 ], sums[ o + k * 3 + 1 ], sums[ o + k * 3 + 2 ] ) ) * ( which.brightest / FINE_LIGHT ); }
	let words = packedLight( light );
	let index = cellAt( which.level, id ) * LIGHT_WORDS;
	for ( var w = 0u; w < LIGHT_WORDS; w ++ ) { straight[ index + w ] = words[ w ]; }

}
