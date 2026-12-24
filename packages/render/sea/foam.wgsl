// foam.wgsl: one foam for the whole sea. Three amounts travel with the water:
//   air   bubbles beaten under the surface where a wave breaks, as metres of air; they rise and become foam
//   stir  the turbulence the breaking leaves behind, m²/s²; it dies away, and drives the boils (boils.wgsl)
//   foam  the layer afloat, in metres
// The boils sweep the layer into a net whose holes grow; the layer cannot be pressed thicker than bubbles stack, so a thread has
// a breadth; where it is thin it bursts first, so a thread keeps a clean edge and at last falls into dots.
//!use common.wgsl

struct Foam {
	cells: vec2u,
	cell: f32,
	dt: f32,
	corner: vec2f,		// of the field in the world
	tile: f32,			// the side of the boils' tile
	boil: f32,			// the boils' speed for a unit of sqrt( stir )
	rise: f32,			// how fast bubbles come up, 1/s
	calm: f32,			// how fast the stirring dies, 1/s
	burst: f32,			// how fast a layer of `full` bursts, 1/s
	thin: f32,			// how much faster a thin one does
	full: f32,			// the thickness at which a layer resists
	press: f32,			// how hard, m²/s for each `full` above
	time: f32,
	spill: f32,			// the share of the air that is foam at once, in the tumbling front itself
};

@group( 0 ) @binding( 0 ) var<uniform> P: Foam;
@group( 0 ) @binding( 1 ) var<storage, read> last: array<vec4f>;			// foam, air, stir, age
@group( 0 ) @binding( 2 ) var<storage, read_write> next: array<vec4f>;
@group( 0 ) @binding( 3 ) var<storage, read> boils: array<vec2f>;
@group( 0 ) @binding( 4 ) var<storage, read> flow: array<vec4f>;			// the water's velocity, what breaks here ( air a second, stir a second )

const BOILS: u32 = 512u;

fn at( q: vec2i ) -> vec4f {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return last[ u32( c.y ) * P.cells.x + u32( c.x ) ];

}

fn flow_at( q: vec2i ) -> vec4f {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return flow[ u32( c.y ) * P.cells.x + u32( c.x ) ];

}

fn boil_at( x: vec2f ) -> vec2f {

	let p = fract( x / P.tile ) * f32( BOILS );
	let i = vec2u( p );
	let f = fract( p );
	let j = ( i + 1u ) % BOILS;
	let k = i % BOILS;
	return mix( mix( boils[ k.y * BOILS + k.x ], boils[ k.y * BOILS + j.x ], f.x ), mix( boils[ j.y * BOILS + k.x ], boils[ j.y * BOILS + j.x ], f.x ), f.y );

}

fn limited( a: f32, b: f32 ) -> f32 {

	return select( 0.0, 2.0 * a * b / ( a + b ), a * b > 0.0 );

}

// What crosses the side between a cell and the next one along `d`, for the layer ( x ) and for air and stir ( yz ).
fn across( q: vec2i, d: vec2i ) -> vec4f {

	let a = at( q );
	let b = at( q + d );
	let along = vec2f( d );
	let x = P.corner + ( vec2f( q ) + 0.5 + 0.5 * along ) * P.cell;
	let carried = dot( 0.5 * ( flow_at( q ).xy + flow_at( q + d ).xy ), along );
	let u = carried + dot( boil_at( x ), along ) * P.boil * sqrt( max( 0.5 * ( a.z + b.z ), 0.0 ) );
	let c = u * P.dt / P.cell;
	var f: f32;

	if ( u > 0.0 ) {

		f = a.x + 0.5 * ( 1.0 - c ) * limited( a.x - at( q - d ).x, b.x - a.x );

	} else {

		f = b.x - 0.5 * ( 1.0 + c ) * limited( at( q + 2 * d ).x - b.x, b.x - a.x );

	}

	// Pressed together, bubbles push back.
	let over = max( 0.5 * ( a.x + b.x ) / P.full - 1.0, 0.0 );
	let push = min( P.press * over, 0.2 * P.cell * P.cell / P.dt ) * ( b.x - a.x ) / P.cell;
	let rest = select( b, a, carried > 0.0 );

	// No cell can give more than it holds, whichever of its four sides asks.
	let most = 0.24 * P.cell / P.dt;
	return vec4f( clamp( u * f - push, - most * b.x, most * a.x ), carried * rest.yzw );

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let w = flow_at( q );
	var s = at( q ) - P.dt / P.cell * ( across( q, vec2i( 1, 0 ) ) - across( q - vec2i( 1, 0 ), vec2i( 1, 0 ) ) + across( q, vec2i( 0, 1 ) ) - across( q - vec2i( 0, 1 ), vec2i( 0, 1 ) ) );
	s = max( s, vec4f( 0.0 ) );

	let up = s.y * ( 1.0 - exp( - P.rise * P.dt ) );
	s.y += ( 1.0 - P.spill ) * w.z * P.dt - up;
	s.z = ( s.z + w.w * P.dt ) * exp( - P.calm * P.dt );
	s.x += up + P.spill * w.z * P.dt;

	// A layer bursts from the top; where little of it is left, the films between the bubbles have drained.
	let t = s.x / P.full;
	s.x = max( s.x - P.dt * P.burst * P.full * ( t + P.thin * t / ( 1.0 + 30.0 * t * t ) ), 0.0 );
	next[ id.y * P.cells.x + id.x ] = s;

}
