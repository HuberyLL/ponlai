// surface.wgsl: where the open sea is for each point of a grid laid over the still one. The points tell only of its shape, as far as
// they are close enough for that: which way the water looks each pixel reads for itself (water.wgsl), so there may be fewer of them than
// pixels.
//!use read.wgsl

struct Grid { count: u32, first: u32, a: u32, b: u32 };

@group( 0 ) @binding( 0 ) var<uniform> S: Sea;
@group( 0 ) @binding( 1 ) var<uniform> Q: Grid;
@group( 0 ) @binding( 2 ) var shape: texture_2d_array<f32>;
@group( 0 ) @binding( 3 ) var slope: texture_2d_array<f32>;
@group( 0 ) @binding( 4 ) var<storage, read> rest: array<vec4f>;			// x, y, spacing, slack
@group( 0 ) @binding( 5 ) var<storage, read> lost: array<f32>;				// the slopes' variance left out, by tile and level
@group( 0 ) @binding( 6 ) var<storage, read_write> out: array<vec4f>;		// position, variance left out; then: the picture reads all of its slopes itself; how high the gusts let the short waves stand; its area; the share of the tiles that no point carries

@compute @workgroup_size( 64 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let i = Q.first + id.x + id.y * 64u * 65535u;
	if ( i >= Q.count ) { return; }

	let r = rest[ i ];
	var shp = vec4f( 0.0 );
	var slp = vec4f( 0.0 );
	var left = 0.0;
	var fine = 0.0;
	let gust = gusty( S, r.xy );

	for ( var t = 0u; t < TILES; t ++ ) {

		var q = S.tile[ t ];
		q.z *= fed( t, gust );
		if ( q.z < 0.0 ) { fine = max( fine, - q.z ); }
		if ( q.z <= 0.0 ) { continue; }

		let u = turn( r.xy, - q.y ) / q.x;
		let level = clamp( log2( r.z * S.n / q.x ), 0.0, S.levels - 1.0 );
		let l = u32( level );
		let f = level - floor( level );
		var w = tile_at( shape, slope, t, u, l );
		left += mix( lost[ t * 16u + l ], lost[ t * 16u + l + 1u ], f ) * q.z * q.z;

		if ( f > 0.0 ) {

			let v = tile_at( shape, slope, t, u, min( l + 1u, u32( S.levels ) - 1u ) );
			w.shape = mix( w.shape, v.shape, f );
			w.slope = mix( w.slope, v.slope, f );

		}

		shp += q.z * w.shape;
		slp += q.z * w.slope;

	}

	let area = ( 1.0 + slp.z ) * ( 1.0 + slp.w ) - shp.w * shp.w;
	out[ 2u * i ] = vec4f( r.xy + shp.xy, shp.z, left );
	out[ 2u * i + 1u ] = vec4f( 1.0, gust, area, fine );

}
