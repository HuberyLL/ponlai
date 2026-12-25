// flow.wgsl: moist air on the move, in a box that repeats sideways. Nothing here knows what a cloud looks like: warm damp air
// rises, cools until it holds drops, is warmed by them, mixes with the dry air round it and loses them again.
//
// The equations are the anelastic ones (sound left out, the air's thinning with height kept). Winds stand on the cells' faces,
// everything else in their middles. What the winds carry is moved by an upwind reconstruction of fifth order, for the two
// numbers of a parcel with weights that avoid a front (Borges et al. 2008, WENO-Z); one set of weights for both, so that mixed air
// lies between the two it was mixed from and no cloud comes or goes by arithmetic alone. Its small error stands for the eddies
// that the cells are too coarse for. Time goes in steps of three stages (Wicker and Skamarock 2002).
//!use moist.wgsl

struct Air {
	n: vec3u,
	seed: u32,
	dx: f32,
	dz: f32,
	step: f32,			// this stage's share of the time step
	time: f32,
	heat: f32,			// W/m2 from the ground, everywhere
	damp: f32,			// W/m2 of vapour's heat from the ground
	deep: f32,			// m, the depth in which the ground's heat is given to the air
	cooling: f32,		// W/m2 that a cloud's top sends away to space
	rain: vec4f,		// 1/s: how fast the water that a cloud cannot bear falls out of it; g/kg that it bears
	spots: array<vec4f, 16>,	// where the ground gives more: place, radius, W/m2 (heat; damp in proportion)
	spans: array<vec4f, 16>,	// from when, until when, times over in damp, 0
};

struct Level {
	rho: f32,			// kg/m3 in the middle of the level
	rhof: f32,			// at its floor
	p: f32,				// Pa
	exner: f32,
	h: f32,				// what the still air has here
	q: f32,
	light: f32,
	calm: f32,			// 1/s: how fast the top of the box quiets waves that would come back down
};

@group( 0 ) @binding( 0 ) var<uniform> A: Air;
@group( 0 ) @binding( 1 ) var<storage, read> level: array<Level>;
@group( 0 ) @binding( 2 ) var<storage, read> old: array<f32>;		// at the start of the step: winds x, y, z, then h, then q
@group( 0 ) @binding( 3 ) var<storage, read> now: array<f32>;		// at this stage
@group( 0 ) @binding( 4 ) var<storage, read_write> next: array<f32>;
@group( 0 ) @binding( 5 ) var<storage, read> above: array<f32>;		// how much cloud stands over each cell's floor, as the heat it sends out sees it
@group( 0 ) @binding( 6 ) var<storage, read_write> above_out: array<f32>;

fn cells() -> u32 { return A.n.x * A.n.y * A.n.z; }

fn at( p: vec3i ) -> u32 {

	let n = vec3i( A.n );
	let z = clamp( p.z, 0, n.z - 1 );
	return u32( ( ( z * n.y ) + ( ( p.y + n.y ) & ( n.y - 1 ) ) ) * n.x + ( ( p.x + n.x ) & ( n.x - 1 ) ) );

}

fn wind( f: u32, p: vec3i ) -> f32 {

	// No air goes through the floor or the lid.
	if ( f == 2u && ( p.z <= 0 || p.z >= i32( A.n.z ) ) ) { return 0.0; }
	return now[ f * cells() + at( p ) ];

}

fn load( p: vec3i ) -> vec2f {

	let i = at( p );
	let n = cells();
	return vec2f( now[ 3u * n + i ], now[ 4u * n + i ] );

}

const SCALE = vec2f( 1.0, 0.7 );

// The value at the face between c and d, from the side of c.
fn sharp( a: vec2f, b: vec2f, c: vec2f, d: vec2f, e: vec2f ) -> vec2f {

	let a1 = ( a - 2.0 * b + c ) * SCALE;
	let a2 = ( a - 4.0 * b + 3.0 * c ) * SCALE;
	let b1 = ( b - 2.0 * c + d ) * SCALE;
	let b2 = ( b - d ) * SCALE;
	let c1 = ( c - 2.0 * d + e ) * SCALE;
	let c2 = ( 3.0 * c - 4.0 * d + e ) * SCALE;
	let r = vec3f( 13.0 / 12.0 * dot( a1, a1 ) + 0.25 * dot( a2, a2 ), 13.0 / 12.0 * dot( b1, b1 ) + 0.25 * dot( b2, b2 ), 13.0 / 12.0 * dot( c1, c1 ) + 0.25 * dot( c2, c2 ) );
	let t = abs( r.x - r.z ) / ( r + 1e-5 );
	let w = vec3f( 0.1, 0.6, 0.3 ) * ( 1.0 + t * t );
	let v = w / ( w.x + w.y + w.z );
	return ( v.x * ( 2.0 * a - 7.0 * b + 11.0 * c ) + v.y * ( 5.0 * c - b + 2.0 * d ) + v.z * ( 2.0 * c + 5.0 * d - e ) ) / 6.0;

}

fn carried2( v: f32, a: vec2f, b: vec2f, c: vec2f, d: vec2f, e: vec2f, f: vec2f ) -> vec2f {

	if ( v >= 0.0 ) { return v * sharp( a, b, c, d, e ); }
	return v * sharp( f, e, d, c, b );

}

fn carried( v: f32, a: f32, b: f32, c: f32, d: f32, e: f32, f: f32 ) -> f32 {

	if ( v >= 0.0 ) { return v * ( 2.0 * a - 13.0 * b + 47.0 * c + 27.0 * d - 3.0 * e ) / 60.0; }
	return v * ( 2.0 * f - 13.0 * e + 47.0 * d + 27.0 * c - 3.0 * b ) / 60.0;

}

// What crosses a cell's two faces along an axis, the far face less the near one.
fn through2( p: vec3i, o: vec3i, v0: f32, v1: f32 ) -> vec2f {

	let a = load( p - 3 * o );
	let b = load( p - 2 * o );
	let c = load( p - o );
	let d = load( p );
	let e = load( p + o );
	let f = load( p + 2 * o );
	let g = load( p + 3 * o );
	return carried2( v1, b, c, d, e, f, g ) - carried2( v0, a, b, c, d, e, f );

}

fn through( k: u32, p: vec3i, o: vec3i, v0: f32, v1: f32 ) -> f32 {

	let a = wind( k, p - 3 * o );
	let b = wind( k, p - 2 * o );
	let c = wind( k, p - o );
	let d = wind( k, p );
	let e = wind( k, p + o );
	let f = wind( k, p + 2 * o );
	let g = wind( k, p + 3 * o );
	return carried( v1, b, c, d, e, f, g ) - carried( v0, a, b, c, d, e, f );

}

const X = vec3i( 1, 0, 0 );
const Y = vec3i( 0, 1, 0 );
const Z = vec3i( 0, 0, 1 );

fn floor_rho( z: i32 ) -> f32 { return level[ clamp( z, 0, i32( A.n.z ) - 1 ) ].rhof; }

fn mid_rho( z: i32 ) -> f32 { return level[ clamp( z, 0, i32( A.n.z ) - 1 ) ].rho; }

// W/m2 that the ground gives here: heat, and heat carried by vapour.
fn ground( p: vec2f ) -> vec2f {

	var s = vec2f( A.heat, A.damp );
	let size = vec2f( A.n.xy ) * A.dx;

	for ( var k = 0u; k < 16u; k ++ ) {

		let c = A.spots[ k ];
		let t = A.spans[ k ];

		if ( c.w == 0.0 || A.time < t.x || A.time > t.y ) { continue; }

		var d = p - c.xy;
		d -= size * round( d / size );
		let on = smoothstep( t.x, t.x + 120.0, A.time ) * ( 1.0 - smoothstep( t.y - 180.0, t.y, A.time ) );
		s += vec2f( 1.0, t.z ) * c.w * on * exp( - dot( d, d ) / ( c.z * c.z ) );

	}

	return s;

}

@compute @workgroup_size( 8, 8, 4 )
fn parcels( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= A.n ) ) { return; }

	let p = vec3i( g );
	let l = level[ g.z ];
	let up = floor_rho( p.z + 1 ) * wind( 2u, p + Z );
	let low = floor_rho( p.z ) * wind( 2u, p );
	var d = - ( through2( p, X, wind( 0u, p ), wind( 0u, p + X ) ) + through2( p, Y, wind( 1u, p ), wind( 1u, p + Y ) ) ) / A.dx;
	d -= through2( p, Z, low, up ) / ( l.rho * A.dz );

	let z = ( f32( g.z ) + 0.5 ) * A.dz;

	if ( z < A.deep * 6.0 ) {

		let s = ground( ( vec2f( g.xy ) + 0.5 ) * A.dx ) * exp( - z / A.deep ) / ( A.deep * l.rho );
		d += vec2f( s.x / ( CP * l.exner ), s.y / LV * 1000.0 );

	}

	let n = cells();
	let i = at( p );

	if ( A.cooling > 0.0 ) {

		// A cloud's top shines its heat away to space and its foot takes a little up from the ground: that is what keeps a sheet turning
		// over, and breaks it into cells ( the flux of Stevens et al. 2005, DYCOMS-II ).
		let low_ = above[ i ];
		var high = 0.0;
		if ( g.z + 1u < A.n.z ) { high = above[ i + A.n.x * A.n.y ]; }
		let whole = above[ g.y * A.n.x + g.x ];
		let out_ = exp( - high ) - exp( - low_ ) + 0.3 * ( exp( - ( whole - high ) ) - exp( - ( whole - low_ ) ) );
		d.x -= A.cooling * out_ / ( l.rho * CP * l.exner * A.dz );

	}

	var v = vec2f( old[ 3u * n + i ], old[ 4u * n + i ] ) + A.step * d;
	v += ( vec2f( l.h, l.q ) - v ) * min( A.step * l.calm, 1.0 );

	if ( A.rain.x > 0.0 ) {

		// What has run together into rain leaves the parcel, and the heat it gave off stays.
		let gone = max( excess( v.x, v.y, l.p, l.exner ) - A.rain.y, 0.0 ) * min( A.step * A.rain.x, 0.5 );
		v += vec2f( LV / CP * 0.001 / l.exner, - 1.0 ) * gone;

	}

	next[ 3u * n + i ] = v.x;
	next[ 4u * n + i ] = v.y;

}

// Down each column from the top.
@compute @workgroup_size( 8, 8 )
fn cover( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= A.n.xy ) ) { return; }

	var sum = 0.0;

	for ( var k = 0u; k < A.n.z; k ++ ) {

		let z = A.n.z - 1u - k;
		let l = level[ z ];
		let s = load( vec3i( vec2i( g.xy ), i32( z ) ) );
		sum += 85.0 * 0.001 * l.rho * A.dz * max( excess( s.x, s.y, l.p, l.exner ), 0.0 );
		above_out[ ( z * A.n.y + g.y ) * A.n.x + g.x ] = sum;

	}

}

fn buoyancy( p: vec3i ) -> f32 {

	let l = level[ p.z ];
	let s = load( p );
	return G * ( lightness( s.x, s.y, l.p, l.exner ) - l.light ) / l.light;

}

@compute @workgroup_size( 8, 8, 4 )
fn winds( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= A.n ) ) { return; }

	let p = vec3i( g );
	let n = cells();
	let i = at( p );
	let l = level[ g.z ];
	let u = wind( 0u, p );
	let v = wind( 1u, p );
	let w = wind( 2u, p );
	let uu = wind( 0u, p + Z );
	let up = floor_rho( p.z + 1 );

	var du = through( 0u, p, X, 0.5 * ( wind( 0u, p - X ) + u ), 0.5 * ( u + wind( 0u, p + X ) ) );
	du += through( 0u, p, Y, 0.5 * ( wind( 1u, p - X ) + v ), 0.5 * ( wind( 1u, p - X + Y ) + wind( 1u, p + Y ) ) );
	du /= A.dx;
	du += through( 0u, p, Z, 0.5 * l.rhof * ( wind( 2u, p - X ) + w ), 0.5 * up * ( wind( 2u, p - X + Z ) + wind( 2u, p + Z ) ) ) / ( l.rho * A.dz );

	var dv = through( 1u, p, Y, 0.5 * ( wind( 1u, p - Y ) + v ), 0.5 * ( v + wind( 1u, p + Y ) ) );
	dv += through( 1u, p, X, 0.5 * ( wind( 0u, p - Y ) + u ), 0.5 * ( wind( 0u, p - Y + X ) + wind( 0u, p + X ) ) );
	dv /= A.dx;
	dv += through( 1u, p, Z, 0.5 * l.rhof * ( wind( 2u, p - Y ) + w ), 0.5 * up * ( wind( 2u, p - Y + Z ) + wind( 2u, p + Z ) ) ) / ( l.rho * A.dz );

	next[ i ] = old[ i ] - A.step * du;
	next[ n + i ] = old[ n + i ] - A.step * dv;

	if ( g.z == 0u ) {

		next[ 2u * n + i ] = 0.0;
		return;

	}

	let low = mid_rho( p.z - 1 );
	var dw = through( 2u, p, X, 0.5 * ( low * wind( 0u, p - Z ) + l.rho * u ), 0.5 * ( low * wind( 0u, p - Z + X ) + l.rho * wind( 0u, p + X ) ) );
	dw += through( 2u, p, Y, 0.5 * ( low * wind( 1u, p - Z ) + l.rho * v ), 0.5 * ( low * wind( 1u, p - Z + Y ) + l.rho * wind( 1u, p + Y ) ) );
	dw /= l.rhof * A.dx;
	dw += through( 2u, p, Z, 0.5 * low * ( wind( 2u, p - Z ) + w ), 0.5 * l.rho * ( w + wind( 2u, p + Z ) ) ) / ( l.rhof * A.dz );
	let b = 0.5 * ( buoyancy( p - Z ) + buoyancy( p ) );
	next[ 2u * n + i ] = ( old[ 2u * n + i ] + A.step * ( b - dw ) ) * ( 1.0 - min( A.step * l.calm, 1.0 ) );

}
