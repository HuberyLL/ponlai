// needs: frame.wgsl, air.wgsl
// What the whole sky gives a surface that faces some way, as nine numbers a colour ( Ramamoorthi and Hanrahan 2001 ), and
// what is left of the sun's light at the ground. `main` asks the clear sky,
// `clouded` the same with the clouds before it: the first lights the clouds, the second all that lies under them.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var through: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var sky: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var<storage, read_write> around: array<vec4f, 10>;

@group( 0 ) @binding( 5 ) var dome: texture_2d<f32>;

@compute @workgroup_size( 1 ) fn main() { gathered( false ); }
@compute @workgroup_size( 1 ) fn clouded() { gathered( true ); }
fn before( way: vec3f ) -> vec4f {

	let p = way.xz / ( abs( way.x ) + abs( way.y ) + abs( way.z ) );
	return textureSampleLevel( dome, smoothly, vec2f( p.x + p.y, p.x - p.y ) * 0.5 + 0.5, 0 );

}
fn gathered( clouds: bool ) {

	var sum: array<vec3f, 9>;
	let r = GROUND + max( 0.002, frame.eye.y / 1000 );
	const N = 1024;
	for ( var k = 0; k < N; k ++ ) {

		let c = 1 - 2 * ( f32( k ) + 0.5 ) / f32( N );
		let a = f32( k ) * 2.39996323;
		let d = vec3f( sqrt( 1 - c * c ) * cos( a ), c, sqrt( 1 - c * c ) * sin( a ) );
		// ( under the horizon lies ground, whose light is counted where the light is put together )
		var l = textureSampleLevel( sky, smoothly, skyAt( vec3f( d.x, abs( d.y ), d.z ), frame.sun.xyz, r ), 0 ).rgb;
		if ( d.y < 0 ) { l = vec3f( 0 ); } else if ( clouds ) { let c = before( d ); l = l * c.a + c.rgb; }
		sum[ 0 ] += l * 0.282095;
		sum[ 1 ] += l * 0.488603 * d.y;
		sum[ 2 ] += l * 0.488603 * d.z;
		sum[ 3 ] += l * 0.488603 * d.x;
		sum[ 4 ] += l * 1.092548 * d.x * d.y;
		sum[ 5 ] += l * 1.092548 * d.y * d.z;
		sum[ 6 ] += l * 0.315392 * ( 3 * d.z * d.z - 1 );
		sum[ 7 ] += l * 1.092548 * d.x * d.z;
		sum[ 8 ] += l * 0.546274 * ( d.x * d.x - d.y * d.y );

	}
	for ( var k = 0; k < 9; k ++ ) { around[ k ] = vec4f( sum[ k ] * 4 * PI / f32( N ), 0 ); }
	let mu = frame.sun.y;
	around[ 9 ] = vec4f( frame.sunlight.rgb * textureSampleLevel( through, smoothly, throughAt( r, mu ), 0 ).rgb * smoothstep( -0.01, 0.01, mu ), 1 );

}
