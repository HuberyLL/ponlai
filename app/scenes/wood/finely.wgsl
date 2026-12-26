// needs: common.wgsl, wind.wgsl, format.wgsl
// How the wood's things move and where they have holes, for what the detail system draws of them (in the place of its still.wgsl).

/** What the wind asks of a corner is told in its sway (the tool that cuts the place says how): whether it is a leaf or as
 * small as one, and whether it is low, firm or high. */
fn kindBy( sway: vec3f ) -> u32 {

	return select( 0, SMALL, sway.y > 0.5 ) | select( select( 0, FIRM, sway.z > 0.25 ), HIGH, sway.z > 0.75 );

}

fn moved( rest: vec3f, sway: vec3f ) -> vec3f { return rest + swayAt( rest, vec3f( 0 ), kindBy( sway ) ).by; }

fn drawn( clip: vec4f, place: vec3f, normal: vec3f, material: u32 ) -> vec4f { return clip; }
