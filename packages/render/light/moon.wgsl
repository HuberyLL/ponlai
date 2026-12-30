// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, unveiled.wgsl
// A great light far off, a moon many degrees wide. Stands in for sun.wgsl, which says what is asked of it.
//
// It is asked as the sky is: many directions, here all of them over its disc, each with maps of everything
// that stands. A hand's breadth from what casts them its shadows are as wide as a leaf, so what the wind
// moves does not show in them: its maps hold things at rest, and are drawn again only when it has moved on
// or something has grown or fallen.
struct Moon { directions: u32, levels: u32, wide: f32, beyond: u32 }     // wide: half the angle a direction stands for, radians; beyond: how many single maps lie behind those of the levels

@group( 2 ) @binding( 0 ) var<uniform> moony: Moon;
@group( 2 ) @binding( 1 ) var taps: sampler;
@group( 2 ) @binding( 3 ) var moonMaps: texture_depth_2d_array;
@group( 2 ) @binding( 4 ) var<storage, read> moons: array<Map>;

const BEAM_TURNS = 4u;
fn beamsFor( pixel: vec2u ) {}
fn sparing( each: u32, turn: u32 ) {}

fn beamParts() -> u32 { return moony.directions; }
fn beamToward( i: u32 ) -> vec3f { return moons[ i ].toward.xyz; }
fn beamWide() -> f32 { return moony.wide; }

/** Whether a place sees the disc in one of its directions, 0 to 1. */
fn moonSeen( i: u32, p: vec3f, g: vec4f ) -> f32 {

	for ( var l = 0u; l < moony.levels; l ++ ) {

		let k = l * moony.directions + i;
		let at = mapped( moons[ k ], p );
		if ( holds( at ) ) { return seen( moonMaps, taps, moons[ k ], k, at, g ); }

	}
	// (farther out one map tells it for all of the disc)
	for ( var l = 0u; l < moony.beyond; l ++ ) {

		let k = moony.levels * moony.directions + l;
		let at = mapped( moons[ k ], p );
		if ( holds( at ) ) { return seen( moonMaps, taps, moons[ k ], k, at, g ); }

	}
	return 1;

}

fn beamLight( i: u32, p: vec3f, g: vec4f, by: vec3f ) -> vec3f { return moons[ i ].light.rgb * ( moonSeen( i, p, g ) * beamAt( p, moons[ i ].toward.xyz ) * veiled( p ) ); }

/** In the air so many of its directions are asked at a time, each from another ring of the disc. */
const RINGS = 4u;

fn beamReaching( p: vec3f, turn: u32 ) -> f32 {

	var sum = 0.0;
	let each = moony.directions / RINGS;
	for ( var j = 0u; j < RINGS; j ++ ) {

		let i = j * each + ( turn + j * 5 ) % each;
		sum += moonSeen( i, p, vec4f( beamToward( i ), WIDE ) ) * beamAt( p, beamToward( i ) );

	}
	return sum / f32( RINGS ) * veiled( p );

}

fn beamPast( p: vec3f, turn: u32 ) -> f32 {

	var sum = 0.0;
	let each = moony.directions / RINGS;
	for ( var j = 0u; j < RINGS; j ++ ) {

		let i = j * each + ( turn + j * 5 ) % each;
		sum += moonSeen( i, p, vec4f( beamToward( i ), WIDE ) );

	}
	return sum / f32( RINGS );

}

fn beamTurned( p: vec3f, d: vec3f, turn: u32 ) -> f32 {

	var sum = 0.0;
	let each = moony.directions / RINGS;
	for ( var j = 0u; j < RINGS; j ++ ) {

		let i = j * each + ( turn + j * 5 ) % each;
		sum += moonSeen( i, p, vec4f( beamToward( i ), WIDE ) ) * beamAt( p, beamToward( i ) ) * turnedBy( dot( d, beamToward( i ) ), mist.ahead );

	}
	return sum / f32( RINGS ) * veiled( p );

}
