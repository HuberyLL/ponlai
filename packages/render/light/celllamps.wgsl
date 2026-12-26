// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, lamps.wgsl, fitted.wgsl
// The light of fires and lamps, or of what glows, in each cell of something thick that hangs in the air, a cloud
// of smoke or dust: what a cell would send to the eye, were it white and all that is seen there. The march through it reads that and asks no
// lamp itself, so it has no grain.
struct Block { cells: Fitted, white: vec3f, ahead: f32 }

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> block: Block;
@group( 0 ) @binding( 2 ) var<uniform> airy: vec4u;      // x: which frame of a picture it is
@group( 0 ) @binding( 3 ) var cells: texture_3d<f32>;    // x: how thick each is
@group( 0 ) @binding( 4 ) var out: texture_storage_3d<rgba16float, write>;

/** What the wind moves counts as at rest here (lamps.wgsl). */
fn blownAt( q: vec3f ) -> vec3f { return vec3f( 0 ); }

/** How many ways to the lamps each cell follows in a frame. */
const WAYS = 3u;

fn sentOn( i: u32, p: vec3f, d: vec3f ) -> vec3f {

	let shed = lampSheds( i, p, vec3f( 0 ), 0 );
	return shed.light * ( leftAfter( shed.far ) * turnedBy( dot( d, shed.toward ), block.ahead ) );

}

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let many_ = textureDimensions( cells );
	var light = vec3f( 0 );
	// (a cell that is empty lends its light to a thick one beside it, so those next to one are asked too)
	var thick = 0.0;
	for ( var k = 0; k < 27; k ++ ) { thick += textureLoad( cells, clamp( vec3i( id ) + vec3i( k % 3, k / 3 % 3, k / 9 ) - 1, vec3i( 0 ), vec3i( many_ ) - 1 ), 0 ).x; }
	if ( thick > 0 ) {

		let p = placeAmong( block.cells, ( vec3f( id ) + 0.5 ) / vec3f( many_ ) );
		let d = normalize( p - eye.at.xyz );
		let begins = chances( id + 17, airy.x );
		let list = lampsAt( p, begins.yz );
		let many = min( list.y, LAMPS );
		var parts: array<f32, LAMPS>;
		var whole = 0.0;
		for ( var k = 0u; k < many; k ++ ) {

			parts[ k ] = brightness( sentOn( lampNth( list.x + k ), p, d ) );
			whole += parts[ k ];

		}
		var k = 0u;
		var before = 0.0;
		for ( var j = 0u; j < WAYS && whole > 0; j ++ ) {

			let at = ( f32( j ) + begins.x ) / f32( WAYS ) * whole;
			while ( k + 1 < many && before + parts[ k ] <= at ) {

				before += parts[ k ];
				k ++;

			}
			if ( parts[ k ] <= 0 ) { continue; }
			let i = lampNth( list.x + k );
			let spot = chances( id + 32, airy.x * WAYS + j );
			light += sentOn( i, p, d ) * ( lampOpen( i, p, vec3f( 0 ), vec4f( 0 ), false, spot.xy, chances( id + 33, airy.x * WAYS + j ) ) / parts[ k ] );

		}
		light *= whole / f32( WAYS );

	}
	textureStore( out, id, vec4f( light, 1 ) );

}
