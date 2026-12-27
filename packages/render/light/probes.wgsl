// needs: common.wgsl, volume.wgsl, levels.wgsl
// Reads the probes. Declares its bindings itself, in a group of their own.
//
// The first of a part's terms is kept as it is, the others as parts of it (`leans`): so they need no more than eight bits each.
// Both are blended by themselves, and between a probe in the light and one in the shade the light then leans
// a little more as that of the dark one does than it would, too little to be seen.
@group( 3 ) @binding( 1 ) var probes: texture_3d<f32>;
@group( 3 ) @binding( 4 ) var leans: texture_3d<f32>;
@group( 3 ) @binding( 2 ) var blend: sampler;

/** Where a place lies among a level's probes, in a room of their texture (levels.wgsl): no further out than the last of those it holds. */
fn among( level: u32, p: vec3f ) -> vec3f {

	let own = volume.levels[ level ];
	let q = clamp( ( p - own.xyz ) / own.w, volume.begins[ level ].xyz + 1, volume.ends[ level ].xyz - 1 ) * 0.5 + vec3f( volume.turns[ level ].xyz / 2 );
	let wide = vec3f( probesOf( level ) );
	return q - wide * floor( q / wide ) + 1;

}

/** One part's nine terms at a place, blended between the eight probes round it. Those that stand in
 * something solid hold nothing: divide by `free`, which is `freeAt` there. */
fn fieldAt( level: u32, part: u32, p: vec3f, free: f32 ) -> array<vec4f, 9> {

	let q = among( level, p );
	let size = vec3f( textureDimensions( leans ) );
	var out: array<vec4f, 9>;
	out[ 0 ] = textureSampleLevel( probes, blend, ( q + vec3f( roomOf( level, part, 0 ) ) ) / vec3f( textureDimensions( probes ) ), 0 );
	// (WHOLE and the light of ALL are told by the whole sphere's own terms)
	let most = out[ 0 ] * vec4f( vec3f( PART ), select( 1.0, PART, part == WHOLE ) ) / free;
	for ( var k = 1u; k < 9; k ++ ) { out[ k ] = textureSampleLevel( leans, blend, ( q + vec3f( roomOf( level, part, k - 1 ) ) ) / size, 0 ) * most; }
	return out;

}

/** The first of a part's terms alone, blended the same way. */
fn firstAt( level: u32, part: u32, p: vec3f ) -> vec4f {

	return textureSampleLevel( probes, blend, ( among( level, p ) + vec3f( roomOf( level, part, 0 ) ) ) / vec3f( textureDimensions( probes ) ), 0 );

}

/** Where the probes that tell of a place stand, a mean: beside something solid, those within it tell nothing. */
fn standing( level: u32, p: vec3f ) -> vec3f {

	let own = volume.levels[ level ];
	let q = clamp( ( p - own.xyz ) / own.w * 0.5 - 0.5, volume.begins[ level ].xyz * 0.5, volume.ends[ level ].xyz * 0.5 - 1.001 );
	let i = floor( q );
	let f = q - i;
	var sum = vec4f( 0 );
	for ( var c = 0u; c < 8; c ++ ) {

		let o = vec3u( c & 1, ( c >> 1 ) & 1, c >> 2 );
		let part = mix( 1 - f, f, vec3f( o ) );
		let place = vec3u( i ) + o;
		sum += vec4f( vec3f( place ), 1 ) * ( part.x * part.y * part.z * textureLoad( probes, probeTexel( level, SKY, 0, place ), 0 ).w );

	}
	return select( own.xyz + ( sum.xyz / max( sum.w, 1e-4 ) + 0.5 ) * 2 * own.w, p, sum.w < 0.01 );

}

/** How much of the eight probes round a place stands free. */
fn freeAt( level: u32, p: vec3f ) -> f32 { return firstAt( level, SKY, p ).w; }
