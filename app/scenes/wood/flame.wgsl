// needs: common.wgsl, mist.wgsl
// A flame sends light and lets all light through: each of its skins adds its own to what lies behind, less
// by what the mist before it takes away. How it is torn about is told in Flames.ts; at rest nothing moves it.

/** A material's flame, in its mesh: where its foot is, how high it reaches and how broad it is; `dances`: 0 at rest; `torn`:
 * whether its corners say how it looks, 0: all of it alike. */
struct Flame { foot: vec3f, high: f32, broad: f32, dances: f32, torn: f32 }
struct Dance { toward: vec2f, strength: f32, time: f32, each: array<Flame, 256> }

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> dance: Dance;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) place: vec3f, @location( 1 ) @interpolate( flat ) sends: vec3f, @location( 2 ) faces: vec3f, @location( 3 ) burns: vec4f }

/** Where a place in a flame is now (Flames.ts). */
fn danced( at: vec3f, foot: vec3f, high: f32, broad: f32 ) -> vec3f {

	let whole = 2 * PI * 1.5 / sqrt( broad ) * dance.time;
	let of_ = 9 * foot.x + 7 * foot.z;
	let height = 1 + 0.1 * sin( 0.93 * whole + 0.3 * of_ ) + 0.07 * sin( 1.57 * whole + 0.7 * of_ + 2.2 ) + 0.06 * sin( 0.31 * whole + 0.5 * of_ + 0.7 );
	let up = max( ( at.y - foot.y ) / high, 0 );
	let t = whole - 6 * up;
	let s = 9 * at.x + 7 * at.z;
	let by = 0.07 * high * pow( up, 1.3 );
	let lean = 0.22 * high * up * up * dance.strength * ( 0.8 + 0.2 * sin( 0.17 * t + 0.1 * s ) );
	return vec3f(
		at.x + by * ( sin( t + s ) + 0.6 * sin( 1.73 * t + 2.1 * s + 1.3 ) ) + lean * dance.toward.x,
		foot.y + ( at.y - foot.y ) * height,
		at.z + by * ( cos( 0.87 * t + 1.3 * s ) + 0.6 * sin( 1.61 * t - 1.7 * s + 4 ) ) + lean * dance.toward.y,
	);

}

@vertex fn vs( @location( 0 ) p: vec3f, @location( 1 ) n: vec3f, @location( 2 ) a: vec4f, @location( 3 ) b: vec4f, @location( 4 ) c: vec4f, @location( 5 ) material: u32, @location( 6 ) burns: vec3f, @location( 7 ) sends: vec3f ) -> Corner {

	let at = vec4f( p, 1 );
	var place = vec3f( dot( a, at ), dot( b, at ), dot( c, at ) );
	let own = dance.each[ material ];
	if ( own.dances > 0 ) {

		let foot = vec4f( own.foot, 1 );
		let size = length( vec3f( a.y, b.y, c.y ) );
		place = danced( place, vec3f( dot( a, foot ), dot( b, foot ), dot( c, foot ) ), own.high * size, own.broad * size );

	}
	let clip = eye.toClip * vec4f( place, 1 );
	return Corner( clip + vec4f( eye.jitter.xy * clip.w, 0, 0 ), place, sends, vec3f( dot( a.xyz, n ), dot( b.xyz, n ), dot( c.xyz, n ) ), vec4f( burns, own.torn ) );

}

@fragment fn fs( i: Corner ) -> @location( 0 ) vec4f {

	let way = i.place - eye.at.xyz;
	let span = spanInMist( eye.at.xyz, normalize( way ), length( way ) );
	// (a flame is thin where its skin is seen aslant)
	let aslant = dot( normalize( i.faces ), normalize( way ) );
	return vec4f( i.sends * mix( vec3f( 1 ), i.burns.rgb * ( aslant * aslant ), i.burns.w ) * exp( - mist.thick * ( span.y - span.x ) ), 0 );

}
