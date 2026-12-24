// whitecaps.wgsl: where the open sea breaks. A crest that folds covers less water than the same water covers at rest; past a
// limit it spills, and beats air and turbulence into the water it runs over (after Dupuy and Bruneton, SIGGRAPH Asia 2012 TB).
// Written for foam.wgsl, on the still sea's coordinates, where the water of the open sea stays in its place.
//!use read.wgsl

struct Break {
	cells: vec2u,
	cell: f32,
	limit: f32,			// the area below which a crest spills
	corner: vec2f,
	air: f32,			// metres of air a second for each unit under the limit
	stir: f32,
	way: f32,			// where the waves run to
	ragged: f32,		// how much the limit differs from one finger of the front to the next
	slack: vec2f,
};

@group( 0 ) @binding( 0 ) var<uniform> S: Sea;
@group( 0 ) @binding( 1 ) var<uniform> P: Break;
@group( 0 ) @binding( 2 ) var shape: texture_2d_array<f32>;
@group( 0 ) @binding( 3 ) var slope: texture_2d_array<f32>;
@group( 0 ) @binding( 4 ) var<storage, read_write> flow: array<vec4f>;

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	var bend = vec3f( 0.0 );

	for ( var t = 0u; t < TILES; t ++ ) {

		let q = S.tile[ t ];
		if ( q.z <= 0.0 ) { continue; }

		let level = u32( clamp( log2( P.cell * S.n / q.x ) + 0.5, 0.0, S.levels - 1.0 ) );
		let w = tile_at( shape, slope, t, turn( x, - q.y ) / q.x, level );
		bend += q.z * vec3f( w.slope.zw, w.shape.w );

	}

	let area = ( 1.0 + bend.x ) * ( 1.0 + bend.y ) - bend.z * bend.z;

	// A front tumbles down in fingers, and each leaves its streak.
	let along = turn( x, - P.way );
	let finger = noise2( along * vec2f( 0.45, 3.1 ), 11u ) + 0.6 * noise2( along * vec2f( 1.3, 7.7 ), 12u );
	let over = max( P.limit - area + P.ragged * finger, 0.0 );
	flow[ id.y * P.cells.x + id.x ] = vec4f( 0.0, 0.0, P.air * over, P.stir * over );

}
