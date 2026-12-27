// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, walk.wgsl
// Every probe looks round: rays go out through the cells and gather what these send.

@group( 0 ) @binding( 0 ) var<uniform> part: Part;
@group( 0 ) @binding( 1 ) var<storage, read> rays: array<vec4f>;       // two each: the direction, and what its piece of sky brings to a card that faces it
@group( 0 ) @binding( 2 ) var<storage, read> skyPast: array<vec4f>;    // nine for each of the part's probes (skypast.wgsl)
@group( 0 ) @binding( 3 ) var<uniform> fit: array<vec4f, 21>;          // 9 by 9: turns sums over half the sphere into the terms that fit it best
@group( 0 ) @binding( 4 ) var probes: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 5 ) var sunMist: texture_3d<f32>;                // how much of the sun the mist round each probe sees (misty.wgsl)

fn fitted( sums: ptr<function, array<vec4f, 9>>, k: u32 ) -> vec4f {

	var out = vec4f( 0 );
	for ( var j = 0u; j < 9; j ++ ) {

		let i = k * 9 + j;
		out += ( *sums )[ j ] * fit[ i / 4 ][ i % 4 ];

	}
	return out;

}

/** Keeps a probe's term, once more on the far side of its room where it is one of the store's edge (levels.wgsl). */
fn keep( what: u32, term: u32, id: vec3u, v: vec4f ) {

	let own = keptProbe( part.level, id );
	let at = probeTexel( part.level, what, term, id );
	textureStore( probes, at, v );
	let first = own == vec3u( 0 );
	let edge = first | ( own == PROBES - 1 );
	if ( ! any( edge ) ) { return; }
	let far = select( at - PROBES, at + PROBES, first );
	for ( var c = 1u; c < 8; c ++ ) {

		let over = ( vec3u( c, c >> 1, c >> 2 ) & vec3u( 1 ) ) == vec3u( 1 );
		if ( all( edge | ! over ) ) { textureStore( probes, select( at, far, over ), v ); }

	}

}

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( at * 2 >= part.many ) ) { return; }
	let id = part.first / 2 + at;
	let many = arrayLength( &rays ) / 2;
	// (a cell is half as wide as the gap between two rays that far off)
	let spread = 0.5 * sqrt( 4 * PI / f32( many ) );
	let own = volume.levels[ part.level ];
	let p = own.xyz + ( vec3f( id ) + 0.5 ) * 2 * own.w;
	let piece = 4 * PI / f32( many );
	let index = boxAt( at, part.many / 2 ) * 9;
	var lows: array<vec4f, 9>;
	var highs: array<vec4f, 9>;
	var below: array<vec4f, 9>;
	var whole: array<vec4f, 9>;
	var before: array<vec4f, 9>;     // the mist before the sky
	var lost: array<vec4f, 9>;       // the sky low things hide
	var blind = 0.0;
	let buried = p.y < floorAt( p ) + 0.02;
	for ( var r = 0u; r < many && ! buried; r ++ ) {

		let d = rays[ r * 2 ].xyz;
		let met = walk( p, d, part.level, spread );
		blind += select( 0.0, 1.0, met.blind );
		let past = vec4f( rays[ r * 2 + 1 ].rgb * met.clear, piece );
		let terms = termsOf( d );
		let round = termsOf( - d );
		for ( var k = 0u; k < 9; k ++ ) {

			whole[ k ] += met.all * ( piece * terms[ k ] );
			if ( d.y > 0 ) {

				lost[ k ] += past * ( ( met.all.w - met.high.w ) * terms[ k ] );
				lows[ k ] += met.low * ( piece * terms[ k ] );
				highs[ k ] += met.high * ( piece * terms[ k ] );
				before[ k ] += vec4f( met.mist * ( piece * terms[ k ] ), 0 );

			} else { below[ k ] += vec4f( met.all.rgb, met.hidden ) * ( piece * round[ k ] ); }

		}

	}
	let sun = textureLoad( sunMist, mistAt( part.level, id ), 0 ).x;
	let free = select( 0.0, 1.0, ! buried && blind < 0.25 * f32( many ) );
	var sky: array<vec4f, 9>;        // as the high things leave it; w: how much of it is seen
	for ( var k = 0u; k < 9; k ++ ) { sky[ k ] = skyPast[ index + k ]; }
	for ( var k = 0u; k < 9; k ++ ) {

		let seen = fitted( &sky, k );
		let left = vec4f( sky[ k ].rgb, seen.w ) - vec4f( lost[ k ].rgb, fitted( &lost, k ).w );
		keep( SKY, k, id, vec4f( seen.rgb + fitted( &before, k ).rgb, 1 ) * free );
		keep( LOW, k, id, fitted( &lows, k ) * free );
		keep( HIGH_, k, id, fitted( &highs, k ) * free );
		keep( BELOW, k, id, fitted( &below, k ) * free );
		keep( WHOLE, k, id, vec4f( whole[ k ].rgb, sun ) * free );
		keep( ALL, k, id, vec4f( whole[ k ].rgb + left.rgb, left.w ) * free );

	}

}
