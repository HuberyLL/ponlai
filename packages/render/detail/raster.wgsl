// needs: format.wgsl, how corners move (still.wgsl), corners.wgsl, and what keeps the nearest at each pixel (nearest.wgsl, deepest.wgsl)
// Goes through the triangles of the picked blocks before the card does. Most of what grows is in triangles smaller than a pixel:
// those that face away, lie out of the picture or between the middles of pixels are seen in none, and end here ( Wihlidal,
// Optimizing the Graphics Pipeline with Compute, 2016 ). What is left and covers a few pixels is drawn here, at once, for the
// card sets each up as if it were large ( Karis, Nanite, 2021 ). The rest, large or long, is written down for the card (large.wgsl).
//
// A block is one group: first all its corners are put in the picture, each once, then each triangle has a look at its three.
// Corners lie on 1/256 of a pixel and edges belong to the triangle on their one side, as the card has it, so that no pixel
// between two is lost.
@group( 0 ) @binding( 8 ) var<storage, read> many: array<u32>;        // rounds.wgsl: how many blocks, at AT
override AT = 0u;
override HAND = 16;           // the most pixels a triangle's frame may hold that is drawn here: all of a group wait for the longest
@group( 0 ) @binding( 9 ) var<storage, read_write> large: array<u32>;
@group( 0 ) @binding( 10 ) var<storage, read_write> draws: array<atomic<u32>, 4>;      // of the draw of those: how many corners, one
override SLOPE = 0.0;        // so many times as deep as a pixel's step a surface lies behind where it is, for one that throws a shadow

var<workgroup> spots: array<vec2i, 256>;
var<workgroup> deeps: array<f32, 256>;

fn across( a: vec2i, b: vec2i ) -> i32 { return a.x * b.y - a.y * b.x; }

@compute @workgroup_size( 128 ) fn main( @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_index ) k: u32 ) {

	let n = group.x + group.y * 65535;
	let there = n < many[ AT ];
	let pick = look.begins.x + select( 0u, n, there );
	let at = picks[ pick ];
	let b = blocks[ at.block ];
	let p = places[ at.place ];
	let size = vec2i( vec2u( look.begins.w & 0xffff, look.begins.w >> 16 ) );
	if ( there ) {

		for ( var c = k; c < min( b.count >> 16, 256u ); c += 128 ) {

			let q = look.toClip * vec4f( cornerAt( p, b, c ), 1 );
			spots[ c ] = vec2i( round( ( vec2f( q.x, -q.y ) / q.w * 0.5 + 0.5 ) * vec2f( size ) * 256 ) );
			deeps[ c ] = q.z / q.w;

		}

	}
	workgroupBarrier();
	if ( ! there || k >= ( b.count & 0xffff ) ) { return; }
	let tri = triangles[ b.triangle + k ];
	var i = vec3u( tri & 255, ( tri >> 8 ) & 255, ( tri >> 16 ) & 255 );
	let u = spots[ i.y ] - spots[ i.x ];
	let v = spots[ i.z ] - spots[ i.x ];
	// ( whole numbers are exact, and hold what is no longer than 64 pixels )
	let long = any( max( abs( u ), abs( v ) ) > vec2i( 16384 ) );
	let area = select( f32( across( u, v ) ), f32( u.x ) * f32( v.y ) - f32( u.y ) * f32( v.x ), long );
	// ( the picture's rows go down: what faces the eye turns the other way round; of a sheet both sides are seen )
	if ( area == 0 || ( area > 0 && sheets[ tri >> 24 ] == 0 ) ) { return; }
	if ( area < 0 ) { i = i.xzy; }
	let a = spots[ i.x ];
	let e = spots[ i.y ];
	let f = spots[ i.z ];
	let low = max( ( min( a, min( e, f ) ) + 127 ) >> vec2u( 8 ), vec2i( 0 ) );
	let high = min( ( max( a, max( e, f ) ) - 128 ) >> vec2u( 8 ), size - 1 );
	if ( any( low > high ) || gone( p, b, at.block, k, tri >> 24 ) ) { return; }
	let id = pick * MOST_TRIANGLES + k;
	let frame_ = high - low + 1;
	if ( long || frame_.x * frame_.y > HAND ) {

		let to = atomicAdd( &draws[ 0 ], 3 ) / 3;
		if ( to < arrayLength( &large ) ) { large[ to ] = id; }
		return;

	}
	let one = 1 / abs( area );
	let start = low * 256 + 128;
	// how far a pixel's middle lies on the inner side of each edge; those on an edge belong to the one below or right of it
	let edges = array<vec2i, 3>( f - e, a - f, e - a );
	var at_ = vec3i( across( edges[ 0 ], start - e ), across( edges[ 1 ], start - f ), across( edges[ 2 ], start - a ) );
	let over = vec3i( owns( edges[ 0 ] ), owns( edges[ 1 ] ), owns( edges[ 2 ] ) );
	let right = -256 * vec3i( edges[ 0 ].y, edges[ 1 ].y, edges[ 2 ].y );
	let down = 256 * vec3i( edges[ 0 ].x, edges[ 1 ].x, edges[ 2 ].x );
	let deep = vec3f( deeps[ i.x ], deeps[ i.y ], deeps[ i.z ] );
	let steps = vec2f( dot( vec3f( right ) * one, deep ), dot( vec3f( down ) * one, deep ) );
	let behind = SLOPE * max( abs( steps.x ), abs( steps.y ) );
	for ( var y = low.y; y <= high.y; y ++ ) {

		var inside = at_;
		for ( var x = low.x; x <= high.x; x ++ ) {

			if ( all( inside + over >= vec3i( 0 ) ) ) { keep( u32( y * size.x + x ), dot( vec3f( inside ) * one, deep ) - behind, id ); }
			inside += right;

		}
		at_ += down;

	}

}
fn owns( e: vec2i ) -> i32 { return select( -1, 0, e.y < 0 || ( e.y == 0 && e.x > 0 ) ); }
