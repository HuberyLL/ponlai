// falling.wgsl: the water of falls.wgsl as a picture shows it. A parcel is one lump only as it leaves the brink; on the way down it comes apart into many drops, which the
// shutter draws out into streaks, since each pass finds them at another moment of it.
//!use common.wgsl
//!use eye.wgsl
//!use aloft.wgsl

struct Falling {
	white: vec4f,			// how much of the light a drop lets go again; no drop is shown smaller than with this radius, metres
	parts: u32,				// the drops of a parcel; one that was thrown up comes apart into a third as many
	pass_now: u32,
	shutter: f32,			// how long a picture is lit, s
	mirror: f32,			// 1: the water shows its mirror image at the still level
	whole: vec2f,			// for how many seconds the sheet is whole and clear, and when it is all drops
	spreads: vec2f,			// how far the drops of a parcel lie from its middle as it leaves, metres, and how fast they go apart, m/s
};

struct Drop {
	at: vec3f,
	size: f32,				// its radius; 0: there is none
	speed: vec3f,
	age: f32,				// below nothing: thrown up by one that hit the water
};

@group( 0 ) @binding( 0 ) var<uniform> E: Eye;
@group( 0 ) @binding( 1 ) var<uniform> D: Falling;
@group( 0 ) @binding( 2 ) var<storage, read> drops: array<Drop>;
@group( 0 ) @binding( 3 ) var<storage, read> taken: array<u32>;		// which of them there are (falls.wgsl `gather`)

struct Bead { @builtin( position ) place: vec4f, @location( 0 ) side: vec2f, @location( 1 ) @interpolate( flat ) light: vec4f };

@vertex
fn vs( @builtin( vertex_index ) i: u32, @builtin( instance_index ) one: u32 ) -> Bead {

	let none = Bead( vec4f( 0.0, 0.0, 0.0, 1.0 ), vec2f( 0.0 ), vec4f( 0.0 ) );
	let k = taken[ one ];
	let d = drops[ k ];
	let j = i / 6u;
	let whole = d.age > 0.0;
	if ( d.size <= 0.0 || ( ! whole && j >= max( D.parts / 3u, 1u ) ) ) { return none; }

	let a = unit3( vec3u( k, j, 91u ) );
	let b = unit3( vec3u( k, j, 92u ) );
	let c = unit3( vec3u( k, D.pass_now, 93u ) );
	var p = d.at + d.speed * D.shutter * ( c.x - 0.5 );
	var r = d.size;
	var much = 1.0;
	var alone = 1.0;

	if ( whole ) {

		// (along the way they lie as far apart as they have got while a few hundredths of a second of water went over the brink)
		let g = gauss2( a.xy ) * ( D.spreads.x + D.spreads.y * d.age );
		p += vec3f( g, 0.0 ) + d.speed * 0.02 * ( a.z - 0.5 );
		r *= pow( f32( D.parts ), - 0.33333 ) * ( 0.6 + 0.8 * b.x );
		let drops_now = smoothstep( D.whole.x, D.whole.y, d.age * ( 0.8 + 0.4 * b.z ) );
		much = mix( 0.12, 1.0, drops_now );
		alone = mix( 0.9, 1.0 - crowded( d.at ), drops_now );

	} else {

		p += vec3f( gauss2( a.xy ), 2.0 * a.z - 1.0 ) * ( 0.004 - 0.1 * d.age );
		r *= pow( f32( max( D.parts / 3u, 1u ) ), - 0.33333 ) * ( 0.5 + b.x );
		alone = 1.0 - crowded( d.at );

	}

	if ( D.mirror > 0.0 ) { p.z = 2.0 * E.up.w - p.z; }
	let far = dot( p - E.at.xyz, E.ahead.xyz );
	if ( far < NEAR ) { return none; }

	// One that is smaller than a pixel is drawn as large as one, and fainter.
	let own = max( r, D.white.w ) * E.at.w / far;
	let shown = max( own, 0.75 );
	let side = vec2f( f32( ( 0x32u >> ( i % 6u ) ) & 1u ), f32( ( 0x2cu >> ( i % 6u ) ) & 1u ) ) * 2.0 - 1.0;
	var q = clip( E, p, D.mirror * E.shift.z );
	q += vec4f( 2.0 * side * shown / ( vec2f( E.ahead.w, E.right.w ) + 2.0 * D.mirror * E.shift.z ) * q.w, 0.0, 0.0 );
	var way = normalize( E.at.xyz - p );
	if ( D.mirror > 0.0 ) { p.z = 2.0 * E.up.w - p.z; way.z = - way.z; }
	// (each shows another piece of what is round it: some are bright, most are not)
	let share = much * own * own / ( shown * shown );
	return Bead( q, side, vec4f( D.white.rgb * from_drops( p, way, alone ) * ( 0.35 + 1.95 * b.y * b.y ), 1.0 ) * share );

}

@fragment
fn fs( b: Bead ) -> @location( 0 ) vec4f {

	if ( dot( b.side, b.side ) > 1.0 ) { discard; }
	return b.light;

}
