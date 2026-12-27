// needs: format.wgsl, ask.wgsl, and the bindings `skins`, an array of Skin, `sheets`, the pictures, and `weave`, their sampler
// What a surface of a grown thing is like where it is seen: a leaf by its age and its veins, a stem by its bark, a stone by the
// colours its corners carry and its grain.

struct Skin {
	ages: array<vec4f, 6>, // w: what it is, how high its relief is, how far spots push its age, its picture's layer, how pale its back is, what part of the light it lets through
	through: vec4f,
	vein: vec4f,
	rough: vec4f,          // its face, its back, how strongly it mirrors, how wide a grain's picture is
}
const SHEET = 1u;
const STEM = 2u;
const STONE = 3u;
const STOPS = array<f32, 6>( 0, 0.25, 0.5, 0.75, 0.88, 1 );

struct Paint { front: vec3f, back: vec3f, through: vec3f, rough: f32, mirrors: f32, normal: vec3f, agree: f32, sheet: bool }

fn rising( x: f32, a: f32, b: f32 ) -> f32 { return clamp( ( x - a ) / ( b - a ), 0, 1 ); }

fn aged( skin: u32, age: f32 ) -> vec3f {

	var c = skins[ skin ].ages[ 0 ].rgb;
	for ( var k = 1u; k < 6; k ++ ) { c = mix( c, skins[ skin ].ages[ k ].rgb, rising( age, STOPS[ k - 1 ], STOPS[ k ] ) ); }
	return c;

}

/** The way a surface faces with its relief on it (Mikkelsen, Bump Mapping Unparametrized Surfaces on the GPU, 2010). */
fn tilted( n: vec3f, dx: vec3f, dy: vec3f, rise: vec2f ) -> vec3f {

	let a = cross( dy, n );
	let b = cross( n, dx );
	let across = dot( dx, a );
	return normalize( abs( across ) * n - sign( across ) * ( rise.x * a + rise.y * b ) + n * 1e-20 );

}

fn painted( i: Asked, face: f32 ) -> Paint {

	let s = skins[ i.material ];
	let layer = i32( s.ages[ 3 ].w );
	let long = length( i.normal );
	var o: Paint;
	o.agree = min( long / 0.99, 1 );
	let n = i.normal / max( long, 1e-4 );
	let what = u32( s.ages[ 0 ].w );
	o.sheet = what == SHEET;
	if ( what == STONE ) {

		var w = n * n * n * n;
		w /= w.x + w.y + w.z;
		var g = vec4f( 0 );
		for ( var k = 0u; k < 3; k ++ ) {

			let u = select( 0u, 2u, k == 0 );
			let v = select( 1u, 2u, k == 1 );
			let q = vec2f( i.rest[ u ], i.rest[ v ] ) / s.rough.w;
			let x = vec2f( i.dx[ u ], i.dx[ v ] ) / s.rough.w;
			let y = vec2f( i.dy[ u ], i.dy[ v ] ) / s.rough.w;
			let here = textureSampleGrad( sheets, weave, q, layer, x, y ).xy;
			g += w[ k ] * vec4f( here, textureSampleGrad( sheets, weave, q + x, layer, x, y ).x - here.x, textureSampleGrad( sheets, weave, q + y, layer, x, y ).x - here.x );

		}
		o.front = i.tone.rgb * i.tone.rgb * g.y * 2;
		o.rough = clamp( i.tone.w, 0.45, 1 );
		o.mirrors = 0.04;
		o.normal = tilted( n, i.dx, i.dy, g.zw * s.ages[ 1 ].w );
		return o;

	}
	let own = textureSampleGrad( sheets, weave, i.uv, layer, i.du, i.dv );
	let rise = vec2f( textureSampleGrad( sheets, weave, i.uv + i.du, layer, i.du, i.dv ).x, textureSampleGrad( sheets, weave, i.uv + i.dv, layer, i.du, i.dv ).x ) - own.x;
	let age = clamp( i.tone.x + 2 * ( own.z - 0.5 ) * s.ages[ 2 ].w, 0, 1 );
	let warm = i.tone.z * 2 - 1;
	let colour = aged( i.material, age ) * ( i.tone.y * 2 ) * ( 1 + warm * vec3f( 0.3, 0.04, - 0.22 ) );
	// (relief is seen on what is one surface: a stand-in for many has none)
	o.normal = tilted( n, i.dx, i.dy, rise * s.ages[ 1 ].w * o.agree );
	o.mirrors = 0.08 * s.rough.z;
	if ( what == STEM ) {

		o.front = colour * mix( vec3f( 1 ), vec3f( 0.45, 0.42, 0.4 ), own.y );
		o.rough = clamp( s.rough.x + 0.35 * rising( age, 0.6, 1 ), 0.2, 1 );
		o.mirrors *= mix( 1, 0.3, rising( age, 0.5, 0.95 ) );
		return o;

	}
	let veined = colour * mix( vec3f( 1 ), s.vein.rgb, own.y );
	let share = s.ages[ 5 ].w * mix( 1, 0.35, rising( age, 0.72, 0.95 ) );
	o.front = veined * ( 1 - share );
	o.back = mix( veined * s.ages[ 4 ].w, vec3f( 0.12, 0.15, 0.1 ), 0.18 ) * ( 1 - share );
	o.through = veined * s.through.rgb * mix( vec3f( 1 ), s.through.w * vec3f( 1.1, 1, 0.9 ), own.y ) * share;
	o.rough = clamp( mix( s.rough.y, s.rough.x, face ) + 0.3 * rising( age, 0.7, 1 ), 0.2, 1 );
	return o;

}
