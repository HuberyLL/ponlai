// needs: common.wgsl
// Air that curls and is nowhere squeezed together, on every scale, for what is drawn out by it into threads.

/** A way across the steepest way of two uneven fields at once: what follows it neither gathers nor thins out. Gradient noise on a lattice of
 * tetrahedra (Perlin, Noise Hardware, 2001; Gustavson, Simplex Noise Demystified, 2005); each part of it is about 1 on the whole. */
fn curled( p: vec3f ) -> vec3f {

	let i = floor( p + ( p.x + p.y + p.z ) / 3 );
	let a = p - i + ( i.x + i.y + i.z ) / 6;
	let g = step( a.yzx, a );
	let l = 1 - g;
	let one = min( g, l.zxy );
	let two = max( g, l.zxy );
	var first = vec3f( 0 );
	var second = vec3f( 0 );
	for ( var c = 0u; c < 4; c ++ ) {

		let o = select( select( select( vec3f( 1 ), two, c == 2 ), one, c == 1 ), vec3f( 0 ), c == 0 );
		let x = a - o + f32( c ) / 6;
		let t = max( 0.5 - dot( x, x ), 0 );
		if ( t == 0 ) { continue; }
		var v = vec3u( vec3i( i + o ) ) * 1664525u + 1013904223u;
		v.x += v.y * v.z;
		v.y += v.z * v.x;
		v.z += v.x * v.y;
		v ^= v >> vec3u( 16 );
		v.x += v.y * v.z;
		v.y += v.z * v.x;
		v.z += v.x * v.y;
		let q = vec3f( v >> vec3u( 16 ) ) / 32767.5 - 1;
		let r = vec3f( v & vec3u( 65535 ) ) / 32767.5 - 1;
		let t4 = t * t * t * t;
		let t3 = 8 * t * t * t;
		first += t4 * q - ( t3 * dot( q, x ) ) * x;
		second += t4 * r - ( t3 * dot( r, x ) ) * x;

	}
	let by = cross( first, second ) * 2660;
	// (now and then two steep places meet: none is thrown out of all measure by it)
	return by / sqrt( 1 + dot( by, by ) * 0.06 );

}
