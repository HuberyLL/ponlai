// wetting.wgsl: in which tiles of a shore's cells ( 8 × 8 ) there is water, or may be in a moment, so that its steps run over those alone ( shore.wgsl, level.wgsl ). A window over a brook is
// dry ground for the most part. A dry cell with dry ones round it stays as it is: so what comes out is the same.

struct Wetting {
	cells: vec2u,
	slack: vec2u,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Wetting;
@group( 0 ) @binding( 1 ) var<storage, read> bed: array<vec2f>;
@group( 0 ) @binding( 2 ) var<storage, read> last: array<vec4f>;			// shore.wgsl's two states: dry is only what is dry in both
@group( 0 ) @binding( 3 ) var<storage, read> next: array<vec4f>;
@group( 0 ) @binding( 4 ) var<storage, read> outer: array<vec4f>;
@group( 0 ) @binding( 5 ) var<storage, read_write> wet: array<u32>;		// for each tile whether there is any
@group( 0 ) @binding( 6 ) var<storage, read_write> count: array<atomic<u32>>;
@group( 0 ) @binding( 7 ) var list: texture_storage_2d<r32uint, write>;	// tiles.wgsl's

const LISTED = 512u;
/** water gets no farther than so many tiles until it is asked again ( Shore.ts `ASKS` ), with what its level runs on under dry ground */
const REACH = 2;

var<workgroup> some: atomic<u32>;

@compute @workgroup_size( 8, 8 )
fn mark( @builtin( global_invocation_id ) id: vec3u, @builtin( workgroup_id ) tile: vec3u, @builtin( local_invocation_index ) own: u32 ) {

	if ( all( id.xy < P.cells ) ) {

		let all_ = P.cells.x * P.cells.y;
		let i = id.y * P.cells.x + id.x;
		let sea = max( outer[ i ].x, outer[ all_ + i ].x );
		if ( last[ i ].x > 0.0 || next[ i ].x > 0.0 || sea > bed[ i ].x || outer[ i ].w != 0.0 || outer[ all_ + i ].w != 0.0 ) { atomicOr( &some, 1u ); }

	}
	workgroupBarrier();
	if ( own == 0u ) { wet[ tile.y * ( ( P.cells.x + 7u ) / 8u ) + tile.x ] = atomicLoad( &some ); }

}

@compute @workgroup_size( 8, 8 )
fn choose( @builtin( global_invocation_id ) id: vec3u ) {

	let size = ( P.cells + 7u ) / 8u;
	if ( any( id.xy >= size ) ) { return; }
	var go = 0u;
	for ( var v = -REACH; v <= REACH; v ++ ) { for ( var u = -REACH; u <= REACH; u ++ ) {

		let q = vec2i( id.xy ) + vec2i( u, v );
		if ( all( q >= vec2i( 0 ) ) && all( q < vec2i( size ) ) ) { go |= wet[ u32( q.y ) * size.x + u32( q.x ) ]; }

	} }
	if ( go == 0u ) { return; }
	let n = atomicAdd( &count[ 0 ], 1u );
	textureStore( list, vec2u( n % LISTED, n / LISTED ), vec4u( id.x | ( id.y << 10u ) | ( 1u << 20u ), 0u, 0u, 0u ) );

}
