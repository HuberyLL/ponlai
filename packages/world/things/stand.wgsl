// How what has its pictures stands in the world ( Far.ts ).

/** One that has its picture, as the crowds hold it ( Far.ts ). `lean`: the way up where it stands, x and z, -1 to 1 in 16 bits each. */
struct Stand { at: vec3f, size: f32, sheet: u32, turn: f32, wide: f32, lean: u32 }

fn upOf( t: Stand ) -> vec3f { let e = unpack2x16snorm( t.lean ); return vec3f( e.x, sqrt( max( 1 - dot( e, e ), 0.05 ) ), e.y ); }
/** into its own frame, and back: it is turned about its height, and then stood as the ground faces ( Things.ts `lotOf` ) */
fn back( v: vec3f, t: Stand ) -> vec3f {

	let c = cos( t.turn );
	let s = sin( t.turn );
	let q = vec3f( v.x * c + v.z * s, v.y, v.z * c - v.x * s );
	let u = upOf( t );
	let e = u.xz;
	let k = dot( e, q.xz ) / ( 1 + u.y );
	return vec3f( q.x - e.x * k + e.x * q.y, u.y * q.y - dot( e, q.xz ), q.z - e.y * k + e.y * q.y );

}
fn into( v: vec3f, t: Stand ) -> vec3f {

	let u = upOf( t );
	let e = u.xz;
	let k = dot( e, v.xz ) / ( 1 + u.y );
	let q = vec3f( v.x - e.x * k - e.x * v.y, u.y * v.y + dot( e, v.xz ), v.z - e.y * k - e.y * v.y );
	let c = cos( t.turn );
	let s = sin( t.turn );
	return vec3f( q.x * c - q.z * s, q.y, q.x * s + q.z * c );

}
