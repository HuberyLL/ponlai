// needs: common.wgsl, volume.wgsl
// How bright the mist is round each probe: the mean of the light that comes there from everywhere, and
// how much of the sun it sees.

@group( 0 ) @binding( 0 ) var<uniform> which: vec4u;     // the level
@group( 0 ) @binding( 1 ) var probes: texture_3d<f32>;
@group( 0 ) @binding( 2 ) var sunMist: texture_3d<f32>;
@group( 0 ) @binding( 3 ) var mistGlow: texture_storage_3d<rgba16float, write>;

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let here = id + vec3u( 0, 0, which.x * PROBES.z );
	textureStore( mistGlow, here, vec4f( textureLoad( probes, probeTexel( which.x, ALL, 0, id ), 0 ).rgb * 0.282095, textureLoad( sunMist, here, 0 ).x ) );

}
