// level.wgsl: the shore's water (shore.wgsl) made ready to be drawn: the surface's height, run on level under the dry ground
// beside it so that the water's edge falls where the finest ground says and not where a cell ends; the depth; the velocity in
// the cells' middles, run on as well: were it none there, all that is read between the cells would slow down towards the edge, and
// what floats would never come up to the tip of a wash.
//
// Where water falls (brinks.wgsl), what runs thin down steep ground is told apart: it is no part of the pool beside it, whose level runs on under it as under dry ground,
// but a film on the ground, however that lies. Its cells hold -2 less its depth.
//!use brinks.wgsl
//!use tiles.wgsl

struct Level {
	cells: vec2u,
	dry: f32,			// a film thinner than this is only wet ground
	films: f32,			// water thinner than this on steep ground is told as a film; 0: none is
	far: i32,			// `run_on`: how far off the cells lie that one asks
	slack: vec3i,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Level;
@group( 0 ) @binding( 1 ) var<storage, read> bed: array<vec2f>;
@group( 0 ) @binding( 2 ) var<storage, read> water: array<vec4f>;
@group( 0 ) @binding( 3 ) var<storage, read> last: array<vec4f>;
@group( 0 ) @binding( 4 ) var<storage, read_write> next: array<vec4f>;	// height, depth ( -1 where no water is near, under that a film's ), velocity

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return u32( c.y ) * P.cells.x + u32( c.x );

}

// What falls down a wall is no layer of water: a cell that it falls onto and off again has no surface.
fn falling( q: vec2i ) -> bool {

	let i = index( q );
	let own = vec2f( bed[ i ].x, water[ i ].x );
	var onto = false;
	var off = false;

	for ( var k = 0u; k < 2u; k ++ ) {

		let d = select( vec2i( 0, 1 ), vec2i( 1, 0 ), k == 0u );
		let j = index( q + d );
		let l = index( q - d );
		let past = falls_between( u32( bed[ i ].y ) >> ( 2u * k ), own, vec2f( bed[ j ].x, water[ j ].x ) );
		let before = falls_between( u32( bed[ l ].y ) >> ( 2u * k ), vec2f( bed[ l ].x, water[ l ].x ), own );
		off = off || past > 0 || before < 0;
		onto = onto || past < 0 || before > 0;

	}

	return onto && off;

}

@compute @workgroup_size( 8, 8 )
fn start( @builtin( workgroup_id ) tile: vec3u, @builtin( local_invocation_id ) own: vec3u ) {

	let id = cell_in( tile, own );
	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = index( q );
	let w = water[ i ];
	let u = 0.5 * vec2f( w.y + water[ index( q - vec2i( 1, 0 ) ) ].y, w.z + water[ index( q - vec2i( 0, 1 ) ) ].z );
	next[ i ] = select( vec4f( bed[ i ].x - 0.05, - 1.0, 0.0, 0.0 ), vec4f( bed[ i ].x + w.x, w.x, u ), w.x > P.dry && ! falling( q ) );

	if ( w.x > P.dry && w.x < P.films ) {

		// (steep: against any of the cells round it; and no edge of a water that stands as high beside it)
		var drop = 0.0;
		var beside = false;

		for ( var k = 0; k < 4; k ++ ) {

			let j = index( q + select( vec2i( 0, 2 * k - 5 ), vec2i( 2 * k - 1, 0 ), k < 2 ) );
			drop = max( drop, abs( bed[ j ].x - bed[ i ].x ) );
			beside = beside || ( water[ j ].x > 0.5 * P.films && abs( bed[ j ].x + water[ j ].x - bed[ i ].x - w.x ) < 0.5 * P.films );

		}

		if ( ! beside && drop > w.x + 0.5 * P.films ) { next[ i ] = vec4f( bed[ i ].x - 0.05, - 2.0 - w.x, u ); }

	}

}

@compute @workgroup_size( 8, 8 )
fn run_on( @builtin( workgroup_id ) tile: vec3u, @builtin( local_invocation_id ) own: vec3u ) {

	let id = cell_in( tile, own );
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

				let k = last[ index( q + P.far * vec2i( u, v ) ) ];
				if ( k.y >= 0.0 ) { sum += k.x; flow += k.zw; n += 1.0; }

			}

		}

		// Under the ground beside the water, never above it.
		if ( n > 0.0 ) {

			// (a pool meets flat ground so slowly that a few millimetres here shift its edge by a whole cell: where it stands lower than that ground, it keeps its level)
			let over = sum / n - bed[ i ].x;
			let level = min( sum / n, bed[ i ].x - 0.004 * select( 1.0, smoothstep( 0.0, 0.004, over ), P.films > 0.0 ) );
			s = select( vec4f( level, 0.0, flow / n ), vec4f( level, s.yzw ), s.y < - 1.5 );

		}

	}

	next[ i ] = s;

}
