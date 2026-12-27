// foaming.wgsl: what the fields of foam near the eye ( Foams.ts ) are given and what they begin with: the water of the finest window over each
// place, as one piece of shore; the ground under their own cells; and where a field has only just come to, what the next wider one knows there.
//
// They think as the pipeline's sea does: x to the east, y to the north, heights over the still sea ( bed.wgsl ).
//!use common.wgsl
//!use tiles.wgsl
//!use coast.wgsl
//!use rivers.wgsl

// ---- the water over a field, in cells of the finest window that is not too fine for it

struct Gather {
	place: array<vec4f, 3>,		// of each window: where its first corner lies, how wide a cell is, how much of it counts
	cells: vec2u,
	cell: f32,
	side: f32,					// how many cells a window has on a side
	corner: vec2f,
	slack: vec2f,
};

@group( 0 ) @binding( 0 ) var<uniform> A: Gather;
@group( 0 ) @binding( 1 ) var<storage, read> water_a: array<vec4f>;		// level.wgsl's: the surface run on under dry ground, the depth, the velocity
@group( 0 ) @binding( 2 ) var<storage, read> water_b: array<vec4f>;
@group( 0 ) @binding( 3 ) var<storage, read> water_c: array<vec4f>;
@group( 0 ) @binding( 4 ) var<storage, read> front_a: array<vec2f>;		// shore.wgsl's: whether it breaks, how fast the surface rises
@group( 0 ) @binding( 5 ) var<storage, read> front_b: array<vec2f>;
@group( 0 ) @binding( 6 ) var<storage, read> front_c: array<vec2f>;
@group( 0 ) @binding( 7 ) var<storage, read_write> water_out: array<vec4f>;
@group( 0 ) @binding( 8 ) var<storage, read_write> front_out: array<vec2f>;

fn water_of( k: u32, i: u32 ) -> vec4f { if ( k == 0u ) { return water_a[ i ]; } if ( k == 1u ) { return water_b[ i ]; } return water_c[ i ]; }
fn front_of( k: u32, i: u32 ) -> vec2f { if ( k == 0u ) { return front_a[ i ]; } if ( k == 1u ) { return front_b[ i ]; } return front_c[ i ]; }

@compute @workgroup_size( 8, 8 )
fn gather( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= A.cells ) ) { return; }

	let x = A.corner + ( vec2f( id.xy ) + 0.5 ) * A.cell;
	let n = i32( A.side );
	var left = 1.0;
	var sum = vec4f( 0.0 );
	var breaks = vec2f( 0.0 );
	var stands = 0.0;		// how much of it is told by cells that know a level

	for ( var k = 0u; k < 3u; k ++ ) {

		let w = A.place[ k ];
		if ( w.w <= 0.0 || left <= 0.0 ) { continue; }
		let p = ( x - w.xy ) / w.z;
		let edge = min( min( p.x, p.y ), min( A.side - p.x, A.side - p.y ) ) / A.side;
		// (as shallows.wgsl does, so that the foam goes with the water that is seen)
		let share = left * smoothstep( 0.02, 0.12, edge );
		if ( share <= 0.0 ) { continue; }
		left -= share;
		// (where its cells are these ones it is one of them, else what lies between four)
		let r = p - 0.5 + 1e-3;
		let i = vec2i( floor( r ) );
		let f = select( vec2f( 0.0 ), r - floor( r ), w.z > 1.01 * A.cell );

		for ( var c = 0; c < 4; c ++ ) {

			let o = vec2i( c & 1, c >> 1u );
			let much = share * select( 1.0 - f.x, f.x, o.x == 1 ) * select( 1.0 - f.y, f.y, o.y == 1 );
			if ( much <= 0.0 ) { continue; }
			let q = clamp( i + o, vec2i( 0 ), vec2i( n - 1 ) );
			let at = u32( q.y * n + q.x );
			let one = water_of( k, at );
			breaks += much * front_of( k, at );
			if ( one.y > - 0.5 ) { sum += much * one; stands += much; }

		}

	}

	let i = id.y * A.cells.x + id.x;
	water_out[ i ] = select( vec4f( - 1e3, - 1.0, 0.0, 0.0 ), sum / max( stands, 1e-4 ), stands > 0.3 * ( 1.0 - left ) && left < 1.0 );
	front_out[ i ] = breaks / max( 1.0 - left, 1e-4 );

}

// ---- the ground under each of its cells; the last bit says whether the water over it is a river's ( carry.wgsl )

struct Lay {
	cells: vec2u,
	cell: f32,
	level: f32,				// the still sea's, in the world
	corner: vec2f,
	time: f32,
	reach: f32,				// so far over its rest the sea has come at an open coast in the last hours, metres
	from_cells: vec2u,		// the water's cells ( `gather` )
	from_cell: f32,
	wide_cell: f32,			// the next wider field's; 0: there is none
	from_corner: vec2f,
	wide_corner: vec2f,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Lay;
@group( 0 ) @binding( 9 ) var heights: texture_2d<f32>;
@group( 0 ) @binding( 10 ) var<storage, read_write> ground_out: array<f32>;

@compute @workgroup_size( 8, 8 )
fn lay( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }
	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	let r = riverAt( vec2f( x.x, - x.y ), frame.world.x );
	let own = bitcast<u32>( textureLoad( heights, id.xy, 0 ).x ) & 0xfffffffeu;
	ground_out[ id.y * P.cells.x + id.x ] = bitcast<f32>( own | select( 0u, 1u, r.past < 1.6 ) );

}

// ---- where it has only just come to

@group( 0 ) @binding( 11 ) var<storage, read_write> state: array<vec4f>;	// foam, air, stirring, weakness ( foam.wgsl ); -1 where it is new
@group( 0 ) @binding( 12 ) var<storage, read_write> deep: array<vec2f>;
@group( 0 ) @binding( 13 ) var<storage, read_write> wet: array<vec2f>;
@group( 0 ) @binding( 14 ) var<storage, read> ground: array<f32>;
@group( 0 ) @binding( 15 ) var<storage, read> water: array<vec4f>;
@group( 0 ) @binding( 16 ) var<storage, read> wide_state: array<vec4f>;
@group( 0 ) @binding( 17 ) var<storage, read> wide_wet: array<vec2f>;

@compute @workgroup_size( 8, 8 )
fn fresh( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let i = id.y * P.cells.x + id.x;
	if ( state[ i ].x >= 0.0 ) { return; }

	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	let c = clamp( vec2i( floor( ( x - P.from_corner ) / P.from_cell ) ), vec2i( 0 ), vec2i( P.from_cells ) - 1 );
	let w = water[ u32( c.y ) * P.from_cells.x + u32( c.x ) ];
	let h = w.x - ground[ i ];
	let covered = w.y > 0.0 && h > 0.0015;
	deep[ i ] = vec2f( select( 0.0, h, covered ), max( w.y, 0.0 ) );

	if ( P.wide_cell > 0.0 ) {

		let p = ( x - P.wide_corner ) / P.wide_cell - 0.5;
		let k = vec2i( floor( p ) );
		let a = spline( p.x - floor( p.x ) );
		let b = spline( p.y - floor( p.y ) );
		var s = vec4f( 0.0 );
		var l = vec2f( 0.0 );
		for ( var v = 0; v < 4; v ++ ) { for ( var u = 0; u < 4; u ++ ) {

			let q = vec2u( clamp( k + vec2i( u, v ) - 1, vec2i( 0 ), vec2i( P.cells ) - 1 ) );
			let j = q.y * P.cells.x + q.x;
			s += a[ u ] * b[ v ] * max( wide_state[ j ], vec4f( 0.0 ) );
			l += a[ u ] * b[ v ] * max( wide_wet[ j ], vec2f( 0.0 ) );

		} }
		state[ i ] = s;
		wet[ i ] = select( l, vec2f( 1.0 ), covered );
		return;

	}

	// (nobody knows it: the last waves have left about so much of a net, and the ground is damp as high up as they have come of late)
	let at = vec2f( x.x, - x.y );
	let r = riverAt( at, frame.world.x );
	let comes = comesTo( at );
	var foam = 0.0;
	var damp = 0.0;

	if ( r.past > 1.6 ) {

		damp = clamp( ( 0.35 + P.reach * comes.much - ground[ i ] ) / 0.75, 0.0, 1.0 );
		if ( covered && comes.much > 0.0 && - ground[ i ] < 6.0 ) {

			let now = crestNow( comes, P.time );
			for ( var k = - 1; k <= 0; k ++ ) {

				let crest = crestAt( at, comes, now + k, P.time );
				foam = max( foam, grownAt( crest.size, - ground[ i ] ).y * exp( - max( crest.ago, 0.0 ) / 3.0 ) * smoothstep( 0.0, 0.3, crest.ago ) );

			}

		}

	} else { damp = clamp( ( 0.25 - ground[ i ] + r.level - P.level ) / 0.2, 0.0, 1.0 ); }

	let blots = 0.5 + 0.5 * noise2( x / 2.3, 71u ) + 0.5 * noise2( x / 0.9, 72u );
	state[ i ] = vec4f( 0.016 * foam * max( blots, 0.0 ), 0.0, 0.02 * foam, 0.5 );
	wet[ i ] = select( vec2f( 0.0, damp ), vec2f( 1.0 ), covered );

}

// ---- how the water has left the ground, as a picture ( packages/render/sea/wet.wgsl, for one of several fields )

struct Wet { cells: vec2u, layer: u32, slack: u32 };
@group( 0 ) @binding( 0 ) var<uniform> W: Wet;
@group( 0 ) @binding( 18 ) var<storage, read> wet_now: array<vec2f>;
@group( 0 ) @binding( 19 ) var into: texture_storage_2d_array<rgba16float, write>;

@compute @workgroup_size( 8, 8 )
fn wets( @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_id ) own_place: vec3u ) {

	let id = cell_of( group, own_place );
	if ( any( id.xy >= W.cells ) ) { return; }
	textureStore( into, id.xy, W.layer, vec4f( max( wet_now[ id.y * W.cells.x + id.x ], vec2f( 0.0 ) ), 0.0, 1.0 ) );

}
