// needs: common.wgsl, format.wgsl, corners.wgsl
// Where the corners of what the detail system draws go in a map of what stands round a lamp: as it rests, and as lampdepth.wgsl has it for
// what is drawn copy by copy. What is thick has maps of its own (lamps.wgsl). (Stands in for the detail system's still.wgsl.)
struct Side { at: vec3f, near: f32, axis: u32, side: f32, wide: f32, texel: f32, thick: f32 }
@group( 0 ) @binding( 20 ) var<uniform> one: Side;
@group( 0 ) @binding( 21 ) var<storage, read> kinds: array<u32>;      // of each of its materials: common.wgsl's

fn moved( rest: vec3f, sway: vec3f ) -> vec3f { return rest; }

fn drawn( clip: vec4f, place: vec3f, normal: vec3f, material: u32 ) -> vec4f {

	let thick = ( kinds[ material ] & THICK ) > 0;
	// (all three corners of a triangle are of one stuff, so it is there or not as a whole)
	if ( thick != ( one.thick > 0 ) ) { return vec4f( 0, 0, 2, 1 ); }
	if ( ! thick ) { return clip; }
	return look.toClip * vec4f( place - normal / max( length( normal ), 1e-6 ) * min( 0.3 * one.texel * distance( place, one.at ), 0.01 ), 1 );

}

fn covers( uv: vec2f, material: u32, across: vec2f, up: vec2f ) -> bool { return true; }
