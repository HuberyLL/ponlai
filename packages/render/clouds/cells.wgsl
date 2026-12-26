// cells.wgsl: keeps the cells of the nets up to date, some blocks of them in every frame. A visit looks at a place or two in every cell, each time
// at others, and what is known of the cell moves a little towards what it finds; so it tells too which grains have cloud.
//
// A cell needs many visits to be told by so few places, and weather does not wait for them. But all cells of a block together are told well by one:
// so what is known of them grows or shrinks at once with how much cloud the visit finds in the whole block, then a little slower with how much it
// finds in that eighth of it, and only where in it the cloud stands is left to the many. Even so, and with the light's own memory, what is seen of the
// light would be that of a second ago or two: so the clouds that stand in the cells are those of so much later.
//!use shape.wgsl
//!use bricks.wgsl
//!use brisk.wgsl
//!use rain.wgsl
//!use about.wgsl

@group( 0 ) @binding( 11 ) var<storage, read> todo: array<vec4u>;	// for each block: which it is and in which net; where its clouds begin in the list; how many, how many sheets in the bits from 16 on; how often it was visited since it came into the net
@group( 0 ) @binding( 12 ) var<storage, read_write> cells: array<u32>;		// what is known of every cell but for the rain, half floats, two in each
@group( 0 ) @binding( 24 ) var<storage, read_write> about_out: array<About>;
@group( 0 ) @binding( 26 ) var grams_out: texture_storage_3d<r16float, write>;
@group( 0 ) @binding( 28 ) var glow_out: texture_storage_3d<rgba16float, write>;
struct Frame {
	which: u32,
	blocks: u32,		// how many it looks after
	last: u32,			// the one after the last of those that get their shade ( shade.wgsl )
	first: u32,			// and the first of them
	ahead: vec2f,		// m that the nets' air will have come on by then
	more: vec2f,
};
@group( 0 ) @binding( 29 ) var<uniform> frame: Frame;

const SPELL = 8u;
const ROUND = vec2u( 8u, 24u );		// visits after which the same places come again; so many are a cell's mean. The second for cells that are wider than many a cloud
const COARSE = 150.0;				// m
const BY_BLOCK = 2.0;				// visits that tell how much cloud a whole block has, and an eighth of it
const BY_EIGHTH = 4.0;
const EXACT = 65536.0;
var<workgroup> bits: array<atomic<u32>, 2>;
var<workgroup> found: array<atomic<u32>, 8>;	// how much cloud all cells of each eighth have in what this visit sees, and how much they were known to have
var<workgroup> known: array<atomic<u32>, 8>;

// How much more cloud there is by now in some cells than was known.
fn grown( finds: f32, knew: f32, visits: f32 ) -> f32 { return select( 1.0, min( 1.0 + ( finds / max( knew, 1e-9 ) - 1.0 ) / visits, 2.0 ), knew > 0.0 ); }

// The mean of what stands at some places of a cell, `many` of them from the one with number n on. at: where it is kept.
fn cell_now( k: u32, c: vec3u, at: vec3u, n: u32, many: u32, parts: Parts ) -> f32 {

	let size = vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let fine = max( size.x, size.z ) / select( 2.0, 4.0, size.x > COARSE );
	let own = vec3f( hash3( at ) >> vec3u( 8u ) ) / 16777216.0;
	var sum = 0.0;

	for ( var i = n; i < n + many; i ++ ) {

		// ( places that fill the cell evenly: Roberts 2018 )
		let w = N[ k ].lo + vec3f( frame.ahead, 0.0 ) + ( vec3f( c ) + fract( own + f32( i ) * vec3f( 0.8191725134, 0.6710436067, 0.5497004779 ) ) ) * size;
		var s = - 9.0;
		for ( var j = 0u; j < parts.many; j ++ ) { s = merged( s, holds( clouds[ list[ parts.first + j ] ], w, fine ) ); }
		for ( var j = 0u; j < parts.sheets; j ++ ) { s = max( s, laid( sheets[ j ], w, fine ) ); }
		sum += max( s, 0.0 );

	}
	return sum / f32( many );

}

@compute @workgroup_size( 4, 8, 8 )
fn visit( @builtin( workgroup_id ) which: vec3u, @builtin( local_invocation_id ) l: vec3u, @builtin( local_invocation_index ) i: u32 ) {

	if ( which.x >= frame.blocks ) { return; }
	let b = todo[ which.x ];
	let k = ( b.x >> 24u ) & 7u;
	let block = vec3u( b.x & 0xffu, ( b.x >> 8u ) & 0xffu, ( b.x >> 16u ) & 0xffu );
	let place = stored( k, block );
	let c = block * BLOCK + vec3u( 2u * l.x, l.yz );
	let at = vec3u( place.xy * BLOCK, ( k * BLOCKS.z + place.z ) * BLOCK ) + vec3u( 2u * l.x, l.yz );
	let parts = Parts( b.y, b.z & 0xffffu, b.z >> 16u, 0u );
	let size = vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let far = size.x > COARSE;
	let round_ = select( ROUND.x, ROUND.y, far );
	let each = select( 1u, 2u, far );
	let was = ( ( at.z * ACROSS + at.y ) * ACROSS + at.x ) / 2u;
	let fresh = b.w == 0u;

	// a block that has just come in is looked at in all its places at once
	let n = select( ( b.w % round_ ) * each, 0u, fresh );
	let many = select( each, round_ * each, fresh );
	var now = vec2f( 0.0 );
	if ( parts.many + parts.sheets > 0u ) { now = vec2f( cell_now( k, c, at, n, many, parts ), cell_now( k, c + vec3u( 1u, 0u, 0u ), at + vec3u( 1u, 0u, 0u ), n, many, parts ) ); }
	var v = now;
	let eighth = l.x / 2u + 2u * ( l.y / 4u ) + 4u * ( l.z / 4u );
	let had = unpack2x16float( cells[ was ] );
	atomicAdd( &found[ eighth ], u32( EXACT * ( now.x + now.y ) ) );
	atomicAdd( &known[ eighth ], u32( EXACT * ( had.x + had.y ) ) );
	workgroupBarrier();
	if ( ! fresh ) {

		var finds = 0.0;
		var knew = 0.0;
		for ( var j = 0u; j < 8u; j ++ ) { finds += f32( atomicLoad( &found[ j ] ) ); knew += f32( atomicLoad( &known[ j ] ) ); }
		let by = grown( finds, knew, BY_BLOCK );
		v = mix( had * by * grown( f32( atomicLoad( &found[ eighth ] ) ), by * f32( atomicLoad( &known[ eighth ] ) ), BY_EIGHTH ), now, 1.0 / f32( round_ ) );
		// what is gone is gone at some time
		v = select( v, vec2f( 0.0 ), ( now <= vec2f( 0.0 ) ) & ( v < vec2f( 1e-5 ) ) );

	}
	cells[ was ] = pack2x16float( v );
	let grain = l.x + 4u * ( l.y / 2u ) + 16u * ( l.z / 2u );
	if ( any( now > vec2f( 0.0 ) ) ) { atomicOr( &bits[ grain >> 5u ], 1u << ( grain & 31u ) ); }
	if ( fresh && all( ( l.yz & vec2u( 1u ) ) == vec2u( 0u ) ) ) {

		textureStore( glow_out, at / 2u, vec4f( 0.0 ) );

	}

	for ( var j = 0u; j < 2u; j ++ ) { v[ j ] += rain_at( k, N[ k ].lo + ( vec3f( c + vec3u( j, 0u, 0u ) ) + 0.5 ) * size ); }
	textureStore( grams_out, at, vec4f( v.x, 0.0, 0.0, 0.0 ) );
	textureStore( grams_out, at + vec3u( 1u, 0u, 0u ), vec4f( v.y, 0.0, 0.0, 0.0 ) );

	workgroupBarrier();
	if ( i > 0u ) { return; }
	let own = block_at( k, place );
	let seen = vec2u( atomicLoad( &bits[ 0 ] ), atomicLoad( &bits[ 1 ] ) );
	var a = about_out[ own ];
	if ( fresh ) { a.since = frame.which; a.seen = seen; a.before = vec2u( 0u ); } else if ( b.w % SPELL == 0u ) { a.before = a.seen; a.seen = seen; } else { a.seen |= seen; }
	about_out[ own ] = a;

}
