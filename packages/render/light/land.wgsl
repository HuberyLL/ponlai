// needs: common.wgsl, floor.wgsl
// Where the sun's beams land: the height at which each meets the ground first, for the sheets on which its dapples
// lie (dapple.wgsl). All levels are told in one picture, each in a square of its own.
@group( 0 ) @binding( 0 ) var<storage, read> falls: array<Fall>;
@group( 0 ) @binding( 1 ) var drawn: texture_storage_2d<rgba16float, write>;

const STEPS = 24u;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let level = id.x / LANDFALL;
	if ( level >= arrayLength( &falls ) ) { return; }
	let fall = falls[ level ];
	let q = ( vec2f( id.xy % LANDFALL ) + 0.5 ) / f32( LANDFALL ) * 2 - 1;
	let line = fall.middle.xyz + fall.across.xyz * q.x - fall.up.xyz * q.y;
	// down the beam by even steps of height until it is under the ground; then to and fro between the last two
	let highest = span.highest + 0.01;
	var over = highest;
	var under = span.lowest - 0.01;
	let each = ( over - under ) / f32( STEPS );
	var above = over - floorAt( onBeam( line, fall, over ) );
	var below = - 1.0;
	for ( var i = 1u; i <= STEPS; i ++ ) {

		let y = highest - each * f32( i );
		let clear = y - floorAt( onBeam( line, fall, y ) );
		if ( clear <= 0 ) {

			under = y;
			below = clear;
			break;

		}
		over = y;
		above = clear;

	}
	for ( var i = 0u; i < 4; i ++ ) {

		let y = mix( over, under, above / max( above - below, 1e-6 ) );
		let clear = y - floorAt( onBeam( line, fall, y ) );
		if ( clear > 0 ) {

			over = y;
			above = clear;

		} else {

			under = y;
			below = clear;

		}

	}
	textureStore( drawn, id.xy, vec4f( mix( over, under, above / max( above - below, 1e-6 ) ) - fall.across.w, 0, 0, 1 ) );

}

fn onBeam( line: vec3f, fall: Fall, height: f32 ) -> vec3f { return line + fall.toward.xyz * ( ( height - line.y ) / fall.toward.y ); }
