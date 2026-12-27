// needs: common.wgsl, mist.wgsl, lumps.wgsl, speck.wgsl, shape.wgsl, curled.wgsl, power.wgsl, windflow.wgsl
// The films as the eye sees them: their lines, each a ribbon that faces the eye. It is dense in its middle, and has a thin skirt that
// reaches to the lines beside it, so all of them together are a gauze. A line that is thinner than a pixel is as wide as one and as much
// thinner; and where a film is seen along itself its lines lie close together: so its folds are bright and what lies open is
// hardly there. All of them are added up, how much they stop and what they send, and laid over the frame at once (windover.wgsl):
// which is before the other does not matter to what is so thin.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> places: array<vec4f>;
@group( 0 ) @binding( 2 ) var<storage, read> films: array<Film>;
@group( 0 ) @binding( 3 ) var<storage, read> asked: array<Speck>;
@group( 0 ) @binding( 4 ) var<storage, read> powers: array<Power>;

struct Corner {
	@builtin( position ) clip: vec4f,
	@location( 0 ) light: vec3f,
	@location( 1 ) far: f32,
	@location( 2 ) across: f32,        // how far off the line, pixels
	@location( 3 ) wide: vec2f,        // half how wide the line is, and how far its skirt reaches
	@location( 4 ) thick: vec2f,       // and how much each of them stops
}

/** The least half width that a line and a skirt are drawn with, pixels; and how far out a line is drawn, over its half width. */
const LEAST = 0.62;
const EDGE = 1.7;

struct Shown { at: vec2f, clip: vec4f }
/** Where a place is in the picture, pixels. */
fn shownAt( n: u32, half: vec2f ) -> Shown {

	let c = eye.toClip * vec4f( places[ n ].xyz, 1 );
	return Shown( c.xy / max( c.w, 0.05 ) * half, c );

}

/** One line of a film from end to end. */
@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) line_: u32 ) -> Corner {

	var out: Corner;
	out.clip = vec4f( 0, 0, 2, 1 );
	let which = line_ / ROWS;
	let film = films[ which ];
	if ( film.much <= 0 ) { return out; }
	let row = line_ % ROWS;
	let k = v / 2;
	let n = line_ * ALONG + k;
	let half = vec2f( eye.right.w, eye.up.w ) * 0.5;
	let here = shownAt( n, half );
	let before = max( k, 1 ) - 1;
	let after = min( k + 1, ALONG - 1 );
	let a = shownAt( line_ * ALONG + before, half );
	let b = shownAt( line_ * ALONG + after, half );
	if ( min( here.clip.w, min( a.clip.w, b.clip.w ) ) < 0.12 ) { return out; }
	let along = b.at - a.at;
	let u = select( vec2f( 0, 1 ), along / max( length( along ), 1e-6 ), length( along ) > 1e-3 );
	let across = vec2f( - u.y, u.x );
	let pixels = half.y / length( eye.up.xyz ) / here.clip.w;       // to a metre there
	// how far off the lines beside it are, seen from here
	var gap = 0.0;
	if ( row > 0 ) { gap += abs( dot( shownAt( n - ALONG, half ).at - here.at, across ) ); }
	if ( row + 1 < ROWS ) { gap += abs( dot( shownAt( n + ALONG, half ).at - here.at, across ) ); }
	gap /= select( 1.0, 2.0, row > 0 && row + 1 < ROWS );
	// (few are as thick as they may be)
	let lot = chances( vec3u( film.own, row, 88 ), 0 ).x;
	let fine = powers[ film.form ].fine * mix( 0.4, 1.2, lot * lot ) * film.stout * mix( 0.3, 1, swellOf( film, placeAlong( film, f32( k ) / f32( ALONG - 1 ) ) ) ) * pixels;
	out.wide = vec2f( max( fine, LEAST ), max( gap, 2 * LEAST ) );
	// What is drawn out grows thin; but not as thin as that, for it has drawn in smoke from beside it.
	let was = placeAlong( film, f32( after ) / f32( ALONG - 1 ) ) - placeAlong( film, f32( before ) / f32( ALONG - 1 ) );
	let much = places[ n ].w * pow( clamp( was / max( distance( places[ line_ * ALONG + before ].xyz, places[ line_ * ALONG + after ].xyz ), 1e-6 ), 0.05, 3.0 ), 0.6 );
	// (between the lines there is as much of it as they are apart where the film lies flat)
	out.thick = much * vec2f( fine / out.wide.x, film.gauze * 2 * film.broad * pixels / f32( ROWS ) / out.wide.y );
	let reach = max( EDGE * out.wide.x, out.wide.y );
	let side = f32( v & 1 ) * 2 - 1;
	let place = here.at + across * ( side * reach );
	let way = places[ n ].xyz - eye.at.xyz;
	out.far = length( way );
	let span = spanSeen( eye, way / out.far, out.far );
	let p = min( f32( k ) / f32( ALONG - 1 ), 0.9999 ) * f32( ASKED - 1 );
	let first = which * ASKED + u32( p );
	out.light = mix( asked[ first ].light, asked[ first + 1 ].light, fract( p ) ) * exp( - mist.thick * ( span.y - span.x ) );
	out.across = side * reach;
	out.clip = vec4f( ( place / half + eye.jitter.xy ) * here.clip.w, here.clip.zw );
	return out;

}

struct Laid { @location( 0 ) sends: vec4f, @location( 1 ) lies: vec4f }

@fragment fn fs( i: Corner ) -> Laid {

	let q = i.across / i.wide.x;
	let thick = ( i.thick.x * exp( - 2 * q * q ) + i.thick.y * max( 1 - abs( i.across ) / i.wide.y, 0 ) ) * smoothstep( 0.15, 0.4, i.far );
	return Laid( vec4f( i.light * thick, thick ), vec4f( thick * i.far, 0, 0, 0 ) );

}
