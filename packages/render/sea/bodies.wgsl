// bodies.wgsl: what goes through the water, a boat, a swimmer, a whale's back: it presses the surface down under it and beats air into the water behind it and along its bow. All else follows from there:
// the waves that spread behind it ( ripples.wgsl ), the foam that stays in its track ( foam.wgsl ).
//!use common.wgsl
//!use flows.wgsl

const MOST = 8u;

struct Body {
	at: vec2f,
	way: vec2f,			// where it heads, a unit long
	long: f32,			// half its length and half its width at the water, metres
	wide: f32,
	draft: f32,			// how deep it presses the water down, metres
	jet: f32,			// how fast it drives the water back, m/s
	air: f32,			// metres of air in the water that its stern stirs up, and that water's stirring, m²/s²
	stir: f32,
	bow: f32,			// what of these two there is along its bow, as a share
	seed: f32,
};

struct Bodies {
	cells: vec2u,		// the foam's
	cell: f32,
	count: u32,
	corner: vec2f,
	time: f32,
	body: array<vec4f, 24>,		// three for each, its numbers in the order of Body
};

@group( 0 ) @binding( 0 ) var<uniform> P: Bodies;
@group( 0 ) @binding( 1 ) var<storage, read_write> flow: array<vec2u>;		// carry.wgsl's: velocity, air ( below nothing: no water is there ), stirring
@group( 0 ) @binding( 2 ) var<storage, read_write> heads: array<f32>;		// foam.wgsl's: how high the surface is held

fn body( k: u32 ) -> Body {

	let a = P.body[ 3u * k ];
	let b = P.body[ 3u * k + 1u ];
	let c = P.body[ 3u * k + 2u ];
	return Body( a.xy, a.zw, b.x, b.y, b.z, b.w, c.x, c.y, c.z, c.w );

}

// A place as the body has it: how far ahead of its middle and how far to its left, in its own half lengths and metres.
fn seen_from( b: Body, x: vec2f ) -> vec2f {

	let d = x - b.at;
	return vec2f( dot( d, b.way ), dot( d, vec2f( - b.way.y, b.way.x ) ) );

}

// Half its width so far along: a blunt stern, a bow that narrows.
fn width( b: Body, s: f32 ) -> f32 { return b.wide * sqrt( max( 1.0 - pow( max( s, 0.0 ), 2.2 ), 0.0 ) ); }

@compute @workgroup_size( 8, 8 )
fn churn( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let i = id.y * P.cells.x + id.x;
	var f = flow_of( flow[ i ] );
	if ( f.z < 0.0 ) { return; }

	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;

	for ( var k = 0u; k < min( P.count, MOST ); k ++ ) {

		let b = body( k );
		let p = seen_from( b, x );
		if ( dot( p, p ) > 4.0 * ( b.long + 2.0 * b.wide ) * ( b.long + 2.0 * b.wide ) ) { continue; }

		// (it beats in gusts, no two alike)
		let gusts = 0.35 + 1.3 * noise2( vec2f( p.y / b.wide * 2.3 + b.seed, P.time * 3.1 ), 41u ) * noise2( vec2f( p.x / b.wide + b.seed, P.time * 5.3 ), 42u ) * 2.0;
		let d = vec2f( p.x + b.long + 0.7 * b.wide, p.y ) / ( b.wide * vec2f( 1.1, 0.75 ) );
		let stern = exp( - dot( d, d ) );
		let s = p.x / b.long;
		let a = ( abs( p.y ) - width( b, s ) ) / ( 0.3 * b.wide );
		let bow = b.bow * exp( - a * a ) * smoothstep( - 0.5, 0.5, s ) * ( 1.0 - smoothstep( 1.0, 1.15, s ) );
		let force = min( ( stern + bow ) * gusts, 1.0 );
		f.z = max( f.z, b.air * force );
		f.w = max( f.w, b.stir * force );
		let away = b.jet * ( - stern * b.way + 0.35 * bow * sign( p.y ) * vec2f( - b.way.y, b.way.x ) );
		f = vec4f( f.xy + away, f.zw );

	}

	flow[ i ] = as_flow( f );

}

@compute @workgroup_size( 8, 8 )
fn press( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	var down = 0.0;

	for ( var k = 0u; k < min( P.count, MOST ); k ++ ) {

		let b = body( k );
		let p = seen_from( b, x );
		let s = p.x / b.long;
		if ( abs( s ) >= 1.0 ) { continue; }
		let w = max( width( b, s ), 1e-3 );
		down += b.draft * smoothstep( 0.0, 0.5, 1.0 - abs( p.y ) / w ) * smoothstep( 0.0, 0.25, 1.0 - abs( s ) );

	}

	if ( down > 0.0 ) { heads[ id.y * P.cells.x + id.x ] -= down; }

}
