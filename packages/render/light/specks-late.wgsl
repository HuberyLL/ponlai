// They are drawn over a picture of another size, which has no depth of its own ( specks.wgsl ): that of the one they stand in is asked.
@group( 0 ) @binding( 2 ) var<uniform> onto: vec4f;            // how many pixels the picture has
@group( 0 ) @binding( 3 ) var stands: texture_depth_2d;

fn pictured() -> vec2f { return onto.xy; }
@fragment fn late( i: Corner ) -> @location( 0 ) vec4f {

	let at = vec2u( i.clip.xy / onto.xy * vec2f( textureDimensions( stands ) ) );
	if ( textureLoad( stands, at, 0 ) >= i.clip.z ) { discard; }
	return sent( i );

}
