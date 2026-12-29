// needs: frame.wgsl
// The discs that an open lens makes of what is not sharp ( Lens.ts ), gathered: a pixel takes from each place round it whose disc reaches it, but
// from what lies farther off than itself no more than its own disc is wide, so nothing sharp bleeds into what is behind it.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<uniform> how: vec4f;      // one over how far off it is sharp, half the opening, the widest disc in pixels
@group( 0 ) @binding( 2 ) var fronts: texture_depth_2d;
@group( 0 ) @binding( 3 ) var<storage, read_write> sum: array<vec4f>;
@group( 0 ) @binding( 4 ) var<storage, read_write> spread: array<vec4f>;

const TAKES = 72;
const GOLDEN = 2.39996323;

/** one over how far off a pixel's place is along the view, and half its disc, pixels */
fn discAt( at: vec2i ) -> vec2f {

	let near = textureLoad( fronts, at, 0 ) / frame.lens.x;
	return vec2f( near, min( abs( how.x - near ) * how.y * frame.lens.y, how.z ) );

}

@compute @workgroup_size( 8, 8 ) fn spreads( @builtin( global_invocation_id ) id: vec3u ) {

	let size = vec2i( frame.size.xy );
	let at = vec2i( id.xy );
	if ( any( at >= size ) ) { return; }
	let own = discAt( at );
	let begin = woven( vec2f( at ), frame.lens.z ) * 6.2831853;
	var all = sum[ at.y * size.x + at.x ].rgb;
	var much = 1.0;
	for ( var k = 0; k < TAKES; k++ ) {

		// ( each stands for as much of the widest disc as any other )
		let far = sqrt( ( f32( k ) + 0.5 ) / f32( TAKES ) ) * how.z;
		let turn = begin + f32( k ) * GOLDEN;
		let to = at + vec2i( round( far * vec2f( cos( turn ), sin( turn ) ) ) );
		if ( any( to < vec2i( 0 ) ) || any( to >= size ) ) { continue; }
		let its = discAt( to );
		let disc = select( its.y, min( its.y, own.y * 2 ), its.x < own.x );
		// ( where it does not reach, the mean of what was found stands for it, so the sum keeps its smoothness )
		let reaches = smoothstep( far - 0.5, far + 0.5, disc );
		all += mix( all / much, sum[ to.y * size.x + to.x ].rgb, reaches );
		much += 1;

	}
	spread[ at.y * size.x + at.x ] = vec4f( all / much, 1 );

}
@compute @workgroup_size( 8, 8 ) fn lays( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( vec2f( id.xy ) >= frame.size.xy ) ) { return; }
	let k = id.y * u32( frame.size.x ) + id.x;
	sum[ k ] = vec4f( spread[ k ].rgb, sum[ k ].a );

}
