// clear.wgsl: the clear sky in the shapes that the clouds' picture reads it in: all round at once, the air up to any place, and the
// light that comes down at some heights.
//
// It runs once for each lamp in the sky (the sun, a great moon) and each four bands of light (sky.wgsl), and adds up colours;
// lay.wgsl then writes the sums into pictures.
//!use sky.wgsl

struct Mix {
	red: vec4f,			// how much each band adds to a colour
	green: vec4f,
	blue: vec4f,
	plain: vec4f,		// the sun's own light by band, and 1 over its colour: what the air leaves is told as a share of white light
	white: vec4f,		// w: 1 for the first lamp, which gives the direct light; 0 for the others
	turn: f32,			// the first lamp's way, radians from east by north
	first: f32,			// the first row or layer to do
};

@group( 0 ) @binding( 7 ) var<uniform> M: Mix;
@group( 0 ) @binding( 8 ) var<storage, read_write> sum: array<vec4f>;

const ROUND = vec2u( 512u, 512u );
const AIR = vec3u( 64u, 65u, 48u );
const REACH = 200.0;		// km
const HEIGHTS = 16u;		// evenly from the sea up to
const HIGHEST = 15.0;		// km

// Finest at the horizon, on both sides of it.
fn leaning( v: f32 ) -> f32 { let y = 2.0 * v - 1.0; return sign( y ) * y * y * 0.5 * PI; }

// How bright the air is beside plain air: on the far side of the sky from a lamp it may be darker.
fn away( d: vec3f ) -> f32 { return mix( S.way.w, 1.0, smoothstep( - 0.34, 0.77, dot( d, S.way.xyz ) ) ); }

fn coloured( l: vec4f ) -> vec3f { return vec3f( dot( l, M.red ), dot( l, M.green ), dot( l, M.blue ) ); }

// The whole round: across, the way from east by north; down, from straight down to straight up.
@compute @workgroup_size( 8, 8 )
fn all_round( @builtin( global_invocation_id ) at: vec3u ) {

	let g = at + vec3u( 0u, u32( M.first ), 0u );
	if ( any( g.xy >= ROUND ) ) { return; }

	let e = leaning( ( f32( g.y ) + 0.5 ) / f32( ROUND.y ) );
	let d = vec3f( cis( ( f32( g.x ) + 0.5 ) / f32( ROUND.x ) * TAU ) * cos( e ), sin( e ) );
	let r = FOOT + S.eye;
	let far = far_of( r, d.z );
	let w = walk( r, d, far, S.steps, 0u );
	var l = w.light * away( d );

	if ( meets_ground( r, d.z ) >= 0.0 ) {

		let p = vec3f( 0.0, 0.0, r ) + d * far;
		let up = dot( p, S.way.xyz ) / length( p );
		l += w.left * ( sunlit( FOOT + 1e-3, up ) * max( up, 0.0 ) / PI + echoes( FOOT + 1e-3, up ) ) * S.ground;

	}

	sum[ g.y * ROUND.x + g.x ] += vec4f( coloured( l * S.sun ), 0.0 );

}

// The air between the eye and places: across, all the way round from the first lamp's way; down, the height; deep, the distance. Its light, then what it leaves.
@compute @workgroup_size( 4, 4, 4 )
fn up_to( @builtin( global_invocation_id ) at: vec3u ) {

	let g = at + vec3u( 0u, 0u, u32( M.first ) );
	if ( any( g >= AIR ) ) { return; }

	let e = leaning( f32( g.y ) / f32( AIR.y - 1u ) );
	let d = vec3f( cis( M.turn + f32( g.x ) / f32( AIR.x ) * TAU ) * cos( e ), sin( e ) );
	let u = f32( g.z ) / f32( AIR.z - 1u );
	let r = FOOT + max( S.eye, 0.002 );
	let w = walk( r, d, min( u * u * REACH, far_of( r, d.z ) ), S.steps, 0u );
	let i = ( g.z * AIR.y + g.y ) * AIR.x + g.x;
	sum[ 2u * i ] += vec4f( coloured( w.light * S.sun ) * away( d ), 0.0 );
	sum[ 2u * i + 1u ] += vec4f( coloured( w.left * M.plain ) * M.white.xyz * M.white.w, 0.0 );

}

// The first lamp's own light across it, by height over the sea.
@compute @workgroup_size( HEIGHTS )
fn comes_down( @builtin( global_invocation_id ) g: vec3u ) {

	let h = max( f32( g.x ) / f32( HEIGHTS - 1u ) * HIGHEST, 0.002 );
	sum[ g.x ] += vec4f( coloured( sunlit( FOOT + h, S.way.z ) * S.sun ) * M.white.w, 0.0 );

}

// What the air leaves of white light that comes from beyond it to the eye, by the square root of the sine of its height.
@compute @workgroup_size( 64 )
fn from_beyond( @builtin( global_invocation_id ) g: vec3u ) {

	let v = f32( g.x ) / 255.0;
	sum[ g.x ] += vec4f( coloured( sunlit( FOOT + max( S.eye, 0.002 ), v * v ) * M.plain ) * M.white.xyz, 0.0 );

}
