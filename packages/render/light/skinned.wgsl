// needs: common.wgsl, volume.wgsl
// Turns what skin.wgsl summed up into a level's cells.
const FINE = 1048576.0;

@group( 0 ) @binding( 0 ) var<uniform> level: vec4u;     // x: the level
@group( 0 ) @binding( 1 ) var<storage, read> sums: array<i32>;
@group( 0 ) @binding( 2 ) var<storage, read_write> faces: array<u32>;      // FACE_WORDS for each cell

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	var terms: array<f32, 9>;
	for ( var k = 0u; k < 9; k ++ ) { terms[ k ] = f32( sums[ cellAt( 0, id ) * 9 + k ] ) / FINE; }
	let words = packedFaces( terms );
	let index = cellAt( level.x, id ) * FACE_WORDS;
	for ( var w = 0u; w < FACE_WORDS; w ++ ) { faces[ index + w ] = words[ w ]; }

}
