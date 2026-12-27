// needs: frame.wgsl, sea.wgsl, shallows.wgsl
// The stand-in for the foam that lies on the moving water and for the ground that it has left wet, until those are there: the same two
// questions, answered from where the water breaks and from how far the last waves have run up. It goes when they come.

/** how much foam lies there, how much of the water is bubbles, how thick the foam is, and how white with air what tumbles is */
fn frothAt( at: vec2f, wide: f32 ) -> vec4f {

	let w = shallowAt( at );
	return w.part * vec4f( w.breaks, 0.7 * w.breaks, w.breaks, smoothstep( 0.3, 0.9, w.breaks ) );

}
/** how much the ground there still shines with the last wave's water, and how dark it still is with it */
fn wetAt( at: vec2f ) -> vec2f {

	let over = groundUnder( at ) - frame.lens.w;
	if ( over > 2.2 || over < -2 ) { return vec2f( 0, select( 0.0, 1.0, over < 0 ) ); }
	let c = comesTo( at );
	let most = min( c.much * tides.high * 1.7, 1.9 );
	let ran = washAt( at, frame.eye.w, c ).ran;
	return vec2f( smoothstep( ran + 0.22, ran + 0.02, over ), max( smoothstep( most, 0.72 * most, over ), smoothstep( 0.05, 0.0, over ) ) );

}
