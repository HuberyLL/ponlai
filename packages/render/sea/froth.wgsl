// froth.wgsl: what a picture sees of the foam (cover.wgsl): from the finest field that holds a place, at the breadth of a pixel there.
// A shader that uses it binds the fields' numbers as `T`, their pictures as `cover` and a sampler as `smooth_round`.

struct Froth {
	field: array<vec4f, 4>,		// corner x, y, cell, over how many metres it fades out at its edge; the finest first
	n: vec2f,					// cells
	fields: u32,				// 0: there is no foam
	levels: f32,
};

// x: the place on the still sea; wide: the breadth to take the mean of, metres. ( cover, bubbles in the water, thickness, heap )
fn froth_at( x: vec2f, wide: f32 ) -> vec4f {

	var sum = vec4f( 0.0 );
	var left = 1.0;

	for ( var k = 0u; k < T.fields && left > 0.0; k ++ ) {

		let q = T.field[ k ];
		let side = q.z * T.n;
		let p = x - q.xy;
		let edge = min( min( p.x, p.y ), min( side.x - p.x, side.y - p.y ) );
		let share = left * smoothstep( 0.0, q.w, edge );
		if ( share <= 0.0 ) { continue; }

		sum += share * textureSampleLevel( cover, smooth_round, p / side, k, clamp( log2( max( wide / q.z, 1e-3 ) ), 0.0, T.levels - 1.0 ) );
		left -= share;

	}

	return sum;

}
