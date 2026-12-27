// needs: common.wgsl, mist.wgsl, lumps.wgsl, speck.wgsl, shape.wgsl, curled.wgsl, power.wgsl, windflow.wgsl
// The films as the eye sees them. A film stops the more light the more aslant it is looked through: so its folds are drawn as
// bright lines and what lies open is hardly there. All of them are added up, how much they stop and what they send, and laid
// over the frame at once (windover.wgsl): which is before the other does not matter to what is so thin.
struct Woven { at: vec3f, faces: u32, thick: f32, along: f32, across: f32, spare: f32 }

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> woven: array<Woven>;
@group( 0 ) @binding( 2 ) var<storage, read> films: array<Film>;
@group( 0 ) @binding( 3 ) var<storage, read> asked: array<Speck>;

struct Corner {
	@builtin( position ) clip: vec4f,
	@location( 0 ) way: vec3f,         // from the eye
	@location( 1 ) faces: vec3f,
	@location( 2 ) light: vec3f,
	@location( 3 ) lies: vec3f,        // how thick; how far along, and how far across, metres
	@location( 4 ) @interpolate( flat ) own: vec4f,      // half how long and how broad; where it lies among the lumps; how much is in lines
}

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) strip: u32 ) -> Corner {

	var out: Corner;
	out.clip = vec4f( 0, 0, 2, 1 );
	let which = strip / ( ROWS - 1 );
	let film = films[ which ];
	if ( film.much <= 0 ) { return out; }
	let one = woven[ ( which * ROWS + strip % ( ROWS - 1 ) + ( v & 1 ) ) * ALONG + v / 2 ];
	let clip = eye.toClip * vec4f( one.at, 1 );
	let p = clamp( ( one.along / film.half * 0.5 + 0.5 ) * f32( ASKED ) - 0.5, 0, f32( ASKED ) - 1.001 );
	let first = which * ASKED + u32( p );
	let way = one.at - eye.at.xyz;
	let far = length( way );
	let span = spanSeen( eye, way / far, far );
	out.clip = clip + vec4f( eye.jitter.xy * clip.w, 0, 0 );
	out.way = way;
	out.faces = unfolded( unpack2x16snorm( one.faces ) );
	out.light = mix( asked[ first ].light, asked[ first + 1 ].light, fract( p ) ) * exp( - mist.thick * ( span.y - span.x ) );
	out.lies = vec3f( one.thick, one.along, one.across * film.broad );
	out.own = vec4f( film.half, film.broad, f32( film.own % 1013 ) * 0.61803, film.combed );
	return out;

}

/** Lines, where a smooth field goes through nothing: so they come close together and part again, and never cross. As much on the whole as 1. */
fn lined( n: f32, fine: f32 ) -> f32 { let q = n / fine; return exp( - q * q ) * 0.42 / fine; }

struct Laid { @location( 0 ) sends: vec4f, @location( 1 ) lies: vec4f }

@fragment fn fs( i: Corner ) -> Laid {

	let far = length( i.way );
	let pixel = far * 2 * length( eye.up.xyz ) / eye.up.w;       // how wide one is there, metres
	let facing = abs( dot( normalize( i.faces ), i.way ) ) / far;
	let across = i.lies.z;
	let along = i.lies.y;
	let own = i.own.z;
	// lines of three widths, each as long as the film; those that are finer than a pixel are what they are on the whole
	let wide = lumpsAt( vec3f( across * 5, along * 0.15, own ) );
	let fine = lumpsAt( vec3f( across * 19, along * 0.22, own + 0.37 ) );
	let finest = lumpsAt( vec3f( across * 85, along * 0.5, own + 0.71 ) );
	let bands = smoothstep( - 0.3, 0.45, wide.x );
	let lines = 0.4 * lined( wide.y, 0.1 ) + 0.4 * mix( 1, lined( fine.x, 0.11 ), smoothstep( 0.008, 0.003, pixel ) ) * ( 0.3 + 1.4 * smoothstep( - 0.2, 0.4, fine.z ) ) + 0.2 * mix( 1, lined( finest.x, 0.16 ), smoothstep( 0.0018, 0.0006, pixel ) );
	// It has a head and a long tail, so one sees which way it goes; and its lines do not all begin and end at one place.
	let behind = 0.5 - 0.5 * along / i.own.x - 0.12 * ( 0.5 + wide.z );
	let ends = smoothstep( 0.0, 0.1, behind ) * smoothstep( 0.85, 0.15, behind ) * smoothstep( 1.0, 0.7, abs( across ) / i.own.y );
	let thick = i.lies.x * mix( 0.15 + 1.6 * bands, 2 * bands * lines, i.own.w ) * ends * smoothstep( 0.15, 0.4, far ) / sqrt( facing * facing + 0.012 );
	return Laid( vec4f( i.light * thick, thick ), vec4f( thick * far, 0, 0, 0 ) );

}
