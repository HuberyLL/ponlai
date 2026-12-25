// level.wgsl: the shore's water (shore.wgsl) made ready to be drawn: the surface's height, run on level under the dry ground
// beside it so that the water's edge falls where the finest ground says and not where a cell ends; the depth; the velocity in
// the cells' middles, run on as well: were it none there, all that is read between the cells would slow down towards the edge, and
// what floats would never come up to the tip of a wash.

struct Level {
	cells: vec2u,
	dry: f32,			// a film thinner than this is only wet ground
	slack: u32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Level;
@group( 0 ) @binding( 1 ) var<storage, read> bed: array<vec2f>;
@group( 0 ) @binding( 2 ) var<storage, read> water: array<vec4f>;
@group( 0 ) @binding( 3 ) var<storage, read> last: array<vec4f>;
@group( 0 ) @binding( 4 ) var<storage, read_write> next: array<vec4f>;	// height, depth ( -1 where no water is near ), velocity

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return u32( c.y ) * P.cells.x + u32( c.x );

}

@compute @workgroup_size( 8, 8 )
fn start( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = index( q );
	let w = water[ i ];
	let u = 0.5 * vec2f( w.y + water[ index( q - vec2i( 1, 0 ) ) ].y, w.z + water[ index( q - vec2i( 0, 1 ) ) ].z );
	next[ i ] = select( vec4f( bed[ i ].x - 0.05, - 1.0, 0.0, 0.0 ), vec4f( bed[ i ].x + w.x, w.x, u ), w.x > P.dry );

}

@compute @workgroup_size( 8, 8 )
fn run_on( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = index( q );
	var s = last[ i ];

	if ( s.y < 0.0 ) {

		var sum = 0.0;
		var flow = vec2f( 0.0 );
		var n = 0.0;

		for ( var v = - 1; v < 2; v ++ ) {

			for ( var u = - 1; u < 2; u ++ ) {

				let k = last[ index( q + vec2i( u, v ) ) ];
				if ( k.y >= 0.0 ) { sum += k.x; flow += k.zw; n += 1.0; }

			}

		}

		// Under the ground beside the water, never above it.
		if ( n > 0.0 ) { s = vec4f( min( sum / n, bed[ i ].x - 0.004 ), 0.0, flow / n ); }

	}

	next[ i ] = s;

}
