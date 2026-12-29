// Whether what stands somewhere is hidden by the ground and the things, once those are in the picture ( Things.ts `before` ): for all that is drawn after them.
struct Before { seen: mat4x4f, wide: vec4f, how: vec4f }      // through what they are seen; how wide and high a metre is, of half the picture, a metre away, and how many pixels it has; how: nothing is nearer than this, metres; 0: nothing is known
@group( 0 ) @binding( 72 ) var<uniform> before: Before;
@group( 0 ) @binding( 73 ) var farthest: texture_2d_array<f32>;      // how deep the farthest of 2 x 2 pixels lies, and of 4 x 4, and so on; the nearer the larger

/** Whether all of a ball lies behind them ( packages/render/detail/walk.wgsl has it so too ). */
fn hidden( middle: vec3f, reach: f32 ) -> bool {

	let c = before.seen * vec4f( middle, 1 );
	if ( before.how.x == 0 || c.w - reach <= before.how.x ) { return false; }
	let r = reach * before.wide.xy;
	let high = c.xy + r;
	let low = c.xy - r;
	let to = high / select( vec2f( c.w + reach ), vec2f( c.w - reach ), high > vec2f( 0 ) );
	let at = low / select( vec2f( c.w + reach ), vec2f( c.w - reach ), low < vec2f( 0 ) );
	// ( a pixel more all round, for what the card puts on the next )
	let a = vec2f( at.x * 0.5 + 0.5, 0.5 - to.y * 0.5 ) * before.wide.zw - 1;
	let b = vec2f( to.x * 0.5 + 0.5, 0.5 - at.y * 0.5 ) * before.wide.zw + 1;
	let level = min( u32( max( ceil( log2( max( b.x - a.x, b.y - a.y ) / 3 ) ) - 1, 0 ) ), textureNumLevels( farthest ) - 1 );
	let most = vec2i( textureDimensions( farthest, level ) ) - 1;
	let texel = exp2( f32( level + 1 ) );
	let first = clamp( vec2i( floor( a / texel ) ), vec2i( 0 ), most );
	let last = clamp( vec2i( floor( b / texel ) ), vec2i( 0 ), most );
	let deep = before.how.x / ( c.w - reach );
	for ( var y = first.y; y <= last.y; y ++ ) { for ( var x = first.x; x <= last.x; x ++ ) {

		if ( textureLoad( farthest, vec2i( x, y ), 0, level ).x < deep ) { return false; }

	} }
	return true;

}
