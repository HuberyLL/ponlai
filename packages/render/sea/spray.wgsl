// spray.wgsl: the water that a wave throws up where it meets a rock or falls over itself: drops that fly, that the air slows by
// their size, and that fall back on the sea and beat air into it.
//
// What throws it is the surface itself: where water is stopped it can only go up, and the shore's water (shore.wgsl) says how fast
// it does. A wave thrown back by a wall squeezes its water into a jet several times faster than the wave (Cooker and Peregrine,
// J. Fluid Mech. 297, 1995), and the jet comes apart into strands, then drops.
//
// Every drop has a place in one list. A place that is free looks at one spot of the shore a step, chosen by its number and the
// step's alone, and is filled there as often as that spot throws; so no order of work can change what is thrown.
//!use common.wgsl

struct Spray {
	cells: vec2u,		// the shore's
	cell: f32,
	dt: f32,
	corner: vec2f,
	time: f32,
	least: f32,			// a surface that rises slower than this throws nothing, m/s
	throws: f32,		// drops for each m² and m/s above that, a second
	jet: f32,			// how many times faster than the surface a jet leaves, where it is squeezed most
	back: f32,			// how much of its speed towards a rock the water turns round
	drag: f32,			// how much air slows a drop: over its radius, this gives the share of its speed lost in a metre
	wind: vec2f,
	strand: f32,		// the breadth of a strand, in metres
	large: f32,			// the radius of the largest drops, in metres
	small: f32,			// and of the smallest
	step: u32,
	seed: u32,
	count: u32,
	settles: f32,		// for how long the sea feels what has fallen on it, s
	slack: f32,
};

struct Drop {
	at: vec3f,
	size: f32,			// 0: the place is free
	speed: vec3f,
	age: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Spray;
@group( 0 ) @binding( 1 ) var<storage, read> water: array<vec4f>;		// level.wgsl's: the surface run on under dry ground, the depth, the velocity
@group( 0 ) @binding( 2 ) var<storage, read> front: array<vec2f>;		// shore.wgsl's: breaking or not, how fast the surface rises
@group( 0 ) @binding( 3 ) var<storage, read> bed: array<vec2f>;
@group( 0 ) @binding( 4 ) var<storage, read_write> drops: array<Drop>;
@group( 0 ) @binding( 5 ) var<storage, read_write> landed: array<atomic<u32>>;	// the drops that have fallen back on each cell's water of late, in units of 1/256 of a drop

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return u32( c.y ) * P.cells.x + u32( c.x );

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

@compute @workgroup_size( 64 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.count ) { return; }

	var d = drops[ i ];

	if ( d.size > 0.0 ) {

		// The air's drag grows with the square of the speed through it; worked out at the step's end, so that mist settles into the wind.
		let through = d.speed - vec3f( P.wind, 0.0 );
		let hold = P.drag / d.size * length( through ) * P.dt;
		d.speed = vec3f( P.wind, 0.0 ) + ( through - vec3f( 0.0, 0.0, G * P.dt ) ) / ( 1.0 + hold );
		d.at += d.speed * P.dt;
		d.age += P.dt;

		let p = ( d.at.xy - P.corner ) / P.cell;
		let gone = any( p < vec2f( 0.0 ) ) || any( p >= vec2f( P.cells ) );
		if ( gone || d.at.z < floor_at( d.at.xy ) ) {

			let j = index( vec2i( floor( p ) ) );
			if ( ! gone && water[ j ].y > 0.05 ) { atomicAdd( &landed[ j ], 256u ); }
			d.size = 0.0;

		}

		drops[ i ] = d;
		return;

	}

	let a = unit3( vec3u( i, P.step, P.seed ) );
	let q = vec2i( a.xy * vec2f( P.cells ) );
	let k = index( q );
	// A cell that has only just been flooded seems to rise as fast as one likes; no wave does so faster than it runs.
	let deep = water[ k ].y;
	let rise = min( front[ k ].y, sqrt( G * max( deep, 0.0 ) ) );
	if ( rise <= P.least || deep < 0.1 ) { return; }

	// Rock that stands up beside the water squeezes it.
	let slope = vec2f( bed[ index( q + vec2i( 2, 0 ) ) ].x - bed[ index( q - vec2i( 2, 0 ) ) ].x, bed[ index( q + vec2i( 0, 2 ) ) ].x - bed[ index( q - vec2i( 0, 2 ) ) ].x ) / ( 4.0 * P.cell );
	let steep = length( slope );
	let wall = steep / ( 0.6 + steep );
	let x = P.corner + ( a.xy * vec2f( P.cells ) ) * P.cell;

	// Water leaves in strands, some much faster than others.
	let s = noise2( x / P.strand + vec2f( 0.0, 1.7 * P.time ), P.seed + 1u ) + 0.7 * noise2( x / P.strand * 2.3 - vec2f( 3.1 * P.time, 0.0 ), P.seed + 2u );
	let part = clamp( 0.45 + 0.4 * s, 0.0, 1.3 );
	let rate = P.throws * ( rise - P.least ) * ( 0.15 + part * part * 1.6 ) * ( 0.25 + 0.75 * wall );
	let whole = f32( P.cells.x * P.cells.y ) * P.cell * P.cell;
	if ( a.z >= rate * P.dt * whole / f32( P.count ) ) { return; }

	let b = unit3( vec3u( i, P.step, P.seed + 11u ) );
	let c = unit3( vec3u( i, P.step, P.seed + 12u ) );
	let g = gauss2( b.xy );
	let e = gauss2( c.xy );
	let u = water[ k ].zw;
	let up = rise * mix( 1.0, P.jet, wall * part ) * ( 0.55 + 0.45 * sqrt( c.z ) ) + 0.25 * rise * g.x;
	let away = - slope / max( steep, 0.05 );
	let against = max( - dot( u, away ), 0.0 );
	var side = u * 0.45 + away * ( P.back * against * wall + 0.12 * up ) + 0.13 * up * e;

	// Few large, many small: as many in each octave of size by surface, so that every size counts alike in what is seen.
	d.size = P.small * pow( P.large / P.small, b.z * b.z );
	d.speed = vec3f( side, max( up, 0.3 ) );
	d.at = vec3f( x, water[ k ].x + 0.02 ) + d.speed * P.dt * c.z;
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
