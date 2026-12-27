// The ways a tree has its picture taken from: a square laid over the upper half of all ways ( Cigolle et al., Survey of
// Efficient Representations for Independent Unit Vectors, 2014 ), WAYS x WAYS of them.
const WAYS = 8.0;
fn squareOf( way: vec3f ) -> vec2f {

	let p = way.xz / ( abs( way.x ) + max( way.y, 0.0 ) + abs( way.z ) );
	return vec2f( p.x + p.y, p.x - p.y ) * 0.5 + 0.5;

}
/** the way in the middle of a frame */
fn wayFrom( cell: vec2f ) -> vec3f {

	let e = ( cell + 0.5 ) / WAYS * 2 - 1;
	let p = vec2f( e.x + e.y, e.x - e.y ) * 0.5;
	return normalize( vec3f( p.x, max( 1 - abs( p.x ) - abs( p.y ), 0.0 ), p.y ) );

}
fn acrossOf( way: vec3f ) -> vec3f { return normalize( vec3f( way.z, 0, -way.x ) ); }
