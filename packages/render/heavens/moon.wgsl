//!use common.wgsl
//!use ../heavens/noise.wgsl
// moon.wgsl: the great moon: its ground, grown once when a world is loaded and kept as one picture ( `grow` ), and the ball in the sky, lit
// from one side ( `look` ).
//
// The face follows no map of the real one. A bare ball is struck by bodies of all sizes, each at its own time, and the smaller they are the
// more there are of them ( their number goes with one over the square of their size ). A later strike wipes out what lay under it. The widest
// hollows fill with dark lava: what struck before it came lies drowned in it, what struck after it stands on it. The last few strikes threw
// bright dust in long streaks over everything.
//
// Lengths are in half breadths of the moon. On its face x goes to the right, y up and z to us; it is seen from so far that half of it shows.

struct Face {
	size: u32,				// pixels across the picture, which is ROOM half breadths wide each way
	seed: u32,
	first: vec2u,			// the corner of this piece of it: made piece by piece, so that no one dispatch holds the GPU long
	level: f32,				// how high the lava stands
	seas: f32,				// how deep the widest hollows are
	hills: f32,				// how rough the old land is
	rays: f32,				// how bright the streaks are
};

@group( 0 ) @binding( 0 ) var<uniform> F: Face;
@group( 0 ) @binding( 1 ) var picture: texture_storage_2d<rgba16float, write>;	// x: how pale the ground is, about 1 at the palest; yz: how it rises to the right and up; all times w: how much of the pixel is moon

const ROOM = 1.012;
const WIDEST = 0.4;			// the widest hollow
const HOLLOWS = 16u;
const STRIKES = 19u;		// the last ones, with streaks
const REACH = 1.8;			// how far a strike changes the ground, in its own half breadths

struct Strike {
	height: f32,			// what it does to the ground here
	cover: f32,				// how much of what was here before it has wiped out
	age: f32,				// 0 now, 1 when the ball was new
	r: f32,
	white: f32,				// how much fresh, bright ground it has laid bare here
};

const MOST = 40u;
var<private> struck: array<Strike, MOST>;
var<private> many: u32;

struct Ground {
	height: f32,
	tone: f32,
	sea: f32,
};

fn way_of( key: vec3u, low: f32 ) -> vec3f {

	let u = unit3( key );
	let z = mix( low, 0.97, u.x );
	return vec3f( sqrt( 1.0 - z * z ) * cis( TAU * u.y ), z );

}

// Chance put most of the wide hollows on one side of the face.
fn low_side() -> vec3f {

	return way_of( vec3u( F.seed, 3u, 9u ), 0.8 );

}

struct Late { c: vec3f, r: f32, age: f32, dust: f32 };

// The last strikes, the widest first. The very widest hit the pale land across from the seas, where nothing hides its streaks.
fn late( k: u32 ) -> Late {

	let size = f32( k ) + 1.0;
	var c = way_of( vec3u( k, F.seed, 6u ), 0.2 );
	if ( k == 0u ) { c = normalize( vec3f( - normalize( low_side().xy + 0.35 * ( c.xy - 0.2 ) ) * ( 0.42 + 0.2 * c.z ), 0.8 ) ); }
	return Late( c, 0.029 * pow( size, - 0.42 ), 0.012 + 0.004 * f32( k ), select( 0.6, 1.0, k < 5u ) * select( 1.0, 2.8, k == 0u ) );

}

// The ground round a strike, by the distance x from its middle in its own half breadths. Small ones are bowls; wide ones have a flat floor,
// walls that slid down in steps and a hill in the middle. With age the edge wears down and the floor fills up.
fn hollow( x: f32, r: f32, worn: f32, bumps: f32, slid: f32 ) -> f32 {

	let wide = smoothstep( 0.005, 0.012, r );
	let more = 1.0 + 1.1 * smoothstep( 0.008, 0.04, r );		// seen in one low light at once, wide ones look flatter beside small ones than the eye expects
	let deep = more * mix( 0.4 * r, 0.0021 * pow( r / 0.0055, 0.16 ), wide );
	let rim = more * mix( 0.075 * r, 0.00044 * pow( r / 0.0055, 0.3 ), wide );
	var fresh: f32;

	if ( x < 1.0 ) {

		let foot = mix( 0.46, 0.74, smoothstep( 0.008, 0.06, r ) );
		let t = clamp( ( x - foot ) / ( 1.0 - foot ), 0.0, 1.0 );
		let wall = t * ( 0.5 + 0.5 * t ) + ( 0.42 * slid + 0.16 * bumps ) * t * ( 1.0 - t );
		let hill = 0.55 * exp( - x * x / 0.02 ) * ( 1.0 + 1.3 * bumps ) * smoothstep( 0.1, 0.05, r );
		fresh = mix( - deep + ( deep + rim ) * x * x, - deep + ( deep + rim ) * wall + deep * ( hill + 0.09 * bumps ), wide );

	} else {

		let tail = pow( REACH, - 3.2 );
		fresh = rim * ( pow( x, - 3.2 ) - tail ) / ( 1.0 - tail ) * ( 1.0 + 1.1 * bumps );

	}

	let old = - 0.42 * deep * ( 1.0 - smoothstep( 0.15, 1.15, x ) ) + 0.4 * rim * exp( - ( x - 1.02 ) * ( x - 1.02 ) / 0.045 );
	return mix( fresh, old, worn );

}

fn strike( n: vec3f, c: vec3f, r: f32, age: f32, salt: u32, least: f32 ) {

	let off = n - c;
	var x = length( off ) / r;
	if ( x > REACH + 0.2 || many >= MOST ) { return; }

	// no strike is quite round
	var bumps = 0.0;
	var slid = 0.0;
	if ( r > 5.0 * least ) {

		let q = off / r + vec3f( f32( salt & 63u ), f32( ( salt >> 6u ) & 63u ), f32( ( salt >> 12u ) & 63u ) );
		x *= 1.0 + 0.11 * swell( q * 1.15, 900u ) + 0.055 * swell( q * 3.1, 901u );
		bumps = rough( q, 0.34, least / r, 0.6, 902u );
		slid = swell( vec3f( 2.2 * normalize( off ).xy, 5.0 * x ) + q.zxy * 0.4, 911u ) * 2.0 + swell( vec3f( 5.0 * normalize( off ).xy, 11.0 * x ), 912u );

	}

	if ( x > REACH ) { return; }
	let worn = clamp( ( age - 0.2 ) / 0.62 * pow( 0.01 / r, 0.24 ), 0.0, 1.0 );
	let young = max( 1.0 - age / 0.22, 0.0 );
	let white = young * ( select( 0.0, 0.55 + 0.45 * smoothstep( 0.55, 1.0, x ), x < 1.0 ) + select( 0.0, ( exp( - ( x - 1.0 ) / 0.4 ) - 0.135 ) * ( 1.0 + 1.2 * bumps ), x >= 1.0 ) );
	struck[ many ] = Strike( hollow( x, r, worn, bumps, slid ), 1.0 - smoothstep( 1.0, 1.55, x ), age, r, white );
	many += 1u;

}

// All the strikes that reach this place, from the widest down to those that a pixel still shows. Every size has a lattice of its own through
// space, with one strike to a cell where the ball's surface cuts it.
fn strikes( n: vec3f, least: f32 ) {

	var top = 0.085;

	for ( var k = 0u; k < 9u; k ++ ) {

		if ( top < 0.8 * least ) { break; }
		let cell = 2.0 * REACH * top;
		let home = vec3i( floor( n / cell ) );

		for ( var layer = 0u; layer < select( 2u, 1u, k < 2u ); layer ++ ) {

			for ( var j = 0u; j < 27u; j ++ ) {

				let i = home + vec3i( vec3u( j % 3u, ( j / 3u ) % 3u, j / 9u ) ) - 1;
				if ( abs( length( ( vec3f( i ) + 0.5 ) * cell ) - 1.0 ) > 1.37 * cell ) { continue; }
				let key = vec3u( i + 16384 ) + vec3u( ( k * 2u + layer ) * 40961u, F.seed * 7919u, 0u );
				let p = ( vec3f( i ) + unit3( key ) ) * cell;
				let far = length( p );
				if ( abs( far - 1.0 ) > 0.5 * cell ) { continue; }
				let c = p / far;
				let v = unit3( key ^ vec3u( 0x5bd1e995u, 0x1b873593u, 0xe6546b64u ) );
				let r = top / sqrt( 1.0 + 3.0 * v.y );
				if ( v.x > 0.92 || distance( n, c ) > ( REACH + 0.2 ) * r ) { continue; }
				strike( n, c, r, pow( v.z, 0.45 ), hash3( key ).z, least );

			}

		}

		top *= 0.5;

	}

}

// Streaks of bright dust round one of the last strikes: narrow, uneven, not all quite straight out, and a bright patch in their middle.
fn streaks( n: vec3f, c: vec3f, r: f32, salt: u32, least: f32 ) -> f32 {

	let x = acos( clamp( dot( n, c ), - 1.0, 1.0 ) ) / r;
	let across = normalize( cross( c, vec3f( 0.31, 0.88, 0.36 ) ) );
	let round = atan2( dot( n, cross( c, across ) ), dot( n, across ) );
	var s = 1.1 * exp( - max( x - 1.0, 0.0 ) / 1.7 ) * ( 0.8 + 0.7 * swell( vec3f( 9.0 * cis( round ), 0.7 * x ), salt ) );
	let reach = 30.0 * mix( 0.45, 1.0, smoothstep( 0.006, 0.022, r ) );
	if ( x > reach ) { return 0.0; }
	let gone = smoothstep( reach, 0.25 * reach, x );
	let flecks = rough( n, 0.045, least, 0.8, salt + 60u );

	for ( var k = 0u; k < 15u; k ++ ) {

		let u = unit3( vec3u( k, salt, 77u ) );
		let v = unit3( vec3u( k, salt, 78u ) );
		let turn = round - TAU * u.x + ( v.x - 0.5 ) * 0.9 / max( x, 1.0 );
		let side = sin( turn ) * x;
		if ( cos( turn ) < 0.0 ) { continue; }
		let broad = 0.2 + 0.42 * u.y + ( 0.012 + 0.03 * v.y ) * x;
		let far = reach * ( 0.25 + 0.75 * u.z * u.z );
		let torn = 0.3 + 1.3 * swell( vec3f( 1.3 * side, 0.42 * x, f32( k ) * 5.3 ), salt + 3u ) + 1.1 * swell( vec3f( 4.6 * side, 0.6 * x, f32( k ) * 3.1 ), salt + 4u ) + 0.9 * swell( vec3f( 13.0 * side, 1.5 * x, f32( k ) * 7.7 ), salt + 8u ) + 1.1 * flecks;
		s += ( 0.25 + 0.6 * v.z ) * exp( - side * side / ( broad * broad ) ) * max( torn, 0.0 ) * smoothstep( far, 0.2 * far, x ) * smoothstep( 0.9, 2.0, x );

	}

	// fine ones between them, like brushed hair
	let hair = max( swell( vec3f( 13.0 * cis( round ), 0.12 * x ), salt + 5u ) + 0.6 * swell( vec3f( 31.0 * cis( round ), 0.3 * x ), salt + 6u ) - 0.12, 0.0 );
	return s + 2.2 * hair * ( 1.0 + 1.2 * flecks ) * exp( - x / 6.5 ) * gone;

}

fn ground_at( n: vec3f, least: f32 ) -> Ground {

	let s = F.seed * 64u;
	many = 0u;

	// the widest hollows, with a ring of hills round each and a fainter one outside it
	var low = 0.0;
	var held = 0.0;

	for ( var k = 0u; k < HOLLOWS; k ++ ) {

		// most of them on one side, as chance would have it
		var c = way_of( vec3u( k, F.seed, 5u ), - 0.25 );
		c = normalize( mix( c, low_side(), 0.46 * unit3( vec3u( k, F.seed, 8u ) ).x ) );
		let r = WIDEST * pow( f32( k ) + 1.0, - 0.46 );
		let off = ( n - c ) / r;
		let x = length( off ) * ( 1.0 + 0.34 * swell( off * 1.1 + f32( k ) * 3.7, s + 1u ) + 0.16 * swell( off * 2.9 + f32( k ) * 5.1, s + 2u ) );
		if ( x > 2.2 ) { continue; }
		let deep = F.seas * ( 0.0032 + 0.0042 * r / WIDEST );
		let broken = 0.75 + 1.1 * swell( off * 1.7 + f32( k ) * 9.1, s + 3u );
		let ring = 0.0019 * ( exp( - ( x - 1.03 ) * ( x - 1.03 ) / 0.007 ) * broken + 0.4 * exp( - ( x - 1.5 ) * ( x - 1.5 ) / 0.012 ) * ( 1.2 - broken ) );
		let cup = - deep * ( 1.0 - smoothstep( 0.55, 1.05, x ) );
		let cover = 1.0 - smoothstep( 0.9, 1.2, x );
		low = mix( low, 0.5 * low, cover ) + select( cup, 0.0, x > 1.05 );
		held = held * ( 1.0 - cover ) + ring;

	}

	let broad = 0.0042 * swell( n * 1.25 + 3.3, s + 4u ) + 0.0026 * swell( n * 2.9 + 1.7, s + 5u ) + 0.0011 * swell( n * 7.1 + 2.9, s + 12u );
	let hills = F.hills * 0.00085 * rough( n, 0.16, least, 0.56, s + 10u );
	let base = low + held + broad + hills;

	// the strikes, each less what later ones have wiped out
	strikes( n, least );

	for ( var k = 0u; k < STRIKES; k ++ ) {

		let q = late( k );
		strike( n, q.c, q.r, q.age, k * 977u + F.seed, least );

	}

	let came = 0.32 + 0.12 * swell( n * 2.1, s + 6u );		// when the lava came
	var before = 0.0;
	var after = 0.0;
	var white = 0.0;

	for ( var j = 0u; j < many; j ++ ) {

		var left = 1.0;
		for ( var k = 0u; k < many; k ++ ) { left *= 1.0 - select( 0.0, struck[ k ].cover * smoothstep( 0.3, 0.75, struck[ k ].r / struck[ j ].r ), struck[ k ].age < struck[ j ].age ); }
		if ( struck[ j ].age > came ) { before += struck[ j ].height * left; } else { after += struck[ j ].height * left; }
		white += struck[ j ].white * left;

	}

	// the lava fills what lies lower than it stands
	// ( and it comes up only from under wide low ground, not into every hole )
	let level = - 0.0011 + F.level * 0.001 + 0.001 * swell( n * 1.6 + 7.7, s + 7u );
	let near = 1.0 - smoothstep( 0.0003, 0.0021, low + broad - level );
	let under = level - base - before;
	let filled = smoothstep( - 0.00004, 0.00022, under ) * near;
	let sea = smoothstep( - 0.00004, 0.00022, under - 0.03 * ( 1.0 - near ) );
	let fold = 1.0 - abs( swell( n * 9.0 + 2.0 * swell( n * 4.0, s + 8u ), s + 9u ) ) * 2.6;
	let floor_ = level + 0.0002 * smoothstep( 0.72, 1.0, fold ) + 0.00006 * rough( n, 0.05, least, 0.6, s + 30u );
	let height = mix( base + before, floor_, filled ) + after;

	// dark lava, in sheets of several ages; pale dust of ground rock everywhere else
	let sheets = swell( n * 3.4 + 0.5 * swell( n * 9.0, s + 40u ), s + 41u );
	let lava = 0.22 + 0.12 * sheets + 0.07 * smoothstep( - 0.03, 0.03, swell( n * 5.2 + 0.35 * swell( n * 17.0, s + 42u ), s + 43u ) - 0.08 ) + 0.035 * rough( n, 0.05, least, 0.65, s + 44u ) + 0.12 * exp( - max( under, 0.0 ) / 0.00035 );
	let land = 0.66 + 0.24 * swell( n * 2.3, s + 50u ) + 0.26 * rough( n, 0.16, least, 0.76, s + 51u ) + 34.0 * ( base - broad - low );
	var tone = mix( land, lava, sea );

	var dust = 0.0;
	for ( var k = 0u; k < STRIKES; k ++ ) {

		let q = late( k );
		dust += q.dust * streaks( n, q.c, q.r, F.seed * 101u + k * 7u, least );

	}

	let bright = 1.0 - exp( - F.rays * 0.85 * dust - 0.8 * white );
	tone = mix( tone, 1.3, bright * 0.85 );
	return Ground( height, tone, sea );

}

@compute @workgroup_size( 8, 8 )
fn grow( @builtin( global_invocation_id ) g: vec3u ) {

	let at = g.xy + F.first;
	if ( any( at >= vec2u( F.size ) ) ) { return; }
	let pixel = 2.0 * ROOM / f32( F.size );
	let p = ( vec2f( at ) + 0.5 ) * pixel - ROOM;
	let q = vec2f( p.x, - p.y );
	let far = length( q );
	if ( far > ROOM ) { textureStore( picture, at, vec4f( 0.0 ) ); return; }

	// its edge is as uneven as its ground
	let edge = 1.0 + 0.8 * ground_at( vec3f( q / far, 0.0 ), pixel ).height;
	let in_ = min( far, 0.99995 );
	let n = vec3f( q / max( far, 1e-6 ) * in_, sqrt( 1.0 - in_ * in_ ) );

	// slopes are taken along the axes of a flat chart that keeps all angles ( `frame_at` )
	let step = pixel * min( inverseSqrt( n.z ), 3.0 );
	let s = n.xy / ( 1.0 + n.z );
	let d = step * ( 1.0 + dot( s, s ) ) * 0.5;
	let here = ground_at( n, step );
	let sx = s + vec2f( d, 0.0 );
	let sy = s + vec2f( 0.0, d );
	let slope = vec2f( ground_at( vec3f( 2.0 * sx, 1.0 - dot( sx, sx ) ) / ( 1.0 + dot( sx, sx ) ), step ).height, ground_at( vec3f( 2.0 * sy, 1.0 - dot( sy, sy ) ) / ( 1.0 + dot( sy, sy ) ), step ).height ) - here.height;
	let in_pixel = clamp( ( edge - far ) / pixel + 0.5, 0.0, 1.0 );
	textureStore( picture, at, vec4f( vec3f( here.tone, slope / step ) * in_pixel, in_pixel ) );

}

// The face half as large.
@group( 0 ) @binding( 6 ) var finer: texture_2d<f32>;

@compute @workgroup_size( 8, 8 )
fn halve( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= textureDimensions( picture ) ) ) { return; }
	let q = 2u * g.xy;
	textureStore( picture, g.xy, 0.25 * ( textureLoad( finer, q, 0 ) + textureLoad( finer, q + vec2u( 1u, 0u ), 0 ) + textureLoad( finer, q + vec2u( 0u, 1u ), 0 ) + textureLoad( finer, q + vec2u( 1u, 1u ), 0 ) ) );

}

struct Sight {
	right: vec4f, up: vec4f, ahead: vec4f,	// the camera: right and up are half the picture's breadth and height at distance 1; right.w: which of the face's smaller copies suits the picture
	moon: vec4f,							// the way to its middle; w: the sine of half its breadth
	top: vec4f,								// which way its top points; w: the light that its pale land sends, where a white card in the sun sends 1
	size: vec2u, spp: u32, round: f32,		// round 1: the whole sky ( across: from the west by north; down from straight up ) in place of a camera's picture
	glow: vec4f,							// round its edge: how strong and how wide the narrow glow is, and the wide one, in its half breadths
	lamp: vec4f,							// where the light on it comes from: right, up, towards us, as its face lies; w: how strongly that light shows hills and hollows
	dark: vec4f,							// x: the light left on the side turned away, y: how softly the one passes into the other, z: how much of the light comes back flat, as dust sends it, and not round, as chalk does; w: how far its lights and darks are drawn together
};

@group( 0 ) @binding( 2 ) var<uniform> S: Sight;
@group( 0 ) @binding( 3 ) var face: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var smooth_: sampler;
@group( 0 ) @binding( 5 ) var<storage, read_write> out_: array<vec4f>;	// light; w: how much of what is behind it hides

// The axes, on the ball at n, of the chart that the slopes were taken on.
fn frame_at( n: vec3f ) -> mat2x3f {

	let s = n.xy / ( 1.0 + n.z );
	let q = 1.0 / ( 1.0 + dot( s, s ) );
	return mat2x3f( vec3f( 1.0 - s.x * s.x + s.y * s.y, - 2.0 * s.x * s.y, - 2.0 * s.x ) * q, vec3f( - 2.0 * s.x * s.y, 1.0 + s.x * s.x - s.y * s.y, - 2.0 * s.y ) * q );

}

// The light that the ground sends from a place on the disc. A ball reads as one by its shade: one side is bright, the other sinks away, and where
// they meet the light lies so low that every hill and hollow stands out.
fn lit( p: vec2f, g: vec4f ) -> vec3f {

	let k = 1.0 / max( g.w, 0.001 );
	let q = p * min( 1.0, 0.9995 / max( length( p ), 1e-6 ) );
	let n = vec3f( q, sqrt( 1.0 - dot( q, q ) ) );
	let m = normalize( n - frame_at( n ) * ( g.yz * k * S.lamp.w ) );
	let x = dot( m, S.lamp.xyz );
	let sun = 0.5 * ( x + sqrt( x * x + S.dark.y * S.dark.y ) );
	let sent = mix( sun, 2.0 * sun / ( sun + n.z + 0.08 ), S.dark.z ) + S.dark.x;
	let tone = g.x * k;
	return mix( vec3f( 0.94, 0.985, 1.035 ), vec3f( 1.0, 0.99, 0.972 ), smoothstep( 0.25, 0.6, tone ) ) * tone * sent;

}

// By day the sky before it is brighter than all of its dark lands. Only its brightest streaks would show, as cracks in the blue; so its
// lights and darks come closer together, and the whole pale disc stands there.
const PALE = vec3f( 0.155, 0.152, 0.145 );

fn moon_at( d: vec3f ) -> vec4f {

	if ( dot( d, S.moon.xyz ) < 0.0 ) { return vec4f( 0.0 ); }
	let p = vec2f( dot( d, cross( S.moon.xyz, S.top.xyz ) ), dot( d, S.top.xyz ) ) / S.moon.w;
	let far = length( p );
	var c = vec4f( 0.0 );
	if ( far < ROOM ) { let g = textureSampleLevel( face, smooth_, 0.5 + vec2f( p.x, - p.y ) * 0.5 / ROOM, S.right.w ); c = vec4f( mix( lit( p, g ), PALE, S.dark.w ) * g.w, g.w ); }

	// thin mist and the lens spread a little of its light round it and over its dark side, most beside the bright one
	let off = max( far - 1.0, 0.0 );
	let side = smoothstep( - 0.8, 0.6, dot( p / max( far, 1.0 ), S.lamp.xy ) / max( length( S.lamp.xy ), 0.001 ) );
	let glow = ( S.glow.x * exp( - off / S.glow.y ) + S.glow.z * exp( - off / S.glow.w ) ) * mix( 0.22, 1.0, side );
	return vec4f( S.top.w * ( c.xyz + glow ), c.w );

}

@compute @workgroup_size( 8, 8 )
fn look( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= S.size ) ) { return; }
	var sum = vec4f( 0.0 );
	var hides = 0.0;
	let k = u32( sqrt( f32( S.spp ) ) + 0.5 );

	for ( var i = 0u; i < k * k; i ++ ) {

		let q = ( vec2f( g.xy ) + ( vec2f( vec2u( i % k, i / k ) ) + 0.5 ) / f32( k ) ) / vec2f( S.size );
		var d: vec3f;

		if ( S.round > 0.5 ) {

			let e = ( 0.5 - q.y ) * PI;
			d = vec3f( cos( e ) * cis( ( 0.5 - q.x ) * TAU ), sin( e ) );

		} else {

			let p = q * 2.0 - 1.0;
			d = normalize( S.ahead.xyz + p.x * S.right.xyz - p.y * S.up.xyz );

		}

		// a bright edge is put together as the eye sees it, or it turns to steps
		let c = moon_at( d );
		let w = 1.0 / ( 1.0 + 4.0 * max( c.x, max( c.y, c.z ) ) );
		sum += vec4f( c.xyz * w, w );
		hides += c.w;

	}

	out_[ g.y * S.size.x + g.x ] = vec4f( sum.xyz / sum.w, hides / f32( k * k ) );

}
