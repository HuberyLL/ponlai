// needs: common.wgsl, volume.wgsl, writes.wgsl, icefern.wgsl
// Ferns of frost among the scene's things: thin white blades that light goes through.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> ferns: array<Fern>;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) @interpolate( flat ) n: vec3f, @location( 2 ) @interpolate( flat ) faces: vec3f }

/** A place on the stem, `s` of the way along it. */
fn stemAt( f: Fern, s: f32 ) -> vec3f { return f.at + ( f.ahead * s + f.off * ( f.bends * s * s ) ) * f.long; }

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) which: u32 ) -> Corner {

	let f = ferns[ which ];
	if ( f.long <= 0 ) { return Corner( vec4f( 0, 0, 2, 1 ), vec3f( 0 ), vec3f( 0, 1, 0 ), vec3f( 0, 1, 0 ) ); }
	let aside = cross( f.off, f.ahead );
	let far = max( dot( f.at - eye.at.xyz, eye.ahead.xyz ), 0.1 );
	let pixel = far * 2 * length( eye.up.xyz ) / eye.up.w;
	let k = v / 3;
	let c = v % 3;
	var at: vec3f;
	var tilt = 0.0;
	if ( k < 2 * BARBS ) {

		let side = select( - 1.0, 1.0, ( k & 1 ) == 1 );
		let lot = chances( vec3u( f.seed, k, 61 ), 0 );
		let s = ( f32( k / 2 ) + 0.5 + 0.5 * ( lot.x - 0.5 ) ) / f32( BARBS );
		// (a leaf's outline: broadest low down, and it runs out into a point)
		let long = 0.62 * pow( 1 - s, 0.75 ) * smoothstep( - 0.12, 0.3, s ) * mix( 0.6, 1.1, lot.y );
		// (each is a thread, with far more gap than ice between it and the next, and the more so toward the end: from afar they are a veil)
		let half = mix( 0.18, 0.04, s ) / f32( BARBS );
		let foot = stemAt( f, s + select( - half, half, c == 1 ) );
		let goes = f.ahead * 0.5 + aside * ( side * 0.866 ) + f.off * ( select( 0.35, 0.03, f.curls != 0 ) * ( lot.z - 0.35 ) );
		let aside_ = 0.866 * long * f.long * select( 0.0, 1.0, c == 2 );
		at = foot + select( vec3f( 0 ), goes * ( long * f.long ), c == 2 ) - f.off * ( 0.5 * f.curls * aside_ * aside_ );
		tilt = side * mix( 0.2, 0.6, lot.z ) + side * f.curls * 0.4 * long * f.long;

	} else {

		let part = ( k - 2 * BARBS ) / 2;
		// (two triangles: 0 1 2 and 1 3 2, the odd corners on the left, the later two farther on)
		var corners = array<u32, 6>( 0, 1, 2, 1, 3, 2 );
		let corner = corners[ 3 * ( k & 1 ) + c ];
		let end = part + corner / 2;
		let left = ( corner & 1 ) == 1;
		let s = f32( end ) / f32( STEM );
		let half = max( 0.011 * f.long * ( 1 - s ), 0.2 * pixel );
		at = stemAt( f, s ) + aside * select( half, - half, left );

	}
	let n = normalize( f.off + aside * tilt );
	let clip = eye.toClip * vec4f( at, 1 );
	return Corner( clip + vec4f( eye.jitter.xy * clip.w, 0, 0 ), at, n, f.off );

}

@fragment fn fs( i: Corner ) -> Thing {

	let back = dot( i.n, i.at - eye.at.xyz ) > 0;
	let n = select( i.n, - i.n, back );
	return written( Solid( vec3f( 0.52, 0.56, 0.59 ), 0.3, vec3f( 0.36, 0.4, 0.43 ), 0.4, n, n, LEAF | FIRM | ( 4u << 8 ), 1, vec3f( 0 ) ) );

}
