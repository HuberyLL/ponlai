// needs: frame.wgsl, kinds.wgsl, sea.wgsl and what answers shallowAt
// What of the lamp's light comes down through the water to each pixel that shows what lies under it, and how deep that is: the same for
// the light round the eye and for that of what lies far off.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 2 ) var fronts: texture_depth_2d;               // how deep the picture is with the water before it
@group( 0 ) @binding( 4 ) var faces: texture_2d<f32>;                   // that water's face ( water/surface.wgsl )
@group( 0 ) @binding( 3 ) var sunken: texture_storage_2d<rgba16float, write>;

/** The sun's light on the ground under waves: gathered where they are lenses, spread where they are not. */
fn netted( at: vec2f, deep: f32, river: bool ) -> f32 {

	if ( deep < 0.02 ) { return 1; }
	let d = min( deep, 9.0 ) * 0.25;
	let e = 0.05 + 0.03 * deep;
	var j = vec4f( 0 );
	for ( var k = 2; k < 5; k ++ ) {

		let own = 1 / tides.tiles[ k ].x;
		let lod = log2( max( 1.0, ( e + 0.012 * deep * deep ) * own * 512 ) );
		let a = -tides.tiles[ k ].y;
		let w = leftOf( k, deep );
		j += w * vec4f( textureSampleLevel( slopes, again, turnedBy( at + vec2f( e, 0 ), a ) * own, k, lod ).xy - textureSampleLevel( slopes, again, turnedBy( at - vec2f( e, 0 ), a ) * own, k, lod ).xy,
			textureSampleLevel( slopes, again, turnedBy( at + vec2f( 0, e ), a ) * own, k, lod ).xy - textureSampleLevel( slopes, again, turnedBy( at - vec2f( 0, e ), a ) * own, k, lod ).xy ) / ( 2 * e );

	}
	// ( and near the shore the long waves themselves, which stand steep there )
	if ( ! river && deep < 6 ) {

		let own = shallowAt( at );
		if ( own.part > 0 ) {

			const E = 0.35;
			j += own.part * vec4f( shallowAt( at + vec2f( E, 0 ) ).leans - shallowAt( at - vec2f( E, 0 ) ).leans, shallowAt( at + vec2f( 0, E ) ).leans - shallowAt( at - vec2f( 0, E ) ).leans ) / ( 2 * E );

		}

	}
	let det = ( 1 - d * -j.x ) * ( 1 - d * -j.w ) - d * d * j.y * j.z;
	return mix( 1.0, min( 5.0, 1 / max( abs( det ), 0.12 ) ), 0.8 * smoothstep( 0.02, 0.3, deep ) * smoothstep( 14.0, 5.0, deep ) );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	let depth = textureLoad( depths, at.xy, 0 );
	let front = textureLoad( fronts, at.xy, 0 );
	if ( depth == 0 || front <= depth ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	let p = placeOf( &frame, uv, depth );
	let deep = max( 0.0, placeOf( &frame, uv, front ).y - p.y );
	let sun = frame.sun.xyz;
	let c = sqrt( 1 - ( 1 - sun.y * sun.y ) / 1.796 );
	let past = 0.02 + 0.98 * pow( 1 - max( sun.y, 0.0 ), 5.0 );
	let told = deepTold( deep, textureLoad( faces, at.xy, 0 ).w >= 1.5 );
	textureStore( sunken, at.xy, vec4f( exp( -takesAt( told ) * deep / c ) * ( 1 - past ) * netted( p.xz - sun.xz / max( sun.y, 0.2 ) * deep * 0.6, deep, told < 0 ), told ) );

}
