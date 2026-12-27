// facing.wgsl: makes the points of a water grid ready to be drawn: sinks them behind the earth's curve, puts those that only fill a
// row on the line between their neighbours, and gives each the mean of the ways its faces look, each face by its angle there.

struct Mesh {
	eye: vec2f,				// the grid's middle, from which the earth falls away
	bend: f32,				// half the earth's curvature; 0 for a small piece of sea
	points: u32,
	faces: u32,				// squares
	betweens: u32,
	shore: f32,				// 1: the points know the water's depth (skin.wgsl)
	slack: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Mesh;
@group( 0 ) @binding( 1 ) var<storage, read_write> water: array<vec4f>;		// two for each point, as surface.wgsl and skin.wgsl leave them
@group( 0 ) @binding( 2 ) var<storage, read> between: array<vec4u>;
@group( 0 ) @binding( 3 ) var<storage, read> corners: array<u32>;
@group( 0 ) @binding( 4 ) var<storage, read_write> leans: array<atomic<i32>>;
@group( 0 ) @binding( 5 ) var<storage, read_write> facing: array<vec4f>;	// the way it looks; how shallow the water is, 1 at its edge
@group( 0 ) @binding( 6 ) var<storage, read> rest: array<vec4f>;

const FINE = 262144.0;

@compute @workgroup_size( 64 )
fn sink( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.points ) { return; }

	let d = rest[ i ].xy - P.eye;
	water[ 2u * i ].z -= dot( d, d ) * P.bend;

}

@compute @workgroup_size( 64 )
fn straighten( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.betweens ) { return; }

	let b = between[ i ];
	water[ 2u * b.x ] = vec4f( mix( water[ 2u * b.y ].xyz, water[ 2u * b.z ].xyz, bitcast<f32>( b.w ) ), water[ 2u * b.x ].w );

}

fn angle( a: vec3f, b: vec3f ) -> f32 {

	return acos( clamp( dot( a, b ) / max( length( a ) * length( b ), 1e-12 ), - 1.0, 1.0 ) );

}

@compute @workgroup_size( 64 )
fn gather( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.faces ) { return; }

	let k = array<u32, 4>( corners[ 6u * i ], corners[ 6u * i + 1u ], corners[ 6u * i + 2u ], corners[ 6u * i + 5u ] );
	let p = array<vec3f, 4>( water[ 2u * k[ 0 ] ].xyz, water[ 2u * k[ 1 ] ].xyz, water[ 2u * k[ 2 ] ].xyz, water[ 2u * k[ 3 ] ].xyz );
	let a = cross( p[ 2 ] - p[ 0 ], p[ 3 ] - p[ 1 ] );
	if ( dot( a, a ) <= 0.0 ) { return; }

	let n = normalize( a );

	for ( var c = 0u; c < 4u; c ++ ) {

		let w = angle( p[ ( c + 1u ) % 4u ] - p[ c ], p[ ( c + 3u ) % 4u ] - p[ c ] );
		let q = vec3i( round( n * w * FINE ) );
		atomicAdd( &leans[ 3u * k[ c ] ], q.x );
		atomicAdd( &leans[ 3u * k[ c ] + 1u ], q.y );
		atomicAdd( &leans[ 3u * k[ c ] + 2u ], q.z );

	}

}

@compute @workgroup_size( 64 )
fn settle( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.points ) { return; }

	let q = vec3f( f32( atomicLoad( &leans[ 3u * i ] ) ), f32( atomicLoad( &leans[ 3u * i + 1u ] ) ), f32( atomicLoad( &leans[ 3u * i + 2u ] ) ) );
	let n = select( vec3f( 0.0, 0.0, 1.0 ), normalize( q ), dot( q, q ) > 0.0 );
	facing[ i ] = vec4f( n * sign( n.z + 1e-9 ), P.shore * exp( - max( water[ 2u * i + 1u ].z, 0.0 ) / 0.3 ) );

}
