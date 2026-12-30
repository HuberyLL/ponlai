// needs: common.wgsl, landed.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, still.wgsl, unveiled.wgsl
// The sun, or a moon as small: how much of it a place sees. Declares its bindings itself, in a group of
// their own.
//
// Whatever shines from far off is asked through the functions at the end of this file. It has a number of
// parts, each a direction with its own light: the sun is one, a great moon many (moon.wgsl), a covered sky
// has none (nobeam.wgsl). A step is built with one of the three.
struct Sun { directions: u32, lowLevels: u32, highLevels: u32, beyond: u32, toward: vec3f }     // no directions: no sun; beyond: how many single maps lie behind those of the high levels; toward: where it is now, which the dapples lag behind a little

@group( 2 ) @binding( 0 ) var<uniform> sunny: Sun;
@group( 2 ) @binding( 1 ) var taps: sampler;
@group( 2 ) @binding( 2 ) var soft: sampler;
@group( 2 ) @binding( 3 ) var lowSunMaps: texture_depth_2d_array;
@group( 2 ) @binding( 4 ) var<storage, read> lowSuns: array<Map>;
@group( 2 ) @binding( 5 ) var highSunMaps: texture_depth_2d_array;
@group( 2 ) @binding( 6 ) var<storage, read> highSuns: array<Map>;
@group( 2 ) @binding( 7 ) var<storage, read> falls: array<Fall>;
@group( 2 ) @binding( 8 ) var dapples: texture_2d_array<f32>;
@group( 2 ) @binding( 16 ) var<storage, read> lands: array<f32>;

/** A place asks one in so many of the directions over the disc, from this one on: all of them, unless it says otherwise. */
var<private> asksEach = 1u;
var<private> asksFrom = 0u;
/** Which pixel asks: for what stands in for this file and knows its answer already (sunkept.wgsl). */
fn beamsFor( pixel: vec2u ) {}

/** Where many places share one answer, each asks one in so many. `turn`: any number, another for each. */
fn sparing( each: u32, turn: u32 ) {

	asksEach = each;
	asksFrom = turn % asksEach;

}

/** A direction the high things block tells nothing of what stands nearer; so little it still counts,
 * that a place which none of these directions reach has an answer. */
const UNKNOWN = 0.001;

/** The same farther out, where a map's texel is wider than the edge of any shadow: one map tells it for all of the disc. */
fn sunBeyond( p: vec3f, g: vec4f ) -> f32 {

	for ( var l = 0u; l < sunny.beyond; l ++ ) {

		let k = sunny.highLevels * sunny.directions + l;
		let at = mapped( highSuns[ k ], p );
		if ( holds( at ) ) { return seen( highSunMaps, taps, highSuns[ k ], k, at, g ); }

	}
	return 1;

}

/** How high the lowest of a level's sheets is over a beam. */
fn lowestSheet( fall: Fall, level: u32, spot: vec2f ) -> f32 { return fall.across.w + landed( spot, level ) + LOWEST * fall.toward.y; }

/** How much of the disc is seen from a spot on one of a level's sheets, past the crowns over it (kept as its root: linger.wgsl). */
fn fallenAt( fall: Fall, sheet: u32, spot: vec2f ) -> f32 {

	let root = textureSampleLevel( dapples, soft, vec2f( spot.x, - spot.y ) * 0.5 + 0.5, u32( fall.light.w ) + sheet / 4, 0 )[ sheet % 4 ];
	return root * root;

}

/** The high things' map that tells a place of one of the disc's directions, from a level on: a map that lags behind the
 * camera may not reach there, and the next level's does. The number of all of them where none does. */
fn highMap( i: u32, from_: u32, p: vec3f ) -> u32 {

	var k = from_ * sunny.directions + i;
	for ( ; k < sunny.highLevels * sunny.directions; k += sunny.directions ) { if ( holds( mapped( highSuns[ k ], p ) ) ) { break; } }
	return k;

}

/** The same of the low things' maps. */
fn lowMap( i: u32, p: vec3f ) -> u32 {

	var k = i;
	for ( ; k < sunny.lowLevels * sunny.directions; k += sunny.directions ) { if ( holds( mapped( lowSuns[ k ], p ) ) ) { break; } }
	return k;

}

/** The maps hold things as they rest. What the wind has brought between a place and the sun is found where it would rest: so
 * far aside, across the light, from where the place itself does. `by`: how far the place has been moved; `q`: about
 * where the other thing stands. */
fn aside( by: vec3f, q: vec3f, kind: u32 ) -> vec3f {

	let off = by - stirred( q, kind );
	let toward = falls[ 0 ].toward.xyz;
	return off - toward * dot( off, toward );

}

/** So many directions are asked how far off that stands. */
const LOOKS = 4u;
/** Where nothing is found, it is looked for so far up the light, metres: the edge of its shade may be about to come. */
const GUESS = 0.3;

/** How far up the light stands what hides the sun from a place, as a few directions see it: the low things, or the high ones, up to `most`. */
fn standsOff( p: vec3f, g: vec4f, level: u32, high: bool, most: f32 ) -> f32 {

	var far = 0.0;
	var met = 0.0;
	for ( var j = 0u; j < LOOKS; j ++ ) {

		let i = ( j * 5 + 2 ) % sunny.directions;
		var m: Map;
		var at: vec3f;
		var there: vec4f;
		if ( high ) {

			let k = highMap( i, level, p );
			if ( k == sunny.highLevels * sunny.directions ) { continue; }
			m = highSuns[ k ];
			at = mapped( m, p );
			there = textureGather( highSunMaps, taps, ( between( m, at ).i + 1 ) / m.toward.w, k );

		} else {

			let k = lowMap( i, p );
			if ( k == sunny.lowLevels * sunny.directions ) { continue; }
			m = lowSuns[ k ];
			at = mapped( m, p );
			there = textureGather( lowSunMaps, taps, ( between( m, at ).i + 1 ) / m.toward.w, k );

		}
		let off = ( at.z - there ) / length( m.d.xyz );
		let counts = select( vec4f( 0 ), vec4f( 1 ), ( there < plane( m, at.z, g, between( m, at ).f ) ) & ( off < vec4f( most ) ) );
		far += dot( off, counts );
		met += dot( counts, vec4f( 1 ) );

	}
	return select( min( GUESS, most ), far / met, met > 0 );

}

/** So far up the light over the sheet a place reads stand the crowns it tells of, on the whole, metres. */
const CROWNS_OVER = 4.0;

/** Where on the sheets a place finds the light of the crowns that stand `far` up its beam. The sheets are drawn now and then: since then the sun
 * has gone on, and the light through one gap has moved over the ground, as it moves here; and the wind has moved the crowns. */
fn underCrowns( fall: Fall, p: vec3f, by: vec3f, far: f32 ) -> vec2f {

	var at = p + ( sunny.toward - fall.toward.xyz ) * far;
	if ( swaying() ) { at += aside( by, p + fall.toward.xyz * far, HIGH ); }
	return vec2f( dot( fall.u, vec4f( at, 1 ) ), dot( fall.v, vec4f( at, 1 ) ) );

}

/** So little of the disc counts as none. */
const DARK = 0.002;

/** What part of the disc a place sees, 0 to 1. `p`: where the place rests, `by`: how far the wind has moved it from there;
 * `g`: its own surface as it rests (common.wgsl `surface`).
 *
 * What stands high and far over the place is read from the dapples, soft; what stands between the
 * place and their sheet is asked of the maps, one direction over the disc after another. Two sheets
 * are read and blended, so that no step shows where one takes over. */
fn sunSeen( p: vec3f, g: vec4f, by: vec3f ) -> f32 {

	if ( sunny.directions == 0 ) { return 0; }
	var level = 0u;
	var spot = vec2f( 2 );
	for ( ; level < sunny.highLevels; level ++ ) {

		spot = vec2f( dot( falls[ level ].u, vec4f( p, 1 ) ), dot( falls[ level ].v, vec4f( p, 1 ) ) );
		if ( all( abs( spot ) < vec2f( 0.98 ) ) ) { break; }

	}
	if ( level == sunny.highLevels ) { return sunBeyond( p, g ); }
	let fall = falls[ level ];
	let toward = fall.toward.xyz;
	// the sheets: the first at least two metres off along the light, and the one over it
	let lowest = lowestSheet( fall, level, spot );
	let steps = ( p.y + LOWEST * toward.y - lowest ) / fall.up.w;
	let first = max( ceil( steps ), 0 );
	let next = clamp( 1 - ( first - steps ), 0, 1 );
	let heights = lowest + fall.up.w * vec2f( first, first + 1 );
	let known = vec2f( first, first + 1 ) < vec2f( fall.middle.w );
	let up = ( heights.x - p.y ) / toward.y;
	spot = underCrowns( fall, p, by, up + CROWNS_OVER );
	var fallen = vec2f( 1 );
	for ( var j = 0u; j < 2; j ++ ) {

		if ( known[ j ] ) { fallen[ j ] = fallenAt( fall, u32( first ) + j, spot ); }

	}
	// (in the crowns' full shade there is nothing left to ask)
	if ( mix( fallen.x, fallen.y, next ) < DARK ) { return 0; }
	var high = p;
	var near = p;
	if ( swaying() ) {

		high += aside( by, p + toward * standsOff( p, g, level, true, up ), HIGH );
		near += aside( by, p + toward * standsOff( p, g, level, false, 4 ), 0 );

	}
	var open = vec2f( 0 );       // how much of the disc is open over each sheet, as these directions see it
	var lit = vec2f( 0 );        // and how much of that reaches the place
	for ( var i = asksFrom; i < sunny.directions; i += asksEach ) {

		let k = highMap( i, level, high );
		if ( k == sunny.highLevels * sunny.directions ) { continue; }
		let m = highSuns[ k ];
		let at = mapped( m, high );
		let b = between( m, at );
		let there = textureGather( highSunMaps, taps, ( b.i + 1 ) / m.toward.w, k );
		let free = there >= plane( m, at.z, g, b.f );
		var low = 1.0;
		let kk = lowMap( i, near );
		if ( kk < sunny.lowLevels * sunny.directions ) { low = seen( lowSunMaps, taps, lowSuns[ kk ], kk, mapped( lowSuns[ kk ], near ), g ); }
		for ( var j = 0u; j < 2; j ++ ) {

			var over = vec4<bool>( true );
			if ( known[ j ] ) { over = there >= plane( m, at.z - ( heights[ j ] - p.y ) / m.toward.y * length( m.d.xyz ), vec4f( 0, 1, 0, WIDE ), b.f ); }
			let o = blended( select( vec4f( 0 ), vec4f( 1 ), over ), b.f );
			let v = blended( select( vec4f( 0 ), vec4f( 1 ), over & free ), b.f );
			open[ j ] += o + UNKNOWN;
			lit[ j ] += ( v + UNKNOWN * select( 1.0, v / max( o, 1e-4 ), o > 0 ) ) * low;

		}

	}
	if ( open.x == 0 ) { return sunBeyond( p, g ); }
	return mix( fallen.x * lit.x / open.x, fallen.y * lit.y / open.y, next );

}

/** How much of the sun a place in the air sees past the crowns, 0 to 1; what stands low is left out. */
fn sunInAir( p: vec3f ) -> f32 {

	if ( sunny.directions == 0 ) { return 0; }
	for ( var level = 0u; level < sunny.highLevels; level ++ ) {

		let fall = falls[ level ];
		var spot = vec2f( dot( fall.u, vec4f( p, 1 ) ), dot( fall.v, vec4f( p, 1 ) ) );
		if ( any( abs( spot ) >= vec2f( 0.98 ) ) ) { continue; }
		let steps = ( p.y - lowestSheet( fall, level, spot ) ) / fall.up.w;
		spot = underCrowns( fall, p, vec3f( 0 ), 0.5 * fall.up.w / fall.toward.y + CROWNS_OVER );
		var over = vec2f( 1 );
		for ( var j = 0u; j < 2; j ++ ) {

			let which = max( floor( steps ), 0 ) + f32( j );
			if ( which < fall.middle.w ) { over[ j ] = fallenAt( fall, u32( which ), spot ); continue; }
			// (over the highest sheet: a few of the maps' own directions)
			over[ j ] = 0;
			for ( var i = 0u; i < 4; i ++ ) {

				let k = highMap( ( i * 5 + 2 ) % sunny.directions, level, p );
				if ( k == sunny.highLevels * sunny.directions ) { over[ j ] += 0.25; }
				else { over[ j ] += seen( highSunMaps, taps, highSuns[ k ], k, mapped( highSuns[ k ], p ), vec4f( highSuns[ k ].toward.xyz, WIDE ) ) / 4; }

			}

		}
		return mix( over.x, over.y, clamp( steps - floor( steps ), 0, 1 ) * select( 0.0, 1.0, steps > 0 ) );

	}
	return sunBeyond( p, vec4f( falls[ 0 ].toward.xyz, WIDE ) );

}

/** Of the parts, one in so many is enough for each frame of a pixel, each point in a cell and each spot on the ground: they take turns. */
const BEAM_TURNS = 1u;

fn beamParts() -> u32 { return min( sunny.directions, 1 ); }

/** Toward a part. */
fn beamToward( i: u32 ) -> vec3f { return sunny.toward; }

/** Half the angle a part is wide, radians: no reflection of it is narrower. */
fn beamWide() -> f32 { return 0.0025; }

/** What a part brings to a card that faces it, past all that stands in its way and through the mist. `p`: where the place
 * rests, `by`: how far the wind has moved it from there (still.wgsl `stirred`), `g`: its own surface as it rests. */
fn beamLight( i: u32, p: vec3f, g: vec4f, by: vec3f ) -> vec3f { return falls[ 0 ].light.rgb * ( sunSeen( p, g, by ) * beamAt( p, sunny.toward ) * veiled( p ) ); }

/** How much of all of it reaches a place in the air. `turn`: any number, another for each that asks. */
fn beamReaching( p: vec3f, turn: u32 ) -> f32 { return sunInAir( p ) * beamAt( p, mist.toward ) * veiled( p ); }

/** The same past what stands there alone, whatever clouds and mist take. */
fn beamPast( p: vec3f, turn: u32 ) -> f32 { return sunInAir( p ); }

/** And how much of it the mist there turns toward one who looks along `d`, for each steradian. */
fn beamTurned( p: vec3f, d: vec3f, turn: u32 ) -> f32 { return beamReaching( p, turn ) * turnedBy( dot( d, mist.toward ), mist.ahead ); }
