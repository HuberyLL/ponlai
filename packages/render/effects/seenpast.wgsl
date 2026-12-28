// needs: common.wgsl, behind.wgsl, and what Light.ts `looking` has: glimpse.wgsl
// What is seen past a place where light has been bent.

/** The light that comes to a place out of a way `d`, over so many radians round it: from the picture, where that shows what lies `far` metres on, and else as the cells round about know it. */
fn seenPast( eye: Eye, p: vec3f, d: vec3f, far: f32, blur: f32 ) -> vec3f {

	let q = p + d * far;
	let deep = dot( q - eye.at.xyz, eye.ahead.xyz );
	let st = spotIn( eye, q );
	let edge = min( min( st.x, 1 - st.x ), min( st.y, 1 - st.y ) );
	let shown = select( 0.0, smoothstep( 0.0, 0.04, edge ), deep > 0.1 );
	var light = vec3f( 0 );
	if ( shown > 0 ) { light += shown * lightBehind( st, blur * far * 0.5 * eye.up.w / ( length( eye.up.xyz ) * max( deep, 0.1 ) ) ); }
	if ( shown < 1 ) { light += ( 1 - shown ) * glimpse( p, d, blur ); }
	return light;

}
