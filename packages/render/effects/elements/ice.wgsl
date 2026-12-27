// needs: common.wgsl
// One crystal of ice as the shaders read it: a hexagonal column with a slanted tip, no two alike, closed by flat faces on
// every side. A tall one, a small one and a flake of the crust are the same thing in other measures.
struct Crystal {
	at: vec3f,        // the middle of its foot; and half how wide it is there, metres; 0: it is not there
	wide: f32,
	axis: vec3f,      // the way it grew, and how long it is
	long: f32,
	side: vec3f,      // across it: the way its first corner lies
	clear: f32,       // how clear it is: 1 one looks through it, 0 it is white inside
	seed: u32,
	glass: u32,       // 1: drawn as something that is seen through, 0: among the scene's things
	deep: f32,        // how much more ice there seems to be under its foot, metres
	cracked: f32,     // how far it has cracked, 0 to 1: just before it breaks
	rime: f32,        // how much frost has settled on it
	glows: f32,       // how bright what is white in it shines by itself
	open: f32,        // how much of the light round it reaches it, 0 to 1: less in the valleys between the herds
	seam: f32,        // how thick the white is that runs up the middle of it, for each metre
	pales: f32,       // how much its colour thins out from its foot to its tip, 0 to 1
	corners: array<vec4f, 13>,      // six round its foot, six where its tip begins, and the tip
	faces: array<vec4f, 13>,        // the way each faces and how far out it lies: six sides, six of the tip, the foot
}

/** Which corners the faces of its sides and of its tip have: two triangles to a side, one to a face of the tip. */
const SIDES = 36u;
const CORNERS = 54u;
fn cornerOf( v: u32 ) -> u32 {

	if ( v < SIDES ) {

		let k = v / 6;
		let next = ( k + 1 ) % 6;
		return array<u32, 6>( k, next, next + 6, k, next + 6, k + 6 )[ v % 6 ];

	}
	let k = ( v - SIDES ) / 3;
	return array<u32, 3>( k + 6, ( k + 1 ) % 6 + 6, 12 )[ ( v - SIDES ) % 3 ];

}

/** Which face a corner's triangle lies in. */
fn faceOf( v: u32 ) -> u32 { return select( 6 + ( v - SIDES ) / 3, v / 6, v < SIDES ); }
