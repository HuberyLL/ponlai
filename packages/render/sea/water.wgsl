// water.wgsl: what the water's surface looks like: at each spot a share of the light is mirrored and the rest comes from below.
//
// Which spot a pixel sees spots.wgsl has found out. Which way the water looks there the waves' own pictures tell; the ripples too
// small for a pixel are a roughness, the spread of their slopes. So a spot is many small facets, and each of them mirrors another piece
// of the sky or of what stands round the water (mirrored.wgsl), and lets through what lies under it. A few facets are drawn in each
// pass, those that the eye sees most of the likeliest. The sun is too small to be met so: how many facets send it to the eye is worked out.
//
// Bubbles under the surface send light back before it gets down; foam lies on it and is as white as it is thick.
//!use eye.wgsl
//!use air.wgsl
//!use heavens.wgsl
//!use fresnel.wgsl
//!use read.wgsl
//!use mirrored.wgsl
//!use sunken.wgsl
//!use upright.wgsl
//!use blended.wgsl
//!use sunlit.wgsl
//!use froth.wgsl
//!use lit.wgsl
//!use lands.wgsl

// How much a ripple that leans away from the eye counts all the same.
const LEAST = 1e-3;
const EARTH = 6.371e6;

struct Look {
	toward: vec4f,			// towards the sun; how wide its disc is, half of it, as a slope
	sunlight: vec4f,		// across its own way; the least roughness
	absorb: vec4f,			// what a metre of water takes of a ray; how much of its own light it still has where the sun is shut out
	fill: vec4f,			// how soon its own light fills one; the level of the lowest ground
	deep: vec4f,			// that light
	milk: vec4f,			// the colour of water full of bubbles, over deep water
	thin: vec4f,			// of a thin layer of foam, which lets the water's own through
	over: vec4f,			// of both where the ground is close under them
	white: vec4f,			// of foam that lies thick; how much of the water's own shine lies on what is white with the air in it
	parts: vec4f,			// how much of each is shown: what it mirrors, what comes through it, the sun's glints, foam
	facets: u32,			// in each pass
	pass_now: u32,
	stands: u32,			// 1: something stands round the water, 2: something lies in it; 4: the picture of what stands round it has all in it, the sky too; 8: the water has no one level, and the still one is right where a spot of it is; 16: some of it falls, and the grid between its brink and its foot shows none
	slopes: f32,			// the variance of all the sea's slopes
};

@group( 0 ) @binding( 0 ) var<uniform> E: Eye;
@group( 0 ) @binding( 1 ) var<uniform> A: Air;
@group( 0 ) @binding( 2 ) var<uniform> L: Look;
@group( 0 ) @binding( 3 ) var<uniform> S: Sea;
@group( 0 ) @binding( 4 ) var spots: texture_2d_array<u32>;
@group( 0 ) @binding( 7 ) var<storage, read> lost: array<f32>;
@group( 0 ) @binding( 8 ) var sky: texture_2d<f32>;
@group( 0 ) @binding( 9 ) var smooth_round: sampler;
@group( 0 ) @binding( 10 ) var mirrored: texture_2d<f32>;
@group( 0 ) @binding( 11 ) var mirrored_near: texture_2d<f32>;
@group( 0 ) @binding( 12 ) var tilts: texture_2d_array<f32>;		// the waves' slopes, and how they fold the water ( maps.wgsl )
@group( 0 ) @binding( 13 ) var<uniform> T: Froth;
@group( 0 ) @binding( 14 ) var cover: texture_2d_array<f32>;
@group( 0 ) @binding( 15 ) var bright: texture_2d<f32>;
@group( 0 ) @binding( 16 ) var sunken: texture_2d<f32>;
@group( 0 ) @binding( 17 ) var sunken_far: texture_depth_2d;
@group( 0 ) @binding( 18 ) var<uniform> W: Sunlit;
@group( 0 ) @binding( 19 ) var shade: texture_2d<f32>;

struct Strewn {			// what lies on a shore's water in single pieces, and what hangs in it (Surf.ts)
	rings: vec4f,			// where the picture of the crumbs lies: its corner, its sides; none: there is no such picture
	hung: vec4f,			// and that of the stirred sand
	sand: vec4f,			// its light; how much more a metre of water full of it counts
};

@group( 0 ) @binding( 20 ) var<uniform> R: Strewn;
@group( 0 ) @binding( 21 ) var rings: texture_2d<f32>;
@group( 0 ) @binding( 22 ) var silt: texture_2d<f32>;
@group( 0 ) @binding( 23 ) var around: texture_2d<f32>;
@group( 0 ) @binding( 24 ) var upward: texture_2d<f32>;
@group( 0 ) @binding( 25 ) var<uniform> M: Veil;
@group( 0 ) @binding( 26 ) var crossed: texture_3d<f32>;
@group( 0 ) @binding( 27 ) var aside: texture_3d<f32>;
@group( 0 ) @binding( 28 ) var again: sampler;

struct Spot {				// what spots.wgsl leaves of a pixel
	at: vec3f,
	far: f32,				// 0: no water is seen there
	rest: vec2f,
	grid: vec3f,			// the way the grid's own face looks
	face: vec3f,			// and the water
	shoal: f32,				// how shallow it is
	own: vec3f,				// the fourth root of the slopes' variance that the grid leaves out; the share of the tiles that it carries nothing of; the depth
	reads: vec2f,			// 1: all slopes are read here, for the grid is too wide for them; how high the gusts let the short waves stand
};

fn unfolded( n: u32 ) -> vec3f {

	let p = unpack2x16snorm( n );
	let z = 1.0 - abs( p.x ) - abs( p.y );
	return normalize( vec3f( select( p, ( 1.0 - abs( p.yx ) ) * select( vec2f( - 1.0 ), vec2f( 1.0 ), p >= vec2f( 0.0 ) ), z < 0.0 ), z ) );

}

fn spot_at( place: vec2f ) -> Spot {

	let one = textureLoad( spots, vec2i( place ), 0, 0 );
	let two = textureLoad( spots, vec2i( place ), 1, 0 );
	let far = bitcast<f32>( one.x );
	let rough = unpack2x16unorm( two.y );
	return Spot( E.at.xyz + far * way_out( E, place ), far, bitcast<vec2f>( one.yz ), unfolded( one.w ), unfolded( two.x ), rough.x, vec3f( rough.y, unpack2x16float( two.z ) ), unpack2x16float( two.w ) );

}

@vertex
fn whole( @builtin( vertex_index ) i: u32 ) -> @builtin( position ) vec4f { return vec4f( f32( i & 1u ) * 4.0 - 1.0, f32( i >> 1u ) * 4.0 - 1.0, 0.0, 1.0 ); }

fn normal_share( x: f32 ) -> f32 {

	// (the normal distribution's sum, by Abramowitz and Stegun's 7.1.26)
	let z = abs( x ) * 0.7071067811865476;
	let t = 1.0 / ( 1.0 + 0.3275911 * z );
	let e = 1.0 - t * ( 0.254829592 + t * ( - 0.284496736 + t * ( 1.421413741 + t * ( - 1.453152027 + t * 1.061405429 ) ) ) ) * exp( - z * z );
	return 0.5 + 0.5 * select( e, - e, x < 0.0 );

}

fn normal_at( x: f32 ) -> f32 { return 0.3989422804014327 * exp( - 0.5 * x * x ); }

// How a facet leans towards the eye, in units of the slopes' spread. a: how high the eye stands over the face, in the same units.
// Facets that lean towards it show it more of themselves: their share goes as ( a + x ) times the normal curve. u: 0 to 1.
fn leaning( a: f32, u: f32 ) -> f32 {

	let least = - min( a, 6.0 );
	let low = normal_share( least );
	let none = a * low - normal_at( least );
	let want = none + u * ( a * normal_share( 6.0 ) - normal_at( 6.0 ) - none );

	// Seen along the face the leans are Rayleigh's, seen from right above the normal ones ( its inverse by Abramowitz and Stegun's 26.2.22 ): from between the two Newton's way is short.
	let far = sqrt( - 2.0 * log( max( 1.0 - u, 1e-7 ) ) );
	var x = sqrt( a * a + far * far );

	if ( a >= 0.0 ) {

		let s = clamp( low + u * ( 1.0 - low ), 1e-6, 1.0 - 1e-6 );
		let t = sqrt( - 2.0 * log( min( s, 1.0 - s ) ) );
		let z = t - ( 2.30753 + 0.27061 * t ) / ( 1.0 + t * ( 0.99229 + 0.04481 * t ) );
		x = mix( far, select( z, - z, s < 0.5 ), a / ( a + 0.8 ) );

	}

	x = clamp( x, least, 6.0 );

	for ( var i = 0; i < 3; i ++ ) {

		let g = normal_at( x );
		x = clamp( x - clamp( ( a * normal_share( x ) - g - want ) / max( ( a + x ) * g, 1e-5 ), - 0.4, 0.4 ), least, 6.0 );

	}

	return x;

}

// What stands along a way that goes up, or the sky.
fn beyond( p: vec3f, l: vec3f ) -> vec3f {

	if ( ( L.stands & 1u ) > 0u ) {

		let thing = mirrored_at( p, l );
		if ( thing.a > 0.0 ) { return thing.rgb; }
		if ( ( L.stands & 4u ) > 0u ) { return mirrored_beyond( p, l ); }

	}

	return sky_at( l, 2e-5 );

}

// What a facet mirrors. A way that goes down, or up so little that the next wave stands before it, meets the sea once more: a facet
// of that wave, leaning as the whole sea's do, mirrors what is beyond and lets through what lies under it, about the same as here
// ( inner ). Without this the far sides of ripples would mirror a bright horizon that no eye on the water sees there.
fn met( p: vec3f, l: vec3f, inner: vec3f, u: vec3f ) -> vec3f {

	let shut = hidden( max( l.z, 1e-4 ), L.slopes );
	if ( l.z > 0.0 && u.x * ( 1.0 + shut ) >= shut ) { return beyond( p, l ); }

	let flat = max( length( l.xy ), 1e-6 );
	let h = - l.xy / flat;
	let spread = sqrt( 0.5 * L.slopes );
	let lean = leaning( max( - l.z / ( spread * flat ), - 3.0 ), u.z );
	let side = gauss2( vec2f( max( fract( u.x * 97.0 + u.y ), 1e-6 ), u.y ) ).x;
	let m = normalize( vec3f( spread * ( lean * h + side * vec2f( - h.y, h.x ) ), 1.0 ) );
	let o = max( - dot( l, m ), 1e-4 );
	let away = l + 2.0 * o * m;
	return mix( inner, beyond( p, vec3f( away.xy, abs( away.z ) ) ), fresnel( o, WATER ) );

}

// What comes up through a facet along the ray that it bends: what lies there, less what the water takes of it on the way, and the
// water's own light, which it has from the sun and the sky: from somewhere along the way and round about ( u: three chances ), all of it where the
// sun's rays come past the stones there, elsewhere less. cloud: how much sand hangs in it.
fn under( p: vec3f, d: vec3f, u: vec3f, cloud: f32, own_depth: f32 ) -> vec3f {

	var thing = Met( vec4f( 0.0 ), - 1.0 );
	let level = select( W.toward.w, p.z, ( L.stands & 8u ) > 0u );
	if ( ( L.stands & 2u ) > 0u ) { thing = sunken_at( p, d, max( p.z - L.fill.w, 0.05 ) / max( - d.z, 0.2 ), level ); }
	// (no pool is without a bed: a wave by its far edge may send a ray past all that is seen in it, but something stands there)
	if ( ( L.stands & 16u ) > 0u && thing.far < 0.0 ) { thing = sunken_there( p ); }

	var far = select( 1e3, thing.far, thing.far >= 0.0 );
	// (and where it hangs over a brink the ray leaves it again below, whatever it meets then)
	if ( ( L.stands & 16u ) > 0u ) { far = min( far, 0.05 + 6.0 * own_depth ); }
	let q = p - log( 1.0 - u.x * ( 1.0 - exp( - L.fill.g * far ) ) ) / L.fill.g * d;
	let deep = level - q.z;
	let own = mix( L.deep.rgb, R.sand.rgb, min( cloud, 1.0 ) ) * strayed( q.xy, deep, L.absorb.rgb * ( 1.0 + R.sand.w * cloud ), L.absorb.w, u.yz );
	let thick = far * ( 1.0 + R.sand.w * cloud );
	return thing.light.rgb * exp( - L.absorb.rgb * thick ) + own * ( 1.0 - exp( - L.fill.rgb * thick ) );

}

// The light on something of a surface at p ( of the still sea at x ) that looks along `face`, itself facing n.
fn lit( p: vec3f, x: vec2f, n: vec3f, face: vec3f, open: vec2f ) -> vec3f {

	let mist = veiled( p, n );
	return ( L.sunlight.rgb * ( open.x * mist.x * leaning_sun( n, face, L.toward.xyz ) + mist.y ) + leaning_sky( n, face ) * from_round( x, face, open.y ) ) / PI;

}

// A picture that lies on the still sea, at the breadth of a pixel there; nothing beside it.
fn laid( picture: texture_2d<f32>, where_: vec4f, x: vec2f, wide: f32 ) -> vec4f {

	let u = ( x - where_.xy ) / max( where_.zw, vec2f( 1e-6 ) );
	if ( where_.z <= 0.0 || any( u < vec2f( 0.0 ) ) || any( u > vec2f( 1.0 ) ) ) { return vec4f( 0.0 ); }
	return textureSampleLevel( picture, smooth_round, u, log2( max( wide * f32( textureDimensions( picture ).x ) / where_.z, 1.0 ) ) );

}

@fragment
fn fs( @builtin( position ) place: vec4f ) -> @location( 0 ) vec4f {

	let p = spot_at( place.xy );
	if ( p.far <= 0.0 ) { discard; }

	let far = p.far;
	let wide = far / E.at.w;
	let v = ( E.at.xyz - p.at ) / far;
	var face = p.face;
	var r = pow( p.own.x, 4.0 );
	var n = upright( face, p.grid, v );
	var shows = 1.0;

	// What the grid does not tell of the slopes, each pass another spot of the pixel: on the open sea all of them, near a shore the ripples too fine for it.
	// Seen at a slant, those that lean towards the eye show more of themselves and those that lean away less or nothing, so the passes count by how much of a ripple the eye sees.
	let all = p.reads.x > 0.5;

	if ( all || p.own.y > 0.0 ) {

		// (a quarter of what the pixel covers of the still sea: at a slant that is far longer than wide, and were the waves read finer than that, too few of a picture's passes would meet the sun in them)
		let across = 0.25 * wide;
		let along = across / max( v.z, 1e-3 );
		var tilt = vec2f( 0.0 );
		var bend = vec3f( 0.0 );
		var fine = select( 0.0, r, all );
		var gone = select( r, 0.0, all );

		for ( var t = select( 2u, 0u, all ); t < TILES; t ++ ) {

			let q = S.tile[ t ];
			let carried = q.z > 0.0;
			if ( q.z == 0.0 || ( carried && ! all ) ) { continue; }
			let share = select( p.own.y, abs( q.z ) * fed( t, p.reads.y ), all );
			let level = u32( clamp( floor( log2( max( select( across, along, carried ) * S.n / q.x, 1.0 ) ) ), 0.0, S.levels - 1.0 ) );
			let u = turn( p.rest, - q.y ) / q.x;
			let own = share * share * lost[ t * 16u + level ];
			tilt += share * tiled( tilts, again, t, u, S.n, level ).xy;
			if ( carried ) { bend += share * tiled( tilts, again, t + TILES, u, S.n, level ).xyz; }
			gone += own;
			fine += select( share * share * lost[ t * 16u + 15u ], 0.0, carried ) - own;

		}

		var m = normalize( n - vec3f( tilt * n.z, 0.0 ) );

		if ( all ) {

			// (where the waves push the water together its slopes are steeper, and where it folds its underside is seen; and the earth falls away)
			tilt -= ( p.rest - E.at.xy ) / EARTH;
			m = normalize( vec3f( bend.z * tilt.yx - tilt * ( 1.0 + bend.yx ), ( 1.0 + bend.x ) * ( 1.0 + bend.y ) - bend.z * bend.z ) );
			m *= select( 1.0, - 1.0, m.z < 0.0 );
			face = m;

		}

		r = max( gone, L.sunlight.w );
		let c = max( dot( n, v ), 1e-3 );
		shows = max( dot( m, v ), 0.0 ) / ( c * max( dot( m, n ), 0.1 ) * ( 1.0 + hidden( c, max( fine, 0.0 ) ) ) );

		// (where all the ripples of a pixel lean away, by a stone that thin water runs down, it has the light of the face that they lie on: with no weight at all in any pass it would stay black)
		if ( shows > LEAST ) { n = m; } else { shows = LEAST; }

	}

	// Two ways along the face: towards the eye and across.
	let c = max( dot( n, v ), 1e-4 );
	let away = v - c * n;
	let h = select( normalize( cross( n, vec3f( 0.36, 0.48, 0.8 ) ) ), away / max( length( away ), 1e-9 ), dot( away, away ) > 1e-12 );
	let k = cross( n, h );
	let spread = sqrt( 0.5 * r );
	let high = c / max( spread * length( away ), 1e-9 );
	let stood = hidden( c, r );
	let shake = unit3( vec3u( vec2u( place.xy ), 7u ) );
	let open = open_at( p.rest, 0.0 );		// (as it is on the water's surface)
	let cloud = laid( silt, R.hung, p.rest, 0.0 ).x;
	var above = vec3f( 0.0 );
	var below = vec3f( 0.0 );

	for ( var i = 0u; i < L.facets; i ++ ) {

		let q = f32( L.pass_now * L.facets + i );
		let u = fract( shake + q * vec3f( 0.8191725133961645, 0.6710436067037893, 0.5497004779019703 ) );
		let m = normalize( n + spread * ( leaning( high, u.x ) * h + gauss2( vec2f( max( u.y, 1e-6 ), u.z ) ).x * k ) );
		let o = max( dot( v, m ), 1e-5 );
		let F = fresnel( o, WATER );
		let l = 2.0 * o * m - v;
		let up = dot( l, n );
		let d = refract( - v, m, 1.0 / WATER );
		let inner = under( p.at, d, fract( vec3f( u.y + 0.37 * u.x, u.z + 0.61 * u.x, u.x + 0.23 * u.y ) ), cloud, max( p.own.z, 0.0 ) );
		if ( up > 0.0 ) { above += F * ( 1.0 + stood ) / ( 1.0 + stood + hidden( up, r ) ) * met( p.at, l, inner, fract( u.zxy + vec3f( 0.31, 0.57, 0.83 ) * f32( i + 1u ) + u.y ) ); }
		below += ( 1.0 - F ) * ( 1.0 + stood ) / ( 1.0 + stood + hidden( - dot( d, n ), r ) ) * inner;

	}

	above /= f32( L.facets );
	below /= f32( L.facets );
	var foam = froth_at( p.rest, 0.5 * wide ) * vec4f( L.parts.ww, 1.0, 1.0 );
	let crumbs = laid( rings, R.rings, p.rest, 0.5 * wide );
	let shoal = p.shoal;
	if ( foam.y > 0.0 ) { below = mix( below, ( 1.0 - fresnel( c, WATER ) ) * mix( L.milk.rgb, L.over.rgb, shoal ) * lit( p.at, p.rest, vec3f( 0.0, 0.0, 1.0 ), face, open ), foam.y ); }
	var light = L.parts.x * above + L.parts.y * below;

	// The sun. Its disc is as wide as if the facets that show it were a little more spread.
	let s = L.toward.xyz;
	let up = dot( n, s );
	var shine = L.parts.x * above;

	if ( up > 0.0 && L.parts.z > 0.0 ) {

		let m = normalize( v + s );
		let o = dot( v, m );
		let R = r + 0.003 * L.white.w * foam.w + L.toward.w * L.toward.w / ( 2.0 * max( o, 0.05 ) );
		let glint = open.x * exp( - crossed_at( p.at ) ) * L.parts.z * L.sunlight.rgb * fresnel( o, WATER ) * facets( dot( n, m ), R ) / ( 4.0 * c * ( 1.0 + hidden( c, R ) + hidden( up, R ) ) );
		light += glint;
		shine += glint;

	}

	// A large bubble is a film that shows the water, in a ring that does not; a crumb is white, and stands up from the water, so that a low
	// sun lights one side of it.
	foam.x = max( foam.x * ( 1.0 - 0.7 * crumbs.x ), 0.8 * crumbs.y * L.parts.w );
	// (water that tumbles is white with the air in it, and has the shine of water all the same)
	if ( foam.x > 0.0 ) { light = mix( light, mix( mix( L.thin.rgb, L.over.rgb, shoal ), L.white.rgb, foam.w ) * lit( p.at, p.rest, normalize( face - vec3f( crumbs.zw, 0.0 ) ), face, open ) + L.white.w * foam.w * shine, foam.x ); }
	return shows * vec4f( through_air( A, light, - v, far ), 1.0 );

}
