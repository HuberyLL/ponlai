// needs: format.wgsl, ask.wgsl, and the bindings `skins`, an array of Skin, `sheets`, the pictures, and `weave`, their sampler
// What a surface of a grown thing is like where it is seen: a leaf by its age and its veins, a stem by its bark, a stone by the
// colours its corners carry and its grain. What people have made is of two more: stone, clay, metal or lacquer with the colours of its
// corners, dirtier and more worn the older it is, and wood, whose years and fibres lie on two pictures. How old it is stands below 0
// in the first of what else would be its sway.

struct Skin {
	ages: array<vec4f, 6>, // w: what it is, how high its relief is, how far spots push its age, its picture's layer, how pale its back is, what part of the light it lets through
	through: vec4f,
	vein: vec4f,
	rough: vec4f,          // its face, its back, how strongly it mirrors, how wide a grain's picture is
}
const SHEET = 1u;
const STEM = 2u;
const STONE = 3u;
const MINERAL = 4u;
const WOOD = 5u;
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

/** a number for each corner of a grid, 0 to 1 */
fn gridLot( q: vec3i ) -> f32 {

	var h = ( bitcast<u32>( q.x ) * 1597334677u ) ^ ( bitcast<u32>( q.y ) * 3812015801u ) ^ ( bitcast<u32>( q.z ) * 668265263u );
	h = ( h ^ ( h >> 15 ) ) * 2246822519u;
	return f32( ( h ^ ( h >> 13 ) ) & 0xffff ) / 65535;

}
/** Clouds of dirt, 0 to 1, as wide as one; two sizes of them. */
fn clouds( p: vec3f ) -> f32 {

	var sum = 0.0;
	for ( var o = 0; o < 2; o ++ ) {

		let q = p * ( 1 + 1.7 * f32( o ) ) + f32( o ) * 17.3;
		let f = fract( q );
		let w = f * f * ( 3 - 2 * f );
		let c = vec3i( floor( q ) );
		var v = 0.0;
		for ( var k = 0; k < 8; k ++ ) {

			let e = vec3i( k & 1, ( k >> 1 ) & 1, k >> 2 );
			let s = select( 1 - w, w, e == vec3i( 1 ) );
			v += s.x * s.y * s.z * gridLot( c + e );

		}
		sum += v * select( 0.36, 0.64, o == 0 );

	}
	return sum;

}

struct Grained { high: f32, tone: f32, rise: vec2f }
/** A picture of a grain laid on from three sides. */
fn grained( i: Asked, n: vec3f, layer: i32, wide: f32 ) -> Grained {

	var w = n * n * n * n;
	w /= w.x + w.y + w.z;
	var g = vec4f( 0 );
	for ( var k = 0u; k < 3; k ++ ) {

		let u = select( 0u, 2u, k == 0 );
		let v = select( 1u, 2u, k == 1 );
		let q = vec2f( i.rest[ u ], i.rest[ v ] ) / wide;
		let x = vec2f( i.dx[ u ], i.dx[ v ] ) / wide;
		let y = vec2f( i.dy[ u ], i.dy[ v ] ) / wide;
		let here = textureSampleGrad( sheets, weave, q, layer, x, y ).xy;
		g += w[ k ] * vec4f( here, textureSampleGrad( sheets, weave, q + x, layer, x, y ).x - here.x, textureSampleGrad( sheets, weave, q + y, layer, x, y ).x - here.x );

	}
	return Grained( g.x, g.y, g.zw );

}

/** Where old wood and old stone are dirty, 0 to 1. */
fn soiled( i: Asked, long: f32 ) -> f32 { return smoothstep( 0.3, 0.7, clouds( i.rest / long ) ); }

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

		let g = grained( i, n, layer, s.rough.w );
		o.front = i.tone.rgb * i.tone.rgb * g.tone * 2;
		o.rough = clamp( i.tone.w, 0.45, 1 );
		o.mirrors = 0.04;
		o.normal = tilted( n, i.dx, i.dy, g.rise * s.ages[ 1 ].w );
		return o;

	}
	let old = clamp( - i.sway.x, 0, 1 );
	if ( what == MINERAL ) {

		// ( its colour: what share of it is red and what blue, and the root of how light it is; `uv`: how deep in a hollow, and how far its finish is gone )
		let g = grained( i, n, layer, s.rough.w );
		let whole = ( 1 - i.uv.y ) * s.ages[ 3 ].x;
		let shows = mix( 1, s.ages[ 1 ].z, whole );
		var c = vec3f( i.tone.x, max( 1 - i.tone.x - i.tone.z, 0 ), i.tone.z ) * ( 3 * i.tone.y * i.tone.y ) * mix( 1, g.tone * 2, shows );
		let cloud = soiled( i, 0.42 );
		let dirt = clamp( old * ( s.ages[ 1 ].x * mix( 0.3, 1.5, cloud ) + s.ages[ 1 ].y * smoothstep( 0.5, 0.66, i.uv.x ) * mix( 0.55, 1.1, cloud ) ), 0, 1 );
		c = mix( c, s.ages[ 0 ].rgb, dirt );
		let crust = old * s.ages[ 2 ].w * smoothstep( -0.3, 0.6, n.y ) * smoothstep( 0.45, 0.62, clouds( i.rest / 0.06 ) ) * mix( 0.1, 1.6, cloud );
		o.front = mix( c, s.ages[ 2 ].rgb, clamp( crust, 0, 0.88 ) );
		o.rough = clamp( i.tone.w + 0.45 * dirt, 0.2, 1 );
		o.mirrors = 0.08 * s.rough.z;
		o.normal = tilted( n, i.dx, i.dy, g.rise * s.ages[ 1 ].w * shows * o.agree );
		return o;

	}
	if ( what == WOOD ) {

		// ( `uv`: how old the tree was where this grew, and along its fibres )
		let years = textureSampleGrad( sheets, weave, i.uv, layer, i.du, i.dv );
		let second = i32( s.ages[ 2 ].w );
		const ACROSS = vec2f( 3, 1 );
		let fibre = textureSampleGrad( sheets, weave, i.uv * ACROSS, second, i.du * ACROSS, i.dv * ACROSS );
		let hard = years.y;
		let streak = 1.2 * ( years.z - 0.5 ) + ( fibre.z - 0.5 );
		let strip = clouds( vec3f( i.uv.x * 3.4, i.uv.y * 0.32, i.tone.y * 40 ) );
		var c = mix( s.ages[ 0 ].rgb, s.ages[ 1 ].rgb, i.tone.x ) * mix( vec3f( 1 ), s.ages[ 4 ].rgb, hard ) * ( 1 + streak * s.ages[ 4 ].w );
		let among = clamp( hard + 0.25 * streak, 0, 1 );
		let age = old + 0.25 * ( soiled( i, 0.6 ) - 0.5 );
		let shade = max( 1 + 0.8 * streak, 0.2 );
		c = mix( c, mix( s.ages[ 5 ].rgb, s.through.rgb, among ) * shade, smoothstep( 0.04, 0.42, age ) );
		c = mix( c, s.vein.rgb * mix( 1, s.rough.w, among ) * shade, smoothstep( 0.3, 0.72, age + ( strip - 0.5 ) * s.through.w * 0.95 + 0.3 * n.y - 0.1 ) );
		c = mix( c, s.ages[ 2 ].rgb * max( mix( 1, 0.8, old ) + 0.6 * streak - 0.35 * hard, 0.2 ), smoothstep( 0.1, 0.8, i.tone.z ) * mix( 0.92, 0.7, old ) );
		c *= ( 1 - max( years.w, 0.6 * fibre.y ) * mix( 0.45, 0.8, old ) ) * ( i.tone.y * i.tone.y * 4 );
		o.front = mix( c, s.ages[ 3 ].rgb, rising( i.tone.w, 0.05, 0.8 ) );
		o.rough = clamp( s.rough.x + 0.22 * old, 0.2, 1 );
		o.mirrors = 0.08 * s.rough.z * mix( 1, 0.45, rising( old, 0, 0.8 ) );
		let rise = vec2f( textureSampleGrad( sheets, weave, i.uv + i.du, layer, i.du, i.dv ).x, textureSampleGrad( sheets, weave, i.uv + i.dv, layer, i.du, i.dv ).x ) - years.x;
		let fine = vec2f( textureSampleGrad( sheets, weave, ( i.uv + i.du ) * ACROSS, second, i.du * ACROSS, i.dv * ACROSS ).x, textureSampleGrad( sheets, weave, ( i.uv + i.dv ) * ACROSS, second, i.du * ACROSS, i.dv * ACROSS ).x ) - fibre.x;
		o.normal = tilted( n, i.dx, i.dy, ( rise * s.ages[ 1 ].w * mix( 1, 0.25, rising( i.tone.z, 0, 0.6 ) ) + fine * s.ages[ 5 ].w ) * o.agree );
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
