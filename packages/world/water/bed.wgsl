// bed.wgsl: the ground under a window of moving water ( Shallows.ts ), as its cells have it: the land near the eye with the stones that lie on it,
// how high the still water stands over it and how it runs, and what of it the water's face feels.
//
// The windows think as the pipeline's sea does: x to the east, y to the north, heights over the still sea. The world's z goes south.
//!use coast.wgsl
//!use rivers.wgsl

struct Lie {
	cells: vec2u,
	cell: f32,
	level: f32,				// the still sea's, in the world
	corner: vec2f,
	rough: f32,				// Manning's n of the ground
	stony: f32,				// how much of what holds a river back is its bed's grain: the rest are the stones that these cells know
	stones: f32,			// how high the stones that only the ground's picture shows lie in a river for its water; 1: as they are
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

// ---- the still water over it: how high it stands, how it runs, and 1 more than how steeply it falls where it is a river's

@fragment
fn still( i: Whole ) -> @location( 0 ) vec4f {

	let at = place_at( i.clip.xy );
	var r = riverAt( at, frame.world.x );
	// ( the water here finds its own way round a bend. Told of it as well it ran wrong, and inside a bend, where one piece of the river gives way to the next, two speeds lay side by side:
	// that tore the water up, and a sheet of foam lay on it )
	r.bends = 0;
	// ( some more than it is wide: the banks bound it )
	if ( r.past > 1.6 ) { return vec4f( 0.0 ); }
	// ( no river stands deeper than its bed was cut: where it falls down a cliff its level and the rock's edge do not lie quite alike, and tens of metres of water would come down at once. There it is a sheet )
	let ground = groundUnder( at );
	let level = min( r.level, ground + mix( 0.5 + 0.35 * r.half, 0.15, smoothstep( 0.2, 0.6, r.falls ) ) );
	let runs = riverRuns( r, max( level - ground, 0.05 ) );
	// ( no faster than this: Shallows.ts `RUNS` )
	let slower = min( 1.0, 3.0 / max( length( runs.xy ), 1e-3 ) );
	return vec4f( level - P.level, slower * runs.x, - slower * runs.y, 1.0 + clamp( r.falls, 4e-4, 0.12 ) );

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
	let i = id.y * P.cells.x + id.x;
	let high = textureLoad( heights, id.xy, 0 ).x;
	let still = textureLoad( lies, id.xy, 0 );
	beds[ i ] = high;
	if ( still.w < 0.5 || still.x <= high ) { return; }

	// The bed of a river is all stones, which are only painted on this ground: so its water would run as over a floor. They lie in it for the water's sake, some
	// large ones among many small, none higher than half the depth; the larger the quicker it runs there, for the small ones are gone.
	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	let deep = still.x - high;
	let quick = smoothstep( 0.2, 1.6, length( still.yz ) );
	let large = pow( uneven( x / 0.8, 61 ), 3.0 ) + pow( uneven( x / 1.7 + 5.3, 62 ), 4.0 );
	let small = uneven( x / 0.31, 63 ) - 0.5;
	beds[ i ] = high + min( P.stones * ( 0.32 * quick * large + 0.05 * small ), 0.5 * deep ) * smoothstep( 0.02, 0.15, deep );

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
	var rough = P.rough;
	if ( still.w > 0.5 ) {

		// ( Manning's law turned round: so rough that it runs here as rivers.wgsl says. It counts on the bed's stones as a mountain stream has them, twice what gravel alone does )
		// ( and where the ground is said to lie less deep than it does, by the depth that is left )
		let h = clamp( still.x - own, 0.05, P.deepest );
		rough = P.stony * clamp( sqrt( still.w - 1.0 ) * pow( h, 0.6667 ) / max( length( still.yz ), 0.05 ), 0.03, 0.12 );

	}
	bed[ i ] = vec2f( high, rough );

}
