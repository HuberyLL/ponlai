// needs: format.wgsl, wind.wgsl, ask.wgsl, spread.wgsl, scene.wgsl
// The detail page's light: one sun and a sky of 32 ways, each with its own pictures of what stands before it (Lights.ts). Plain on
// purpose: it is there to compare two ways to draw a thing, and both get the same.

struct Skin {
	ages: array<vec4f, 6>, // w: what it is, how high its relief is, how far spots push its age, its picture's layer, how pale its back is, what part of the light it lets through
	through: vec4f,
	vein: vec4f,
	rough: vec4f,          // its face, its back, how strongly it mirrors, how wide a grain's picture is
}
@group( 0 ) @binding( 0 ) var<uniform> scene: Scene;
@group( 0 ) @binding( 1 ) var<storage, read> blocks: array<Block>;
@group( 0 ) @binding( 2 ) var<storage, read> places: array<Place>;
@group( 0 ) @binding( 3 ) var<storage, read> picks: array<Pick>;
@group( 0 ) @binding( 4 ) var<storage, read> corners: array<u32>;
@group( 0 ) @binding( 5 ) var<storage, read> triangles: array<u32>;
@group( 0 ) @binding( 6 ) var<storage, read_write> light: array<vec4f>;
@group( 1 ) @binding( 0 ) var ids: texture_2d<u32>;
@group( 1 ) @binding( 1 ) var sunMaps: texture_depth_2d_array;
@group( 1 ) @binding( 2 ) var skyMaps: texture_depth_2d_array;
@group( 1 ) @binding( 3 ) var sheets: texture_2d_array<f32>;
@group( 1 ) @binding( 4 ) var weave: sampler;
@group( 1 ) @binding( 5 ) var<uniform> skins: array<Skin, 128>;
@group( 1 ) @binding( 6 ) var<uniform> ways: array<Way, 33>;      // the sky's, and the sun's last
@group( 1 ) @binding( 7 ) var<uniform> squares: array<vec4f, 76>;      // two for each way of the sky, the sun's: where the middle lies across and up, half how wide, how wide a pixel; 0 for none

const SHEET = 1u;
const STEM = 2u;
const STONE = 3u;
const NOTHING = 0xffffffffu;
const STOPS = array<f32, 6>( 0, 0.25, 0.5, 0.75, 0.88, 1 );

fn hash( p: vec3u ) -> vec2f {

	var v = p * vec3u( 1664525, 1013904223, 747796405 ) + 1013904223;
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	v ^= v >> vec3u( 16 );
	v.x += v.y * v.z; v.y += v.z * v.x;
	return vec2f( v.xy >> vec2u( 8 ) ) / 16777216;

}

fn skyLight( to: vec3f ) -> vec3f {

	let h = clamp( to.y, 0, 1 );
	return mix( vec3f( 0.78, 0.86, 0.95 ), vec3f( 0.2, 0.38, 0.75 ), pow( h, 0.45 ) );

}

/** What a place gets of a light far away, by the picture taken from there. `moved`: how far the surface that is seen may be from where it is, metres; the one that casts may be half a pixel of its picture off: nothing shades itself for either. */
fn reaches( place: vec3f, n: vec3f, k: u32, chance: vec2f, moved: f32 ) -> f32 {

	let w = ways[ k ];
	let first = select( k * 2, 64, k == 32 );
	for ( var i = first; i < select( first + 2, 76, k == 32 ); i ++ ) {

		let square = squares[ i ];
		if ( square.z == 0 ) { continue; }
		let near = place + n * ( square.w * 1.2 + moved );
		let at = ( vec2f( dot( near, w.across.xyz ), dot( near, w.up.xyz ) ) - square.xy ) / square.z;
		if ( any( abs( at ) > vec2f( 0.995 ) ) ) { continue; }
		// (what lies behind all that stands there is not behind the picture's empty places)
		let deep = max( 0.5 + ( dot( near - scene.middle.xyz, w.to.xyz ) + 1.5 * square.w ) / ( 2 * scene.middle.w ), 0 );
		let side = 2 * square.z / square.w;
		let p = vec2i( clamp( ( vec2f( at.x, - at.y ) * 0.5 + 0.5 ) * side + chance - 0.5, vec2f( 0 ), vec2f( side - 1 ) ) );
		if ( k == 32 ) { return select( 0.0, 1.0, textureLoad( sunMaps, p, i - 64, 0 ) <= deep ); }
		return select( 0.0, 1.0, textureLoad( skyMaps, p, i, 0 ) <= deep );

	}
	return 1;

}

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

fn ground( place: vec3f ) -> vec3f {

	let q = place.xz;
	let much = 0.5 + 0.25 * sin( q.x * 0.31 + sin( q.y * 0.43 ) ) + 0.25 * sin( q.y * 0.27 + 1.7 * sin( q.x * 0.19 ) );
	return mix( vec3f( 0.13, 0.115, 0.08 ), vec3f( 0.105, 0.115, 0.065 ), much );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) pixel: vec3u ) {

	let size = vec2u( scene.size.xy );
	if ( any( pixel.xy >= size ) ) { return; }
	let at = vec2f( pixel.xy ) + 0.5;
	let line = scene.corner.xyz + at.x * scene.right.xyz + at.y * scene.down.xyz;
	let way = normalize( line );
	let chance = hash( vec3u( pixel.xy, u32( scene.eye.w ) ) );
	let first = u32( scene.size.z );
	let id = textureLoad( ids, pixel.xy, 0 ).x;
	let toGround = select( 1e9, ( scene.sunlight.w - scene.eye.y ) / way.y, way.y < 0 );
	var colour = skyLight( way );
	var far = 1e9;
	var a: Asked;
	if ( id != NOTHING ) {

		a = ask( id, scene.eye.xyz, line, line + scene.right.xyz, line + scene.down.xyz );
		far = distance( a.place, scene.eye.xyz );

	}
	let v = - way;
	if ( far < toGround ) {

		let long = length( a.normal );
		let agree = min( long / 0.99, 1 );
		let sheet = u32( skins[ a.material ].ages[ 0 ].w ) == SHEET;
		let face = select( 1, faceSeen( a.normal / max( long, 1e-4 ), agree, v ), sheet );
		let p = painted( a, face );
		colour = vec3f( 0 );
		for ( var k = 0u; k < 3; k ++ ) {

			let which = select( first * 2 + k, 32, k == 2 );
			let l = ways[ which ];
			// (what lies a hair above the surface on the light's side)
			let off = select( - a.flat_, a.flat_, dot( a.flat_, l.to.xyz ) > 0 );
			let open = reaches( select( a.rest, a.place, k == 2 ), off, which, chance.yx, 1.5 * far * length( scene.right.xyz ) );
			if ( open == 0 ) { continue; }
			var got: vec3f;
			if ( p.sheet ) {

				let m = litSheet( p.normal, p.agree, v, l.to.xyz );
				got = m.x * p.front + m.y * p.back + m.z * p.through;

			} else { got = p.front * litSolid( p.normal, p.agree, v, l.to.xyz ); }
			colour += l.light.rgb * ( got / TURN + gloss( p.normal, p.agree, v, l.to.xyz, p.rough, p.mirrors, p.sheet ) );

		}

	} else if ( toGround < 1e8 ) {

		let place = scene.eye.xyz + way * toGround;
		let c = ground( place ) / TURN;
		var got = vec3f( 0 );
		for ( var k = 0u; k < 3; k ++ ) {

			let which = select( first * 2 + k, 32, k == 2 );
			let l = ways[ which ];
			if ( l.to.y > 0 ) { got += l.light.rgb * l.to.y * reaches( place, vec3f( 0, 1, 0 ), which, chance.yx, 1.5 * toGround * length( scene.right.xyz ) ); }

		}
		colour = mix( skyLight( vec3f( 0 ) ), c * got, exp( - toGround / 900 ) );

	}
	let k = pixel.y * size.x + pixel.x;
	light[ k ] = select( light[ k ], vec4f( 0 ), scene.size.z == 0 ) + vec4f( colour, select( 0.0, 1.0, far < toGround ) );

}
