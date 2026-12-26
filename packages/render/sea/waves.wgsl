// waves.wgsl: the open sea as a sum of waves whose heights follow a measured spectrum and whose phases come from the seed.
// `seed` draws the waves of one tile once; `move` gives their sums' coefficients for any moment, which fft.wgsl adds up.
//
// The wind's sea is the spectrum of Elfouhaily, Chapron, Katsaros and Vandemark (J. Geophys. Res. 102, 1997), the swell a narrow
// JONSWAP group; both spread round their way as cos^2s of the half angle, so that no wave runs against the wind. The waves are
// shared out by length among a few tiles of different sizes, each turned its own way, so that no tile's repeat shows.
//!use common.wgsl

const TILES: u32 = 5u;

struct Tile {
	size: f32,			// the side of the tile
	turn: f32,			// its angle in the world
	longest: f32,		// the wave lengths it carries
	shortest: f32,
	n: u32,				// its waves along a side
	index: u32,
	seed: u32,
	depth: f32,			// the depth its waves turn by (0: deep)
	wind: f32,			// at 10 m
	age: f32,			// the inverse wave age: 0.84 a full-grown sea, 1 to 3 a young one
	way: f32,			// where the wind blows to
	ripple: f32,		// waves shorter than this have been smoothed away
	swell: vec4f,		// significant height, period, way, spread
	gain: vec4f,		// how much of the wind's sea; the breadth of its spread; slack
};

@group( 0 ) @binding( 0 ) var<uniform> P: Tile;
@group( 0 ) @binding( 1 ) var<storage, read_write> drawn: array<vec2f>;

// ln of the gamma function, for the spread's norm (Stirling's series, moved up by four).
fn lgamma( q: f32 ) -> f32 {

	let x = q + 4.0;
	return ( x - 0.5 ) * log( x ) - x + 0.5 * log( TAU ) + 1.0 / ( 12.0 * x ) - 1.0 / ( 360.0 * x * x * x ) - log( q * ( q + 1.0 ) * ( q + 2.0 ) * ( q + 3.0 ) );

}

fn spread( a: f32, s: f32 ) -> f32 {

	let c = max( abs( cos( 0.5 * a ) ), 1e-5 );
	return exp( lgamma( s + 1.0 ) - lgamma( s + 0.5 ) + 2.0 * s * log( c ) ) / ( 2.0 * sqrt( PI ) );

}

fn between( a: f32, b: f32 ) -> f32 {

	return atan2( sin( a - b ), cos( a - b ) );

}

// The spectrum of height over the plane of wave numbers.
fn wind_sea( k: f32, a: f32 ) -> f32 {

	let U = P.wind;
	let age = P.age;
	let kp = G / ( U * U ) * age * age;
	let cp = sqrt( G / kp );
	let c = sqrt( G / k * ( 1.0 + ( k / 370.0 ) * ( k / 370.0 ) ) );
	let us = sqrt( ( 0.8 + 0.065 * U ) * 1e-3 ) * U;
	let s = sqrt( k / kp );
	let g = select( 1.7 + 6.0 * log( age ) / log( 10.0 ), 1.7, age < 1.0 );
	let w = 0.08 * ( 1.0 + 4.0 / ( age * age * age ) );
	let J = exp( - 1.25 / ( s * s * s * s ) ) * pow( g, exp( - ( s - 1.0 ) * ( s - 1.0 ) / ( 2.0 * w * w ) ) );
	let low = 0.003 * sqrt( age ) * cp / c * J * exp( - age / sqrt( 10.0 ) * ( s - 1.0 ) );
	let al = 0.01 * ( 1.0 + select( 3.0, 1.0, us < 0.23 ) * log( us / 0.23 ) );
	let high = 0.5 * max( al, 0.0 ) * 0.23 / c * J * exp( - 0.25 * ( k / 370.0 - 1.0 ) * ( k / 370.0 - 1.0 ) );
	let cut = k * P.ripple / TAU;
	let S = ( low + high ) / ( k * k * k ) * exp( - cut * cut * cut * cut );
	let m = 0.1733 + 4.0 * pow( c / cp, 2.5 ) + 0.13 * us / 0.23 * pow( 0.23 / c, 2.5 );
	return P.gain.x * S / k * spread( between( a, P.way ), 2.885 * m * P.gain.y );

}

fn swell( k: f32, a: f32 ) -> f32 {

	if ( P.swell.x <= 0.0 ) { return 0.0; }

	let w = turning( k, P.depth );
	let wp = TAU / P.swell.y;
	let kh = k * P.depth;
	let r = wp / w;
	let sg = select( 0.09, 0.07, w < wp );
	let g = 6.0;
	// A swell has left its short waves behind on the way: the tail that a wind keeps up is cut past twice the peak.
	let tail = exp( - pow( 0.45 / r, 6.0 ) );
	let S = tail * P.swell.x * P.swell.x / 16.0 * 5.0 * ( 1.0 - 0.287 * log( g ) ) * r * r * r * r / w * exp( - 1.25 * r * r * r * r ) * pow( g, exp( - ( w - wp ) * ( w - wp ) / ( 2.0 * sg * sg * wp * wp ) ) );
	let dw = select( 0.5 * w / k, w / k / ( 1.0 + 0.25 * kh * kh ), P.depth > 0.0 );
	return S * dw / k * spread( between( a, P.swell.z ), P.swell.w );

}

fn number( m: vec2u ) -> vec2f {

	let n = i32( P.n );
	let q = vec2i( m );
	return turn( vec2f( select( q, q - n, q >= vec2i( n / 2 ) ) ) * TAU / P.size, P.turn );

}

fn place( m: vec2u ) -> u32 {

	return ( P.index * P.n + m.y ) * P.n + m.x;

}

@compute @workgroup_size( 8, 8 )
fn seed( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= vec2u( P.n ) ) ) { return; }

	let v = number( id.xy );
	let k = length( v );
	var a = vec2f( 0.0 );

	if ( k > 0.0 && k >= TAU / P.longest && k < TAU / P.shortest ) {

		// The same wave has the same phase whatever the tile's resolution: the draw goes by its signed number.
		let n = i32( P.n );
		let q = vec2i( id.xy );
		let h = vec3u( bitcast<vec2u>( select( q, q - n, q >= vec2i( n / 2 ) ) + vec2i( 4096 ) ), P.seed * 64u + P.index );
		let S = wind_sea( k, atan2( v.y, v.x ) ) + swell( k, atan2( v.y, v.x ) );
		a = sqrt( max( S, 0.0 ) ) * TAU / P.size * gauss2( unit3( h ).xy );

	}

	drawn[ place( id.xy ) ] = a;

}

// The coefficients of five pairs of real fields, two fields to a complex sum: the pull to the crest ( Dx, Dy ), the height and
// the twist ( η, ∂Dx/∂y ), the slopes ( ∂η/∂x, ∂η/∂y ), the stretch ( ∂Dx/∂x, ∂Dy/∂y ) and the water carried along ( Qx, Qy ).
struct Moment {
	time: f32,
	sharp: f32,			// how far a crest is pulled together: 1 is the motion of real particles
	fields: u32,		// 4, or 5 with the water carried
	small: f32,			// 1, or in a model how much shorter all its lengths are
};

@group( 0 ) @binding( 2 ) var<uniform> M: Moment;
@group( 0 ) @binding( 3 ) var<storage, read> amplitude: array<vec2f>;
@group( 0 ) @binding( 4 ) var<storage, read_write> sums: array<vec2f>;

@compute @workgroup_size( 8, 8 )
fn move_on( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= vec2u( P.n ) ) ) { return; }

	let v = number( id.xy );
	let k = max( length( v ), 1e-6 );
	let w = turning( k, P.depth );
	let turned = cis( - w * M.time );
	let a = cmul( amplitude[ place( id.xy ) ], turned );
	let b = cmul( amplitude[ place( ( vec2u( P.n ) - id.xy ) % vec2u( P.n ) ) ], turned ) * vec2f( 1.0, - 1.0 );

	// A cubic B-spline reads the fields back (maps.wgsl); dividing by what it does to a wave makes the reading exact.
	let e = turn( v, - P.turn ) * P.size / f32( P.n );
	let spline = 36.0 / ( ( 4.0 + 2.0 * cos( e.x ) ) * ( 4.0 + 2.0 * cos( e.y ) ) );
	let H = 0.5 * ( a + b ) * spline;
	let F = 0.5 * ( a - b ) * spline;
	let d = v / k;
	let iH = vec2f( - H.y, H.x );
	let at = place( id.xy );
	let step = P.n * P.n * TILES;	// tiles lie next to each other, one whole set of them for each pair of fields

	sums[ at ] = M.small * M.sharp * ( d.x * iH + d.y * vec2f( - iH.y, iH.x ) );
	let twist = - M.sharp * v.x * d.y * H;
	sums[ at + step ] = M.small * H + vec2f( - twist.y, twist.x );
	sums[ at + 2u * step ] = v.x * iH + v.y * vec2f( - iH.y, iH.x );
	let sx = - M.sharp * v.x * d.x * H;
	let sy = - M.sharp * v.y * d.y * H;
	sums[ at + 3u * step ] = sx + vec2f( - sy.y, sy.x );

	if ( M.fields > 4u ) {

		let q = M.small * sqrt( M.small ) * w / k * F;
		sums[ at + 4u * step ] = d.x * q + d.y * vec2f( - q.y, q.x );

	}

}
