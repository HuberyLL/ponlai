// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, walk.wgsl ( of the light )
// What the light round the eye knows of what stands along a way from the water: crowns, banks and hills as cells that grow with their
// distance, each as bright as it is on the side that is seen. So it is blurred, but it stands where it stands and has its own light.
@group( 0 ) @binding( 29 ) var<uniform> comes: vec4f;                     // how much of that light is there yet

/** farther from the eye than this its cells are too wide to tell the water anything, metres */
const TELLS_TO = vec2f( 900, 1400 );
/** So much wider at least, with each metre, gets what the cells tell, however still the water is: the time goes with the steps a way takes, and the sooner its
 * cells grow the fewer those are. What still water shows sharply stands in the picture itself ( water/mirrors.wgsl ). */
const WIDENS = 0.08;

/** The light from there; the fourth: how much of the sky is seen past it. `wide`: how much wider with each metre what is mirrored gets. */
fn past( p: vec3f, way: vec3f, wide: f32, far: f32 ) -> vec4f {

	let counts = comes.x * ( 1 - smoothstep( TELLS_TO.x, TELLS_TO.y, far ) );
	if ( counts <= 0 ) { return vec4f( 0, 0, 0, 1 ); }
	let level = min( levelOf( p ), widest() );
	let there = walk( p + vec3f( 0, 0.5 * volume.levels[ level ].w, 0 ), way, level, max( wide, WIDENS ) );
	return vec4f( there.all.rgb * counts, 1 - counts * ( 1 - there.clear * ( 1 - there.all.w ) ) );

}
