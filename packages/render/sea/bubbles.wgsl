// bubbles.wgsl: the crumbs that foam is made of, one by one. foam.wgsl knows how much foam lies where and moves it as a layer; from
// near by a layer is seen to be a crowd: crumbs of small bubbles that cling together, a ring here and there where one bubble is a
// finger's breadth. They come up with the air where a wave broke, go where the water and its boils take them, so they gather in the
// threads as the layer does, and stay behind as lone specks when the threads around them are gone.
//
// Every one has a place in one list. A free place looks at one spot of the field a step, chosen by its number and the step's
// alone, and is filled there as often as foam is made; so no order of work can change what is born.
//!use common.wgsl
//!use flows.wgsl

struct Bubbles {
	cells: vec2u,			// the foam's field
	cell: f32,
	dt: f32,
	corner: vec2f,
	births: f32,			// how many a metre of air sends up through each m² in a second
	life: f32,				// how long half of them live, s
	small: f32,				// their radii, in metres
	large: f32,
	count: u32,
	step: u32,
	seed: u32,
	laid: f32,				// how many a metre of foam that lies there already gets for each m², in one step: for worn foam that a scene starts with
	full: f32,				// the thickness at which a layer resists,
	press: f32,				// and how hard ( foam.wgsl's ): crumbs in a crowd keep each other off
	spread: vec2f,
};

struct Bubble {
	at: vec2f,
	radius: f32,
	left: f32,				// seconds to live; 0: the place is free
};

@group( 0 ) @binding( 0 ) var<uniform> P: Bubbles;
@group( 0 ) @binding( 1 ) var<storage, read> foam: array<vec4f>;		// foam, air, stir, weakness
@group( 0 ) @binding( 2 ) var<storage, read> flow: array<vec2u>;		// the water's velocity; the third below 0 where the ground is bare
@group( 0 ) @binding( 3 ) var<storage, read> sides: array<u32>;		// the boils', on the cells' right and upper sides
@group( 0 ) @binding( 4 ) var<storage, read_write> bubbles: array<Bubble>;

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return u32( c.y ) * P.cells.x + u32( c.x );

}

fn moved( x: vec2f ) -> vec2f {

	let p = ( x - P.corner ) / P.cell - 0.5;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let u = mix( mix( flow_of( flow[ index( i ) ] ).xy, flow_of( flow[ index( i + vec2i( 1, 0 ) ) ] ).xy, f.x ), mix( flow_of( flow[ index( i + vec2i( 0, 1 ) ) ] ).xy, flow_of( flow[ index( i + vec2i( 1, 1 ) ) ] ).xy, f.x ), f.y );
	let k = vec2i( floor( p + 0.5 ) );
	let g = p + 0.5 - floor( p + 0.5 );
	return u + vec2f( mix( sides_of( sides[ index( k - vec2i( 1, 0 ) ) ] ).x, sides_of( sides[ index( k ) ] ).x, g.x ), mix( sides_of( sides[ index( k - vec2i( 0, 1 ) ) ] ).y, sides_of( sides[ index( k ) ] ).y, g.y ) );

}

// Where the layer is as thick as it will go, those in it are pushed towards its thinner side.
fn pushed( x: vec2f ) -> vec2f {

	let q = vec2i( floor( ( x - P.corner ) / P.cell ) );
	let here = foam[ index( q ) ].x;
	let over = max( here / P.full - 1.0, 0.0 );
	if ( over <= 0.0 ) { return vec2f( 0.0 ); }
	let slope = vec2f( foam[ index( q + vec2i( 1, 0 ) ) ].x - foam[ index( q - vec2i( 1, 0 ) ) ].x, foam[ index( q + vec2i( 0, 1 ) ) ].x - foam[ index( q - vec2i( 0, 1 ) ) ].x ) / ( 2.0 * P.cell );
	let u = - P.press * over * slope / here;
	return u * min( 1.0, 0.4 * P.cell / P.dt / max( length( u ), 1e-6 ) );

}

@compute @workgroup_size( 64 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.count ) { return; }

	var b = bubbles[ i ];

	if ( b.left > 0.0 ) {

		// Each also has a way of its own, a very little: no crowd is so orderly that it falls into lines.
		let r = unit3( vec3u( i, P.step, P.seed + 2u ) );
		b.at += ( moved( b.at + 0.5 * P.dt * moved( b.at ) ) + pushed( b.at ) ) * P.dt + P.spread.x * sqrt( P.dt * max( - 2.0 * log( max( r.x, 1e-6 ) ), 0.0 ) ) * cis( TAU * r.y );
		let q = vec2i( floor( ( b.at - P.corner ) / P.cell ) );
		let gone = any( q < vec2i( 0 ) ) || any( q >= vec2i( P.cells ) );
		b.left -= P.dt * select( 1.0, 4.0, flow_of( flow[ index( q ) ] ).z < 0.0 );
		if ( gone ) { b.left = 0.0; }
		bubbles[ i ] = b;
		return;

	}

	let a = unit3( vec3u( i, P.step, P.seed ) );
	let q = vec2i( a.xy * vec2f( P.cells ) );
	let whole = f32( P.cells.x * P.cells.y ) * P.cell * P.cell;
	let f = foam[ index( q ) ];
	if ( a.z >= ( P.births * f.y * P.dt + P.laid * f.x ) * whole / f32( P.count ) ) { return; }

	let c = unit3( vec3u( i, P.step, P.seed + 1u ) );
	b.at = P.corner + a.xy * vec2f( P.cells ) * P.cell;
	b.radius = P.small * pow( P.large / P.small, c.x * c.x * c.x );
	b.left = P.life * ( 0.15 - log2( max( c.y, 1e-4 ) ) );
	bubbles[ i ] = b;

}
