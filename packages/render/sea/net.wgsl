// net.wgsl: the net of sunlight on the ground under water. Each point of the water's surface sends its share of the sun down along
// the ray that the surface bends, onto the ground it meets; where rays crowd together the ground is bright. Run once for each
// colour, because water bends blue a little more than red: that is the faint colour at the net's edges.
//!use common.wgsl

struct Net {
	cells: vec2u,			// the net's own field, on the ground
	cell: f32,
	one: f32,				// the light that one count stands for
	corner: vec2f,
	rows: u32,				// of the surface's grid
	cols: u32,
	sun: vec3f,				// towards the sun
	bends: f32,				// the water's index of refraction for this colour
	ground_cells: vec2u,
	ground_cell: f32,
	dim: f32,				// how much of this colour a metre of water takes
	ground_corner: vec2f,
	layer: u32,
	tall: f32,				// no ground stands higher than this
};

@group( 0 ) @binding( 0 ) var<uniform> P: Net;
@group( 0 ) @binding( 1 ) var<storage, read> surface: array<vec4f>;		// skin.wgsl's
@group( 0 ) @binding( 2 ) var<storage, read> foam: array<vec4f>;		// drape.wgsl's; or one for all
@group( 0 ) @binding( 3 ) var<storage, read> ground: array<f32>;		// heights
@group( 0 ) @binding( 4 ) var<storage, read_write> net: array<atomic<u32>>;

fn ground_at( x: vec2f ) -> f32 {

	let p = ( x - P.ground_corner ) / P.ground_cell - 0.5;
	let n = vec2i( P.ground_cells ) - 1;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let a = clamp( i, vec2i( 0 ), n );
	let b = clamp( i + 1, vec2i( 0 ), n );
	let w = i32( P.ground_cells.x );
	return mix( mix( ground[ a.y * w + a.x ], ground[ a.y * w + b.x ], f.x ), mix( ground[ b.y * w + a.x ], ground[ b.y * w + b.x ], f.x ), f.y );

}

fn place( c: i32, r: i32 ) -> vec3f {

	return surface[ 2u * ( u32( clamp( r, 0, i32( P.rows ) - 1 ) ) * P.cols + u32( clamp( c, 0, i32( P.cols ) - 1 ) ) ) ].xyz;

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= P.cols || id.y >= P.rows ) { return; }

	let c = i32( id.x );
	let r = i32( id.y );
	let p = place( c, r );
	let deep = p.z - ground_at( p.xy );
	if ( deep <= 0.0 ) { return; }

	// The share of the sun that this piece of surface catches, less what it mirrors and what foam stops.
	var a = 0.25 * cross( place( c + 1, r ) - place( c - 1, r ), place( c, r + 1 ) - place( c, r - 1 ) );
	a *= sign( a.z );
	let n = normalize( a );
	let i = dot( n, P.sun );
	if ( i <= 0.0 ) { return; }

	// Land between here and the sun.
	for ( var k = 0; k < 44; k ++ ) {

		let x = p + P.sun * ( 0.06 * pow( 1.15, f32( k ) ) - 0.02 );
		if ( x.z > P.tall ) { break; }
		if ( x.z < ground_at( x.xy ) ) { return; }

	}

	let d = refract( - P.sun, n, 1.0 / P.bends );
	let o = - dot( n, d );
	let s = ( i - P.bends * o ) / ( i + P.bends * o );
	let t = ( P.bends * i - o ) / ( P.bends * i + o );
	var light = dot( a, P.sun ) * ( 1.0 - 0.5 * ( s * s + t * t ) ) * ( 1.0 - foam[ min( id.y * P.cols + id.x, arrayLength( &foam ) - 1u ) ].x );

	// Down to the ground.
	var far = deep / max( - d.z, 0.2 );

	for ( var k = 0; k < 8; k ++ ) {

		let x = p + d * far;
		far = max( far + 0.9 * ( x.z - ground_at( x.xy ) ) / max( - d.z, 0.2 ), 0.0 );

	}

	light *= exp( - P.dim * far ) / ( P.cell * P.cell );
	let q = ( p.xy + d.xy * far - P.corner ) / P.cell - 0.5;
	let k = vec2i( floor( q ) );
	let f = q - floor( q );

	for ( var v = 0; v < 2; v ++ ) {

		for ( var u = 0; u < 2; u ++ ) {

			let g = k + vec2i( u, v );
			if ( any( g < vec2i( 0 ) ) || any( g >= vec2i( P.cells ) ) ) { continue; }

			let share = select( f.x, 1.0 - f.x, u == 0 ) * select( f.y, 1.0 - f.y, v == 0 );
			atomicAdd( &net[ ( P.layer * P.cells.y + u32( g.y ) ) * P.cells.x + u32( g.x ) ], u32( light * share / P.one + 0.5 ) );

		}

	}

}

// How high the water stands over each cell, and the light of the cells that lie dry just now, which have the sun as it comes.
@group( 0 ) @binding( 5 ) var<storage, read_write> levels: array<atomic<i32>>;		// three to a cell: heights, how much of a point it got, light

@compute @workgroup_size( 8, 8 )
fn tell( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= P.cols || id.y >= P.rows ) { return; }

	let c = i32( id.x );
	let r = i32( id.y );
	let p = place( c, r );
	let area = abs( 0.25 * cross( place( c + 1, r ) - place( c - 1, r ), place( c, r + 1 ) - place( c, r - 1 ) ).z );
	let light = select( 0.0, P.sun.z * area / ( P.cell * P.cell ), p.z <= ground_at( p.xy ) );
	let q = ( p.xy - P.corner ) / P.cell - 0.5;
	let k = vec2i( floor( q ) );
	let f = q - floor( q );

	for ( var j = 0u; j < 4u; j ++ ) {

		let s = vec2u( j & 1u, j >> 1u );
		let g = k + vec2i( s );
		if ( any( g < vec2i( 0 ) ) || any( g >= vec2i( P.cells ) ) ) { continue; }
		let share = 65536.0 * select( f.x, 1.0 - f.x, s.x == 0u ) * select( f.y, 1.0 - f.y, s.y == 0u );
		let i = 3u * ( u32( g.y ) * P.cells.x + u32( g.x ) );
		atomicAdd( &levels[ i ], i32( round( share * p.z ) ) );
		atomicAdd( &levels[ i + 1u ], i32( round( share ) ) );
		atomicAdd( &levels[ i + 2u ], i32( round( share * light ) ) );

	}

}

@group( 0 ) @binding( 6 ) var<storage, read> counts: array<u32>;
@group( 0 ) @binding( 7 ) var<storage, read> told: array<i32>;
@group( 0 ) @binding( 8 ) var into: texture_storage_2d<rgba16float, write>;

// All of it as a picture: the three colours, and the water's height.
@compute @workgroup_size( 8, 8 )
fn lay( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let i = id.y * P.cells.x + id.x;
	let n = P.cells.x * P.cells.y;
	let q = vec3f( vec3i( told[ 3u * i ], told[ 3u * i + 1u ], told[ 3u * i + 2u ] ) ) / 65536.0;
	let near = vec2i( ( vec2f( id.xy ) + 0.5 ) * vec2f( f32( P.cols ), f32( P.rows ) ) / vec2f( P.cells ) );
	textureStore( into, id.xy, vec4f( vec3f( vec3u( counts[ i ], counts[ i + n ], counts[ i + 2u * n ] ) ) * P.one + q.z, select( place( near.x, near.y ).z, q.x / max( q.y, 1e-3 ), q.y > 0.01 ) ) );

}
