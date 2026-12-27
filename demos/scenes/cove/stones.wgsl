// stones.wgsl: the stand-in stones: where a copy of one stands, what light reaches each of its points, and what it looks like.
//
// The light is worked out once for each point: from many directions round the sky, and from the still sea below, a picture is taken
// of everything along that direction; what a point does not see there is hidden from it.
//!use eye.wgsl
//!use air.wgsl
//!use heavens.wgsl
//!use fresnel.wgsl
//!use lit.wgsl
//!use sunken.wgsl
//!use sunlit.wgsl

struct Copy {
	at: vec4f,			// where it stands; how far it is turned
	scale: vec4f,		// how it is stretched; the still water's level
	own: vec4f,			// how much moss it has, how bright it is, above which height woods grow on it; its points
	lit: vec4f,			// the light that it gives off itself; from which height up
};

struct Ray {			// one direction, and how the picture along it lies: three rows that give a place's spot on it, and how near it is
	a: vec4f,
	b: vec4f,
	d: vec4f,
	light: vec4f,		// how much of the round this direction stands for; 1: it is the sun, and one of so many
	deep: vec4f,		// the water's own light; the side of a picture's cell in metres
};

@group( 0 ) @binding( 0 ) var<uniform> C: Copy;
@group( 0 ) @binding( 1 ) var<uniform> R: Ray;
@group( 0 ) @binding( 2 ) var<storage, read> points: array<vec4f>;		// place, moss
@group( 0 ) @binding( 3 ) var<storage, read> ways: array<vec4f>;		// the way it looks
@group( 0 ) @binding( 4 ) var<storage, read> tints: array<vec4f>;
@group( 0 ) @binding( 5 ) var hides: texture_depth_2d;
@group( 0 ) @binding( 6 ) var<storage, read_write> got: array<vec4f>;	// light that has reached the point; how much would have, were nothing in the way
@group( 0 ) @binding( 7 ) var<storage, read_write> sunny: array<f32>;	// the share of the sun that it sees
@group( 0 ) @binding( 8 ) var<storage, read_write> glow: array<vec4f>;	// what it sends back
@group( 0 ) @binding( 9 ) var sky: texture_2d<f32>;
@group( 0 ) @binding( 10 ) var bright: texture_2d<f32>;
@group( 0 ) @binding( 11 ) var smooth_round: sampler;

const LUMA = vec3f( 0.2627, 0.6780, 0.0593 );

fn stood( i: u32 ) -> vec3f {

	return C.at.xyz + vec3f( turn( points[ i ].xy * C.scale.xy, C.at.w ), points[ i ].z * C.scale.z );

}

fn looks( i: u32 ) -> vec3f {

	let n = ways[ i ].xyz / C.scale.xyz;
	return normalize( vec3f( turn( n.xy, C.at.w ), n.z ) );

}

fn along( p: vec3f ) -> vec3f {

	return vec3f( dot( p, R.a.xyz ) + R.a.w, dot( p, R.b.xyz ) + R.b.w, dot( p, R.d.xyz ) + R.d.w );

}

@vertex
fn from_there( @builtin( vertex_index ) i: u32 ) -> @builtin( position ) vec4f {

	return vec4f( along( stood( i ) ), 1.0 );

}

@compute @workgroup_size( 64 )
fn gather( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= u32( C.own.w ) ) { return; }

	// (R.d runs from the far side to the near one: it points to where the light comes from)
	let n = looks( i );
	let s = normalize( R.d.xyz );
	let c = dot( n, s );
	if ( c <= 0.0 ) { return; }

	let cell = R.deep.w;
	let q = along( stood( i ) + n * 1.2 * cell + s * 0.6 * cell );
	let size = vec2f( textureDimensions( hides ) );
	let x = vec2f( 0.5 + 0.5 * q.x, 0.5 - 0.5 * q.y ) * size;
	var open = 1.0;

	if ( all( x > vec2f( 0.5 ) ) && all( x < size - 0.5 ) ) {

		let w = x - 0.5;
		let k = vec2i( floor( w ) );
		let f = w - floor( w );
		open = 0.0;
		for ( var j = 0; j < 4; j ++ ) {

			let o = vec2i( j & 1, j >> 1 );
			open += select( 1.0 - f.x, f.x, o.x == 1 ) * select( 1.0 - f.y, f.y, o.y == 1 ) * select( 0.0, 1.0, textureLoad( hides, k + o, 0 ) <= q.z );

		}

	}

	if ( R.light.y > 0.0 ) { sunny[ i ] += open / R.light.z; return; }

	var light = sky_at( s, R.light.x );
	if ( s.z < 0.0 ) { light = mix( R.deep.rgb, light, fresnel( - s.z, WATER ) ); }
	light *= c * R.light.x;
	got[ i ] += vec4f( light * open, dot( light, LUMA ) );

}

struct Tale { toward: vec4f, sunlight: vec4f, moss: vec4f, wood: vec4f };

@group( 0 ) @binding( 12 ) var<uniform> T: Tale;
@group( 0 ) @binding( 16 ) var<uniform> W: Sunlit;
@group( 0 ) @binding( 17 ) var net: texture_2d<f32>;
@group( 0 ) @binding( 18 ) var depths: texture_2d<f32>;
@group( 0 ) @binding( 19 ) var shade: texture_2d<f32>;
@group( 0 ) @binding( 21 ) var<uniform> M: Veil;
@group( 0 ) @binding( 22 ) var crossed: texture_3d<f32>;
@group( 0 ) @binding( 23 ) var aside: texture_3d<f32>;

@compute @workgroup_size( 64 )
fn finish( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= u32( C.own.w ) ) { return; }

	let n = looks( i );
	let bare = tints[ i ].rgb * vec3f( 0.8, 1.0, 1.15 ) * C.own.y;
	let moss = clamp( ( points[ i ].w + 2.0 * clamp( n.z - 0.25, 0.0, 1.0 ) ) * C.own.x, 0.0, 1.0 );
	let wood = clamp( ( stood( i ).z - C.own.z ) / 6.0, 0.0, 1.0 );
	let colour = mix( mix( bare, T.moss.rgb, moss ), T.wood.rgb, wood );

	// The sum over the directions is only as good as their number; how much a facing gets in the open is known well.
	let q = got[ i ];
	let open = clamp( dot( q.rgb, LUMA ) / max( q.w, 1e-9 ), 0.0, 1.0 );
	let p = stood( i );

	let deep = stands( p.xy ) - p.z;

	if ( deep > 0.0 ) {

		glow[ i ] = vec4f( sunlit( deep, n, colour, sun_on_thing( p.xy, n, deep ), vec3f( open ) ), 1.0 );
		return;

	}

	let whole = from_sky( n ) + from_sea( n );
	let round = q.rgb * dot( whole, LUMA ) / max( q.w, 1e-9 );
	let sun = T.sunlight.rgb * max( dot( n, T.toward.xyz ), 0.0 ) * sunny[ i ];
	glow[ i ] = vec4f( colour * ( sun + round + ( 1.0 - open ) * colour * whole ) / PI + select( vec3f( 0.0 ), C.lit.rgb, p.z > C.lit.w ), 1.0 );

}

@group( 0 ) @binding( 13 ) var<uniform> E: Eye;
@group( 0 ) @binding( 14 ) var<uniform> A: Air;
@group( 0 ) @binding( 15 ) var<storage, read> glows: array<vec4f>;

struct Spot { @builtin( position ) place: vec4f, @location( 0 ) at: vec3f, @location( 1 ) light: vec3f };

@vertex
fn standing( @builtin( vertex_index ) i: u32 ) -> Spot {

	let p = stood( i );
	return Spot( clip( E, p, 0.0 ), p, glows[ i ].rgb );

}

fn shown( p: Spot ) -> vec4f {

	let d = p.at - E.at.xyz;
	return vec4f( through_air( A, p.light, normalize( d ), length( d ) ), 1.0 );

}

@fragment
fn seen_there( p: Spot ) -> @location( 0 ) vec4f { return shown( p ); }

// Its twin under the still water, which is what a mirror shows of it. What is under the water itself has none.
@vertex
fn twin( @builtin( vertex_index ) i: u32 ) -> Spot {

	let p = stood( i );
	return Spot( clip( E, vec3f( p.xy, 2.0 * E.up.w - p.z ), E.shift.z ), p, glows[ i ].rgb );

}

@fragment
fn mirrored_there( p: Spot ) -> @location( 0 ) vec4f {

	if ( p.at.z < E.up.w ) { discard; }
	return shown( p );

}

// What the still water shows of it.
@vertex
fn sunk( @builtin( vertex_index ) i: u32 ) -> Spot {

	let p = stood( i );
	return Spot( clip_sunken( E, p, E.shift.z ), p, glows[ i ].rgb );

}

@fragment
fn seen_below( p: Spot ) -> @location( 0 ) vec4f { return vec4f( p.light, 1.0 ); }

// The shade that it throws on the still water, on a picture of a piece of it.
struct Laid { toward: vec4f, corner: vec2f, side: vec2f };			// towards the sun; the still level

@group( 0 ) @binding( 20 ) var<uniform> B: Laid;

struct Dark { @builtin( position ) place: vec4f, @location( 0 ) high: f32 };

@vertex
fn laid( @builtin( vertex_index ) i: u32 ) -> Dark {

	let p = stood( i );
	let high = p.z - B.toward.w;
	let x = ( p.xy - B.toward.xy / B.toward.z * high - B.corner ) / B.side;
	return Dark( vec4f( 2.0 * x.x - 1.0, 1.0 - 2.0 * x.y, 0.0, 1.0 ), high );

}

@fragment
fn darkened( p: Dark ) -> @location( 0 ) vec4f {

	if ( p.high <= 0.0 ) { discard; }
	return vec4f( 0.0, 1.0, 1.0, 1.0 );

}
