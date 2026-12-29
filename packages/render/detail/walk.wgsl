// needs: format.wgsl, and where things are carried to that move (strayed.wgsl, or how corners move and carried.wgsl)
// Which blocks a view needs: from the roots down, every place at the coarsest level it can be told by.
//
// One round takes every node that is waiting, all at once, and leaves the next round's. A group's error, seen from
// the eye, is asked of its whole ball, so that all blocks of a group answer alike, though none knows of the others:
// a block is drawn where what it was made into is too coarse and it is not itself.
//
// What stands behind something else is found in two goes (Haar and Aaltonen, GPU-Driven Rendering Pipelines, 2015). The
// first leaves out what the last picture had hidden, but keeps a list of it; once the rest is drawn, the second asks
// those again, against what is there now. So the last picture only says what is drawn first, never what is drawn.

struct View {
	planes: array<vec4f, 6>,     // the view's edges, their fourth number the distance; nothing is left out where they are 0, 0, 0, 1
	eye: vec4f,                  // w: how many pixels a metre is, a metre away
	limit: f32,                  // the error that may be seen, pixels
	near: f32,                   // nothing is nearer than this, metres
	flat_: f32,                  // an error no larger than this, metres, is never too large: half a pixel of a picture taken from afar
	deep: f32,                   // `farthest` was taken from afar, and a metre is this much of its depth; 0: from the eye's place
	past: mat4x4f,               // what the picture `farthest` was seen through
	wide: vec4f,                 // how wide and high that was, for one metre at one metre, and in pixels
	layer: u32,                  // of `farthest`
	gap: f32,                    // how wide a texel of `beneath` is, metres; 0: it says nothing
	corner: vec2f,               // and where its first begins, along x and z
	sorts: u32,                  // 1: blocks go through raster.wgsl, but for those right before the eye
}
/** Several views are walked at once: a round of one takes as long as a round of all. */
const VIEWS = 16;
struct Walk {
	queue: u32,                  // how much each list holds; the picks: for each view
	picks: u32,
	places: u32,
	lates: u32,
	late: u32,                   // where the list begins of what waits for the second go
	begins: u32,                 // where this go's picks begin
	go: u32,                     // 0: nothing is asked of what stands before it; 1, 2: the first and the second go
	strays: f32,                 // how far anything may be from where it rests, metres, for how fine it is asked; where it is, `carried` tells
	views: array<View, VIEWS>,
}
// (which node is waiting, or which block, and in the bits above for which view)
const VIEW_AT = 27u;
const NUMBER = 0x7ffffffu;
const A_BLOCK = 0x80000000u;    // in the list of what waits: not a node but a block
struct Item { place: u32, what: u32 }
struct Counts {
	waiting: u32,                // in this round
	next: atomic<u32>,           // in the next
	places: atomic<u32>,
	full: atomic<u32>,           // a list had no room: 1 the queue, 2 the picks, 4 the places, 16 what waits
	late: atomic<u32>,
	most: u32,                   // the most picks of one view in one go (rounds.wgsl)
	each: u32,                   // how many there is room for
	spare: u32,
	picks: array<array<atomic<u32>, 2>, VIEWS>,
	triangles: array<atomic<u32>, VIEWS>,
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
@group( 0 ) @binding( 10 ) var beneath: texture_2d<f32>;           // up to which height things are seen over each square of the ground, and over every 2 x 2 of them, and so on
@group( 0 ) @binding( 11 ) var<storage, read> nodeSways: array<vec2f>;     // the least and the most that anything under a node is bent by, or in a block, in its own part ( Detail.ts `swaysOf` )
@group( 0 ) @binding( 12 ) var<storage, read> blockSways: array<vec2f>;
@group( 0 ) @binding( 9 ) var farthest: texture_2d_array<f32>;      // how deep the farthest of 2 x 2 pixels lies, and of 4 x 4, and so on; the nearer the larger

/** Whether the eye stands inside the ball that holds all of the thing whose place this is. */
fn within( v: u32, p: Place, size: f32 ) -> bool {

	let all = nodes[ p.node ];
	return distance( stands( p, all.ball.xyz ), walk.views[ v ].eye.xyz ) < all.hold * size + walk.strays;

}

/** The error that may be seen in what stands there, pixels: more where next to nothing of it shows ( heed.wgsl ). */
fn limitOf( v: u32, p: Place ) -> f32 { return walk.views[ v ].limit * exp2( f32( ( p.thing >> 20 ) & 15 ) / 7.5 ); }

/** An error as the eye sees it, pixels, from the nearest place of the ball it holds for. */
fn seen( v: u32, p: Place, size: f32, ball: vec4f, error: f32 ) -> f32 {

	let view = &walk.views[ v ];
	// ( a picture taken from afar is taken from outside of everything )
	if ( abs( error ) * size <= view.flat_ ) { return 0; }
	if ( error < 0 && within( v, p, size ) ) { return 1e20; }
	return abs( error ) * size * view.eye.w / max( distance( stands( p, ball.xyz ), view.eye.xyz ) - ball.w * size - walk.strays, view.near );

}

/** Whether all of a ball lies higher than anything is seen there. */
fn over( v: u32, middle: vec3f, reach: f32 ) -> bool {

	let view = &walk.views[ v ];
	if ( view.gap == 0 ) { return false; }
	let level = u32( clamp( ceil( log2( 2 * reach / view.gap ) ), 0, f32( textureNumLevels( beneath ) - 1 ) ) );
	let texel = view.gap * exp2( f32( level ) );
	// (the last texel of a level takes what is left over at its edge: beyond it the last one is asked)
	let last = vec2i( textureDimensions( beneath, level ) ) - 1;
	let a = clamp( vec2i( floor( ( middle.xz - reach - view.corner ) / texel ) ), vec2i( 0 ), last );
	let b = clamp( vec2i( floor( ( middle.xz + reach - view.corner ) / texel ) ), vec2i( 0 ), last );
	for ( var y = a.y; y <= b.y; y ++ ) { for ( var x = a.x; x <= b.x; x ++ ) {

		if ( middle.y - reach <= textureLoad( beneath, vec2i( x, y ), level ).x ) { return false; }

	} }
	return true;

}

/** The ball that holds what rests in one, wherever that is now. */
fn ballOf( p: Place, size: f32, at: vec3f, rests: f32, sways: vec2f ) -> vec4f { return carried( stands( p, at ), rests * size, sways * size + p.reach ); }

fn inView( v: u32, middle: vec3f, reach: f32 ) -> bool {

	let view = &walk.views[ v ];
	for ( var k = 0u; k < 6; k ++ ) { if ( dot( view.planes[ k ], vec4f( middle, 1 ) ) < - reach ) { return false; } }
	return ! over( v, middle, reach );

}

/** Whether all of a ball lies behind what `farthest` shows. */
fn behind( v: u32, middle: vec3f, reach: f32 ) -> bool {

	let view = &walk.views[ v ];
	let c = view.past * vec4f( middle, 1 );
	let r = reach * view.wide.xy;
	let high = c.xy + r;
	let low = c.xy - r;
	var to = high;
	var at = low;
	var deep = c.z + reach * view.deep;
	if ( view.deep == 0 ) {

		if ( c.w - reach <= view.near ) { return false; }
		to /= select( vec2f( c.w + reach ), vec2f( c.w - reach ), high > vec2f( 0 ) );
		at /= select( vec2f( c.w + reach ), vec2f( c.w - reach ), low < vec2f( 0 ) );
		deep = view.near / ( c.w - reach );

	}
	// (a pixel more all round: from turn to turn the picture shifts by a part of one)
	let a = vec2f( at.x * 0.5 + 0.5, 0.5 - to.y * 0.5 ) * view.wide.zw - 1;
	let b = vec2f( to.x * 0.5 + 0.5, 0.5 - at.y * 0.5 ) * view.wide.zw + 1;
	if ( any( b < vec2f( 0 ) ) || any( a > view.wide.zw ) ) { return false; }      // out of that picture: nothing is known
	let size = max( b.x - a.x, b.y - a.y );
	let level = min( u32( max( ceil( log2( size / 3 ) ) - 1, 0 ) ), textureNumLevels( farthest ) - 1 );
	let most = vec2i( textureDimensions( farthest, level ) ) - 1;
	let texel = exp2( f32( level + 1 ) );
	let first = clamp( vec2i( floor( a / texel ) ), vec2i( 0 ), most );
	let last = clamp( vec2i( floor( b / texel ) ), vec2i( 0 ), most );
	for ( var y = first.y; y <= last.y; y ++ ) { for ( var x = first.x; x <= last.x; x ++ ) {

		if ( textureLoad( farthest, vec2i( x, y ), view.layer, level ).x < deep ) { return false; }

	} }
	return true;

}

fn waits( place: u32, what: u32 ) {

	let k = atomicAdd( &counts.next, 1 );
	if ( k < walk.queue ) { next[ k ] = Item( place, what ); } else { atomicOr( &counts.full, 1 ); }

}

/** Keeps for the second go what the first finds hidden; says whether it was. */
fn hides( v: u32, place: u32, what: u32, middle: vec3f, reach: f32 ) -> bool {

	if ( walk.go == 0 || ! behind( v, middle, reach ) ) { return false; }
	if ( walk.go == 1 ) {

		let k = atomicAdd( &counts.late, 1 );
		if ( k < walk.lates ) { picks[ walk.late + k ] = Pick( place, what ); } else { atomicOr( &counts.full, 16 ); }

	}
	return true;

}

/** Whether it is so near that a corner may lie behind the eye: such a block is all the card's. */
fn close( v: u32, middle: vec3f, reach: f32 ) -> bool {

	let view = &walk.views[ v ];
	return view.flat_ == 0 && distance( middle, view.eye.xyz ) - reach < 4 * view.near;

}

fn picked( v: u32, place: u32, k: u32, middle: vec3f, reach: f32 ) {

	// (a view's list is filled from both ends: those with few triangles from the front, the others from the back; or those for raster.wgsl, and the card's)
	let triangles = trianglesIn( blocks[ k ] );
	let full = select( 0u, 1u, select( triangles > FEW_TRIANGLES, close( v, middle, reach ), walk.views[ v ].sorts == 1 ) );
	let at = atomicAdd( &counts.picks[ v ][ full ], 1 );
	if ( at + atomicLoad( &counts.picks[ v ][ 1 - full ] ) < walk.picks ) {

		picks[ walk.begins + v * walk.picks + select( at, walk.picks - 1 - at, full == 1 ) ] = Pick( place, k );
		atomicAdd( &counts.triangles[ v ], triangles );

	} else { atomicOr( &counts.full, 2 ); }

}

/** What the first go found hidden is asked again. */
@compute @workgroup_size( 64 ) fn again( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= min( atomicLoad( &counts.late ), walk.lates ) ) { return; }
	let item = picks[ walk.late + id.x ];
	if ( item.block < A_BLOCK ) { waits( item.place, item.block ); return; }
	let k = item.block & NUMBER;
	let v = ( item.block & ~ A_BLOCK ) >> VIEW_AT;
	let p = places[ item.place ];
	let tight = blocks[ k ].tight;
	let ball = ballOf( p, sizeOf( p ), tight.xyz, tight.w, blockSways[ k ] );
	if ( ! behind( v, ball.xyz, ball.w ) ) { picked( v, item.place, k, ball.xyz, ball.w ); }

}

/** Whether a node has to be gone into: what it was made into is too coarse, it is in the picture, and nothing stands before it. */
fn opens( v: u32, place: u32, p: Place, size: f32, what: u32, n: Node ) -> bool {

	if ( seen( v, p, size, n.ball, n.error ) <= limitOf( v, p ) ) { return false; }
	let ball = ballOf( p, size, n.ball.xyz, n.hold, nodeSways[ what & NUMBER ] );
	return inView( v, ball.xyz, ball.w ) && ! hides( v, place, what, ball.xyz, ball.w );

}

/** The same but for what stands before it. */
fn matters( v: u32, p: Place, size: f32, node: u32 ) -> bool {

	let n = nodes[ node ];
	if ( seen( v, p, size, n.ball, n.error ) <= limitOf( v, p ) ) { return false; }
	let ball = ballOf( p, size, n.ball.xyz, n.hold, nodeSways[ node ] );
	return inView( v, ball.xyz, ball.w );

}

/** What lies under a node that holds no other nodes: its blocks are picked, its parts put in their places and asked next. */
fn takes( v: u32, place: u32, p: Place, size: f32, mine: u32, n: Node ) {

	let count = n.count & 0xffffff;
	if ( n.count >> 24 == BLOCKS ) {

		for ( var k = n.first; k < n.first + count; k ++ ) {

			let b = blocks[ k ];
			if ( seen( v, p, size, b.ball, b.error ) > limitOf( v, p ) ) { continue; }
			let ball = ballOf( p, size, b.tight.xyz, b.tight.w, blockSways[ k ] );
			if ( inView( v, ball.xyz, ball.w ) && ! hides( v, place, A_BLOCK | mine | k, ball.xyz, ball.w ) ) { picked( v, place, k, ball.xyz, ball.w ); }

		}

		return;

	}
	for ( var k = n.first; k < n.first + count; k ++ ) {

		let q = parts[ k ];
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
		// (a tree has thousands of twigs, and most need no place of their own: asked now, they cost no room and no turn)
		if ( ! matters( v, o, size * sizeOf( q ), q.node ) ) { continue; }
		let at = atomicAdd( &counts.places, 1 );
		if ( at >= walk.places ) { atomicOr( &counts.full, 4 ); continue; }
		places[ at ] = o;
		waits( at, mine | q.node );

	}


}

/** Two levels a round: a round costs much even when little waits. */
@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= min( counts.waiting, walk.queue ) ) { return; }
	let item = waiting[ id.x ];
	let p = places[ item.place ];
	let v = item.what >> VIEW_AT;
	let mine = item.what & ~ NUMBER;
	let n = nodes[ item.what & NUMBER ];
	let size = sizeOf( p );
	if ( ! opens( v, item.place, p, size, item.what, n ) ) { return; }
	if ( n.count >> 24 != NODES ) { takes( v, item.place, p, size, mine, n ); return; }
	for ( var c = n.first; c < n.first + ( n.count & 0xffffff ); c ++ ) {

		let m = nodes[ c ];
		if ( ! opens( v, item.place, p, size, mine | c, m ) ) { continue; }
		if ( m.count >> 24 != NODES ) { takes( v, item.place, p, size, mine, m ); continue; }
		for ( var k = 0u; k < ( m.count & 0xffffff ); k ++ ) { waits( item.place, mine | ( m.first + k ) ); }

	}

}
