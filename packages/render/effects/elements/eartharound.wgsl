// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, probes.wgsl
// How much of its own light is seen of an earth where it stands. That light is as of embers: by night it is the brightest thing
// there, and by day the eye, which is open for the sun, sees nothing of it. A picture holds less of light and dark than the eye,
// and what is bright enough for it by night would still be a tint by day: so it goes as the light round about comes.
@group( 0 ) @binding( 0 ) var<storage, read> places: array<vec4f>;            // where each stands; w: in how much brighter a night than a plain one it is told to shine
@group( 0 ) @binding( 1 ) var<storage, read_write> around: array<f32>;        // for each

/** What a level card gets, over pi, where half of it is still seen: ten times as much as in a clear night with a great moon. */
const DUSK = 0.02;

@compute @workgroup_size( 1 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let at = places[ id.x ];
	let level = min( levelOf( at.xyz ), widest() );
	let sky = firstAt( level, SKY, at.xyz );
	let lit = max( sky.rgb, vec3f( 0 ) ) * ( 0.282095 / max( sky.w, 0.02 ) ) + mist.light * ( max( mist.toward.y, 0 ) / PI );
	// (all of it by night, whatever moon there is)
	around[ id.x ] = min( 1.3 / ( 1 + dot( lit, vec3f( 0.2126, 0.7152, 0.0722 ) ) / ( DUSK * at.w ) ), 1 );

}
