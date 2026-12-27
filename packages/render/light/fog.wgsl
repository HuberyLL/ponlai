// needs: common.wgsl, volume.wgsl, levels.wgsl
// How bright the mist is round each probe: the mean of the light that comes there from everywhere, and
// how much of the sun it sees.

@group( 0 ) @binding( 0 ) var<uniform> part: Part;
@group( 0 ) @binding( 1 ) var probes: texture_3d<f32>;
@group( 0 ) @binding( 2 ) var sunMist: texture_3d<f32>;
@group( 0 ) @binding( 3 ) var<storage, read_write> mistGlow: array<vec2u>;     // (walk.wgsl)

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id * 2 >= part.many ) ) { return; }
	let probe = part.first / 2 + id;
	let light = min( vec4f( textureLoad( probes, probeTexel( part.level, ALL, 0, probe ), 0 ).rgb * 0.282095, textureLoad( sunMist, mistAt( part.level, probe ), 0 ).x ), vec4f( 65504 ) );
	mistGlow[ probeAt( part.level, probe ) ] = vec2u( pack2x16float( light.xy ), pack2x16float( light.zw ) );

}
