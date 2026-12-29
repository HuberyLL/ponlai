// needs: common.wgsl, volume.wgsl, levels.wgsl
// Makes a piece of a level's cells from fine ones, `ratio` to each along an axis. What a cell lets
// past is the mean of what its fine columns let past. That is much more than leaves strewn evenly
// over the cell would: they hang in clusters, and the light comes through the gaps.
//
// Most cells are air. Which are not is told (`filled`), and only their fine ones are gone through; those are emptied
// again on the way, so that the next piece finds nothing in any.

struct Which { level: u32, ratio: u32, at: vec3u, many: vec3u }     // at: which of the level's cells the piece begins with; many: how many it has each way
const COUNTS = 19u;
const FINE = 1048576.0;

@group( 0 ) @binding( 0 ) var<uniform> which: Which;
@group( 0 ) @binding( 1 ) var<storage, read_write> cover: array<u32>;
@group( 0 ) @binding( 3 ) var<storage, read_write> filled: array<u32>;
@group( 0 ) @binding( 2 ) var stops: texture_storage_3d<rgba8unorm, write>;     // the optical depth of a cell along each axis (volume.wgsl `depthKept`): of the high things, then of the low; w: how much of these glows

var<private> columns: array<vec2f, 192>;    // what each fine column stops, of the low things and the high ones: 64 along each axis

fn had( at: u32 ) -> f32 { return f32( cover[ at ] ) / FINE; }
fn depthOf( covered: f32 ) -> f32 { return - log( 1 - min( 0.9985, covered ) ); }

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= which.many ) ) { return; }
	let ratio = which.ratio;
	let own = boxAt( id, which.many );
	let place = stopsAt( which.level, id + which.at );
	if ( filled[ own ] == 0 ) {

		textureStore( stops, place + LOW_THINGS, vec4f( depthKept( vec3f( 0 ) ), 0 ) );
		textureStore( stops, place, vec4f( depthKept( vec3f( 0 ) ), 0 ) );
		return;

	}
	filled[ own ] = 0;
	var all_ = 0.0;
	var glowing = 0.0;
	for ( var i = 0u; i < ratio * ratio * ratio; i ++ ) {

		let step = vec3u( i % ratio, i / ratio % ratio, i / ( ratio * ratio ) );
		let o = boxAt( id * ratio + step, which.many * ratio ) * COUNTS;
		var low = vec3f( 0 );
		var high = vec3f( 0 );
		for ( var a = 0u; a < 3; a ++ ) {

			// leaves stop light by chance, one after another; a solid's side covers what it covers
			all_ += had( o + a ) + had( o + 6 + a * 2 ) + had( o + 7 + a * 2 );
			low[ a ] = had( o + a ) + depthOf( max( had( o + 6 + a * 2 ), had( o + 7 + a * 2 ) ) );
			high[ a ] = had( o + 3 + a ) + depthOf( max( had( o + 12 + a * 2 ), had( o + 13 + a * 2 ) ) );

		}
		glowing += had( o + 18 );
		for ( var k = 0u; k < COUNTS; k ++ ) { cover[ o + k ] = 0; }
		columns[ step.z * ratio + step.y ] += vec2f( low.x, high.x );
		columns[ 64 + step.z * ratio + step.x ] += vec2f( low.y, high.y );
		columns[ 128 + step.y * ratio + step.x ] += vec2f( low.z, high.z );

	}
	var past: array<vec2f, 3>;
	for ( var a = 0u; a < 3; a ++ ) {

		var sum = vec2f( 0 );
		for ( var i = 0u; i < ratio * ratio; i ++ ) { sum += exp( - columns[ a * 64 + i ] ); }
		past[ a ] = - log( max( sum / f32( ratio * ratio ), vec2f( 0.0015 ) ) );

	}
	textureStore( stops, place + LOW_THINGS, vec4f( depthKept( vec3f( past[ 0 ].x, past[ 1 ].x, past[ 2 ].x ) ), glowing / max( all_, 1e-6 ) ) );
	textureStore( stops, place, vec4f( depthKept( vec3f( past[ 0 ].y, past[ 1 ].y, past[ 2 ].y ) ), 0 ) );

}
