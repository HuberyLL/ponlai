// ripples.wgsl: the small waves of a pool or a brook, too short for one layer of water (shore.wgsl): the rings that a fall, a drop or a foot sends out, and those that
// stand before a stone in a stream. They ride on that water, are carried along by it, and die away.
//
// Each spot is pulled back by a sum over its neighbours, the weights of which come from the law of the waves, the short ones held by the surface's tension, the longer
// ones by their weight (after Tessendorf, Interactive Water Surfaces, Game Programming Gems 4, 2004).
//!use common.wgsl

struct Ripples {
	cells: vec2u,
	cell: f32,
	dt: f32,
	corner: vec2f,
	from_cell: f32,			// the water that they ride on (level.wgsl)
	hits: f32,				// how fast a parcel that comes down pushes the surface, m/s
	from_corner: vec2f,
	from_cells: vec2u,
	pushes: f32,			// how much of a flow that runs against the ground turns upwards, metres of its way
	thick: f32,				// how fast they die, m²/s: the skin on a pool makes that far more than the water's own thickness would
	drives: f32,			// how fast a drop that drips from the trees pushes the surface, m/s
	drip: u32,				// one falls somewhere in so many steps; 0: none does
	step: u32,
	seed: u32,
	fine: u32,				// so many of the foam's cells lie along a side of one of these
	wears: f32,				// how much faster they die in water that is stirred: its whirls mix as far as this, metres
	rubs: f32,				// how much the whirls that a stream's bed makes wear them out; 1: as in rivers
	heaves: f32,			// how far the surface follows the whirls of stirred water; 1: as their speed asks, 0: it feels none
	most: f32,				// none stands higher, metres
	hushed: f32,			// over so many metres from the edge of all this they die away: there is water beyond it that knows nothing of them; 0: there is none
	weights: array<vec4f, 13>,		// of the neighbours up to six cells off, a quarter of them row by row
};

@group( 0 ) @binding( 0 ) var<uniform> P: Ripples;
@group( 0 ) @binding( 1 ) var<storage, read> water: array<vec4f>;			// height, depth, velocity
@group( 0 ) @binding( 2 ) var<storage, read> deep: array<vec2f>;			// over the finest ground, in the foam's cells (carry.wgsl)
@group( 0 ) @binding( 3 ) var<storage, read> struck: array<f32>;			// the parcels that came down on each of the water's cells since the last step
@group( 0 ) @binding( 4 ) var<storage, read> last: array<vec2f>;			// how high they stand, how fast that grows
@group( 0 ) @binding( 5 ) var<storage, read_write> next: array<vec2f>;
@group( 0 ) @binding( 6 ) var<storage, read> foam: array<vec4f>;			// foam.wgsl's, the third number of which is how much the water is stirred, m²/s²
@group( 0 ) @binding( 7 ) var<storage, read> heads: array<f32>;			// how high its whirls hold the surface, in the foam's cells ( foam.wgsl )

fn index( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 );
	return u32( c.y ) * P.cells.x + u32( c.x );

}

// The foam's cell in the middle of one of these.
fn fine_at( q: vec2i ) -> u32 {

	let c = vec2u( clamp( q, vec2i( 0 ), vec2i( P.cells ) - 1 ) ) * P.fine + P.fine / 2u;
	return c.y * P.cells.x * P.fine + c.x;

}

fn depth_at( q: vec2i ) -> f32 { return deep[ fine_at( q ) ].x; }

fn below( q: vec2i ) -> u32 {

	let c = clamp( q, vec2i( 0 ), vec2i( P.from_cells ) - 1 );
	return u32( c.y ) * P.from_cells.x + u32( c.x );

}

// Through four points, for what is carried along: it keeps the small waves as high as they are.
fn between( f: f32 ) -> vec4f {

	return vec4f( f * ( - 0.5 + f * ( 1.0 - 0.5 * f ) ), 1.0 + f * f * ( - 2.5 + 1.5 * f ), f * ( 0.5 + f * ( 2.0 - 1.5 * f ) ), f * f * ( - 0.5 + 0.5 * f ) );

}

// How far a spot is from where its own weight and the whirls under it would have it.
fn off_at( q: vec2i ) -> f32 {

	let own = last[ index( q ) ].x;
	if ( P.heaves <= 0.0 ) { return own; }
	return own - P.heaves * heads[ fine_at( q ) ];

}

fn stands( q: vec2i ) -> f32 { return smoothstep( 0.0, 0.012, depth_at( q ) ); }

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy );
	let i = index( q );
	let h = depth_at( q );
	if ( h <= 0.0 ) { next[ i ] = vec2f( 0.0 ); return; }

	let x = P.corner + ( vec2f( q ) + 0.5 ) * P.cell;
	let p = ( x - P.from_corner ) / P.from_cell - 0.5;
	let c = vec2i( floor( p ) );
	let f = p - floor( p );
	let flow = mix( mix( water[ below( c ) ].zw, water[ below( c + vec2i( 1, 0 ) ) ].zw, f.x ), mix( water[ below( c + vec2i( 0, 1 ) ) ].zw, water[ below( c + 1 ) ].zw, f.x ), f.y );
	var s = last[ i ];

	if ( dot( flow, flow ) > 1e-6 ) {

		let y = vec2f( q ) - flow * P.dt / P.cell;
		let k = vec2i( floor( y ) );
		let a = between( y.x - floor( y.x ) );
		let b = between( y.y - floor( y.y ) );
		s = vec2f( 0.0 );
		for ( var v = 0; v < 4; v ++ ) { for ( var u = 0; u < 4; u ++ ) { s += a[ u ] * b[ v ] * last[ index( k + vec2i( u - 1, v - 1 ) ) ]; } }

	}

	var pull = 0.0;

	for ( var v = - 6; v <= 6; v ++ ) {

		for ( var u = - 6; u <= 6; u ++ ) {

			let k = u32( abs( v ) * 7 + abs( u ) );
			pull += P.weights[ k / 4u ][ k % 4u ] * off_at( q + vec2i( u, v ) );

		}

	}

	// (they go slower where they feel the ground, and rub themselves out on it; where a fall or a breaking wave stirs the water, its whirls tear them up before they have gone far;
	// tanh of a number beyond about 44 is none at all on some graphics cards)
	let thick = P.thick + P.wears * sqrt( max( foam[ fine_at( q ) ].z, 0.0 ) );
	let around = last[ index( q + vec2i( 1, 0 ) ) ].y + last[ index( q - vec2i( 1, 0 ) ) ].y + last[ index( q + vec2i( 0, 1 ) ) ].y + last[ index( q - vec2i( 0, 1 ) ) ].y;
	var w = s.y - P.dt * tanh( min( 60.0 * h, 10.0 ) ) * pull + min( 2.0 * thick * P.dt / ( P.cell * P.cell ), 0.2 ) * ( around - 4.0 * last[ i ].y );
	w *= exp( - P.dt * 5.0 * ( 1.0 - smoothstep( 0.0, 0.03, h ) ) );
	// A stream's bed fills it with whirls. Those no larger than a wave tear it up, the larger ones only carry it about: by how a river's whirls share out what the bed takes of its speed (a twentieth of it),
	// a wave that stands in the stream has faded after three or four of its lengths.
	let speed = length( flow );
	if ( P.rubs > 0.0 && speed > 1e-3 ) { w *= exp( - P.dt * P.rubs * 0.154 * speed / pow( max( h, P.cell ), 1.0 / 3.0 ) * pow( min( 9.81 / ( speed * speed ), 1.6 / P.cell ), 2.0 / 3.0 ) ); }

	// A parcel pushes a hollow in and a rim up round it.
	let near = vec2i( floor( p + 0.5 ) );
	w -= P.hits * ( struck[ below( near ) ] - 0.25 * ( struck[ below( near + vec2i( 1, 0 ) ) ] + struck[ below( near - vec2i( 1, 0 ) ) ] + struck[ below( near + vec2i( 0, 1 ) ) ] + struck[ below( near - vec2i( 0, 1 ) ) ] ) );

	if ( P.drip > 0u && P.step % P.drip == 0u ) {

		let r = unit3( vec3u( P.step / P.drip, 7u, P.seed ) );
		let d = ( vec2f( q ) - r.xy * vec2f( P.cells ) ) / 1.4;
		let e = dot( d, d );
		if ( e < 9.0 ) { w -= P.drives * ( 0.5 + r.z ) * ( 1.0 - e ) * exp( - e ); }

	}

	// Water that runs against a stone goes up there: waves as fast as the stream stand before it.
	let edge = vec2f( stands( q + vec2i( 1, 0 ) ) - stands( q - vec2i( 1, 0 ) ), stands( q + vec2i( 0, 1 ) ) - stands( q - vec2i( 0, 1 ) ) ) / ( 2.0 * P.cell );
	let up = - P.pushes * dot( flow, edge );
	// (one that stands higher than about half the water's depth breaks, and grows no further: no hollow reaches the ground)
	let high = s.x + P.dt * ( w + up );
	let left = exp( - 300.0 * P.dt * max( abs( high ) / h - 0.2, 0.0 ) );
	var after = clamp( vec2f( high, w ) * left, - P.most * vec2f( 1.0, 40.0 ), P.most * vec2f( 1.0, 40.0 ) );
	if ( P.hushed > 0.0 ) {

		let off = min( x - P.corner, P.corner + vec2f( P.cells ) * P.cell - x );
		let near = 1.0 - clamp( min( off.x, off.y ) / P.hushed, 0.0, 1.0 );
		after *= exp( - 5.0 * P.dt * near * near );

	}
	next[ i ] = after;

}
