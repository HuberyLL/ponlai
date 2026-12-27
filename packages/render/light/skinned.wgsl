// needs: common.wgsl, volume.wgsl, levels.wgsl
// Turns what skin.wgsl summed up into a level's cells, or some of them.
const FINE = 1048576.0;

struct Which { level: u32, at: vec3u, many: vec3u }     // at: which of its cells comes first; many: how many there are each way

@group( 0 ) @binding( 0 ) var<uniform> which: Which;
@group( 0 ) @binding( 1 ) var<storage, read> sums: array<i32>;
@group( 0 ) @binding( 2 ) var<storage, read_write> faces: array<u32>;      // FACE_WORDS for each cell

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= which.many ) ) { return; }
	var terms: array<f32, 9>;
	for ( var k = 0u; k < 9; k ++ ) { terms[ k ] = f32( sums[ boxAt( id, which.many ) * 9 + k ] ) / FINE; }
	let words = packedFaces( terms );
	let index = cellAt( which.level, id + which.at ) * FACE_WORDS;
	for ( var w = 0u; w < FACE_WORDS; w ++ ) { faces[ index + w ] = words[ w ]; }

}
