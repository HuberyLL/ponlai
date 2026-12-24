// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl
// A ray's way through the cells and over the ground: the light it gathers and what stops it. Declares
// its bindings itself, beside the ground's.
@group( 1 ) @binding( 2 ) var stops: texture_3d<f32>;       // the high things' cells, level by level, then the low things' (settle.wgsl)
@group( 1 ) @binding( 4 ) var<storage, read> faces: array<u32>;
@group( 1 ) @binding( 5 ) var<storage, read> glow: array<u32>;
@group( 1 ) @binding( 6 ) var floorGlow: texture_2d_array<f32>;
@group( 1 ) @binding( 7 ) var mistGlow: texture_3d<f32>;    // one for each probe: the light from everywhere, a mean; w: how much of the sun is seen

/** The light a ray meets; w: how much of the view what sends it takes. The ground counts with the low things and with the high ones. */
struct Walked {
	low: vec4f,       // as if nothing high stood there
	high: vec4f,      // as if nothing low did
	all: vec4f,
	hidden: f32,      // how much of the ground is hidden, by the mist too
	mist: vec3f,      // the mist's own light, as if nothing low stood there; in `all` it counts already
	clear: f32,       // how much light the mist leaves over the whole way
	blind: bool,      // the first thing met has no side that looks this way: the ray starts inside it
}

/** Less of a cell's surface than this shows only where all of it faces away, or where a solid's second skin alone lies in it. */
const BACK = 0.3;

/** `spread`: how wide the ray grows with each metre; the cells it reads grow with it. */
fn walk( p: vec3f, d: vec3f, finest: u32, spread: f32 ) -> Walked {

	var out = Walked( vec4f( 0 ), vec4f( 0 ), vec4f( 0 ), 1, vec3f( 0 ), 1, false );
	var level = finest;
	var t = 0.0;
	var high = 1.0;
	var low = 1.0;
	var over = p.y - floorAt( p );     // how high the ray runs over the ground
	var met = false;
	var last = vec3f( 0 );
	// what a cell shows to one who looks along the ray, of each of its terms
	var show = termsOf( - d );
	for ( var k = 0u; k < 9; k ++ ) { show[ k ] *= CARD[ k ]; }
	for ( var step = 0u; step < 256; step ++ ) {

		var q = vec3f( 0 );
		var size = 0.0;
		var gone = false;
		loop {

			size = volume.levels[ level ].w;
			q = ( p + d * ( t + size * 0.5 ) - volume.levels[ level ].xyz ) / size;
			let holds = all( q >= vec3f( 0 ) ) && all( q < vec3f( CELLS ) );
			if ( holds && ( size >= t * spread || level == LEVELS - 1 ) ) { break; }
			if ( level == LEVELS - 1 ) {

				gone = true;
				break;

			}
			level ++;

		}
		if ( gone ) { break; }
		t += size;
		var share = 1.0;               // how much of this step lies before the ground
		var grounded = false;
		let end = p + d * t;
		if ( end.y < span.highest + 2 * size ) {

			let next = end.y - floorAt( end );
			if ( next < 0 ) {

				grounded = true;
				share = max( over, 0 ) / max( max( over, 0 ) - next, 1e-6 );

			}
			over = next;

		}
		let cell = vec3u( q );
		if ( mist.thick > 0 && end.y < mist.top ) {

			let there = textureLoad( mistGlow, cell / 2 + vec3u( 0, 0, level * PROBES.z ), 0 );
			let left = leftAfter( size * share );
			let light = mistSending( there.rgb, there.w, d ) * ( out.clear * ( 1 - left ) );
			out.mist += light * high;
			out.all += vec4f( light * ( high * low ), 0 );
			out.clear *= left;

		}
		let place = cell + vec3u( 0, 0, level * CELLS.z );
		let stopHigh = length( d * textureLoad( stops, place, 0 ).xyz ) * share;
		let stopLow = length( d * textureLoad( stops, place + vec3u( 0, 0, LEVELS * CELLS.z ), 0 ).xyz ) * share;
		if ( stopHigh + stopLow > 1e-4 ) {

			let index = cellAt( level, cell );
			let area = unpackedFaces( array<u32, 3>( faces[ index * 3 ], faces[ index * 3 + 1 ], faces[ index * 3 + 2 ] ) );
			var shown = 0.0;
			for ( var k = 0u; k < 9; k ++ ) { shown += area[ k ] * show[ k ]; }
			let back = shown <= BACK * area[ 0 ];
			if ( ! back ) {

				var words: array<u32, 7>;
				for ( var w = 0u; w < LIGHT_WORDS; w ++ ) { words[ w ] = glow[ index * LIGHT_WORDS + w ]; }
				let sent = unpackedLight( words );
				var light = vec3f( 0 );
				for ( var k = 0u; k < 9; k ++ ) { light += sent[ k ] * show[ k ]; }
				last = max( light / shown, vec3f( 0 ) );

			}
			// (a solid's far skin, met through a gap in the near one, looks like the near one)
			let light = last;
			let a = exp( - stopHigh );
			let b = exp( - stopLow );
			if ( ! met && a * b < 0.5 ) {

				met = true;
				out.blind = back;

			}
			out.high += vec4f( light * ( out.clear * high * ( 1 - a ) ), 0 );
			out.low += vec4f( light * ( out.clear * low * ( 1 - b ) ), 0 );
			out.all += vec4f( light * ( out.clear * high * low * ( 1 - a * b ) ), 0 );
			high *= a;
			low *= b;

		}
		if ( grounded ) {

			out.hidden = 1 - high * low * out.clear;
			let c = clamp( vec2i( floor( ( ( end - d * ( size * ( 1 - share ) ) ).xz - volume.levels[ level ].xz ) / size ) ), vec2i( 0 ), vec2i( CELLS.xz ) - 1 );
			let light = textureLoad( floorGlow, c, level, 0 ).rgb;
			out.high += vec4f( light * ( out.clear * high ), 0 );
			out.low += vec4f( light * ( out.clear * low ), 0 );
			out.all += vec4f( light * ( out.clear * high * low ), 0 );
			high = 0;
			low = 0;

		}
		if ( high < 0.01 && low < 0.01 ) { break; }

	}
	out.high.w = 1 - high;
	out.low.w = 1 - low;
	out.all.w = 1 - high * low;
	return out;

}
