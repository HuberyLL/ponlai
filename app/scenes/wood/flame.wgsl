// needs: common.wgsl
// A flame sends light and lets all light through: each of its skins adds its own to what lies behind.

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> sends: vec4f;

@vertex fn vs( @location( 0 ) p: vec3f, @location( 2 ) a: vec4f, @location( 3 ) b: vec4f, @location( 4 ) c: vec4f ) -> @builtin( position ) vec4f {

	let at = vec4f( p, 1 );
	let clip = eye.toClip * vec4f( dot( a, at ), dot( b, at ), dot( c, at ), 1 );
	return clip + vec4f( eye.jitter.xy * clip.w, 0, 0 );

}

@fragment fn fs() -> @location( 0 ) vec4f { return sends; }
