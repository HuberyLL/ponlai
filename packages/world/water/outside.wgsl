// outside.wgsl: what the water is like round the windows in which it really moves ( Shallows.ts ), for their edges and where they have only just
// come to: the open sea's long waves, the swell at the coast as sea.wgsl tells it, a river as it runs on the whole. And a river in a window is
// brought back to its level little by little.
//!use read.wgsl
//!use coast.wgsl

struct Outside {
	cells: vec2u,
	cell: f32,
	first: u32,				// where this moment is written
	corner: vec2f,
	time: f32,
	sinks: f32,				// how many seconds a river takes to come back to its level
};

@group( 0 ) @binding( 0 ) var<uniform> S: Sea;
@group( 0 ) @binding( 1 ) var<uniform> P: Outside;
@group( 0 ) @binding( 2 ) var<storage, read> sums: array<vec2f>;
@group( 0 ) @binding( 3 ) var<storage, read_write> outer: array<vec4f>;
@group( 0 ) @binding( 4 ) var<storage, read> bed: array<vec2f>;
@group( 0 ) @binding( 5 ) var<storage, read> water: array<vec4f>;
@group( 0 ) @binding( 6 ) var lies: texture_2d<f32>;

// ( height, the water carried east and north: rim.wgsl )
fn long_at( x: vec2f, tile: u32 ) -> vec3f {

	let N = i32( S.n );
	let p = fract( turn( x, - S.tile[ tile ].y ) / S.tile[ tile ].x ) * S.n;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let a = spline( f.x );
	let b = spline( f.y );
	let whole = u32( N * N ) * TILES;
	var w = vec3f( 0.0 );

	for ( var v = 0; v < 4; v ++ ) {

		for ( var u = 0; u < 4; u ++ ) {

			let q = ( i + vec2i( u - 1, v - 1 ) + 4 * N ) % N;
			let at = tile * u32( N * N ) + u32( q.y * N + q.x );
			w += a[ u ] * b[ v ] * vec3f( sums[ at + whole ].x, sums[ at + 4u * whole ] );

		}

	}

	return w;

}

// The surface over the still sea, and how fast the water under it runs.
fn sea_at( x: vec2f, deep: f32 ) -> vec3f {

	let at = vec2f( x.x, - x.y );
	let far = long_at( x, 0u ) * leftOf( 0, deep ) + long_at( x, 1u ) * leftOf( 1, deep );
	let surf = surfAt( at, deep, P.time ).high;
	// ( it runs to where it comes later )
	let e = 4.0;
	let uv = at / ( 2.0 * frame.world.x ) + 0.5;
	let d = e / ( 2.0 * frame.world.x );
	let way = vec2f( textureSampleLevel( coast, evenly, uv + vec2f( d, 0.0 ), 0.0 ).x - textureSampleLevel( coast, evenly, uv - vec2f( d, 0.0 ), 0.0 ).x, textureSampleLevel( coast, evenly, uv - vec2f( 0.0, d ), 0.0 ).x - textureSampleLevel( coast, evenly, uv + vec2f( 0.0, d ), 0.0 ).x );
	let h = max( deep, 0.2 );
	return vec3f( far.x + surf, far.yz / h + surf * sqrt( G / h ) * way / max( length( way ), 1e-4 ) );

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let i = id.y * P.cells.x + id.x;
	let still = textureLoad( lies, id.xy, 0 );

	if ( still.w > 0.5 ) {

		let lacks = still.x - bed[ i ].x - water[ i ].x;
		outer[ P.first + i ] = vec4f( still.xyz, select( 0.0, clamp( lacks, - 0.3, 0.3 ) / P.sinks, still.x > bed[ i ].x ) );
		return;

	}

	let deep = - bed[ i ].x;
	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	if ( deep < - 3.0 ) { outer[ P.first + i ] = vec4f( - 1e3, 0.0, 0.0, 0.0 ); return; }
	outer[ P.first + i ] = vec4f( sea_at( x, deep ).x, sea_at( x + vec2f( 0.5 * P.cell, 0.0 ), deep ).y, sea_at( x + vec2f( 0.0, 0.5 * P.cell ), deep ).z, 0.0 );

}
