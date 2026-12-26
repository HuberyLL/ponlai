// needs: format.wgsl, how corners move (still.wgsl), and the buffers `blocks`, `places`, `picks`, `corners` and `triangles`
// What a pixel sees of a picked triangle, asked of the triangle itself: the place, the way it faces, and all its corners carry.

struct Asked {
	place: vec3f,
	rest: vec3f,         // and where it rests when nothing moves it
	normal: vec3f,       // as long as the ways that are gathered in it agree: 1 where they are one
	flat_: vec3f,        // the triangle's own
	uv: vec2f,
	tone: vec4f,
	sway: vec3f,
	material: u32,
	thing: u32,
	dx: vec3f,           // from this pixel to the next, across and up
	dy: vec3f,
	du: vec2f,
	dv: vec2f,
}

fn tenBits( v: u32, at: u32 ) -> f32 { return f32( bitcast<i32>( v << ( 22 - at ) ) >> 22 ) / 511; }

/** How far along from `a` to `b` and to `c` a line of sight meets their plane. */
fn meets( eye: vec3f, way: vec3f, a: vec3f, e: vec3f, f: vec3f ) -> vec2f {

	let h = cross( way, f );
	let k = 1 / dot( e, h );
	let s = eye - a;
	return k * vec2f( dot( s, h ), dot( way, cross( s, e ) ) );

}

/** A way that a surface faces, after its triangle has moved: from the edges `e0`, `f0` to `e`, `f`. */
fn turnedWith( n: vec3f, e0: vec3f, f0: vec3f, e: vec3f, f: vec3f, up: vec3f ) -> vec3f {

	let up0 = normalize( cross( e0, f0 ) );
	// (a facing goes by what it is across to: it keeps its shares along both edges and up)
	let along = cross( f, up ) * dot( n, e0 ) + cross( up, e ) * dot( n, f0 );
	let out = along / dot( e, cross( f, up ) ) + up * dot( n, up0 );
	return out * ( length( n ) / max( length( out ), 1e-6 ) );

}

/** `way`, `right`, `up`: the line of sight through the pixel, and through its neighbours. */
fn ask( id: u32, eye: vec3f, way: vec3f, right: vec3f, up: vec3f ) -> Asked {

	let pick = picks[ id / MOST_TRIANGLES ];
	let b = blocks[ pick.block ];
	let p = places[ pick.place ];
	let t = triangles[ b.triangle + id % MOST_TRIANGLES ];
	var rest: array<vec3f, 3>;
	var at: array<vec3f, 3>;
	var n: array<vec3f, 3>;
	var uv: array<vec2f, 3>;
	var tone: array<vec4f, 3>;
	var sway: array<vec3f, 3>;
	let size = sizeOf( p );
	for ( var k = 0u; k < 3; k ++ ) {

		let w = ( b.corner + ( ( t >> ( 8 * k ) ) & 255 ) ) * CORNER_WORDS;
		let xy = corners[ w ];
		let zs = corners[ w + 1 ];
		rest[ k ] = stands( p, b.origin + b.step * vec3f( f32( xy & 0xffff ), f32( xy >> 16 ), f32( zs & 0xffff ) ) );
		let v = corners[ w + 2 ];
		n[ k ] = turned( p, vec3f( tenBits( v, 0 ), tenBits( v, 10 ), tenBits( v, 20 ) ) ) / size;
		uv[ k ] = unpack2x16float( corners[ w + 3 ] );
		tone[ k ] = unpack4x8unorm( corners[ w + 4 ] );
		sway[ k ] = swayOf( p, zs, corners[ w + 5 ] );
		at[ k ] = moved( rest[ k ], sway[ k ] );

	}
	let e = at[ 1 ] - at[ 0 ];
	let f = at[ 2 ] - at[ 0 ];
	var o: Asked;
	let raw = meets( eye, way, at[ 0 ], e, f );
	// (the edge of a pixel's middle may lie a hair outside)
	let u = clamp( raw.x, 0, 1 );
	let v = clamp( raw.y, 0, 1 - u );
	let x = clamp( meets( eye, right, at[ 0 ], e, f ) - raw, vec2f( - 1e3 ), vec2f( 1e3 ) );
	let y = clamp( meets( eye, up, at[ 0 ], e, f ) - raw, vec2f( - 1e3 ), vec2f( 1e3 ) );
	o.place = at[ 0 ] + u * e + v * f;
	o.dx = x.x * e + x.y * f;
	o.dy = y.x * e + y.y * f;
	let e0 = rest[ 1 ] - rest[ 0 ];
	let f0 = rest[ 2 ] - rest[ 0 ];
	o.rest = rest[ 0 ] + u * e0 + v * f0;
	o.flat_ = normalize( cross( e, f ) );
	o.normal = turnedWith( n[ 0 ] + u * ( n[ 1 ] - n[ 0 ] ) + v * ( n[ 2 ] - n[ 0 ] ), e0, f0, e, f, o.flat_ );
	o.uv = uv[ 0 ] + u * ( uv[ 1 ] - uv[ 0 ] ) + v * ( uv[ 2 ] - uv[ 0 ] );
	o.du = x.x * ( uv[ 1 ] - uv[ 0 ] ) + x.y * ( uv[ 2 ] - uv[ 0 ] );
	o.dv = y.x * ( uv[ 1 ] - uv[ 0 ] ) + y.y * ( uv[ 2 ] - uv[ 0 ] );
	o.tone = tone[ 0 ] + u * ( tone[ 1 ] - tone[ 0 ] ) + v * ( tone[ 2 ] - tone[ 0 ] );
	o.tone.y = min( o.tone.y * p.light, 1 );
	o.sway = sway[ 0 ] + u * ( sway[ 1 ] - sway[ 0 ] ) + v * ( sway[ 2 ] - sway[ 0 ] );
	o.material = t >> 24;
	o.thing = p.thing & 0xffffffu;
	return o;

}
