// whole.wgsl: a picture put together, for this page: the clear sky, the clouds before it, a plain sea that mirrors both, and a low
// island and a tall stone in their shade. Sea and land are stand-ins: they show what the sky does to them and give the eye a measure.
//!use lamp.wgsl
//!use bow.wgsl
//!use rings.wgsl
//!use sun.wgsl

struct Stand {
	right: vec4f, up: vec4f, ahead: vec4f,	// half the picture's breadth and height at distance 1, and where it looks
	size: vec2u,
	spp: u32,
	pass_: u32,
	water: vec4f,		// what the water itself sends back; w: the variance of the finest ripples
	tiles: vec4f,		// m, the sides of the two squares of waves
	isle: vec4f,		// a low island: its middle, half its length, its height, m; no height, no island
	stone: vec4f,		// a tall stone: its middle, its half breadth, its height
	moon: vec4f,		// the way to the great moon's middle; w: half its breadth, degrees, 0 for none
	held: vec4f,		// what stands before the moon is held back: the share that is left there; to how many degrees from its middle, and from how many none is; how far all this goes
	ring: vec4f,		// how strong the ring round the moon is, and the sun's; z: whether the sun's own face shows; w: how brightly a stroke of lightning burns
};

@group( 0 ) @binding( 30 ) var<uniform> S: Stand;
@group( 0 ) @binding( 31 ) var front: texture_2d<f32>;		// the clouds of this picture: their light, and what is left of what stands behind
@group( 0 ) @binding( 32 ) var front_far: texture_2d<f32>;	// km, how far they are; how much they hide
@group( 0 ) @binding( 46 ) var front_kept: texture_2d<f32>;	// by colour, how much is left of the clear air's own light
override LIVE: bool = false;								// whether these come from the live clouds: then they tell how far times how much; the slow ones know of no `kept`, and their light takes away what their shade does to the clear air's
@group( 0 ) @binding( 33 ) var round_: texture_2d<f32>;		// the clouds of the whole sky, finest at the horizon
@group( 0 ) @binding( 47 ) var round_kept: texture_2d<f32>;
@group( 0 ) @binding( 34 ) var waves: texture_2d<f32>;		// slopes: the wide square, and in z w the fine one
@group( 0 ) @binding( 35 ) var around: sampler;
@group( 0 ) @binding( 36 ) var<storage, read_write> whole: array<vec4f>;	// the light; w: 1 where there is sky

@group( 0 ) @binding( 38 ) var heaven: texture_2d<f32>;		// what stands beyond the air, as this picture shows it ( beyond.wgsl )
@group( 0 ) @binding( 39 ) var mirror: texture_2d<f32>;		// and as the sea mirrors it
@group( 0 ) @binding( 43 ) var bolt: texture_2d<f32>;		// the line of a stroke of lightning ( bolt.wgsl )
@group( 0 ) @binding( 40 ) var<storage, read> seen: array<f32>;	// how much of the moon no cloud hides; how much of the sun's face stands free, and the way to the middle of that; the light that the whole sky sends down on a level place, clouds, lightning and all
@group( 0 ) @binding( 41 ) var<storage, read_write> seen_out: array<f32>;

// A low island and a tall stone: plain stand-ins, no more.
fn lumps( p: vec3f ) -> f32 {

	let i = floor( p );
	let f = p - i;
	let u = f * f * ( 3.0 - 2.0 * f );
	var s = 0.0;

	for ( var k = 0u; k < 8u; k ++ ) {

		let c = vec3f( f32( k & 1u ), f32( ( k >> 1u ) & 1u ), f32( k >> 2u ) );
		let w = mix( 1.0 - u, u, c );
		s += w.x * w.y * w.z * f32( hash3( vec3u( vec3i( i + c ) + 70000 ) ).x >> 8u ) / 16777216.0;

	}

	return s;

}

fn isle_top( p: vec2f ) -> f32 {

	let q = ( p - S.isle.xy ) / vec2f( S.isle.z, S.isle.z * 0.42 );
	let r = length( q ) + 0.5 * ( lumps( vec3f( p / 130.0, 3.0 ) ) - 0.5 ) + 0.16 * ( lumps( vec3f( p / 34.0, 9.0 ) ) - 0.5 );
	let in_ = 1.0 - r;
	return S.isle.w * ( in_ * 0.35 + smoothstep( 0.12, 0.75, in_ ) * ( 0.45 + 0.75 * lumps( vec3f( p / 75.0, 5.0 ) ) ) ) + smoothstep( 0.1, 0.2, in_ ) * ( 2.6 * lumps( vec3f( p / 9.0, 1.0 ) ) + 1.6 * lumps( vec3f( p / 3.7, 2.0 ) ) );

}

fn stone_off( p: vec3f ) -> f32 {

	let t = clamp( p.z / S.stone.w, 0.0, 1.0 );
	let q = p.xy - S.stone.xy - vec2f( 7.0, 3.0 ) * t * t;
	let ledge = lumps( vec3f( q / 60.0, p.z / 11.0 ) ) - 0.5;
	let g = vec3f( 0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y, p.z );
	let rough = lumps( vec3f( g.xy / 8.0, g.z / 21.0 + g.x / 40.0 ) ) - 0.5;
	let r = S.stone.z * ( 1.0 - 0.36 * t - 0.5 * smoothstep( 0.86, 1.02, t ) + 0.2 * smoothstep( 0.12, 0.0, t ) ) * ( 1.0 + 0.32 * ledge + 0.24 * rough + 0.07 * ( lumps( vec3f( g.x + 0.5 * g.z, g.y - 0.4 * g.z, g.z + 0.4 * g.x ) / 3.7 ) - 0.5 ) + 0.04 * ( lumps( vec3f( g.y - 0.6 * g.z, g.z + 0.7 * g.y, g.x ) / 1.6 ) - 0.5 ) );
	return max( length( q ) - r, p.z - S.stone.w * ( 1.0 + 0.06 * rough ) );

}

fn off_land( p: vec3f ) -> f32 {

	var d = 1e9;
	if ( S.isle.w > 0.0 ) { d = ( p.z - isle_top( p.xy ) ) * 0.55; }
	if ( S.stone.w > 0.0 ) { d = min( d, stone_off( p ) * 0.6 ); }
	return d;

}

fn meets_land( o: vec3f, d: vec3f ) -> f32 {

	if ( S.isle.w + S.stone.w <= 0.0 ) { return - 1.0; }

	// the part of the line in a box round both
	let a = min( S.isle.xy - S.isle.z * 1.5, S.stone.xy - S.stone.z * 2.0 );
	let b = max( S.isle.xy + S.isle.z * 1.5, S.stone.xy + S.stone.z * 2.0 );
	let top = max( S.isle.w * 1.8 + 6.0, S.stone.w * 1.05 );
	let u = ( vec3f( a, - 1.0 ) - o ) / d;
	let v = ( vec3f( b, top ) - o ) / d;
	let m = min( u, v );
	let n = max( u, v );
	var t = max( max( m.x, m.y ), max( m.z, 0.0 ) );
	let end = min( n.x, min( n.y, n.z ) );

	for ( var k = 0u; k < 160u; k ++ ) {

		if ( t >= end ) { break; }
		let h = off_land( o + d * t );
		if ( h < 0.0006 * t + 0.02 ) { return t; }
		t += max( h, 0.05 );

	}

	return - 1.0;

}

fn land_light( p: vec3f ) -> vec3f {

	let e = vec2f( 0.6, 0.0 );
	let n = normalize( vec3f( off_land( p + e.xyy ) - off_land( p - e.xyy ), off_land( p + e.yxy ) - off_land( p - e.yxy ), off_land( p + e.yyx ) - off_land( p - e.yyx ) ) );
	let bush = smoothstep( 0.42, 0.62, n.z + 0.5 * ( lumps( p / 6.0 ) - 0.5 ) ) * smoothstep( 1.8, 4.0, p.z );
	let bare = mix( vec3f( 0.34, 0.3, 0.22 ), vec3f( 0.17, 0.155, 0.135 ), smoothstep( 1.2, 3.0, p.z ) ) * ( 0.7 + 0.6 * lumps( p / vec3f( 14.0, 14.0, 5.0 ) ) );
	let own = mix( bare, vec3f( 0.045, 0.075, 0.022 ) * ( 0.6 + 0.9 * lumps( p / 4.0 ) ), bush );
	var lets = 0.0;
	if ( dot( n, V.sun.xyz ) > 0.0 && V.sun.z > 0.0 && meets_land( p + n * 0.8, V.sun.xyz ) < 0.0 ) { lets = dot( n, V.sun.xyz ) * through_clouds( risen( p ), 0.0 ); }
	return own / PI * ( L.lit[ 0 ].xyz * lets + vec3f( seen[ 5 ], seen[ 6 ], seen[ 7 ] ) * ( 0.35 + 0.65 * n.z + 0.08 * max( - n.z + 0.4, 0.0 ) ) );

}

fn mirrors( c: f32 ) -> f32 {

	// Fresnel, water
	let g = sqrt( 1.34 * 1.34 - 1.0 + c * c );
	let a = ( g - c ) / ( g + c );
	let b = ( c * ( g + c ) - 1.0 ) / ( c * ( g - c ) + 1.0 );
	return 0.5 * a * a * ( 1.0 + b * b );

}

fn behind( d: vec3f ) -> vec3f { return textureSampleLevel( world, smooth_, round_at( vec3f( d.xy, max( d.z, 0.0 ) ) ), 0.0 ).xyz; }

// The clouds one way; what is left of the light beyond the air, and of the clear air's own.
struct Clouds { light: vec3f, left: f32, kept: vec3f };
fn clouds_all_round( d: vec3f ) -> Clouds {

	let uv = vec2f( atan2( d.y, d.x ) / TAU, sqrt( asin( clamp( d.z, 0.0, 1.0 ) ) / ( 0.5 * PI ) ) );
	let c = textureSampleLevel( round_, smooth_, uv, 0.0 );
	var kept = vec3f( c.w );
	if ( LIVE ) { kept = textureSampleLevel( round_kept, smooth_, uv, 0.0 ).xyz; }
	return Clouds( c.xyz, c.w, kept );

}

// What the whole sky shows one way, clouds and all.
fn dome( d: vec3f ) -> vec3f {

	let c = clouds_all_round( d );
	return c.light + c.kept * behind( d ) + c.left * textureSampleLevel( mirror, smooth_, dome_at( d ), 0.0 ).xyz;

}

// One of 64 ways spread evenly over a round so many degrees wide to each side.
fn over_round( mid: vec3f, wide: f32, k: u32 ) -> vec3f {

	let over = normalize( vec3f( mid.y, - mid.x, 0.0 ) );
	let q = cis( f32( k ) * 2.399963 );
	return normalize( mid + tan( radians( wide ) ) * sqrt( ( f32( k ) + 0.5 ) / 64.0 ) * ( q.x * over + q.y * cross( over, mid ) ) );

}

@compute @workgroup_size( 1 )
fn stand_free() {

	var moon = 0.0;
	var sun = vec4f( 0.0 );

	for ( var k = 0u; k < 64u; k ++ ) {

		moon += clouds_all_round( over_round( S.moon.xyz, S.moon.w, k ) ).left / 64.0;
		let d = over_round( V.sun.xyz, FACE, k );
		if ( meets_sea( V.eye.xyz, d ) > 1e8 && meets_land( V.eye.xyz, d ) < 0.0 ) { sun += clouds_all_round( d ).left / 64.0 * vec4f( d, 1.0 ); }

	}
	seen_out[ 0 ] = moon;
	seen_out[ 1 ] = sun.w;
	seen_out[ 2 ] = sun.x;
	seen_out[ 3 ] = sun.y;
	seen_out[ 4 ] = sun.z;

	var down = vec3f( 0.0 );
	for ( var k = 0u; k < 1024u; k ++ ) {

		let u = ( f32( k ) + 0.5 ) / 1024.0;
		let d = vec3f( sqrt( u ) * cis( f32( k ) * 2.399963 ), sqrt( 1.0 - u ) );
		let c = clouds_all_round( d );
		down += PI / 1024.0 * ( c.light + c.kept * behind( d ) + c.left * textureSampleLevel( aglow, smooth_, dome_at( d ), 0.0 ).xyz );

	}
	seen_out[ 5 ] = down.x;
	seen_out[ 6 ] = down.y;
	seen_out[ 7 ] = down.z;

}

// The sky alone, with no land or sea before it, from the picture of all round: the exposure goes by it, so that it is the same however much sky the camera sees.
@compute @workgroup_size( 8, 8 )
fn sky_alone( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= S.size ) ) { return; }

	let d = way( vec2f( g.xy ) + 0.5 );
	if ( d.z <= 0.0 ) { return; }
	let c = clouds_all_round( d );
	var l = held( d ) * ( c.light + c.kept * behind( d ) ) + c.left * textureSampleLevel( mirror, smooth_, dome_at( d ), 0.0 ).xyz;
	if ( seen[ 1 ] > 0.0 ) { l += S.ring.z * sunlight( V.eye.z ) * seen[ 1 ] * astray( apart( d, normalize( vec3f( seen[ 2 ], seen[ 3 ], seen[ 4 ] ) ) ) ); }
	whole[ g.y * S.size.x + g.x ] = vec4f( l, 1.0 );

}

// The clouds of a texel that the horizon crosses are of both its sides; a look takes those of the nearest one that lies all on its own, and
// the clear air of that one too: what the clouds' shade takes from it goes by how far the look went there.
fn way( q: vec2f ) -> vec3f {

	let u = q / vec2f( S.size ) * 2.0 - 1.0;
	return normalize( S.ahead.xyz + u.x * S.right.xyz - u.y * S.up.xyz + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 ) );

}
fn own_side( g: vec2u, wet: bool ) -> vec2u {

	var q = g;

	for ( var k = 0u; k < 3u; k ++ ) {

		let a = meets_sea( V.eye.xyz, way( vec2f( q ) + vec2f( 0.5, 0.0 ) ) ) < 1e8;
		let b = meets_sea( V.eye.xyz, way( vec2f( q ) + vec2f( 0.5, 1.0 ) ) ) < 1e8;
		if ( a == wet && b == wet ) { return q; }
		if ( wet ) { q.y = min( q.y + 1u, S.size.y - 1u ); } else { q.y = max( q.y, 1u ) - 1u; }

	}

	return q;

}

fn from_moon( d: vec3f ) -> f32 { return degrees( acos( clamp( dot( d, S.moon.xyz ), - 1.0, 1.0 ) ) ); }

// The moon is shown dimmer than it lights the world. What stands before it has to be dimmed as well, or it would outshine it; behind a closed sky there is nothing to hold back.
fn held( d: vec3f ) -> f32 {

	if ( S.moon.w <= 0.0 ) { return 1.0; }
	return 1.0 - S.held.w * smoothstep( 0.0, 0.3, seen[ 0 ] ) * ( 1.0 - S.held.x ) * ( 1.0 - smoothstep( S.held.y, S.held.z, from_moon( d ) ) );

}

// The mean light turned once in the clouds within a degree of a texel ( rings.wgsl ).
fn thin_about( g: vec2u ) -> f32 {

	let wide = tan( radians( 1.0 ) ) / length( S.right.xyz ) * 0.5 * f32( S.size.x );
	let turn = TAU * rnd();
	var s = 0.0;
	for ( var k = 0u; k < 16u; k ++ ) {

		let q = vec2f( g ) + wide * sqrt( ( f32( k ) + 0.5 ) / 16.0 ) * cis( turn + f32( k ) * 2.399963 );
		s += once( 1.0 - textureLoad( front, vec2u( clamp( q, vec2f( 0.0 ), vec2f( S.size - 1u ) ) ), 0 ).w ) / 16.0;

	}
	return s;

}

// The rings in the clouds this way, which stand so far off and hide so much.
fn rings( o: vec3f, d: vec3f, far: f32, hides: f32, g: vec2u ) -> vec3f {

	var l = vec3f( 0.0 );
	let off = from_moon( d ) / S.moon.w - 1.0;
	if ( S.ring.x > 0.0 && off < 1.0 ) { l = S.ring.x * moon_ring( off, hides, thin_about( g ) ); }
	if ( S.ring.y > 0.0 ) { l += S.ring.y * sunlight( 8000.0 ) * sun_ring( degrees( acos( clamp( dot( d, V.sun.xyz ), - 1.0, 1.0 ) ) ), hides * clamp( ( risen( o + d * far ).z - 6000.0 ) / 1500.0, 0.0, 1.0 ) ); }
	return l * textureSampleLevel( air_left, smooth_, air_at( d, far ), 0.0 ).xyz;

}

// The light of the air between the eye and the land. What of it stands in the clouds' shade holds only the grey light under them.
fn air_before( o: vec3f, d: vec3f, far: f32 ) -> vec3f {

	let u = air_at( d, far );
	let some = risen( o + d * ( far * rnd() ) );
	return mix( ( 1.0 - textureSampleLevel( air_left, smooth_, u, 0.0 ).xyz ) * 0.6 / PI * daylight( some ), textureSampleLevel( air_light, smooth_, u, 0.0 ).xyz, through_clouds( some, 0.0 ) );

}

fn sea_light( o: vec3f, d: vec3f, p: vec3f, far: f32 ) -> vec3f {

	// ripples too fine for the squares lean each way by chance; of the waves that share a pixel far off, those that lean to the eye
	// are seen the most ( the visible normals of Heitz 2014 ), picked out of a few by how much of them shows
	var slope = vec2f( 0.0 );
	var n = vec3f( 0.0, 0.0, 1.0 );
	var all_ = 0.0;
	let foot = min( far * 0.0012 / max( - d.z, 0.001 ), 400.0 );
	for ( var j = 0u; j < 6u; j ++ ) {

		let at = p.xy + d.xy * ( rnd() - 0.5 ) * foot;
		let r = sqrt( - S.water.w * log( 1.0 - rnd() ) ) * cis( TAU * rnd() );
		let w = textureSampleLevel( waves, around, at / S.tiles.x, 0.0 ).xy + textureSampleLevel( waves, around, at / S.tiles.y, 0.0 ).zw;
		let m = normalize( vec3f( - ( w + r ) + 2.0 * BEND * p.xy, 1.0 ) );
		let shows = max( - dot( m, d ), 0.0005 ) / m.z;
		all_ += shows;
		if ( rnd() * all_ <= shows ) { n = m; slope = w; }

	}
	if ( dot( n, d ) > - 0.02 ) { n = normalize( n - d * ( dot( n, d ) + 0.02 ) ); }
	let f = mirrors( - dot( n, d ) );
	let w = risen( p );
	var l = ( 1.0 - f ) * S.water.xyz / PI * daylight( w );

	// the sun in the ripples: how many lean just so
	let h = normalize( V.sun.xyz - d );
	let lean = - h.xy / h.z - slope + 2.0 * BEND * p.xy;
	let v = S.water.w * 0.5 + 2e-5;
	if ( V.sun.z > 0.0 && V.sun.w <= 0.0 ) { l += L.lit[ 0 ].xyz * through_clouds( w, 0.0 ) * mirrors( dot( h, V.sun.xyz ) ) * exp( - dot( lean, lean ) / ( 2.0 * v ) ) / ( TAU * v ) / ( 4.0 * max( - d.z, 0.05 ) * pow( h.z, 4.0 ) ); }

	let e = reflect( d, n );
	let up = normalize( vec3f( e.xy, max( abs( e.z ), 0.002 ) ) );
	let dry = meets_land( p + vec3f( 0.0, 0.0, 0.5 ), up );
	if ( dry > 0.0 ) { return l + f * land_light( p + vec3f( 0.0, 0.0, 0.5 ) + up * dry ); }
	return l + f * dome( up );

}

@compute @workgroup_size( 8, 8 )
fn put_together( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= S.size ) ) { return; }

	state = hash3( vec3u( g.xy, S.pass_ + 4000u ) ).x;
	let sides = array<vec2u, 2>( own_side( g.xy, false ), own_side( g.xy, true ) );
	let o = V.eye.xyz;
	let free = vec4f( seen[ 2 ], seen[ 3 ], seen[ 4 ], seen[ 1 ] );
	let shines = S.ring.z * sunlight( o.z );
	var sum = vec4f( 0.0 );

	for ( var s = 0u; s < S.spp; s ++ ) {

		let within_ = vec2f( rnd(), rnd() );
		let d = way( vec2f( g.xy ) + within_ );
		let wet = meets_sea( o, d );
		let side = sides[ select( 0u, 1u, wet < 1e8 ) ];
		let e = way( vec2f( side ) + within_ );
		let clouds = textureLoad( front, side, 0 );
		var there = textureLoad( front_far, side, 0 ).xy;
		var kept = vec3f( clouds.w );
		if ( LIVE ) {

			there.x /= max( there.y, 1e-6 );
			kept = textureLoad( front_kept, side, 0 ).xyz;

		}
		let far = select( 140000.0, there.x * 1000.0, there.y > 0.001 );
		let dry = meets_land( o, d );
		let stop = select( wet, min( dry, wet ), dry > 0.0 );
		let h = held( d );
		if ( free.w > 0.0 ) { sum += vec4f( shines * free.w * astray( apart( d, normalize( free.xyz ) ) ), 0.0 ); }
		sum += vec4f( bow( o, d, min( stop, select( 140000.0, far, rnd() > clouds.w ) ) ), 0.0 );
		if ( dry < 0.0 ) { sum += vec4f( S.ring.w * textureLoad( bolt, g.xy, 0 ).xyz, 0.0 ); }
		if ( stop > 1e8 ) {

			var l = h * ( clouds.xyz + kept * behind( e ) ) + clouds.w * textureLoad( heaven, g.xy, 0 ).xyz + rings( o, d, far, 1.0 - clouds.w, side );
			if ( apart( d, V.sun.xyz ) < FACE ) { l += clouds.w * SHINES * shines; }
			sum += vec4f( l, 1.0 );
			continue;

		}

		let u = air_at( e, select( min( meets_sea( o, e ), 140000.0 ), stop, stop < wet ) );
		let p = o + d * stop;
		var l: vec3f;
		var air: vec3f;
		if ( stop < wet ) { l = h * land_light( p ); air = air_before( o, d, stop ); } else { l = sea_light( o, d, p, stop ); air = textureSampleLevel( air_light, smooth_, u, 0.0 ).xyz; }
		l *= textureSampleLevel( air_left, smooth_, u, 0.0 ).xyz;

		// land and clouds are ordered by which is nearer. What hides little on the way to the sea is rain, which stands all along it: then the land is nearer than most of it.
		// What a look brings holds the shade in the air behind the land too, so it does not go before it
		if ( stop < wet && ( far > stop || clouds.w > 0.3 ) ) { sum += vec4f( h * air + l, 0.0 ); } else { sum += vec4f( h * ( clouds.xyz + select( kept, vec3f( clouds.w ), stop < wet ) * air ) + clouds.w * l, 0.0 ); }

	}

	whole[ g.y * S.size.x + g.x ] += sum / f32( S.spp );

}
