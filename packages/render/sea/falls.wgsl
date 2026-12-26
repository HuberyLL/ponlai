// falls.wgsl: water that leaves the ground. Over the brink of a wall a stream does not run down it as a layer (shore.wgsl), it falls free: there it is taken from the
// layer in parcels, all of one volume, which fly as they were pushed off and come back to the water that they meet, at the place where they meet it. What is lost over
// a brink and what comes down are the same to the last parcel.
//
// The sheet that goes over is uneven from the start: it draws itself together into ropes, with nothing between them, and each goes over now a little faster, now slower. What goes
// fast overtakes what went slowly, so on the way down a rope gathers in lumps, which are drawn out in their turn and come apart into drops. A parcel that hits water throws
// a few small drops up again.
//
// All that leaves in one step is counted first, side by side, so that each side knows which places are its own: no order of work can change what falls.
//!use common.wgsl
//!use brinks.wgsl

struct Falls {
	cells: vec2u,
	cell: f32,
	dt: f32,
	corner: vec2f,
	step: u32,
	room: u32,				// of how many there is room at once, those thrown up too
	parcel: f32,			// the volume of a parcel, m³
	size: f32,				// the radius of the drop that it is drawn as, and of those that it throws up, metres
	small: f32,
	throws: f32,			// how many of the parcels that hit water at `fair` metres a second throw such a drop
	ropes: f32,				// how far the ropes in the sheet lie apart, metres; and how much of it has run into them
	roped: f32,
	loose: f32,				// how unevenly the parcels are pushed off, as a share of their speed
	late: f32,				// for how many seconds the water remembers what has hit it
	seed: u32,
	pulses: f32,			// how much faster or slower a rope goes over from one moment to the next, m/s
	fair: f32,
	far: f32,				// how long what has come up again runs on over the pool before it has mixed with the rest, s
};

struct Drop {				// as spray.wgsl has them
	at: vec3f,
	size: f32,				// its radius; 0: the place is free
	speed: vec3f,
	age: f32,				// below nothing: one that was thrown up, and is no parcel
};

@group( 0 ) @binding( 0 ) var<uniform> P: Falls;
@group( 0 ) @binding( 1 ) var<storage, read> brinks: array<vec2u>;			// the cell that the water leaves; to which side: 0 east, 1 west, 2 north, 3 south
@group( 0 ) @binding( 2 ) var<storage, read> last: array<vec4f>;			// the layer before this step and after it: depth, velocity to the east and north, upwards
@group( 0 ) @binding( 3 ) var<storage, read> next: array<vec4f>;
@group( 0 ) @binding( 4 ) var<storage, read> bed: array<vec2f>;
@group( 0 ) @binding( 5 ) var<storage, read_write> owed: array<vec2f>;		// parcels that a side still has to let go, a part of one, and how many it lets go in this step
@group( 0 ) @binding( 6 ) var<storage, read_write> drops: array<Drop>;
@group( 0 ) @binding( 7 ) var<storage, read_write> hits: array<atomic<u32>>;	// parcels that came down on a cell in this step, and from the 16th bit on the small drops

@group( 0 ) @binding( 13 ) var<storage, read_write> rows: array<vec2u>;	// of each 64 sides: how many parcels they let go in this step, and the number of the first; and behind them all how many have ever gone

// How fast water goes over a side.
fn over( f: u32 ) -> f32 {

	let i = brinks[ f ].x;
	let way = brinks[ f ].y;
	let across = way > 1u;
	let back = select( 1u, P.cells.x, across );
	let forth = ( way & 1u ) == 0u;
	let a = select( i - back, i, forth );
	let b = a + back;
	if ( falls_between( u32( bed[ a ].y ) >> select( 0u, 2u, across ), vec2f( bed[ a ].x, last[ a ].x ), vec2f( bed[ b ].x, last[ b ].x ) ) == 0 ) { return 0.0; }
	return max( select( - 1.0, 1.0, forth ) * select( next[ a ].y, next[ a ].z, across ), 0.0 );

}

// Into which rope of the sheet a place along the brink is drawn, and how far it lies from that rope's middle, both in ropes; they wander.
fn rope_at( l: f32, t: f32, seed: u32 ) -> vec2f {

	let strays = l + 0.5 * noise2( vec2f( l * 0.37, t * 0.7 ), seed ) + 0.22 * noise2( vec2f( l * 0.9, t * 2.3 ), seed + 1u );
	let rope = floor( strays + 0.5 );
	return vec2f( rope, strays - rope );

}

fn gathered( off: f32 ) -> f32 { return off * ( 0.75 - 1.4 * off * off ); }

var<workgroup> shares: array<u32, 64>;

@compute @workgroup_size( 64 )
fn tally( @builtin( global_invocation_id ) id: vec3u, @builtin( local_invocation_index ) l: u32, @builtin( workgroup_id ) row: vec3u ) {

	var many = 0u;

	if ( id.x < arrayLength( &brinks ) ) {

		let much = over( id.x ) * last[ brinks[ id.x ].x ].x * P.cell * P.dt / P.parcel + owed[ id.x ].x;
		many = min( u32( much ), P.room / 64u );
		owed[ id.x ] = vec2f( fract( much ), f32( many ) );

	}

	shares[ l ] = many;
	workgroupBarrier();
	if ( l > 0u ) { return; }

	var sum = 0u;
	for ( var k = 0u; k < 64u; k ++ ) { sum += shares[ k ]; }
	rows[ row.x ].x = sum;

}

@compute @workgroup_size( 1 )
fn chain() {

	let n = arrayLength( &rows ) - 1u;
	var sum = rows[ n ].x;

	for ( var k = 0u; k < n; k ++ ) {

		rows[ k ].y = sum;
		sum += rows[ k ].x;

	}

	rows[ n ].x = sum;

}

// The water that goes over in this step.
@compute @workgroup_size( 64 )
fn leave( @builtin( global_invocation_id ) id: vec3u ) {

	let f = id.x;
	if ( f >= arrayLength( &brinks ) ) { return; }

	let many = u32( owed[ f ].y );
	if ( many == 0u ) { return; }

	var first = rows[ f / 64u ].y;
	for ( var k = f - f % 64u; k < f; k ++ ) { first += u32( owed[ k ].y ); }

	let i = brinks[ f ].x;
	let way = brinks[ f ].y;
	let across = way > 1u;
	let forth = ( way & 1u ) == 0u;
	let u = over( f );
	let beside = select( 0.5 * ( next[ i ].z + next[ i - P.cells.x ].z ), 0.5 * ( next[ i ].y + next[ i - 1u ].y ), across );
	let q = vec2f( f32( i % P.cells.x ), f32( i / P.cells.x ) ) + 0.5;
	let out = select( - 1.0, 1.0, forth ) * select( vec2f( 1.0, 0.0 ), vec2f( 0.0, 1.0 ), across );
	let along = vec2f( abs( out.y ), abs( out.x ) );

	for ( var k = 0u; k < many; k ++ ) {

		let r = unit3( vec3u( first + k, 0u, P.seed ) );
		let s = unit3( vec3u( first + k, 1u, P.seed ) );
		// (where along the brink, drawn into the next rope of the sheet, and those a little toward one another)
		var x = P.corner + ( q + 0.5 * out + ( r.x - 0.5 ) * along ) * P.cell;
		let t = f32( P.step ) * P.dt;
		let l = dot( x, along ) / P.ropes;
		let own = rope_at( l, t, P.seed + 2u );
		let rope = own.x;
		x -= along * P.ropes * P.roped * ( gathered( own.y ) + 1.9 * gathered( rope_at( l / 3.8, t, P.seed + 12u ).y ) );
		let pulse = P.pulses * ( 0.7 * noise2( vec2f( rope * 5.7, t * 8.0 ), P.seed + 8u ) + 0.4 * noise2( vec2f( rope * 3.1, t * 21.0 ), P.seed + 9u ) );
		let sways = 0.05 * noise2( vec2f( rope * 4.3, t * 1.7 ), P.seed + 10u );
		let speed = u * ( 1.0 + P.loose * ( 2.0 * s.x - 1.0 ) ) + 0.4 * pulse;
		drops[ ( first + k ) % P.room ] = Drop( vec3f( x + out * u * P.dt * r.y, bed[ i ].x + last[ i ].x * r.z ), P.size * ( 0.75 + 0.5 * s.z ), vec3f( out * speed + along * ( beside + sways + P.loose * u * 0.2 * ( 2.0 * s.y - 1.0 ) ), pulse ), P.dt * ( 1.0 + r.y ) );

	}

}

// The surface at a place: the water's, or the ground's where that is dry.
fn surface_at( x: vec2f ) -> vec3f {

	let p = ( x - P.corner ) / P.cell;
	let q = clamp( vec2i( floor( p ) ), vec2i( 0 ), vec2i( P.cells ) - 1 );
	let i = u32( q.y ) * P.cells.x + u32( q.x );
	return vec3f( bed[ i ].x + next[ i ].x, next[ i ].x, f32( i ) );

}

@compute @workgroup_size( 64 )
fn fly( @builtin( global_invocation_id ) id: vec3u ) {

	let k = id.x + id.y * 64u * 65535u;
	if ( k >= P.room ) { return; }

	var d = drops[ k ];
	if ( d.size <= 0.0 ) { return; }

	let from_here = surface_at( d.at.xy );
	let parcel = d.age > 0.0;
	d.speed.z -= G * P.dt;
	d.speed *= 1.0 - min( 0.0004 / d.size * length( d.speed ), 4.0 ) * P.dt;
	d.at += d.speed * P.dt;
	d.age += select( - P.dt, P.dt, parcel );
	let there = surface_at( d.at.xy );

	if ( d.at.z < there.x ) {

		// (one that runs into a face of the rock stays on this side of it)
		let i = u32( select( there.z, from_here.z, there.x - d.at.z > 0.12 && from_here.x < there.x ) );
		atomicAdd( &hits[ i ], select( 0x10000u, 1u, parcel ) );
		let r = unit3( vec3u( k, P.step, P.seed + 5u ) );
		let hard = length( d.speed );

		// (how many drops one throws up where it hits goes with its speed to the power 3.6: Cossali, Coghe and Marengo, Experiments in Fluids 22, 1997)
		if ( parcel && r.x < P.throws * pow( hard / P.fair, 3.6 ) ) {

			let s = unit3( vec3u( k, P.step, P.seed + 6u ) );
			d.at.z = there.x + 0.004;
			d.speed = vec3f( 0.25 * d.speed.xy + ( 0.05 + 0.2 * s.x ) * hard * cis( TAU * r.y ), hard * ( 0.08 + 0.34 * s.y * s.y ) );
			d.size = P.small * ( 0.5 + 1.2 * r.z * r.z );
			d.age = - P.dt;

		} else {

			d.size = 0.0;

		}

	}

	drops[ k ] = d;

}

// What a picture has to draw: the places that are taken, one after the other, and how much of them the draw takes ( WebGPU's drawIndirect ).
@group( 0 ) @binding( 14 ) var<storage, read_write> crowd: array<vec2u>;	// of each 64 places: how many are taken, and the number of the first
@group( 0 ) @binding( 15 ) var<storage, read_write> taken: array<u32>;
@group( 0 ) @binding( 16 ) var<storage, read_write> shown: array<u32, 4>;

@compute @workgroup_size( 64 )
fn poll( @builtin( global_invocation_id ) id: vec3u, @builtin( local_invocation_index ) l: u32, @builtin( workgroup_id ) row: vec3u ) {

	shares[ l ] = select( 0u, 1u, drops[ id.x ].size > 0.0 );
	workgroupBarrier();
	if ( l > 0u ) { return; }

	var sum = 0u;
	for ( var k = 0u; k < 64u; k ++ ) { sum += shares[ k ]; }
	crowd[ row.x ].x = sum;

}

@compute @workgroup_size( 1 )
fn queue() {

	var sum = 0u;

	for ( var k = 0u; k < arrayLength( &crowd ); k ++ ) {

		crowd[ k ].y = sum;
		sum += crowd[ k ].x;

	}

	shown[ 1 ] = sum;

}

@compute @workgroup_size( 64 )
fn gather( @builtin( global_invocation_id ) id: vec3u, @builtin( local_invocation_index ) l: u32 ) {

	shares[ l ] = select( 0u, 1u, drops[ id.x ].size > 0.0 );
	workgroupBarrier();
	if ( shares[ l ] == 0u ) { return; }

	var to = crowd[ id.x / 64u ].y;
	for ( var k = 0u; k < l; k ++ ) { to += shares[ k ]; }
	taken[ to ] = id.x;

}

@group( 0 ) @binding( 8 ) var<storage, read> wells: array<f32>;				// what wells up in a cell, m/s
@group( 0 ) @binding( 9 ) var<storage, read_write> outer: array<vec4f>;		// shore.wgsl's, whose last number that is
@group( 0 ) @binding( 10 ) var<storage, read_write> landed: array<f32>;		// of late, in parcels
@group( 0 ) @binding( 11 ) var<storage, read_write> told: array<u32>;		// the same as carry.wgsl reads it, in units of 1/256, and from the 24th bit on how often the ground there was splashed in this step
@group( 0 ) @binding( 12 ) var<storage, read_write> struck: array<f32>;	// since the small waves last looked (ripples.wgsl)
@group( 0 ) @binding( 17 ) var<storage, read> boil: array<vec2f>;			// what goes down under a fall comes up round it: how much of it is there, metres, and the heap that it makes there, before this step and after it
@group( 0 ) @binding( 18 ) var<storage, read_write> boils: array<vec2f>;

const COMES_UP = 2.5;		// how long what fell takes to come up again, s

// One water, as far as its surface lies flatter than half upright: what runs down a wall ties no pool to the one below it.
fn joined( i: u32, j: u32 ) -> bool { return min( next[ i ].x, next[ j ].x ) > 0.0 && abs( bed[ i ].x + next[ i ].x - bed[ j ].x - next[ j ].x ) < P.cell; }

// What has come down drives the water under it apart, comes up again round about, and runs off from there over the pool on all sides, as if down the sides of a heap. On its way out it has ever more
// room, so it goes ever slower, and nothing that floats on it gathers anywhere: a heap no wider than what comes up would sweep the foam into a ring and leave it there. Nothing passes through a wall.
@compute @workgroup_size( 64 )
fn well_up( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	let n = P.cells.x * P.cells.y;
	if ( i >= n ) { return; }

	let x = i % P.cells.x;
	let own = boil[ i ];
	let beside = array<u32, 4>( select( i, i - 1u, x > 0u ), select( i, i + 1u, x + 1u < P.cells.x ), select( i, i - P.cells.x, i >= P.cells.x ), select( i, i + P.cells.x, i + P.cells.x < n ) );
	var evened = vec2f( 0.0 );
	for ( var k = 0u; k < 4u; k ++ ) { if ( joined( i, beside[ k ] ) ) { evened += 0.2 * ( boil[ beside[ k ] ] - own ); } }

	let down = f32( atomicLoad( &hits[ i ] ) & 0xffffu ) * P.parcel / ( P.cell * P.cell );
	let up = own.x * P.dt / COMES_UP;
	boils[ i ] = own + evened + vec2f( down - up, up - own.y * P.dt / P.far );

}

// Gives what has come down to the water of the next step.
@compute @workgroup_size( 64 )
fn give( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	let n = P.cells.x * P.cells.y;
	if ( i >= n ) { return; }

	let both = atomicExchange( &hits[ i ], 0u );
	let hit = f32( both & 0xffffu );
	let rate = wells[ i ] + hit * P.parcel / ( P.cell * P.cell * P.dt );
	outer[ i ].w = rate;
	outer[ n + i ].w = rate;
	landed[ i ] = landed[ i ] * exp( - P.dt / P.late ) + hit;
	told[ i ] = min( u32( 256.0 * landed[ i ] ), 0xffffffu ) | ( min( 8u * ( both & 0xffffu ) + ( both >> 16u ), 255u ) << 24u );
	struck[ i ] += hit;

}
