// needs: common.wgsl, volume.wgsl, levels.wgsl
// How bright the mist is round each probe: the mean of the light that comes there from everywhere, and
// how much of the sun it sees.

@group( 0 ) @binding( 0 ) var<uniform> part: Part;
@group( 0 ) @binding( 1 ) var probes: texture_3d<f32>;
@group( 0 ) @binding( 2 ) var sunMist: texture_3d<f32>;
@group( 0 ) @binding( 3 ) var mistGlow: texture_storage_3d<rgba16float, write>;

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id * 2 >= part.many ) ) { return; }
	let probe = part.first / 2 + id;
	let here = mistAt( part.level, probe );
	textureStore( mistGlow, here, vec4f( textureLoad( probes, probeTexel( part.level, ALL, 0, probe ), 0 ).rgb * 0.282095, textureLoad( sunMist, here, 0 ).x ) );

}
