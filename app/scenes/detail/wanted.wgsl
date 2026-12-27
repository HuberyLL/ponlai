// needs: scene.wgsl
// Which parts of the sun's pictures the eye will ask, and how far from the sun the farthest place lies that asks: what stands
// farther, or where no one asks, need not be drawn (Fernando et al., Adaptive Shadow Maps, 2001).
@group( 0 ) @binding( 0 ) var<uniform> scene: Scene;
@group( 0 ) @binding( 1 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 2 ) var<uniform> ways: array<Way, 33>;
@group( 0 ) @binding( 3 ) var<uniform> squares: array<vec4f, 76>;
@group( 0 ) @binding( 4 ) var<storage, read_write> wanted: array<atomic<u32>>;      // TILES x TILES for each of the sun's squares, a depth's bits; the nearer the larger
const TILES = 128;

@compute @workgroup_size( 64 ) fn clear( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x < arrayLength( &wanted ) ) { atomicStore( &wanted[ id.x ], bitcast<u32>( 1.0f ) ); }

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( depth ) ) ) { return; }
	let line = scene.corner.xyz + ( f32( id.x ) + 0.5 ) * scene.right.xyz + ( f32( id.y ) + 0.5 ) * scene.down.xyz;
	let deep = textureLoad( depth, id.xy, 0 );
	// (the line of sight is a metre long along the way the eye looks)
	var far = select( 1e9, scene.right.w / deep, deep > 0 );
	if ( line.y < 0 ) { far = min( far, ( scene.sunlight.w - scene.eye.y ) / line.y ); }
	if ( far > 1e8 ) { return; }
	let place = scene.eye.xyz + far * line;
	let w = ways[ 32 ];
	for ( var i = 0; i < 12; i ++ ) {

		let square = squares[ 64 + i ];
		if ( square.z == 0 ) { continue; }
		let at = ( vec2f( dot( place, w.across.xyz ), dot( place, w.up.xyz ) ) - square.xy ) / square.z;
		let out = max( abs( at.x ), abs( at.y ) );
		if ( out > 1 ) { continue; }
		// (its neighbours' too: it is asked a few pixels to either side, and the next turn sees another place)
		let q = vec2f( at.x, - at.y ) * 0.5 + 0.5;
		let wide = 4 * square.w / ( 2 * square.z ) + 0.6 * far * length( scene.right.xyz ) / ( 2 * square.z );
		let a = clamp( vec2i( floor( ( q - wide ) * f32( TILES ) ) ), vec2i( 0 ), vec2i( TILES - 1 ) );
		let b = clamp( vec2i( floor( ( q + wide ) * f32( TILES ) ) ), vec2i( 0 ), vec2i( TILES - 1 ) );
		let lies = clamp( 0.5 + ( dot( place - scene.middle.xyz, w.to.xyz ) - 4 * square.w - 2 * far * length( scene.right.xyz ) ) / ( 2 * scene.middle.w ), 0, 1 );
		for ( var y = a.y; y <= b.y; y ++ ) { for ( var x = a.x; x <= b.x; x ++ ) { atomicMin( &wanted[ ( i * TILES + y ) * TILES + x ], bitcast<u32>( lies ) ); } }
		if ( out < 0.98 ) { return; }

	}

}
