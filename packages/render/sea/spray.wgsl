// spray.wgsl: the water that a wave throws up where it meets a rock or falls over itself: drops that fly, that the air slows by
// their size, and that fall back on the sea and beat air into it.
//
// What throws it is the surface itself: where water is stopped it can only go up, and the shore's water (shore.wgsl) says how fast
// it does. A wave thrown back by a wall squeezes its water into a jet several times faster than the wave (Cooker and Peregrine,
// J. Fluid Mech. 297, 1995), and the jet comes apart into strands, then drops.
//
// A few drops fly through still air. A great splash takes the air along (billow.wgsl): then each entry of the list stands for a share
// of the water that is thrown, all of it in drops of one size, feels the air of its own place, and pulls at it as much as it is held.
//
// Every drop has a place in one list. A place that is free throws one of the drops that are due in a step (throw.wgsl), chosen by its
// number and the step's alone; so no order of work can change what is thrown.
//!use common.wgsl
//!use throw.wgsl

struct Drop {
	at: vec3f,
	size: f32,			// 0: the place is free
	speed: vec3f,
	age: f32,
};

@group( 0 ) @binding( 4 ) var<storage, read_write> drops: array<Drop>;
@group( 0 ) @binding( 5 ) var<storage, read_write> landed: array<atomic<u32>>;	// the drops that have fallen back on each cell's water of late, in units of 1/256 of a drop

@group( 0 ) @binding( 6 ) var<storage, read> air: array<vec4f>;		// billow.wgsl's: its velocity on the cells' faces, and how far a cell's middle lies outside the rocks, m
@group( 0 ) @binding( 8 ) var<storage, read_write> pulls: array<atomic<i32>>;	// four to a cell: the drops' speeds times their pull at its air, and their pull

fn place( q: vec3i ) -> u32 {

	let c = vec3u( clamp( q, vec3i( 0 ), vec3i( P.air_cells ) - 1 ) );
	return ( c.z * P.air_cells.y + c.y ) * P.air_cells.x + c.x;

}

// The air's velocity at a place in the grid, in cells.
fn air_at( p: vec3f ) -> vec3f {

	var v = vec3f( 0.0 );

	for ( var a = 0; a < 3; a ++ ) {

		var q = p - 0.5;
		q[ a ] += 0.5;
		let i = floor( q );
		let f = q - i;

		for ( var k = 0; k < 8; k ++ ) {

			let o = vec3i( k & 1, ( k >> 1u ) & 1, k >> 2u );
			let w = mix( 1.0 - f, f, vec3f( o ) );
			v[ a ] += w.x * w.y * w.z * air[ place( vec3i( i ) + o ) ][ a ];

		}

	}

	return v;

}

fn rock_at( p: vec3f ) -> f32 {

	let i = floor( p - 0.5 );
	let f = p - 0.5 - i;
	var s = 0.0;

	for ( var k = 0; k < 8; k ++ ) {

		let o = vec3i( k & 1, ( k >> 1u ) & 1, k >> 2u );
		let w = mix( 1.0 - f, f, vec3f( o ) );
		s += w.x * w.y * w.z * air[ place( vec3i( i ) + o ) ].w;

	}

	return s;

}

// The surface under a drop: the water's, or the ground's where that is higher.
fn floor_at( x: vec2f ) -> f32 {

	let p = ( x - P.corner ) / P.cell - 0.5;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	var z = array<f32, 4>();

	for ( var k = 0; k < 4; k ++ ) {

		let j = index( i + vec2i( k & 1, k >> 1u ) );
		z[ k ] = max( water[ j ].x, bed[ j ].x );

	}

	return mix( mix( z[ 0 ], z[ 1 ], f.x ), mix( z[ 2 ], z[ 3 ], f.x ), f.y );

}

// What stirs the water that leaves: eddies from a strand's breadth downwards. A drop keeps the push that it left with. Were the pushes
// in proportion to the eddies' size ( fine: 0.5 ), the large lumps and the small ones on them would all fold up in the same time; a
// little more for the small ones, and these are mixed to an even mist first, as in a real jet. The three parts are about 1 on the
// average of their squares.
fn turmoil( p: vec3f ) -> vec3f {

	var s = vec3f( 0.0 );
	var size = P.strand;
	var much = 1.0;
	var sum = 0.0;

	for ( var k = 0u; k < 6u; k ++ ) {

		s += much * noise3( p / size, P.seed + 40u + k );
		sum += much * much;
		size *= 0.5;
		much *= P.fine;

	}

	return s * 2.7 / sqrt( sum );

}

// A jet comes apart into lumps before it comes apart into drops: most of its water is in them, and next to nothing between them. What
// leaves in a lump leaves together, one way, but not all of it equally fast, so in flight each lump is drawn out into a streak along
// its way that ends in a point. They are what makes a great splash bright and dark on a small scale, and its edge ragged.
// The lumps are strewn over the surface and down the jet, one to a cube, and they are of all sizes: a large one takes the water of the
// small ones round it. Were they alike, they would fly in rows. Here the middle of the one that this water belongs to.
fn lump( along: vec3f ) -> vec3f {

	let p = along / P.lumps;
	let i = floor( p );
	var best = vec4f( p, 1e9 );

	for ( var k = 0; k < 27; k ++ ) {

		let q = i + vec3f( vec3i( k % 3, ( k / 3 ) % 3, k / 9 ) ) - 1.0;
		let c = bitcast<vec3u>( vec3i( q ) );
		let key = vec3u( c.xy, c.z * 7919u + P.seed + 60u );
		let x = q + unit3( key );
		let d = dot( x - p, x - p ) - 1.5 * pow( unit3( key + vec3u( 0u, 0u, 1u ) ).x, 3.0 );
		if ( d < best.w ) { best = vec4f( x, d ); }

	}

	return best.xyz * P.lumps;

}

// The first of so many running sums that is greater than a share.
fn sought( first: u32, many: u32, share: f32 ) -> u32 {

	var lo = 0u;
	var hi = many - 1u;

	for ( var k = 0; k < 24 && lo < hi; k ++ ) {

		let mid = ( lo + hi ) / 2u;
		if ( bitcast<f32>( atomicLoad( &chances[ first + mid ] ) ) > share ) { hi = mid; } else { lo = mid + 1u; }

	}

	return lo;

}

@compute @workgroup_size( 64 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.count ) { return; }

	var d = drops[ i ];

	if ( d.size > 0.0 ) {

		// The air's drag grows with the square of the speed through it; worked out at the step's end, so that mist settles into the wind.
		let g = ( d.at - P.air_corner ) / max( P.air_cell, 1e-6 );
		let inside = P.air_cells.x > 0u && all( g > vec3f( 0.0 ) ) && all( g < vec3f( P.air_cells ) );
		var u = vec3f( P.wind, 0.0 );
		if ( inside ) { u = air_at( g ); }
		let through = d.speed - u;
		let hold = P.drag / d.size * length( through ) * P.dt;
		d.speed = u + ( through - vec3f( 0.0, 0.0, G * P.dt ) ) / ( 1.0 + hold );
		d.at += d.speed * P.dt;
		d.age += P.dt;

		if ( inside ) {

			// A drop's pull goes to one cell, chosen so that many drops share theirs between the cells round them as they lie.
			let r = unit3( vec3u( i, P.step, P.seed + 21u ) );
			let pull = P.weighs * hold / ( 1.0 + hold );
			let j = 4u * place( vec3i( floor( g + r - 0.5 ) ) );
			let s = vec4i( floor( vec4f( d.speed * pull, pull ) / P.one + vec4f( r.yzx, r.y ) ) );
			atomicAdd( &pulls[ j ], s.x );
			atomicAdd( &pulls[ j + 1u ], s.y );
			atomicAdd( &pulls[ j + 2u ], s.z );
			atomicAdd( &pulls[ j + 3u ], s.w );

			// Rock turns a drop aside; along the rock it runs on.
			let n = ( d.at - P.air_corner ) / P.air_cell;
			let far = rock_at( n );
			if ( far < 0.0 ) {

				let up = vec3f( rock_at( n + vec3f( 0.5, 0.0, 0.0 ) ) - rock_at( n - vec3f( 0.5, 0.0, 0.0 ) ), rock_at( n + vec3f( 0.0, 0.5, 0.0 ) ) - rock_at( n - vec3f( 0.0, 0.5, 0.0 ) ), rock_at( n + vec3f( 0.0, 0.0, 0.5 ) ) - rock_at( n - vec3f( 0.0, 0.0, 0.5 ) ) );
				let away = up / max( length( up ), 1e-6 );
				d.at -= away * max( far, - 1.0 );
				d.speed = 0.97 * ( d.speed - ( 1.0 + 0.3 * r.z ) * min( dot( d.speed, away ), 0.0 ) * away );

			}

		}

		let p = ( d.at.xy - P.corner ) / P.cell;
		let gone = any( p < vec2f( 0.0 ) ) || any( p >= vec2f( P.cells ) );
		if ( gone || d.at.z < floor_at( d.at.xy ) ) {

			let j = index( vec2i( floor( p ) ) );
			if ( ! gone && water[ j ].y > 0.05 ) { atomicAdd( &landed[ j ], 256u ); }
			d.size = 0.0;
			atomicAdd( &chances[ 1 ], 1u );

		}

		drops[ i ] = d;
		return;

	}

	// How many are due in this step, shared among the places that are free.
	let many = tiles().x * tiles().y;
	let all_ = bitcast<f32>( atomicLoad( &chances[ HEAD + many - 1u ] ) );
	let a = unit3( vec3u( i, P.step, P.seed ) );
	if ( all_ <= 0.0 || a.z * f32( max( atomicLoad( &chances[ 0 ] ), 1u ) ) >= all_ * P.dt ) { atomicAdd( &chances[ 1 ], 1u ); return; }

	// The tile in whose share of the sum it falls, then the cell.
	let share = a.x * all_;
	let tile = sought( HEAD, many, share );
	var left = share;
	if ( tile > 0u ) { left -= bitcast<f32>( atomicLoad( &chances[ HEAD + tile - 1u ] ) ); }
	let at = sought( HEAD + many + tile * TILE * TILE, TILE * TILE, left );
	let r = unit3( vec3u( i, P.step, P.seed + 10u ) );
	let c = unit3( vec3u( i, P.step, P.seed + 12u ) );
	let q = vec2i( vec2u( tile % tiles().x, tile / tiles().x ) * TILE + vec2u( at % TILE, at / TILE ) );
	// The eddies pass the surface with the water that leaves it: a moment earlier is some way up the jet.
	var along = vec3f( P.corner + ( vec2f( q ) + r.xy ) * P.cell, P.pace * ( P.time - P.dt * c.z ) );
	var x = along.xy;
	// What is in a lump flies one way, with the push at the lump's middle and in drops of one size. If their sizes differed, the wind
	// would sort them and smear every streak into a curtain.
	let held = r.z < P.gathers;
	if ( held ) { along = lump( along ); x = mix( along.xy, x, 0.25 ); }
	let loose = select( P.loose, 0.0, held );
	let h = thrown( along );
	if ( h.rise <= 0.0 ) { atomicAdd( &chances[ 1 ], 1u ); return; }

	let b = unit3( vec3u( i, P.step, P.seed + 11u ) );
	let g = gauss2( b.xy );
	let e = gauss2( c.xy );
	let u = h.flow;
	// Only where a wave comes up a wall as fast as it runs is it squeezed into a jet; beside such places it just splashes.
	let up = h.rise * mix( 1.0, P.jet, h.wall * h.part * h.fierce ) * mix( 1.0, 0.55 + 0.45 * sqrt( c.z ), loose ) + 0.25 * loose * h.rise * g.x;
	let against = max( - dot( u, h.away ), 0.0 );
	let stir = P.churns * up * turmoil( along );
	let side = u * 0.45 + h.away * ( P.back * against * h.wall + 0.12 * up ) + 0.13 * loose * up * e + stir.xy;

	// Few large, many small: as many in each octave of size by surface, so that every size counts alike in what is seen.
	let rank = mix( b.z, saturate( 0.5 + 0.7 * noise3( along / ( 0.2 * P.strand ), P.seed + 50u ).x ), select( P.alike, 1.0, held ) );
	// The last bit of its size says whether it is in a lump ( mist.wgsl ).
	d.size = bitcast<f32>( ( bitcast<u32>( P.small * pow( P.large / P.small, rank * rank ) ) & ~ 1u ) | select( 0u, 1u, held ) );
	// The first of a lump's water is the fastest and there is least of it: a streak's end is a point.
	d.speed = vec3f( side, max( up + stir.z, 0.3 ) ) * select( 1.0, 1.0 - P.draws * ( 1.0 - pow( unit3( vec3u( i, P.step, P.seed + 13u ) ).x, 3.0 ) ), held );
	d.at = vec3f( x, h.top + 0.02 ) + d.speed * P.dt * c.z;
	d.age = 0.0;
	drops[ i ] = d;

}

// What fell a while ago no longer counts.
@compute @workgroup_size( 64 )
fn settle( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.cells.x * P.cells.y ) { return; }
	atomicStore( &landed[ i ], u32( f32( atomicLoad( &landed[ i ] ) ) * exp( - P.dt / P.settles ) ) );

}
