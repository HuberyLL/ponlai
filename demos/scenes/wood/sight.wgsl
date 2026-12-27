// needs: common.wgsl, volume.wgsl, straight.wgsl or one like it, wind.wgsl, rain.wgsl, weather.wgsl, worn.wgsl, wood.wgsl, format.wgsl, finely.wgsl
// What the detail system has drawn says of each pixel which triangle of which block it shows. Here the pixel asks that
// triangle for all that wood.wgsl's corners hand over, and is painted by the same rules.

@group( 1 ) @binding( 0 ) var ids: texture_2d<u32>;
@group( 1 ) @binding( 1 ) var<storage, read> blocks: array<Block>;
@group( 1 ) @binding( 2 ) var<storage, read> places: array<Place>;
@group( 1 ) @binding( 3 ) var<storage, read> picks: array<Pick>;
@group( 1 ) @binding( 4 ) var<storage, read> corners: array<u32>;
@group( 1 ) @binding( 5 ) var<storage, read> triangles: array<u32>;
@group( 1 ) @binding( 6 ) var<uniform> own: array<vec4u, 64>;       // the place's number of each of the detail system's materials
@group( 1 ) @binding( 7 ) var<uniform> shown: array<vec4f, 256>;    // how strongly each of the place's materials shows what light it gives

const NOTHING = 0xffffffffu;
/** A number of its own for what stands for many copies: the middle of what theirs would do (wood.wgsl `painted`). */
const MANY = 0.4788;

fn tenBits( v: u32, at: u32 ) -> f32 { return f32( bitcast<i32>( v << ( 22 - at ) ) >> 22 ) / 511; }

/** How far along from `a` by `e` and by `f` a line of sight meets their plane. */
fn meets( line: Line, a: vec3f, e: vec3f, f: vec3f ) -> vec2f {

	let h = cross( line.way, f );
	let s = line.start - a;
	return vec2f( dot( s, h ), dot( line.way, cross( s, e ) ) ) / dot( e, h );

}

@vertex fn whole( @builtin( vertex_index ) i: u32 ) -> @builtin( position ) vec4f { return vec4f( vec2f( f32( i & 1 ), f32( i >> 1 ) ) * 4 - 1, 0, 1 ); }

@fragment fn asked( @builtin( position ) clip: vec4f ) -> Thing {

	let pixel = vec2u( clip.xy );
	let id = textureLoad( ids, pixel, 0 ).x;
	if ( id == NOTHING ) { discard; }
	let pick = picks[ id / MOST_TRIANGLES ];
	let b = blocks[ pick.block ];
	let p = places[ pick.place ];
	let t = triangles[ b.triangle + id % MOST_TRIANGLES ];
	let material = own[ ( t >> 24 ) / 4 ][ ( t >> 24 ) % 4 ];
	let kind = materials[ material ].kind;
	var rest: array<vec3f, 3>;
	var at: array<vec3f, 3>;
	var n: array<vec3f, 3>;
	var uv: array<vec2f, 3>;
	var tone: array<vec4f, 3>;
	for ( var k = 0u; k < 3; k ++ ) {

		let w = ( b.corner + ( ( t >> ( 8 * k ) ) & 255 ) ) * CORNER_WORDS;
		let xy = corners[ w ];
		let zs = corners[ w + 1 ];
		rest[ k ] = stands( p, b.origin + b.step * vec3f( f32( xy & 0xffff ), f32( xy >> 16 ), f32( zs & 0xffff ) ) );
		let v = corners[ w + 2 ];
		let now = swayAt( rest[ k ], turned( p, vec3f( tenBits( v, 0 ), tenBits( v, 10 ), tenBits( v, 20 ) ) ), kindBy( swayOf( p, zs, corners[ w + 5 ] ) ) );
		at[ k ] = rest[ k ] + now.by;
		n[ k ] = turned( p, vec3f( tenBits( v, 0 ), tenBits( v, 10 ), tenBits( v, 20 ) ) ) - now.turn;
		uv[ k ] = unpack2x16float( corners[ w + 3 ] );
		tone[ k ] = unpack4x8unorm( corners[ w + 4 ] );

	}
	let e = at[ 1 ] - at[ 0 ];
	let f = at[ 2 ] - at[ 0 ];
	let level = overThem( at );
	let line = lineOf( rayOf( eye, pixel ), level );
	let raw = meets( line, at[ 0 ], e, f );
	// (the edge of a pixel's middle may lie a hair outside)
	let u = clamp( raw.x, 0, 1 );
	let v = clamp( raw.y, 0, 1 - u );
	let x = clamp( meets( lineOf( rayOf( eye, pixel + vec2u( 1, 0 ) ), level ), at[ 0 ], e, f ) - raw, vec2f( - 1e3 ), vec2f( 1e3 ) ) * eye.jitter.z;
	let y = clamp( meets( lineOf( rayOf( eye, pixel + vec2u( 0, 1 ) ), level ), at[ 0 ], e, f ) - raw, vec2f( - 1e3 ), vec2f( 1e3 ) ) * eye.jitter.z;
	let d = uv[ 1 ] - uv[ 0 ];
	let g = uv[ 2 ] - uv[ 0 ];
	let one = p.a.w != 0 || p.c.w != 0;
	let copy = copyAt( p.a.w, p.c.w );
	var i: Corner;
	i.clip = clip;
	i.place = at[ 0 ] + u * e + v * f;
	i.normal = n[ 0 ] + u * ( n[ 1 ] - n[ 0 ] ) + v * ( n[ 2 ] - n[ 0 ] );
	i.material = material;
	i.copy = glowingAs( kind, copy );
	i.uv = uv[ 0 ] + u * d + v * g;
	i.tone = tone[ 0 ] + u * ( tone[ 1 ] - tone[ 0 ] ) + v * ( tone[ 2 ] - tone[ 0 ] );
	i.whole = select( MANY, f32( copy ) / 65536, one );
	i.rest = rest[ 0 ] + u * ( rest[ 1 ] - rest[ 0 ] ) + v * ( rest[ 2 ] - rest[ 0 ] );
	i.shows = shown[ material ].x * waxing( i.rest, kind );
	i.own = i.rest;
	let plane = cross( e, f );
	return painting( i, dot( plane, line.start - at[ 0 ] ) > 0, plane, Steps( mat2x3f( x.x * e + x.y * f, y.x * e + y.y * f ), mat2x2f( x.x * d + x.y * g, y.x * d + y.y * g ) ) );

}
