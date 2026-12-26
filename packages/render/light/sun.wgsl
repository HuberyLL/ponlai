// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl
// The sun, or a moon as small: how much of it a place sees. Declares its bindings itself, in a group of
// their own.
//
// Whatever shines from far off is asked through the functions at the end of this file. It has a number of
// parts, each a direction with its own light: the sun is one, a great moon many (moon.wgsl), a covered sky
// has none (nobeam.wgsl). A step is built with one of the three.
struct Sun { directions: u32, lowLevels: u32, highLevels: u32, beyond: u32 }     // no directions: no sun; beyond: how many single maps lie behind those of the high levels

@group( 2 ) @binding( 0 ) var<uniform> sunny: Sun;
@group( 2 ) @binding( 1 ) var taps: sampler;
@group( 2 ) @binding( 2 ) var soft: sampler;
@group( 2 ) @binding( 3 ) var lowSunMaps: texture_depth_2d_array;
@group( 2 ) @binding( 4 ) var<storage, read> lowSuns: array<Map>;
@group( 2 ) @binding( 5 ) var highSunMaps: texture_depth_2d_array;
@group( 2 ) @binding( 6 ) var<storage, read> highSuns: array<Map>;
@group( 2 ) @binding( 7 ) var<storage, read> falls: array<Fall>;
@group( 2 ) @binding( 8 ) var dapples: texture_2d_array<f32>;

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
fn lowestSheet( fall: Fall, level: u32, spot: vec2f ) -> f32 {

	let size = f32( textureDimensions( dapples ).x );
	return fall.across.w + textureSampleLevel( dapples, soft, landsAt( spot, level, size ), sunny.highLevels * 2, 0 ).r + LOWEST * fall.toward.y;

}

/** What part of the disc a place sees, 0 to 1. `g`: its own surface (common.wgsl `surface`).
 *
 * What stands high and far over the place is read from the dapples, soft; what stands between the
 * place and their sheet is asked of the maps, one direction over the disc after another. Two sheets
 * are read and blended, so that no step shows where one takes over. */
fn sunSeen( p: vec3f, g: vec4f ) -> f32 {

	var level = 0u;
	var spot = vec2f( 2 );
	for ( ; level < sunny.highLevels; level ++ ) {

		spot = vec2f( dot( falls[ level ].u, vec4f( p, 1 ) ), dot( falls[ level ].v, vec4f( p, 1 ) ) );
		if ( all( abs( spot ) < vec2f( 0.98 ) ) && holds( mapped( highSuns[ level * sunny.directions ], p ) ) ) { break; }

	}
	if ( sunny.directions == 0 ) { return 0; }
	if ( level == sunny.highLevels ) { return sunBeyond( p, g ); }
	let fall = falls[ level ];
	// the sheets: the first at least two metres off along the light, and the one over it
	let lowest = lowestSheet( fall, level, spot );
	let steps = ( p.y + LOWEST * fall.toward.y - lowest ) / fall.up.w;
	let first = max( ceil( steps ), 0 );
	let next = clamp( 1 - ( first - steps ), 0, 1 );
	let heights = lowest + fall.up.w * vec2f( first, first + 1 );
	let known = vec2f( first, first + 1 ) < vec2f( fall.middle.w );
	var open = vec2f( 0 );       // how much of the disc is open over each sheet, as these directions see it
	var lit = vec2f( 0 );        // and how much of that reaches the place
	for ( var i = 0u; i < sunny.directions; i ++ ) {

		let k = level * sunny.directions + i;
		let m = highSuns[ k ];
		let at = mapped( m, p );
		let b = between( m, at );
		let there = textureGather( highSunMaps, taps, ( b.i + 1 ) / m.toward.w, k );
		let free = there >= plane( m, at.z, g, b.f );
		var low = 1.0;
		for ( var l = 0u; l < sunny.lowLevels; l ++ ) {

			let kk = l * sunny.directions + i;
			let near = mapped( lowSuns[ kk ], p );
			if ( holds( near ) ) {

				low = seen( lowSunMaps, taps, lowSuns[ kk ], kk, near, g );
				break;

			}

		}
		for ( var j = 0u; j < 2; j ++ ) {

			var over = vec4<bool>( true );
			if ( known[ j ] ) { over = there >= plane( m, at.z - ( heights[ j ] - p.y ) / m.toward.y * length( m.d.xyz ), vec4f( 0, 1, 0, WIDE ), b.f ); }
			let o = blended( select( vec4f( 0 ), vec4f( 1 ), over ), b.f );
			let v = blended( select( vec4f( 0 ), vec4f( 1 ), over & free ), b.f );
			open[ j ] += o + UNKNOWN;
			lit[ j ] += ( v + UNKNOWN * select( 1.0, v / max( o, 1e-4 ), o > 0 ) ) * low;

		}

	}
	var fallen = vec2f( 1 );
	for ( var j = 0u; j < 2; j ++ ) {

		if ( known[ j ] ) {

			let which = u32( first ) + j;
			fallen[ j ] = textureSampleLevel( dapples, soft, vec2f( spot.x, - spot.y ) * 0.5 + 0.5, level * 2 + which / 4, 0 )[ which % 4 ];

		}

	}
	return mix( fallen.x * lit.x / open.x, fallen.y * lit.y / open.y, next );

}

/** How much of the sun a place in the air sees past the crowns, 0 to 1; what stands low is left out. */
fn sunInAir( p: vec3f ) -> f32 {

	if ( sunny.directions == 0 ) { return 0; }
	for ( var level = 0u; level < sunny.highLevels; level ++ ) {

		let fall = falls[ level ];
		let spot = vec2f( dot( fall.u, vec4f( p, 1 ) ), dot( fall.v, vec4f( p, 1 ) ) );
		if ( any( abs( spot ) >= vec2f( 0.98 ) ) || ! holds( mapped( highSuns[ level * sunny.directions ], p ) ) ) { continue; }
		let steps = ( p.y - lowestSheet( fall, level, spot ) ) / fall.up.w;
		var over = vec2f( 1 );
		for ( var j = 0u; j < 2; j ++ ) {

			let which = max( floor( steps ), 0 ) + f32( j );
			if ( which < fall.middle.w ) { over[ j ] = textureSampleLevel( dapples, soft, vec2f( spot.x, - spot.y ) * 0.5 + 0.5, level * 2 + u32( which ) / 4, 0 )[ u32( which ) % 4 ]; continue; }
			// (over the highest sheet: a few of the maps' own directions)
			over[ j ] = 0;
			for ( var i = 0u; i < 4; i ++ ) {

				let k = level * sunny.directions + ( i * 5 + 2 ) % sunny.directions;
				over[ j ] += seen( highSunMaps, taps, highSuns[ k ], k, mapped( highSuns[ k ], p ), vec4f( highSuns[ k ].toward.xyz, WIDE ) ) / 4;

			}

		}
		return mix( over.x, over.y, clamp( steps - floor( steps ), 0, 1 ) * select( 0.0, 1.0, steps > 0 ) );

	}
	return sunBeyond( p, vec4f( falls[ 0 ].toward.xyz, WIDE ) );

}

/** Of the parts, one in so many is enough for each frame of a pixel, each point in a cell and each spot on the ground: they take turns. */
const BEAM_TURNS = 1u;

/** Whether its maps hold things as they rest: a place is then asked where it rests, too. */
const BEAM_RESTS = false;

fn beamParts() -> u32 { return min( sunny.directions, 1 ); }

/** Toward a part. */
fn beamToward( i: u32 ) -> vec3f { return falls[ 0 ].toward.xyz; }

/** Half the angle a part is wide, radians: no reflection of it is narrower. */
fn beamWide() -> f32 { return 0.0025; }

/** What a part brings to a card that faces it, past all that stands in its way and through the mist. `g`: the place's own surface. */
fn beamLight( i: u32, p: vec3f, g: vec4f ) -> vec3f { return falls[ 0 ].light.rgb * ( sunSeen( p, g ) * beamAt( p, falls[ 0 ].toward.xyz ) ); }

/** How much of all of it reaches a place in the air. `turn`: any number, another for each that asks. */
fn beamReaching( p: vec3f, turn: u32 ) -> f32 { return sunInAir( p ) * beamAt( p, mist.toward ); }

/** And how much of it the mist there turns toward one who looks along `d`, for each steradian. */
fn beamTurned( p: vec3f, d: vec3f, turn: u32 ) -> f32 { return beamReaching( p, turn ) * turnedBy( dot( d, mist.toward ), mist.ahead ); }
