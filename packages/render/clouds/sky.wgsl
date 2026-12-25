// sky.wgsl: the light of the clear sky, and of the air in front of whatever stands in it. Air turns blue light more than red, haze
// turns all light mostly onward, ozone takes orange out; the sun's light comes through them, once turned or many times.
//
// The method is Hillaire's (2020, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique"): a table of how much
// light is left along a way out of the air, a table of what many turns add up to, and a walk along each line of sight. It runs on
// bands of true wavelengths, four at a time; the caller adds them up to colours. Distances are kilometres, the planet's middle is
// the origin's foot.
//!use common.wgsl

const FOOT = 6360.0;
const TOP = 6460.0;

struct Sky {
	thin: vec4f,			// 1/km that the air turns away at sea level, by band
	haze: vec4f,			// the same for haze
	taken: vec4f,			// 1/km that ozone takes at its thickest
	eaten: vec4f,			// 1/km that haze takes, not turns
	sun: vec4f,				// the sun's light over the air, by band
	ground: vec4f,			// how much the ground sends back
	way: vec4f,				// where the sun stands; w: for clear.wgsl, how bright the far side of the sky is beside plain air
	low: f32,				// km, the height in which the haze falls to a third
	lean: f32,				// the haze's mean cosine
	eye: f32,				// km over the sea
	steps: u32,
	size: vec2u,
	shell: vec2f,			// a second, thin haze high up: its height and depth, km; its strength is in dust
	dust: vec4f,
};

@group( 0 ) @binding( 0 ) var<uniform> S: Sky;
@group( 0 ) @binding( 1 ) var smooth_: sampler;
@group( 0 ) @binding( 2 ) var through: texture_2d<f32>;		// what is left of light, by height and slant
@group( 0 ) @binding( 3 ) var many: texture_2d<f32>;		// light turned twice and more, by the sun's height and the place's
@group( 0 ) @binding( 4 ) var table_out: texture_storage_2d<rgba32float, write>;
@group( 0 ) @binding( 5 ) var<storage, read_write> film: array<vec4f>;
@group( 0 ) @binding( 6 ) var<storage, read> asked: array<vec4f>;	// a direction and how far along it, km

struct Air {
	turn: vec4f,
	hazy: vec4f,
	lost: vec4f,
};

fn air( h: f32 ) -> Air {

	var a: Air;
	let d = exp( - h / 8.0 );
	let m = exp( - h / S.low );
	let s = exp( - pow( ( h - S.shell.x ) / S.shell.y, 2.0 ) );
	a.turn = S.thin * d;
	a.hazy = S.haze * m + S.dust * s;
	a.lost = a.turn + a.hazy + S.eaten * m + S.taken * max( 0.0, 1.0 - abs( h - 25.0 ) / 15.0 );
	return a;

}

fn thin_phase( c: f32 ) -> f32 { return 3.0 / ( 16.0 * PI ) * ( 1.0 + c * c ); }

fn haze_phase( c: f32, g: f32 ) -> f32 {

	// Cornette and Shanks
	let k = 3.0 / ( 8.0 * PI ) * ( 1.0 - g * g ) / ( 2.0 + g * g );
	return k * ( 1.0 + c * c ) / pow( 1.0 + g * g - 2.0 * g * c, 1.5 );

}

// Two lobes: most of the light goes on nearly straight, a little comes from everywhere.
fn hazed( c: f32 ) -> f32 { return 0.86 * haze_phase( c, S.lean ) + 0.14 * haze_phase( c, 0.18 ); }

// Where a line leaves a ball round the planet's middle; - 1 if it misses.
fn leaves( r: f32, mu: f32, ball: f32 ) -> f32 {

	let d = ( ball - r ) * ( ball + r ) + r * r * mu * mu;
	if ( d < 0.0 ) { return - 1.0; }
	return - r * mu + sqrt( d );

}

fn meets_ground( r: f32, mu: f32 ) -> f32 {

	let d = ( FOOT - r ) * ( FOOT + r ) + r * r * mu * mu;
	if ( mu >= 0.0 || d < 0.0 ) { return - 1.0; }
	return max( - r * mu - sqrt( d ), 0.0 );

}

// Bruneton's axes: finest near the horizon.
fn at_table( r: f32, mu: f32 ) -> vec2f {

	let h = sqrt( TOP * TOP - FOOT * FOOT );
	let rho = sqrt( max( r * r - FOOT * FOOT, 0.0 ) );
	let d = leaves( r, mu, TOP );
	let lo = TOP - r;
	let hi = rho + h;
	return vec2f( ( d - lo ) / ( hi - lo ), rho / h );

}

fn left( r: f32, mu: f32 ) -> vec4f {

	if ( meets_ground( r, mu ) >= 0.0 && r > FOOT + 1e-4 ) { return vec4f( 0.0 ); }
	let n = vec2f( textureDimensions( through ) );
	return textureSampleLevel( through, smooth_, ( at_table( r, mu ) * ( n - 1.0 ) + 0.5 ) / n, 0.0 );

}

// The sun's light at a place, its disc cut by the horizon little by little.
fn sunlit( r: f32, mu: f32 ) -> vec4f {

	let edge = - sqrt( max( 1.0 - ( FOOT / r ) * ( FOOT / r ), 0.0 ) );
	let seen = smoothstep( - 0.00465, 0.00465, mu - edge );
	if ( seen == 0.0 ) { return vec4f( 0.0 ); }
	let n = vec2f( textureDimensions( through ) );
	return seen * textureSampleLevel( through, smooth_, ( at_table( r, max( mu, edge + 1e-4 ) ) * ( n - 1.0 ) + 0.5 ) / n, 0.0 );

}

fn echoes( r: f32, mu: f32 ) -> vec4f {

	let n = vec2f( textureDimensions( many ) );
	let u = vec2f( 0.5 + 0.5 * sign( mu ) * sqrt( abs( mu ) ), sqrt( clamp( ( r - FOOT ) / ( TOP - FOOT ), 0.0, 1.0 ) ) );
	return textureSampleLevel( many, smooth_, ( u * ( n - 1.0 ) + 0.5 ) / n, 0.0 );

}

@compute @workgroup_size( 8, 8 )
fn make_through( @builtin( global_invocation_id ) g: vec3u ) {

	let n = textureDimensions( table_out );
	if ( any( g.xy >= n ) ) { return; }

	let u = vec2f( g.xy ) / vec2f( n - 1u );
	let h = sqrt( TOP * TOP - FOOT * FOOT );
	let rho = h * u.y;
	let r = sqrt( rho * rho + FOOT * FOOT );
	let lo = TOP - r;
	let d = lo + u.x * ( rho + h - lo );
	var mu = 1.0;
	if ( d > 0.0 ) { mu = clamp( ( h * h - rho * rho - d * d ) / ( 2.0 * r * d ), - 1.0, 1.0 ); }

	var sum = vec4f( 0.0 );
	let steps = 160u;

	for ( var k = 0u; k < steps; k ++ ) {

		// shorter steps where the way starts, low down
		let a = f32( k ) / f32( steps );
		let b = f32( k + 1u ) / f32( steps );
		let t = 0.5 * ( a * a + b * b ) * d;
		sum += air( max( sqrt( r * r + t * t + 2.0 * r * mu * t ) - FOOT, 0.0 ) ).lost * ( b * b - a * a ) * d;

	}

	textureStore( table_out, g.xy, exp( - sum ) );

}

struct Walk {
	light: vec4f,
	left: vec4f,
	share: vec4f,		// what the way would turn back of an even light: for the sum of many turns
};

// The light that comes along a line of sight, up to `far` km.
fn walk( r0: f32, d: vec3f, far: f32, steps: u32, mode: u32 ) -> Walk {

	let mu = d.z;
	let sun = S.way.xyz;
	let c = dot( d, sun );
	let p1 = select( thin_phase( c ), 1.0 / ( 4.0 * PI ), mode == 1u );
	let p2 = select( hazed( c ), 1.0 / ( 4.0 * PI ), mode == 1u );
	var w: Walk;
	w.left = vec4f( 1.0 );

	for ( var k = 0u; k < steps; k ++ ) {

		let a = f32( k ) / f32( steps );
		let b = f32( k + 1u ) / f32( steps );
		let t = 0.5 * ( a * a + b * b ) * far;
		let l = ( b * b - a * a ) * far;
		let p = vec3f( 0.0, 0.0, r0 ) + d * t;
		let r = max( length( p ), FOOT + 1e-4 );
		let q = air( r - FOOT );
		let ms = dot( p, sun ) / r;
		var s = sunlit( r, ms ) * ( q.turn * p1 + q.hazy * p2 );
		if ( mode != 1u ) { s += echoes( r, ms ) * ( q.turn + q.hazy ); }
		let x = exp( - q.lost * l );
		let even = ( vec4f( 1.0 ) - x ) / max( q.lost, vec4f( 1e-9 ) );
		w.light += w.left * s * even;
		w.share += w.left * ( q.turn + q.hazy ) * even;
		w.left *= x;

	}

	return w;

}

fn far_of( r: f32, mu: f32 ) -> f32 {

	let g = meets_ground( r, mu );
	return select( leaves( r, mu, TOP ), g, g >= 0.0 );

}

@compute @workgroup_size( 4, 4 )
fn make_many( @builtin( global_invocation_id ) g: vec3u ) {

	let n = textureDimensions( table_out );
	if ( any( g.xy >= n ) ) { return; }

	let u = vec2f( g.xy ) / vec2f( n - 1u );
	let q = 2.0 * u.x - 1.0;
	let ms = sign( q ) * q * q;
	let r = FOOT + max( u.y * u.y, 1e-6 ) * ( TOP - FOOT );
	var light = vec4f( 0.0 );
	var share = vec4f( 0.0 );
	let sun = vec3f( sqrt( max( 1.0 - ms * ms, 0.0 ) ), 0.0, ms );

	// every way out of the place, evenly
	for ( var k = 0u; k < 256u; k ++ ) {

		let z = 1.0 - 2.0 * ( f32( k ) + 0.5 ) / 256.0;
		let a = f32( k ) * 2.399963229728653;
		let d = vec3f( cis( a ) * sqrt( 1.0 - z * z ), z );
		let far = far_of( r, z );
		var left_ = vec4f( 1.0 );
		let steps = 32u;

		for ( var j = 0u; j < steps; j ++ ) {

			let e = f32( j ) / f32( steps );
			let f = f32( j + 1u ) / f32( steps );
			let t = 0.5 * ( e * e + f * f ) * far;
			let l = ( f * f - e * e ) * far;
			let p = vec3f( 0.0, 0.0, r ) + d * t;
			let rr = max( length( p ), FOOT + 1e-4 );
			let i = air( rr - FOOT );
			let x = exp( - i.lost * l );
			let even = ( vec4f( 1.0 ) - x ) / max( i.lost, vec4f( 1e-9 ) );
			light += left_ * sunlit( rr, dot( p, sun ) / rr ) * ( i.turn + i.hazy ) / ( 4.0 * PI ) * even;
			share += left_ * ( i.turn + i.hazy ) * even;
			left_ *= x;

		}

		if ( meets_ground( r, z ) >= 0.0 ) {

			let p = vec3f( 0.0, 0.0, r ) + d * far;
			let up = dot( p, sun ) / length( p );
			light += left_ * sunlit( FOOT + 1e-3, up ) * max( up, 0.0 ) * S.ground / PI;

		}

	}

	textureStore( table_out, g.xy, light / 256.0 / ( 1.0 - share / 256.0 ) );

}

// The whole round: across, the way from east by north; down, from straight up to straight down.
@compute @workgroup_size( 8, 8 )
fn round( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= S.size ) ) { return; }

	let u = ( vec2f( g.xy ) + 0.5 ) / vec2f( S.size );
	let el = ( 0.5 - u.y ) * PI;
	let d = vec3f( cis( u.x * TAU ) * cos( el ), sin( el ) );
	let r = FOOT + S.eye;
	let far = far_of( r, d.z );
	let w = walk( r, d, far, S.steps, 0u );
	var l = w.light;

	if ( meets_ground( r, d.z ) >= 0.0 ) {

		let p = vec3f( 0.0, 0.0, r ) + d * far;
		let up = dot( p, S.way.xyz ) / length( p );
		l += w.left * ( sunlit( FOOT + 1e-3, up ) * max( up, 0.0 ) / PI + echoes( FOOT + 1e-3, up ) ) * S.ground;

	}

	film[ g.y * S.size.x + g.x ] = l * S.sun;

}

// The air between the eye and places in the picture: its own light, then what it leaves of the light behind it.
@compute @workgroup_size( 64 )
fn between( @builtin( global_invocation_id ) g: vec3u ) {

	let i = g.y * 64u * 1024u + g.x;
	if ( i >= arrayLength( &asked ) ) { return; }

	let q = asked[ i ];
	let r = FOOT + S.eye;
	let far = min( q.w, far_of( r, q.z ) );
	let w = walk( r, q.xyz, far, S.steps, 0u );
	film[ 2u * i ] = w.light * S.sun;
	film[ 2u * i + 1u ] = w.left;

}

// The sun's light as it arrives at some heights: asked.x km over the sea, asked.y the sine of the sun's height seen from there.
@compute @workgroup_size( 64 )
fn arrives( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x >= arrayLength( &asked ) ) { return; }
	film[ g.x ] = sunlit( FOOT + max( asked[ g.x ].x, 1e-3 ), asked[ g.x ].y ) * S.sun;

}
