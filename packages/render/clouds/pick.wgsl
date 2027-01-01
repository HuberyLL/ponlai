// pick.wgsl: where a picture has only just come into sight, one look at a tile is too few: it says which tiles get more in this frame, and
// which get none, since what stands before the sky covers them. All others take turns, those seen through gaps between leaves the longest.
//!use common.wgsl
//!use sea.wgsl
//!use sight.wgsl

@group( 0 ) @binding( 58 ) var<storage, read_write> rays: array<atomic<u32>>;		// glance.wgsl
@group( 0 ) @binding( 60 ) var far0: texture_2d<f32>;								// fuse.wgsl; z: how much is known there
@group( 0 ) @binding( 61 ) var<storage, read_write> crowded: array<u32>;			// for every tile what it gets ( `dealt` )
@group( 0 ) @binding( 59 ) var<storage, read_write> shots: array<vec4u>;			// glance.wgsl
struct Covers { foot: f32, near: f32, reach: i32, far: f32 };						// m, under which there is no cloud; what a depth of 1 stands for, m; so many squares round a tile have to be covered too; and no farther than so many m
@group( 0 ) @binding( 78 ) var<uniform> C: Covers;
@group( 0 ) @binding( 79 ) var<storage, read> covers: array<vec2f>;					// covers.wgsl
@group( 0 ) @binding( 80 ) var before: texture_depth_2d;							// 1 at the nearest, 0 where nothing stands; a single texel for a sky that is free all over
override STRUCK: bool = false;														// whether there is a stroke of lightning: then each tile that shows what it lights is looked at in every round, or its light would come to many when it is over

const KNOWN = 1.2;
const GAPS = 0.25;																	// where less than so much round a tile is open sky it is looked at only in every fourth round

fn covered() -> bool { return textureDimensions( before ).x > 1u; }
// Whether something stands before the sky all over a tile and round it, and no cloud before that: none hangs so low.
fn hidden( tile: vec2u ) -> bool {

	let n = vec2i( ( E.size + 7u ) / 8u );
	let mid = vec2i( tile / 2u );
	for ( var j = - C.reach; j <= C.reach; j ++ ) { for ( var i = - C.reach; i <= C.reach; i ++ ) {

		let q = mid + vec2i( i, j );
		if ( any( q < vec2i( 0 ) ) || any( q >= n ) ) { continue; }
		let depth = covers[ u32( q.y * n.x + q.x ) ].x;
		if ( depth <= 0.0 ) { return false; }
		// ( by its upper edge )
		let far = C.near / depth;
		let u = ( vec2f( q ) + vec2f( 0.5, 0.0 ) ) * 8.0 / vec2f( E.size ) * 2.0 - 1.0;
		let way = far * ( E.ahead.xyz + u.x * E.right.xyz - u.y * E.up.xyz );
		if ( length( way ) > C.far || E.eye.z + max( way.z, 0.0 ) + dot( way, way ) * BEND > C.foot ) { return false; }

	} }
	return true;

}

// The looks that a tile gets, each with how far off that is which stands before the sky just where it goes, and 0 where nothing does.
fn deal( tile: vec2u, place: u32, looks: u32 ) {

	for ( var k = 0u; k < looks; k ++ ) {

		var ends = 0.0;
		let q = spot( tile, k, place );
		let n = textureDimensions( before );
		let depth = textureLoad( before, min( vec2u( q / vec2f( E.size ) * vec2f( n ) ), n - 1u ), 0 );
		let u = q / vec2f( E.size ) * 2.0 - 1.0;
		if ( depth > 0.0 ) { ends = C.near / depth * length( E.ahead.xyz + u.x * E.right.xyz - u.y * E.up.xyz ); }
		shots[ shot_at( tile, k ) ] = a_look( place, ends, E.frame );

	}

}

// In every how many rounds a tile of which enough is known is looked at, by how much of what lies round it is open sky.
fn turns_of( tile: vec2u ) -> u32 {

	let n = vec2i( ( E.size + 7u ) / 8u );
	let mid = vec2i( tile / 2u );
	var open = 0.0;
	for ( var k = 0; k < 9; k ++ ) { let q = clamp( mid + vec2i( k % 3, k / 3 ) - 1, vec2i( 0 ), n - 1 ); open += covers[ u32( q.y * n.x + q.x ) ].y / 9.0; }
	return select( 2u, 4u, open < GAPS );

}

@compute @workgroup_size( 8, 8 )
fn pick( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= E.tiles ) ) { return; }
	if ( covered() && hidden( g.xy ) ) {

		crowded[ g.y * E.tiles.x + g.x ] = dealt( NO_LOOK, 0u );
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
	// Mist has one look a tile in every picture: what is known of it is not where it stood ( fuse.wgsl ), and is soon forgotten.
	if ( any( way_on() != vec3f( 0.0 ) ) ) {

		let here = textureLoad( far0, min( vec2u( ( vec2f( g.xy ) + 0.5 ) * f32( SIDE ) * vec2f( E.size0 ) / vec2f( E.size ) ), E.size0 - 1u ), 0 );
		if ( here.z > 0.0 && misty( here.xyw ) > 0.5 ) {

			let place = place_of( g.xy, E.frame );
			crowded[ i ] = dealt( 0u, place );
			deal( g.xy, place, 1u );
			return;

		}

	}
	// ( and one of those needs to know no more than it comes to in that way )
	var turns = 1.0;
	if ( covered() ) { turns = f32( turns_of( g.xy ) ); }
	if ( known >= KNOWN / turns ) {

		// ( each tile has its own moment of the round )
		let own = f32( hash3( vec3u( g.xy, 6u ) ).x >> 8u ) / 16777216.0;
		let lit = STRUCK && dot( way_at( ( vec2f( g.xy ) + 0.5 ) * f32( SIDE ) ), E.struck.xyz ) >= E.struck.w;
		let every = select( turns, 1.0, lit );
		let many = u32( E.now / every + own );
		let place = place_of( g.xy, many );
		crowded[ i ] = dealt( 0u, place );
		if ( many == u32( E.then / every + own ) ) { shots[ shot_at( g.xy, 0u ) ] = no_look( E.frame ); } else { deal( g.xy, place, 1u ); }
		return;

	}
	let place = place_of( g.xy, E.frame );
	crowded[ i ] = dealt( 0u, place );
	deal( g.xy, place, FEW );
	let n = atomicAdd( &rays[ 1 ], FEW - 1u );
	if ( n + FEW - 1u > E.most ) { return; }
	crowded[ i ] = dealt( 1u, place );
	for ( var k = 1u; k < FEW; k ++ ) { atomicStore( &rays[ 1u + n + k ], i | ( place << 24u ) | ( k << 30u ) ); }

}
