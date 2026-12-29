// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, walk.wgsl
// Every probe looks round: rays go out through the cells and gather what these send.

@group( 0 ) @binding( 0 ) var<uniform> part: Part;
@group( 0 ) @binding( 1 ) var<storage, read> rays: array<vec4f>;       // two each: the direction, and what its piece of sky brings to a card that faces it
@group( 0 ) @binding( 2 ) var<storage, read> skyPast: array<vec4f>;    // nine for each of the part's probes (skypast.wgsl)
@group( 0 ) @binding( 4 ) var probes: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 6 ) var leans: texture_storage_3d<rgba8snorm, write>;
@group( 0 ) @binding( 5 ) var sunMist: texture_3d<f32>;                // how much of the sun the mist round each probe sees (misty.wgsl)

/** Where a probe's texels lie on the far side of its room, once more, where it is one of the store's edge (levels.wgsl): `c`, 0 to 7, turns them round
 * along each axis. False where it is none. */
fn onceMore( c: u32, id: vec3u, by: ptr<function, vec3i> ) -> bool {

	let own = keptProbe( part.level, id );
	let first = own == vec3u( 0 );
	let wide = probesOf( part.level );
	let turned = ( vec3u( c, c >> 1, c >> 2 ) & vec3u( 1 ) ) == vec3u( 1 );
	*by = select( vec3i( 0 ), select( - vec3i( wide ), vec3i( wide ), first ), turned );
	return ! any( turned & ! ( first | ( own == wide - 1 ) ) );

}

/** Keeps the first so `many` of the terms of one of a probe's parts (probes.wgsl). `most`: how many times larger than its first term another may be. */
fn keep( what: u32, id: vec3u, terms: ptr<function, array<vec4f, 9>>, many: u32, most: vec4f, free: f32 ) {

	let whole = max( ( *terms )[ 0 ], vec4f( 0 ) );
	let over = free / max( whole * most, vec4f( 1e-12 ) );
	let at = probeTexel( part.level, what, 0, id );
	for ( var c = 0u; c < 8; c ++ ) {

		var by: vec3i;
		if ( ! onceMore( c, id, &by ) ) { continue; }
		let there = vec3u( vec3i( at ) + by );
		textureStore( probes, there, whole * free );
		for ( var k = 1u; k < many; k ++ ) { textureStore( leans, there + ROOM * vec3u( 0, 0, k - 1 ), ( *terms )[ k ] * over ); }

	}

}

/** The same of light that comes from the upper half of the sphere alone, or, turned round, from the lower: `sums` are over its directions. The terms
 * that change over twice are kept beside those of others (`keepTwice`). */
fn keepHalf( what: u32, id: vec3u, sums: ptr<function, array<vec4f, 9>>, free: f32 ) {

	onHalf( sums );
	for ( var k = 0u; k < 9; k ++ ) { ( *sums )[ k ] *= HALVES[ k ]; }
	keep( what, id, sums, 4, vec4f( 1 ), free );

}

/** How bright one of those terms is, and its w, as parts of the first. */
fn partsOf( sums: ptr<function, array<vec4f, 9>>, k: u32 ) -> vec2f {

	return vec2f( brightness( ( *sums )[ k ].rgb ), ( *sums )[ k ].w ) / max( vec2f( brightness( ( *sums )[ 0 ].rgb ), ( *sums )[ 0 ].w ), vec2f( 1e-12 ) );

}

/** Four numbers of the last five terms of some parts, all that is ever asked together (volume.wgsl `TWICE_`). */
fn keepTwice( what: u32, id: vec3u, numbers: ptr<function, array<vec4f, 5>>, free: f32 ) {

	let at = probeTexel( part.level, what, 3, id );
	for ( var c = 0u; c < 8; c ++ ) {

		var by: vec3i;
		if ( ! onceMore( c, id, &by ) ) { continue; }
		for ( var k = 0u; k < 5; k ++ ) { textureStore( leans, vec3u( vec3i( at ) + by ) + ROOM * vec3u( 0, 0, k ), ( *numbers )[ k ] * free ); }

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

			} else { below[ k ] += vec4f( met.all.rgb - met.ground, met.hidden ) * ( piece * round[ k ] ); }

		}

	}
	let sun = textureLoad( sunMist, mistAt( part.level, id ), 0 ).x;
	let free = select( 0.0, 1.0, ! buried && blind < 0.25 * f32( many ) );
	var sky: array<vec4f, 9>;        // as the high things leave it; w: how much of it is seen
	for ( var k = 0u; k < 9; k ++ ) {

		sky[ k ] = skyPast[ index + k ];
		let left = sky[ k ] - lost[ k ];
		before[ k ] += vec4f( sky[ k ].rgb + highs[ k ].rgb, 0 );
		sky[ k ] = left;
		whole[ k ].w = select( 0, sun, k == 0 );

	}
	before[ 0 ].w = 0.282095 / HALF;     // ( 1, when it is kept)
	keepHalf( SKY, id, &before, free );
	keepHalf( LOW, id, &lows, free );
	keepHalf( HIGH_, id, &highs, free );
	keepHalf( BELOW, id, &below, free );
	var others: array<vec4f, 5>;
	var leaves_: array<vec4f, 5>;
	for ( var k = 0u; k < 5; k ++ ) {

		let under = partsOf( &below, k + 4 );
		others[ k ] = vec4f( partsOf( &before, k + 4 ).x, partsOf( &lows, k + 4 ), under.y );
		leaves_[ k ] = vec4f( partsOf( &highs, k + 4 ), under );

	}
	keepTwice( TWICE_, id, &others, free );
	keepTwice( TWICE_TREE, id, &leaves_, free );
	keep( WHOLE, id, &whole, 9, vec4f( PART ), free );
	// (how much of the sky is seen is told by the terms of the upper half)
	var seen = sky;
	onHalf( &seen );
	for ( var k = 0u; k < 9; k ++ ) { whole[ k ] = vec4f( whole[ k ].rgb + sky[ k ].rgb, seen[ k ].w * HALVES[ k ] ); }
	keep( ALL, id, &whole, 9, vec4f( vec3f( PART ), 1 ), free );

}
