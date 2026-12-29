// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl
// Which blocks of four by four by four of a level's cells hold anything, so that a ray goes past the empty ones in one step (walk.wgsl): something
// that stops light, or the ground. The window goes on by whole blocks.
struct Asked { level: u32, at: vec3u, many: vec3u }     // at: the first of the blocks that are asked; many: how many each way

@group( 0 ) @binding( 0 ) var<uniform> asked: Asked;
@group( 0 ) @binding( 1 ) var stops: texture_3d<f32>;
@group( 0 ) @binding( 2 ) var gaps: texture_storage_3d<rgba8unorm, write>;     // 0: nothing is there

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= asked.many ) ) { return; }
	let level = asked.level;
	let own = volume.levels[ level ];
	let block = ( asked.at + id ) & ( cellsOf( level ) / BLOCK - 1 );
	let before = vec3u( 0, halvesBefore( level ) * CELLS.y / 2, 0 );
	var full = false;
	for ( var i = 0u; i < BLOCK * BLOCK * BLOCK && ! full; i ++ ) {

		let kept = block * BLOCK + vec3u( i % BLOCK, i / BLOCK % BLOCK, i / ( BLOCK * BLOCK ) );
		full = any( textureLoad( stops, kept + before, 0 ).xyz + textureLoad( stops, kept + before + LOW_THINGS, 0 ).xyz > vec3f( 0 ) );
		if ( full ) { break; }
		// (the ground at the cell's corners, and a cell more: it is not known in between, and the maps of it get finer as the eye comes near)
		let c = ( kept - volume.turns[ level ].xyz ) & ( cellsOf( level ) - 1 );
		let low = own.xyz + vec3f( c ) * own.w;
		if ( low.y - own.w > span.highest ) { continue; }
		let ground = max( max( floorAt( low ), floorAt( low + vec3f( own.w, 0, 0 ) ) ), max( floorAt( low + vec3f( 0, 0, own.w ) ), floorAt( low + vec3f( own.w, 0, own.w ) ) ) );
		full = ground > low.y - own.w;

	}
	textureStore( gaps, block + before / BLOCK, vec4f( select( 0.0, 1.0, full ) ) );

}
