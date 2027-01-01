// shore.wgsl: the water near land, where the bed bends the waves, steepens them and breaks them, where they climb a beach or a rock
// and drain off it. One layer of water moved by its own weight and by the pressure that rising water makes, on a square grid with
// fixed steps, so the same start always gives the same sea.
//
// The equations and their order of work are those of one-layer SWASH: momentum kept through a bore after Stelling and Duinmeijer
// (Int. J. Numer. Meth. Fluids 43, 2003), the pressure after Yamazaki, Kowalik and Cheung (Int. J. Numer. Meth. Fluids 61, 2009),
// breaking after Smit, Zijlema and Stelling (Coastal Engineering 76, 2013): a front that rises too fast gives its pressure up and
// so becomes a bore, which loses the energy that a real one loses.
//
// Depth, pressure and the surface's climb live in a cell's middle, the velocities on its east and north sides.
//!use common.wgsl
//!use brinks.wgsl
//!use tiles.wgsl

struct Shore {
	cells: vec2u,
	cell: f32,
	dt: f32,
	corner: vec2f,
	time: f32,
	over: f32,			// how far a sweep of the pressure overshoots, 1 to 2
	broken: f32,		// a front breaks when it rises faster than this share of the wave's speed
	calmed: f32,		// and goes on, or spreads to its neighbours, down to this one
	shallow: f32,		// below this depth the pressure is left out
	rim: f32,			// the breadth of the edge where the outer sea is let in, in cells
	sides: vec4f,		// which edges are open to it: west, east, south, north
	soak: f32,			// how fast bare sand drinks a film of water, m/s
	late: f32,			// between the two moments that `outer` holds: 0 the first, 1 the second
	mixing: f32,		// the mixing length, squared, in cells; and what a breaking front adds to it
	tumbling: f32,
	rubbing: f32,		// the stirring that the bed's rubbing makes, as a share of depth times friction velocity ( Elder, J. Fluid Mech. 5, 1959 )
	meets: f32,			// 0 … 1: how much a flow that runs into deeper water counts as a front
	calms: f32,			// how fast waves too short for one layer die, as a share of the depth squared, 1/s
	steepest: f32,		// a surface that drops more than so much for each metre drives the water no harder: over a sill it falls, it is not pushed ( what climbs is held back by all of it )
	squeezed: f32,		// 0 … 1: how much a flow that is squeezed keeps its energy instead of its momentum
	keeps: f32,			// 1: no cell gives away more water than it has, and the pressure is let go where the bed is too jagged for it. Without that a cliff makes water out of nothing, without end
	slack: f32,
	open: vec2f,		// where the still water is deeper than the first of these the outer sea is let in too, all of it from the second on; the same twice: nowhere
};

const DRY = 0.0005;

@group( 0 ) @binding( 0 ) var<uniform> P: Shore;
@group( 0 ) @binding( 1 ) var<storage, read> bed: array<vec2f>;				// height; roughness (Manning's n), and over that a whole number: the sides over which water falls free (brinks.wgsl)
@group( 0 ) @binding( 2 ) var<storage, read> last: array<vec4f>;			// depth, u to the east, v to the north, w upwards ( the mean over the depth )
@group( 0 ) @binding( 3 ) var<storage, read_write> next: array<vec4f>;
@group( 0 ) @binding( 4 ) var<storage, read_write> press: array<f32>;
@group( 0 ) @binding( 5 ) var<storage, read_write> weights: array<vec4f>;	// of the four neighbours: east, west, north, south
@group( 0 ) @binding( 6 ) var<storage, read_write> source: array<f32>;
@group( 0 ) @binding( 7 ) var<storage, read_write> front: array<vec2f>;		// breaking or not, how fast the surface rises
@group( 0 ) @binding( 8 ) var<storage, read> outer: array<vec4f>;			// the outer sea at two moments, one after the other: surface, velocity to the east and north; and what wells up in a cell or drains away, m/s

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return u32( c.y ) * P.cells.x + u32( c.x );

}

fn away( v: vec4f, d: vec2i ) -> f32 {

	return select( v.z, v.y, d.x != 0 );

}

fn rough_at( i: u32 ) -> f32 { return fract( bed[ i ].y ); }

// Over the side between a cell and the next one along d water may fall free, off this cell ( 1 ) or off that ( -1 ): then the two have nothing to do with each other but
// for what one of them loses, and what becomes of that is not told here (falls.wgsl).
fn falls_over( q: vec2i, d: vec2i ) -> i32 {

	let i = index( q );
	let m = u32( bed[ i ].y ) >> select( 2u, 0u, d.x != 0 );
	if ( ( m & 3u ) == 0u ) { return 0; }
	let j = index( q + d );
	return falls_between( m, vec2f( bed[ i ].x, last[ i ].x ), vec2f( bed[ j ].x, last[ j ].x ) );

}

// The same for two cells side by side.
fn parted( i: u32, j: u32 ) -> bool {

	let a = min( i, j );
	let b = max( i, j );
	let m = u32( bed[ a ].y ) >> select( 2u, 0u, b - a == 1u );
	return ( m & 3u ) > 0u && falls_between( m, vec2f( bed[ a ].x, last[ a ].x ), vec2f( bed[ b ].x, last[ b ].x ) ) != 0;

}

fn limited( a: f32, b: f32 ) -> f32 {

	return select( 0.0, 2.0 * a * b / ( a + b ), a * b > 0.0 );

}

// The water that stands in the side between a cell and its neighbour along d, as seen by a flow u across it: that of the cell it
// comes from, above the higher of the two beds. Nothing flows out of a dry cell.
fn depth_across( q: vec2i, d: vec2i, u: f32 ) -> f32 {

	let i = index( q );
	let j = index( q + d );
	let sill = max( bed[ i ].x, bed[ j ].x );
	let a = last[ i ].x + bed[ i ].x;
	let b = last[ j ].x + bed[ j ].x;
	var s: f32;

	if ( u > 0.0 ) {

		s = a;
		let k = index( q - d );
		if ( last[ k ].x > 0.1 && last[ j ].x > 0.1 ) { s += 0.5 * limited( a - last[ k ].x - bed[ k ].x, b - a ); }

	} else if ( u < 0.0 ) {

		s = b;
		let k = index( q + 2 * d );
		if ( last[ k ].x > 0.1 && last[ i ].x > 0.1 ) { s -= 0.5 * limited( last[ k ].x + bed[ k ].x - b, b - a ); }

	} else {

		s = max( a, b );

	}

	let deep = max( s - sill, 0.0 );
	// ( through none of its four sides more than a quarter of what a cell holds: on a cliff the surface's slope makes of a film a depth of metres )
	if ( P.keeps > 0.0 && u != 0.0 ) { return min( deep, last[ select( j, i, u > 0.0 ) ].x * 0.25 * P.cell / ( P.dt * abs( u ) ) ); }
	return deep;

}

// The flow through a side: velocity times the depth it finds there.
fn through( q: vec2i, d: vec2i ) -> f32 {

	if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( P.cells ) ) ) { return 0.0; }

	let u = away( last[ index( q ) ], d );
	return u * depth_across( q, d, u );

}

// What a flow has to do with the one through the next side: nothing where that is a fall.
fn onward( q: vec2i, d: vec2i ) -> f32 {

	if ( any( q < vec2i( 0 ) ) || any( q >= vec2i( P.cells ) ) || falls_over( q, d ) != 0 ) { return 0.0; }
	return through( q, d );

}

// One layer moves no wave quicker than sqrt( 4 g / h ): one that ought to be a little slower than that comes out far too short and
// steep and hardly gets away, so such waves would gather in deep water. They ride on this water by themselves ( skin.wgsl ), and what
// the bed and the rocks make of them here is worn away. The water's rise is smoothed, where a short wave has its strength and a long
// one, which has it in its flow, does not; and the surface with it ( crept ): a ridge whose rise alone is held stands there for ever.
fn worn( h: f32 ) -> f32 {

	return min( P.calms * h * h * P.dt / ( P.cell * P.cell ), 0.1 );

}

fn speed( q: vec2i, d: vec2i ) -> f32 {

	return away( last[ index( q ) ], d );

}

// The velocity that a flow Q brings across from a to b, with its slope kept where it is smooth.
fn brought( Q: f32, before: f32, a: f32, b: f32, after: f32 ) -> f32 {

	return select( b - 0.5 * limited( after - b, b - a ), a + 0.5 * limited( a - before, b - a ), Q > 0.0 );

}

// One side's velocity after a step of carrying, weight and rubbing.
fn pushed( q: vec2i, d: vec2i ) -> f32 {

	let i = index( q );
	let j = index( q + d );
	if ( i == j ) { return 0.0; }

	// Over a brink a stream leaves faster than its own waves run: it is 0.715 of the depth deep there at which the two are alike ( Rouse, Civil Engineering 6, 1936 ).
	let falls = falls_over( q, d );
	if ( falls != 0 ) { return f32( falls ) * max( 1.65 * sqrt( G * last[ select( j, i, falls > 0 ) ].x ), f32( falls ) * speed( q - falls * d, d ) ); }

	let u = away( last[ i ], d );
	let a = last[ i ].x + bed[ i ].x;
	let b = last[ j ].x + bed[ j ].x;
	let sill = max( bed[ i ].x, bed[ j ].x );
	if ( max( a, b ) - sill < DRY ) { return 0.0; }

	let e = d.yx;
	let deep = max( 0.5 * ( last[ i ].x + last[ j ].x ), 0.01 );
	let here = through( q, d );
	let ahead = 0.5 * ( here + onward( q + d, d ) );
	let behind = 0.5 * ( here + onward( q - d, d ) );
	let left = 0.5 * ( onward( q, e ) + onward( q + d, e ) );
	let right = 0.5 * ( onward( q - e, e ) + onward( q + d - e, e ) );
	let u1 = speed( q + d, d );
	let u0 = speed( q - d, d );
	let v1 = speed( q + e, d );
	let v0 = speed( q - e, d );
	var carry = ahead * ( brought( ahead, u0, u, u1, speed( q + 2 * d, d ) ) - u ) - behind * ( brought( behind, speed( q - 2 * d, d ), u0, u, u1 ) - u );
	carry += left * ( brought( left, v0, u, v1, speed( q + 2 * e, d ) ) - u ) - right * ( brought( right, speed( q - 2 * e, d ), v0, u, v1 ) - u );

	// A flow that widens keeps its momentum and loses energy, one that is squeezed keeps its energy ( Stelling and Duinmeijer ): by its momentum alone it would come out of
	// every step up with more than it brought, and turn round a stone in a pool for ever.
	if ( P.squeezed > 0.0 ) {

		if ( u > 0.0 ) { carry += P.squeezed * max( 0.5 * ( u + u0 ) * deep - behind, 0.0 ) * max( u - u0, 0.0 ); }
		else { carry += P.squeezed * min( 0.5 * ( u + u1 ) * deep - ahead, 0.0 ) * max( u1 - u, 0.0 ); }

	}

	// What the grid cannot show of the tumbling in a front stirs its water together: a mixing length after Smagorinsky.
	let shear = vec2f( 0.5 * ( u1 - u0 ), 0.5 * ( v1 - v0 ) );
	let torn = max( front[ i ].x, front[ j ].x );
	let across = 0.25 * ( speed( q, e ) + speed( q + d, e ) + speed( q - e, e ) + speed( q + d - e, e ) );
	let h = max( max( a, b ) - sill, 0.003 );
	let rough = 0.5 * ( rough_at( i ) + rough_at( j ) );
	let own = P.rubbing * h * rough * sqrt( G ) * length( vec2f( u, across ) ) / pow( h, 0.16667 );
	let mixed = min( ( ( P.mixing + P.tumbling * torn ) * length( shear ) + own / P.cell ) * P.dt / P.cell, 0.2 );

	let drop = P.steepest * P.cell;
	var n = u - P.dt / P.cell * ( carry / deep + G * select( clamp( b - a, - drop, drop ), b - a, ( b - a ) * u > 0.0 ) ) + mixed * ( u1 + u0 + v1 + v0 - 4.0 * u );

	// The bed rubs, more the thinner the water.
	n /= 1.0 + P.dt * G * rough * rough * length( vec2f( n, across ) ) / pow( h, 1.3333 );
	return n;

}

// How the flow along d changes the rise of the water here by bringing its neighbours'.
fn carried( q: vec2i, d: vec2i, w: f32 ) -> f32 {

	let u = 0.5 * ( speed( q, d ) + speed( q - d, d ) );
	let a = last[ index( q - d ) ].w;
	let b = last[ index( q + d ) ].w;
	return u * select( b - 0.5 * limited( last[ index( q + 2 * d ) ].w - b, b - w ) - ( w + 0.5 * limited( b - w, w - a ) ) , w + 0.5 * limited( w - a, b - w ) - ( a + 0.5 * limited( a - last[ index( q - 2 * d ) ].w, w - a ) ), u > 0.0 ) / P.cell;

}

// No wave lifts its water faster than about half its own speed; what a front one cell wide seems to do beyond that is lost in its
// tumbling, and must not be carried on into the water behind it.
fn lifted( w: f32, h: f32 ) -> f32 {

	let most = 0.5 * sqrt( G * max( h, 0.0 ) );
	return clamp( w, - most, most );

}

// A step begins: the velocities before the pressure has its say. A front's tumbling is that of the step before: here every cell reads
// its neighbours' marks, so none may be changed ( weigh ).
@compute @workgroup_size( 8, 8 )
fn push( @builtin( workgroup_id ) tile: vec3u, @builtin( local_invocation_id ) own: vec3u ) {

	let id = cell_in( tile, own );
	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = index( q );
	let s = last[ i ];
	let fast = 0.45 * P.cell / P.dt;
	let even = last[ index( q + vec2i( 1, 0 ) ) ].w + last[ index( q - vec2i( 1, 0 ) ) ].w + last[ index( q + vec2i( 0, 1 ) ) ].w + last[ index( q - vec2i( 0, 1 ) ) ].w - 4.0 * s.w;
	next[ i ] = vec4f( s.x, clamp( pushed( q, vec2i( 1, 0 ) ), - fast, fast ), clamp( pushed( q, vec2i( 0, 1 ) ), - fast, fast ), lifted( s.w - P.dt * ( carried( q, vec2i( 1, 0 ), s.w ) + carried( q, vec2i( 0, 1 ), s.w ) ) + worn( s.x ) * even, s.x ) );

}

// Half of the slope that surface and bed have together, over the depth: how much the pressure at the bed pushes sideways.
fn lean( i: u32, j: u32 ) -> f32 {

	let deep = max( 0.5 * ( last[ i ].x + last[ j ].x ), 0.02 );
	return clamp( ( last[ j ].x + 2.0 * bed[ j ].x - last[ i ].x - 2.0 * bed[ i ].x ) / ( 2.0 * deep * P.cell ), - 0.9 / P.cell, 0.9 / P.cell );

}

fn joined( i: u32, j: u32 ) -> bool {

	return i != j && ! parted( i, j ) && max( last[ i ].x + bed[ i ].x, last[ j ].x + bed[ j ].x ) - max( bed[ i ].x, bed[ j ].x ) > DRY;

}

// How fast the water at the bed climbs.
fn climb( q: vec2i, u: vec2f ) -> f32 {

	let slope = vec2f( bed[ index( q + vec2i( 1, 0 ) ) ].x - bed[ index( q - vec2i( 1, 0 ) ) ].x, bed[ index( q + vec2i( 0, 1 ) ) ].x - bed[ index( q - vec2i( 0, 1 ) ) ].x ) / ( 2.0 * P.cell );
	return dot( clamp( slope, vec2f( - 1.0 ), vec2f( 1.0 ) ), u );

}

// Which fronts break; then the equation of each cell's pressure, brought to p = source + the neighbours' weighted pressures.
@compute @workgroup_size( 8, 8 )
fn weigh( @builtin( workgroup_id ) tile: vec3u, @builtin( local_invocation_id ) own: vec3u ) {

	let id = cell_in( tile, own );
	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = index( q );
	let near = array<u32, 4>( index( q + vec2i( 1, 0 ) ), index( q - vec2i( 1, 0 ) ), index( q + vec2i( 0, 1 ) ), index( q - vec2i( 0, 1 ) ) );
	let west = select( next[ near[ 1 ] ].y, 0.0, near[ 1 ] == i );
	let south = select( next[ near[ 3 ] ].z, 0.0, near[ 3 ] == i );
	let h = last[ i ].x;
	let spread = ( next[ i ].y - west + next[ i ].z - south ) / P.cell;
	let is = climb( q, 0.5 * vec2f( next[ i ].y + west, next[ i ].z + south ) );

	let c = sqrt( G * max( h, 0.01 ) );
	let most = max( max( front[ near[ 0 ] ].y, front[ near[ 1 ] ].y ), max( front[ near[ 2 ] ].y, front[ near[ 3 ] ].y ) );
	let rise = front[ i ].y;
	let breaks = rise > P.broken * c || ( rise > P.calmed * c && ( front[ i ].x > 0.5 || most > P.broken * c ) );
	front[ i ].x = select( 0.0, 1.0, breaks );

	if ( h <= P.shallow || breaks || parted( i, near[ 0 ] ) || parted( i, near[ 1 ] ) || parted( i, near[ 2 ] ) || parted( i, near[ 3 ] ) ) {

		// A bore or a film: the surface simply follows the water. What a bore lifts, its tumbling wears away: were the lift kept, it
		// would come back as a wave when the tumbling ends, and the sea would grow out of nothing.
		weights[ i ] = vec4f( 0.0 );
		source[ i ] = 0.0;
		press[ i ] = 0.0;
		next[ i ].w = select( lifted( is - 0.5 * h * spread, h ), 0.0, breaks );
		return;

	}

	let half = 0.5 / P.cell;
	var whole = 2.0 / ( h * h );
	var w = vec4f( 0.0 );

	for ( var k = 0u; k < 4u; k ++ ) {

		let j = near[ k ];
		if ( ! joined( i, j ) ) { continue; }

		let t = 0.5 * lean( i, j );		// towards the neighbour, whichever side it lies on
		whole += ( half - t ) / P.cell;
		w[ k ] = ( half + t ) / P.cell;

	}

	// Under a ledge or on a jagged cliff the neighbours weigh far more than the cell itself: the sweeps would then drive the pressure up without end. Water that falls there has none.
	// ( over any stone in deep water they weigh a little more, which does no harm: but were it taken from single cells there, it would be beaten into a pattern of them )
	if ( P.keeps > 0.0 && w.x + w.y + w.z + w.w > 1.5 * whole ) {

		weights[ i ] = vec4f( 0.0 );
		source[ i ] = 0.0;
		press[ i ] = 0.0;
		next[ i ].w = lifted( is - 0.5 * h * spread, h );
		return;

	}

	source[ i ] = - ( spread + 2.0 * ( next[ i ].w - is ) / h ) / ( P.dt * whole );
	weights[ i ] = w / whole;

}

// One sweep over every other cell, so that each reads only cells of the other colour and the order does not matter.
fn sweep( id: vec3u, colour: u32 ) {

	let q = vec2i( i32( id.x + ( ( id.y + colour ) & 1u ) ), i32( id.y ) );
	if ( any( q >= vec2i( P.cells ) ) ) { return; }

	let i = index( q );
	let w = weights[ i ];
	let sum = source[ i ] + w.x * press[ index( q + vec2i( 1, 0 ) ) ] + w.y * press[ index( q - vec2i( 1, 0 ) ) ] + w.z * press[ index( q + vec2i( 0, 1 ) ) ] + w.w * press[ index( q - vec2i( 0, 1 ) ) ];
	press[ i ] += P.over * ( sum - press[ i ] );

}

@compute @workgroup_size( 4, 8 )
fn red( @builtin( workgroup_id ) tile: vec3u, @builtin( local_invocation_id ) own: vec3u ) {

	sweep( cell_in( tile, vec3u( 2u * own.x, own.y, 0u ) ), 0u );

}

@compute @workgroup_size( 4, 8 )
fn black( @builtin( workgroup_id ) tile: vec3u, @builtin( local_invocation_id ) own: vec3u ) {

	sweep( cell_in( tile, vec3u( 2u * own.x, own.y, 0u ) ), 1u );

}

// How much of the outer sea is let in here: all of it at an open edge, none past the rim's breadth; and all of it out where it is deep.
fn let_in( q: vec2i ) -> f32 {

	let p = vec2f( q ) + 0.5;
	let n = vec2f( P.cells );
	let d = vec4f( p.x, n.x - p.x, p.y, n.y - p.y ) + ( 1.0 - P.sides ) * 1e6;
	let edge = clamp( 1.0 - min( min( d.x, d.y ), min( d.z, d.w ) ) / P.rim, 0.0, 1.0 );
	let deep = select( 0.0, clamp( ( - bed[ index( q ) ].x - P.open.x ) / max( P.open.y - P.open.x, 1e-3 ), 0.0, 1.0 ), P.open.y > P.open.x );
	return ( exp( pow( max( edge, deep ), 3.5 ) ) - 1.0 ) / 1.71828;

}

fn outside( i: u32 ) -> vec4f {

	return mix( outer[ i ], outer[ P.cells.x * P.cells.y + i ], P.late );

}

// The pressure slows and speeds the water.
@compute @workgroup_size( 8, 8 )
fn pull( @builtin( workgroup_id ) tile: vec3u, @builtin( local_invocation_id ) own: vec3u ) {

	let id = cell_in( tile, own );
	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = index( q );
	let e = index( q + vec2i( 1, 0 ) );
	let n = index( q + vec2i( 0, 1 ) );
	let half = 0.5 / P.cell;
	var s = next[ i ];
	if ( joined( i, e ) ) { let t = 0.5 * lean( i, e ); s.y -= P.dt * ( press[ e ] * ( half + t ) - press[ i ] * ( half - t ) ); }
	if ( joined( i, n ) ) { let t = 0.5 * lean( i, n ); s.z -= P.dt * ( press[ n ] * ( half + t ) - press[ i ] * ( half - t ) ); }
	if ( press[ i ] != 0.0 ) { s.w += P.dt * press[ i ] / max( s.x, P.shallow ); }

	let a = let_in( q );
	if ( a > 0.0 ) { s = vec4f( s.x, mix( s.yz, outside( i ).yz, a ), s.w ); }
	next[ i ] = s;

}

// The water that a ridge too short for one layer gives up to its neighbour in a step, as a depth.
fn crept( q: vec2i, d: vec2i ) -> f32 {

	if ( any( q < vec2i( 0 ) ) || any( q + d >= vec2i( P.cells ) ) ) { return 0.0; }

	let i = index( q );
	let j = index( q + d );
	if ( max( front[ i ].x, front[ j ].x ) > 0.5 || parted( i, j ) ) { return 0.0; }
	return worn( min( last[ i ].x, last[ j ].x ) ) * ( last[ i ].x + bed[ i ].x - last[ j ].x - bed[ j ].x );

}

// own: which of the two cells asks, the one before the side ( 1 ) or the one past it ( -1 ).
fn filled( q: vec2i, d: vec2i, own: i32 ) -> f32 {

	if ( any( q < vec2i( 0 ) ) || any( q + d >= vec2i( P.cells ) ) ) { return 0.0; }

	let u = away( next[ index( q ) ], d );
	let falls = falls_over( q, d );
	if ( falls != 0 ) { return select( 0.0, f32( falls ) * max( f32( falls ) * u, 0.0 ) * last[ index( select( q + d, q, falls > 0 ) ) ].x, falls == own ); }
	return u * depth_across( q, d, u );

}

// The flow fills and empties the cells.
@compute @workgroup_size( 8, 8 )
fn fill( @builtin( workgroup_id ) tile: vec3u, @builtin( local_invocation_id ) own: vec3u ) {

	let id = cell_in( tile, own );
	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = index( q );
	let h = last[ i ].x;
	var n = max( h + P.dt * outside( i ).w - P.dt / P.cell * ( filled( q, vec2i( 1, 0 ), 1 ) - filled( q - vec2i( 1, 0 ), vec2i( 1, 0 ), - 1 ) + filled( q, vec2i( 0, 1 ), 1 ) - filled( q - vec2i( 0, 1 ), vec2i( 0, 1 ), - 1 ) )
		- crept( q, vec2i( 1, 0 ) ) + crept( q - vec2i( 1, 0 ), vec2i( 1, 0 ) ) - crept( q, vec2i( 0, 1 ) ) + crept( q - vec2i( 0, 1 ), vec2i( 0, 1 ) ), 0.0 );

	// How fast the water here grows deeper, as the water that runs in sees it: a jump that stands where a wave's backwash meets the
	// next one breaks as well as a front that runs over still water.
	let into = 0.5 * ( next[ i ].yz + vec2f( select( next[ index( q - vec2i( 1, 0 ) ) ].y, 0.0, q.x == 0 ), select( next[ index( q - vec2i( 0, 1 ) ) ].z, 0.0, q.y == 0 ) ) );
	let gains = vec2f( select( last[ index( q + vec2i( 1, 0 ) ) ].x - h, h - last[ index( q - vec2i( 1, 0 ) ) ].x, into.x > 0.0 ), select( last[ index( q + vec2i( 0, 1 ) ) ].x - h, h - last[ index( q - vec2i( 0, 1 ) ) ].x, into.y > 0.0 ) );
	front[ i ].y = ( n - h ) / P.dt + P.meets * max( dot( into, gains ) / P.cell, 0.0 );
	if ( n < 0.02 && bed[ i ].x > 0.0 ) { n = max( n - P.soak * P.dt, 0.0 ); }

	let a = let_in( q );
	if ( a > 0.0 ) { n = mix( n, max( outside( i ).x - bed[ i ].x, 0.0 ), a ); }
	next[ i ].x = n;

}
