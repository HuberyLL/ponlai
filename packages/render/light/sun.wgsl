// needs: common.wgsl
// How much of the sun, or the moon, a place sees. Declares its bindings itself, in a group of their own.
struct Sun { directions: u32, lowLevels: u32, highLevels: u32 }     // no directions: no sun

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

/** What part of the disc a place sees, 0 to 1. `g`: the way its own triangle faces.
 *
 * What stands high and far over the place is read from the dapples, soft; what stands between the
 * place and their plane is asked of the maps, one direction over the disc after another. Two planes
 * are read and blended, so that no step shows where one takes over. */
fn sunSeen( p: vec3f, g: vec3f ) -> f32 {

	var level = 0u;
	var spot = vec2f( 2 );
	for ( ; level < sunny.highLevels; level ++ ) {

		spot = vec2f( dot( falls[ level ].u, vec4f( p, 1 ) ), dot( falls[ level ].v, vec4f( p, 1 ) ) );
		if ( all( abs( spot ) < vec2f( 0.98 ) ) && holds( mapped( highSuns[ level * sunny.directions ], p ) ) ) { break; }

	}
	if ( sunny.directions == 0 || level == sunny.highLevels ) { return 0; }
	let fall = falls[ level ];
	// the planes: the first at least two metres off along the light, and the one over it
	let steps = ( p.y + 2 * fall.toward.y - fall.across.w ) / fall.up.w;
	let first = max( ceil( steps ), 0 );
	let next = select( 1 - ( first - steps ), 0, steps < 0 );
	let heights = fall.across.w + fall.up.w * vec2f( first, first + 1 );
	let known = vec2f( first, first + 1 ) < vec2f( fall.middle.w );
	var open = vec2f( 0 );       // how much of the disc is open over each plane, as these directions see it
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
			if ( known[ j ] ) { over = there >= plane( m, at.z - ( heights[ j ] - p.y ) / m.toward.y * length( m.d.xyz ), vec3f( 0, 1, 0 ), b.f ); }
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
