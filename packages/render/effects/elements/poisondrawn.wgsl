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
	@location( 7 ) fresh: f32,         // how much of its ink is still there, however far it has been drawn out; of a flood, how its lip glows there
	@location( 8 ) hides: f32,         // how much of the light from all round is left there
	@location( 9 ) @interpolate( flat ) gleams: vec3f,        // the way its skin has to face for its edges to glow
	@location( 10 ) @interpolate( flat ) long: f32,           // how long a stroke is, metres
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
	out.fresh = select( smoothstep( 0.05, 0.6, abs( corners[ n ].ink ) ), glowOf( corners[ n ].ink ), sheets[ sheet ].what == FLOOD );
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
	// (what rolls over the ground is seen from above)
	if ( brews[ sheets[ sheet ].brew ].pools > 0.5 ) { out.gleams.y = abs( out.gleams.y ); }
	if ( sheets[ sheet ].what == SHEET && corners[ n ].ink < 0 ) { out.gleams *= 0.4; }
	out.long = distance( corners[ sheet * CORNERS + ROUND / 2 ].at, corners[ sheet * CORNERS + CORNERS - ROUND / 2 ].at );
	out.which = vec3u( sheets[ sheet ].brew, sheets[ sheet ].own, sheets[ sheet ].what );
	out.clip = eye.toClip * vec4f( out.at, 1 );
	out.clip += vec4f( eye.jitter.xy * out.clip.w, 0, 0 );
	return out;

}

/** How deep the ink lies along the ray, and how much of the light of its edges is seen there (just within an outline: on the outline itself one would see the corners, as beads). Its skin glows: so that light, too, lies deepest where a fold turns its side to the eye, and draws the fold as one long line; a little of it runs along where the skin has become too thin and comes apart. */
struct Deep { deep: f32, edge: f32 }

/** How the ink of a stroke lies, over how much the brush gave: deepest along the shaft where it bore down, from there it has run out to both sides along the barbs, uneven, and stands a little thicker where it stopped (y: that rim alone; z: whether it is the sharp side of a blade); toward the tip the brush is dry, and its hairs part. */
fn strokeAt( s: Shown, b: Brew ) -> vec3f {

	let a = clamp( 2 * s.spot.x * f32( ROUND ) / f32( ROUND - 1 ) - 1, - 1, 1 );
	let from_shaft = abs( a );
	let y = s.spot.y;
	let own = f32( s.which.y ) * 0.137 + select( 0.0, 0.5, a < 0 );
	let creeps = 0.03 * toward.w;
	// (one that is a blade stops at once on one side, and has run out the farther on the other)
	let cuts = b.keen * f32( a > 0 );
	let runs = b.keen * f32( a < 0 );
	let m = y * s.long - 1.1 * from_shaft * b.pen;
	// (a full brush drags: no barbs, but the tracks of its hairs)
	let drags = saturate( 2 * b.loads - 1 );
	let barbs = lumpsAt( vec3f( m * mix( 5, 0.5, drags ), from_shaft * mix( 0.3, 1.1, drags ) - creeps, own ) ).x + 0.8 * lumpsAt( vec3f( m * mix( 15, 1.2, drags ), from_shaft * mix( 0.35, 3, drags ) - creeps, own + 0.3 ) ).y;
	let ends = 0.74 + 0.1 * ( cuts - runs ) + ( 1 - cuts ) * ( ( 0.34 + 0.2 * runs ) * lumpsAt( vec3f( y * s.long * ( 2.2 - 0.7 * runs ), 0.2 * creeps, own + 0.6 ) ).z + ( 0.12 - 0.04 * runs ) * barbs );
	let wash = smoothstep( ends + mix( 0.3, 0.06, cuts ), ends - mix( 0.2 + 0.6 * runs, 0.02, cuts ), from_shaft );
	let stop = ( from_shaft - ends ) / 0.08;
	let stopped = exp( - stop * stop );
	let bore = a / ( 0.13 + 0.1 * y + 0.5 * cuts );
	let shaft = exp( - bore * bore ) * ( 1 - 0.5 * y );
	let hairs = lumpsAt( vec3f( y * 0.3, a * 1.7, f32( s.which.y ) * 0.211 ) ).w;
	let spent = max( b.loads, 0 );
	let dry = mix( 1, smoothstep( - 0.3, 0.25, hairs + 1.1 * ( 0.8 - y ) - 0.25 * spent ), smoothstep( 0.6 - 0.3 * spent, 0.95, y ) );
	// (where it comes down it leaves a round, rough end)
	let comes = select( 1, smoothstep( 0.0, 0.3, y * s.long / b.pen - 0.9 * a * a - 0.35 * hairs ), b.loads > 0 );
	let there = comes * dry * smoothstep( 1.0, 0.93, from_shaft );
	return vec3f( 1.7 * shaft + wash * ( 0.7 * exp( ( 1.2 - 0.6 * b.keen ) * barbs ) + ( 0.3 + 2 * cuts ) * stopped ), stopped * wash, cuts ) * vec3f( there, there, 1 );

}

/** `glowing`: whether the light of its edges is asked for as well. */
fn deepAt( s: Shown, glowing: bool ) -> Deep {

	let b = brews[ s.which.x ];
	let faces = saturate( abs( dot( normalize( s.faces ), normalize( s.at - eye.at.xyz ) ) ) );
	// How far it is in from where it turns away, metres, as the eye sees it: on a round thing the facing grows as the root of
	// that. So a rim is as wide on a large sheet as on a small one, and never less than a pixel.
	let pixel = distance( s.at, eye.at.xyz ) * 2 * length( eye.right.xyz ) / eye.right.w;
	let inward = faces * pixel / max( 2 * fwidth( faces ), 1e-4 );
	// (brightest a little within the outline: that itself is drawn from corner to corner, and would be a row of beads)
	// (closer than two metres it is seen that ink ends in threads, and glows in finer lines)
	let near = smoothstep( 0.0021, 0.0012, pixel );
	let narrow = mix( 0.0018, 0.0007, near ) + 0.5 * pixel;
	let rim = 1.6 * inward / narrow * exp( - inward / narrow ) * smoothstep( 0.0, 0.12, faces ) * sqrt( 0.004 / narrow );
	// (a veil has a soft rim, and only what is thick a sharp one)
	let c = max( faces, mix( 0.35, 0.12, smoothstep( 0.1, 0.6, s.thick ) ) );
	// Ink is not even: it lies in threads that are drawn out along the way it went, broad ones, finer ones on them, and hair on
	// those (each only where a pixel can show it). Where the sheet is thin they are all there is of it, and lie farther apart.
	let own = f32( s.which.y ) * 0.137;
	// (straight out from the middle of a cap they would be the ribs of a shell: what turns while it spreads draws them out bent)
	let lane = s.spot.x + step( 1e-3, b.clear ) * 0.5 * sqrt( max( s.spot.y, 0 ) );
	let lumps = lumpsAt( vec3f( lane * 2, s.spot.y * 0.16, own ) );
	let wide = fwidth( s.spot.x );
	let tall = fwidth( s.spot.y );
	let hair = vec2f( lumpsAt( vec3f( lane * 6 + 0.15 * lumps.y, s.spot.y * 0.3, own + 0.3 ) ).z, lumpsAt( vec3f( lane * 17 + 0.3 * lumps.y, s.spot.y * 0.5, own + 0.7 ) ).w ) * clamp( vec2f( 1.5 - 60 * wide, 1.5 - 170 * wide ), vec2f( 0 ), vec2f( 1 ) );
	var finest = 0.0;
	if ( near > 0 ) { finest = near * clamp( 1.5 - 480 * wide, 0, 1 ) * lumpsAt( vec3f( lane * 48 + 0.5 * lumps.y, s.spot.y * 1.8, own + 0.1 ) ).x; }
	let threads = lumps.x + 0.8 * hair.x + 0.6 * hair.y + 0.55 * finest * ( 0.4 + 0.9 * smoothstep( - 0.4, 0.4, lumps.y ) );
	let thick = s.thick * exp( 2.4 * b.fine * threads ) * mix( smoothstep( - 0.5, 0.6, threads ), 1, smoothstep( 0.1, 1.0, s.thick ) );
	let l = log( max( s.thick, 1e-5 ) / b.tears ) + 0.9 * b.fine * lumps.x;
	// (a line no thinner than a pixel, and as much the fainter as it is wider than it should be)
	let line_ = max( 1.2 * fwidth( l ), 0.1 );
	// (told here, before all that a flood has none of: it covers more of the picture than anything else of ink)
	if ( s.which.z == FLOOD ) {

		let side = smoothstep( 0.0, 0.3, min( s.spot.x, 31.0 / 32 - s.spot.x ) + 0.05 * hair.x + 0.03 * hair.y );
		// Light comes through at its lip, where it is thinnest: brightest at the very edge and gone two fingers farther in, here
		// and there along it. All else is dark, and smooth: only toward its sides does it come apart in threads.
		if ( ! glowing ) { return Deep( thick * side / c, 0 ); }
		let in_ = max( 1 - s.spot.y, 0 ) * b.enters * OVER_;
		let lip = exp( - in_ / 0.03 ) * smoothstep( 0.0, 1.5 * tall * b.enters * OVER_ + 0.006, in_ );
		let here = 0.08 + 0.92 * smoothstep( - 0.05, 0.4, lumpsAt( vec3f( s.spot.x * 1.6, 0.12 * toward.w, own + 0.45 ) ).y );
		return Deep( thick * side / c, lip * here * side * s.fresh );

	}
	let torn = pow( max( 1 - abs( l ) / line_, 0 ), 2 ) * min( 0.2 / line_, 1 );
	// Every fold's outline is a closed line, and all of it alight would look drawn round. So each glows only where it faces one
	// way, a short part of its outline, that wanders and is gone as the sheet turns; and there it comes and goes.
	// (of a cap that way is across the ray, for only what faces across it is outline: whoever looks sees some of each alight)
	let n = normalize( s.faces );
	let ray = normalize( s.at - eye.at.xyz );
	let gleam = select( s.gleams, normalize( s.gleams - ray * dot( ray, s.gleams ) + vec3f( 0, 1e-4, 0 ) ) * length( s.gleams ), s.which.z == SHEET && b.pools <= 0.5 );
	let arc = smoothstep( select( 0.3, - 0.3, b.pools > 0.5 ), select( 0.95, 0.5, b.pools > 0.5 ), dot( n, gleam ) );
	let comes = smoothstep( - 0.1, 0.5, lumpsAt( vec3f( s.spot.x * 1.5, s.spot.y * 0.8 - 0.12 * toward.w, f32( s.which.y ) * 0.271 + 0.3 ) ).y );
	// (and only on the cap: a stem is seen from the side all along)
	// Where it does not glow it does not end either, but goes over into what is round it, over two centimetres or three:
	// only a rolled up edge is sharp.
	var ends = mix( mix( 0.06, 1, smoothstep( 0.0, 0.026, inward ) ), 1, smoothstep( 0.2, 0.7, dot( n, gleam ) ) );
	// From near, though, that is no even haze: the farther out, the fewer threads are left, and only the strongest get as far as
	// the outline, which is nowhere one whole line. That takes a third of how round the sheet is, by how soon it turns away: a
	// small one that is rolled up is nowhere farther in than that, and with a width of its own would be frayed away whole.
	let bends = 2 * inward / max( faces * faces, 1e-3 );
	let band = clamp( 0.3 * bends, 0.003, 0.02 );
	let strong = 0.5 + 0.9 * lumpsAt( vec3f( lane * 3, s.spot.y * 2.2, own + 0.9 ) ).x + 0.3 * hair.x + 0.45 * hair.y + 0.4 * finest;
	let frays = smoothstep( - 0.12, 0.35, strong + 0.12 - 1.25 * max( 1 - inward / band, 0 ) );
	ends = mix( ends, frays * smoothstep( 0.0008, 0.003, inward ), near );
	// (what is drawn together into a rope has a hundred outlines, and none of them is a rolled up edge; and where there are
	// many thin sheets, not every one glows)
	// (a flat sheet seen from its edge is all outline, and has none that is rolled up)
	let edge = select( smoothstep( 0.5, 0.15, bends ), 1, b.pools > 0.5 );
	let glows = edge * mix( 1, step( fract( f32( s.which.y ) * 0.618 ), 0.45 ), step( 1e-3, b.clear ) );
	let bright = glows * comes * mix( 0.03, 1, arc ) * ( 1 - smoothstep( 0.3, 0.6, s.spot.y ) ) * mix( 1, smoothstep( - 0.25, 0.2, hair.x + 0.5 * finest ) * smoothstep( 0.0015, 0.007, bends ), max( near, b.keen ) );
	// (what lies flat on the ground is all seen from the side: it would be nothing but light)
	let lies = 1 - smoothstep( 0.8, 0.97, abs( normalize( s.faces ).y ) );
	if ( s.which.z == BUBBLE ) {

		// (a wall so thin that only its rim shows, just within the outline: on the outline itself the corners would)
		let wall = pow( 1 - faces, 3 ) * smoothstep( 0.0, 0.3, faces );
		return Deep( s.thick * ( 0.4 + 3 * wall ), 0.05 * wall );

	}
	if ( s.which.z == STROKE ) {

		let ink = strokeAt( s, b );
		let lies_ = s.thick * ink.x;
		// (and its rim glows in long lines, now one side and now the other: in the dark they are what draws it. They are a little
		// wider than those of a cap, which has more of them)
		let wider = ( 0.004 + 0.8 * pixel ) * mix( 1, 0.5, b.keen );
		let rolled = exp( - inward / wider ) * smoothstep( 0.0, 0.15, faces ) * sqrt( 0.006 / wider ) * ( 1 - exp( - 3 * lies_ ) ) * exp( - mix( 0.4, 0.5, b.keen ) * lies_ ) * mix( 0.05, 1, arc );
		let line = smoothstep( mix( 0.05, - 0.05, b.keen ), mix( 0.6, 0.25, b.keen ), lumpsAt( vec3f( s.spot.x * 0.5, s.spot.y * mix( 0.7, 1.7, b.keen ) - 0.1 * toward.w, own + 0.45 ) ).y );
		// (a blade is seen by its black edge: light comes through only where the ink is thin, in short pieces)
		return Deep( lies_ / max( faces, 0.25 ), mix( 1, line, b.keen ) * 0.8 * rolled * comes + 0.35 * mix( line, 0.55 + 0.45 * line, b.keen ) * mix( ink.y, 1.2 * pow( ink.y, 3 ), b.keen ) );

	}
	// (what it wells up in comes apart in streaks, and is not only fainter and fainter)
	if ( s.which.z == WELL ) { return Deep( s.thick * exp( 1.6 * near * threads ) * smoothstep( - 0.35, 0.35, 0.8 * mix( lumps.x, threads, near ) + 1.5 * lumpsAt( s.at * 2.5 ).y + 4.4 * s.thick / mix( 4, 0.8, b.clear ) - 1.6 ) * smoothstep( 0.0, 0.6, faces ) / c, 0 ); }
	if ( s.which.z != SHEET ) { return Deep( 1.6 * s.thick / c, 0 ); }
	// (what lies deep within others stops less, by as much as those stop already: so there is always some of it to be seen through)
	return Deep( thick * ends * mix( 1, s.hides, b.clear ) * mix( 0.25, 1, smoothstep( - 0.6, 0.6, l ) ) / c, ( 1.3 * rim * exp( - select( 0.45, 0.25, b.pools > 0.5 ) * min( s.thick, 2.2 ) ) * ( 1 - exp( - 3 * s.thick ) ) * lies + 0.08 * torn ) * bright * s.fresh );

}

/** So thin it is not there: what has not been let go yet, or is over. */
const NONE = 1e-4;

/** From where to where it lies, metres off. */
@fragment fn ranged( s: Shown ) -> @location( 0 ) vec4f {

	if ( s.thick < NONE ) { discard; }
	let far = distance( s.at, eye.at.xyz );
	return vec4f( - far, far, 0, 0 );

}

/** In which slice it lies, and how far into that. The farthest lies where the last slice begins, not where that ends, or it would not be told at all; and the range is kept in halves of a float, too coarse to part what lies within a finger's thickness. */
fn sliceOf( s: Shown, range: vec2f ) -> f32 { return clamp( ( distance( s.at, eye.at.xyz ) + range.x ) / max( range.x + range.y, 0.02 ), 0, 1 ) * ( SLICES - 1 ); }

struct Told { @location( 0 ) nearer: vec4f, @location( 1 ) farther: vec4f }
/** Of each how much of it lies before the end of every slice. */
@fragment fn summed( s: Shown ) -> Told {

	let deep = deepAt( s, false ).deep;
	if ( s.thick < NONE ) { discard; }
	let at = sliceOf( s, textureLoad( ranges, vec2u( s.clip.xy ), 0 ).xy );
	return Told( deep * clamp( vec4f( 1, 2, 3, 4 ) - at, vec4f( 0 ), vec4f( 1 ) ), deep * clamp( vec4f( 5, 6, 7, 8 ) - at, vec4f( 0 ), vec4f( 1 ) ) );

}

/** What its wet skin mirrors, of the sun or the moon and of all round, in the colours of a film of oil. */
fn sheenOf( b: Brew, s: Shown, d: vec3f, wet: f32 ) -> vec3f {

	let n = normalize( s.faces ) * select( - 1.0, 1.0, dot( s.faces, d ) < 0 );
	// (never over 1, which by its last digit it may be where a skin faces the eye: the power of less than nothing is no number)
	let c = clamp( - dot( n, d ), 0.05, 1 );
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
	let off_strip = ( m.y - 0.55 ) / 0.13;
	let strip = exp( - off_strip * off_strip ) * smoothstep( - 0.2, 0.4, lumpsAt( vec3f( s.spot * vec2f( 1.5, 0.7 ), f32( s.which.y ) * 0.19 + 0.6 ) ).x );
	return tint * ( s.even * ( 0.12 * strip * pow( max( s.hides, 0.05 ), - 0.6 ) ) + beam * ( a2 / ( PI * k * k ) * max( dot( n, toward.xyz ), 0 ) * 0.25 * ( 0.04 + 0.96 * pow( 1 - saturate( dot( h, toward.xyz ) ), 5 ) ) / max( c, 0.2 ) ) + s.even * ( f * mix( 0.3, 2.2, smoothstep( - 0.3, 0.8, m.y ) ) ) );

}

@fragment fn fs( s: Shown ) -> @location( 0 ) vec4f {

	let b = brews[ s.which.x ];
	let pixel = vec2u( s.clip.xy );
	let ink = deepAt( s, true );
	if ( s.thick < NONE ) { discard; }
	let deep = ink.deep;
	let at = sliceOf( s, textureLoad( ranges, pixel, 0 ).xy );
	let a = textureLoad( nearer, pixel, 0 );
	let c = textureLoad( farther, pixel, 0 );
	var sums = array<f32, 9>( 0, a.x, a.y, a.z, a.w, c.x, c.y, c.z, c.w );
	let k = u32( at );
	let f = at - f32( k );
	// (less what it has told of itself)
	let before = max( mix( sums[ k ], sums[ k + 1 ], f ) - deep * f * ( 1 - f ), 0 );
	let own = 1 - exp( - b.takes * deep );
	// Light that comes back from deep in it has gone through it twice: where there is much of it it is all but black, and the less
	// there is the paler, but of its own colour everywhere. (Grey where it is thin, as ink in water is, it was another thing by day
	// than by night.)
	let pale = b.body * mix( vec3f( 1.9, 1.5, 2.0 ), vec3f( 1 ), smoothstep( select( 0.1, - 0.4, s.which.z == FLOOD ), select( 0.9, 0.5, s.which.z == FLOOD ), deep ) );
	// And however much there is, a little comes back from its skin, brown as dried blood, so that one sees how deep it is.
	let hue = mix( pale * exp( - 0.5 * deep ), b.body * select( vec3f( 0.32, 0.26, 0.24 ), vec3f( 0.5, 0.42, 0.3 ), s.which.z == STROKE ), smoothstep( 1.0, 4.0, deep ) * ( 0.55 + select( 0.45, 0.12, s.which.z == FLOOD ) * lumpsAt( vec3f( s.spot.x * 6, s.spot.y * 0.6, f32( s.which.y ) * 0.23 ) ).x ) );
	// (what is turned to the eye is open to the light from there, however much lies behind it)
	let d = normalize( s.at - eye.at.xyz );
	// (the heads of a flood are large and smooth: they are seen to be round by which side of them the light is on)
	let n = normalize( s.faces ) * select( - 1.0, 1.0, dot( s.faces, d ) < 0 );
	let sun = select( 1.0, 0.1 + 2.2 * max( dot( n, toward.xyz ), 0 ), s.which.z == FLOOD );
	let sky = select( 1.0, 0.7 + 0.6 * n.y, s.which.z == FLOOD );
	// (and in the dark by what smoulders in them: most where they face up or the light and along the edge of each film, and nothing
	// in the clefts. In all else it smoulders on the outside, so that every fold is told and its heart is black)
	let smoulder = ( 0.06 + 1.1 * max( dot( n, toward.xyz ), 0 ) + 0.75 * max( n.y, 0 ) + 0.8 * exp( - max( 1 - s.spot.y, 0 ) * b.enters * OVER_ / 0.09 ) ) * mix( 0.25, 1, sqrt( saturate( s.hides ) ) );
	let outside = ( 0.35 + 0.6 * max( n.y, 0 ) + 0.6 * max( dot( n, toward.xyz ), 0 ) ) * mix( 0.05, 1, smoothstep( 0.05, 0.9, s.hides ) );
	let falls = s.even * ( sky * ( 0.25 + 0.75 * s.hides ) / max( s.hides, 0.02 ) ) + s.beam * sun;
	let sends = hue * falls + b.core * exp( - 0.35 * deep ) * select( outside, smoulder, s.which.z == FLOOD );
	let small = s.which.z == BUBBLE || s.which.z == DROP || s.which.z == WELL;
	// (a thread is too thin to mirror anything one could see)
	let thread = s.which.z == DROP && s.spot.y < f32( THREAD ) / f32( ALONG );
	let faces = abs( dot( normalize( s.faces ), d ) );
	// (its rim is left dark: a drop is not a ring)
	let wet = smoothstep( 0.0, 0.35, faces ) * select( select( 0.45, 0.03, thread ) * ( 1 - exp( - deep ) ), 0.35, s.which.z == BUBBLE );
	let sheen = select( b.sheen * own * mix( 1, 0.4, smoothstep( 0.8, 0.97, abs( normalize( s.faces ).y ) ) ), vec3f( wet ), small ) * sheenOf( b, s, d, select( 0.0, 1.0, small ) );
	// (its edges shine by themselves, which is nothing beside the sun; so they shine the more the more light there is about them, as
	// the ink of a marker does, also where it is dark between the folds: they are there at every hour)
	let about = s.even / max( s.hides, 0.02 ) + s.beam;
	return vec4f( ( sends * own + ( b.edge + b.dyed * about ) * ink.edge + sheen ) * exp( - b.takes * before ), 0 );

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
