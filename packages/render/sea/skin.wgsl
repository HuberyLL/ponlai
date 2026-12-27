// skin.wgsl: the water's surface near the shore at the points of a view's grid: the long waves as the shore moves them
// (shore.wgsl, level.wgsl), out past its open edges those of the open sea; the shorter waves riding on them (maps.wgsl), weaker
// where the water is shallow or foam lies on it; and the foam's own thickness (cover.wgsl). Down a steep rock the water follows the
// ground that the view draws.
//!use read.wgsl
//!use domes.wgsl

struct Skin {
	cells: vec2u,			// the shore's
	cell: f32,
	count: u32,
	corner: vec2f,
	short: f32,				// how much of the shorter waves this place gets
	fade: f32,				// the depth, in lengths of a tile's longest wave, below which it dies away
	sides: vec4f,			// which of the shore's edges are open: west, east, south, north
	rim: f32,				// over how many metres from an open edge the two seas pass into each other
	thick: f32,				// how far foam that can be seen stands above the water, for each `full` of it
	lumps: f32,				// how high a tumbling front heaps up
	time: f32,
	ride: vec2f,			// how the fronts run, m/s: their lumps ride with them (carry.wgsl)
	heads: f32,				// how large the largest of those lumps are, in metres
	small: f32,				// the cells of the small waves of its own that it has (ripples.wgsl), metres; 0: it has none
	small_corner: vec2f,
	small_cells: vec2u,
	apart: f32,				// two cells whose surfaces lie further apart than this are not one water: one falls into the other ( falls.wgsl ); 0: there are no such
	most: f32,				// no more `full` than so many stand above the water
	slack: vec2f,
};

@group( 0 ) @binding( 0 ) var<uniform> S: Sea;
@group( 0 ) @binding( 1 ) var<uniform> P: Skin;
@group( 0 ) @binding( 2 ) var shape: texture_2d_array<f32>;
@group( 0 ) @binding( 3 ) var slope: texture_2d_array<f32>;
@group( 0 ) @binding( 4 ) var<storage, read> water: array<vec4f>;		// level.wgsl's: the surface run on under dry ground, the depth or a film's, the velocity
@group( 0 ) @binding( 5 ) var<storage, read> rest: array<vec4f>;		// x, y, spacing, the height of the ground there ( far down where nobody knows it )
@group( 0 ) @binding( 6 ) var<storage, read> foam: array<vec4f>;		// what drape.wgsl saw at the same points
@group( 0 ) @binding( 7 ) var<storage, read> lost: array<f32>;
@group( 0 ) @binding( 8 ) var<storage, read_write> out: array<vec4f>;	// two for each point: place, the slopes' variance left out; nothing twice, for the points carry the slopes too ( surface.wgsl ); depth ( below nothing far from all water ), the share of the tiles that the picture reads itself
@group( 0 ) @binding( 9 ) var<storage, read> ripples: array<vec2f>;

fn rippled( x: vec2f ) -> f32 {

	if ( P.small <= 0.0 ) { return 0.0; }
	let p = ( x - P.small_corner ) / P.small - 0.5;
	let i = vec2i( floor( p ) );
	let a = spline( p.x - floor( p.x ) );
	let b = spline( p.y - floor( p.y ) );
	var up = 0.0;

	for ( var v = 0; v < 4; v ++ ) {

		for ( var u = 0; u < 4; u ++ ) {

			let q = vec2u( clamp( i + vec2i( u - 1, v - 1 ), vec2i( 0 ), vec2i( P.small_cells ) - 1 ) );
			up += a[ u ] * b[ v ] * ripples[ q.y * P.small_cells.x + q.x ].x;

		}

	}

	return up;

}

// The water that has a level: under a film that is what runs on from beside it.
fn afloat( w: vec4f ) -> vec4f { return vec4f( w.x, select( w.y, 0.0, w.y < - 1.5 ), w.zw ); }

fn water_at( x: vec2f, ground: f32 ) -> vec4f {

	let p = ( x - P.corner ) / P.cell - 0.5;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let a = spline( f.x );
	let b = spline( f.y );
	let da = tilt( f.x );
	let db = tilt( f.y );
	let o = clamp( vec2i( floor( p + 0.5 ) ), vec2i( 0 ), vec2i( P.cells ) - 1 );
	let own = afloat( water[ u32( o.y ) * P.cells.x + u32( o.x ) ] );
	var w = vec4f( 0.0 );
	var fall = vec2f( 0.0 );
	var film = 0.0;

	for ( var v = 0; v < 4; v ++ ) {

		for ( var u = 0; u < 4; u ++ ) {

			let q = clamp( i + vec2i( u - 1, v - 1 ), vec2i( 0 ), vec2i( P.cells ) - 1 );
			let one = water[ u32( q.y ) * P.cells.x + u32( q.x ) ];
			var k = afloat( one );
			film += a[ u ] * b[ v ] * max( - 2.0 - one.y, 0.0 );
			if ( P.apart > 0.0 && abs( k.x - own.x ) > P.apart ) { k = own; }
			w += a[ u ] * b[ v ] * k;
			fall += vec2f( da[ u ] * b[ v ], a[ u ] * db[ v ] ) * k.x / P.cell;

		}

	}

	// Where some of it falls, what follows the ground has been told apart (level.wgsl): all the rest keeps its level. Nor does a film fill the dents of the ground that it runs over: it is no pool.
	if ( P.apart <= 0.0 ) { w.x += clings( w.x, w.y, ground, length( fall ) ); }
	else if ( ground > - 900.0 ) { w.x = min( w.x, ground + 20.0 * max( w.y, 0.0 ) - 0.01 ); }
	// (one of a few millimetres is no more than the wet of the ground)
	if ( film > 0.004 && w.x < ground + film - 0.004 ) { return vec4f( ground + film - 0.004, film, w.zw ); }

	// Far from all water the surface goes well under the ground, which no grid follows into every crack.
	if ( ground > - 900.0 ) { w.x = mix( min( w.x, ground - 0.3 ), w.x, smoothstep( - 0.4, - 0.1, w.y ) ); }
	return w;

}

@compute @workgroup_size( 64 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.count ) { return; }

	let r = rest[ i ];
	let w = water_at( r.xy, r.w );
	let f = foam[ i ];
	let p = r.xy - P.corner;
	let n = vec2f( P.cells ) * P.cell;
	let d = vec4f( p.x, n.x - p.x, p.y, n.y - p.y ) + ( 1.0 - P.sides ) * 1e6;
	let near = smoothstep( 0.0, P.rim, min( min( d.x, d.y ), min( d.z, d.w ) ) );
	let depth = mix( 1e3, max( w.y, 0.0 ), near );
	let calm = 1.0 - 0.85 * min( f.x, 1.0 );		// foam stills the ripples; a wave of some metres carries it
	var at = vec3f( 0.0, 0.0, w.x * near + rippled( r.xy ) );
	var left = 0.0;
	var fine = 0.0;
	let gust = gusty( S, r.xy );

	for ( var t = 0u; t < TILES; t ++ ) {

		// The first two are the waves that the shore moves itself.
		let q = S.tile[ t ];
		var share = abs( q.z );
		if ( t < 2u ) { share *= 1.0 - near; } else { share *= fed( t, gust ) * P.short * select( 1.0, calm, t > 2u ) * smoothstep( 0.0, P.fade * q.w, depth ); }
		if ( share <= 0.0 ) { continue; }
		if ( q.z < 0.0 ) { fine = max( fine, share ); continue; }

		let level = clamp( log2( max( r.z * S.n / q.x, 1e-3 ) ), 0.0, S.levels - 1.0 );
		let l = u32( level );
		let u = turn( r.xy, - q.y ) / q.x;
		let a = tile_at( shape, slope, t, u, l );
		let b = tile_at( shape, slope, t, u, min( l + 1u, u32( S.levels ) - 1u ) );
		at += share * mix( a.shape.xyz, b.shape.xyz, fract( level ) );
		left += share * share * mix( lost[ t * 16u + l ], lost[ t * 16u + l + 1u ], fract( level ) );

	}

	// A front that tumbles is a heap of water and air, all lumps; a layer of foam has its own thickness.
	let y = r.xy - P.ride * P.time;
	let x = y / P.heads + 0.2 * vec2f( noise2( y * 1.625 / P.heads, 31u ), noise2( y * 1.625 / P.heads + 9.2, 32u ) );
	let heap = f.x * smoothstep( 0.35, 0.9, f.y ) * min( depth * 2.5, 1.0 );
	let lump = 0.6 * domes( x, 33u ) + 0.42 * domes( x * 2.375 + vec2f( 0.0, 0.4 * P.time ), 34u ) + 0.2 * domes( x * 5.75 + vec2f( 0.7 * P.time, 0.0 ), 35u );
	let up = P.thick * f.x * min( f.z, P.most ) + P.lumps * heap * lump;
	out[ 2u * i ] = vec4f( r.xy + at.xy, at.z + up, left );
	out[ 2u * i + 1u ] = vec4f( 0.0, 0.0, select( depth, - 1.0, w.y * near < - 0.25 ), fine );

}
