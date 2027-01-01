// needs: frame.wgsl, cast.wgsl ( of the guests )
// What the guests leave of the lamp's light far off, where the light round the eye has ended ( light.wgsl ): by the same maps of them.
struct Choice { turn: u32 }
/** ( which picture this is, where cast.wgsl looks for it ) */
var<private> choice: Choice;
fn leftByGuests( p: vec3f ) -> f32 {

	choice.turn = u32( frame.lens.z );
	return leftBy( p, frame.sun.xyz );

}
