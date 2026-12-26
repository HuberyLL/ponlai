// needs: common.wgsl, still.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, sun.wgsl
// How much of the sun or the moon the mist sees, a mean for each probe's room.

@group( 0 ) @binding( 0 ) var<uniform> part: Part;
@group( 0 ) @binding( 1 ) var sunMist: texture_storage_3d<r32float, write>;

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id * 2 >= part.many ) ) { return; }
	let probe = part.first / 2 + id;
	let own = volume.levels[ part.level ];
	var sum = 0.0;
	for ( var i = 0u; i < 27; i ++ ) {

		let p = own.xyz + ( vec3f( probe ) + ( vec3f( vec3u( i % 3, i / 3 % 3, i / 9 ) ) + 0.5 ) / 3 ) * 2 * own.w;
		sum += beamReaching( p, i );

	}
	textureStore( sunMist, mistAt( part.level, probe ), vec4f( sum / 27, 0, 0, 0 ) );

}
