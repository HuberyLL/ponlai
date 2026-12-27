// needs: common.wgsl, volume.wgsl, writes.wgsl, watermet.wgsl
// The first skin of the water, written down as a thing is, so that the scene's light finds what it mirrors (Layer.ts).
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> met: array<Met>;

@vertex fn vs( @builtin( vertex_index ) k: u32 ) -> @builtin( position ) vec4f { return vec4f( f32( k & 1 ) * 4 - 1, f32( k >> 1 ) * 4 - 1, 0, 1 ); }

struct Drawn {
	@location( 0 ) front: vec4f,
	@location( 1 ) through: vec4f,
	@location( 2 ) facing: vec4f,
	@location( 3 ) kind: vec4u,
	@location( 4 ) glow: u32,
	@builtin( frag_depth ) depth: f32,
}

@fragment fn fs( @builtin( position ) at: vec4f ) -> Drawn {

	let pixel = vec2u( at.xy );
	let m = met[ ( pixel.y * u32( eye.right.w ) + pixel.x ) * 2 ];
	if ( m.in_ <= 0 ) { discard; }
	let ray = rayOf( eye, pixel );
	let d = normalize( ray );
	var n = facesAs( m.faces );
	// (what faces away by a hair is met at its very edge)
	n = normalize( n - d * max( dot( n, d ) + 0.02, 0 ) );
	let froth = unpack4x8unorm( m.skin ).x;
	let rough = mix( sqrt( spreadOf( pixel, 0, eye ) ), 0.8, froth );
	let s = stands( Solid( vec3f( 0.86, 0.9, 0.92 ) * froth, rough, vec3f( 0.5 * froth ), 0.3, n, n, FIRM | LEAF, 1 - 0.7 * froth, vec3f( 0 ) ) );
	return Drawn( s.front, s.through, s.facing, s.kind, s.glow, length( ray ) * eye.at.w / m.in_ );

}
