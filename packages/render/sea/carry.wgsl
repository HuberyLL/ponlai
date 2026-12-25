// carry.wgsl: hands the shore's water (level.wgsl, shore.wgsl) to the foam (foam.wgsl), whose cells are finer: how the water under
// each cell of foam moves, how much air and stirring a breaking front holds, and where the finest ground stands dry. And how wet
// the ground is that the water has left.
//!use common.wgsl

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
};

@group( 0 ) @binding( 0 ) var<uniform> P: Carry;
@group( 0 ) @binding( 1 ) var<storage, read> water: array<vec4f>;		// level.wgsl's: the surface run on under dry ground, the depth, the velocity
@group( 0 ) @binding( 2 ) var<storage, read> front: array<vec2f>;		// shore.wgsl's
@group( 0 ) @binding( 3 ) var<storage, read> ground: array<f32>;		// the height under each cell of foam
@group( 0 ) @binding( 4 ) var<storage, read_write> flow: array<vec4f>;
@group( 0 ) @binding( 5 ) var<storage, read_write> wet: array<vec2f>;	// shine, darkness; all of it shines at the start, or the first step takes the whole sea for the tip of a wash
@group( 0 ) @binding( 6 ) var<storage, read_write> deep: array<vec2f>;	// the water's depth over that ground, 0 where it is bare; and the depth that the shore's cells hold there
@group( 0 ) @binding( 7 ) var<storage, read> landed: array<u32>;		// spray.wgsl's: drops in units of 1/256

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.from_cells ) - 1 );
	return u32( c.y ) * P.from_cells.x + u32( c.x );

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let at = id.y * P.cells.x + id.x;
	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	let p = ( x - P.from_corner ) / P.from_cell - 0.5;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let a = spline( f.x );
	let b = spline( f.y );
	let da = tilt( f.x );
	let db = tilt( f.y );
	var w = vec4f( 0.0 );
	var fall = vec2f( 0.0 );
	var ux = vec2f( 0.0 );
	var uy = vec2f( 0.0 );

	for ( var v = 0; v < 4; v ++ ) {

		for ( var u = 0; u < 4; u ++ ) {

			let q = water[ index( i + vec2i( u - 1, v - 1 ) ) ];
			w += a[ u ] * b[ v ] * q;
			let t = vec2f( da[ u ] * b[ v ], a[ u ] * db[ v ] ) / P.from_cell;
			fall -= t * q.x;
			ux += t.x * q.zw;
			uy += t.y * q.zw;

		}

	}

	let steep = length( fall );
	var h = w.x - ground[ at ] + clings( w.x, w.y, ground[ at ], steep );

	// The thinnest films come and go from step to step. Ground is bare when nothing has run over it for a moment.
	let bare = exp( - 0.1 / P.film );
	var tip = 0.0;

	if ( h < P.dry ) {

		// What the water left shines for a while, stays dark for longer.
		wet[ at ] *= exp( - P.dt / vec2f( P.film, P.damp ) );

		if ( wet[ at ].x < bare ) {

			deep[ at ] = vec2f( 0.0 );
			flow[ at ] = vec4f( 0.0, 0.0, - 1.0, 0.0 );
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
	let r = p - ahead * P.ragged * lobe / P.from_cell;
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
			if ( P.beats > 0.0 ) { fell += c[ u ] * d[ v ] * f32( landed[ n ] ); }

		}

	}

	// The front is a heap of water and air rolling over what lies before it, so its edge is an edge.
	let tooth = noise2( y * 6.0 + vec2f( 0.0, 2.0 * P.time ), 24u ) + 0.6 * noise2( y * 14.0 - vec2f( 4.0 * P.time, 0.0 ), 25u );
	let edge = smoothstep( 0.4, 0.52, share + P.uneven * tooth );
	let pace = sqrt( G * max( h, 0.05 ) );
	let fast = rise / ( max( share, 0.05 ) * pace );
	let force = min( fast, 1.5 ) * edge * smoothstep( P.lip, P.lip + 0.3, fast );
	let shear = sqrt( 2.0 * ( ux.x * ux.x + uy.y * uy.y ) + ( ux.y + uy.x ) * ( ux.y + uy.x ) );
	let own = P.torn * min( h, 1.0 ) * shear;
	// Spray that falls back comes down in gouts, and each drives air under and stirs the water it hits.
	let beaten = min( P.beats * fell / ( 256.0 * P.from_cell * P.from_cell ) * clamp( 0.8 + 0.7 * lobe + 0.5 * tooth, 0.0, 2.0 ), 1.0 );
	// The tip of a film that runs out over bare ground is a front too, a small one: what comes from behind rolls over it.
	tip *= smoothstep( 0.3, 1.0, length( w.zw ) );
	flow[ at ] = vec4f( w.zw, max( P.air * max( force, tip ), beaten ), max( max( P.stir * pace * pace * force, own * own ), max( 0.5 * beaten, P.rubs * dot( w.zw, w.zw ) ) ) );

}
