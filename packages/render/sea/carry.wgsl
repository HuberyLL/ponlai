// carry.wgsl: hands the shore's water (level.wgsl, shore.wgsl) to the foam (foam.wgsl), whose cells are finer: how the water under
// each cell of foam moves, how much air and stirring a breaking front holds, and where the finest ground stands dry. And how wet
// the ground is that the water has left.
//!use common.wgsl
//!use tiles.wgsl
//!use flows.wgsl

struct Carry {
	cells: vec2u,			// the foam's field
	cell: f32,
	air: f32,				// metres of air in a front that rises as fast as its wave runs
	corner: vec2f,
	stir: f32,				// its stirring, as a share of the wave's speed squared
	ragged: f32,			// how far a front's lobes run ahead or stay behind, in metres
	from_cells: vec2u,		// the shore's
	from_cell: f32,
	time: f32,
	from_corner: vec2f,
	dry: f32,				// a film thinner than this no longer floats foam
	dt: f32,
	film: f32,				// seconds for which left ground still shines
	damp: f32,				// and stays dark
	uneven: f32,			// how ragged a front's edge is, as a share of its breadth
	torn: f32,				// the mixing length, as a share of the depth, by which water that shears stirs itself
	lip: f32,				// a front holds air only where it rises faster than this share of its wave's speed: at its foremost part
	ride: vec2f,			// how the fronts run, m/s: their lumps ride with them
	beats: f32,				// metres of air that the spray beats into the water for each drop that has fallen on a m² of late ( spray.wgsl )
	rubs: f32,				// the stirring that the ground makes in the water running over it, as a share of its speed squared
	apart: f32,				// two cells whose surfaces lie further apart than this are not one water ( falls.wgsl ); 0: there are no such
	spats: f32,				// how much of a cell of the shore's one small drop wets, where any fall
	holds: f32,				// no more air than this share of its depth is beaten into the water
	gouts: f32,				// 0 … 1: how unevenly a front that stands in a stream beats it in
	spills: f32,			// how fast what a fall has driven down runs off where it comes up again, m/s down a slope of 1 of it; 0: nothing falls
	rivers: f32,			// 1: the last bit of a height in `ground` says whether the water over it is a river's, whose foam is another ( flows.wgsl )
	slack: vec2f,
	river: vec4f,			// there: `ragged`, `holds`, `gouts`, `rubs`
};

@group( 0 ) @binding( 0 ) var<uniform> P: Carry;
@group( 0 ) @binding( 1 ) var<storage, read> water: array<vec4f>;		// level.wgsl's: the surface run on under dry ground, the depth, the velocity
@group( 0 ) @binding( 2 ) var<storage, read> front: array<vec2f>;		// shore.wgsl's
@group( 0 ) @binding( 3 ) var<storage, read> ground: array<f32>;		// the height under each cell of foam
@group( 0 ) @binding( 4 ) var<storage, read_write> flow: array<vec2u>;
@group( 0 ) @binding( 5 ) var<storage, read_write> wet: array<vec2f>;	// shine, darkness; all of it shines at the start, or the first step takes the whole sea for the tip of a wash
@group( 0 ) @binding( 6 ) var<storage, read_write> deep: array<vec2f>;	// the water's depth over that ground, 0 where it is bare; and the depth that the shore's cells hold there
@group( 0 ) @binding( 7 ) var<storage, read> landed: array<u32>;		// spray.wgsl's or falls.wgsl's: drops in units of 1/256, and from the 24th bit on, where there are spats, how often the ground was splashed
@group( 0 ) @binding( 8 ) var<storage, read> boil: array<vec2f>;		// falls.wgsl's: how much comes up there, and the heap that it makes

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.from_cells ) - 1 );
	return u32( c.y ) * P.from_cells.x + u32( c.x );

}

// How much higher that heap is on one side of a cell than on the other, two cells off. Dry ground has none, and what stands much higher or lower is another water: there it goes on as in the cell itself.
fn leans( q: vec2i, e: vec2i ) -> f32 {

	let own = index( q );
	let sides = vec2u( index( q + e ), index( q - e ) );
	let near = vec2<bool>( water[ sides.x ].y > 0.0 && abs( water[ sides.x ].x - water[ own ].x ) < 2.0 * P.from_cell, water[ sides.y ].y > 0.0 && abs( water[ sides.y ].x - water[ own ].x ) < 2.0 * P.from_cell );
	if ( water[ own ].y <= 0.0 && ! all( near ) ) { return 0.0; }
	return boil[ select( own, sides.x, near.x ) ].y - boil[ select( own, sides.y, near.y ) ].y;

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_id ) own_place: vec3u ) {

	let id = cell_of( group, own_place );
	if ( any( id.xy >= P.cells ) ) { return; }

	let at = id.y * P.cells.x + id.x;
	let river = P.rivers > 0.0 && ( bitcast<u32>( ground[ at ] ) & 1u ) > 0u;
	let kind = select( vec4f( P.ragged, P.holds, P.gouts, P.rubs ), P.river, river );
	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	let p = ( x - P.from_corner ) / P.from_cell - 0.5;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let a = spline( f.x );
	let b = spline( f.y );
	let da = tilt( f.x );
	let db = tilt( f.y );
	let own_cell = water[ index( vec2i( floor( p + 0.5 ) ) ) ];

	if ( own_cell.y < - 1.5 ) {

		// A film down steep ground wets it and carries no foam.
		wet[ at ] = vec2f( 1.0 );
		deep[ at ] = vec2f( 0.0 );
		flow[ at ] = as_flow( vec4f( 0.0, 0.0, - 1.0, 0.0 ) );
		return;

	}

	var w = vec4f( 0.0 );
	var fall = vec2f( 0.0 );
	var ux = vec2f( 0.0 );
	var uy = vec2f( 0.0 );

	for ( var v = 0; v < 4; v ++ ) {

		for ( var u = 0; u < 4; u ++ ) {

			var q = water[ index( i + vec2i( u - 1, v - 1 ) ) ];
			if ( q.y < - 1.5 ) { q.y = 0.0; }
			if ( P.apart > 0.0 && abs( q.x - own_cell.x ) > P.apart ) { q = own_cell; }
			w += a[ u ] * b[ v ] * q;
			let t = vec2f( da[ u ] * b[ v ], a[ u ] * db[ v ] ) / P.from_cell;
			fall -= t * q.x;
			ux += t.x * q.zw;
			uy += t.y * q.zw;

		}

	}

	let steep = length( fall );
	var h = w.x - ground[ at ] + select( clings( w.x, w.y, ground[ at ], steep ), 0.0, P.apart > 0.0 );

	// The thinnest films come and go from step to step. Ground is bare when nothing has run over it for a moment.
	let bare = exp( - 0.1 / P.film );
	var tip = 0.0;

	if ( h < P.dry ) {

		// What the water left shines for a while, stays dark for longer.
		wet[ at ] *= exp( - P.dt * f32( id.z ) / vec2f( P.film, P.damp ) );
		if ( P.spats > 0.0 ) { wet[ at ] += ( 1.0 - wet[ at ] ) * ( 1.0 - exp( - P.spats * vec2f( 0.5, 1.0 ) * f32( landed[ index( vec2i( floor( p + 0.5 ) ) ) ] >> 24u ) ) ); }

		// (a splash makes ground shine too, but no water stands there)
		if ( wet[ at ].x < bare || ( P.spats > 0.0 && w.x < ground[ at ] - 0.02 ) ) {

			deep[ at ] = vec2f( 0.0 );
			flow[ at ] = as_flow( vec4f( 0.0, 0.0, - 1.0, 0.0 ) );
			return;

		}

	} else {

		tip = select( 0.0, 1.0, wet[ at ].x < bare );
		wet[ at ] = vec2f( 1.0 );

	}

	h = max( h, P.dry );
	deep[ at ] = vec2f( h, max( w.y, 0.0 ) );

	// A front comes down in lobes, which ride with it and change slowly.
	let ahead = select( vec2f( 0.0, 1.0 ), fall / max( steep, 1e-4 ), steep > 0.02 );
	let y = x - P.ride * P.time;
	let lobe = noise2( y * 0.4, 21u ) + 0.7 * noise2( y * 1.1 + vec2f( 0.0, 0.5 * P.time ), 22u ) + 0.45 * noise2( y * 2.9 + vec2f( 1.1 * P.time, 0.0 ), 23u );
	let r = p - ahead * kind.x * lobe / P.from_cell;
	let j = vec2i( floor( r ) );
	let c = spline( r.x - floor( r.x ) );
	let d = spline( r.y - floor( r.y ) );
	var share = 0.0;
	var rise = 0.0;
	var fell = 0.0;

	for ( var v = 0; v < 4; v ++ ) {

		for ( var u = 0; u < 4; u ++ ) {

			let n = index( j + vec2i( u - 1, v - 1 ) );
			let q = front[ n ];
			share += c[ u ] * d[ v ] * q.x;
			rise += c[ u ] * d[ v ] * q.x * max( q.y, 0.0 );
			if ( P.beats > 0.0 ) { fell += c[ u ] * d[ v ] * f32( landed[ n ] & 0xffffffu ); }

		}

	}

	// The front is a heap of water and air rolling over what lies before it, so its edge is an edge.
	let tooth = noise2( y * 6.0 + vec2f( 0.0, 2.0 * P.time ), 24u ) + 0.6 * noise2( y * 14.0 - vec2f( 4.0 * P.time, 0.0 ), 25u );
	let edge = smoothstep( 0.4, 0.52, share + P.uneven * tooth );
	let pace = sqrt( G * max( h, 0.05 ) );
	let fast = rise / ( max( share, 0.05 ) * pace );
	let uneven = clamp( 0.8 + 0.7 * lobe + 0.5 * tooth, 0.0, 2.0 );
	let force = min( fast, 1.5 ) * edge * smoothstep( P.lip, P.lip + 0.3, fast ) * mix( 1.0, uneven, kind.z );
	let shear = sqrt( 2.0 * ( ux.x * ux.x + uy.y * uy.y ) + ( ux.y + uy.x ) * ( ux.y + uy.x ) );
	let own = P.torn * min( h, 1.0 ) * shear;
	// Spray that falls back comes down in gouts, and each drives air under and stirs the water it hits.
	let beaten = min( P.beats * fell / ( 256.0 * P.from_cell * P.from_cell ) * uneven, 1.0 );
	// The tip of a film that runs out over bare ground is a front too, a small one: what comes from behind rolls over it.
	tip *= smoothstep( 0.3, 1.0, length( w.zw ) );
	// (one layer of water cannot tell of that: under a fall its water goes down, and up again round it, and over the pool it runs away from there)
	var off = vec2f( 0.0 );

	if ( P.spills > 0.0 ) {

		let n = vec2i( floor( p + 0.5 ) );
		let e = vec2i( 2, 0 );
		off = - P.spills / ( 4.0 * P.from_cell ) * vec2f( leans( n, e.xy ), leans( n, e.yx ) ) * smoothstep( 0.02, 0.12, h ) * ( 1.0 + 0.5 * lobe );

	}

	flow[ at ] = as_flow( vec4f( w.zw + off, min( max( P.air * max( force, tip ), beaten ), kind.y * h ), as_other( max( max( P.stir * pace * pace * force, own * own ), max( 0.5 * beaten, kind.w * dot( w.zw, w.zw ) ) ), river ) ) );

}
