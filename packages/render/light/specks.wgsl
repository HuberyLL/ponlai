// needs: common.wgsl, mist.wgsl, speck.wgsl; and how many pixels the picture has that they are drawn into ( `pictured`: specks-own.wgsl or specks-late.wgsl )
// Small things in the air, drawn as they moved while a frame was open: round where they stood still, else
// drawn out. One that is smaller than a pixel is drawn as wide as a pixel and as much fainter, so that it
// does not flash as it goes from one to the next. What is very near is out of focus, as in any lens.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> specks: array<Speck>;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) at: vec2f, @location( 1 ) @interpolate( flat ) sends: vec4f, @location( 2 ) @interpolate( flat ) shape: vec4f }

/** The lens: half how wide it is open, and what it is set on, metres. */
const OPEN = 0.004;
const FOCUS = 5.0;
/** The least a thing's edge is blurred, pixels. */
const EDGE = 0.9;

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) i: u32 ) -> Corner {

	let s = specks[ i ];
	var out: Corner;
	out.clip = vec4f( 0, 0, 2, 1 );
	if ( s.cover <= 0 ) { return out; }
	let a = eye.toClip * vec4f( s.from_, 1 );
	let b = eye.toClip * vec4f( s.to, 1 );
	if ( min( a.w, b.w ) < 0.12 ) { return out; }
	let half = pictured() * 0.5;
	let from_ = a.xy / a.w * half;
	let along = b.xy / b.w * half - from_;
	let long = length( along );
	let far = 0.5 * ( a.w + b.w );
	let pixels = half.y / length( eye.up.xyz );       // to a metre, a metre away
	let wide = s.wide / far * pixels;
	let blur = max( max( abs( 1 / far - 1 / FOCUS ) * OPEN * pixels, s.soft * wide ), EDGE );
	// (its edge fades from `inner` on over `fades`; what that spreads it over is taken from how much it hides)
	let inner = max( wide - blur, 0 );
	let fades = wide + blur - inner;
	let drawn = ( 2 * inner + fades ) * long + PI * ( inner * inner + fades * ( inner + 0.3 * fades ) );
	let share = min( ( 2 * wide * long + PI * wide * wide ) / drawn, 1 );
	let reach = inner + fades;
	let corner = vec2f( f32( v & 1 ), f32( ( v >> 1 ) & 1 ) );
	let u = select( vec2f( 1, 0 ), along / max( long, 1e-6 ), long > 1e-3 );
	let at = vec2f( mix( - reach, long + reach, corner.x ), mix( - reach, reach, corner.y ) );
	let place = from_ + u * at.x + vec2f( - u.y, u.x ) * at.y;
	let end = select( a, b, corner.x > 0.5 );
	let way = mix( s.from_, s.to, 0.5 ) - eye.at.xyz;
	let span = spanSeen( eye, normalize( way ), length( way ) );
	// (not shifted with the picture from frame to frame: its edges are soft as it is, and a frame draws only
	// its own piece of the way it goes, so that the pieces would no longer lie on one line)
	out.clip = vec4f( place / half * end.w, end.zw );
	out.at = at;
	out.sends = vec4f( s.light * exp( - mist.thick * ( span.y - span.x ) ), min( s.cover * share, 1 ) );
	// (what only shines and turns no light back hides nothing: where such things lie over one another they are brighter)
	out.shape = vec4f( long, inner, fades, select( 1.0, 0.0, s.white <= 0 ) );
	return out;

}

fn sent( i: Corner ) -> vec4f {

	let off = length( vec2f( max( max( - i.at.x, i.at.x - i.shape.x ), 0 ), i.at.y ) );
	let shown = 1 - smoothstep( 0.0, 1.0, ( off - i.shape.y ) / i.shape.z );
	return vec4f( i.sends.rgb, i.shape.w ) * ( i.sends.a * shown );

}
@fragment fn fs( i: Corner ) -> @location( 0 ) vec4f { return sent( i ); }
