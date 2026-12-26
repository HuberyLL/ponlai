// needs: common.wgsl, volume.wgsl, levels.wgsl
// Which directions of the sky each probe sees past the high things, asked of a few directions' maps at a
// time. It holds until something moves, whatever the sky looks like (skypast.wgsl). One level of the maps
// serves a level of probes, all but those that stand over everything: they see the sky.

struct Ask { level: u32, directions: u32, map: u32, first: u32 }     // map: which level of the maps; first: how many directions have been asked before

@group( 0 ) @binding( 0 ) var<uniform> ask: Ask;
@group( 0 ) @binding( 1 ) var taps: sampler;
@group( 0 ) @binding( 2 ) var highMaps: texture_depth_2d_array;
@group( 0 ) @binding( 3 ) var<storage, read> highs: array<Map>;
@group( 0 ) @binding( 4 ) var<storage, read_write> skyOpen: array<u32>;    // for each probe eight directions in a number, 0 to 15 each

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let own = volume.levels[ ask.level ];
	let p = own.xyz + ( vec3f( id ) + 0.5 ) * 2 * own.w;
	let begin = probeAt( ask.level, id ) * OPEN + ask.first / 8;
	for ( var w = 0u; w < ask.directions / 8; w ++ ) {

		var eight = 0u;
		for ( var j = 0u; j < 8; j ++ ) {

			let k = ask.map * ask.directions + w * 8 + j;
			let at = mapped( highs[ k ], p );
			var v = 1.0;
			if ( holds( at ) ) { v = seen( highMaps, taps, highs[ k ], k, at, vec4f( highs[ k ].toward.xyz, WIDE ) ); }
			eight |= u32( round( v * 15 ) ) << ( 4 * j );

		}
		skyOpen[ begin + w ] = eight;

	}

}
