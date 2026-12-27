// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl
// What the high things leave of the sky at each probe: the light of every direction it sees (skyopen.wgsl).

@group( 0 ) @binding( 0 ) var<uniform> part: Part;
@group( 0 ) @binding( 1 ) var<storage, read> pieces: array<vec4f>;           // two for each direction: toward it, and what its piece of the sky brings to a card that faces it
@group( 0 ) @binding( 2 ) var<storage, read> skyOpen: array<u32>;
@group( 0 ) @binding( 3 ) var<storage, read_write> skyPast: array<vec4f>;    // nine for each of the part's probes, until these have looked round (march.wgsl); w: how much of the sky is seen

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id * 2 >= part.many ) ) { return; }
	let own = volume.levels[ part.level ];
	let p = own.xyz + ( vec3f( part.first / 2 + id ) + 0.5 ) * 2 * own.w;
	let probe = probeAt( part.level, part.first / 2 + id );
	let directions = arrayLength( &pieces ) / 2;
	let piece = 2 * PI / f32( directions );
	var past: array<vec4f, 9>;
	for ( var i = 0u; i < directions; i ++ ) {

		let v = f32( ( skyOpen[ probe * OPEN + i / 16 ] >> ( 2 * ( i % 16 ) ) ) & 3 ) / 3;
		if ( v == 0 ) { continue; }
		let d = pieces[ i * 2 ].xyz;
		let terms = termsOf( d );
		let light = vec4f( pieces[ i * 2 + 1 ].rgb * leftAfter( wayFrom( p, d ) ), piece ) * v;
		for ( var k = 0u; k < 9; k ++ ) { past[ k ] += light * terms[ k ]; }

	}
	for ( var k = 0u; k < 9; k ++ ) { skyPast[ boxAt( id, part.many / 2 ) * 9 + k ] = past[ k ]; }

}
