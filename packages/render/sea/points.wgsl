// points.wgsl: small work over the points of a water grid.

struct Points {
	cells: vec2u,			// the ground's
	cell: f32,
	count: u32,
	corner: vec2f,
	slack: vec2f,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Points;
@group( 0 ) @binding( 1 ) var<storage, read> heights: array<f32>;
@group( 0 ) @binding( 2 ) var<storage, read_write> rest: array<vec4f>;

// How high the ground lies under each point; far down where nobody knows it.
@compute @workgroup_size( 64 )
fn under( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.count ) { return; }

	let p = ( rest[ i ].xy - P.corner ) / P.cell;
	if ( any( p < vec2f( 0.5 ) ) || any( p > vec2f( P.cells ) - 0.5 ) ) { rest[ i ].w = - 1e3; return; }

	let q = vec2u( p - 0.5 );
	let f = fract( p - 0.5 );
	let j = min( q + 1u, P.cells - 1u );
	rest[ i ].w = mix( mix( heights[ q.y * P.cells.x + q.x ], heights[ q.y * P.cells.x + j.x ], f.x ), mix( heights[ j.y * P.cells.x + q.x ], heights[ j.y * P.cells.x + j.x ], f.x ), f.y );

}

@group( 0 ) @binding( 3 ) var<storage, read> water: array<vec4f>;
@group( 0 ) @binding( 4 ) var<storage, read_write> sum: array<atomic<u32>>;

// The sum of the slopes' variances that the points leave out, in units of 1 / 4096: of every 16th point, which is as good.
@compute @workgroup_size( 64 )
fn left( @builtin( global_invocation_id ) id: vec3u ) {

	let i = 16u * ( id.x + id.y * 64u * 65535u );
	if ( i >= P.count ) { return; }
	atomicAdd( &sum[ 0 ], u32( min( water[ 2u * i ].w, 1.0 ) * 4096.0 + 0.5 ) );

}
