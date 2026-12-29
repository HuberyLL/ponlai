// needs: castmap.wgsl
// Where the sun sees a place, for an element that draws its own solids as the sun sees them (Drawer.ts `cast`).
@group( 0 ) @binding( 26 ) var<uniform> cast_: Cast;

fn castAt( p: vec3f ) -> vec4f {

	let q = vec4f( p, 1 );
	return vec4f( dot( cast_.u, q ), dot( cast_.v, q ), dot( cast_.d, q ), 1 );

}
