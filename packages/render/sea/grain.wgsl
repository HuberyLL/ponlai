// grain.wgsl: how the fine pattern in foam goes with the water. The cells cannot carry a pattern as fine as they are: handed on from
// cell to cell it is a blur within a second. How far the water in a cell has come since a moment ago is smooth, so it can be handed
// on, and a fixed pattern is looked up at the place it set out from (cover.wgsl). Two such journeys are kept; each sets out anew
// while the other is in its middle, and counts for nothing just then, so that no one sees it happen.
//!use common.wgsl

struct Grain {
	cells: vec2u,
	cell: f32,
	dt: f32,
	time: f32,
	anew: f32,			// how long a journey lasts, s
	slack: vec2f,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Grain;
@group( 0 ) @binding( 1 ) var<storage, read> last: array<vec4f>;		// the two journeys, in metres
@group( 0 ) @binding( 2 ) var<storage, read_write> next: array<vec4f>;
@group( 0 ) @binding( 3 ) var<storage, read> flow: array<vec4f>;		// the water's velocity
@group( 0 ) @binding( 4 ) var<storage, read> sides: array<vec2f>;		// the boils', on the cells' right and upper sides

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return u32( c.y ) * P.cells.x + u32( c.x );

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let u = flow[ index( q ) ].xy + 0.5 * ( sides[ index( q ) ] + vec2f( sides[ index( q - vec2i( 1, 0 ) ) ].x, sides[ index( q - vec2i( 0, 1 ) ) ].y ) );
	let p = vec2f( q ) - u * P.dt / P.cell;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	var g = mix( mix( last[ index( i ) ], last[ index( i + vec2i( 1, 0 ) ) ], f.x ), mix( last[ index( i + vec2i( 0, 1 ) ) ], last[ index( i + 1 ) ], f.x ), f.y ) + vec4f( u, u ) * P.dt;

	let at = fract( P.time / P.anew + vec2f( 0.0, 0.5 ) );
	if ( at.x < P.dt / P.anew ) { g = vec4f( 0.0, 0.0, g.zw ); }
	if ( at.y < P.dt / P.anew ) { g = vec4f( g.xy, 0.0, 0.0 ); }
	next[ index( q ) ] = g;

}
