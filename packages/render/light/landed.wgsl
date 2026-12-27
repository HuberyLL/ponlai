// needs: common.wgsl
// Where a level's beams land (land.wgsl), as those who have its numbers in a buffer called `lands` ask it: how much higher than
// `across.w` of its numbers. `spot`: which beam, -1 to 1 each way.
fn landed( spot: vec2f, level: u32 ) -> f32 {

	let most = f32( LANDFALL ) - 1.001;
	let q = clamp( ( vec2f( spot.x, - spot.y ) * 0.5 + 0.5 ) * f32( LANDFALL ) - 0.5, vec2f( 0 ), vec2f( most ) );
	let i = vec2u( q );
	let f = fract( q );
	let k = ( level * LANDFALL + i.y ) * LANDFALL + i.x;
	return mix( mix( lands[ k ], lands[ k + 1 ], f.x ), mix( lands[ k + LANDFALL ], lands[ k + LANDFALL + 1 ], f.x ), f.y );

}
