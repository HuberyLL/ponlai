// spots.wgsl: which spot of the water each pixel sees. The grid is as fine as the picture and finer: were a spot lit as soon as it is drawn, it would be lit once for each triangle that
// touches a pixel or its neighbours, four times and more. So the grid is drawn first with only this, and what it leaves is lit after that, each pixel once ( water.wgsl ).
//!use eye.wgsl
//!use sunken.wgsl
//!use upright.wgsl

struct Standing {
	least: f32,				// the least roughness ( the fourth root is kept )
	overhangs: u32,			// 1: the ground may hang over the water
	slack: vec2f,
};

@group( 0 ) @binding( 0 ) var<uniform> E: Eye;
@group( 0 ) @binding( 1 ) var<uniform> G: Standing;
@group( 0 ) @binding( 4 ) var<storage, read> water: array<vec4f>;
@group( 0 ) @binding( 5 ) var<storage, read> facing: array<vec4f>;
@group( 0 ) @binding( 6 ) var<storage, read> rest: array<vec4f>;
@group( 0 ) @binding( 7 ) var sunken: texture_2d<f32>;
@group( 0 ) @binding( 8 ) var sunken_far: texture_depth_2d;

struct Spot {
	@builtin( position ) place: vec4f,
	@location( 0 ) at: vec3f,
	@location( 1 ) rest: vec2f,
	@location( 2 ) facing: vec4f,		// the way it looks; how shallow the water is
	@location( 4 ) reads: vec2f,		// 1: the picture reads all the slopes; how high the gusts let the short waves stand
	@location( 3 ) own: vec3f,			// the fourth root of the slopes' variance; the share of the tiles read here; the depth, below nothing where no water is near
};

@vertex
fn vs( @builtin( vertex_index ) i: u32 ) -> Spot {

	let w = water[ 2u * i ];
	let r = rest[ i ];
	let f = facing[ i ];
	var place = clip( E, w.xyz, 0.0 );

	// A film on a rough rock is thinner than the rock's edges are sharp: between the points of the grid they would stand out of it in rows of
	// specks, and bare rock would show water in its dents. So on a steep face the water that lies on the rock counts as nearer to the eye by as
	// much as the points stand apart, and that which has run dry as farther; everywhere else the two meet where their heights say.
	let film = smoothstep( 0.2, 0.5, length( f.xy ) / max( f.z, 1e-3 ) ) * smoothstep( 0.37, 0.72, f.w );
	place.z *= place.w / ( place.w - film * r.z * ( 2.0 * smoothstep( - 0.0005, 0.0005, w.z - r.w ) - 1.0 ) );
	let v = water[ 2u * i + 1u ];
	return Spot( place, w.xyz, r.xy, f, v.xy, vec3f( pow( max( w.w, G.least ), 0.25 ), v.wz ) );

}

// A way as two numbers ( an octahedron laid flat: Cigolle and others, JCGT 3, 2014 ).
fn folded( n: vec3f ) -> u32 {

	let p = n.xy / ( abs( n.x ) + abs( n.y ) + abs( n.z ) );
	return pack2x16snorm( select( p, ( 1.0 - abs( p.yx ) ) * select( vec2f( - 1.0 ), vec2f( 1.0 ), p >= vec2f( 0.0 ) ), n.z < 0.0 ) );

}

struct Told {
	@location( 0 ) one: vec4u,		// how far off; the place on the still sea; the way the grid's own face looks
	@location( 1 ) two: vec4u,		// the way the water looks; how shallow it is and its roughness; the share of the tiles that no point carries, and the depth; whether the picture reads all slopes, and the gusts
};

@fragment
fn fs( p: Spot ) -> Told {

	let far = distance( p.at, E.at.xyz );
	var g = normalize( cross( dpdx( p.at ), dpdy( p.at ) ) );
	g *= select( 1.0, - 1.0, dot( g, E.at.xyz - p.at ) < 0.0 );
	// (the grid goes on where there is no water: under the ground, but where that hangs over it hangs down before the rock)
	if ( p.own.z < 0.0 || ( G.overhangs > 0u && abs( g.z ) < 0.15 ) ) { discard; }
	let face = normalize( p.facing.xyz );

	// (where it runs thin over an edge its own picture may show nothing at all in the water: there the wet ground is seen itself, not a depth that is not there)
	if ( G.overhangs > 0u && sunken_there( p.at ).far < 0.0 ) {

		let v = ( E.at.xyz - p.at ) / far;
		if ( sunken_at( p.at, refract( - v, upright( face, g, v ), 1.0 / WATER ), 0.6, p.at.z ).far < 0.0 ) { discard; }

	}

	return Told( vec4u( bitcast<u32>( far ), bitcast<vec2u>( p.rest ), folded( g ) ), vec4u( folded( face ), pack2x16unorm( vec2f( p.facing.w, p.own.x ) ), pack2x16float( p.own.yz ), pack2x16float( p.reads ) ) );

}
