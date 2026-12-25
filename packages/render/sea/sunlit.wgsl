// sunlit.wgsl: the light on things in the water: the sun's net (net.wgsl), the sky's (depths.wgsl) and the shade that stones over the water throw into it.
// A shader that uses it binds the numbers as `W`, the pictures as `net`, `depths` and `shade`, a sampler as `smooth_round`, and what veiled.wgsl asks for.
//!use common.wgsl
//!use fresnel.wgsl
//!use veiled.wgsl

struct Sunlit {
	toward: vec4f,			// towards the sun; the still level
	sunlight: vec4f,		// across its own way; the depth in the last cell of `depths`
	absorb: vec4f,			// what a metre of water takes of a ray; 0: there is no net, the water is so deep that nobody sees its ground
	corner: vec2f,			// of the net
	cell: f32,
	levels: f32,
	cells: vec2f,
	blur: f32,				// how broad a line of the net gets, metres for each metre of depth to the power of 3/2: what hangs in the water turns a ray a little again and again
	bent: f32,				// and for each metre: the waves too fine for the net's grid bend each ray their own way
	clouds: f32,			// the share of the beam that each metre throws wide
	lands: f32,				// 1: the shade is that of a land round the water, which tells more of itself ( open_at, lands.wgsl )
	shaded: vec2f,			// the corner of the shade's picture
	shaded_side: vec2f,		// its sides; 0: nothing stands over the water
};

// The net where its lines are so broad: from the copy whose cells are that large, by a cubic spline.
fn net_wide( x: vec2f, wide: f32 ) -> vec3f {

	let soft = wide / W.cell / 0.645;
	if ( soft < 0.5 ) { return net_even( x, 0 ); }
	let level = clamp( log2( soft ), 0.0, W.levels - 1.0 );
	let l = i32( level );
	let a = net_spline( x, l );
	let b = net_spline( x, min( l + 1, i32( W.levels ) - 1 ) );
	return mix( net_even( x, 0 ), mix( a, b, fract( level ) ), smoothstep( 0.5, 1.0, soft ) );

}

fn net_cell( q: vec2i, level: i32 ) -> vec3f {

	return textureLoad( net, clamp( q, vec2i( 0 ), vec2i( textureDimensions( net, level ) ) - 1 ), level ).rgb;

}

fn net_even( x: vec2f, level: i32 ) -> vec3f {

	let p = ( x - W.corner ) / ( W.cell * f32( 1 << u32( level ) ) ) - 0.5;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	return mix( mix( net_cell( i, level ), net_cell( i + vec2i( 1, 0 ), level ), f.x ), mix( net_cell( i + vec2i( 0, 1 ), level ), net_cell( i + 1, level ), f.x ), f.y );

}

fn net_spline( x: vec2f, level: i32 ) -> vec3f {

	let p = ( x - W.corner ) / ( W.cell * f32( 1 << u32( level ) ) ) - 0.5;
	let i = vec2i( floor( p ) );
	let a = spline( p.x - floor( p.x ) );
	let b = spline( p.y - floor( p.y ) );
	var sum = vec3f( 0.0 );
	for ( var v = 0; v < 4; v ++ ) { for ( var u = 0; u < 4; u ++ ) { sum += a[ u ] * b[ v ] * net_cell( i + vec2i( u - 1, v - 1 ), level ); } }
	return sum;

}

// The spot of the still surface through which the sun's ray comes to a place so much under it.
fn entered( x: vec2f, deep: f32 ) -> vec2f {

	let s = length( W.toward.xy ) / WATER;
	return x + W.toward.xy / max( length( W.toward.xy ), 1e-6 ) * max( deep, 0.0 ) * s / sqrt( 1.0 - s * s );

}

// How much of the sun gets past the land to that spot, and how much of the sky's light. One that lies over the still water, a wave's crest or
// a drop, stands out of a land's shadow where that does not reach so high.
fn open_at( x: vec2f, deep: f32 ) -> vec2f {

	if ( W.shaded_side.x <= 0.0 ) { return vec2f( 1.0 ); }
	let y = ( entered( x, deep ) - W.shaded ) / W.shaded_side;
	if ( any( y < vec2f( 0.0 ) ) || any( y > vec2f( 1.0 ) ) ) { return vec2f( 1.0 ); }
	let there = textureSampleLevel( shade, smooth_round, y, 0.0 );
	if ( deep >= 0.0 || W.lands < 0.5 ) { return there.rg; }
	return vec2f( clamp( 0.5 + 0.5 * ( W.toward.w - deep - there.b ) / max( there.a, 1e-3 ), 0.0, 1.0 ), there.g );

}

// And how much of the sun gets there past the mist too.
fn unshaded( x: vec2f, deep: f32 ) -> f32 {

	let mist = veiled( vec3f( entered( x, deep ), W.toward.w ), vec3f( 0.0, 0.0, 1.0 ) );
	return open_at( x, deep ).x * mist.x + mist.y / max( W.toward.z, 0.1 );

}

// How high the water stands there.
fn stands( x: vec2f ) -> f32 {

	let p = ( x - W.corner ) / W.cell;
	if ( W.absorb.w <= 0.0 || any( p < vec2f( 0.0 ) ) || any( p > W.cells ) ) { return W.toward.w; }
	let i = vec2i( floor( p - 0.5 ) );
	let f = p - 0.5 - floor( p - 0.5 );
	let n = vec2i( W.cells ) - 1;
	let a = textureLoad( net, clamp( i, vec2i( 0 ), n ), 0 ).a;
	let b = textureLoad( net, clamp( i + vec2i( 1, 0 ), vec2i( 0 ), n ), 0 ).a;
	let c = textureLoad( net, clamp( i + vec2i( 0, 1 ), vec2i( 0 ), n ), 0 ).a;
	let d = textureLoad( net, clamp( i + 1, vec2i( 0 ), n ), 0 ).a;
	return mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );

}

// The sun's light on level ground in the water, so much under its surface.
fn from_net( x: vec2f, deep: f32 ) -> vec3f {

	let s = length( W.toward.xy ) / WATER;
	let way = deep / sqrt( 1.0 - s * s );
	if ( W.absorb.w <= 0.0 ) { return W.sunlight.rgb * W.toward.z * ( 1.0 - fresnel( W.toward.z, WATER ) ) * exp( - W.absorb.rgb * way ) * unshaded( x, deep ); }
	let narrow = length( vec2f( W.bent * way, W.blur * deep * sqrt( deep ) ) );
	let kept = exp( - W.clouds * way );
	return W.sunlight.rgb * unshaded( x, deep ) * ( kept * net_wide( x, narrow ) + ( 1.0 - kept ) * net_wide( x, length( vec2f( narrow, 0.2 * way ) ) ) );

}

fn depths_at( deep: f32, row: i32 ) -> vec3f {

	let n = f32( textureDimensions( depths ).x - 1u );
	let u = n * sqrt( clamp( deep / W.sunlight.w, 0.0, 1.0 ) );
	let i = i32( u );
	return mix( textureLoad( depths, vec2i( i, row ), 0 ).rgb, textureLoad( depths, vec2i( min( i + 1, i32( n ) ), row ), 0 ).rgb, fract( u ) );

}

// Towards the sun, in the water.
fn sun_below() -> vec3f {

	let s = W.toward.xy / WATER;
	return vec3f( s, sqrt( 1.0 - dot( s, s ) ) );

}

// What the eye out of the water gets of a thing of this colour in it, facing n; open: how much of the light round it reaches it. The net
// was thrown on the ground, so that knows its slopes already ( sunny: how much a piece of it is larger than its shadow from above,
// n.z ); on anything else a piece gets as much more than level ground as it turns to the sun ( dot( n, sun_below() ) / sun_below().z ).
// The net is light in the water: coming out, it is spread by the square of water's index, as the other two are already.
fn sunlit( p: vec3f, n: vec3f, colour: vec3f, sunny: f32, open: f32 ) -> vec3f {

	let deep = max( stands( p.xy ) - p.z, 0.0 );
	let level = from_net( p.xy, deep ) * max( sunny, 0.0 ) / ( WATER * WATER );
	let round = open * ( depths_at( deep, 0 ) * max( n.z, 0.1 ) + depths_at( deep, 2 ) * ( 0.5 + 0.5 * n.z ) );
	return colour / PI * ( level + round ) / ( 1.0 - colour * depths_at( deep, 1 ) * open );

}
