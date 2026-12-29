// needs: frame.wgsl, guest.wgsl
// Balls that lie on the ground ( Balls.ts ).
struct Ball { at: vec4f, grey: f32, rough: f32, what: f32, k: f32 }
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<uniform> balls: array<Ball, 3>;
@group( 0 ) @binding( 2 ) var<uniform> toClip: mat4x4f;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) n: vec3f, @location( 1 ) @interpolate( flat ) k: u32 }

/** the way from a ball's middle to the i-th of its corners: 48 round, 24 up */
fn cornerOf( i: u32 ) -> vec3f {

	const TURNS = array<vec2u, 6>( vec2u( 0, 0 ), vec2u( 0, 1 ), vec2u( 1, 0 ), vec2u( 1, 0 ), vec2u( 0, 1 ), vec2u( 1, 1 ) );
	let q = vec2u( ( i / 6 ) % 48, i / ( 6 * 48 ) ) + TURNS[ i % 6 ];
	let a = 6.2831853 * f32( q.x ) / 48;
	let b = 3.14159265 * ( f32( q.y ) / 24 - 0.5 );
	return vec3f( cos( a ) * cos( b ), sin( b ), sin( a ) * cos( b ) );

}
@vertex fn vs( @builtin( vertex_index ) i: u32, @builtin( instance_index ) k: u32 ) -> Corner {

	let n = cornerOf( i );
	return Corner( frame.toClip * vec4f( balls[ k ].at.xyz + n * balls[ k ].at.w, 1 ), n, k );

}
@vertex fn vs_cast( @builtin( vertex_index ) i: u32, @builtin( instance_index ) k: u32 ) -> @builtin( position ) vec4f {

	return toClip * vec4f( balls[ k ].at.xyz + cornerOf( i ) * balls[ k ].at.w, 1 );

}
@fragment fn fs( i: Corner ) -> Told {

	let n = normalize( i.n );
	let b = balls[ i.k ];
	return tells( b.grey * select( vec3f( 1 ), vec3f( 0.35, 1, 0.2 ), i.k == 2 ), b.rough, n, n, 1, 0, vec3f( 0 ), b.what );

}
