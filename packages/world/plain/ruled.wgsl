// needs: frame.wgsl
// Lines on the ground ( Ruled.ts ).
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<uniform> how: vec4f;      // cells each way, how wide one is, how strong the lines are, whether there are fine ones
@group( 0 ) @binding( 2 ) var<storage, read> heights: array<f32>;
@group( 0 ) @binding( 3 ) var ids: texture_2d<u32>;          // 0xffffffff where the ground itself is seen ( things/Things.ts `drawn` )

struct Over { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f }

@vertex fn vs( @builtin( vertex_index ) i: u32 ) -> Over {

	const TURNS = array<vec2u, 6>( vec2u( 0, 0 ), vec2u( 0, 1 ), vec2u( 1, 1 ), vec2u( 0, 0 ), vec2u( 1, 1 ), vec2u( 1, 0 ) );
	let cells = u32( how.x );
	let c = vec2u( ( i / 6 ) % cells, i / 6 / cells ) + TURNS[ i % 6 ];
	let p = ( vec2f( c ) - how.x / 2 ) * how.y;
	let at = vec3f( p.x, heights[ c.y * ( cells + 1 ) + c.x ], p.y );
	// ( a little toward the eye, before the ground that it lies on )
	let far = distance( at, frame.eye.xyz );
	return Over( frame.toClip * vec4f( mix( at, frame.eye.xyz, clamp( 0.004 + 0.02 / max( far, 0.1 ), 0, 0.2 ) ), 1 ), at );

}

fn linesAt( v: vec2f, wide: vec2f ) -> vec2f { return ( 1 - min( abs( fract( v - 0.5 ) - 0.5 ) / max( wide, vec2f( 1e-5 ) ) / 1.2, vec2f( 1 ) ) ) * ( 1 - smoothstep( vec2f( 0.12 ), vec2f( 0.4 ), wide ) ); }

@fragment fn fs( i: Over ) -> @location( 0 ) vec4f {

	let v = i.at.xz;
	let wide = fwidth( v );
	let whole = linesAt( v, wide );
	var much = max( whole.x, whole.y ) * how.z;
	var colour = vec3f( 0.02 );
	if ( how.w > 0 ) {

		let fine = linesAt( v * 10, wide * 10 );
		much = max( much, max( fine.x, fine.y ) * how.z * 0.4 );
		let middle = 1 - smoothstep( vec2f( 0.006 ), vec2f( 0.006 ) + wide, abs( v ) );
		if ( middle.y > 0.01 ) { colour = vec3f( 0.35, 0.03, 0.02 ); much = max( much, middle.y * 0.9 ); }
		if ( middle.x > 0.01 ) { colour = vec3f( 0.02, 0.05, 0.4 ); much = max( much, middle.x * 0.9 ); }

	}
	if ( much < 0.004 || textureLoad( ids, vec2u( i.clip.xy ), 0 ).x != 0xffffffff ) { discard; }
	return vec4f( sqrt( colour ), much );

}
