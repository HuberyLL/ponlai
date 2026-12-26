// needs: common.wgsl, volume.wgsl, levels.wgsl
// All the light a level's cells send: what comes of the sun and the sky, and what the points left of
// the light from other things (bounced.wgsl).

struct Which { level: u32, brightest: f32 }

@group( 0 ) @binding( 0 ) var<uniform> which: Which;
@group( 0 ) @binding( 1 ) var<storage, read> sums: array<i32>;
@group( 0 ) @binding( 2 ) var<storage, read> straight: array<u32>;
@group( 0 ) @binding( 3 ) var<storage, read_write> glow: array<u32>;

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let o = boxAt( id ) * SENT;
	let index = cellAt( which.level, id ) * LIGHT_WORDS;
	var words: array<u32, 7>;
	for ( var w = 0u; w < LIGHT_WORDS; w ++ ) { words[ w ] = straight[ index + w ]; }
	var light = unpackedLight( words );
	for ( var k = 0u; k < 9; k ++ ) { light[ k ] += vec3f( vec3i( sums[ o + k * 3 ], sums[ o + k * 3 + 1 ], sums[ o + k * 3 + 2 ] ) ) * ( which.brightest / FINE_LIGHT ); }
	words = packedLight( light );
	for ( var w = 0u; w < LIGHT_WORDS; w ++ ) { glow[ index + w ] = words[ w ]; }

}
