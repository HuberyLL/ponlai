// needs: common.wgsl, mist.wgsl, volume.wgsl, power.wgsl
// Threads of energy, drawn as ribbons that face the eye. What a bit sends out does not hang on how it is drawn: where a
// thread is drawn out it is fainter, where it lies close together brighter, and one that is thinner than a pixel
// is drawn as wide as a pixel and as much fainter. A veil is the same threads drawn so broad that they touch: seen
// along its folds it is bright, as silk is.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> bits: array<Bit>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 4 ) var<storage, read> skeins: array<Skein>;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) sends: vec3f, @location( 1 ) across: f32, @location( 2 ) @interpolate( flat ) hides: f32 }

/** The least half width that is drawn, pixels; and how far out a ribbon is drawn, over its half width. */
const LEAST = 0.62;
const EDGE = 1.7;

struct Shown { at: vec2f, clip: vec4f }
/** Where a bit is in the picture, pixels. */
fn shownAt( n: u32, half: vec2f ) -> Shown {

	let c = eye.toClip * vec4f( bits[ n ].at, 1 );
	return Shown( c.xy / max( c.w, 0.05 ) * half, c );

}

/** One stretch of a thread, from bit to bit. */
@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) stretch: u32 ) -> Corner {

	var out: Corner;
	out.clip = vec4f( 0, 0, 2, 1 );
	let thread = stretch / ( BITS - 1 );
	let from_ = stretch % ( BITS - 1 );
	let first = thread * BITS;
	// (a bit that is not lit is nowhere)
	if ( bits[ first + from_ ].light == 0 || bits[ first + from_ + 1 ].light == 0 ) { return out; }
	let k = from_ + v / 2;
	let own = bits[ first + k ];
	let before = max( k, 1 ) - 1;
	let after = min( k + 1, BITS - 1 );
	let half = vec2f( eye.right.w, eye.up.w ) * 0.5;
	let here = shownAt( first + k, half );
	if ( here.clip.w < 0.12 ) { return out; }
	var a = here;
	var b = here;
	if ( bits[ first + before ].light != 0 ) { a = shownAt( first + before, half ); }
	if ( bits[ first + after ].light != 0 ) { b = shownAt( first + after, half ); }
	if ( min( a.clip.w, b.clip.w ) < 0.12 ) { return out; }
	let s = skeins[ thread / THREADS ];
	let along = b.at - a.at;
	let long = length( along ) / select( 2.0, 1.0, all( a.at == here.at ) || all( b.at == here.at ) );      // from bit to bit
	let u = select( vec2f( 0, 1 ), along / max( length( along ), 1e-6 ), long > 1e-3 );
	let across = vec2f( - u.y, u.x );
	let pixels = half.y / length( eye.up.xyz ) / here.clip.w;       // to a metre there
	var wide = powers[ s.power ].fine * pixels;
	if ( s.veil > 0 ) {

		// as wide as it is to the next ones, seen from here
		let j = thread % THREADS;
		let left = first + k - select( 0, BITS, j > 0 );
		let right = first + k + select( 0, BITS, j + 1 < THREADS );
		var gap = 0.0;
		var many = 0.0;
		for ( var i = 0; i < 2; i ++ ) {

			let n = select( left, right, i == 1 );
			if ( n != first + k && bits[ n ].light != 0 ) {

				gap += abs( dot( shownAt( n, half ).at - here.at, across ) );
				many += 1;

			}

		}
		wide = max( wide, 0.85 * gap / max( many, 1 ) );

	}
	wide = max( wide, LEAST );
	let side = f32( v & 1 ) * 2 - 1;
	let place = here.at + across * ( side * EDGE * wide );
	let way = own.at - eye.at.xyz;
	let far = length( way );
	let span = spanSeen( eye, way / far, far );
	// (its light over the part of the picture that it takes, as large as that is out there)
	let area = max( long, 0.7 ) * wide * 1.2533 / ( pixels * pixels );
	out.clip = vec4f( ( place / half + eye.jitter.xy ) * here.clip.w, here.clip.zw );
	out.sends = opened( own.light ) * ( 1 / ( KEPT * area ) * exp( - mist.thick * ( span.y - span.x ) ) );
	out.across = side * EDGE;
	out.hides = powers[ s.power ].hides;
	return out;

}

@fragment fn fs( i: Corner ) -> @location( 0 ) vec4f { return vec4f( i.sends, max( i.sends.r, max( i.sends.g, i.sends.b ) ) * i.hides ) * exp( - 2 * i.across * i.across ); }
