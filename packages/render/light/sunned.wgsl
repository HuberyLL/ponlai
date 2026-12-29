// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, sun.wgsl, gloss.wgsl, still.wgsl, thing.wgsl
// How much of the sun each pixel's place sees, as a step of its own before the rest of its light (shade.wgsl, which reads it through sunkept.wgsl): it
// asks many maps and the rest asks many probes, and one step that holds what both need is given to few pixels at a time.
@group( 0 ) @binding( 9 ) var sunned: texture_storage_2d<r32float, write>;
/** One in so many of the directions over the disc is asked by each pixel. */
const SHARED = 2u;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( depth ) ) ) { return; }
	let t = thingAt( id.xy );
	var seen = 0.0;
	if ( t.there && ( dot( t.normal, sunny.toward ) > 0 || any( t.through > vec3f( 0 ) ) || ( t.kind & BODY ) > 0 ) ) {

		// (over the edge of a shadow neighbours share the disc, and each pixel asks the rest of it in the next frame)
		sparing( SHARED, id.x + id.y + choice.turn );
		seen = sunSeen( t.rest.place, surface( t.rest.faces, t.kind ), t.by ) * beamAt( t.rest.place, sunny.toward ) * veiled( t.rest.place );

	}
	textureStore( sunned, id.xy, vec4f( seen, 0, 0, 0 ) );

}
