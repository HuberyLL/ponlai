// needs: beast.wgsl, laid.wgsl
// Which of the scales a picture shows, and how finely each is drawn: what lies outside the picture or on the side that is turned away is left out before anything of it is worked out.
@group( 0 ) @binding( 7 ) var<storage, read_write> laidFound: array<u32>;                // where each list begins, then the lists
@group( 0 ) @binding( 8 ) var<storage, read_write> laidDraws: array<array<atomic<u32>, 5>>;

/** a scale whose skin is turned from the eye by more than this still shows its tip */
const TURNED = -0.4;

@compute @workgroup_size( 256 ) fn sift_laid( @builtin( workgroup_id ) g: vec3u, @builtin( local_invocation_index ) l: u32 ) {

	let nth = g.x * 256 + l;
	if ( nth >= u32( laid.size.w ) ) { return; }
	let held = mixedOf( 0, laidRows[ nth ][ 6 ], unpack4x8unorm( laidRows[ nth ][ 7 ] ), rootOfLaid( nth ) );
	let at = carried( held, rootOfLaid( nth ) );
	let size = sizeOfLaid( nth );
	let long = max( size.x, size.y ) * beast.grown.y;
	let clip = clipOf( at );
	let near = long * vec2f( length( vec3f( sees.toClip[ 0 ].x, sees.toClip[ 1 ].x, sees.toClip[ 2 ].x ) ), length( vec3f( sees.toClip[ 0 ].y, sees.toClip[ 1 ].y, sees.toClip[ 2 ].y ) ) );
	if ( clip.w < - long || any( abs( clip.xy ) > vec2f( clip.w + long ) + near ) ) { return; }
	if ( dot( facedWith( held, waysOfLaid( nth )[ 2 ] ), normalize( - at ) ) < TURNED ) { return; }
	let broad = long / pixelAt( at );
	// ( they lie in the file at random )
	if ( f32( nth ) > laid.size.w * clamp( broad / LEFT_OUT, 0.2, 1 ) ) { return; }
	let list = ( u32( beast.grown.w ) * 2 + u32( laid.whats.x ) ) * LEVELS + select( select( select( 3u, 2u, broad > FINE.z ), 1u, broad > FINE.y ), 0u, broad > FINE.x );
	laidFound[ laidFound[ list ] + atomicAdd( &laidDraws[ list ][ 1 ], 1 ) ] = nth;

}
