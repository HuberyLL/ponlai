// What tells one thing that stands in the world from another of its kind: for whoever draws it, itself or a picture of it.

/** three numbers from 0 to 1, the same for the same three */
fn lotsOf( of_: vec3u ) -> vec3f {

	// ( pcg3d: Jarzynski and Olano, Hash Functions for GPU Rendering, JCGT 2020 )
	var h = of_ * 1664525u + 1013904223u;
	h.x += h.y * h.z; h.y += h.z * h.x; h.z += h.x * h.y;
	h ^= h >> vec3u( 16u );
	h.x += h.y * h.z; h.y += h.z * h.x; h.z += h.x * h.y;
	return vec3f( h >> vec3u( 8u ) ) / 16777216.0;

}
/** What its colour is multiplied by: no two beside each other are of one green. */
fn ownOf( at: vec2f ) -> vec3f {

	let l = lotsOf( vec3u( bitcast<vec2u>( at ), 7u ) );
	return ( 0.82 + 0.36 * l.x ) * mix( vec3f( 0.95, 1.0, 1.1 ), vec3f( 1.07, 1.0, 0.88 ), l.y );

}
