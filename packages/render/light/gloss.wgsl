// needs: common.wgsl
// The gloss over a thing's colour (Gloss.ts). Declares its binding itself, beside the sun's.
@group( 2 ) @binding( 13 ) var<uniform> glossTable: array<vec4f, 1024>;     // 32 by 32

const STRAIGHT_ON = 0.0674;     // what a shine of 1 turns back of light that falls straight on

/** A thing's gloss as one looks at it. */
struct Gloss {
	n: vec3f,
	v: vec3f,       // toward the eye
	nv: f32,
	alpha: f32,
	f0: f32,
	eta: f32,
	taken: f32,     // what part of the light the colour under it never gets
	sent: f32,      // and what part of the light from everywhere comes back to the eye
	more: f32,      // light that goes from mirror to mirror before it leaves
}

fn glossOf( n: vec3f, v: vec3f, rough: f32, shine: f32 ) -> Gloss {

	let nv = clamp( dot( n, v ), 0.03, 1 );
	let f0 = max( shine * STRAIGHT_ON, 1e-5 );
	let q = clamp( vec2f( nv, rough ) * 32 - 0.5, vec2f( 0 ), vec2f( 30.99 ) );
	let i = u32( q.y ) * 32 + u32( q.x );
	let f = fract( q );
	let t = mix( mix( glossTable[ i ], glossTable[ i + 1 ], f.x ), mix( glossTable[ i + 32 ], glossTable[ i + 33 ], f.x ), f.y );
	// (between the table's three shines: even steps in the fourth root)
	let z = pow( f0, 0.25 );
	let graze = select( mix( t.y, t.z, ( z - 0.4162 ) / 0.0982 ), mix( t.x, t.y, max( ( z - 0.3162 ) / 0.1, - 1 ) ), z < 0.4162 );
	let taken = f0 + ( 1 - f0 ) * max( graze, 0 );
	let more = 1 + ( f0 + 0.05 ) * ( 1 - t.w ) / t.w;
	return Gloss( n, v, nv, max( rough * rough, 1e-3 ), f0, ( 1 + sqrt( f0 ) ) / ( 1 - sqrt( f0 ) ), taken, taken * t.w * more, more );

}

/** How much of the light its tiny mirrors turn away goes past the others that stand before it. */
fn leaves( alpha: f32, nl: f32 ) -> f32 {

	let a2 = alpha * alpha;
	return 2 * nl / ( nl + sqrt( a2 + ( 1 - a2 ) * nl * nl ) );

}

/** The way one of its tiny mirrors faces, by chance as often as the eye sees it (Heitz, Sampling the GGX
 * Distribution of Visible Normals, 2018). */
fn tinyMirror( s: Gloss, chance: vec2f ) -> vec3f {

	let u = normalize( cross( select( vec3f( 0, 1, 0 ), vec3f( 1, 0, 0 ), abs( s.n.y ) > 0.9 ), s.n ) );
	let w = cross( s.n, u );
	let v = normalize( vec3f( s.alpha * dot( s.v, u ), s.alpha * dot( s.v, w ), s.nv ) );
	let a = select( vec3f( 1, 0, 0 ), vec3f( - v.y, v.x, 0 ) / max( length( v.xy ), 1e-6 ), length( v.xy ) > 1e-6 );
	let b = cross( v, a );
	let r = sqrt( chance.x );
	let turn = 2 * PI * chance.y;
	let x = r * cos( turn );
	let half = 0.5 * ( 1 + v.z );
	let y = ( 1 - half ) * sqrt( 1 - x * x ) + half * r * sin( turn );
	let h = a * x + b * y + v * sqrt( max( 0, 1 - x * x - y * y ) );
	return normalize( ( u * h.x + w * h.y ) * s.alpha + s.n * max( h.z, 1e-5 ) );

}

/** What the gloss sends to the eye of light from a direction, that light being what falls on a card that faces it. */
fn glossToward( s: Gloss, l: vec3f, alpha: f32 ) -> f32 {

	let nl = dot( s.n, l );
	if ( nl <= 0 ) { return 0; }
	let h = normalize( s.v + l );
	let nh = dot( s.n, h );
	let c = max( dot( s.v, h ), 0 );
	let a2 = alpha * alpha;
	let e = nh * nh * ( a2 - 1 ) + 1;
	let spread = a2 / ( PI * e * e );
	let shadow = 0.5 / ( nl * sqrt( a2 + ( 1 - a2 ) * s.nv * s.nv ) + s.nv * sqrt( a2 + ( 1 - a2 ) * nl * nl ) );
	return spread * shadow * mirrors( s.eta, c ) * nl;

}
