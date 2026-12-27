// pick.wgsl: where a picture has only just come into sight, one look at a tile is too few: it says which tiles get more in this frame, and
// which get none, since what stands before the sky covers them.
//!use common.wgsl
//!use sea.wgsl
//!use sight.wgsl

@group( 0 ) @binding( 58 ) var<storage, read_write> rays: array<atomic<u32>>;		// glance.wgsl
@group( 0 ) @binding( 60 ) var far0: texture_2d<f32>;								// fuse.wgsl; z: how much is known there
@group( 0 ) @binding( 61 ) var<storage, read_write> crowded: array<u32>;			// for every tile: 1 if it gets more, NO_LOOK if none
@group( 0 ) @binding( 59 ) var<storage, read_write> shots: array<vec4u>;			// glance.wgsl
struct Covers { foot: f32, near: f32, reach: i32, far: f32 };						// m, under which there is no cloud; what a depth of 1 stands for, m; so many squares round a tile have to be covered too; and no farther than so many m
@group( 0 ) @binding( 78 ) var<uniform> C: Covers;
@group( 0 ) @binding( 79 ) var<storage, read> covers: array<f32>;					// covers.wgsl
override COVERED: bool = false;														// whether anything stands before the sky

const KNOWN = 1.2;

// Whether something stands before the sky all over a tile and round it, and no cloud before that: none hangs so low.
fn hidden( tile: vec2u ) -> bool {

	let n = vec2i( ( E.size + 7u ) / 8u );
	let mid = vec2i( tile / 2u );
	for ( var j = - C.reach; j <= C.reach; j ++ ) { for ( var i = - C.reach; i <= C.reach; i ++ ) {

		let q = mid + vec2i( i, j );
		if ( any( q < vec2i( 0 ) ) || any( q >= n ) ) { continue; }
		let depth = covers[ u32( q.y * n.x + q.x ) ];
		if ( depth <= 0.0 ) { return false; }
		// ( by its upper edge )
		let far = C.near / depth;
		let u = ( vec2f( q ) + vec2f( 0.5, 0.0 ) ) * 8.0 / vec2f( E.size ) * 2.0 - 1.0;
		let way = far * ( E.ahead.xyz + u.x * E.right.xyz - u.y * E.up.xyz );
		if ( length( way ) > C.far || E.eye.z + max( way.z, 0.0 ) + dot( way, way ) * BEND > C.foot ) { return false; }

	} }
	return true;

}

@compute @workgroup_size( 8, 8 )
fn pick( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= E.tiles ) ) { return; }
	if ( COVERED && hidden( g.xy ) ) {

		crowded[ g.y * E.tiles.x + g.x ] = NO_LOOK;
		shots[ shot_at( g.xy, 0u ) ] = no_look( E.frame );
		return;

	}
	// by its four quarters: at the picture's side only one of them may be new
	var known = 1e9;
	for ( var k = 0u; k < 4u; k ++ ) {

		let q = ( vec2f( g.xy ) + 0.25 + 0.5 * vec2f( f32( k & 1u ), f32( k >> 1u ) ) ) * f32( SIDE );
		// ( the same place in a picture that may have had another size )
		let there = textureLoad( far0, min( vec2u( ( q + 0.5 ) * vec2f( E.size0 ) / vec2f( E.size ) ), E.size0 - 1u ), 0 );
		let uv = was_at( E.eye.xyz + way_at( q ) * select( SKY, 1000.0 * there.x / max( there.y, 1e-6 ), there.y > 0.02 ), u32( there.w / max( there.y, 1e-6 ) + 0.5 ) );
		var here = 0.0;
		if ( inside( uv ) ) { here = textureLoad( far0, min( vec2u( uv * vec2f( E.size0 ) ), E.size0 - 1u ), 0 ).z; }
		known = min( known, here );

	}

	let i = g.y * E.tiles.x + g.x;
	crowded[ i ] = 0u;
	if ( known >= KNOWN ) { return; }
	let n = atomicAdd( &rays[ 1 ], FEW - 1u );
	if ( n + FEW - 1u > E.most ) { return; }
	crowded[ i ] = 1u;
	for ( var k = 1u; k < FEW; k ++ ) { atomicStore( &rays[ 1u + n + k ], i | ( k << 30u ) ); }

}
