// bright.wgsl: how much light a small piece of ground gets from the whole sky, and from the sea under it, by the way it faces.
// A map of all directions folded onto a square; its left half has the sky's, its right half what comes up from the water.
//!use heavens.wgsl
//!use fresnel.wgsl

struct Bright { deep: vec4f };

@group( 0 ) @binding( 0 ) var<uniform> B: Bright;
@group( 0 ) @binding( 1 ) var sky: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var smooth_round: sampler;
@group( 0 ) @binding( 3 ) var into: texture_storage_2d<rgba16float, write>;

const ROUND = 96u;
const HIGH = 48u;

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let n = textureDimensions( into );
	if ( any( id.xy >= n ) ) { return; }

	let below = id.x >= n.y;
	let u = ( vec2f( vec2u( id.x % n.y, id.y ) ) + 0.5 ) / f32( n.y ) * 2.0 - 1.0;
	var f = vec3f( u, 1.0 - abs( u.x ) - abs( u.y ) );
	if ( f.z < 0.0 ) { f = vec3f( ( 1.0 - abs( f.yx ) ) * select( vec2f( - 1.0 ), vec2f( 1.0 ), f.xy >= vec2f( 0.0 ) ), f.z ); }
	f = normalize( f );
	var sum = vec3f( 0.0 );

	for ( var j = 0u; j < HIGH; j ++ ) {

		// (rings closer together near the horizon, as the map has them)
		let a = f32( j ) / f32( HIGH );
		let b = f32( j + 1u ) / f32( HIGH );
		let z = 0.5 * ( a * a + b * b );
		let span = TAU / f32( ROUND ) * ( b * b - a * a );

		for ( var i = 0u; i < ROUND; i ++ ) {

			let q = TAU * ( f32( i ) + 0.5 ) / f32( ROUND );
			var d = vec3f( cis( q ) * sqrt( 1.0 - z * z ), z );
			var light = sky_at( d, span );

			if ( below ) {

				light = mix( B.deep.rgb, light, fresnel( z, WATER ) );
				d.z = - d.z;

			}

			sum += light * max( dot( d, f ), 0.0 ) * span;

		}

	}

	textureStore( into, id.xy, vec4f( sum, 1.0 ) );

}
