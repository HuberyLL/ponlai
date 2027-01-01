// The rivers as a function of place: how high the water of the nearest one stands, which way it runs and how fast, and how wild it is.
// Their middles are straight pieces ( Rivers.ts ); a net over the world says which come near each of its squares.
struct Piece { a: vec4f, along: vec4f, b: vec4f, blong: vec4f, more: vec4f }      // its ends: where, half as wide; which way it runs there, how fast, how far along; how steeply it falls, and how sharply it bends at each end, 1/m, above 0 to the right; 1 where its water stands
@group( 0 ) @binding( 40 ) var<storage, read> pieces: array<Piece>;
@group( 0 ) @binding( 41 ) var<storage, read> squares_of: array<u32>;     // for each square of the net where its list begins; it ends where the next begins
@group( 0 ) @binding( 42 ) var<storage, read> lists: array<u32>;
const RIVER_NET = 16.0;                 // how wide a square is, metres ( Rivers.ts )

struct River {
	past: f32,              // how far beyond the water's edge, metres; below 0 in the river; very large where there is none
	level: f32, half: f32,
	way: vec2f,
	side: f32,              // metres from its middle, to the right of the way it runs
	along: f32, fast: f32, falls: f32, bends: f32,
	still: f32,             // 1: it stands
}
fn riverAt( at: vec2f, half_world: f32 ) -> River {

	var o = River( 1e9, 0, 1, vec2f( 1, 0 ), 0, 0, 0, 0, 0, 0 );
	let n = i32( 2 * half_world / RIVER_NET );
	let c = vec2i( floor( ( at + half_world ) / RIVER_NET ) );
	if ( any( c < vec2i( 0 ) ) || any( c >= vec2i( n ) ) ) { return o; }
	let square = u32( c.y * n + c.x );
	let end = squares_of[ square + 1 ];
	for ( var k = squares_of[ square ]; k < end; k ++ ) {

		let p = &pieces[ lists[ k ] ];
		let a = ( *p ).a;
		let b = ( *p ).b;
		let d = b.xz - a.xz;
		let t = clamp( dot( at - a.xz, d ) / max( dot( d, d ), 1e-6 ), 0.0, 1.0 );
		let off = at - a.xz - d * t;
		let half = mix( a.w, b.w, t );
		let past = length( off ) - half;
		if ( past >= o.past ) { continue; }
		// ( it turns evenly from one end to the other: no two pieces meet at an edge )
		let e = mix( ( *p ).along, ( *p ).blong, t );
		let way = normalize( e.xy );
		o = River( past, mix( a.y, b.y, t ), half, way, length( off ) * select( -1.0, 1.0, dot( off, vec2f( -way.y, way.x ) ) >= 0 ), e.w, e.z, ( *p ).more.x, mix( ( *p ).more.y, ( *p ).more.z, t ), ( *p ).more.w );

	}
	return o;

}
/** How the water of a river runs where it is so deep: x and z, metres a second, and how wild it is, 0 to 1. */
fn riverRuns( r: River, deep: f32 ) -> vec3f {

	let most = 0.3 + 0.24 * r.half;
	let e = clamp( r.side / r.half, -1.2, 1.2 );
	// ( a river goes in steps: where it is flat for a while it is steeper after )
	let steps = riffled( r.along / ( 9 * r.half ) );
	// fastest over its deepest, slow along the banks, and quicker outside of a bend
	let fast = r.fast * mix( 0.72, 1.3, steps ) * 1.25 * pow( clamp( deep / most, 0.0, 1.3 ), 0.6 ) * clamp( 1 - 1.3 * r.bends * r.half * e, 0.55, 1.45 );
	let swift = fast / sqrt( 9.81 * max( deep, 0.12 ) );
	return vec3f( r.way * fast, smoothstep( 0.48, 1.05, swift ) );

}
fn riffled( x: f32 ) -> f32 { let i = floor( x ); let f = x - i; return mix( lot2( vec2i( i32( i ), 0 ), 71 ), lot2( vec2i( i32( i ) + 1, 0 ), 71 ), f * f * ( 3 - 2 * f ) ); }
