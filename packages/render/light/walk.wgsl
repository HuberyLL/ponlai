// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl
// A ray's way through the cells and over the ground: the light it gathers and what stops it. Declares
// its bindings itself, beside the ground's.
@group( 1 ) @binding( 2 ) var stops: texture_3d<f32>;       // the high things' cells, level by level, then the low things' (settle.wgsl)
@group( 1 ) @binding( 8 ) var gaps: texture_3d<f32>;        // which blocks of cells hold anything (gaps.wgsl)
@group( 1 ) @binding( 4 ) var<storage, read> faces: array<vec2u>;     // each cell's, packed (volume.wgsl)
@group( 1 ) @binding( 5 ) var<storage, read> glow: array<vec4u>;      // and the light they send
@group( 1 ) @binding( 6 ) var floorGlow: texture_2d_array<f32>;
@group( 1 ) @binding( 7 ) var<storage, read> mistGlow: array<vec2u>;    // one for each probe, in half floats: the light from everywhere, a mean; w: how much of the sun is seen

/** The light a ray meets; w: how much of the view what sends it takes. The ground counts with the low things and with the high ones. */
struct Walked {
	low: vec4f,       // as if nothing high stood there
	high: vec4f,      // as if nothing low did
	all: vec4f,
	ground: vec3f,    // what of that the ground sends
	hidden: f32,      // how much of the ground is hidden, by the mist too
	mist: vec3f,      // the mist's own light, as if nothing low stood there; in `all` it counts already
	clear: f32,       // how much light the mist leaves over the whole way
	blind: bool,      // the first thing met has no side that looks this way: the ray starts inside it
}

/** Less of a cell's surface than this shows only where all of it faces away, or where a solid's second skin alone lies in it. */
const BACK = 0.3;

/** `spread`: how wide the ray grows with each metre; the cells it reads grow with it. */
fn walk( p: vec3f, d: vec3f, finest: u32, spread: f32 ) -> Walked {

	var out = Walked( vec4f( 0 ), vec4f( 0 ), vec4f( 0 ), vec3f( 0 ), 1, vec3f( 0 ), 1, false );
	var level = finest;
	var t = 0.0;
	var high = 1.0;
	var low = 1.0;
	var over = p.y - floorAt( p );     // how high the ray runs over the ground
	var known = true;                  // that is so: not after a leap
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
			let held = all( q >= volume.begins[ level ].xyz ) && all( q < volume.ends[ level ].xyz );
			if ( held && ( size >= t * spread || level == widest() ) ) { break; }
			if ( level == widest() ) {

				gone = true;
				break;

			}
			level ++;

		}
		if ( gone ) { break; }
		let cell = vec3u( q );
		if ( mist.thick == 0 && textureLoad( gaps, blockAt( level, cell ), 0 ).x == 0 ) {

			// (nothing is there: on by as many steps as would have ended up in this block, on this level)
			let low_ = vec3f( cell / BLOCK * BLOCK );
			let edge = select( max( low_, volume.begins[ level ].xyz ), min( low_ + f32( BLOCK ), volume.ends[ level ].xyz ), d > vec3f( 0 ) );
			let ways = select( ( edge - q ) / d, vec3f( 1e6 ), abs( d ) < vec3f( 1e-5 ) );
			var steps = min( ways.x, min( ways.y, ways.z ) );
			if ( level < widest() ) { steps = min( steps, 1 / max( spread, 1e-6 ) - t / size ); }
			t += size * ( floor( max( steps, 0 ) ) + 1 );
			known = false;
			continue;

		}
		let begin = p + d * t;
		t += size;
		var share = 1.0;               // how much of this step lies before the ground
		var grounded = false;
		let end = p + d * t;
		if ( end.y < span.highest + 2 * size ) {

			if ( ! known ) { over = begin.y - floorAt( begin ); known = true; }
			let next = end.y - floorAt( end );
			if ( next < 0 ) {

				grounded = true;
				share = max( over, 0 ) / max( max( over, 0 ) - next, 1e-6 );

			}
			over = next;

		}
		if ( mist.thick > 0 && end.y < mist.top ) {

			let words = mistGlow[ probeAt( level, cell / 2 ) ];
			let there = vec4f( unpack2x16float( words.x ), unpack2x16float( words.y ) );
			let left = leftAfter( size * share );
			let light = mistSending( there.rgb, there.w, d ) * ( out.clear * ( 1 - left ) );
			out.mist += light * high;
			out.all += vec4f( light * ( high * low ), 0 );
			out.clear *= left;

		}
		let place = stopsAt( level, cell );
		let stopHigh = length( d * depthTold( textureLoad( stops, place, 0 ).xyz ) ) * share;
		let stopLow = length( d * depthTold( textureLoad( stops, place + LOW_THINGS, 0 ).xyz ) ) * share;
		if ( stopHigh + stopLow > 1e-4 ) {

			let index = cellAt( level, cell );
			let shown = facesIn( faces[ index ], &show );
			let back = shown.y <= BACK * shown.x;
			if ( ! back ) { last = max( lightIn( glow[ index ], &show ) / shown.y, vec3f( 0 ) ); }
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
			let light = textureLoad( floorGlow, keptSpot( level, vec2u( c ) ), level, 0 ).rgb;
			out.high += vec4f( light * ( out.clear * high ), 0 );
			out.low += vec4f( light * ( out.clear * low ), 0 );
			out.ground = light * ( out.clear * high * low );
			out.all += vec4f( out.ground, 0 );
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
