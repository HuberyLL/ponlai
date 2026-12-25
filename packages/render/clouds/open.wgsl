// open.wgsl: how open the sky is: what is left of a light that falls straight down through the clouds, over a round of so many metres
// about the middle of the nets; the colour step asks for it. Two rounds: the near one, and the ring beyond it.
//!use nets.wgsl

struct Rounds { reach: vec2f, thick: f32, pad: f32 };
const ROUNDS = array<u32, 2>( 3u, 4u );		// the nets that hold them
const PART = 16u;

@group( 0 ) @binding( 23 ) var grams: texture_3d<f32>;
@group( 0 ) @binding( 24 ) var<uniform> R: Rounds;
@group( 0 ) @binding( 25 ) var<storage, read_write> parts: array<vec4f>;

@compute @workgroup_size( 1 )
fn open_sky( @builtin( global_invocation_id ) g: vec3u ) {

	var sum = vec4f( 0.0 );

	for ( var i = 0u; i < PART * PART; i ++ ) { for ( var part = 0u; part < 2u; part ++ ) {

		let k = ROUNDS[ part ];
		let c = g.xy * PART + vec2u( i % PART, i / PART );
		let r = length( N[ k ].lo.xy + ( vec2f( c ) + 0.5 ) * N[ k ].cell );
		if ( r > R.reach[ part ] || ( part == 1u && r < R.reach.x ) ) { continue; }
		var s = 0.0;
		for ( var z = 0u; z < HIGH; z ++ ) { s += textureLoad( grams, vec3u( c, k * HIGH + z ), 0 ).x; }
		let left = exp( - 0.5 * R.thick * s * N[ k ].tall );
		if ( part == 0u ) { sum += vec4f( left, 1.0, 0.0, 0.0 ); } else { sum += vec4f( 0.0, 0.0, left, 1.0 ); }

	} }

	parts[ g.y * ( ACROSS / PART ) + g.x ] = sum;

}
