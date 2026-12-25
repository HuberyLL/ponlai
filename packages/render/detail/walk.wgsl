// needs: format.wgsl
// Which blocks a view needs: from the roots down, every place at the coarsest level it can be told by.
//
// One round takes every node that is waiting, all at once, and leaves the next round's. A group's error, seen from
// the eye, is asked of its whole ball, so that all blocks of a group answer alike, though none knows of the others:
// a block is drawn where what it was made into is too coarse and it is not itself.
//
// What stands behind something else is found in two goes (Haar and Aaltonen, GPU-Driven Rendering Pipelines, 2015). The
// first leaves out what the last picture had hidden, but keeps a list of it; once the rest is drawn, the second asks
// those again, against what is there now. So the last picture only says what is drawn first, never what is drawn.

struct Walk {
	planes: array<vec4f, 6>,     // the view's edges, their fourth number the distance; nothing is left out where they are 0, 0, 0, 1
	eye: vec4f,                  // w: how many pixels a metre is, a metre away
	limit: f32,                  // the error that may be seen, pixels
	near: f32,                   // nothing is nearer than this, metres
	queue: u32,                  // how much each list holds
	picks: u32,
	places: u32,
	go: u32,                     // 0: nothing is asked of what stands before it; 1, 2: the first and the second go
	begins: u32,                 // where this go's picks begin
	late: u32,                   // where the list begins of what waits for the second go, and how much it holds
	lates: u32,
	strays: f32,                 // how far anything may be from where it rests, metres
	flat_: f32,                  // an error no larger than this, metres, is never too large: half a pixel of a picture taken from afar
	deep: f32,                   // `farthest` was taken from afar, and a metre is this much of its depth; 0: from the eye's place
	past: mat4x4f,               // what the picture `farthest` was seen through
	wide: vec4f,                 // how wide and high that was, for one metre at one metre, and in pixels
}
const A_BLOCK = 0x80000000u;    // in the list of what waits: not a node but a block
struct Item { place: u32, node: u32 }
struct Counts {
	waiting: u32,                // in this round
	next: atomic<u32>,           // in the next
	picks: atomic<u32>,
	places: atomic<u32>,
	triangles: atomic<u32>,
	full: atomic<u32>,           // a list had no room: 1 the queue, 2 the picks, 4 the places, 16 what waits
	late: atomic<u32>,
}
@group( 0 ) @binding( 0 ) var<uniform> walk: Walk;
@group( 0 ) @binding( 1 ) var<storage, read> nodes: array<Node>;
@group( 0 ) @binding( 2 ) var<storage, read> blocks: array<Block>;
@group( 0 ) @binding( 3 ) var<storage, read> parts: array<Place>;
@group( 0 ) @binding( 4 ) var<storage, read_write> places: array<Place>;
@group( 0 ) @binding( 5 ) var<storage, read> waiting: array<Item>;
@group( 0 ) @binding( 6 ) var<storage, read_write> next: array<Item>;
@group( 0 ) @binding( 7 ) var<storage, read_write> picks: array<Pick>;      // of both goes, and behind them what waits
@group( 0 ) @binding( 8 ) var<storage, read_write> counts: Counts;
@group( 0 ) @binding( 9 ) var farthest: texture_2d<f32>;      // how deep the farthest of 2 x 2 pixels lies, and of 4 x 4, and so on; the nearer the larger

/** An error as the eye sees it, pixels, from the nearest place of the ball it holds for. */
fn seen( p: Place, size: f32, ball: vec4f, error: f32 ) -> f32 {

	if ( error * size <= walk.flat_ ) { return 0; }
	return error * size * walk.eye.w / max( distance( stands( p, ball.xyz ), walk.eye.xyz ) - ball.w * size - walk.strays, walk.near );

}

fn inView( middle: vec3f, rests: f32 ) -> bool {

	let reach = rests + walk.strays;
	for ( var k = 0u; k < 6; k ++ ) { if ( dot( walk.planes[ k ], vec4f( middle, 1 ) ) < - reach ) { return false; } }
	return true;

}

/** Whether all of a ball lies behind what `farthest` shows. */
fn behind( middle: vec3f, rests: f32 ) -> bool {

	let reach = rests + walk.strays;
	let c = walk.past * vec4f( middle, 1 );
	let r = reach * walk.wide.xy;
	let high = c.xy + r;
	let low = c.xy - r;
	var to = high;
	var at = low;
	var deep = c.z + reach * walk.deep;
	if ( walk.deep == 0 ) {

		if ( c.w - reach <= walk.near ) { return false; }
		to /= select( vec2f( c.w + reach ), vec2f( c.w - reach ), high > vec2f( 0 ) );
		at /= select( vec2f( c.w + reach ), vec2f( c.w - reach ), low < vec2f( 0 ) );
		deep = walk.near / ( c.w - reach );

	}
	// (a pixel more all round: from turn to turn the picture shifts by a part of one)
	let a = vec2f( at.x * 0.5 + 0.5, 0.5 - to.y * 0.5 ) * walk.wide.zw - 1;
	let b = vec2f( to.x * 0.5 + 0.5, 0.5 - at.y * 0.5 ) * walk.wide.zw + 1;
	if ( any( b < vec2f( 0 ) ) || any( a > walk.wide.zw ) ) { return false; }      // out of that picture: nothing is known
	let size = max( b.x - a.x, b.y - a.y );
	let level = min( u32( max( ceil( log2( size / 3 ) ) - 1, 0 ) ), textureNumLevels( farthest ) - 1 );
	let most = vec2i( textureDimensions( farthest, level ) ) - 1;
	let texel = exp2( f32( level + 1 ) );
	let first = clamp( vec2i( floor( a / texel ) ), vec2i( 0 ), most );
	let last = clamp( vec2i( floor( b / texel ) ), vec2i( 0 ), most );
	for ( var y = first.y; y <= last.y; y ++ ) { for ( var x = first.x; x <= last.x; x ++ ) {

		if ( textureLoad( farthest, vec2i( x, y ), level ).x < deep ) { return false; }

	} }
	return true;

}

fn waits( place: u32, node: u32 ) {

	let k = atomicAdd( &counts.next, 1 );
	if ( k < walk.queue ) { next[ k ] = Item( place, node ); } else { atomicOr( &counts.full, 1 ); }

}

/** Keeps for the second go what the first finds hidden; says whether it was. */
fn hides( place: u32, what: u32, middle: vec3f, reach: f32 ) -> bool {

	if ( walk.go == 0 || ! behind( middle, reach ) ) { return false; }
	if ( walk.go == 1 ) {

		let k = atomicAdd( &counts.late, 1 );
		if ( k < walk.lates ) { picks[ walk.late + k ] = Pick( place, what ); } else { atomicOr( &counts.full, 16 ); }

	}
	return true;

}

fn picked( place: u32, k: u32 ) {

	let at = atomicAdd( &counts.picks, 1 );
	if ( at < walk.picks ) {

		picks[ walk.begins + at ] = Pick( place, k );
		atomicAdd( &counts.triangles, blocks[ k ].count & 0xffff );

	} else { atomicOr( &counts.full, 2 ); }

}

/** What the first go found hidden is asked again. */
@compute @workgroup_size( 64 ) fn again( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= min( atomicLoad( &counts.late ), walk.lates ) ) { return; }
	let item = picks[ walk.late + id.x ];
	if ( item.block < A_BLOCK ) { waits( item.place, item.block ); return; }
	let k = item.block - A_BLOCK;
	let p = places[ item.place ];
	if ( ! behind( stands( p, blocks[ k ].tight.xyz ), blocks[ k ].tight.w * sizeOf( p ) ) ) { picked( item.place, k ); }

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= min( counts.waiting, walk.queue ) ) { return; }
	let item = waiting[ id.x ];
	let p = places[ item.place ];
	let n = nodes[ item.node ];
	let size = sizeOf( p );
	let middle = stands( p, n.ball.xyz );
	if ( seen( p, size, n.ball, n.error ) <= walk.limit || ! inView( middle, n.hold * size ) || hides( item.place, item.node, middle, n.hold * size ) ) { return; }
	let count = n.count & 0xffffff;
	switch n.count >> 24 {

		case NODES: { for ( var k = 0u; k < count; k ++ ) { waits( item.place, n.first + k ); } }
		case BLOCKS: {

			for ( var k = n.first; k < n.first + count; k ++ ) {

				let b = blocks[ k ];
				if ( seen( p, size, b.ball, b.error ) > walk.limit ) { continue; }
				let at = stands( p, b.tight.xyz );
				if ( inView( at, b.tight.w * size ) && ! hides( item.place, k | A_BLOCK, at, b.tight.w * size ) ) { picked( item.place, k ); }

			}

		}
		default: {

			for ( var k = n.first; k < n.first + count; k ++ ) {

				let q = parts[ k ];
				let at = atomicAdd( &counts.places, 1 );
				if ( at >= walk.places ) { atomicOr( &counts.full, 4 ); continue; }
				var o: Place;
				let shift = vec3f( q.a.w, q.b.w, q.c.w );
				let x = vec3f( q.a.x, q.b.x, q.c.x );
				let y = vec3f( q.a.y, q.b.y, q.c.y );
				let z = vec3f( q.a.z, q.b.z, q.c.z );
				o.a = vec4f( dot( p.a.xyz, x ), dot( p.a.xyz, y ), dot( p.a.xyz, z ), dot( p.a, vec4f( shift, 1 ) ) );
				o.b = vec4f( dot( p.b.xyz, x ), dot( p.b.xyz, y ), dot( p.b.xyz, z ), dot( p.b, vec4f( shift, 1 ) ) );
				o.c = vec4f( dot( p.c.xyz, x ), dot( p.c.xyz, y ), dot( p.c.xyz, z ), dot( p.c, vec4f( shift, 1 ) ) );
				o.node = q.node;
				o.reach = p.reach + q.reach * size;
				o.light = p.light * q.light;
				o.thing = p.thing;
				places[ at ] = o;
				waits( at, q.node );

			}

		}

	}

}
