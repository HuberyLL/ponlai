// needs: common.wgsl ( of the light )
// How a solid of an effect is written down in the world's pictures: it stands in for render/light/writes.wgsl. What the ground and the
// things are made of the world knows by a number ( Around.ts `known` ); of these each pixel is another, so each says itself what it is: where the
// others tell how far they have gone, it tells how it glows, and where they tell what the wind did, which no wind does to these, what it is made
// of. light/faces.wgsl and shown.wgsl read that again.

/** The number of all that says itself what it is ( light/faces.wgsl `SAYS_ITSELF` ). */
const SAYS = 1800.0;
/** What is added to it for one that flies about: how little the last pictures tell of it, in hundredths ( picture/went.wgsl ). */
const FLIES = 50.0;

struct Thing {
	@location( 0 ) colours: vec4f,
	@location( 1 ) facing: vec4f,
	@location( 2 ) moves: vec4f,
	@location( 3 ) rests: vec4u,
	@location( 4 ) id: u32,         // that none of the world's own triangles is seen there ( things/Things.ts `drawn` )
}

struct Solid {
	front: vec3f,     // the colour it turns back
	rough: f32,
	through: vec3f,   // the colour it lets through, as a leaf does
	shine: f32,       // how strong its gloss is: 1 as wax or glass, 0 none
	normal: vec3f,    // the way it faces, relief and all, and the way its triangle does: both to the side that is seen
	flat_: vec3f,
	kind: u32,        // the flags of common.wgsl
	waxy: f32,        // how much of it is glossy
	glow: vec3f,      // the light it gives of itself
}

/** ( frame.wgsl `flat8` is this of a way whose height comes last ) */
fn folded( n: vec3f ) -> vec2f {

	let p = n.xy / ( abs( n.x ) + abs( n.y ) + abs( n.z ) );
	return select( ( 1 - abs( p.yx ) ) * select( vec2f( - 1 ), vec2f( 1 ), p >= vec2f( 0 ) ), p, n.z >= 0 );

}
fn asByte( v: f32 ) -> u32 { return u32( round( clamp( v, 0, 1 ) * 255 ) ); }

fn written( s: Solid ) -> Thing {

	let past = vec3u( round( sqrt( clamp( s.through, vec3f( 0 ), vec3f( 1 ) ) ) * vec3f( 31, 63, 31 ) ) );
	return Thing(
		vec4f( sqrt( clamp( s.front, vec3f( 0 ), vec3f( 1 ) ) ), s.rough ), vec4f( folded( s.normal.xzy ), 1, 30 ), vec4f( clamp( s.glow, vec3f( 0 ), vec3f( 60000 ) ), SAYS + FLIES ),
		vec4u( pack4x8snorm( vec4f( folded( s.flat_.xzy ), 0, 0 ) ) & 0xffff, ( s.kind & 255 ) | ( asByte( s.waxy ) << 8 ), ( ( s.kind >> 8 ) & 255 ) | ( asByte( s.shine * 0.5 ) << 8 ), past.x | ( past.y << 5 ) | ( past.z << 11 ) ), 0xfffffffeu,
	);

}
