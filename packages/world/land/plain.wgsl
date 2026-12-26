// needs: frame.wgsl
// The ground in plain colours: rock, soil and sand, to see its shape by.
struct Surface { colour: vec3f, rough: f32, faces: vec3f, open: f32 }
fn groundAt( at: vec3f, n: vec3f, what: vec4f, dx: vec3f, dy: vec3f, far: f32 ) -> Surface {

	let rock = mix( vec3f( 0.16, 0.13, 0.11 ), vec3f( 0.34, 0.3, 0.26 ), what.y );
	let turf = vec3f( 0.06, 0.1, 0.025 );
	var c = mix( rock, turf, smoothstep( 0.62, 0.8, n.y ) );
	c = mix( c, vec3f( 0.45, 0.38, 0.27 ), smoothstep( 3.0, 1.2, at.y ) * smoothstep( 0.7, 0.85, n.y ) );
	return Surface( c * ( 1 - 0.5 * what.w ), 0.9, n, 1 );

}
