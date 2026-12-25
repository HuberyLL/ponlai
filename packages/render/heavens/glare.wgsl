// glare.wgsl: how far the bright side of the sky is held back. Round a low sun the air is thirty times as bright as elsewhere; no
// lens holds both. What a picture keeps depends on how bright the plain sky is that way, beside the whole sky's mean.

const UP = 90u;		// half degrees over the horizon
const OFF = 61u;	// three degrees at a time beside the sun

struct Row { way: vec2f, row: u32, rows: u32 };		// the sun's way over the ground; which of the sun's heights it is
struct Now { row: f32, much: f32, at: f32, pad: f32 };	// between which rows the sun stands; how far it is held back; how bright counts as bright

@group( 0 ) @binding( 0 ) var world: texture_2d<f32>;
@group( 0 ) @binding( 1 ) var smooth_: sampler;
@group( 0 ) @binding( 2 ) var<uniform> R: Row;
@group( 0 ) @binding( 3 ) var<storage, read_write> made: array<f32>;	// for every height of the sun the plain sky's brightness by the way, against its mean, as a logarithm
@group( 0 ) @binding( 4 ) var<storage, read> plain: array<f32>;
@group( 0 ) @binding( 5 ) var<uniform> N: Now;
@group( 0 ) @binding( 6 ) var keeps: texture_storage_2d<rgba16float, write>;

fn slot( row: u32, up: u32, off: u32 ) -> u32 { return ( row * UP + up ) * OFF + off; }

@compute @workgroup_size( 8, 8 )
fn sweep( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x >= OFF || g.y >= UP ) { return; }

	let e = ( f32( g.y ) + 0.5 ) / 180.0;	// of a right angle
	let a = atan2( R.way.y, R.way.x ) + f32( g.x ) * PI / 60.0;
	let l = textureSampleLevel( world, smooth_, vec2f( a / TAU, 0.5 + 0.5 * sqrt( e ) ), 0.0 ).xyz;
	made[ slot( R.row, g.y, g.x ) ] = log( max( dot( l, vec3f( 0.2126, 0.7152, 0.0722 ) ), 1e-7 ) );

}

// The mean of the lowest thirty degrees, taken off.
@compute @workgroup_size( 1 )
fn settle() {

	var sum = 0.0;
	for ( var j = 0u; j < 60u; j ++ ) { for ( var i = 0u; i < OFF; i ++ ) { sum += made[ slot( R.row, j, i ) ] * select( 1.0, 0.5, i == 0u || i == OFF - 1u ); } }
	sum /= 60.0 * f32( OFF - 1u );
	for ( var j = 0u; j < UP * OFF; j ++ ) { made[ slot( R.row, 0u, j ) ] -= sum; }

}

@compute @workgroup_size( 8, 8 )
fn hold( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x >= OFF || g.y >= UP ) { return; }

	let i = u32( N.row );
	let y = exp( mix( plain[ slot( i, g.y, g.x ) ], plain[ slot( i + 1u, g.y, g.x ) ], fract( N.row ) ) ) / N.at;
	textureStore( keeps, g.xy, vec4f( pow( ( 1.0 + y * y ) / ( 1.0 + 1.0 / ( N.at * N.at ) ), - 0.5 * N.much ) ) );

}
