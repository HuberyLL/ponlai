// needs: fresnel.wgsl and leaning.wgsl ( render/sea )
// Which way a pixel of the water mirrors. A pixel shows many small faces of the water and each mirrors something else: every picture draws a few
// of them, those that the eye sees most of the likeliest, and the pictures that are gathered into one have many: for what stands there
// ( mirrors.wgsl ) as for the sky and for what comes up from below ( water.wgsl ).
struct Facet {
	back: vec3f,      // where what it mirrors comes from: always from above
	sent: f32,        // how much of that it sends to the eye
	inner: f32,       // and how much it sends of the water's own light, off the next wave that stands before what it would mirror
	stood: f32,       // of what goes down, how much does
}

/** Which of each four pixels asks what it mirrors in a picture: every one in its turn, those that lie across one after the other. */
fn askingIn( four: vec2u, picture: f32 ) -> vec2u { let k = u32( picture ) % 4; return four * 2 + vec2u( ( k + 1 ) / 2 % 2, k % 2 ); }

/** three numbers from 0 to 1 for a pixel, others in each picture, which fill the room between evenly from one to the next ( Roberts 2018 ) */
fn drawn( pixel: vec2u, picture: f32 ) -> vec3f {

	var v = vec3u( pixel, 7u ) * 1664525u + 1013904223u;
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	v ^= v >> vec3u( 16u );
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	return fract( vec3f( v >> vec3u( 8u ) ) / 16777216 + ( picture % 4096 ) * vec3f( 0.8191725134, 0.6710436067, 0.5497004779 ) );

}
fn normally( u: vec2f ) -> f32 { return sqrt( -2 * log( max( u.x, 1e-6 ) ) ) * cos( 6.2831853 * u.y ); }

/** `n`: the way the water faces there, `v`: to the eye, `r`: what a pixel does not show of its slopes, twice their variance along one line. */
fn facetOf( n: vec3f, v: vec3f, r: f32, u: vec3f ) -> Facet {

	let c = max( dot( n, v ), 1e-3 );
	let away = v - c * n;
	let h = select( normalize( cross( n, vec3f( 0.36, 0.48, 0.8 ) ) ), away / max( length( away ), 1e-6 ), dot( away, away ) > 1e-10 );
	let spread = sqrt( 0.5 * r );
	let m = normalize( n + spread * ( leaning( c / max( spread * length( away ), 1e-6 ), u.x ) * h + normally( u.yz ) * cross( n, h ) ) );
	let o = max( dot( v, m ), 1e-4 );
	let F = fresnel( o, WATER );
	let l = 2 * o * m - v;
	// ( a way that goes down, or up so little that the next wave stands before it, meets the water once more: a face of that wave, leaning as
	// these do, mirrors what is beyond. Without this the far sides of ripples would mirror a bright horizon that nobody sees there )
	let shut = hidden( max( l.y, 1e-4 ), r );
	let w = fract( u.zxy + vec3f( 0.31, 0.57, 0.83 ) );
	if ( l.y > 0 && w.x * ( 1 + shut ) >= shut ) { return Facet( l, F, 0, 1 - F ); }
	let flat_ = max( length( l.xz ), 1e-6 );
	let g = -l.xz / flat_;
	let side = spread * normally( w.yz );
	let lean = spread * leaning( max( -l.y / max( spread * flat_, 1e-6 ), -3.0 ), fract( w.x * 97 + w.y ) );
	let q = normalize( vec3f( lean * g.x - side * g.y, 1, lean * g.y + side * g.x ) );
	let k = max( -dot( l, q ), 1e-4 );
	let on = l + 2 * k * q;
	let again_ = fresnel( k, WATER );
	return Facet( normalize( vec3f( on.x, abs( on.y ) + 1e-4, on.z ) ), F * again_, F * ( 1 - again_ ), 1 - F );

}
