// Smooth uneven lumps: their slope, and how high they are, about - 1 to 1; each is about 1 across: gradient noise on a lattice of tetrahedra (Perlin, Noise Hardware, 2001;
// Gustavson, Simplex Noise Demystified, 2005), as curled.wgsl has it, of which this is one field alone.
fn lumpsOf( p: vec3f ) -> vec4f {

	let i = floor( p + ( p.x + p.y + p.z ) / 3 );
	let a = p - i + ( i.x + i.y + i.z ) / 6;
	let g = step( a.yzx, a );
	let l = 1 - g;
	let one = min( g, l.zxy );
	let two = max( g, l.zxy );
	var sum = vec4f( 0 );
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
		let q = vec3f( v >> vec3u( 16 ) ) / 32767.5 - 1;
		sum += t * t * t * vec4f( t * q - 8 * dot( q, x ) * x, t * dot( q, x ) );

	}
	return sum * vec4f( 40, 40, 40, 80 );

}
