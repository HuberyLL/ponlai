// grain.wgsl: how the fine pattern in foam goes with the water. The cells cannot carry a pattern as fine as they are: handed on from
// cell to cell it is a blur within a second. How far the water in a cell has come since a moment ago is smooth, so it can be handed
// on, and a fixed pattern is looked up at the place it set out from (cover.wgsl). Two such journeys are kept; each sets out anew
// while the other is in its middle, and counts for nothing just then, so that no one sees it happen.
//!use common.wgsl
//!use tiles.wgsl
//!use flows.wgsl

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
@group( 0 ) @binding( 3 ) var<storage, read> flow: array<vec2u>;		// the water's velocity; the third below 0 where the ground is bare
@group( 0 ) @binding( 4 ) var<storage, read> sides: array<u32>;		// the boils', on the cells' right and upper sides

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return u32( c.y ) * P.cells.x + u32( c.x );

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_id ) own_place: vec3u ) {

	let id = cell_of( group, own_place );
	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let u = flow_of( flow[ index( q ) ] ).xy + 0.5 * ( sides_of( sides[ index( q ) ] ) + vec2f( sides_of( sides[ index( q - vec2i( 1, 0 ) ) ] ).x, sides_of( sides[ index( q - vec2i( 0, 1 ) ) ] ).y ) );
	let whole = - u * P.dt / P.cell;
	let steps = strides( length( whole ) );
	var p = vec2f( q );

	// Not past the last water on the way: bare ground sends none ( foam.wgsl's drift ).
	for ( var k = 1u; k <= steps; k ++ ) {

		let there = vec2f( q ) + whole * f32( k ) / f32( steps );
		if ( flow_of( flow[ index( vec2i( round( there ) ) ) ] ).z < 0.0 ) { break; }
		p = there;

	}

	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let near = array<vec2f, 2>( 1.0 - f, f );
	var g = vec4f( 0.0 );
	var wet = 0.0;

	for ( var v = 0; v < 2; v ++ ) {

		for ( var h = 0; h < 2; h ++ ) {

			let k = index( i + vec2i( h, v ) );
			if ( flow_of( flow[ k ] ).z < 0.0 ) { continue; }
			let m = near[ h ].x * near[ v ].y;
			g += m * last[ k ];
			wet += m;

		}

	}

	g = select( last[ index( q ) ], g / max( wet, 1e-4 ), wet > 0.001 ) + vec4f( u, u ) * P.dt;

	let at = fract( P.time / P.anew + vec2f( 0.0, 0.5 ) );

	// (where nothing was to be done for a while the journeys were not told: as far as the water there would have come as it runs now)
	if ( id.z > 1u ) { g = P.anew * vec4f( u * at.x, u * at.y ); }

	if ( at.x < P.dt / P.anew ) { g = vec4f( 0.0, 0.0, g.zw ); }
	if ( at.y < P.dt / P.anew ) { g = vec4f( g.xy, 0.0, 0.0 ); }
	next[ index( q ) ] = g;

}
