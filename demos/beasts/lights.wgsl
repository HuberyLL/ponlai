// needs: frame.wgsl, writes.wgsl
// Balls that shine of themselves, one for each light of a spell ( Lights.ts ).
struct Shining { at: vec4f, glow: vec4f }
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<storage, read> lights: array<Shining>;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) n: vec3f, @location( 1 ) @interpolate( flat ) k: u32, @location( 2 ) toEye: vec3f }

/** the way from a ball's middle to the i-th of its corners: 20 round, 10 up */
fn cornerOf( i: u32 ) -> vec3f {

	const TURNS = array<vec2u, 6>( vec2u( 0, 0 ), vec2u( 0, 1 ), vec2u( 1, 0 ), vec2u( 1, 0 ), vec2u( 0, 1 ), vec2u( 1, 1 ) );
	let q = vec2u( ( i / 6 ) % 20, i / ( 6 * 20 ) ) + TURNS[ i % 6 ];
	let a = 6.2831853 * f32( q.x ) / 20;
	let b = 3.14159265 * ( f32( q.y ) / 10 - 0.5 );
	return vec3f( cos( a ) * cos( b ), sin( b ), sin( a ) * cos( b ) );

}
@vertex fn vs( @builtin( vertex_index ) i: u32, @builtin( instance_index ) k: u32 ) -> Corner {

	let n = cornerOf( i );
	let p = lights[ k ].at.xyz + n * lights[ k ].at.w;
	return Corner( frame.toClip * vec4f( p, 1 ), n, k, frame.eye.xyz - p );

}
@fragment fn fs( i: Corner ) -> Thing {

	let n = normalize( i.n );
	// ( paler in its middle, where one looks into the thick of it )
	let deep = pow( abs( dot( n, normalize( i.toEye ) ) ), 3.0 );
	let glow = lights[ i.k ].glow.rgb;
	let most = max( glow.r, max( glow.g, glow.b ) );
	return written( Solid( vec3f( 0.02 ), 1, vec3f( 0 ), 0, n, n, 0, 0, mix( glow, 1.2 * most * sqrt( glow / most ), deep ) ) );

}
