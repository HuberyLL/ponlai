// needs: common.wgsl, shape.wgsl, power.wgsl, speck.wgsl
// Beads that run along a shape, and the dust that hangs round them: where each is at a second.
struct Strung {
	form: u32,        // which shape holds them, and which energy they are
	first: u32,       // the first of its beads, and how many it has
	many: u32,
	wide: f32,        // half how wide the widest are, metres
	glass: f32,       // what part of them is glass
	gives: f32,       // the light one sends out, over what its energy says
	spare: vec2f,
}
struct Bead_ { at: vec3f, wide: f32, glow: vec3f, glass: f32 }

@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                    // x: the second; y: how many energies there are
@group( 0 ) @binding( 1 ) var<storage, read> strung: array<Strung>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read_write> beads: array<Bead_>;
@group( 0 ) @binding( 4 ) var<storage, read_write> motes: array<Speck>;

/** Where one of so many is, and how much of it there is yet. */
struct Found { spot: Spot, there: f32, glow: vec3f, which: u32 }
fn found( k: u32, many: u32, first: u32, form: u32, room: u32 ) -> Found {

	let e = powers[ form ];
	let f = formOf( form );
	let who = vec3u( k - first, room, e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let since = now.x - f.begins;
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let copy = min( u32( a.y * f32( f.copies ) ), f.copies - 1 );
	// (it runs on and begins again at the foot of its line, where it is as small as it was at the end)
	let along = fract( b.x + e.runs * mix( 0.7, 1.3, b.y ) * since / max( longOf( f, line_, copy, now.x ), 1e-3 ) );
	let ends = select( smoothstep( 0.0, 0.06, min( along, 1 - along ) ), 1, f.round > 0 );
	let much = muchAt( f, since ).x;
	return Found( spotOf( f, line_, along, 0, copy, now.x ), ends * smoothstep( 0.0, 0.2, much - 0.8 * ( f32( k - first ) + 0.5 ) / f32( many ) ), e.hot * much, k - first );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &beads ) ) { return; }
	var out = Bead_( vec3f( 0 ), 0, vec3f( 0 ), 0 );
	for ( var i = 0u; i < u32( now.y ); i ++ ) {

		let s = strung[ i ];
		if ( id.x < s.first || id.x >= s.first + s.many ) { continue; }
		let one = found( id.x, s.many, s.first, s.form, 71 );
		let lot = chances( vec3u( id.x, 72, s.form ), 0 );
		let wide = s.wide * mix( 0.35, 1, lot.x * lot.x ) * one.there;
		out = Bead_( one.spot.at + one.spot.off * wide, wide, one.glow * s.gives, select( 0.0, 1.0, lot.y < s.glass ) );

	}
	beads[ id.x ] = out;

}

@compute @workgroup_size( 64 ) fn dusty( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &motes ) ) { return; }
	var out: Speck;
	if ( now.y > 0 ) {

		let s = strung[ id.x % u32( now.y ) ];
		let one = found( id.x, arrayLength( &motes ), 0, s.form, 73 );
		let lot = chances( vec3u( id.x, 74, s.form ), 0 );
		let at = one.spot.at + one.spot.off * ( 0.25 * lot.x );
		out = Speck( at, 1e-3, at, 0.8 * one.there, vec3f( 0 ), 1, 0.4, 0.8, id.x, 0 );

	}
	motes[ id.x ] = out;

}
