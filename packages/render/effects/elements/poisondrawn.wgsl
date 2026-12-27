// needs: common.wgsl, lumps.wgsl, poison.wgsl
// Sheets of ink as the eye sees them. One that is seen face on is all but clear; where it folds, or turns its edge to the eye,
// the same ink lies deeper along the ray and is dark: that is what makes ink in water look as it does. What lies before what is
// told in slices (after Yuksel and Keyser, Deep Opacity Maps, 2008): so no sheet need be sorted, and those before others hide them.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> brews: array<Brew>;
@group( 0 ) @binding( 2 ) var<storage, read> sheets: array<Sheet>;
@group( 0 ) @binding( 3 ) var<storage, read> corners: array<Corner>;
@group( 0 ) @binding( 4 ) var<storage, read> skins: array<Skin>;
@group( 0 ) @binding( 5 ) var<storage, read> lights: array<vec4f>;      // for each place it is asked at: what comes from all round, and what of the sun or the moon
@group( 0 ) @binding( 6 ) var<uniform> box: Box;
@group( 0 ) @binding( 7 ) var shade: texture_3d<f32>;
@group( 0 ) @binding( 8 ) var softly: sampler;
@group( 0 ) @binding( 9 ) var ranges: texture_2d<f32>;
@group( 0 ) @binding( 10 ) var nearer: texture_2d<f32>;
@group( 0 ) @binding( 11 ) var farther: texture_2d<f32>;
@group( 0 ) @binding( 12 ) var<uniform> toward: vec4f;                   // where the sun or the moon stands; w: which frame of a picture it is

struct Shown {
	@builtin( position ) clip: vec4f,
	@location( 0 ) at: vec3f,
	@location( 1 ) faces: vec3f,
	@location( 2 ) thick: f32,
	@location( 3 ) spot: vec2f,        // round the sheet and along it, 0 to 1
	@location( 4 ) even: vec3f,        // the light it turns toward the eye, were it white
	@location( 5 ) beam: vec3f,
	@location( 6 ) @interpolate( flat ) which: vec3u,
}

fn cellAt( p: vec3f ) -> vec3f { return ( p - box.low ) / ( box.cell * f32( CELLS_ ) ); }

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) sheet: u32 ) -> Shown {

	var out: Shown;
	out.clip = vec4f( 0, 0, 2, 1 );
	let square = v / 6;
	let i = square % ROUND;
	let j = square / ROUND;
	let first = sheet * CORNERS;
	if ( corners[ first + j * ROUND + i ].ink < 0 && i + 1 == ROUND ) { return out; }
	let right = ( i + 1 ) % ROUND;
	if ( skins[ first + j * ROUND + i ].thick + skins[ first + j * ROUND + right ].thick + skins[ first + ( j + 1 ) * ROUND + i ].thick + skins[ first + ( j + 1 ) * ROUND + right ].thick <= 0 ) { return out; }
	let k = v % 6;
	let u = select( 0u, 1u, k == 1 || k == 2 || k == 4 );
	let w = select( 0u, 1u, k == 2 || k == 4 || k == 5 );
	let n = first + ( j + w ) * ROUND + ( i + u ) % ROUND;
	out.at = corners[ n ].at;
	out.faces = unfolded( unpack2x16snorm( skins[ n ].faces ) );
	out.thick = skins[ n ].thick;
	out.spot = vec2f( f32( i + u ) / f32( ROUND ), f32( j + w ) / f32( ALONG - 1 ) );
	let along = clamp( ( f32( j + w ) - 3 ) / 9, 0, f32( ASKS - 1 ) );
	let a = 2 * ( sheet * ASKS + min( u32( along ), ASKS - 2 ) );
	let t = along - f32( min( u32( along ), ASKS - 2 ) );
	let left = textureSampleLevel( shade, softly, cellAt( out.at ), 0 );
	out.even = mix( lights[ a ].rgb, lights[ a + 2 ].rgb, t ) * left.y;
	out.beam = mix( lights[ a + 1 ].rgb, lights[ a + 3 ].rgb, t ) * left.x;
	out.which = vec3u( sheets[ sheet ].brew, sheets[ sheet ].own, sheets[ sheet ].what );
	out.clip = eye.toClip * vec4f( out.at, 1 );
	out.clip += vec4f( eye.jitter.xy * out.clip.w, 0, 0 );
	return out;

}

/** How deep the ink lies along the ray: streaks are drawn out along the way it went. */
fn deepAt( s: Shown ) -> f32 {

	let b = brews[ s.which.x ];
	let d = normalize( s.at - eye.at.xyz );
	let q = vec3f( s.spot.x * 2, s.spot.y * 0.16, f32( s.which.y ) * 0.137 );
	let wide = fwidth( s.spot.x ) * 2;
	let lumps = lumpsAt( q );
	let fine = select( 0, b.fine * clamp( 1.6 - 24 * wide, 0, 1 ), s.which.z == SHEET );
	let thick = s.thick * exp( fine * 2.4 * lumps.x );
	return thick / max( abs( dot( normalize( s.faces ), d ) ), 0.12 );

}

/** Veins: where a noise that is drawn out along the sheet goes through 0, no thinner than a pixel, some bright and most faint. */
fn veins( s: Shown ) -> f32 {

	let a = lumpsAt( vec3f( s.spot.x * 2, s.spot.y * 0.22, f32( s.which.y ) * 0.211 + 0.4 ) );
	let wide = max( 1.3 * fwidth( a.y ), 0.035 );
	let line_ = max( 1 - abs( a.y ) / wide, 0 );
	return select( 0, line_ * line_ * ( 0.035 / wide ) * ( 0.15 + 3 * smoothstep( 0.0, 0.6, a.w ) ), s.which.z == SHEET );

}
const GREEN = vec3f( 2.2, 2.55, 0.04 );

/** From where to where it lies, metres off. */
@fragment fn ranged( s: Shown ) -> @location( 0 ) vec4f {

	let far = distance( s.at, eye.at.xyz );
	return vec4f( - far, far, 0, 0 );

}

fn sliceOf( s: Shown, range: vec2f ) -> f32 { return clamp( ( distance( s.at, eye.at.xyz ) + range.x ) / max( range.x + range.y, 1e-4 ), 0, 1 ) * SLICES; }

struct Told { @location( 0 ) nearer: vec4f, @location( 1 ) farther: vec4f }
/** Of each how much of it lies before the end of every slice. */
@fragment fn summed( s: Shown ) -> Told {

	let deep = deepAt( s );
	let at = sliceOf( s, textureLoad( ranges, vec2u( s.clip.xy ), 0 ).xy );
	return Told( deep * clamp( vec4f( 1, 2, 3, 4 ) - at, vec4f( 0 ), vec4f( 1 ) ), deep * clamp( vec4f( 5, 6, 7, 8 ) - at, vec4f( 0 ), vec4f( 1 ) ) );

}

/** What its wet skin mirrors, of the sun or the moon and of all round, in the colours of a film of oil. */
fn sheenOf( b: Brew, s: Shown, d: vec3f, wet: f32 ) -> vec3f {

	let n = normalize( s.faces ) * select( - 1.0, 1.0, dot( s.faces, d ) < 0 );
	let c = max( - dot( n, d ), 0.05 );
	let f = 0.04 + 0.96 * pow( 1 - c, 5 );
	// (how light of each colour meets itself again that has gone through the film and back)
	let film = mix( 260.0, 520.0, 0.5 + 0.5 * lumpsAt( vec3f( s.spot * vec2f( 1, 0.4 ), f32( s.which.y ) * 0.37 ) ).z );
	let tint = 1 - cos( 4 * PI * 1.4 * film * sqrt( 1 - ( 1 - c * c ) / 1.96 ) / vec3f( 640, 540, 450 ) );
	let h = normalize( toward.xyz - d );
	let a2 = mix( 0.02, 0.003, wet );
	let nh = max( dot( n, h ), 0 );
	let k = nh * nh * ( a2 - 1 ) + 1;
	let c1 = dot( d, toward.xyz );
	let g = 1 + AHEAD * AHEAD - 2 * AHEAD * c1;
	let beam = s.beam * ( 4 * PI * g * sqrt( g ) / ( 1 - AHEAD * AHEAD ) );
	let m = reflect( d, n );
	return tint * ( beam * ( a2 / ( PI * k * k ) * max( dot( n, toward.xyz ), 0 ) * 0.25 * ( 0.04 + 0.96 * pow( 1 - max( dot( h, toward.xyz ), 0 ), 5 ) ) / max( c, 0.2 ) ) + s.even * ( f * mix( 0.3, 2.2, smoothstep( - 0.3, 0.8, m.y ) ) ) );

}

@fragment fn fs( s: Shown ) -> @location( 0 ) vec4f {

	let b = brews[ s.which.x ];
	let pixel = vec2u( s.clip.xy );
	let deep = deepAt( s );
	let at = min( sliceOf( s, textureLoad( ranges, pixel, 0 ).xy ), SLICES - 1e-3 );
	let a = textureLoad( nearer, pixel, 0 );
	let c = textureLoad( farther, pixel, 0 );
	var sums = array<f32, 9>( 0, a.x, a.y, a.z, a.w, c.x, c.y, c.z, c.w );
	let k = u32( at );
	let f = at - f32( k );
	// (less what it has told of itself)
	let before = max( mix( sums[ k ], sums[ k + 1 ], f ) - deep * f * ( 1 - f ), 0 );
	let own = 1 - exp( - b.takes * deep );
	// (hardly at all as a whole: what glows are fine veins in it, that run the way it went)
	let shines = b.glow * ( 0.03 * exp( - 2.5 * s.thick ) * own + veins( s ) * ( 1 - exp( - 5 * s.thick ) ) * exp( - 0.4 * deep ) );
	let sends = b.body * ( s.even + s.beam );
	let sheen = select( b.sheen * own, vec3f( 1 ), s.which.z != SHEET ) * sheenOf( b, s, normalize( s.at - eye.at.xyz ), select( 0.0, 1.0, s.which.z != SHEET ) );
	return vec4f( ( sends * own + shines * GREEN + sheen ) * exp( - b.takes * before ), 0 );

}

/** As the sun sees it: a shade that is as dark as it is thick, out of points that are there or not, other ones in each frame. */
@group( 0 ) @binding( 26 ) var<uniform> cast_: Cast;
@vertex fn sunward( @builtin( vertex_index ) v: u32, @builtin( instance_index ) sheet: u32 ) -> Shown {

	var out: Shown;
	out.clip = vec4f( 0, 0, 2, 1 );
	let i = v / 6 % ROUND;
	let j = v / 6 / ROUND;
	let first = sheet * CORNERS;
	if ( corners[ first + j * ROUND + i ].ink < 0 && i + 1 == ROUND ) { return out; }
	let k = v % 6;
	let n = first + ( j + select( 0u, 1u, k == 2 || k == 4 || k == 5 ) ) * ROUND + ( i + select( 0u, 1u, k == 1 || k == 2 || k == 4 ) ) % ROUND;
	out.at = corners[ n ].at;
	out.faces = unfolded( unpack2x16snorm( skins[ n ].faces ) );
	out.thick = skins[ n ].thick;
	let q = vec4f( out.at, 1 );
	out.clip = vec4f( dot( cast_.u, q ), dot( cast_.v, q ), dot( cast_.d, q ), 1 );
	return out;

}
@fragment fn shaded( s: Shown ) {

	let deep = s.thick / max( abs( dot( normalize( s.faces ), toward.xyz ) ), 0.12 );
	if ( chances( vec3u( vec2u( s.clip.xy ), bitcast<u32>( s.clip.z ) ), 0 ).x > 1 - exp( - deep ) ) { discard; }

}
