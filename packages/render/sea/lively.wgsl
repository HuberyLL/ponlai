// lively.wgsl: in which tiles of a field of foam ( 8 × 8 cells ) there is anything to do, so that the steps of the foam run over those alone. There is where foam or
// air is, or was a moment ago, or lies so near that the water may bring it; where a front, falling drops or the edge of the water are about, which make it; and once in
// a while everywhere, for ground that dries.

struct Lively {
	cells: vec2u,			// the foam's field
	cell: f32,
	step: u32,				// the number of this step, from 1 on
	corner: vec2f,
	reach: i32,				// the water brings things from no farther than so many tiles in a step
	rest: u32,				// a tile where there has been nothing for so many steps is left alone
	from_cells: vec2u,		// the shore's field
	from_cell: f32,
	runs: f32,				// how far ahead of a front its lobes run, metres
	from_corner: vec2f,
	shallow: f32,			// water less deep than this may be the edge of it: there is always something to do in it
	every: u32,				// a tile left alone is run over once in so many steps
	since: u32,				// for a picture: the tiles that have been run over since this step
	by: vec2i,				// how many tiles the field goes on
};

@group( 0 ) @binding( 0 ) var<uniform> P: Lively;
@group( 0 ) @binding( 1 ) var<storage, read> water: array<vec4f>;			// level.wgsl's
@group( 0 ) @binding( 2 ) var<storage, read> front: array<vec2f>;			// shore.wgsl's
@group( 0 ) @binding( 3 ) var<storage, read> landed: array<u32>;			// spray.wgsl's or falls.wgsl's
@group( 0 ) @binding( 4 ) var<storage, read_write> stirs: array<u32>;		// for each block of the shore's cells: whether anything there makes foam or moves the water's edge
@group( 0 ) @binding( 5 ) var<storage, read> alive: array<u32>;			// the last step in which a tile held foam or air ( foam.wgsl )
@group( 0 ) @binding( 6 ) var<storage, read_write> seen: array<u32>;		// the last step in which it was run over
@group( 0 ) @binding( 7 ) var<storage, read_write> count: array<atomic<u32>>;
@group( 0 ) @binding( 8 ) var list: texture_storage_2d<r32uint, write>;
@group( 0 ) @binding( 9 ) var<storage, read_write> groups: array<u32>;

@group( 0 ) @binding( 10 ) var<storage, read> from_: array<u32>;
@group( 0 ) @binding( 11 ) var<storage, read_write> into: array<u32>;

const BLOCK = 4u;
const LISTED = 512u;

@compute @workgroup_size( 8, 8 )
fn stir( @builtin( global_invocation_id ) id: vec3u ) {

	let blocks = ( P.from_cells + BLOCK - 1u ) / BLOCK;
	if ( any( id.xy >= blocks ) ) { return; }

	var makes = false;
	var wet = false;
	var dry = false;

	// (with the cells round it: an edge may lie between two blocks)
	for ( var v = - 1; v <= i32( BLOCK ); v ++ ) {

		for ( var u = - 1; u <= i32( BLOCK ); u ++ ) {

			let q = clamp( vec2i( id.xy * BLOCK ) + vec2i( u, v ), vec2i( 0 ), vec2i( P.from_cells ) - 1 );
			let i = u32( q.y ) * P.from_cells.x + u32( q.x );
			// (a film down steep ground is water too; -1 is ground far from any, level.wgsl)
			let h = water[ i ].y;
			let has = h > 0.0 || h < - 1.5;
			makes = makes || front[ i ].x > 1e-3 || landed[ min( i, arrayLength( &landed ) - 1u ) ] > 0u || ( has && h < P.shallow );
			wet = wet || has;
			dry = dry || ! has;

		}

	}

	stirs[ id.y * blocks.x + id.x ] = select( 0u, 1u, makes || ( wet && dry ) );

}

fn enlist( t: vec2u, late: u32 ) {

	let n = atomicAdd( &count[ 0 ], 1u );
	textureStore( list, vec2u( n % LISTED, n / LISTED ), vec4u( t.x | ( t.y << 10u ) | ( min( late, 4095u ) << 20u ), 0u, 0u, 0u ) );

}

@compute @workgroup_size( 8, 8 )
fn choose( @builtin( global_invocation_id ) id: vec3u ) {

	let size = ( P.cells + 7u ) / 8u;
	if ( any( id.xy >= size ) ) { return; }

	let i = id.y * size.x + id.x;
	var go = ( P.step + 7u * id.x + 11u * id.y ) % P.every == 0u;

	for ( var v = - P.reach; v <= P.reach && ! go; v ++ ) {

		for ( var u = - P.reach; u <= P.reach; u ++ ) {

			let q = vec2i( id.xy ) + vec2i( u, v );
			if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( size ) ) ) { continue; }
			go = go || alive[ u32( q.y ) * size.x + u32( q.x ) ] + P.rest >= P.step;

		}

	}

	if ( ! go ) {

		let blocks = ( P.from_cells + BLOCK - 1u ) / BLOCK;
		let x = P.corner + vec2f( id.xy ) * 8.0 * P.cell - P.from_corner;
		let side = P.from_cell * f32( BLOCK );
		let from_ = clamp( vec2i( floor( ( x - P.runs ) / side ) ), vec2i( 0 ), vec2i( blocks ) - 1 );
		let to = clamp( vec2i( floor( ( x + 8.0 * P.cell + P.runs ) / side ) ), vec2i( 0 ), vec2i( blocks ) - 1 );
		for ( var v = from_.y; v <= to.y; v ++ ) { for ( var u = from_.x; u <= to.x; u ++ ) { go = go || stirs[ u32( v ) * blocks.x + u32( u ) ] > 0u; } }

	}

	if ( ! go ) { return; }
	enlist( id.xy, P.step - seen[ i ] );
	seen[ i ] = P.step;

}

// Those that a picture has to be made anew of.
@compute @workgroup_size( 8, 8 )
fn changed( @builtin( global_invocation_id ) id: vec3u ) {

	let size = ( P.cells + 7u ) / 8u;
	if ( any( id.xy >= size ) ) { return; }
	if ( seen[ id.y * size.x + id.x ] >= P.since ) { enlist( id.xy, 1u ); }

}

// How many groups that makes ( no more than 65535 stand side by side ), and none for the next time.
@compute @workgroup_size( 1 )
fn tell() {

	let n = atomicExchange( &count[ 0 ], 0u );
	groups[ 0 ] = min( n, 65535u );
	groups[ 1 ] = ( n + 65534u ) / 65535u;
	groups[ 2 ] = 1u;
	textureStore( list, vec2u( 0u, textureDimensions( list ).y - 1u ), vec4u( n, 0u, 0u, 0u ) );

}

// The field has gone on: each tile gets what is known of the one that lay there, and a new one counts as if there had been something in it just now.
@compute @workgroup_size( 8, 8 )
fn slide( @builtin( global_invocation_id ) id: vec3u ) {

	let size = ( P.cells + 7u ) / 8u;
	if ( any( id.xy >= size ) ) { return; }
	let q = vec2i( id.xy ) + P.by;
	let known = all( q >= vec2i( 0 ) ) && all( q < vec2i( size ) );
	into[ id.y * size.x + id.x ] = select( P.step, from_[ u32( max( q.y, 0 ) ) * size.x + u32( max( q.x, 0 ) ) ], known );

}
