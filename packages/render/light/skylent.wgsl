// needs: common.wgsl, faces.wgsl, lent.wgsl
// What the open sky adds to a picture: to each pixel what it would, nothing standing close by, over how much of that
// it and the pixels round it find with all their directions together (shade.wgsl).
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;
@group( 0 ) @binding( 10 ) var told: texture_2d<f32>;
@group( 0 ) @binding( 11 ) var shares: texture_2d<u32>;

/** A part of the directions that nobody near by asked counts little. */
const LOST = 0.03;

/** What a group of eight by eight pixels asks its neighbours, read once for all of them: where each lies, from the eye, and what it lends. */
const BESIDE = vec2i( 3, 1 );
const WINDOW = vec2i( 15, 11 );
const SEEN_ = u32( WINDOW.x * WINDOW.y );
struct Beside { at: vec3f, lent: u32 }
var<workgroup> window: array<Beside, SEEN_>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u, @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_id ) local: vec3u, @builtin( local_invocation_index ) index: u32 ) {

	let size = textureDimensions( depth );
	for ( var i = index; i < SEEN_; i += 64 ) {

		let q = vec2i( group.xy * 8 ) - BESIDE + vec2i( i32( i ) % WINDOW.x, i32( i ) / WINDOW.x );
		var there = Beside( vec3f( 0 ), 0 );
		if ( all( q >= vec2i( 0 ) ) && all( q < vec2i( size ) ) ) {

			there.lent = textureLoad( shares, q, 0 ).x;
			if ( there.lent != 0 ) { there.at = rayOf( eye, vec2u( q ) ) * ( eye.at.w / textureLoad( depth, q, 0 ) ); }

		}
		window[ i ] = there;

	}
	workgroupBarrier();
	if ( any( id.xy >= size ) ) { return; }
	let first = i32( local.x ) + i32( local.y ) * WINDOW.x;      // of the window's corner that this pixel looks at
	let middle = window[ first + BESIDE.x + BESIDE.y * WINDOW.x ];
	let own = middle.lent;
	if ( own == 0 ) { return; }
	let p = middle.at;
	let faces = flatAt( id.xy );
	let wide = lentFrom( eye, dot( p, eye.ahead.xyz ) );
	var found = vec2f( 0 );
	// (four pixels ask each part of the directions: lent.wgsl `shareOf`)
	for ( var part = 0; part < 8; part ++ ) {

		var here = vec2f( 0 );
		var counts = LOST;
		for ( var k = 0; k < 4; k ++ ) {

			let q = window[ first + part % 4 + 4 * ( k % 2 ) + ( part / 4 + 2 * ( k / 2 ) ) * WINDOW.x ];
			if ( q.lent == 0 || ( ( q.lent ^ own ) & 1 ) == 1 ) { continue; }
			let w = lends( q.at - p, faces, wide );
			here += unpack2x16unorm( q.lent ) * w;
			counts += w;

		}
		found += here / counts;

	}
	sum[ id.y * size.x + id.x ] += vec4f( textureLoad( told, id.xy, 0 ).rgb * min( found.x / max( found.y, 1e-5 ), 1 ), 0 );

}
