// needs: common.wgsl, floor.wgsl
// Where the sun's beams land: the height at which each meets the ground first, for the sheets on which its dapples
// lie (dapple.wgsl): one level after another, each a square of spots.
@group( 0 ) @binding( 0 ) var<storage, read> falls: array<Fall>;
@group( 0 ) @binding( 1 ) var<storage, read_write> lands: array<f32>;

const STEPS = 24u;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let level = id.z;
	if ( level >= arrayLength( &falls ) ) { return; }
	let fall = falls[ level ];
	let q = ( vec2f( id.xy ) + 0.5 ) / f32( LANDFALL ) * 2 - 1;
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
	lands[ ( level * LANDFALL + id.y ) * LANDFALL + id.x ] = mix( over, under, above / max( above - below, 1e-6 ) ) - fall.across.w;

}

fn onBeam( line: vec3f, fall: Fall, height: f32 ) -> vec3f { return line + fall.toward.xyz * ( ( height - line.y ) / fall.toward.y ); }
