// ground.wgsl: the stand-in ground of the cove: a field of heights with its colours, drawn as one strip of triangles for each row.
//!use eye.wgsl
//!use air.wgsl
//!use lit.wgsl
//!use sunken.wgsl
//!use sunlit.wgsl

struct Ground {
	corner: vec2f,		// the field's south-west corner
	cell: f32,
	slack: f32,
	cells: vec2u,
};

@group( 0 ) @binding( 0 ) var<uniform> E: Eye;
@group( 0 ) @binding( 1 ) var<uniform> A: Air;
@group( 0 ) @binding( 2 ) var<uniform> H: Ground;
@group( 0 ) @binding( 3 ) var<uniform> W: Sunlit;
@group( 0 ) @binding( 4 ) var<storage, read> heights: array<f32>;
@group( 0 ) @binding( 5 ) var colours: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var net: texture_2d<f32>;
@group( 0 ) @binding( 7 ) var depths: texture_2d<f32>;
@group( 0 ) @binding( 8 ) var shade: texture_2d<f32>;
@group( 0 ) @binding( 9 ) var bright: texture_2d<f32>;
@group( 0 ) @binding( 10 ) var smooth_round: sampler;

struct Spot { @builtin( position ) place: vec4f, @location( 0 ) at: vec3f, @location( 1 ) facing: vec3f };

fn height( q: vec2i ) -> f32 {

	let c = clamp( q, vec2i( 0 ), vec2i( H.cells ) - 1 );
	return heights[ u32( c.y ) * H.cells.x + u32( c.x ) ];

}

fn spot( i: u32, row: u32 ) -> Spot {

	let q = vec2i( vec2u( i >> 1u, row + ( i & 1u ) ) );
	let slope = vec2f( height( q + vec2i( 1, 0 ) ) - height( q - vec2i( 1, 0 ) ), height( q + vec2i( 0, 1 ) ) - height( q - vec2i( 0, 1 ) ) ) / ( 2.0 * H.cell );
	return Spot( vec4f( 0.0 ), vec3f( H.corner + ( vec2f( q ) + 0.5 ) * H.cell, height( q ) ), vec3f( - slope, 1.0 ) );

}

@vertex
fn standing( @builtin( vertex_index ) i: u32, @builtin( instance_index ) row: u32 ) -> Spot {

	var s = spot( i, row );
	s.place = clip( E, s.at, 0.0 );
	return s;

}

@vertex
fn lying( @builtin( vertex_index ) i: u32, @builtin( instance_index ) row: u32 ) -> Spot {

	var s = spot( i, row );
	s.place = clip_sunken( E, s.at, E.shift.z );
	return s;

}

fn shown( p: Spot ) -> vec3f {

	let n = normalize( p.facing );
	let colour = textureSampleLevel( colours, smooth_round, ( p.at.xy - H.corner ) / ( vec2f( H.cells ) * H.cell ), 0.0 ).rgb;
	if ( p.at.z < stands( p.at.xy ) ) { return sunlit( p.at, n, colour, n.z, 1.0 ); }
	return colour / PI * ( W.sunlight.rgb * max( dot( n, W.toward.xyz ), 0.0 ) + from_sky( n ) + from_sea( n ) );

}

@fragment
fn seen_there( p: Spot ) -> @location( 0 ) vec4f {

	let d = p.at - E.at.xyz;
	return vec4f( through_air( A, shown( p ), normalize( d ), length( d ) ), 1.0 );

}

@fragment
fn seen_below( p: Spot ) -> @location( 0 ) vec4f { return vec4f( shown( p ), 1.0 ); }
