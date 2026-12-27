// apart.wgsl: how far every grain of the nets is from the nearest cloud, in grains, so that a look goes through empty air in long
// strides. A grain is two cells a side. The farthest of three ways apart is what counts, so each way can be gone through by itself.
//!use nets.wgsl

const FARTHEST = 7u;
override ALONG: u32 = 0u;		// x, y, z

@group( 0 ) @binding( 22 ) var smooth_: sampler;
@group( 0 ) @binding( 23 ) var grams: texture_3d<f32>;
@group( 0 ) @binding( 24 ) var<storage, read> before: array<u32>;
@group( 0 ) @binding( 25 ) var<storage, read_write> after: array<u32>;
@group( 0 ) @binding( 26 ) var apart_out: texture_storage_3d<r32uint, write>;

fn grain( k: u32, g: vec3u ) -> u32 { return ( ( k * GRAINS.z + g.z ) * GRAINS.y + g.y ) * GRAINS.x + g.x; }

// 0 where a grain or a cell beside it holds cloud. A look at the corner of eight cells sees whether any of them does.
@compute @workgroup_size( 4, 4, 4 )
fn full( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= vec3u( GRAINS.xy, GRAINS.z * NETS ) ) ) { return; }

	let n = vec3f( textureDimensions( grams ) );
	var s = 0.0;
	for ( var i = 0u; i < 8u; i ++ ) { s += textureSampleLevel( grams, smooth_, vec3f( 2u * ( g + vec3u( i & 1u, ( i >> 1u ) & 1u, i >> 2u ) ) ) / n, 0.0 ).x; }
	after[ grain( g.z / GRAINS.z, vec3u( g.xy, g.z % GRAINS.z ) ) ] = select( FARTHEST, 0u, s > 0.0 );

}

fn least( g: vec3u ) -> u32 {

	let k = g.z / GRAINS.z;
	let c = vec3i( vec3u( g.xy, g.z % GRAINS.z ) );
	var m = FARTHEST;

	for ( var i = 1 - i32( FARTHEST ); i < i32( FARTHEST ); i ++ ) {

		var q = c;
		q[ ALONG ] += i;
		// beyond its own net nothing is known, but that no cloud is under the sea
		var v = select( 0u, FARTHEST, q.z < 0 );
		if ( all( q >= vec3i( 0 ) ) && all( q < vec3i( GRAINS ) ) ) { v = before[ grain( k, vec3u( q ) ) ]; }
		m = min( m, max( u32( abs( i ) ), v ) );

	}

	return m;

}

@compute @workgroup_size( 4, 4, 4 )
fn along( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= vec3u( GRAINS.xy, GRAINS.z * NETS ) ) ) { return; }
	after[ grain( g.z / GRAINS.z, vec3u( g.xy, g.z % GRAINS.z ) ) ] = least( g );

}

@compute @workgroup_size( 4, 4, 4 )
fn apart( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= vec3u( GRAINS.xy, GRAINS.z * NETS ) ) ) { return; }
	textureStore( apart_out, g, vec4u( least( g ) ) );

}
