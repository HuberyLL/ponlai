// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, lamps.wgsl, speck.wgsl
// The light of fires and lamps, or of what glows, on what is in the air, added to that of the sun and the
// sky (airlit.wgsl).
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read_write> specks: array<Speck>;
@group( 0 ) @binding( 2 ) var<uniform> airy: vec4u;

/** What the wind moves counts as at rest here (lamps.wgsl). */
fn blownAt( q: vec3f ) -> vec3f { return vec3f( 0 ); }

/** How many ways to the lamps each follows in a frame. */
const WAYS = 2u;

/** What one of them sends on to the eye, nothing standing between; `d`: along which it is seen. */
fn sentOn( i: u32, p: vec3f, d: vec3f, ahead: f32 ) -> vec3f {

	let shed = lampSheds( i, p, vec3f( 0 ), 0 );
	return shed.light * ( leftAfter( shed.far ) * turnedBy( dot( d, shed.toward ), ahead ) );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &specks ) ) { return; }
	let s = specks[ id.x ];
	if ( s.cover <= 0 || s.white <= 0 ) { return; }
	let p = mix( s.from_, s.to, 0.5 );
	let d = normalize( p - eye.at.xyz );
	let begins = chances( vec3u( s.turn, 31, 7 ), airy.x );
	let list = lampsAt( p, begins.yz );
	let many = min( list.y, LAMPS );
	var parts: array<f32, LAMPS>;
	var whole = 0.0;
	for ( var k = 0u; k < many; k ++ ) {

		parts[ k ] = brightness( sentOn( lampNth( list.x + k ), p, d, s.ahead ) );
		whole += parts[ k ];

	}
	if ( whole <= 0 ) { return; }
	// (even steps through the sum of all, as in lamplit.wgsl)
	var light = vec3f( 0 );
	var k = 0u;
	var before = 0.0;
	for ( var j = 0u; j < WAYS; j ++ ) {

		let at = ( f32( j ) + begins.x ) / f32( WAYS ) * whole;
		while ( k + 1 < many && before + parts[ k ] <= at ) {

			before += parts[ k ];
			k ++;

		}
		if ( parts[ k ] <= 0 ) { continue; }
		let i = lampNth( list.x + k );
		let open = lampOpen( i, p, vec3f( 0 ), vec4f( 0 ), false, chances( vec3u( s.turn, 32, 7 ), airy.x * WAYS + j ).xy, chances( vec3u( s.turn, 33, 7 ), airy.x * WAYS + j ) );
		light += sentOn( i, p, d, s.ahead ) * ( open / parts[ k ] );

	}
	specks[ id.x ].light = s.light + light * turnsBack( s ) * ( whole / f32( WAYS ) );

}
