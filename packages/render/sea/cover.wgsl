// cover.wgsl: what foam and bubbles hide of the water, as a texture to shade by, with smaller copies (`halve`).
// Cover is worked out where the layer is sharp and averaged afterwards, so that from far off a net of threads is a grey, not a
// blur that is either there or not.   ( cover, bubbles in the water, thickness, heap )
//
// Heap is how white the foam is: light that enters a thin layer goes on into the water and comes back with the water's colour, and
// only where bubbles lie many deep, or a front tumbles, is foam white.
//
// From near by a layer is no even sheet: its bubbles are of many sizes, so it is pricked with holes where a large one has burst, thin
// in some spots and dense in others, and its edge is ragged. That is finer than the foam's cells can carry, so it is a fixed pattern
// that goes where the water goes (grain.wgsl).
//
// So are the lumps of water that tumbles in a brook: it stands higher by as much air as it holds, here more and there less, and what it holds runs in strands.
//!use common.wgsl
//!use domes.wgsl
//!use tiles.wgsl

struct Lay {
	cells: vec2u,
	layer: u32,
	one: f32,			// what a single layer of bubbles hides at most; only heaps hide all
	full: f32,
	white: f32,			// metres of air that make a tumbling front white
	whole: f32,			// the thickness, in `full`, where little shows through a layer
	heaped: f32,		// and where it is white
	air: f32,			// metres of air that turn water milky
	edge: f32,			// 2: a layer is there or it is not, as from afar; 1: bubbles strewn at random, which near by show the water between them
	cell: f32,
	grains: f32,		// how far apart the holes in a layer are, in metres
	corner: vec2f,
	grainy: f32,		// how uneven the layer is; 0: no pattern
	holed: f32,			// the thickness, in `full`, that has no holes any more
	ragged: f32,		// how far its edge is frayed, in metres
	time: f32,			// of the journeys, and how long one lasts (grain.wgsl)
	anew: f32,
	strands: f32,		// how uneven the air in the water is; 0: it is told by the cells alone
	bulk: f32,			// how many `full` thick a metre of air in the water counts, heaped up in lumps; 0: such water stands no higher
	heads: f32,			// how large the largest of those are, in metres
	slack: vec2f,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Lay;
@group( 0 ) @binding( 1 ) var<storage, read> state: array<vec4f>;
@group( 0 ) @binding( 2 ) var into: texture_storage_2d_array<rgba16float, write>;
@group( 0 ) @binding( 3 ) var<storage, read> ways: array<vec4f>;		// how far the water has come, twice

fn foam_at( x: vec2f ) -> f32 {

	let p = clamp( ( x - P.corner ) / P.cell - 0.5, vec2f( 0.0 ), vec2f( P.cells ) - 1.001 );
	let i = vec2u( p );
	let f = p - floor( p );
	let j = min( i + 1u, P.cells - 1u );
	return mix( mix( state[ i.y * P.cells.x + i.x ].x, state[ i.y * P.cells.x + j.x ].x, f.x ), mix( state[ j.y * P.cells.x + i.x ].x, state[ j.y * P.cells.x + j.x ].x, f.x ), f.y );

}

// Round holes of all sizes, most of them small, strewn a unit apart; and how thick the walls between them are, of about unit spread.
fn pricked( x: vec2f, seed: u32 ) -> vec2f {

	let i = floor( x );
	var hole = 0.0;
	var near = 9.0;

	for ( var v = - 1; v <= 1; v ++ ) {

		for ( var u = - 1; u <= 1; u ++ ) {

			let c = i + vec2f( f32( u ), f32( v ) );
			let r = unit3( vec3u( bitcast<vec2u>( vec2i( c ) ), seed ) );
			let d = length( x - c - r.xy );
			hole = max( hole, 1.0 - smoothstep( 0.7, 1.1, d / ( 0.07 + 0.27 * r.z * r.z * r.z ) ) );
			near = min( near, d );

		}

	}

	return vec2f( hole, ( near - 0.42 ) / 0.19 );

}

// What a spot of the layer is, by the pattern that set out from the place it has come from: how much of a hole, how thick, and how
// its edge is frayed.
fn grain_at( x: vec2f, seed: u32 ) -> vec4f {

	let y = x / P.grains;
	let a = pricked( y, seed );
	let b = pricked( y * 2.3 + 7.1, seed + 1u );
	return vec4f( max( a.x, 0.8 * b.x ), 0.45 * a.y + 0.45 * b.y + 0.7 * noise2( y * 0.21, seed + 2u ), noise2( y * 0.55, seed + 3u ) + 0.6 * noise2( y * 1.3, seed + 4u ), noise2( y * 0.55 + 31.7, seed + 5u ) + 0.6 * noise2( y * 1.3 + 17.3, seed + 6u ) );

}

// Water that tumbles, by the pattern that set out from the place it has come from: how much higher than on the whole it stands, in parts of that, and how much more air it holds, of about unit spread.
fn lumps_at( y: vec2f, seed: u32 ) -> vec2f {

	let a = domes( y, seed );
	let b = domes( y * 2.375 + 5.3, seed + 1u );
	let c = domes( y * 5.75 + 1.7, seed + 2u );
	return vec2f( 2.2 * a + 1.6 * b + 0.9 * c - 2.8, 0.8 * noise2( y * 1.7 + 3.1, seed + 3u ) + 0.9 * noise2( y * 4.3 + 8.9, seed + 4u ) );

}

// Whether any foam lies so near that a frayed edge of it may reach this far.
fn near_by( q: vec2u ) -> bool {

	let r = max( 0.9 * P.ragged / P.cell, 1.0 );
	var sum = 0.0;

	for ( var v = - 2; v <= 2; v ++ ) {

		for ( var u = - 2; u <= 2; u ++ ) {

			let p = clamp( vec2i( q ) + vec2i( round( r * vec2f( f32( u ), f32( v ) ) ) ), vec2i( 0 ), vec2i( P.cells ) - 1 );
			sum += state[ u32( p.y ) * P.cells.x + u32( p.x ) ].x;

		}

	}

	return sum > 0.0;

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( workgroup_id ) group: vec3u, @builtin( local_invocation_id ) own_place: vec3u ) {

	let id = cell_of( group, own_place );
	if ( any( id.xy >= P.cells ) ) { return; }

	let s = state[ id.y * P.cells.x + id.x ];
	var t = s.x / P.full;
	var thick = t;
	var air = s.y;
	var heap = 0.0;

	if ( P.grainy > 0.0 && ( t + air > 0.0 || near_by( id.xy ) ) ) {

		let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
		let way = ways[ id.y * P.cells.x + id.x ];
		let at = P.time / P.anew + vec2f( 0.0, 0.5 );
		let much = 1.0 - abs( 2.0 * fract( at ) - 1.0 );
		let a = grain_at( x - way.xy, 100u + 20u * u32( floor( at.x ) ) );
		let b = grain_at( x - way.zw, 110u + 20u * u32( floor( at.y ) ) );
		let g = ( much.x * a + much.y * b ) / length( much );
		thick = foam_at( x + P.ragged * g.zw ) / P.full;
		thick *= exp( P.grainy * g.y ) * ( 1.0 - min( much.x * a.x + much.y * b.x, 1.0 ) * exp( - pow( thick / P.holed, 2.0 ) ) );
		t = foam_at( x + P.ragged * g.zw ) / P.full;

		if ( air > 1e-4 && P.strands > 0.0 ) {

			let u = lumps_at( ( x - way.xy ) / P.heads, 140u + 20u * u32( floor( at.x ) ) );
			let v = lumps_at( ( x - way.zw ) / P.heads, 150u + 20u * u32( floor( at.y ) ) );
			let l = ( much.x * u + much.y * v ) / length( much );
			air *= exp( P.strands * l.y - 0.5 * P.strands * P.strands );
			heap = P.bulk * s.y * max( 1.0 + l.x, 0.0 );

		}

	}

	let deep = exp( - pow( t / P.heaped, 2.0 ) - pow( air / P.white, 2.0 ) );
	let cover = 1.0 - ( 1.0 - P.one * ( 1.0 - exp( - pow( thick / P.whole, P.edge ) ) ) ) * deep;
	textureStore( into, id.xy, P.layer, vec4f( cover, 1.0 - exp( - air / P.air ), min( t, 4.0 ) + heap, 1.0 - deep ) );

}

@group( 0 ) @binding( 4 ) var large: texture_2d_array<f32>;
@group( 0 ) @binding( 5 ) var small: texture_storage_2d_array<rgba16float, write>;

@compute @workgroup_size( 8, 8 )
fn halve( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( small ) ) ) { return; }

	let p = id.xy * 2u;
	let q = textureLoad( large, p, id.z, 0 ) + textureLoad( large, p + vec2u( 1u, 0u ), id.z, 0 ) + textureLoad( large, p + vec2u( 0u, 1u ), id.z, 0 ) + textureLoad( large, p + vec2u( 1u, 1u ), id.z, 0 );
	textureStore( small, id.xy, id.z, 0.25 * q );

}
