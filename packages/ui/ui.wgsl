// How the interface is drawn: every mark of a frame in one draw, over the picture it lies on.
//
// A mark's colours are the screen's own (after the tone mapping). What a mark says must be read on
// any picture: `laid` asks the picture's own surroundings (`ground`, the picture blurred, with how
// uneven it is) how much of a shade the mark needs, and gives it no more. On a dark, even ground it
// gives none.

struct Frame { size: vec2f, k: f32, time: f32, crop: vec4f, still: vec4f, edges: vec4f, more: vec4f }
/** `m`: which kind, how large it is drawn, a seed, how deep its shade; `pane`: the window it is seen through, units, its edges as soft as `n.x`; `n.yz` a land's size, metres, or how far along a stroke another colour has come in, and which */
struct Mark { ink: vec4f, a: vec4f, b: vec4f, m: vec4f, pane: vec4f, n: vec4f }

@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var<storage, read> marks: array<Mark>;
@group(0) @binding(2) var even: sampler;
@group(0) @binding(3) var letters: texture_2d<f32>;
@group(0) @binding(4) var ground: texture_2d<f32>;
@group(0) @binding(5) var picture: texture_2d<f32>;
/** the land of a map: how high it stands, how it falls to the right and down, how well it is known; and its woods */
@group(0) @binding(6) var land: texture_2d<f32>;
@group(0) @binding(7) var woods: texture_2d<f32>;

struct V { @builtin(position) at: vec4f, @location(0) uv: vec3f, @location(1) @interpolate(flat) mark: u32 }

@vertex fn stand( @location(0) at: vec2f, @location(1) uv: vec3f, @location(2) mark: u32 ) -> V {

	let p = at * frame.k / frame.size * 2. - 1.;
	return V( vec4f( p.x, - p.y, 0., 1. ), uv, mark );

}

fn luma( c: vec3f ) -> f32 { return dot( c, vec3f( .2126, .7152, .0722 ) ); }
fn hash( p: vec2f ) -> f32 {

	var q = fract( vec3f( p.xyx ) * .1031 );
	q += dot( q, q.yzx + 33.33 );
	return fract( ( q.x + q.y ) * q.z );

}
fn noise( p: vec2f ) -> f32 {

	let i = floor( p ); let f = p - i; let u = f * f * ( 3. - 2. * f );
	return mix( mix( hash( i ), hash( i + vec2f( 1., 0. ) ), u.x ), mix( hash( i + vec2f( 0., 1. ) ), hash( i + 1. ), u.x ), u.y );

}

/** How bright the picture is right here, over about a letter's stroke: a flame behind one letter is lost in its surroundings' mean. */
fn here( at: vec2f ) -> f32 {

	var l = 0.;
	for ( var i = 0; i < 5; i ++ ) {

		let turn = f32( i ) * 1.2566; let p = ( at + vec2f( cos( turn ), sin( turn ) ) * 2.2 * frame.k ) / frame.size;
		l += luma( textureSampleLevel( picture, even, frame.crop.xy + p * frame.crop.zw, 0. ).rgb ) * .2;

	}
	return l;

}

/** The colour over the picture: `cover` of the ink, and `near` it a shade as deep as the ground asks for. */
fn laid( at: vec2f, ink: vec4f, cover: f32, near: f32, halo: f32 ) -> vec4f {

	if ( halo <= 0. ) { let a = clamp( cover, 0., 1. ) * ink.a; return vec4f( ink.rgb * a, a ); }
	// (over a page the ground is the world at rest, dark and even: nothing asks for a shade)
	let awake = 1. - frame.still.a * mix( 1., 1. - smoothstep( .42, .95, at.x / frame.size.x ), frame.more.x );
	let g = textureSampleLevel( ground, even, at / frame.size, 0. ) * mix( .4, 1., awake );
	let l = luma( g.rgb ); let rough = sqrt( max( g.a - l * l, 0. ) ) * awake;
	let pale = smoothstep( .3, .5, luma( ink.rgb ) );
	let spot = here( at ) * mix( .3, 1., awake ); let bright = max( l + rough, spot );
	let asks = mix( 1. - smoothstep( .3, .75, min( l - rough, spot ) ), smoothstep( .1, .6, bright ), pale );
	let shade = mix( mix( g.rgb, vec3f( 1. ), .6 ), g.rgb * .26, pale );
	let a = clamp( cover, 0., 1. ) * ink.a;
	let h = ( 1. - a ) * clamp( near * halo * asks * ( 1. + 2.6 * pale * smoothstep( .15, .5, spot - l ) ), 0., mix( .78, .94, pale * smoothstep( .15, .5, spot - l ) ) ) * ink.a;
	return vec4f( ink.rgb * a + shade * h, a + h );

}

/** How much of a mark is seen through its window here. */
fn seen( m: Mark, at: vec2f ) -> f32 {

	let p = at / frame.k; let d = clamp( min( p - m.pane.xy, m.pane.zw - p ) / m.n.x, vec2f( 0. ), vec2f( 1. ) ); let s = d * d * ( 3. - 2. * d );
	return s.x * s.y;

}

// ---- a brush's stroke: uv.x along it, uv.y how far from its middle, uv.z half its width there (each runs evenly from one end of a piece to the other, so an edge is straight there; their quotient would not be)

fn stroke( m: Mark, v: V, aa: f32 ) -> vec4f {

	// (a broad stroke is seen on anything: the broader it is, the less shade it needs)
	let needs = mix( 1., .3, smoothstep( 4., 13., m.a.w ) );

	let along = v.uv.x; let r = max( v.uv.z, .02 ); let x = v.uv.y / r; let wide = m.a.w; let seed = m.m.z;
	let s = along / wide;
	let side = select( 0., 9.7, x > 0. );
	let fray = ( noise( vec2f( s * 2.3 + seed, side ) ) - .5 ) * .12 + ( noise( vec2f( s * 7.1, side + seed ) ) - .5 ) * .1;
	let within = r - abs( v.uv.y ) + fray * min( r, wide * .5 );
	var cover = smoothstep( - aa, aa, within );
	// the hairs of the brush, each with its own share of the ink
	let hairs = clamp( wide * frame.k * m.m.y * .4, 4., 30. ); let y = x * .5 + .5;
	let hair = noise( vec2f( y * hairs + seed * 3.1, s * .22 ) ) * .62 + noise( vec2f( y * hairs * 2.3 + 40., s * .7 + seed ) ) * .38;
	let wet = mix( 1., m.b.y, smoothstep( m.b.x, 1., along / m.a.x ) ) - m.b.w;
	cover *= smoothstep( - .02, .14, wet - ( hair * 1.25 - .28 ) );
	// where it has been written to, the hairs leave one after another
	cover *= smoothstep( 0., .22, ( m.a.z - along ) / wide - m.b.z * ( hair - .34 ) );
	cover *= smoothstep( 0., .1, ( along - m.a.y ) / wide + .1 );
	// ink stands a little deeper where it pooled
	let pool = smoothstep( .25, .75, noise( vec2f( s * .9 + seed, y * 1.7 ) ) + .22 * smoothstep( .5, .1, 1. - abs( x ) ) );
	// (a stroke as broad as a hand covers what is under it: there the ink's depth and the brush's hairs are in its colour)
	let broad = smoothstep( 16., 34., wide * m.m.y ) * smoothstep( .5, .8, m.ink.a );
	cover *= mix( mix( .84, 1., pool ), 1., broad );
	let trace = noise( vec2f( y * hairs * 1.6 + seed * 1.7, s * .3 + seed ) ) * .6 + noise( vec2f( y * hairs * 3.4 + seed, s * .5 ) ) * .4;
	// (hairs come of a brush that is drawn along: a small press of it, a petal, has none)
	let drawn = max( smoothstep( 1.5, 2.5, m.a.x / wide ), smoothstep( 40., 60., wide * m.m.y ) );
	let tone = mix( 1., ( .8 + .2 * pool ) * mix( mix( 1., .8, drawn ), 1., smoothstep( .28, .56, trace ) ), broad );
	// another colour that comes in from the stroke's end runs ahead along some hairs and lags on others
	let come = smoothstep( - .5, .5, ( along - m.n.y ) / ( wide * 2.6 ) + ( hair - .45 ) * 1.5 );
	let deep = vec3f( floor( m.n.z / 65536. ), floor( m.n.z / 256. ) % 256., m.n.z % 256. ) / 255.;
	let ink = mix( m.ink.rgb, deep, come );
	let off = max( - within, 0. ); let past = max( m.a.y - along, along - m.a.z );
	let far = length( vec2f( off, max( past, 0. ) ) ) / 4.;
	return laid( v.at.xy, vec4f( ink * tone, m.ink.a ), cover, exp( - far * far ) * step( .01, m.a.z - m.a.y ), m.m.w * needs );

}

// ---- a map's ground: light and shade from how the land falls, lines of equal height, woods, and the line where it meets the sea. a: where its corner lies, units to a metre, how far it is drawn yet; b: from where, how strong its shades, how strong its lines

/** The survey between its places, without a corner in it (a cubic spline, by four looks). */
fn surveyed( uv: vec2f ) -> vec4f {

	let size = vec2f( textureDimensions( land ) ); let p = uv * size - .5; let i = floor( p ); let f = p - i; let r = 1. - f;
	let w1 = ( 4. - 6. * f * f + 3. * f * f * f ) / 6.; let w3 = f * f * f / 6.; let a = r * r * r / 6. + w1; let b = 1. - a;
	let p0 = ( i - .5 + w1 / a ) / size; let p1 = ( i + 1.5 + w3 / b ) / size;
	return ( textureSampleLevel( land, even, p0, 0. ) * a.x + textureSampleLevel( land, even, vec2f( p1.x, p0.y ), 0. ) * b.x ) * a.y + ( textureSampleLevel( land, even, vec2f( p0.x, p1.y ), 0. ) * a.x + textureSampleLevel( land, even, p1, 0. ) * b.x ) * b.y;

}

const SUN = vec3f( - .5, - .6, .625 );

/** A wood as its crowns are seen from above: how much of one is here, and how it is lit. `p` in crowns. */
fn crowns( p: vec2f, size: vec2f ) -> vec2f {

	var best = vec2f( 0. ); var top = 0.; let c = floor( p );
	for ( var n = 0; n < 9; n ++ ) {

		let cell = c + vec2f( f32( n % 3 ), f32( n / 3 ) ) - 1.; let luck = hash( cell + 3.7 );
		let at = cell + .5 + ( vec2f( hash( cell ), hash( cell + 19.3 ) ) - .5 ) * .8; let r = .46 + .36 * luck; let d = ( p - at ) / r; let q = dot( d, d ) * ( .55 + .95 * noise( p * 2.6 + luck * 40. ) );
		if ( q > 1.3 || textureSampleLevel( woods, even, at / size, 0. ).r < .22 + .5 * hash( cell + 41.1 ) ) { continue; }
		let up = sqrt( max( 1. - q, 0. ) ) + luck;
		if ( up > top ) { top = up; best = vec2f( 1. - smoothstep( .45, 1.15, q ), dot( normalize( vec3f( d * .42 + ( vec2f( noise( p * 3.4 ), noise( p * 3.4 + 31. ) ) - .5 ) * .8, 1. ) ), SUN ) * ( .75 + .4 * luck ) ); }

	}
	return best;

}

fn terrain( m: Mark, at: vec2f ) -> vec4f {

	let p = ( at / frame.k - m.a.xy ) / m.a.z; let size = m.n.yz; let pixel = 1. / ( m.a.z * frame.k ); let unit = 1. / m.a.z;
	let g = surveyed( p / size ); let h = g.x; let steep = length( g.yz ) + 1e-5;
	// what is not known is left empty, and the rest comes as ink runs outwards from where the player is
	let far = distance( p, m.b.xy ) + ( noise( p / 90. ) - .5 ) * 260. + ( noise( p / 24. ) - .5 ) * 90.;
	// (and where words begin beside it and over it, it ends as a wash does, not along a line)
	let s = at / frame.k; let run = ( noise( s / 84. ) - .5 ) * 190. + ( noise( s / 26. ) - .5 ) * 60.; let end = m.pane.z - s.x + run; let head = s.y - m.pane.y + run * .4;
	let there = smoothstep( .05, .6, g.w ) * smoothstep( 0., 220., m.a.w - far ) * smoothstep( 125., 310., end ) * smoothstep( 20., 160., head );
	if ( there <= 0. ) { return vec4f( 0. ); }
	let q = p * .4; let grain = noise( q / 3.1 ) * .5 + noise( q / 1.3 ) * .5; let wash = noise( q / 46. ) * .6 + noise( q / 17. ) * .4;
	var c = vec4f( 0. );
	// each lies over the last
	let ink = m.ink.rgb; let sea = vec3f( .5, .73, .84 ); let dark = vec3f( .02, .035, .055 );
	let dry = smoothstep( - .5, .5, h / ( steep * pixel ) );
	c = lay( c, sea, .15 * exp( min( h, 0. ) / 9. ) * ( 1. - dry ) );
	let lit = dot( normalize( vec3f( - g.yz * 1.5, 1. ) ), SUN ) - SUN.z;
	c = lay( c, ink, ( .1 + .08 * wash ) * dry * mix( .6, 1., m.b.z ) );
	c = lay( c, ink, pow( clamp( lit * 2.3, 0., 1. ), .9 ) * ( .7 + .6 * ( grain - .3 ) ) * m.b.z * dry );
	c = lay( c, dark, clamp( - lit * 1.9, 0., 1. ) * .78 * smoothstep( 0., .5, m.b.z ) * dry );
	// (from far off the crowns run together to a tone)
	let crown = 12.; let near = smoothstep( 4., 8., crown / pixel ); let tree = crowns( p / crown, size / crown );
	let wood = mix( vec2f( smoothstep( .2, .6, textureSampleLevel( woods, even, p / size, 0. ).r ) * .6, .5 ), tree, near );
	c = lay( c, mix( dark, ink, clamp( .16 + ( wood.y - .3 ) * .7, .05, .46 ) ), wood.x * .66 * dry );
	// lines of equal height, broader away from the light, as a brush leans; where they would touch only each fifth is left
	let step = m.m.z; let v = h / step; let gap = step / ( steep * unit ); let lean = clamp( - lit * 2.2, - .35, 1. );
	let one = abs( v - round( v ) ) * gap; let five = abs( v / 5. - round( v / 5. ) ) * gap * 5.; let edge = .6 / frame.k; let worn = smoothstep( .08, .4, grain + .24 );
	let high = smoothstep( .3, .6, v );
	c = lay( c, ink, ( 1. - smoothstep( - edge, edge, one - .42 - .4 * lean ) ) * .5 * smoothstep( 3., 7., gap ) * worn * high * m.b.w * dry );
	c = lay( c, ink, ( 1. - smoothstep( - edge, edge, five - .8 - .7 * lean ) ) * .85 * smoothstep( .8, 2.4, gap ) * worn * high * m.b.w * dry );
	// the shore: one line, pressed where it turns from the light, and three of the water before it
	let off = abs( h ) / ( steep * unit ); let turned = .5 + .5 * dot( g.yz / steep, vec2f( - .45, - .89 ) );
	for ( var i = 0; i < 3; i ++ ) {

		let deep = array( 2.6, 5.8, 9.8 )[ i ]; let line = abs( h + deep ) / ( steep * unit );
		c = lay( c, sea, ( 1. - smoothstep( - edge, edge, line - .55 ) ) * array( .5, .32, .19 )[ i ] * smoothstep( .22, .5, noise( q / 22. + f32( i ) * 7. ) ) );

	}
	c = lay( c, ink, ( 1. - smoothstep( - edge, edge, off - .9 - 1.7 * turned ) ) * .95 * smoothstep( .04, .3, grain + .22 ) );
	return c * there * m.ink.a;

}
/** One colour over another, by so much. */
fn lay( under: vec4f, c: vec3f, much: f32 ) -> vec4f { let a = clamp( much, 0., 1. ); return under * ( 1. - a ) + vec4f( c * a, a ); }

@fragment fn draw( v: V ) -> @location(0) vec4f {

	let m = marks[ v.mark ]; let shown = seen( m, v.at.xy );
	if ( shown <= 0. ) { return vec4f( 0. ); }
	if ( m.m.x < 1.5 ) {

		let g = textureSampleLevel( letters, even, v.uv.xy, 0. ).rg;
		// a brush's own characters and pictures thin out where the hairs ran dry
		let grain = noise( v.at.xy / frame.k * vec2f( .5, .21 ) + m.m.z ) * .6 + noise( v.at.xy / frame.k * vec2f( 1.9, .8 ) ) * .4;
		let cover = g.r * mix( 1., smoothstep( .1, .42, grain + .22 ), m.a.x );
		// what is said faintly is said less faintly on a bright ground
		var ink = m.ink; let bright = luma( textureSampleLevel( ground, even, v.at.xy / frame.size, 0. ).rgb );
		ink.a = 1. - pow( 1. - ink.a, 1. + 1.4 * smoothstep( .15, .55, bright ) );
		return laid( v.at.xy, ink, cover, g.g, m.m.w ) * shown;

	}
	if ( m.m.x > 3.5 ) { return terrain( m, v.at.xy ); }
	return stroke( m, v, .6 / ( frame.k * m.m.y ) ) * shown;

}

// ---- the broad shade under a group of words, as a map: 1 where it is wanted. uv in units from its middle

@fragment fn shade( v: V ) -> @location(0) vec4f {

	let m = marks[ v.mark ]; let q = abs( v.uv.xy ) - m.a.xy; let d = length( max( q, vec2f( 0. ) ) );
	let w = m.ink.a * exp( - 4.5 * d * d / ( m.a.z * m.a.z ) );
	return vec4f( w, 0., 0., 1. );

}
