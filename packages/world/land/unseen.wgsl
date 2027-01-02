// needs: frame.wgsl, shares.wgsl, hides.wgsl
// Whether deep water or the last picture's clouds hide a place altogether: then nobody will see in this one how it looks. The clouds of this one are not known
// yet when that is worked out. They and the eye go on by little in a picture, so what counts is what was hidden all round the place as well.
@group( 0 ) @binding( 60 ) var had_front: texture_2d<f32>;              // the clouds as the eye saw them: what they left ( the fourth ), and how far off they were ( render/clouds/Sight.ts )
@group( 0 ) @binding( 61 ) var had_far: texture_2d<f32>;
@group( 0 ) @binding( 62 ) var had_pools: texture_2d<f32>;              // and the sea of clouds ( air/Pools.ts )
@group( 0 ) @binding( 63 ) var had_pools_far: texture_2d<f32>;

/** in parts of the picture's height: so far round it all has to be hidden */
const ROUND_IT = 0.008;
/** as far as the sea of clouds was looked through there, or nearly: what stood nearer was seen before it */
const NEARLY = 1.05;
fn most4( v: vec4f ) -> f32 { return max( max( v.x, v.y ), max( v.z, v.w ) ); }
fn least4( v: vec4f ) -> f32 { return min( min( v.x, v.y ), min( v.z, v.w ) ); }
fn unseen( p: vec3f, far: f32 ) -> bool {

	// ( who is out of the water sees nothing of the sea's floor where it is deep )
	if ( p.y < frame.lens.w - DARK_UNDER && frame.eye.y > frame.lens.w + 10 ) { return true; }
	if ( frame.world.w <= 0 ) { return false; }
	let q = frame.before * vec4f( p, 1 );
	if ( q.w <= 0 ) { return false; }
	let uv = q.xy / q.w * vec2f( 0.5, -0.5 ) + 0.5;
	let wide = ROUND_IT * vec2f( frame.size.y / frame.size.x, 1.0 );
	if ( any( uv < wide ) || any( uv > 1.0 - wide ) ) { return false; }
	// ( most of what is seen is told by the first look )
	for ( var k = 0; k < 5; k ++ ) {

		let at = uv + wide * select( vec2f( f32( k & 1 ) * 2.0 - 1.0, f32( k >> 1 ) * 2.0 - 1.0 ), vec2f( 0 ), k == 4 );
		let left = most4( textureGather( 3, had_front, smoothly, at ) );
		let pool = most4( textureGather( 3, had_pools, smoothly, at ) );
		if ( min( left, pool ) > 0.05 ) { return false; }
		let known = textureSampleLevel( had_far, smoothly, at, 0 ).xy;
		let off = select( 140000.0, known.x / max( known.y, 1e-6 ) * 1000.0, known.y > 0.001 );
		let nearer = most4( textureGather( 1, had_pools_far, smoothly, at ) ) * 1000.0 > NEARLY * far;
		let pool_off = most4( textureGather( 0, had_pools_far, smoothly, at ) ) * 1000.0;
		if ( leftPast( off, left, pool_off, select( pool, 1.0, nearer ), far, true ) >= UNSEEN ) { return false; }

	}
	return true;

}
