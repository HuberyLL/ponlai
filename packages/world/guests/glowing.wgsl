// needs: common.wgsl ( of the light ), faces.wgsl
// The light that a solid of an effect gives of itself, embers and what is hot, which each of its pixels says ( writes.wgsl ): added to what falls
// on it. Where the water lies before it nothing is left of that number, and nothing is added. What is thin of a living body tells it beside its
// colours ( body.wgsl `glowTells` ), for it has gone somewhere since the last picture, and says how far where the others say how they glow.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 2 ) var<storage, read_write> sum: array<vec4f>;
@group( 0 ) @binding( 31 ) var<uniform> embers: vec4f;      // x: how brightly feathers glow, over how they do by day

/** How the ends of feathers glow, where they are darkest and where they are hottest ( body.wgsl `glowTells` ): as embers, as the sun, and as a fire. */
const EMBERED = array<array<vec3f, 2>, 3>( array<vec3f, 2>( vec3f( 1, 0.06, 0.006 ), vec3f( 1, 0.3, 0.045 ) ), array<vec3f, 2>( vec3f( 1, 0.22, 0.018 ), vec3f( 1, 0.58, 0.18 ) ), array<vec3f, 2>( vec3f( 1, 0.12, 0.01 ), vec3f( 1, 0.42, 0.08 ) ) );

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( at.xy >= size ) ) { return; }
	let told = textureLoad( moves, at.xy, 0 );
	if ( told.w > SAYS_ITSELF ) { sum[ at.y * size.x + at.x ] += vec4f( told.rgb, 0 ); return; }
	if ( told.w < GUESTS_FROM || ( u32( whats[ u32( told.w + 0.5 ) ].x ) & LEAF ) == 0 ) { return; }
	let own = textureLoad( rests, at.xy, 0 ).y;
	if ( own < 1u << 14 ) { return; }
	let hue = EMBERED[ ( own >> 14 ) - 1 ];
	let much = f32( own & 511 ) / 511;
	sum[ at.y * size.x + at.x ] += vec4f( mix( hue[ 0 ], hue[ 1 ], smoothstep( 0.15, 0.9, f32( ( own >> 9 ) & 31 ) / 31 ) ) * ( 16 * much * much * embers.x ), 0 );

}
