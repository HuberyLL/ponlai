// bake.wgsl: works out the bricks that looks ask for ( stock.wgsl ), one workgroup for each: which clouds come near it, then all of its cells.
//!use shape.wgsl
//!use bricks.wgsl
//!use nets.wgsl
//!use brisk.wgsl
//!use stock.wgsl

@group( 0 ) @binding( 23 ) var grams: texture_3d<f32>;
@group( 0 ) @binding( 36 ) var<uniform> B: vec4u;					// from where on the old bricks are done this time, and from where on free places are taken; z: how many are done, but for the first ones, of which there may be more ( Stock.ts )
@group( 0 ) @binding( 37 ) var stock_out: texture_storage_3d<rg8unorm, write>;
@group( 0 ) @binding( 38 ) var<storage, read_write> table_out: array<vec2u>;
@group( 0 ) @binding( 39 ) var<storage, read_write> free: array<atomic<u32>>;	// keep.wgsl
@group( 0 ) @binding( 42 ) var<storage, read> asks: array<u32>;		// asks.wgsl

const LISTS = array<u32, 4>( 16u, 16400u, 49168u, 12304u );
const MOST = 64u;				// clouds that may come near a brick
const SIDES = 6u;				// places each way at which a brick asks whether a cloud does
var<workgroup> maybe: array<u32, MOST>;
var<workgroup> many: u32;
var<workgroup> near: array<atomic<u32>, 2>;
var<workgroup> found: array<u32, MOST>;
var<workgroup> count: u32;
var<workgroup> full_parts: array<atomic<u32>, 2>;
var<private> cells: array<u32, 64>;			// the two numbers of every cell that is this one's to do, half floats
var<workgroup> slot: u32;
var<workgroup> whole: array<u32, 2048>;		// all of its cells as they are kept, two in every number

// ( both of one number are the same one's to do: four cells apart )
fn at_whole( c: vec3u ) -> vec2u { return vec2u( ( c.x & 3u ) + 4u * ( c.x >> 3u ) + 8u * c.y + 128u * c.z, 16u * ( ( c.x >> 2u ) & 1u ) ); }
fn put_cell( c: vec3u, v: vec2f ) {

	let i = at_whole( c );
	whole[ i.x ] = ( whole[ i.x ] & ( 0xffff0000u >> i.y ) ) | ( ( pack4x8unorm( vec4f( v, 0.0, 0.0 ) ) & 0xffffu ) << i.y );

}
fn put_there( c: vec3u ) -> vec2f {

	let i = at_whole( c );
	return unpack4x8unorm( whole[ i.x ] >> i.y ).xy;

}

// A look between cells takes the mean of those about it, and so has the finest of a cloud duller than it is: a twelfth of how it bends from cell to
// cell is gone, and small clouds with it, up to a tenth of them. So what is kept is keener by as much, and by a little more for what is only a cell
// or two across. Where a brick ends the next one has the same cells, and both leave out the way that neither knows.
const KEENER = 1.3 / 12.0;
fn keener( c: vec3u ) -> vec2f {

	let own = put_there( c );
	var bends = 0.0;
	if ( c.x > 0u && c.x < 15u ) { bends += put_there( c - vec3u( 1u, 0u, 0u ) ).x + put_there( c + vec3u( 1u, 0u, 0u ) ).x - 2.0 * own.x; }
	if ( c.y > 0u && c.y < 15u ) { bends += put_there( c - vec3u( 0u, 1u, 0u ) ).x + put_there( c + vec3u( 0u, 1u, 0u ) ).x - 2.0 * own.x; }
	if ( c.z > 0u && c.z < 15u ) { bends += put_there( c - vec3u( 0u, 0u, 1u ) ).x + put_there( c + vec3u( 0u, 0u, 1u ) ).x - 2.0 * own.x; }
	return vec2f( own.x - KEENER * bends, own.y );

}

// Four by four by four cells side by side for every 64 numbers.
fn cell_of_brick( q: u32 ) -> vec3u { return vec3u( ( q >> 6u ) & 3u, ( q >> 8u ) & 3u, q >> 10u ) * 4u + vec3u( q & 3u, ( q >> 2u ) & 3u, ( q >> 4u ) & 3u ); }

// Whether a cloud brings anything to a place, before anything is done to its edge.
fn nears( c: Cloud, w: vec3f, cell: f32 ) -> bool {

	var q = w - c.at;
	q = vec3f( ( c.turn.x * q.x + c.turn.y * q.y ) * c.flip / c.wide, ( c.turn.x * q.y - c.turn.y * q.x ) / c.wide, q.z / c.tall );
	let p = pages[ c.page ];
	let size = vec3f( p.n ) * vec3f( p.cell, p.cell, p.tall );
	let room = 0.4 * c.eddy * c.rough + 2.0 * p.cell;
	if ( any( q < p.lo - room ) || any( q > p.lo + size + room ) ) { return false; }
	let along = vec3f( mix( 1.0, 0.2, smoothstep( ICE.x, ICE.y, w.z ) ), 1.0, 1.0 );
	let r = q + stirred( q * along + vec3f( 0.37, 0.71, 0.13 ) * c.seed * c.eddy - vec3f( 0.0, 0.0, c.rise ), c.eddy, cell, c.rough ).xyz * c.rough;
	return max( leaf( c.page, r ), leaf( c.next, r ) ) + c.wet + c.torn >= BARE;

}

// The n-th of the bricks asked for: first those without which a look knows nothing, then the others that are missing, then the old ones; none beyond.
fn brick_of( n_: u32 ) -> u32 {

	let first = min( asks[ 3 ], LISTS[ 1 ] - LISTS[ 3 ] );
	if ( n_ < first ) { return asks[ LISTS[ 3 ] + n_ ]; }
	if ( n_ >= B.z ) { return 0xffffffffu; }
	let n = n_ - first;
	let missing = min( asks[ 0 ], LISTS[ 3 ] - LISTS[ 0 ] );
	if ( n < missing ) { return asks[ LISTS[ 0 ] + n ]; }
	let old = min( asks[ 1 ], LISTS[ 2 ] - LISTS[ 1 ] );
	if ( n - missing >= old ) { return 0xffffffffu; }
	return asks[ LISTS[ 1 ] + ( B.x + n - missing ) % old ];

}

@compute @workgroup_size( 64 )
fn bake( @builtin( workgroup_id ) which: vec3u, @builtin( local_invocation_index ) l: u32 ) {

	let i = brick_of( which.x );
	if ( i == 0xffffffffu ) { return; }
	var s = SHELVES * KINDS - 1u;
	while ( S.shelves[ s ].first > i ) { s --; }
	let shelf = S.shelves[ s ];
	let kind = s / SHELVES;
	let at = i - shelf.first;
	let side = shelf.wide - 1u;
	let place = vec3u( at & side, ( at / shelf.wide ) & side, at / ( shelf.wide * shelf.wide ) );
	let along = vec2i( ( place.xy - vec2u( shelf.corner ) ) & vec2u( side ) );		// from the shelf's first brick
	let cell = shelf.size / FILLED;
	let lo = shelf.lo + vec3f( vec2f( along ), f32( place.z ) ) * shelf.size;
	let hi = lo + shelf.size;
	let sees = cell * S.sees[ kind ];		// m, below which nothing shows

	// the clouds of the blocks that it touches, each once
	var k = 0u;
	while ( k < NETS - 1u && ( any( cells_in( k, lo ) < vec3f( 0.0 ) ) || any( cells_in( k, hi ) > vec3f( f32( ACROSS ), f32( ACROSS ), f32( HIGH ) ) ) ) ) { k ++; }
	let from_ = vec3u( clamp( floor( cells_in( k, lo ) / f32( BLOCK ) ), vec3f( 0.0 ), vec3f( BLOCKS ) - 1.0 ) );
	let to = vec3u( clamp( floor( ( cells_in( k, hi ) - 1e-3 ) / f32( BLOCK ) ), vec3f( 0.0 ), vec3f( BLOCKS ) - 1.0 ) );
	var over = 0u;
	for ( var z = from_.z; z <= to.z; z ++ ) { for ( var y = from_.y; y <= to.y; y ++ ) { for ( var x = from_.x; x <= to.x; x ++ ) { over = max( over, ( list[ 2u * block_at( k, vec3u( x, y, z ) ) + 1u ] >> 16u ) & 0xffu ); } } }
	// the sheets that go with this kind of air
	var first = 0u;
	for ( var j = 0u; j < kind; j ++ ) { first += S.parts[ j ]; }
	over = select( 0u, S.parts[ kind ], over > 0u );

	if ( l == 0u && kind == 0u ) {

		var m = 0u;
		for ( var z = from_.z; z <= to.z; z ++ ) { for ( var y = from_.y; y <= to.y; y ++ ) { for ( var x = from_.x; x <= to.x; x ++ ) {

			let head = 2u * block_at( k, vec3u( x, y, z ) );
			let of_ = list[ head + 1u ] & 0xffffu;
			for ( var j = 0u; j < of_; j ++ ) {

				let one = list[ list[ head ] + j ];
				var there = false;
				for ( var p = 0u; p < m && ! there; p ++ ) { there = maybe[ p ] == one; }
				if ( ! there && m < MOST ) { maybe[ m ] = one; m ++; }

			}

		} } }
		many = m;

	}

	let all_ = workgroupUniformLoad( &many );
	for ( var p = l; p < SIDES * SIDES * SIDES; p += 64u ) {

		let w = lo + vec3f( vec3u( p % SIDES, ( p / SIDES ) % SIDES, p / ( SIDES * SIDES ) ) ) * ( hi - lo ) / f32( SIDES - 1u );
		for ( var j = 0u; j < all_; j ++ ) {

			if ( ( atomicLoad( &near[ j / 32u ] ) & ( 1u << ( j % 32u ) ) ) > 0u ) { continue; }
			if ( nears( clouds[ maybe[ j ] ], w, 3.0 * cell ) ) { atomicOr( &near[ j / 32u ], 1u << ( j % 32u ) ); }

		}

	}
	workgroupBarrier();
	if ( l == 0u ) {

		var m = 0u;
		for ( var j = 0u; j < all_; j ++ ) { if ( ( atomicLoad( &near[ j / 32u ] ) & ( 1u << ( j % 32u ) ) ) > 0u ) { found[ m ] = maybe[ j ]; m ++; } }
		count = m;

	}

	let here = workgroupUniformLoad( &count );
	if ( here + over > 0u ) {

		// cloud by cloud, so that what is written of it is read once and not for every cell
		for ( var q = l; q < 4096u; q += 64u ) { cells[ q >> 6u ] = pack2x16float( vec2f( - 9.0, 1.0 ) ); }
		for ( var j = 0u; j < here; j ++ ) {

			let c = clouds[ found[ j ] ];
			let p = pages[ c.page ];
			let o = pages[ c.next ];
			for ( var q = l; q < 4096u; q += 64u ) { cells[ q >> 6u ] = pack2x16float( both( unpack2x16float( cells[ q >> 6u ] ), holds_by( c, p, o, lo + vec3f( cell_of_brick( q ) ) * cell, sees ) * vec2f( p.gain, 1.0 / p.gain ), p.gain ) ); }

		}
		for ( var j = first; j < first + over; j ++ ) {

			let gain = pages[ sheets[ j ].page ].gain;
			for ( var q = l; q < 4096u; q += 64u ) {

				let v = layer( sheets[ j ], lo + vec3f( cell_of_brick( q ) ) * cell, sees );
				let x = max( v, SURE / gain );
				let y = vec2f( v * gain, rimmed( x, sheets[ j ].crisp, sheets[ j ].steep ) * sheets[ j ].faint / x / gain );
				let was = unpack2x16float( cells[ q >> 6u ] );
				cells[ q >> 6u ] = pack2x16float( select( was, y, full( y ) > full( was ) ) );

			}

		}
		for ( var q = l; q < 4096u; q += 64u ) {

			let v = unpack2x16float( cells[ q >> 6u ] );
			put_cell( cell_of_brick( q ), kept( v ) );

		}

	}
	workgroupBarrier();
	if ( here + over > 0u ) {

		var bits = vec2u( 0u );
		for ( var q = l; q < 4096u; q += 64u ) {

			let c = cell_of_brick( q );
			var v = keener( c );
			if ( v.x * RANGE + LEAST > 0.0 ) {

				// what the nets missed has no light in them either, and would be a black speck
				let w = lo + vec3f( c ) * cell;
				let g = net_of( w );
				if ( g < NETS && in_net( grams, min( g, NETS - 1u ), w ).x <= 0.0 ) { v.x = ( - 0.02 - LEAST ) / RANGE; } else { bits |= touched( c ); }

			}
			cells[ q >> 6u ] = pack4x8unorm( vec4f( v, 0.0, 0.0 ) );

		}
		if ( bits.x > 0u ) { atomicOr( &full_parts[ 0 ], bits.x ); }
		if ( bits.y > 0u ) { atomicOr( &full_parts[ 1 ], bits.y ); }

	}
	workgroupBarrier();
	if ( l == 0u ) { slot = given( i, tag_of( shelf.corner + along, shelf.wide ), vec2u( atomicLoad( &full_parts[ 0 ] ), atomicLoad( &full_parts[ 1 ] ) ) ); }
	let to_ = workgroupUniformLoad( &slot );
	if ( to_ < 2u ) { return; }
	let corner = corner_of( to_ - 2u );
	for ( var q = l; q < 4096u; q += 64u ) { textureStore( stock_out, corner + cell_of_brick( q ), unpack4x8unorm( cells[ q >> 6u ] ) ); }

}

// The parts of a brick that a cell belongs to: a look between cells takes the next one in too.
fn touched( c: vec3u ) -> vec2u {

	let own = c / 4u;
	let low = select( own, own - 1u, ( ( c & vec3u( 3u ) ) == vec3u( 0u ) ) & ( c > vec3u( 0u ) ) );
	var bits = vec2u( 0u );
	for ( var z = low.z; z <= own.z; z ++ ) { for ( var y = low.y; y <= own.y; y ++ ) { for ( var x = low.x; x <= own.x; x ++ ) {

		let n = x + 4u * y + 16u * z;
		bits[ n >> 5u ] |= 1u << ( n & 31u );

	} } }
	return bits;

}

// Where a brick is to be kept, and writes that down: in its own place if it has one, or in a free one; NOTHING if it holds no cloud, and MISSING if there is no room.
fn given( i: u32, tag: u32, parts: vec2u ) -> u32 {

	let was = table_out[ i ].x;
	let had = was & STATE;
	let own = had >= 2u && homes[ had - 2u ].home == i + 1u;
	if ( all( parts == vec2u( 0u ) ) ) {

		if ( own ) { homes[ had - 2u ].home = 0u; }
		table_out[ i ] = vec2u( NOTHING | tag, S.frame );
		return NOTHING;

	}
	var place = had - 2u;
	if ( ! own ) {

		let n = atomicAdd( &free[ 1 ], 1u );
		let many_ = atomicLoad( &free[ 0 ] );
		if ( n >= many_ ) { return MISSING; }
		place = atomicLoad( &free[ 2u + ( B.y + n ) % many_ ] );
		// whoever had it must ask anew
		let before = homes[ place ].home;
		if ( before > 0u && ( table_out[ before - 1u ].x & STATE ) == place + 2u ) { table_out[ before - 1u ] = vec2u( 0u ); }
		homes[ place ].home = i + 1u;

	}
	homes[ place ].parts = parts;
	atomicStore( &homes[ place ].seen, S.frame );
	table_out[ i ] = vec2u( ( place + 2u ) | tag, S.frame );
	return place + 2u;

}

// Two clouds in one place are one cloud, the denser of them ( `merged`, shape.wgsl ), each told in two numbers.
fn both( a: vec2f, b: vec2f, gain: f32 ) -> vec2f {

	let s = full( a );
	let v = full( b );
	let more = select( a, b, v > s );
	let h = max( MERGE - abs( s - v ), 0.0 ) / MERGE;
	if ( h <= 0.0 ) { return more; }
	let much = h * h * MERGE * 0.25;
	if ( more.x <= 0.0 ) { return vec2f( more.x + much * gain, more.y ); }
	return vec2f( more.x, more.y + much / more.x );

}
