// needs: common.wgsl, lent.wgsl
// What the open sky adds to a picture: to each pixel what it would, nothing standing close by, over how much of that
// it and the pixels round it find with all their directions together (shade.wgsl).
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 5 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;
@group( 0 ) @binding( 10 ) var told: texture_2d<f32>;
@group( 0 ) @binding( 11 ) var shares: texture_2d<u32>;

/** A part of the directions that nobody near by asked counts little. */
const LOST = 0.03;

fn placeOf( pixel: vec2u ) -> vec3f { return rayOf( eye, pixel ) * ( eye.at.w / textureLoad( depth, pixel, 0 ) ); }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let own = textureLoad( shares, id.xy, 0 ).x;
	if ( own == 0 ) { return; }
	let p = placeOf( id.xy );
	let faces = unfolded( textureLoad( facing, id.xy, 0 ).zw );
	let wide = lentFrom( eye, dot( p, eye.ahead.xyz ) );
	var found = vec2f( 0 );
	// (four pixels ask each part of the directions: lent.wgsl `shareOf`)
	for ( var part = 0; part < 8; part ++ ) {

		var here = vec2f( 0 );
		var counts = LOST;
		for ( var k = 0; k < 4; k ++ ) {

			let q = vec2i( id.xy ) + vec2i( part % 4 - 3 + 4 * ( k % 2 ), part / 4 - 1 + 2 * ( k / 2 ) );
			if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( size ) ) ) { continue; }
			let there = textureLoad( shares, q, 0 ).x;
			if ( there == 0 || ( ( there ^ own ) & 1 ) == 1 ) { continue; }
			let w = lends( placeOf( vec2u( q ) ) - p, faces, wide );
			here += unpack2x16unorm( there ) * w;
			counts += w;

		}
		found += here / counts;

	}
	sum[ id.y * size.x + id.x ] += vec4f( textureLoad( told, id.xy, 0 ).rgb * min( found.x / max( found.y, 1e-5 ), 1 ), 0 );

}
