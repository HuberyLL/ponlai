// needs: common.wgsl, mist.wgsl, speck.wgsl
// Filings over a frame: each a hair of steel, sharp near by; one that is finer than a pixel is as wide as that and so much fainter.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> filings: array<Speck>;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) across: vec2f, @location( 1 ) @interpolate( flat ) sends: vec4f, @location( 2 ) @interpolate( flat ) hides: f32 }

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) i: u32 ) -> Corner {

	let s = filings[ i ];
	let none = Corner( vec4f( 0, 0, 2, 1 ), vec2f( 0 ), vec4f( 0 ), 0 );
	if ( s.cover <= 0 ) { return none; }
	let a = eye.toClip * vec4f( s.from_, 1 );
	let b = eye.toClip * vec4f( s.to, 1 );
	if ( min( a.w, b.w ) < 0.1 ) { return none; }
	let half = vec2f( eye.right.w, eye.up.w ) * 0.5;
	let way = b.xy / b.w * half - a.xy / a.w * half;
	let along = way / max( length( way ), 1e-3 );
	let end = select( a, b, ( v & 1 ) == 1 );
	let wide = s.wide * half.y / ( length( eye.up.xyz ) * end.w );
	let drawn = max( wide, 0.5 ) + 0.5;
	let side = f32( v >> 1 ) * 2 - 1;
	let far = mix( s.from_, s.to, 0.5 ) - eye.at.xyz;
	let span = spanSeen( eye, normalize( far ), length( far ) );
	return Corner( vec4f( end.xy + ( vec2f( - along.y, along.x ) * ( side * drawn ) / half + eye.jitter.xy ) * end.w, end.zw ), vec2f( side * drawn, wide ), vec4f( s.light * exp( - mist.thick * ( span.y - span.x ) ), s.cover ), select( 1.0, 0.0, s.white <= 0 ) );

}

@fragment fn fs( i: Corner ) -> @location( 0 ) vec4f {

	let off = abs( i.across.x );
	let shown = clamp( max( i.across.y, 0.5 ) + 0.5 - off, 0, 1 ) * min( 2 * i.across.y, 1 ) * i.sends.a;
	// (round as it is, it is bright along its middle)
	let round_ = mix( 1.0, 1.3 - 0.9 * off / max( i.across.y, 0.5 ), clamp( i.across.y - 0.5, 0, 1 ) );
	return vec4f( i.sends.rgb * max( round_, 0.1 ), i.hides ) * shown;

}
