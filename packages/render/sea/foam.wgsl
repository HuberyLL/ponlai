// foam.wgsl: one foam for the whole sea. Three amounts travel with the water:
//   air   bubbles beaten under the surface where a wave breaks, as metres of air; they rise and become foam
//   stir  the turbulence the breaking leaves behind, m²/s²; it dies away, and drives the boils (boils.wgsl)
//   foam  the layer afloat, in metres
// The boils sweep the layer into a net whose holes grow; the layer cannot be pressed thicker than bubbles stack, so a thread has
// a breadth; where it is thin it bursts first, so a thread keeps a clean edge and at last falls into dots. Bubbles of many sizes
// make some spots weaker than others: a fourth value, the weakness, rides with the foam, and there it opens first.
//!use common.wgsl
//!use tiles.wgsl
//!use flows.wgsl

struct Foam {
	cells: vec2u,
	cell: f32,
	dt: f32,
	corner: vec2f,		// of the field in the world
	boil: f32,			// the boils' speed for a unit of sqrt( stir )
	rise: f32,			// how fast bubbles come up, 1/s
	calm: f32,			// how soon the stirring dies, 1/m: turbulence as large as 1 / calm loses itself in the time it takes to turn over
	burst: f32,			// how fast a layer of `full` bursts, 1/s
	thin: f32,			// how much faster a thin one does
	full: f32,			// the thickness at which a layer resists
	press: f32,			// how hard, m²/s for each `full` above
	time: f32,
	yields: f32,		// the share of the bubbles that stay when they come up; the others burst
	most: f32,			// a layer is not swept together thicker than this, in `full`
	way: f32,			// the waves' way, along which the boils are drawn out
	grain: f32,			// the size of a weak spot, in metres
	weak: f32,			// how much sooner it bursts
	streak: f32,		// how much longer than broad the smallest boils are in a film that runs over the ground
	skin: f32,			// how hard the water's surface film is to spread, m³/s² ( surface pressure over density )
	sharp: f32,			// 0 … 1: how much a thread's edge is held together against the grid's blur
	keep: f32,			// 0 … 1: how much of the stirring that a shallow depth takes from the large boils goes to the small ones
	swept: f32,			// how long a small boil rides with the larger ones before another takes its place, s
	broad: f32,			// how much broader than twice the depth a boil can be
	filmy: f32,			// how much is left of the smallest boils' strength in water too shallow even for them
	slip: f32,			// how much faster than a film the foam on it runs: the ground holds back the water that is near it
	drags: f32,			// how much air a sheet of water holds, in its own depths, once it is stirred harder than its weight can keep it whole
	sheds: f32,			// 1: water that comes off bare ground is new and brings no foam, and none is thrown up there; 0: it holds what the water beside it holds, as the film does that runs back down a beach
	rides: f32,			// how long a journey of the water is told of ( grain.wgsl ), s
	from_: u32,			// where the layer lies before and after a part of a step: in the first or the second half of `layers`, or ( 2 ) in the state itself
	into_: u32,
	step: u32,			// this step's number, from 1 on
	band: array<vec4f, 4>,	// the boils by size, the largest first: the side of a tile, the size in its middle, its share of the strength, how much longer they are than broad
	tile: vec4u,			// in which tile each of those lies
	other: array<vec4f, 2>,	// what is otherwise in another water ( flows.wgsl ): yields, rise, burst, calm; boil, broad
};

@group( 0 ) @binding( 0 ) var<uniform> P: Foam;
@group( 0 ) @binding( 1 ) var<storage, read> last: array<vec4f>;			// foam, air, stir, weakness
@group( 0 ) @binding( 2 ) var<storage, read_write> next: array<vec4f>;
@group( 0 ) @binding( 3 ) var<storage, read> boils: array<vec2f>;		// a tile for each band
@group( 0 ) @binding( 4 ) var<storage, read> flow: array<vec2u>;			// the water's velocity, the air and the stir that what breaks here holds; air below 0 where the ground is bare
@group( 0 ) @binding( 5 ) var<storage, read> deep: array<vec2f>;		// the water's depth, 0 where the ground is bare, and the depth that the water's own cells hold there; or one value for all of it
@group( 0 ) @binding( 6 ) var<storage, read_write> sides: array<u32>;	// how fast the layer crosses a cell's right and upper sides, beyond the water's own speed, m/s
@group( 0 ) @binding( 7 ) var<storage, read> before: array<vec2f>;		// both a step ago
@group( 0 ) @binding( 8 ) var<storage, read> ways: array<vec4f>;			// how far the water has come, twice ( grain.wgsl )
@group( 0 ) @binding( 9 ) var<storage, read_write> heads: array<f32>;		// how high the whirls hold the surface, metres

@group( 0 ) @binding( 10 ) var<storage, read_write> layers: array<f32>;	// the layer alone, before and after a part of a step
@group( 0 ) @binding( 11 ) var<storage, read_write> state: array<vec4f>;	// as `last`, for what changes the layer in its place
@group( 0 ) @binding( 12 ) var<storage, read_write> alive: array<atomic<u32>>;	// the last step in which there was foam or air in each tile ( lively.wgsl )

const BOILS: u32 = 512u;
const BANDS: u32 = 4u;
const THIN = vec2f( 0.08, 0.35 );
const NOTHING = 1e-4;			// a layer thinner than this, in `full`, is none
const FILM = 0.01;				// no film counts as thinner than this, m

fn at( q: vec2i ) -> vec4f {

	if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( P.cells ) ) ) { return vec4f( 0.0 ); }
	return last[ u32( q.y ) * P.cells.x + u32( q.x ) ];

}

fn flow_at( q: vec2i ) -> vec4f {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return flow_of( flow[ u32( c.y ) * P.cells.x + u32( c.x ) ] );

}

fn depth_at( q: vec2i ) -> f32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return deep[ min( u32( c.y ) * P.cells.x + u32( c.x ), arrayLength( &deep ) - 1u ) ].x;

}

fn tile_at( u: vec2f, band: u32 ) -> vec2f {

	let p = fract( u ) * f32( BOILS );
	let i = vec2u( p );
	let f = fract( p );
	let j = ( i + 1u ) % BOILS;
	let k = i % BOILS;
	let o = P.tile[ band ] * BOILS * BOILS;
	return mix( mix( boils[ o + k.y * BOILS + k.x ], boils[ o + k.y * BOILS + j.x ], f.x ), mix( boils[ o + j.y * BOILS + k.x ], boils[ o + j.y * BOILS + j.x ], f.x ), f.y );

}

// The boils of one size; those of a film that runs over the ground are the streaks that a wall draws out of the flow along it.
fn band_at( y: vec2f, b: u32, h: f32 ) -> vec2f {

	let q = P.band[ b ];
	let v = tile_at( y / vec2f( q.x * q.w, q.x ), b );
	if ( b < BANDS - 2u || h >= THIN.y ) { return v; }
	let t = 0.5 * PI * smoothstep( THIN.x, THIN.y, h );
	return v * sin( t ) + tile_at( y / vec2f( q.x * P.streak, q.x ), b ) * cos( t );

}

// The boils' velocity in water stirred to the speed `s`. No boil is much larger than the water is deep ( `broad` ); what the large
// ones cannot have of the stirring, the smaller ones get. Foam's water carries a film that will not be spread by a weak push, least of
// all by a small one: as the stirring dies the small boils stop first, and the large ones go on to draw the foam into long threads.
// Small boils ride on the large ones; were they to stand still, foam would pass from one to the next and be shaken to crumbs
// instead of drawn out. So each is looked up where it was a moment ago, and before that is too long ago another takes over.
fn boil_at( x: vec2f, h: f32, s: f32, broad: f32 ) -> vec2f {

	let along = cis( P.way );
	let y = vec2f( dot( x, along ), dot( x, vec2f( - along.y, along.x ) ) );
	var share = vec4f( 0.0 );
	var whole = vec4f( 0.0 );

	for ( var b = 0u; b < BANDS; b ++ ) {

		let fits = smoothstep( 0.5, 1.5, broad * 2.0 * h / P.band[ b ].y );
		let last = b == BANDS - 1u;
		share[ b ] = P.band[ b ].z * select( fits, max( fits, P.filmy ), last );
		whole[ b ] = P.band[ b ].z * select( fits, 1.0, last );

	}

	share *= s * mix( 1.0, 1.0 / length( whole ), P.keep );
	var u = vec2f( 0.0 );

	for ( var b = 0u; b < BANDS; b ++ ) {

		let push = share[ b ] * share[ b ];
		let strength = share[ b ] * push / ( push + P.skin / P.band[ b ].y );
		if ( strength <= 1e-5 ) { continue; }

		if ( b == 0u || P.swept <= 0.0 ) {

			u += strength * band_at( y, b, h );

		} else {

			// Smaller boils turn over sooner, and are renewed sooner.
			let life = P.swept * pow( P.band[ b ].y / P.band[ 0 ].y, 2.0 / 3.0 );
			let i = fract( vec2f( P.time / life, P.time / life + 0.5 ) );
			let w = 1.0 - abs( 2.0 * i - 1.0 );
			let turn = floor( vec2f( P.time / life, P.time / life + 0.5 ) );
			let v = w.x * band_at( y - u * i.x * life + 3.7 * turn.x, b, h ) + w.y * band_at( y - u * i.y * life + 3.7 * turn.y + 1.9, b, h );
			u += strength * v / length( w );

		}

	}

	return along * u.x + vec2f( - along.y, along.x ) * u.y;

}

// How steeply the layer changes in a cell, from the steps on both sides of it: van Leer's mean, or the steepest that brings no new
// highs and lows (Roe's superbee), which keeps an edge an edge.
fn limited( a: f32, b: f32 ) -> f32 {

	if ( a * b <= 0.0 ) { return 0.0; }
	let p = abs( a );
	let q = abs( b );
	return sign( a ) * mix( 2.0 * p * q / ( p + q ), max( min( 2.0 * p, q ), min( p, 2.0 * q ) ), P.sharp );

}

// What floats runs ahead of a film. Before it is only bare ground, so it gathers at the film's edge: the white line that a wave draws
// on the sand. It is moved with the boils' push, from cell to cell, for a heap grows only where nothing is lost on the way.
fn ahead_at( q: vec2i, d: vec2i ) -> vec2f {

	let a = flow_at( q );
	let b = flow_at( q + d );
	if ( a.z < 0.0 || b.z < 0.0 ) { return vec2f( 0.0 ); }
	return 0.5 * ( a.xy * slips( P.slip, depth_at( q ) ) + b.xy * slips( P.slip, depth_at( q + d ) ) );

}

// The boils change slowly, so what they do on each side of a cell is worked out once for all parts of a step.
@compute @workgroup_size( 8, 8 )
fn sweep( @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_id ) own_place: vec3u ) {

	let id = cell_of( group, own_place );
	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let own = at( q );
	let right = at( q + vec2i( 1, 0 ) );
	let up = at( q + vec2i( 0, 1 ) );

	// (where no foam is nothing is to be moved)
	if ( own.x + right.x + up.x <= 0.0 ) {

		sides[ id.y * P.cells.x + id.x ] = 0u;
		return;

	}

	let x = P.corner + ( vec2f( q ) + 0.5 ) * P.cell;
	let h = depth_at( q );
	let other = is_other( flow_at( q ).w );
	let broad = select( P.broad, P.other[ 1 ].y, other );
	let stirred = select( P.boil, P.other[ 1 ].x, other ) * sqrt( max( 0.5 * ( vec2f( own.z ) + vec2f( right.z, up.z ) ), vec2f( 0.0 ) ) );
	var u = vec2f( 0.0 );

	// Fast water passes several of the smallest boils in a step, and feels them all: were it moved by the last alone, what it carries
	// would show the same pattern again at the end of each step's way.
	let way = flow_at( q ).xy * P.dt;
	let parts = min( strides( 2.0 * length( way ) / P.band[ BANDS - 1u ].y ), 6u );

	for ( var k = 0u; k < parts; k ++ ) {

		let y = x - way * f32( k ) / f32( parts );
		if ( stirred.x > 1e-4 ) { u.x += boil_at( y + vec2f( 0.5 * P.cell, 0.0 ), 0.5 * ( h + depth_at( q + vec2i( 1, 0 ) ) ), stirred.x, broad ).x; }
		if ( stirred.y > 1e-4 ) { u.y += boil_at( y + vec2f( 0.0, 0.5 * P.cell ), 0.5 * ( h + depth_at( q + vec2i( 0, 1 ) ) ), stirred.y, broad ).y; }

	}

	let wets = vec2<bool>( flow_at( q + vec2i( 1, 0 ) ).z >= 0.0, flow_at( q + vec2i( 0, 1 ) ).z >= 0.0 );
	u = select( u * ( 1.0 - P.sheds ), u, wets & vec2<bool>( flow_at( q ).z >= 0.0 ) );
	sides[ id.y * P.cells.x + id.x ] = as_sides( u / f32( parts ) + vec2f( ahead_at( q, vec2i( 1, 0 ) ).x, ahead_at( q, vec2i( 0, 1 ) ).y ) );

}

fn side_at( q: vec2i ) -> vec2f {

	if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( P.cells ) ) ) { return vec2f( 0.0 ); }
	return sides_of( sides[ u32( q.y ) * P.cells.x + u32( q.x ) ] );

}

fn layer_at( q: vec2i ) -> f32 {

	if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( P.cells ) ) ) { return 0.0; }
	let i = u32( q.y ) * P.cells.x + u32( q.x );
	if ( P.from_ > 1u ) { return state[ i ].x; }
	return layers[ P.from_ * P.cells.x * P.cells.y + i ];

}

// How much of the layer the boils bring across the side between a cell and the next one, at the speed `u`: `f`, that of the two cells before that side, and of the two behind it.
fn across( f: vec4f, u: f32 ) -> f32 {

	let c = u * P.dt / P.cell;
	let jump = f.z - f.y;
	let brought = select( f.z - 0.5 * ( 1.0 + c ) * limited( f.w - f.z, jump ), f.y + 0.5 * ( 1.0 - c ) * limited( f.y - f.x, jump ), u > 0.0 );

	// Pressed together, bubbles push back.
	let over = max( 0.5 * ( f.y + f.z ) / P.full - 1.0, 0.0 );
	let push = min( P.press * over, 0.2 * P.cell * P.cell / P.dt ) * jump / P.cell;

	// No cell can give more than it holds, whichever of its four sides asks.
	let most = 0.24 * P.cell / P.dt;
	return clamp( u * brought - push, - most * f.z, most * f.y );

}

// The boils move the layer: one part of a step, for they cannot bring it farther than a quarter of a cell in one. Nothing but the layer changes so fast, so it goes through the parts by itself.
@compute @workgroup_size( 8, 8 )
fn nudge( @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_id ) own_place: vec3u ) {

	let id = cell_of( group, own_place );
	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let r = vec2i( 1, 0 );
	let t = vec2i( 0, 1 );
	let own = layer_at( q );
	let x = vec4f( layer_at( q - 2 * r ), layer_at( q - r ), layer_at( q + r ), layer_at( q + 2 * r ) );
	let y = vec4f( layer_at( q - 2 * t ), layer_at( q - t ), layer_at( q + t ), layer_at( q + 2 * t ) );
	var new_ = own;

	if ( own + x.y + x.z + y.y + y.z > 0.0 ) {

		let ahead = side_at( q );
		let behind = vec2f( side_at( q - r ).x, side_at( q - t ).y );
		let gone = across( vec4f( x.y, own, x.zw ), ahead.x ) - across( vec4f( x.xy, own, x.z ), behind.x ) + across( vec4f( y.y, own, y.zw ), ahead.y ) - across( vec4f( y.xy, own, y.z ), behind.y );
		new_ = max( own - P.dt / P.cell * gone, 0.0 );

	}

	let i = id.y * P.cells.x + id.x;
	if ( P.into_ > 1u ) { state[ i ].x = new_; } else { layers[ P.into_ * P.cells.x * P.cells.y + i ] = new_; }

}

fn before_at( q: vec2i ) -> vec2f {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return before[ u32( c.y ) * P.cells.x + u32( c.x ) ];

}

fn flow_or( q: vec2i, here: vec2f ) -> vec2f {

	let w = flow_at( q );
	return select( w.xy, here, w.z < 0.0 );

}

// The flow between four cells; bare ground, which has none, says nothing about the water that runs off its edge at the speed `here`.
fn flow_near( p: vec2f, here: vec2f ) -> vec2f {

	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	return mix( mix( flow_or( i, here ), flow_or( i + vec2i( 1, 0 ), here ), f.x ), mix( flow_or( i + vec2i( 0, 1 ), here ), flow_or( i + vec2i( 1, 1 ), here ), f.x ), f.y );

}

fn curve( f: f32 ) -> vec4f {

	return vec4f( f * ( - 0.5 + f * ( 1.0 - 0.5 * f ) ), 1.0 + f * f * ( - 2.5 + 1.5 * f ), f * ( 0.5 + f * ( 2.0 - 1.5 * f ) ), f * f * ( - 0.5 + 0.5 * f ) );

}

// The water carries everything along, however fast it runs: what is here now was upstream a moment ago. The flow that draws the foam
// together deepens the water under it as well, so the layer is carried as a share of the depth: told from the flow alone, a hollow
// that a film runs into for ever would gather foam that nothing has made.
// The depth is that of the cells that moved the water: over the edges of a rock the true one jumps, and the flow knows nothing of it.
// The air and the stirring are the water's own and never grow on the way. What lies on bare ground stays there: water that has bare
// ground upstream holds what the last water on the way there holds. If each step fetched foam from the ground, it would fetch the
// same again and again, and print it down a wet rock like the rungs of a ladder. Under a wall that water runs down for ever even that
// is too much: the last cell would hand on its foam in every step and keep it, a spring of foam that nothing makes ( `sheds` ).
@compute @workgroup_size( 8, 8 )
fn drift( @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_id ) own_place: vec3u ) {

	let id = cell_of( group, own_place );
	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = id.y * P.cells.x + id.x;
	let here = flow_at( q ).xy;
	let back = P.dt / P.cell;

	if ( all( here == vec2f( 0.0 ) ) ) {

		next[ i ] = last[ i ];
		return;

	}

	let whole = - back * flow_near( vec2f( q ) - 0.5 * back * here, here );
	let steps = strides( length( whole ) );
	var p = vec2f( q );
	var new_ = 0.0;		// how much of it has come off bare ground

	for ( var k = 1u; k <= steps; k ++ ) {

		let there = vec2f( q ) + whole * f32( k ) / f32( steps );
		if ( before_at( vec2i( round( there ) ) ).x <= 0.0 ) { new_ = P.sheds; break; }
		p = there;

	}

	let c = vec2i( floor( p ) );
	let f = p - floor( p );
	let x = curve( f.x );
	let y = curve( f.y );
	let near = array<vec2f, 2>( 1.0 - f, f );
	var s = vec4f( 0.0 );
	var lo = vec4f( 1e9 );
	var hi = vec4f( - 1e9 );
	var share = vec2f( 1e9, 0.0 );
	var stood = 0.0;
	var wet = 0.0;
	var plain = vec4f( 0.0 );

	for ( var v = 0; v < 4; v ++ ) {

		for ( var u = 0; u < 4; u ++ ) {

			let j = c + vec2i( u - 1, v - 1 );
			let k = at( j );
			s += x[ u ] * y[ v ] * k;
			if ( u == 0 || u == 3 || v == 0 || v == 3 ) { continue; }
			let d = before_at( j );
			if ( d.x <= 0.0 ) { continue; }
			let h = d.y + FILM;
			let m = near[ u - 1 ].x * near[ v - 1 ].y;
			lo = min( lo, k );
			hi = max( hi, k );
			share = vec2f( min( share.x, k.x / h ), max( share.y, k.x / h ) );
			stood += m * h;
			wet += m;
			plain += m * k;

		}

	}

	if ( wet > 0.999 ) {

		s = clamp( s, lo, hi );

	} else if ( wet > 0.001 ) {

		s = plain / wet;
		new_ = max( new_, P.sheds * ( 1.0 - wet ) );
		stood /= wet;

	} else {

		s = last[ i ];
		stood = before[ i ].y + FILM;
		share = vec2f( 0.0, 1e9 );

	}

	let h = deep[ i ].y + FILM;
	let layer = clamp( s.x / stood, share.x, share.y ) * h;
	next[ i ] = vec4f( min( layer, max( s.x, P.most * P.full ) ) * ( 1.0 - new_ ), s.y * min( h / stood, 1.0 ), s.zw );

}

fn weakness( p: vec2f ) -> f32 {

	let c = vec2i( floor( p ) );
	let x = curve( p.x - floor( p.x ) );
	let y = curve( p.y - floor( p.y ) );
	var s = 0.0;
	for ( var v = 0; v < 4; v ++ ) { for ( var u = 0; u < 4; u ++ ) { s += x[ u ] * y[ v ] * at( c + vec2i( u - 1, v - 1 ) ).w; } }
	return clamp( s, 0.0, 1.0 );

}

fn tile_of( q: vec2u ) -> u32 { return q.y / 8u * ( ( P.cells.x + 7u ) / 8u ) + q.x / 8u; }

// What becomes of it in a step: air comes up and is foam, the stirring dies, the layer bursts.
@compute @workgroup_size( 8, 8 )
fn main( @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_id ) own_place: vec3u ) {

	let id = cell_of( group, own_place );
	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = id.y * P.cells.x + id.x;
	var w = flow_at( q );
	var s = at( q );
	let own = select( vec4f( P.yields, P.rise, P.burst, P.calm ), P.other[ 0 ], is_other( w.w ) );
	w.w = stir_of( w.w );

	// (most of the water has no foam and will get none; what weak spots it would have nobody sees)
	if ( all( s.xyz <= vec3f( 0.0 ) ) && all( w.zw <= vec2f( 0.0 ) ) ) {

		next[ i ] = vec4f( 0.0, 0.0, 0.0, s.w );
		return;

	}

	if ( w.z < 0.0 ) {

		// Bare ground: the film is drunk, the bubbles in it burst, and the foam sinks and dries. Not at once: a thin film comes and goes.
		s = told( s * exp( - P.dt / vec4f( 3.0, 0.1, 0.1, 1e9 ) ) );
		next[ i ] = s;
		if ( s.x + s.y > 0.0 ) { atomicStore( &alive[ tile_of( id.xy ) ], P.step ); }
		return;

	}

	// (what breaks here goes on giving air all through the step, while that comes up)
	let old = s.y;
	s.y = max( s.y, w.z );
	let fades = 1.0 + 0.5 * own.w * sqrt( s.z ) * P.dt;
	s.z = max( s.z / ( fades * fades ), w.w );
	let h = depth_at( q );
	s.y = max( s.y, P.drags * h * smoothstep( 0.05, 0.15, s.z / ( G * ( h + FILM ) ) ) );
	let up = s.y * select( 1.0 - exp( - own.y * P.dt ), own.y * P.dt, s.y > old );
	s.y -= min( up, s.y );
	let made = own.x * up;
	s.x += made;

	if ( s.x > 0.0 ) {

		// New foam brings its own weak spots; those of old foam ride along and are slowly made anew.
		let x = P.corner + ( vec2f( q ) + 0.5 ) * P.cell;
		let moved = side_at( q ) + vec2f( side_at( q - vec2i( 1, 0 ) ).x, side_at( q - vec2i( 0, 1 ) ).y );
		let weak = weakness( vec2f( q ) - 0.5 * moved * P.dt / P.cell );
		let fresh = 0.5 + 0.42 * noise2( x / P.grain + 7.3 * P.time, 41u ) + 0.25 * noise2( x / P.grain * 2.1 - 5.1 * P.time, 42u );
		s.w = mix( weak, clamp( fresh, 0.0, 1.0 ), 1.0 - exp( - P.dt * 0.12 - 6.0 * made / P.full ) );

		// A layer bursts from the top; where little of it is left, the films between the bubbles have drained.
		let f = s.x / P.full;
		let soon = mix( 1.0, 0.25 + P.weak * s.w * s.w * s.w, min( P.weak, 1.0 ) );
		s.x *= exp( - P.dt * own.z * soon * ( 1.0 + P.thin / ( 1.0 + 30.0 * f * f ) ) );

	}

	s = told( s );
	next[ i ] = s;
	if ( s.x + s.y > 0.0 ) { atomicStore( &alive[ tile_of( id.xy ) ], P.step ); }

}

// Too little to be seen is nothing: so the water that has none is known at once.
fn told( s: vec4f ) -> vec4f {

	return vec4f( select( vec3f( 0.0 ), s.xyz, s.xyz > vec3f( NOTHING * P.full, NOTHING * P.full, 1e-6 ) ), s.w );

}

// Whirls press the surface out of its level: it sinks over one that turns fast and stands up where water wells up between them, by the height that their speed is worth. They drift down with the water
// that they turn in, so the pattern is looked up at the place it set out from, on each of the two journeys that are kept; and it changes on its way. ( ripples.wgsl lets the surface follow. )
@compute @workgroup_size( 8, 8 )
fn heave( @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_id ) own_place: vec3u ) {

	let id = cell_of( group, own_place );
	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = id.y * P.cells.x + id.x;
	let h = depth_at( q );
	let stir = at( q ).z;
	heads[ i ] = 0.0;
	if ( h <= 0.0 || stir <= 1e-5 ) { return; }

	let x = P.corner + ( vec2f( q ) + 0.5 ) * P.cell;
	let journeys = P.time / P.rides + vec2f( 0.0, 0.5 );
	let much = 1.0 - abs( 2.0 * fract( journeys ) - 1.0 );
	let w = much / length( much );
	let start = array<vec2f, 2>( x - ways[ i ].xy + 3.7 * floor( journeys.x ), x - ways[ i ].zw + 3.7 * floor( journeys.y ) + 1.9 );
	var v = vec2f( 0.0 );
	var most = 0.0;

	for ( var b = 0u; b < BANDS; b ++ ) {

		let share = P.band[ b ].z * smoothstep( 0.5, 1.5, P.broad * 2.0 * h / P.band[ b ].y );
		if ( share <= 0.0 ) { continue; }
		v += share * ( w.x * tile_at( start[ 0 ] / P.band[ b ].x, b ) + w.y * tile_at( start[ 1 ] / P.band[ b ].x, b ) );
		most += 2.0 * share * share;

	}

	heads[ i ] = 0.5 / 9.81 * P.boil * P.boil * stir * ( most - dot( v, v ) );

}
