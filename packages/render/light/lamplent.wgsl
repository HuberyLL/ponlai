// needs: common.wgsl, lent.wgsl
// The light of fires and lamps on things, added to a picture: what each pixel's thing would send to the eye, over how much of
// it is let through, as the pixels round it found that together (lamplit.wgsl).
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 5 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;
@group( 0 ) @binding( 10 ) var told: texture_2d<f32>;

fn placeOf( pixel: vec2u ) -> vec3f { return rayOf( eye, pixel ) * ( eye.at.w / textureLoad( depth, pixel, 0 ) ); }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let own = textureLoad( told, id.xy, 0 );
	if ( own.w < 0 ) { return; }
	let p = placeOf( id.xy );
	let faces = unfolded( textureLoad( facing, id.xy, 0 ).zw );
	let wide = lentFrom( eye, dot( p, eye.ahead.xyz ) );
	var open = 0.0;
	var counts = 0.0;
	for ( var n = 0; n < 16; n ++ ) {

		let q = vec2i( id.xy ) + vec2i( n % 4, n / 4 ) - 1;
		if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( size ) ) ) { continue; }
		let there = textureLoad( told, q, 0 ).w;
		if ( there < 0 ) { continue; }
		let w = lends( placeOf( vec2u( q ) ) - p, faces, wide );
		open += there * w;
		counts += w;

	}
	sum[ id.y * size.x + id.x ] += vec4f( own.rgb * ( open / counts ), 0 );

}
