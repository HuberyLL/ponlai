// silt.wgsl: the sand that waves beat up from the bed. A front that breaks lifts it in puffs, fast shallow water keeps scouring;
// the water carries it, turbulence spreads it, and it sinks the sooner the less water it hangs in. It clouds the water, which is
// why the sea off a beach is never one even green. A river can bring such a cloud with it, the white dust of chalk: then it hangs in
// all the water that stands high, comes down with what falls and spreads from there. One number for each cell of the shore's water: 0 clear, 1 thick.
//!use common.wgsl

struct Silt {
	cells: vec2u,
	cell: f32,
	dt: f32,
	corner: vec2f,
	time: f32,
	lifts: f32,			// how fast a breaking front clouds the water, 1/s
	scours: f32,		// and a current, for each (m/s)² of its rubbing speed squared over the least that moves sand
	sinks: f32,			// how fast the grains fall, m/s
	spreads: f32,		// m²/s
	puff: f32,			// the size of a puff, in metres
	brings: f32,		// how thick it is in water that stands higher than `above` and in what falls down from there; 0: none comes so
	above: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Silt;
@group( 0 ) @binding( 1 ) var<storage, read> water: array<vec4f>;		// level.wgsl's: height, depth, velocity
@group( 0 ) @binding( 2 ) var<storage, read> front: array<vec2f>;		// shore.wgsl's: breaking or not, how fast the surface rises
@group( 0 ) @binding( 3 ) var<storage, read> last: array<f32>;
@group( 0 ) @binding( 4 ) var<storage, read_write> next: array<f32>;
@group( 0 ) @binding( 7 ) var<storage, read> boil: array<vec2f>;		// how much of what fell comes up there now, metres (falls.wgsl)

const MOVES = 1.8e-4;		// the rubbing speed, squared, that just moves fine sand, m²/s² (Shields)
const COMES_UP = 2.5;		// how long what fell takes to come up again, s (falls.wgsl)

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return u32( c.y ) * P.cells.x + u32( c.x );

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = index( q );
	let w = water[ i ];

	if ( w.y <= 0.002 ) {

		next[ i ] = 0.0;
		return;

	}

	let p = vec2f( q ) - w.zw * P.dt / P.cell;
	let j = vec2i( floor( p ) );
	let f = p - floor( p );
	var c = mix( mix( last[ index( j ) ], last[ index( j + vec2i( 1, 0 ) ) ], f.x ), mix( last[ index( j + vec2i( 0, 1 ) ) ], last[ index( j + vec2i( 1, 1 ) ) ], f.x ), f.y );
	c += P.spreads * P.dt / ( P.cell * P.cell ) * ( last[ index( q + vec2i( 1, 0 ) ) ] + last[ index( q - vec2i( 1, 0 ) ) ] + last[ index( q + vec2i( 0, 1 ) ) ] + last[ index( q - vec2i( 0, 1 ) ) ] - 4.0 * last[ i ] );

	let x = P.corner + ( vec2f( q ) + 0.5 ) * P.cell;
	let puffs = max( 0.55 + 0.6 * noise2( x / P.puff + vec2f( 0.0, 0.13 * P.time ), 71u ) + 0.4 * noise2( x / P.puff * 2.3 - vec2f( 0.21 * P.time, 0.0 ), 72u ), 0.0 );
	let h = max( w.y, 0.04 );
	let beats = front[ i ].x * min( max( front[ i ].y, 0.0 ) / sqrt( G * h ), 1.0 );
	let rubs = max( 0.0032 * dot( w.zw, w.zw ) / pow( h, 0.3333 ) - MOVES, 0.0 );
	let up = P.lifts * beats + P.scours * rubs / h;
	c = ( c + P.dt * up * puffs * 1.5 ) / ( 1.0 + P.dt * ( up * puffs + P.sinks / h ) );
	if ( P.brings > 0.0 ) { c = select( mix( c, P.brings, 1.0 - exp( - P.dt * boil[ i ].x / ( COMES_UP * h ) ) ), P.brings, w.x > P.above ); }
	next[ i ] = clamp( c, 0.0, 1.5 );

}

// As a picture: how much hangs over a place, for all depths alike.
struct Hung { cells: vec2u, slack: vec2u };

@group( 0 ) @binding( 5 ) var<uniform> Q: Hung;
@group( 0 ) @binding( 6 ) var into: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size( 8, 8 )
fn lay( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= Q.cells ) ) { return; }
	textureStore( into, id.xy, vec4f( clamp( last[ id.y * Q.cells.x + id.x ], 0.0, 1.5 ), 0.0, 0.0, 1.0 ) );

}
