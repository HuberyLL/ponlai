// needs: common.wgsl, power.wgsl, blazetold.wgsl
// The hot air over a blaze, in a small picture: where a tongue has burnt away its heat goes on up, spreads and is gone. What lies
// behind it is seen bent (blazeover.wgsl).
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> places: array<Place>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read> skins: array<Skin>;
@group( 0 ) @binding( 4 ) var<storage, read> tongues: array<Tongue>;
@group( 0 ) @binding( 5 ) var<storage, read> burnings: array<Burning>;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) at: vec2f, @location( 1 ) @interpolate( flat ) much: vec2f }

/** One soft spot for each tongue: round the middle of its tip half, and over it. */
@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) which: u32 ) -> Corner {

	var out: Corner;
	out.clip = vec4f( 0, 0, 2, 1 );
	let s = tongues[ which ];
	let e = powers[ s.power ];
	let own = burnings[ s.which ];
	let k = which * ( ROUND * LONG ) + LONG / 4 * ROUND;
	let there = unpack2x16float( skins[ k ].there );
	let hot = there.x * smoothstep( 0.1, 0.7, there.y ) * smoothstep( 1 + e.long / e.lives, 0.9, there.y ) * own.haze;
	if ( hot <= 0 || s.flow == SMOKES ) { return out; }
	let wide = 3 * e.broad;
	let at = vec2f( f32( v & 1 ), f32( v >> 1 ) ) * 2 - 1;
	let p = 0.5 * ( places[ k ].at + places[ k + ROUND / 2 ].at ) + vec3f( 0, 1.2 * wide * there.y, 0 );
	let place = p + ( normalize( eye.right.xyz ) * at.x + normalize( eye.up.xyz ) * ( 1.5 * at.y ) ) * wide;
	out.clip = eye.toClip * vec4f( place, 1 );
	out.at = at;
	out.much = vec2f( 0.25 * hot, 0.25 * hot * out.clip.w );
	return out;

}

/** How much heat there is, and that times how far off it is. */
@fragment fn fs( i: Corner ) -> @location( 0 ) vec4f {

	let soft = max( 1 - dot( i.at, i.at ), 0 );
	return vec4f( i.much * ( soft * soft ), 0, 0 );

}
