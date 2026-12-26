// needs: common.wgsl, mist.wgsl, volume.wgsl, shape.wgsl
// Another place, seen through a ring as through a window: a picture of it that was taken with the same camera turned
// and opened the same way, so that it is seen where the ring's inside lies and stays behind it when the ring moves.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> through: Through;
@group( 0 ) @binding( 2 ) var picture: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var softly: sampler;

struct Through { second: f32, form: u32, much: f32, bright: f32 }
struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) rim: f32, @location( 1 ) place: vec3f }

/** Slices of a cake: its middle, and two places on the ring. */
@vertex fn vs( @builtin( vertex_index ) v: u32 ) -> Corner {

	let f = formOf( through.form );
	let now = standing( f, 0, through.second );
	let k = v / 3 + v % 3 - 1;
	var at = vec3f( 0 );
	if ( v % 3 > 0 ) { at = beadOf( f.points + k % ( f.long - 1 ) ).at; }
	var out: Corner;
	out.place = vec4f( at, 1 ) * now;
	out.clip = eye.toClip * vec4f( out.place, 1 );
	out.clip += vec4f( eye.jitter.xy * out.clip.w, 0, 0 );
	out.rim = f32( v % 3 > 0 );
	return out;

}

@fragment fn fs( i: Corner ) -> @location( 0 ) vec4f {

	let way = i.place - eye.at.xyz;
	let far = length( way );
	let span = spanSeen( eye, way / far, far );
	let own = textureSampleLevel( picture, softly, i.clip.xy / vec2f( eye.right.w, eye.up.w ), 0 ).rgb;
	// (it is drawn into the ring's own glow at the edge)
	let shown = through.much * smoothstep( 1.0, 0.93, i.rim );
	return vec4f( own * ( through.bright * exp( - mist.thick * ( span.y - span.x ) ) ), 1 ) * shown;

}
