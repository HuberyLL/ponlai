// sunlit.wgsl: the light on things in the water: the sun's net (net.wgsl), the sky's (depths.wgsl) and the shade that stones over the water throw into it.
// A shader that uses it binds the numbers as `W`, the pictures as `net`, `depths` and `shade`, a sampler as `smooth_round`, and what veiled.wgsl asks for.
//!use common.wgsl
//!use blended.wgsl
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
	let broad = mix( a, b, fract( level ) );
	if ( soft >= 1.0 ) { return broad; }
	return mix( net_even( x, 0 ), broad, smoothstep( 0.5, 1.0, soft ) );

}

// (the texture unit weighs the numbers round the place; the pictures end at their edges, though the sampler goes round)
fn net_even( x: vec2f, level: i32 ) -> vec3f {

	let n = vec2f( textureDimensions( net, level ) );
	return textureSampleLevel( net, smooth_round, clamp( ( x - W.corner ) / ( W.cell * f32( 1 << u32( level ) ) ), vec2f( 0.5 ), n - 0.5 ) / n, f32( level ) ).rgb;

}

fn net_spline( x: vec2f, level: i32 ) -> vec3f {

	let n = vec2f( textureDimensions( net, level ) );
	let l = f32( level );
	let b = blended( ( x - W.corner ) / ( W.cell * f32( 1 << u32( level ) ) ) - 0.5 );
	let at = clamp( b.at, vec4f( 0.5 ), n.xxyy - 0.5 ) / n.xxyy;
	return ( b.share.z * ( b.share.x * textureSampleLevel( net, smooth_round, at.xz, l ) + b.share.y * textureSampleLevel( net, smooth_round, at.yz, l ) )
		+ b.share.w * ( b.share.x * textureSampleLevel( net, smooth_round, at.xw, l ) + b.share.y * textureSampleLevel( net, smooth_round, at.yw, l ) ) ).rgb;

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
	// (where nobody knows how high up the shade reaches, a wood's, it is the same all the way)
	if ( deep >= 0.0 || W.lands < 0.5 || there.a < 0.0 ) { return there.rg; }
	return vec2f( clamp( 0.5 + 0.5 * ( W.toward.w - deep - there.b ) / max( there.a, 1e-3 ), 0.0, 1.0 ), there.g );

}

// And how much of the sun gets there past the mist too.
fn unshaded( x: vec2f, deep: f32 ) -> f32 {

	let mist = veiled( vec3f( entered( x, deep ), W.toward.w ), vec3f( 0.0, 0.0, 1.0 ) );
	return open_at( x, deep ).x * mist.x + mist.y / max( W.toward.z, 0.1 );

}

// How high the water stands there, and how steep its surface is at the most, from one cell of the net round there to the next.
fn water_there( x: vec2f ) -> vec2f {

	let p = ( x - W.corner ) / W.cell;
	if ( W.absorb.w <= 0.0 || any( p < vec2f( 0.0 ) ) || any( p > W.cells ) ) { return vec2f( W.toward.w, 0.0 ); }
	let i = vec2i( floor( p - 0.5 ) );
	let f = p - 0.5 - floor( p - 0.5 );
	let n = vec2i( W.cells ) - 1;
	let a = textureLoad( net, clamp( i, vec2i( 0 ), n ), 0 ).a;
	let b = textureLoad( net, clamp( i + vec2i( 1, 0 ), vec2i( 0 ), n ), 0 ).a;
	let c = textureLoad( net, clamp( i + vec2i( 0, 1 ), vec2i( 0 ), n ), 0 ).a;
	let d = textureLoad( net, clamp( i + 1, vec2i( 0 ), n ), 0 ).a;
	return vec2f( mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y ), length( vec2f( max( abs( b - a ), abs( d - c ) ), max( abs( c - a ), abs( d - b ) ) ) ) / W.cell );

}

fn stands( x: vec2f ) -> f32 { return water_there( x ).x; }

// The sun's light on level ground in the water, so much under its surface, were that a still one's.
fn from_sun( x: vec2f, deep: f32 ) -> vec3f {

	return W.sunlight.rgb * W.toward.z * ( 1.0 - fresnel( W.toward.z, WATER ) ) * exp( - W.absorb.rgb * deep / sun_below().z ) * unshaded( x, deep );

}

// And as the waves throw it.
fn from_net( x: vec2f, deep: f32 ) -> vec3f {

	if ( W.absorb.w <= 0.0 ) { return from_sun( x, deep ); }
	let way = deep / sun_below().z;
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

// The sun's light on a thing in the water that faces n: as much more than level ground gets as it turns to the sun.
fn sun_on_thing( x: vec2f, n: vec3f, deep: f32 ) -> vec3f {

	return max( dot( n, sun_below() ), 0.0 ) / sun_below().z * from_net( x, deep );

}

// The same on the ground. The net was thrown on that and knows its slopes: a piece of it is only larger than its shadow from above. But a steep face has
// too few of the net's cells to tell what falls on it.
fn sun_on_ground( x: vec2f, n: vec3f, deep: f32 ) -> vec3f {

	let told = smoothstep( 0.15, 0.45, n.z );
	var light = vec3f( 0.0 );
	if ( told > 0.0 ) { light += told * n.z * from_net( x, deep ); }
	if ( told < 1.0 ) { light += ( 1.0 - told ) * max( dot( n, sun_below() ), 0.0 ) / sun_below().z * from_sun( x, deep ); }
	return light;

}

// What the eye out of the water gets of a thing of this colour so deep in it, facing n; sun: the sun's light on it; enters: how much of the light that an
// open sky sends into the water gets in over it: what stands beside a pool takes some of the sky, and sends the sun's light down there where that shines
// on it. The sun's is told as light in the water: coming out, it is spread by the square of water's index, as the other two are already.
fn sunlit( deep: f32, n: vec3f, colour: vec3f, sun: vec3f, enters: vec3f ) -> vec3f {

	// (the sky is seen through a window 48 degrees wide: an upright wall gets a fifth of what the ground does)
	let above = 0.5 * ( n.z + sqrt( n.z * n.z + 0.16 * ( 1.0 - n.z * n.z ) ) );
	let round = enters * ( depths_at( deep, 0 ) * above + depths_at( deep, 2 ) * ( 0.5 + 0.5 * n.z ) );
	return colour / PI * ( sun / ( WATER * WATER ) + round ) / ( 1.0 - colour * depths_at( deep, 1 ) * min( enters, vec3f( 1.0 ) ) );

}
