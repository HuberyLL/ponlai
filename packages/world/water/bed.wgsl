// bed.wgsl: the ground under a window of moving water ( Shallows.ts ), as its cells have it: the land near the eye with the stones that lie on it,
// how high the still water stands over it and how it runs, and what of it the water's face feels.
//
// The windows think as the pipeline's sea does: x to the east, y to the north, heights over the still sea. The world's z goes south.
//!use coast.wgsl

struct Lie {
	cells: vec2u,
	cell: f32,
	level: f32,				// the still sea's, in the world
	corner: vec2f,
	rough: f32,				// Manning's n of the ground, and of a river's
	stony: f32,
	deepest: f32,			// no ground is said to lie deeper under the still water than this
	from_: u32,				// `smooth_out`: which of the beds is made even over how many cells, and which it becomes
	into: u32,
	step: i32,
};

const HIGH = 8000.0;

@group( 0 ) @binding( 0 ) var<uniform> P: Lie;

struct Whole { @builtin( position ) clip: vec4f };
struct Height { @location( 0 ) high: f32, @builtin( frag_depth ) depth: f32 };

fn as_height( high: f32 ) -> Height { return Height( high, 0.5 + high / HIGH ); }
fn place_at( pixel: vec2f ) -> vec2f { let x = P.corner + pixel * P.cell; return vec2f( x.x, - x.y ); }
fn clip_at( at: vec2f, high: f32 ) -> vec4f { let q = ( vec2f( at.x, - at.y ) - P.corner ) / P.cell / vec2f( P.cells ); return vec4f( q.x * 2.0 - 1.0, 1.0 - q.y * 2.0, 0.5 + high / HIGH, 1.0 ); }

// ---- the land

@vertex
fn everywhere( @builtin( vertex_index ) i: u32 ) -> Whole { return Whole( vec4f( f32( i & 1u ) * 4.0 - 1.0, f32( i >> 1u ) * 4.0 - 1.0, 0.0, 1.0 ) ); }

@fragment
fn land( i: Whole ) -> Height {

	// ( a cell is as high as the ground is in it on the whole )
	var sum = 0.0;
	for ( var k = 0; k < 4; k ++ ) { sum += 0.25 * groundUnder( place_at( i.clip.xy + 0.5 * vec2f( f32( k & 1 ), f32( k >> 1u ) ) - 0.25 ) ); }
	return as_height( sum - P.level );

}

// ---- the stones on it

struct Stone { rows: array<vec4f, 3>, ball: vec4f, which: vec4f };
@group( 0 ) @binding( 1 ) var<storage, read> stones: array<Stone>;
@group( 0 ) @binding( 2 ) var tops: texture_2d_array<f32>;

struct OnStone { @builtin( position ) clip: vec4f, @location( 0 ) at: vec2f, @location( 1 ) @interpolate( flat ) one: u32 };

const QUAD = array<vec2f, 6>( vec2f( - 1.0, - 1.0 ), vec2f( 1.0, - 1.0 ), vec2f( 1.0, 1.0 ), vec2f( - 1.0, - 1.0 ), vec2f( 1.0, 1.0 ), vec2f( - 1.0, 1.0 ) );

@vertex
fn stone_vs( @builtin( vertex_index ) i: u32, @builtin( instance_index ) one: u32 ) -> OnStone {

	let s = stones[ one ];
	var quad = QUAD;
	let size = length( vec3f( s.rows[ 0 ].y, s.rows[ 1 ].y, s.rows[ 2 ].y ) );
	let at = vec2f( s.rows[ 0 ].w, s.rows[ 2 ].w ) + quad[ i ] * size * ( s.ball.w + length( s.ball.xz ) );
	return OnStone( clip_at( at, 0.0 ), at, one );

}

@fragment
fn stone_fs( i: OnStone ) -> Height {

	// ( straight up from here to the plane that the stone lies on, and from there to its top: things/Things.ts `stoneAt` )
	let s = stones[ i.one ];
	let up = vec3f( s.rows[ 0 ].y, s.rows[ 1 ].y, s.rows[ 2 ].y );
	let size = length( up );
	let d = i.at - vec2f( s.rows[ 0 ].w, s.rows[ 2 ].w );
	let p = vec3f( d.x, - ( up.x * d.x + up.z * d.y ) / up.y, d.y );
	let own = vec2f( dot( vec3f( s.rows[ 0 ].x, s.rows[ 1 ].x, s.rows[ 2 ].x ), p ), dot( vec3f( s.rows[ 0 ].z, s.rows[ 1 ].z, s.rows[ 2 ].z ), p ) ) / ( size * size );
	let n = vec2f( textureDimensions( tops ) );
	let q = vec2i( floor( ( ( own - s.ball.xz ) / s.ball.w + 1.0 ) * 0.5 * n ) );
	if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( n ) ) ) { discard; }
	let top = textureLoad( tops, q, u32( s.which.x ), 0 ).x;
	if ( top < - 1e3 ) { discard; }
	return as_height( s.rows[ 1 ].w + p.y + top * size * size / up.y - P.level );

}

// ---- the still water over it: how high it stands, how it runs, whether it is a river's

@group( 0 ) @binding( 3 ) var<storage, read> bands: array<vec4f>;		// ( Water.ts )

struct OnRiver { @builtin( position ) clip: vec4f, @location( 0 ) level: f32, @location( 1 ) runs: vec3f, @location( 2 ) across: f32 };

@vertex
fn river_vs( @builtin( vertex_index ) i: u32, @builtin( instance_index ) piece: u32 ) -> OnRiver {

	var quad = QUAD;
	let q = quad[ i ];
	let end = piece * 4u + select( 0u, 2u, q.y > 0.0 );
	let a = bands[ end ];
	let b = bands[ end + 1u ];
	// ( as wide as it is and some more: the banks bound it )
	let wide = ( a.w + 1.6 ) / a.w;
	return OnRiver( clip_at( a.xz + vec2f( - b.y, b.x ) * q.x * a.w * wide, a.y - P.level ), a.y - P.level, vec3f( b.x, - b.y, b.z ), q.x * wide );

}

@fragment
fn river_fs( i: OnRiver ) -> @location( 0 ) vec4f {

	return vec4f( i.level, normalize( i.runs.xy ) * i.runs.z * 1.3 * sqrt( max( 1.0 - i.across * i.across, 0.0 ) ), 1.0 );

}

// ---- what of the ground the water feels
//
// What lies on the bed reaches up to the surface only as 1 / cosh( k h ) ( packages/render/sea/felt.ts ), which for all but the shortest is a
// blur as wide as the water is deep. Five blurs, each twice as wide, are made one from the other ( a spline whose cells lie ever farther apart ).

@group( 0 ) @binding( 4 ) var heights: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var<storage, read_write> beds: array<f32>;		// six of them, one after the other
@group( 0 ) @binding( 6 ) var lies: texture_2d<f32>;
@group( 0 ) @binding( 7 ) var<storage, read_write> bed: array<vec2f>;
@group( 0 ) @binding( 8 ) var<storage, read_write> water: array<vec4f>;

@compute @workgroup_size( 8, 8 )
fn lay_out( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }
	beds[ id.y * P.cells.x + id.x ] = textureLoad( heights, id.xy, 0 ).x;

}

@compute @workgroup_size( 8, 8 )
fn smooth_out( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	var W = array<f32, 5>( 0.0625, 0.25, 0.375, 0.25, 0.0625 );
	let all_ = P.cells.x * P.cells.y;
	var sum = 0.0;

	for ( var v = 0; v < 5; v ++ ) {

		for ( var u = 0; u < 5; u ++ ) {

			let q = clamp( vec2i( id.xy ) + ( vec2i( u, v ) - 2 ) * P.step, vec2i( 0 ), vec2i( P.cells ) - 1 );
			sum += W[ u ] * W[ v ] * beds[ P.from_ * all_ + u32( q.y ) * P.cells.x + u32( q.x ) ];

		}

	}

	beds[ P.into * all_ + id.y * P.cells.x + id.x ] = sum;

}

@compute @workgroup_size( 8, 8 )
fn settle( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	// How wide each of them is blurred, in cells: a pass of a spline whose cells lie s apart adds s² to the square of that.
	var WIDE = array<f32, 6>( 0.0, 1.0, 2.236, 4.583, 9.22, 18.47 );
	let i = id.y * P.cells.x + id.x;
	let all_ = P.cells.x * P.cells.y;
	let still = textureLoad( lies, id.xy, 0 );
	let own = beds[ i ];
	let deep = still.x - own;
	var high = own;

	if ( deep > 0.0 ) {

		let w = min( deep / P.cell, WIDE[ 5 ] );
		var k = 0u;
		while ( k < 4u && w > WIDE[ k + 1u ] ) { k ++; }
		let felt = mix( beds[ k * all_ + i ], beds[ ( k + 1u ) * all_ + i ], clamp( ( w - WIDE[ k ] ) / ( WIDE[ k + 1u ] - WIDE[ k ] ), 0.0, 1.0 ) );
		// ( a gap between rocks stays water )
		high = max( min( felt, still.x - 0.4 * deep ), still.x - P.deepest );

	}

	// Where the ground has only become finer the water keeps its level.
	let before = bed[ i ].x;
	if ( water[ i ].x > 0.0 && before < 1e8 ) { water[ i ].x = max( water[ i ].x + before - high, 0.0 ); }
	bed[ i ] = vec2f( high, select( P.rough, P.stony, still.w > 0.5 ) );

}
