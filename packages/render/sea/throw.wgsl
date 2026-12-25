// throw.wgsl: from where a shore throws its spray, and how much from each place.
//
// Only a few places of a shore throw at any moment, and they throw much. So the drops that are to rise in a step are not strewn over
// the whole shore to see who falls on such a place: what each cell throws is worked out first and summed, tile by tile (weigh), then
// over the tiles (add), and a drop finds its cell in the sums (spray.wgsl). The sums run in a fixed order, so the same sea throws the
// same drops.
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
	weighs: f32,		// how much an entry of the list weighs against the air of one cell of the grid
	air_cells: vec3u,	// the grid of the air that flies with the drops; none: the wind is everywhere
	air_cell: f32,
	air_corner: vec3f,
	one: f32,			// the unit of the drops' sums
	loose: f32,			// 1: every drop of a strand goes its own way, as in a small splash; 0: the strand flies as one
	churns: f32,		// how strongly the water that leaves is stirred: the speed of its eddies as a share of its own
	alike: f32,			// 1: the drops of one eddy are of one size; 0: every size is mixed everywhere
	pace: f32,			// how fast the water passes the surface with its strands and eddies, m/s
	fine: f32,			// how fast the eddies of half a size are, as a share
	lumps: f32,			// how far apart the lumps are that a jet comes apart into, m
	gathers: f32,		// the share of the water that is in them
	draws: f32,			// how much slower a lump's last water is than its first, as a share
	frays: f32,			// how much the finest strands differ in speed
	whole: f32,			// 1: a wave is thrown up a wall as one sheet with a jagged edge; 0: as strands of every speed side by side
};

const TILE = 16u;
const HEAD = 2u;		// chances: the places that were free after the last step; those counted in this one; the tiles' running sums; the cells', a tile after the other

@group( 0 ) @binding( 0 ) var<uniform> P: Spray;
@group( 0 ) @binding( 1 ) var<storage, read> water: array<vec4f>;		// level.wgsl's: the surface run on under dry ground, the depth, the velocity
@group( 0 ) @binding( 2 ) var<storage, read> front: array<vec2f>;		// shore.wgsl's: breaking or not, how fast the surface rises
@group( 0 ) @binding( 3 ) var<storage, read> bed: array<vec2f>;
@group( 0 ) @binding( 7 ) var<storage, read_write> chances: array<atomic<u32>>;

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return u32( c.y ) * P.cells.x + u32( c.x );

}

fn tiles() -> vec2u {

	return ( P.cells + TILE - 1u ) / TILE;

}

// Three smooth noises at once, each from − 1 to 1.
fn noise3( p: vec3f, seed: u32 ) -> vec3f {

	let i = floor( p );
	let f = p - i;
	let w = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	var s = vec3f( 0.0 );

	for ( var k = 0; k < 8; k ++ ) {

		let o = vec3f( vec3i( k & 1, ( k >> 1u ) & 1, k >> 2u ) );
		let q = bitcast<vec3u>( vec3i( i + o ) );
		let m = mix( 1.0 - w, w, o );
		s += m.x * m.y * m.z * unit3( vec3u( q.xy, q.z * 7919u + seed ) );

	}

	return 2.0 * s - 1.0;

}

// How a place throws.
struct Thrown {
	rise: f32,			// how fast its surface rises, m/s
	part: f32,			// how much a strand it is: 0 to about 1.4
	wall: f32,			// how much of a wall squeezes the water: 0 to 1
	fierce: f32,		// 1: it rises as fast as a wave runs there, or throws no sheet
	away: vec2f,		// which way leads off the wall
	flow: vec2f,		// the water's own velocity
	rate: f32,			// drops a second from a m²
	top: f32,			// how high the water stands
};

// The ground, how fast the surface rises, the depth. A sheet is of one piece, so for one they run smoothly from cell to cell; in a small
// splash, whose water is often no wider than a cell, each cell throws its own.
fn there( p: vec2f ) -> vec3f {

	let i = floor( p );
	let f = mix( step( vec2f( 0.5 ), p - i ), p - i, P.whole );
	let c = vec2i( i );
	var s = vec3f( 0.0 );

	for ( var k = 0; k < 4; k ++ ) {

		let o = vec2i( k & 1, k >> 1u );
		let w = mix( 1.0 - f, f, vec2f( o ) );
		let j = index( c + o );
		s += w.x * w.y * vec3f( bed[ j ].x, front[ j ].y, max( water[ j ].y, 0.0 ) );

	}

	return s;

}

// along: the place, and how far down the jet the moment is.
fn thrown( along: vec3f ) -> Thrown {

	let p = ( along.xy - P.corner ) / P.cell - 0.5;
	let here = there( p );
	let deep = here.z;
	// A cell that has only just been flooded seems to rise as fast as one likes; no wave does so faster than it runs. And no lone cell
	// throws by itself: a sheet is thrown by the water some way round.
	let pace = sqrt( G * deep );
	let about = 0.25 * ( there( p + vec2f( 1.5, 0.0 ) ).y + there( p - vec2f( 1.5, 0.0 ) ).y + there( p + vec2f( 0.0, 1.5 ) ).y + there( p - vec2f( 0.0, 1.5 ) ).y );
	let rise = min( mix( here.y, min( here.y, 1.3 * max( about, 0.0 ) ), P.whole ), pace );
	if ( rise <= P.least || deep < 0.1 ) { return Thrown( 0.0, 0.0, 0.0, 0.0, vec2f( 0.0 ), vec2f( 0.0 ), 0.0, 0.0 ); }

	// Rock that stands up beside the water squeezes it.
	let slope = vec2f( there( p + vec2f( 2.0, 0.0 ) ).x - there( p - vec2f( 2.0, 0.0 ) ).x, there( p + vec2f( 0.0, 2.0 ) ).x - there( p - vec2f( 0.0, 2.0 ) ).x ) / ( 4.0 * P.cell );
	let steep = length( slope );
	let wall = steep / ( 0.6 + steep );

	// Water leaves in strands, some much faster than others: the few fastest carry a small splash's height and most of its mist.
	let q = along / P.strand;
	let apart = clamp( 0.45 + 0.4 * noise2( q.xy + vec2f( 0.0, q.z ), P.seed + 1u ) + 0.28 * noise2( 2.3 * q.xy - vec2f( 1.8 * q.z, 0.0 ), P.seed + 2u ), 0.0, 1.3 );
	// A great one's strands stand in sheaves, and each has finer ones on it, the fastest too: without these it has smooth round heads, like smoke.
	let s = vec2f( noise3( q, P.seed + 1u ).x, noise3( q * 2.3, P.seed + 2u ).x );
	let fine = vec2f( noise3( q * 5.3, P.seed + 6u ).x, noise3( q * 12.0, P.seed + 7u ).x );
	let sheaf = noise3( q * 0.22, P.seed + 3u ).x;
	// A wave that strikes a wall all along it is thrown up as one sheet. Where two flows in it meet they squeeze each other, and the
	// sheet has a tooth there: a point, not a dome, for such a place is a line.
	let teeth = clamp( 1.05 - 0.75 * dot( abs( s ), vec2f( 1.0, 0.7 ) ) + 0.25 * sheaf, 0.0, 1.4 );
	let frayed = mix( dot( fine, vec2f( 1.0, 0.7 ) ), 0.8 - 2.0 * dot( abs( fine ), vec2f( 1.0, 0.7 ) ), P.whole );
	// Nothing runs far ahead of the sheet it comes from.
	let own = mix( apart, teeth, P.whole ) * max( 1.0 + 0.5 * P.frays * frayed, 0.2 );
	let part = mix( own, 1.1 * tanh( own / 1.1 ), P.whole );
	let rate = P.throws * ( rise - P.least ) * ( 0.15 + part * part * 1.6 ) * ( 0.25 + 0.75 * wall );
	return Thrown( rise, part, wall, mix( 1.0, smoothstep( 0.4, 0.95, rise / pace ), P.whole ), - slope / max( steep, 0.05 ), water[ index( vec2i( round( p ) ) ) ].zw, rate, here.x + deep );

}

// One tile's cells in their order, each with the sum up to and with itself.
@compute @workgroup_size( 8, 8 )
fn weigh( @builtin( global_invocation_id ) id: vec3u ) {

	let many = tiles();
	if ( any( id.xy >= many ) ) { return; }
	let first = HEAD + many.x * many.y + ( id.y * many.x + id.x ) * TILE * TILE;
	var sum = 0.0;

	for ( var k = 0u; k < TILE * TILE; k ++ ) {

		let q = id.xy * TILE + vec2u( k % TILE, k / TILE );
		if ( all( q < P.cells ) ) { sum += thrown( vec3f( P.corner + ( vec2f( q ) + 0.5 ) * P.cell, P.pace * P.time ) ).rate * P.cell * P.cell; }
		atomicStore( &chances[ first + k ], bitcast<u32>( sum ) );

	}

}

// The tiles' sums, one after the other, by one hand; and the count of the free places goes over to the next step.
@compute @workgroup_size( 1 )
fn add() {

	let many = tiles().x * tiles().y;
	var sum = 0.0;

	for ( var t = 0u; t < many; t ++ ) {

		sum += bitcast<f32>( atomicLoad( &chances[ HEAD + many + ( t + 1u ) * TILE * TILE - 1u ] ) );
		atomicStore( &chances[ HEAD + t ], bitcast<u32>( sum ) );

	}

	atomicStore( &chances[ 0 ], atomicLoad( &chances[ 1 ] ) );
	atomicStore( &chances[ 1 ], 0u );

}
