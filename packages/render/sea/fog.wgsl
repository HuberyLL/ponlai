// fog.wgsl: the picture of the fine water in the air (mist.wgsl): a grid of how much a metre of it takes from a ray, lit by the sun and the sky.
//
// Water in the air swallows nothing: what one drop sends aside the next sends on, so that a thick cloud of it is as white as snow. What gets to a place
// of the sun's own ray is told by how much mist lies on its way (`cross_it`), what goes about in the cloud from drop to drop by scatter.wgsl.
//!use common.wgsl
//!use eye.wgsl
//!use air.wgsl
//!use lit.wgsl
//!use lands.wgsl

struct Fog {
	corner: vec4f,			// of the grid; the side of one of its cells
	cells: vec4f,			// how many there are
	toward: vec4f,			// towards the sun; the unit of the sums
	sunlight: vec4f,		// the number of the pass
};

@group( 0 ) @binding( 0 ) var<uniform> F: Fog;
@group( 0 ) @binding( 1 ) var<storage, read> sums: array<u32>;
@group( 0 ) @binding( 2 ) var into: texture_storage_3d<r32float, write>;

@compute @workgroup_size( 4, 4, 4 )
fn lay( @builtin( global_invocation_id ) id: vec3u ) {

	let n = vec3u( F.cells.xyz );
	if ( any( id >= n ) ) { return; }
	textureStore( into, id, vec4f( f32( sums[ ( id.z * n.y + id.y ) * n.x + id.x ] ) * F.toward.w, 0.0, 0.0, 0.0 ) );

}

@group( 0 ) @binding( 3 ) var fog: texture_3d<f32>;
@group( 0 ) @binding( 4 ) var into_lit: texture_storage_3d<rgba16float, write>;

fn fog_cell( q: vec3i ) -> f32 {

	if ( any( q < vec3i( 0 ) ) || any( q >= vec3i( F.cells.xyz ) ) ) { return 0.0; }
	return textureLoad( fog, q, 0 ).r;

}

// p: a place in the grid, in cells.
fn fog_at( p: vec3f ) -> f32 {

	let i = vec3i( floor( p - 0.5 ) );
	let f = p - 0.5 - floor( p - 0.5 );
	var s = 0.0;

	for ( var k = 0; k < 8; k ++ ) {

		let o = vec3i( k & 1, ( k >> 1u ) & 1, k >> 2u );
		let w = mix( 1.0 - f, f, vec3f( o ) );
		s += w.x * w.y * w.z * fog_cell( i + o );

	}

	return s;

}

// How much of it lies on the way from a place to the sun. A cell of this grid is two of the other's wide.
@compute @workgroup_size( 4, 4, 4 )
fn cross_it( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= textureDimensions( into_lit ) ) ) { return; }

	let p = 2.0 * vec3f( id ) + 1.0;
	var much = 0.0;
	var far = 0.0;

	for ( var k = 0; k < 40; k ++ ) {

		let step = 1.2 * pow( 1.05, f32( k ) );
		much += fog_at( p + F.toward.xyz * ( far + 0.5 * step ) ) * step;
		far += step;

	}

	textureStore( into_lit, id, vec4f( much * F.corner.w, 0.0, 0.0, 0.0 ) );

}

@group( 0 ) @binding( 5 ) var crossed: texture_3d<f32>;
@group( 0 ) @binding( 6 ) var aside: texture_3d<f32>;
@group( 0 ) @binding( 7 ) var behind_it: texture_depth_2d;
@group( 0 ) @binding( 8 ) var<uniform> E: Eye;
@group( 0 ) @binding( 9 ) var<uniform> A: Air;
@group( 0 ) @binding( 10 ) var bright: texture_2d<f32>;
@group( 0 ) @binding( 11 ) var smooth_round: sampler;
@group( 0 ) @binding( 12 ) var<uniform> W: Sunlit;
@group( 0 ) @binding( 13 ) var shade: texture_2d<f32>;
@group( 0 ) @binding( 14 ) var upward: texture_2d<f32>;
@group( 0 ) @binding( 15 ) var<uniform> M: Veil;

@vertex
fn all_over( @builtin( vertex_index ) i: u32 ) -> @builtin( position ) vec4f {

	return vec4f( f32( i & 1u ) * 4.0 - 1.0, f32( i >> 1u ) * 4.0 - 1.0, 0.0, 1.0 );

}

const STEPS_THROUGH = 40;

@fragment
fn march( @builtin( position ) place: vec4f ) -> @location( 0 ) vec4f {

	let d = way_out( E, place.xy );
	let size = F.cells.xyz * F.corner.w;
	let a = ( F.corner.xyz - E.at.xyz ) / d;
	let b = ( F.corner.xyz + size - E.at.xyz ) / d;
	let lo = min( a, b );
	let hi = max( a, b );
	let thing = textureLoad( behind_it, vec2i( place.xy ), 0 );
	let ends = select( 1e9, NEAR / max( thing, 1e-12 ) / dot( d, E.ahead.xyz ), thing > 0.0 );
	let start = max( max( lo.x, max( lo.y, lo.z ) ), 0.0 );
	let end = min( min( hi.x, min( hi.y, hi.z ) ), ends );
	if ( end <= start ) { return vec4f( 0.0 ); }

	let up = vec3f( 0.0, 0.0, 1.0 );
	let shake = fract( unit3( vec3u( vec2u( place.xy ), 19u ) ).x + F.sunlight.w * 0.6180339887 );
	let step = ( end - start ) / f32( STEPS_THROUGH );
	var light = vec3f( 0.0 );
	var left = 1.0;
	var mean = 0.0;

	for ( var i = 0; i < STEPS_THROUGH && left > 0.003; i ++ ) {

		let t = start + ( f32( i ) + shake ) * step;
		let there = E.at.xyz + d * t;
		let p = ( there - F.corner.xyz ) / F.corner.w;
		let much = fog_at( p );
		if ( much <= 0.0 ) { continue; }

		let open = open_at( there.xy, W.toward.w - there.z );
		let on_its_way = F.sunlight.rgb * ( open.x * exp( - crossed_at( there ) ) / ( 4.0 * PI ) + aside_at( there ).x ) + 0.5 * ( open.y * from_sky( up ) + from_under( there, - up ) ) / PI;
		let part = left * ( 1.0 - exp( - much * step ) );
		light += part * on_its_way;
		mean += part * t;
		left *= exp( - much * step );

	}

	let share = 1.0 - left;
	if ( share <= 0.0 ) { return vec4f( 0.0 ); }
	return vec4f( share * through_air( A, light / share, d, mean / share ), share );

}
