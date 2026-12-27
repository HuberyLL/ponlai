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
@group( 0 ) @binding( 12 ) var<uniform> toward: vec4f;                   // where the sun or the moon stands; w: the second

struct Shown {
	@builtin( position ) clip: vec4f,
	@location( 0 ) at: vec3f,
	@location( 1 ) faces: vec3f,
	@location( 2 ) thick: f32,
	@location( 3 ) spot: vec2f,        // round the sheet and along it, 0 to 1
	@location( 4 ) even: vec3f,        // the light it turns toward the eye, were it white
	@location( 5 ) beam: vec3f,
	@location( 6 ) @interpolate( flat ) which: vec3u,
	@location( 7 ) fresh: f32,         // how much of its ink is still there, however far it has been drawn out
	@location( 8 ) hides: f32,         // how much of the light from all round is left there
	@location( 9 ) @interpolate( flat ) gleams: vec3f,        // the way its skin has to face for its edges to glow
}

fn cellAt( p: vec3f ) -> vec3f { return ( p - box.low ) / ( box.cell * f32( CELLS_ ) ); }

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) sheet: u32 ) -> Shown {

	var out: Shown;
	let i = v % DRAWN_;
	let j = v / DRAWN_;
	let n = cornerOf( sheet * CORNERS, i, j, corners[ sheet * CORNERS + j * ROUND ].ink < 0 );
	out.at = corners[ n ].at;
	out.faces = unfolded( unpack2x16snorm( skins[ n ].faces ) );
	out.thick = skins[ n ].thick;
	out.fresh = smoothstep( 0.05, 0.6, abs( corners[ n ].ink ) );
	out.spot = vec2f( f32( i ) / f32( ROUND ), f32( j ) / f32( ALONG - 1 ) );
	let along = clamp( ( f32( j ) - f32( ASKS_FROM ) ) / f32( ASKS_EACH ), 0, f32( ASKS - 1 ) );
	let a = 2 * ( sheet * ASKS + min( u32( along ), ASKS - 2 ) );
	let t = along - f32( min( u32( along ), ASKS - 2 ) );
	let left = textureSampleLevel( shade, softly, cellAt( out.at ), 0 );
	out.even = mix( lights[ a ].rgb, lights[ a + 2 ].rgb, t ) * left.y;
	out.beam = mix( lights[ a + 1 ].rgb, lights[ a + 3 ].rgb, t ) * left.x;
	out.hides = left.y;
	let lot = chances( vec3u( sheets[ sheet ].own, 71, sheets[ sheet ].brew ), 0 );
	out.gleams = normalize( vec3f( lot.x, 0.8 * lot.y, lot.z ) * 2 - vec3f( 1, 1, 1 ) + 1e-3 );
	out.which = vec3u( sheets[ sheet ].brew, sheets[ sheet ].own, sheets[ sheet ].what );
	out.clip = eye.toClip * vec4f( out.at, 1 );
	out.clip += vec4f( eye.jitter.xy * out.clip.w, 0, 0 );
	return out;

}

/** How deep the ink lies along the ray, and how much of the light of its edges is seen there (just within an outline: on the outline itself one would see the corners, as beads). Its skin glows: so that light, too, lies deepest where a fold turns its side to the eye, and draws the fold as one long line; a little of it runs along where the skin has become too thin and comes apart. */
struct Deep { deep: f32, edge: f32 }
fn deepAt( s: Shown ) -> Deep {

	let b = brews[ s.which.x ];
	let faces = abs( dot( normalize( s.faces ), normalize( s.at - eye.at.xyz ) ) );
	let c = max( faces, 0.12 );
	// (streaks are drawn out along the way it went)
	let lumps = lumpsAt( vec3f( s.spot.x * 2, s.spot.y * 0.16, f32( s.which.y ) * 0.137 ) );
	let wide = fwidth( s.spot.x ) * 2;
	let thick = s.thick * exp( b.fine * clamp( 1.6 - 24 * wide, 0, 1 ) * 2.4 * lumps.x );
	let l = log( max( s.thick, 1e-5 ) / b.tears ) + 0.9 * b.fine * lumps.x;
	// (a line no thinner than a pixel, and as much the fainter as it is wider than it should be)
	let line_ = max( 1.2 * fwidth( l ), 0.1 );
	let torn = pow( max( 1 - abs( l ) / line_, 0 ), 2 ) * min( 0.2 / line_, 1 );
	// Every fold's outline is a closed line, and all of it alight would look drawn round. So each glows only where it faces one
	// way, a short part of its outline, that wanders and is gone as the sheet turns; and there it comes and goes.
	let n = normalize( s.faces );
	let arc = smoothstep( 0.3, 0.95, dot( n, s.gleams ) );
	let comes = smoothstep( - 0.1, 0.5, lumpsAt( vec3f( s.spot.x * 1.5, s.spot.y * 0.8 - 0.12 * toward.w, f32( s.which.y ) * 0.271 + 0.3 ) ).y );
	let bright = comes * mix( 0.03, 1, arc );
	// (what lies flat on the ground is all seen from the side: it would be nothing but light)
	let lies = 1 - smoothstep( 0.8, 0.97, abs( normalize( s.faces ).y ) );
	if ( s.which.z == BUBBLE ) {

		// (a wall so thin that only its rim shows, just within the outline: on the outline itself the corners would)
		let rim = pow( 1 - faces, 3 ) * smoothstep( 0.0, 0.3, faces );
		return Deep( s.thick * ( 0.4 + 3 * rim ), 0.05 * rim );

	}
	if ( s.which.z != SHEET ) { return Deep( s.thick / c, 0.07 * pow( 1 - faces, 3 ) * smoothstep( 0.0, 0.3, s.thick ) ); }
	return Deep( thick * mix( 0.25, 1, smoothstep( - 0.6, 0.6, l ) ) / c, ( 2.2 * pow( 1 - faces, 5 ) * smoothstep( 0.0, 0.22, faces ) * exp( - 0.8 * s.thick ) * ( 1 - exp( - 3 * s.thick ) ) * lies + 0.08 * torn ) * bright * s.fresh );

}

/** So thin it is not there: what has not been let go yet, or is over. */
const NONE = 1e-4;

/** From where to where it lies, metres off. */
@fragment fn ranged( s: Shown ) -> @location( 0 ) vec4f {

	if ( s.thick < NONE ) { discard; }
	let far = distance( s.at, eye.at.xyz );
	return vec4f( - far, far, 0, 0 );

}

fn sliceOf( s: Shown, range: vec2f ) -> f32 { return clamp( ( distance( s.at, eye.at.xyz ) + range.x ) / max( range.x + range.y, 1e-4 ), 0, 1 ) * SLICES; }

struct Told { @location( 0 ) nearer: vec4f, @location( 1 ) farther: vec4f }
/** Of each how much of it lies before the end of every slice. */
@fragment fn summed( s: Shown ) -> Told {

	let deep = deepAt( s ).deep;
	if ( s.thick < NONE ) { discard; }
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
	let tint = 1 - 0.6 * cos( 4 * PI * 1.4 * film * sqrt( 1 - ( 1 - c * c ) / 1.96 ) / vec3f( 640, 540, 450 ) );
	let h = normalize( toward.xyz - d );
	let a2 = mix( 0.02, 0.003, wet );
	let nh = max( dot( n, h ), 0 );
	let k = nh * nh * ( a2 - 1 ) + 1;
	let c1 = dot( d, toward.xyz );
	let g = 1 + AHEAD * AHEAD - 2 * AHEAD * c1;
	let beam = s.beam * ( 4 * PI * g * sqrt( g ) / ( 1 - AHEAD * AHEAD ) );
	let m = reflect( d, n );
	// (a narrow strip of open sky along each roll, faint, and lost here and there: without it what lies deep is one black. Of that
	// sky more gets in than of all the light from round it)
	let strip = exp( - pow( ( m.y - 0.55 ) / 0.13, 2 ) ) * smoothstep( - 0.2, 0.4, lumpsAt( vec3f( s.spot * vec2f( 1.5, 0.7 ), f32( s.which.y ) * 0.19 + 0.6 ) ).x );
	return tint * ( s.even * ( 0.12 * strip * pow( max( s.hides, 0.05 ), - 0.6 ) ) + beam * ( a2 / ( PI * k * k ) * max( dot( n, toward.xyz ), 0 ) * 0.25 * ( 0.04 + 0.96 * pow( 1 - max( dot( h, toward.xyz ), 0 ), 5 ) ) / max( c, 0.2 ) ) + s.even * ( f * mix( 0.3, 2.2, smoothstep( - 0.3, 0.8, m.y ) ) ) );

}

@fragment fn fs( s: Shown ) -> @location( 0 ) vec4f {

	let b = brews[ s.which.x ];
	let pixel = vec2u( s.clip.xy );
	let ink = deepAt( s );
	if ( s.thick < NONE ) { discard; }
	let deep = ink.deep;
	let at = min( sliceOf( s, textureLoad( ranges, pixel, 0 ).xy ), SLICES - 1e-3 );
	let a = textureLoad( nearer, pixel, 0 );
	let c = textureLoad( farther, pixel, 0 );
	var sums = array<f32, 9>( 0, a.x, a.y, a.z, a.w, c.x, c.y, c.z, c.w );
	let k = u32( at );
	let f = at - f32( k );
	// (less what it has told of itself)
	let before = max( mix( sums[ k ], sums[ k + 1 ], f ) - deep * f * ( 1 - f ), 0 );
	let own = 1 - exp( - b.takes * deep );
	// Light that comes back from deep in it has gone through it twice: where there is much of it it is black, where there is
	// little a grey breath, and only between the two does it show its colour.
	let grey = dot( b.body, vec3f( 0.35 ) ) * vec3f( 0.95, 0.88, 1.1 );
	let sends = mix( grey, b.body, smoothstep( 0.1, 0.9, deep ) ) * exp( - 0.5 * deep ) * ( s.even + s.beam ) + b.core * exp( - 0.35 * deep );
	let d = normalize( s.at - eye.at.xyz );
	let small = s.which.z != SHEET;
	// (a thread is too thin to mirror anything one could see)
	let thread = s.which.z == DROP && s.spot.y < f32( THREAD ) / f32( ALONG );
	let faces = abs( dot( normalize( s.faces ), d ) );
	let wet = select( select( 0.6, 0.05, thread ), 0.35 * smoothstep( 0.0, 0.3, faces ), s.which.z == BUBBLE );
	let sheen = select( b.sheen * own * mix( 1, 0.4, smoothstep( 0.8, 0.97, abs( normalize( s.faces ).y ) ) ), vec3f( wet ), small ) * sheenOf( b, s, d, select( 0.0, 1.0, small ) );
	return vec4f( ( sends * own + b.edge * ink.edge + sheen ) * exp( - b.takes * before ), 0 );

}

/** As the sun sees it: a shade that is as dark as it is thick, out of points that are there or not. They are spread as evenly as can be (Bayer, An Optimum Method for Two-Level Rendition of Continuous-Tone Pictures, 1973), so that no specks are seen, and each sheet has its own. */
@group( 0 ) @binding( 26 ) var<uniform> cast_: Cast;
@vertex fn sunward( @builtin( vertex_index ) v: u32, @builtin( instance_index ) sheet: u32 ) -> Shown {

	var out: Shown;
	let j = v / DRAWN_;
	let n = cornerOf( sheet * CORNERS, v % DRAWN_, j, corners[ sheet * CORNERS + j * ROUND ].ink < 0 );
	out.at = corners[ n ].at;
	out.faces = unfolded( unpack2x16snorm( skins[ n ].faces ) );
	out.thick = skins[ n ].thick;
	out.which = vec3u( 0, sheet, 0 );
	// (a little farther from the sun than it is: what lies on the ground would shade that in specks)
	let q = vec4f( out.at - 0.04 * toward.xyz, 1 );
	out.clip = vec4f( dot( cast_.u, q ), dot( cast_.v, q ), dot( cast_.d, q ), 1 );
	return out;

}
@fragment fn shaded( s: Shown ) {

	let deep = s.thick / max( abs( dot( normalize( s.faces ), toward.xyz ) ), 0.12 );
	let p = vec2u( s.clip.xy ) + vec2u( s.which.y, s.which.y / 4 );
	let x = p.x ^ p.y;
	let place = ( ( x & 1u ) << 3u ) | ( ( p.y & 1u ) << 2u ) | ( x & 2u ) | ( ( p.y & 2u ) >> 1u );
	if ( ( f32( place ) + 0.5 ) / 16 > 1 - exp( - deep ) ) { discard; }

}
