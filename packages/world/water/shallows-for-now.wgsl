// needs: frame.wgsl, sea.wgsl
// The stand-in for the windows of moving water round the eye, until those are there: the same three questions, answered from the swell that
// is worked out for each place ( sea.wgsl ). It goes when they come.
struct Shallow { high: f32, deep: f32, runs: vec2f, leans: vec2f, part: f32 }      // how high the water stands and how deep it is, metres; which way and how fast it runs; how its face leans; how much of this is known here
fn shallowAt( at: vec2f ) -> Shallow {

	let deep = frame.lens.w - groundUnder( at );
	let surf = surfAt( at, deep, frame.eye.w );
	if ( deep < -2 || deep > 8 ) { return Shallow( frame.lens.w + surf.high, deep, vec2f( 0 ), vec2f( 0 ), 0 ); }
	const E = 0.5;
	let leans = vec2f( surfAt( at + vec2f( E, 0 ), deep, frame.eye.w ).high - surf.high, surfAt( at + vec2f( 0, E ), deep, frame.eye.w ).high - surf.high ) / E;
	return Shallow( frame.lens.w + surf.high, max( deep + max( surf.high, surf.ran ), 0 ), vec2f( 0 ), leans, 1 );

}
/** how much foam lies there, how much of the water is bubbles, how thick the foam is, and how white with air what tumbles is */
fn frothAt( at: vec2f, wide: f32 ) -> vec4f {

	let deep = frame.lens.w - groundUnder( at );
	if ( deep < -2 || deep > 8 ) { return vec4f( 0 ); }
	let surf = surfAt( at, deep, frame.eye.w );
	return vec4f( min( surf.broken + 0.5 * surf.left, 1 ), 0.8 * max( surf.broken, 0.5 * surf.left * surf.left ), surf.broken, smoothstep( 0.35, 0.9, surf.broken ) );

}
/** how much the ground there still shines with the last wave's water, and how dark it still is with it */
fn wetAt( at: vec2f ) -> vec2f {

	let over = groundUnder( at ) - frame.lens.w;
	let most = textureSampleLevel( coast, evenly, at / ( 2 * frame.world.x ) + 0.5, 0 ).y * tides.high * 2.4;
	if ( over > most + 0.3 || over < -2 ) { return vec2f( 0, select( 0.0, 1.0, over < 0 ) ); }
	let ran = surfAt( at, -over, frame.eye.w ).ran;
	return vec2f( smoothstep( ran + 0.22, ran + 0.02, over ), smoothstep( most, 0.72 * most, over ) );

}
