// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl
// What the high things leave of the sky at each probe, asked of a few directions' maps at a time.

struct Ask { level: u32, directions: u32, levels: u32, first: u32, piece: f32 }     // piece: how much of the sky each direction stands for, steradians

@group( 0 ) @binding( 0 ) var<uniform> ask: Ask;
@group( 0 ) @binding( 1 ) var taps: sampler;
@group( 0 ) @binding( 2 ) var highMaps: texture_depth_2d_array;
@group( 0 ) @binding( 3 ) var<storage, read> highs: array<Map>;
@group( 0 ) @binding( 4 ) var<storage, read_write> skyPast: array<vec4f>;    // nine for each probe; w: how much of the sky is seen

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let own = volume.levels[ ask.level ];
	let p = own.xyz + ( vec3f( id ) + 0.5 ) * 2 * own.w;
	var past: array<vec4f, 9>;
	for ( var i = 0u; i < ask.directions; i ++ ) {

		var v = 1.0;
		for ( var l = 0u; l < ask.levels; l ++ ) {

			let k = l * ask.directions + i;
			let at = mapped( highs[ k ], p );
			if ( ! holds( at ) ) { continue; }
			v = seen( highMaps, taps, highs[ k ], k, at, highs[ k ].toward.xyz );
			break;

		}
		if ( v == 0 ) { continue; }
		let terms = termsOf( highs[ i ].toward.xyz );
		let light = vec4f( highs[ i ].light.rgb * leftAfter( wayFrom( p, highs[ i ].toward.xyz ) ), ask.piece ) * v;
		for ( var k = 0u; k < 9; k ++ ) { past[ k ] += light * terms[ k ]; }

	}
	let index = probeAt( ask.level, id ) * 9;
	for ( var k = 0u; k < 9; k ++ ) { skyPast[ index + k ] = select( skyPast[ index + k ], vec4f( 0 ), ask.first == 1 ) + past[ k ]; }

}
