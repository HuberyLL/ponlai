// screen.wgsl: takes a picture from the numbers it was put together in ( whole.wgsl ), and shows a finished one on the screen.

struct Size { size: vec2u, times: f32, pad: f32 };
@group( 0 ) @binding( 0 ) var<uniform> D: Size;
@group( 0 ) @binding( 1 ) var<storage, read> whole: array<vec4f>;
@group( 0 ) @binding( 2 ) var light_out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 3 ) var shown: texture_2d<f32>;

@compute @workgroup_size( 8, 8 )
fn lay( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= D.size ) ) { return; }
	textureStore( light_out, g.xy, min( whole[ g.y * D.size.x + g.x ] / D.times, vec4f( 65000.0 ) ) );

}

@vertex
fn vs( @builtin( vertex_index ) i: u32 ) -> @builtin( position ) vec4f { return vec4f( f32( ( i << 1u ) & 2u ) * 2.0 - 1.0, f32( i & 2u ) * 2.0 - 1.0, 0.0, 1.0 ); }

@fragment
fn fs( @builtin( position ) p: vec4f ) -> @location( 0 ) vec4f {

	// a dither of one step, or an even sky would show its steps
	let q = vec2u( p.xy );
	let grain = f32( ( ( ( q.x * 1973u + q.y * 9277u ) * 26699u ) >> 8u ) & 255u ) / 256.0 - 0.5;
	return vec4f( textureLoad( shown, q, 0 ).xyz + grain / 255.0, 1.0 );

}
