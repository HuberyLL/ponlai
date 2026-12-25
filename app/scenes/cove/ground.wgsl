// ground.wgsl: the stand-in ground of the cove: a field of heights with its colours, drawn as one strip of triangles for each row.
//!use eye.wgsl
//!use air.wgsl
//!use sunken.wgsl
//!use washed.wgsl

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
@group( 0 ) @binding( 5 ) var colours: texture_2d<f32>;		// as they are dry; `washed`'s pores
@group( 0 ) @binding( 6 ) var net: texture_2d<f32>;
@group( 0 ) @binding( 7 ) var depths: texture_2d<f32>;
@group( 0 ) @binding( 8 ) var shade: texture_2d<f32>;
@group( 0 ) @binding( 9 ) var around: texture_2d<f32>;		// the light from all but the sun (relief.wgsl)
@group( 0 ) @binding( 10 ) var smooth_round: sampler;
@group( 0 ) @binding( 11 ) var sky: texture_2d<f32>;
@group( 0 ) @binding( 12 ) var<uniform> T: Froth;
@group( 0 ) @binding( 13 ) var cover: texture_2d_array<f32>;
@group( 0 ) @binding( 14 ) var wet: texture_2d<f32>;
@group( 0 ) @binding( 15 ) var<uniform> V: Washed;
@group( 0 ) @binding( 16 ) var<uniform> M: Veil;
@group( 0 ) @binding( 17 ) var crossed: texture_3d<f32>;
@group( 0 ) @binding( 18 ) var aside: texture_3d<f32>;
@group( 0 ) @binding( 19 ) var bright: texture_2d<f32>;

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

// Its twin under the still water, which is what a mirror shows of it.
@vertex
fn twin( @builtin( vertex_index ) i: u32, @builtin( instance_index ) row: u32 ) -> Spot {

	var s = spot( i, row );
	s.place = clip( E, vec3f( s.at.xy, 2.0 * E.up.w - s.at.z ), E.shift.z );
	return s;

}

// from_there: where it is seen from; through: and whether through the water's surface.
fn shown( p: Spot, from_there: vec3f, through: bool ) -> vec3f {

	let n = normalize( p.facing );
	let u = ( p.at.xy - H.corner ) / ( vec2f( H.cells ) * H.cell );
	let far = distance( p.at, from_there );
	let light = open_at( p.at.xy, 0.0 );
	let colour = textureSampleLevel( colours, smooth_round, u, 0.0 );
	return washed( p.at, n, ( from_there - p.at ) / far, colour.rgb, colour.a, light.x, textureSampleLevel( around, smooth_round, u, 0.0 ).rgb, light.y, far / E.at.w, through );

}

fn seen_through( p: Spot, from_there: vec3f ) -> vec4f {

	let d = p.at - from_there;
	return vec4f( through_air( A, shown( p, from_there, false ), normalize( d ), length( d ) ), 1.0 );

}

@fragment
fn seen_there( p: Spot ) -> @location( 0 ) vec4f { return seen_through( p, E.at.xyz ); }

@fragment
fn mirrored_there( p: Spot ) -> @location( 0 ) vec4f {

	// From over a low shore its twin is seen from within only: a way up from the water passes over such ground and never meets it.
	let from_there = vec3f( E.at.xy, 2.0 * E.up.w - E.at.z );
	let face = cross( dpdx( p.at ), dpdy( p.at ) );
	if ( p.at.z < E.up.w || dot( face * sign( face.z ), from_there - p.at ) <= 0.0 ) { discard; }
	return seen_through( p, from_there );

}

@fragment
fn seen_below( p: Spot ) -> @location( 0 ) vec4f { return vec4f( shown( p, E.at.xyz, true ), 1.0 ); }
