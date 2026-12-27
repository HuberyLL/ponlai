// relief.wgsl: what light the stand-in ground and the water on it get past each other and past themselves: which cells the sun reaches, how
// much of the sky each sees, and what the ground, the sea and the foam round it send back to it. A cell under water stands for the spot of the
// surface over it, as high as the waves and the foam heaped on them are at the moment, so that a crest throws its shade on the wash behind it;
// and one picture of the shade serves the ground, the water and what lies in it (sunlit.wgsl's `shade`, lands.wgsl).
//!use heavens.wgsl
//!use fresnel.wgsl
//!use froth.wgsl
//!use veiled.wgsl

struct Relief {
	corner: vec2f,			// the field's south-west corner
	cell: f32,
	level: f32,				// the still water's
	cells: vec2u,
	slack: f32,
	first: f32,				// how far away the first step of a way looks, in cells
	toward: vec4f,			// towards the sun; how wide its disc is, half of it, as a slope
	sunlight: vec4f,		// across its own way; the share of the round that one way stands for
	deep: vec4f,			// the water's own light
	absorb: vec4f,			// what a metre of water takes
	over: vec4f,			// the colour of a thin layer of foam
	white: vec4f,			// of foam that lies thick
	milk: vec4f,			// of water full of bubbles
	way: vec2f,				// one way over the ground
};

@group( 0 ) @binding( 0 ) var<uniform> P: Relief;
@group( 0 ) @binding( 1 ) var<storage, read> heights: array<f32>;			// the ground's
@group( 0 ) @binding( 2 ) var<storage, read_write> sunny: array<vec4f>;	// the share of the sun that a cell sees; how high the shadow there reaches, how soft its end is
@group( 0 ) @binding( 3 ) var<storage, read_write> got: array<vec4f>;		// the light from all but the sun; the share of the sky that is open over it
@group( 0 ) @binding( 4 ) var upward: texture_2d<f32>;						// what it sends back, all round alike; how much of it is plain sea, which has its own light and mirrors the sky; and its smaller copies
@group( 0 ) @binding( 5 ) var colours: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var sky: texture_2d<f32>;
@group( 0 ) @binding( 7 ) var smooth_round: sampler;

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return u32( c.y ) * P.cells.x + u32( c.x );

}

@group( 0 ) @binding( 15 ) var<storage, read> water: array<vec4f>;		// the water's surface over each cell, two for each ( Sheet.ts ); under dry ground it runs on below it
@group( 0 ) @binding( 16 ) var<storage, read_write> crown: atomic<i32>;	// how high the highest of all stands, millimetres

fn height( q: vec2i ) -> f32 {

	let i = index( q );
	return max( heights[ i ], water[ 2u * i ].z );

}

// How much water stands there.
fn depth( q: vec2i ) -> f32 {

	let i = index( q );
	return max( water[ 2u * i ].z - heights[ i ], 0.0 );

}

@compute @workgroup_size( 8, 8 )
fn crowned( @builtin( global_invocation_id ) id: vec3u ) {

	if ( all( id.xy < P.cells ) ) { atomicMax( &crown, i32( ceil( 1000.0 * height( vec2i( id.xy ) ) ) ) ); }

}

// p: a place in cells from the corner's own.
fn height_at( p: vec2f ) -> f32 {

	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	return mix( mix( height( i ), height( i + vec2i( 1, 0 ) ), f.x ), mix( height( i + vec2i( 0, 1 ) ), height( i + 1 ), f.x ), f.y );

}

fn looks( q: vec2i ) -> vec3f {

	return normalize( vec3f( height( q - vec2i( 1, 0 ) ) - height( q + vec2i( 1, 0 ) ), height( q - vec2i( 0, 1 ) ) - height( q + vec2i( 0, 1 ) ), 2.0 * P.cell ) );

}

// So far under the still level a wave's trough may lie.
const TROUGH = 2.0;

// How much of its disc stands over all ground on the way to it.
@compute @workgroup_size( 8, 8 )
fn sun( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2f( id.xy );
	let from_here = height( vec2i( id.xy ) );
	let tall = 0.001 * f32( atomicLoad( &crown ) );
	let flat = length( P.toward.xy );
	let way = P.toward.xy / flat;
	let climb = P.toward.z / flat;
	let wide = P.toward.w / ( flat * flat );
	var open = 1.0;
	var top = vec2f( P.level - TROUGH, 1.0 );

	for ( var k = 1; k < 1024; k ++ ) {

		let far = f32( k ) * P.cell;
		let p = q + way * f32( k );
		if ( top.x + climb * far > tall || any( p < vec2f( 0.0 ) ) || any( p > vec2f( P.cells ) - 1.0 ) ) { break; }
		let high = height_at( p ) - climb * far;
		let soft = wide * far + 0.25 * P.cell;
		open = min( open, 0.5 + 0.5 * ( from_here - high ) / soft );
		if ( high > top.x ) { top = vec2f( high, soft ); }

	}

	sunny[ index( vec2i( id.xy ) ) ] = vec4f( clamp( open, 0.0, 1.0 ), top, 0.0 );

}

// The light of a thin upright slice of the round up to a height, on a face that leans by `n.x` towards it and looks up by `n.y`.
fn under_height( e: f32, n: vec2f ) -> f32 {

	return n.x * ( 0.5 * e + 0.25 * sin( 2.0 * e ) ) + n.y * 0.5 * sin( e ) * sin( e );

}

// (rough foam and rocks hide the low sky, the brightest there is with haze in the air, from each other: a way that takes broad steps looks past them)
const STRIDES = 76;
const GROWS = 1.1;

// One way over the ground: as it goes out, whatever stands higher than all before it is seen above that.
@compute @workgroup_size( 8, 8 )
fn gather( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let from_here = height( q );
	let n = looks( q );
	let face = vec2f( dot( n.xy, P.way ), n.z );
	var top = atan2( - face.x, face.y );
	let least = top;
	var light = vec3f( 0.0 );
	var far = P.first;

	for ( var k = 0; k < STRIDES; k ++ ) {

		let p = vec2f( q ) + P.way * far;
		let away = far * P.cell;
		far = max( far * GROWS, far + 1.0 );
		if ( any( p < vec2f( 0.0 ) ) || any( p > vec2f( P.cells ) - 1.0 ) ) { break; }
		let e = atan2( height_at( p ) - from_here, away );
		if ( e <= top ) { continue; }
		// (a way stands for a slice of the round, which gets as broad as this)
		let thing = textureSampleLevel( upward, smooth_round, ( p + 0.5 ) / vec2f( P.cells ), log2( max( P.sunlight.w * away / P.cell, 1.0 ) ) );
		light += ( thing.rgb + thing.a * plain_sea( 0.5 * ( e + top ) ) ) * ( under_height( e, face ) - under_height( top, face ) );
		top = e;

	}

	// The sea goes on to the horizon, the sky begins there.
	if ( top < 0.0 ) {

		light += plain_sea( 0.5 * top ) * ( under_height( 0.0, face ) - under_height( top, face ) );
		top = 0.0;

	}

	let whole = under_height( 0.5 * PI, vec2f( 0.0, 1.0 ) );
	let open = ( whole - under_height( top, vec2f( 0.0, 1.0 ) ) ) / whole;

	for ( var k = 0; k < 6; k ++ ) {

		let a = mix( top, 0.5 * PI, f32( k ) / 6.0 );
		let b = mix( top, 0.5 * PI, f32( k + 1 ) / 6.0 );
		let m = 0.5 * ( a + b );
		light += sky_at( vec3f( P.way * cos( m ), sin( m ) ), 0.03 ) * max( under_height( b, face ) - under_height( a, face ), 0.0 );

	}

	got[ index( q ) ] += vec4f( light, open / TAU ) * P.sunlight.w;

}

// What the sea sends to an eye that looks down on it by so much.
fn plain_sea( e: f32 ) -> vec3f {

	if ( e >= 0.0 ) { return P.deep.rgb; }
	return mix( P.deep.rgb, sky_at( vec3f( P.way * cos( e ), - sin( e ) ), 0.03 ), fresnel( - sin( e ), WATER ) );

}

@group( 0 ) @binding( 10 ) var<uniform> T: Froth;
@group( 0 ) @binding( 11 ) var cover: texture_2d_array<f32>;
@group( 0 ) @binding( 12 ) var into_upward: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 13 ) var<uniform> M: Veil;
@group( 0 ) @binding( 14 ) var crossed: texture_3d<f32>;
@group( 0 ) @binding( 17 ) var aside: texture_3d<f32>;

// What each cell sends back of the light that it has got; at first that is only the sun's.
@compute @workgroup_size( 8, 8 )
fn back( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = index( q );
	let deep = depth( q );
	let n = looks( q );
	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	let mist = veiled( vec3f( x, height( q ) ), n );
	let light = ( got[ i ].rgb + P.sunlight.rgb * ( sunny[ i ].x * mist.x * max( dot( n, P.toward.xyz ), 0.0 ) + mist.y ) ) / PI;
	let foam = froth_at( x, P.cell );
	var own = textureLoad( colours, q, 0 ).rgb;
	// (wet ground is darker, and half of the light that it sends up stays under the water)
	if ( deep > 0.0 ) { own = mix( 0.4 * own * exp( - 2.2 * P.absorb.rgb * deep ), P.milk.rgb, foam.y ); }
	own = mix( own, mix( P.over.rgb, P.white.rgb, foam.w ), foam.x );
	textureStore( into_upward, id.xy, vec4f( own * light, select( 0.0, ( 1.0 - foam.x ) * ( 1.0 - foam.y ), deep > 0.0 ) ) );

}

@group( 0 ) @binding( 8 ) var into: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 9 ) var into_round: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size( 8, 8 )
fn lay( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let i = index( vec2i( id.xy ) );
	textureStore( into, id.xy, vec4f( sunny[ i ].x, got[ i ].a, sunny[ i ].yz ) );
	textureStore( into_round, id.xy, vec4f( got[ i ].rgb, 1.0 ) );

}
