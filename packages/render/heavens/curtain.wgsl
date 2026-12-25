// curtain.wgsl: coloured light high in the night air, as curtains that hang along the lines of a planet's pull. After Lawlor and Genetti, "Interactive
// Volume Rendering Aurora on the GPU" (2011): a map of where the light comes down, seen from above; how strongly the air glows by height; and the sum
// of both along the line of sight. Kilometres; the eye stands in the middle of the map.
//!use common.wgsl

struct Glow {
	right: vec4f, up: vec4f, ahead: vec4f,	// the camera, as in moon.wgsl
	size: vec2u, spp: u32, steps: u32,
	round: f32, strength: f32, time: f32, seed: f32,	// 1: the whole sky round; s
	across: f32, many: f32, apart: f32, thin: f32,		// km: the map's side; how many curtains; km between two; km: how thick a sheet is
	fold: vec4f,							// km that the sheets are bent: over 420, 130, 40 and 11 km
	threads: f32, tall: f32, haze: f32, gaps: f32,		// how far the threads stand out; km: how high the light reaches; how much of it lies loose about the sheets; how much of their length is dark
	lean: vec2f, heading: f32, first: f32,	// how far a line of light leans for each km of height; degrees that the curtains run; km ahead of the eye to the nearest
	mass: vec4f,							// a gathering of light: its place, how wide it is, km, how strong
	loose: vec4f,							// a faint light between and about the sheets: how strong, how wide it reaches, km; how far the colour changes from place to place; how much light a gathering has of its own, beside its sheets
};

@group( 0 ) @binding( 0 ) var<uniform> G_: Glow;
@group( 0 ) @binding( 1 ) var foot_out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 2 ) var foot_map: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var smooth_: sampler;
@group( 0 ) @binding( 4 ) var<storage, read_write> out_: array<vec4f>;

const R = 6371.0;
const LOW = 92.0;		// km: no light gets lower
const HIGH = 420.0;
// Strong colours, as the night's colour step keeps what has a colour of its own.
const ROSE = vec3f( 0.3, 0.13, 1.0 );		// the lower edge
const VIOLET = vec3f( 0.32, 0.17, 1.0 );
const AZURE = vec3f( 0.09, 0.27, 1.0 );
const CYAN = vec3f( 0.01, 0.25, 1.0 );			// where it gathers
const PALE = vec3f( 0.04, 0.32, 1.0 );		// and in the midst of that

fn dots( i: vec3i, f: vec3f, k: u32 ) -> f32 { return dot( unit3( vec3u( i + 65536 ) + vec3u( k * 1009u, k, 0u ) ) * 2.0 - 1.0, f ); }

// Gradient noise, about - 1 to 1, and its three slots of time.
fn drift( p: vec2f, t: f32, k: u32 ) -> f32 {

	let q = vec3f( p, t );
	let i = vec3i( floor( q ) );
	let f = q - floor( q );
	let w = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	var s = 0.0;
	for ( var c = 0u; c < 8u; c ++ ) {

		let o = vec3i( vec3u( c & 1u, ( c >> 1u ) & 1u, c >> 2u ) );
		let v = mix( vec3f( 1.0 ) - w, w, vec3f( o ) );
		s += v.x * v.y * v.z * dots( i + o, f - vec3f( o ), k );

	}
	return s * 1.6;

}

@compute @workgroup_size( 8, 8 )
fn foot( @builtin( global_invocation_id ) g: vec3u ) {

	let n = textureDimensions( foot_out );
	if ( any( g.xy >= n ) ) { return; }
	let p = ( ( vec2f( g.xy ) + 0.5 ) / vec2f( n ) - 0.5 ) * G_.across;
	let k = u32( G_.seed ) * 16u;
	let a = cis( G_.heading * PI / 180.0 );
	var q = vec2f( dot( p, a ), dot( p, vec2f( - a.y, a.x ) ) );		// along the curtains, and across them, away from the eye

	// bent by slow air: great arcs first, folds in them, curls in those
	let sizes = vec4f( 420.0, 130.0, 40.0, 11.0 );
	let paces = vec4f( 900.0, 400.0, 150.0, 60.0 );
	for ( var j = 0u; j < 4u; j ++ ) {

		let t = G_.time / paces[ j ];
		q += G_.fold[ j ] * vec2f( drift( q / sizes[ j ], t, k + 2u * j ), drift( q / sizes[ j ] + 17.3, t, k + 2u * j + 1u ) ) * vec2f( 0.6, 1.0 );

	}

	var light = 0.0;
	var hue = 0.0;
	var tall = 0.0;

	for ( var j = 0u; j < u32( G_.many ); j ++ ) {

		let off = q.y - G_.first - G_.apart * ( f32( j ) + 0.35 * drift( vec2f( f32( j ) * 7.7, 0.0 ), 0.5, k + 9u ) );
		if ( abs( off ) > 60.0 ) { continue; }
		let own = f32( j ) * 31.7;

		// a sheet is sharp towards the eye and lets a little light out behind
		let sheet = exp( - off * off / ( G_.thin * G_.thin ) ) + G_.haze * exp( - max( off, 0.0 ) / ( 9.0 * G_.thin ) ) * smoothstep( - 2.0 * G_.thin, G_.thin, off );

		// uneven along its length: wide stretches, and threads in them that brighten and fade
		let along = q.x + own * 13.0;
		let wide = smoothstep( - 0.75 + G_.gaps, 0.25 + G_.gaps, drift( vec2f( along / 170.0, own ), G_.time / 300.0, k + 10u ) + 0.4 * drift( vec2f( along / 55.0, own ), G_.time / 120.0, k + 11u ) );
		let threads = 0.8 * drift( vec2f( along / 14.0, own ), G_.time / 60.0, k + 12u ) + drift( vec2f( along / 4.0, own ), G_.time / 35.0, k + 13u ) + 0.9 * drift( vec2f( along / 1.3, own ), G_.time / 22.0, k + 14u );
		let b = sheet * ( 0.08 + 0.92 * wide ) * max( 1.0 + G_.threads * threads, 0.08 );
		light += b;
		hue += b * ( 0.5 + G_.loose.z * ( drift( vec2f( along / 170.0, own + 3.0 ), G_.time / 700.0, k + 15u ) + 0.45 * drift( vec2f( along / 60.0, own + 5.0 ), G_.time / 400.0, k + 15u ) ) + 0.2 * f32( j % 2u ) );
		tall += b * ( 0.75 + 0.7 * drift( vec2f( along / 60.0, own + 8.0 ), G_.time / 200.0, k + 15u ) );

	}

	// what is not in a sheet: a dim blue all about them
	let e = ( q.y - G_.first - 0.5 * G_.apart * ( G_.many - 1.0 ) ) / G_.loose.y;
	let dim = G_.loose.x * exp( - e * e ) * max( 1.0 + 0.9 * drift( q / 240.0, G_.time / 800.0, k + 15u ), 0.0 );
	light += dim;
	hue += dim * 0.75;
	tall += dim * 1.5;

	if ( G_.mass.w > 0.0 ) {

		// not round: its rim is drawn out and torn by the same slow air
		let off = p - G_.mass.xy + 0.45 * G_.mass.z * vec2f( drift( p / ( 0.9 * G_.mass.z ), G_.time / 500.0, k + 21u ), drift( p / ( 0.9 * G_.mass.z ) + 9.1, G_.time / 500.0, k + 22u ) );
		let near = exp( - dot( off, off ) / ( G_.mass.z * G_.mass.z ) );
		let own = G_.loose.w * near * near * ( 1.0 + 0.5 * drift( p / 30.0, G_.time / 150.0, k + 23u ) );
		light = light * ( 1.0 + G_.mass.w * near ) + own;
		hue = hue * ( 1.0 + G_.mass.w * near ) + own * 0.9 + light * 1.5 * near;
		tall = tall * ( 1.0 + G_.mass.w * near ) + own + light * 1.4 * near;

	}

	textureStore( foot_out, g.xy, vec4f( light, hue / max( light, 1e-5 ), tall / max( light, 1e-5 ), 0.0 ) );

}

// How the air glows at a height: at once at the lower edge, then less and less; the edge is rose, what stands over it violet or blue. Where the light
// gathers it is cyan all through.
fn glow( h: f32, hue: f32, tall: f32 ) -> vec3f {

	let up = h - 97.0;
	let edge = smoothstep( - 5.0, 3.0, up );
	let low = exp( - max( up, 0.0 ) / ( 0.22 * G_.tall ) );
	let high = exp( - max( up, 0.0 ) / ( G_.tall * clamp( tall, 0.35, 3.2 ) ) );
	let gathers = smoothstep( 1.0, 1.6, hue );
	let body = mix( mix( VIOLET, AZURE, smoothstep( 0.3, 0.75, hue ) ), mix( CYAN, PALE, smoothstep( 1.7, 2.3, hue ) ), gathers );
	return edge * ( mix( ROSE, body, smoothstep( 0.7, 1.5, hue ) ) * low * 1.1 + body * high * 0.8 * ( 1.0 - 0.45 * low ) );

}

// Where a line from the ground is this high over the round world.
fn reaches( d: vec3f, h: f32 ) -> f32 { let b = R * d.z; return sqrt( b * b + 2.0 * R * h + h * h ) - b; }

@compute @workgroup_size( 8, 8 )
fn march( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= G_.size ) ) { return; }
	var sum = vec3f( 0.0 );

	for ( var i = 0u; i < G_.spp; i ++ ) {

		let j = unit3( vec3u( g.xy, i + 77u ) );
		let q = ( vec2f( g.xy ) + j.xy ) / vec2f( G_.size );
		var d: vec3f;
		if ( G_.round > 0.5 ) {

			let a = ( 0.5 - q.x ) * TAU;
			let e = ( 0.5 - q.y ) * PI;
			d = vec3f( cos( e ) * cis( a ), sin( e ) );

		} else {

			let p = q * 2.0 - 1.0;
			d = normalize( G_.ahead.xyz + p.x * G_.right.xyz - p.y * G_.up.xyz );

		}
		if ( d.z < - 0.01 ) { continue; }

		let a = reaches( d, LOW );
		let b = reaches( d, HIGH );
		let s = ( b - a ) / f32( G_.steps );
		for ( var k = 0u; k < G_.steps; k ++ ) {

			let t = a + s * ( f32( k ) + j.z );
			let p = d * t;
			let h = p.z + dot( p.xy, p.xy ) / ( 2.0 * R );
			let u = ( p.xy - G_.lean * ( h - 100.0 ) ) / G_.across + 0.5;
			if ( any( u < vec2f( 0.0 ) ) || any( u > vec2f( 1.0 ) ) ) { continue; }
			let m = textureSampleLevel( foot_map, smooth_, u, 0.0 );
			if ( m.x > 1e-4 ) { sum += m.x * glow( h, m.y, m.z ) * s; }

		}

	}

	out_[ g.y * G_.size.x + g.x ] = vec4f( sum / f32( G_.spp ) * G_.strength / 100.0, 1.0 );

}
