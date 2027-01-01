// outside.wgsl: what the water is like round the windows in which it really moves ( Shallows.ts ), for their edges and where they have only just
// come to: the open sea's long waves, the swell at the coast as sea.wgsl tells it, a river as it runs on the whole. And a river in a window is
// brought back to its level little by little.
//!use read.wgsl
//!use coast.wgsl
//!use liquids.wgsl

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
	let far = wavesAt( at ) * ( long_at( x, 0u ) * leftOf( 0, deep ) + long_at( x, 1u ) * leftOf( 1, deep ) );
	let surf = surfAt( at, deep, P.time );
	return vec3f( far.x + surf.high, far.yz / max( deep, 0.2 ) + vec2f( surf.runs.x, - surf.runs.y ) );

}

// How fast a river's water wells up or drains away, m/s, so that it comes back to its level. And where no swell gets to, behind a beach, what the river brings
// seeps away to the sea: there the land has no way out for it, and it would rise over its banks.
fn drawn_at( id: vec2u, still: vec4f ) -> f32 {

	let i = id.y * P.cells.x + id.x;
	let lacks = still.x - bed[ i ].x - water[ i ].x;
	if ( still.x <= bed[ i ].x ) { return 0.0; }
	let much = clamp( lacks, - 0.3, 0.3 ) / P.sinks;
	if ( still.w > 0.5 ) { return much; }
	let x = P.corner + ( vec2f( id ) + 0.5 ) * P.cell;
	return much * smoothstep( 0.05, 0.0, comesTo( vec2f( x.x, - x.y ) ).much );

}

// Only that, where a wider window tells the rest.
@compute @workgroup_size( 8, 8 )
fn drawn( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }
	let i = id.y * P.cells.x + id.x;
	outer[ P.first + i ].w = drawn_at( id.xy, textureLoad( lies, id.xy, 0 ) );

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let i = id.y * P.cells.x + id.x;
	let still = textureLoad( lies, id.xy, 0 );

	if ( still.w > 0.5 ) {

		outer[ P.first + i ] = vec4f( still.xyz, drawn_at( id.xy, still ) );
		return;

	}

	let deep = - bed[ i ].x;
	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	if ( deep < - 3.0 ) { outer[ P.first + i ] = vec4f( - 1e3, 0.0, 0.0, 0.0 ); return; }
	outer[ P.first + i ] = vec4f( sea_at( x, deep ).x, sea_at( x + vec2f( 0.5 * P.cell, 0.0 ), deep ).y, sea_at( x + vec2f( 0.0, 0.5 * P.cell ), deep ).z, drawn_at( id.xy, still ) );

}
