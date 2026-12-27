// asking.wgsl: a white card at every cell of the water's surface, written down as the wood's things write themselves (demos/scenes/wood/wood.wgsl), as an eye far
// overhead would see them: so the wood's light tells what it brings to the water, by the same steps with which it lights everything else.

struct Asking {
	cells: vec2u,
	high: f32,				// how high that eye stands
	near: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Asking;
@group( 0 ) @binding( 1 ) var<storage, read> water: array<vec4f>;		// two for each cell, from the south-west corner (skin.wgsl)

@vertex
fn all_over( @builtin( vertex_index ) i: u32 ) -> @builtin( position ) vec4f {

	return vec4f( f32( i & 1u ) * 4.0 - 1.0, f32( i >> 1u ) * 4.0 - 1.0, 0.0, 1.0 );

}

struct Card {
	@location( 0 ) front: vec4f,
	@location( 1 ) through: vec4f,
	@location( 2 ) facing: vec4f,
	@location( 3 ) kind: vec4u,
	@location( 4 ) glow: u32,
	@builtin( frag_depth ) depth: f32,
};

// One that faces along n.
fn white_card( n: vec3f, depth: f32 ) -> Card {

	// (the wood's up is y, and z goes south)
	let m = vec3f( n.x, n.z, - n.y );
	let f = m.xy / ( abs( m.x ) + abs( m.y ) + abs( m.z ) );
	let folded = select( ( 1.0 - abs( f.yx ) ) * select( vec2f( - 1.0 ), vec2f( 1.0 ), f >= vec2f( 0.0 ) ), f, m.z >= 0.0 );
	return Card( vec4f( 1.0 ), vec4f( 0.0 ), vec4f( folded, folded ), vec4u( 1u, 0u, 0u, 0u ), 0u, depth );

}

fn place( q: vec2i ) -> vec3f {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return water[ 2u * ( u32( c.y ) * P.cells.x + u32( c.x ) ) ].xyz;

}

@fragment
fn ask( @builtin( position ) at: vec4f ) -> Card {

	let q = vec2i( at.xy );
	return white_card( normalize( cross( place( q + vec2i( 1, 0 ) ) - place( q - vec2i( 1, 0 ) ), place( q + vec2i( 0, 1 ) ) - place( q - vec2i( 0, 1 ) ) ) ), P.near / ( P.high - place( q ).z ) );

}
