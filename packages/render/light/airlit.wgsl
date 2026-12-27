// needs: common.wgsl, still.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, sun.wgsl, probes.wgsl, speck.wgsl
// The sun and the sky on what is in the air and too small to have sides of its own: a drop, a mote, a tuft of
// down. It turns light as the mist does, by the same sum, only each kind so far ahead as it is its way.
// (Of a field without mist nothing is known: it needs some, however thin.)
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read_write> specks: array<Speck>;
@group( 0 ) @binding( 2 ) var<uniform> airy: vec4u;      // x: which frame of a picture it is

/** What one sends to who looks along `d`, were it white and all that is seen there. */
fn airlight( p: vec3f, d: vec3f, ahead: f32, turn: u32 ) -> vec3f {

	let level = min( levelOf( p ), LEVELS - 1 );
	let free = max( freeAt( level, p ), 0.02 );
	let field = fieldAt( level, ALL, p, free );
	let terms = termsOf( d );
	var even = vec3f( 0 );
	for ( var k = 0u; k < 9; k ++ ) { even += field[ k ].rgb * ( terms[ k ] * select( select( ahead * ahead, ahead, k < 4 ), 1, k == 0 ) ); }
	return max( even / free, vec3f( 0 ) ) + mist.light * ( beamReaching( p, turn ) * turnedBy( dot( d, mist.toward ), ahead ) );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &specks ) ) { return; }
	let s = specks[ id.x ];
	if ( s.cover <= 0 || s.white <= 0 ) { return; }
	let p = mix( s.from_, s.to, 0.5 );
	specks[ id.x ].light = s.light + airlight( p, normalize( p - eye.at.xyz ), s.ahead, s.turn + airy.x * 7 ) * turnsBack( s );

}
