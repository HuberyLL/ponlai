// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, sun.wgsl, air.wgsl
// How much of the sun the mist sees, a mean for each probe's room.

@group( 0 ) @binding( 0 ) var<uniform> which: vec4u;     // the level
@group( 0 ) @binding( 1 ) var sunMist: texture_storage_3d<r32float, write>;

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let own = volume.levels[ which.x ];
	var sum = 0.0;
	for ( var i = 0u; i < 27; i ++ ) {

		let p = own.xyz + ( vec3f( id ) + ( vec3f( vec3u( i % 3, i / 3 % 3, i / 9 ) ) + 0.5 ) / 3 ) * 2 * own.w;
		sum += sunInAir( p ) * beamAt( p );

	}
	textureStore( sunMist, id + vec3u( 0, 0, which.x * PROBES.z ), vec4f( sum / 27, 0, 0, 0 ) );

}
