// needs: common.wgsl, fitted.wgsl, clouds.wgsl
// How much of a cloud lies between each of its cells and the sun, and between it and the sky, so that it has a
// lit side and a dark one, and a bright rim where the sun is behind it.
@group( 0 ) @binding( 0 ) var<uniform> cloud: Cloud;
@group( 0 ) @binding( 1 ) var thick: texture_3d<f32>;
@group( 0 ) @binding( 2 ) var clamps: sampler;
@group( 0 ) @binding( 3 ) var out: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 4 ) var<uniform> toward: vec4f;      // the sun

const SUNWARD = 14;
const SKYWARD = 5;
const SKIES = array<vec3f, 5>( vec3f( 0, 1, 0 ), vec3f( 0.75, 0.66, 0 ), vec3f( - 0.75, 0.66, 0 ), vec3f( 0, 0.66, 0.75 ), vec3f( 0, 0.66, - 0.75 ) );

/** How much of it a ray meets from here to the cloud's end. */
fn before( p: vec3f, d: vec3f, steps: i32 ) -> f32 {

	let far = spanOf( cloud.cells, p, d, 1e6 ).y;
	var sum = 0.0;
	for ( var i = 0; i < steps; i ++ ) {

		// (short steps first: what lies near counts most)
		let a = f32( i ) / f32( steps );
		let b = f32( i + 1 ) / f32( steps );
		let t = far * 0.25 * ( a + b ) * ( a + b );
		sum += textureSampleLevel( thick, clamps, amongCells( cloud.cells, p + d * t ), 0 ).x * far * ( b * b - a * a );

	}
	return sum;

}

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let p = placeAmong( cloud.cells, ( vec3f( id ) + 0.5 ) / vec3f( textureDimensions( out ) ) );
	let here = textureLoad( thick, id, 0 );
	var sky = 0.0;
	for ( var i = 0; i < 5; i ++ ) { sky += before( p, SKIES[ i ] + vec3f( 1e-4 ), SKYWARD ) / 5; }
	textureStore( out, id, vec4f( here.x, before( p, toward.xyz + vec3f( 1e-4 ), SUNWARD ), sky, here.w ) );

}
