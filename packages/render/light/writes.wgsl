// needs: common.wgsl, volume.wgsl
// How a thing is written down, without any light, so that the light reads it (faces.wgsl, shown.wgsl): the five colours
// that a drawing hands over. A scene that keeps its pictures in another way has a file of its own in the place of this one.

/** A way in two numbers from - 1 to 1. */
fn folded( n: vec3f ) -> vec2f {

	let p = n.xy / ( abs( n.x ) + abs( n.y ) + abs( n.z ) );
	return select( ( 1 - abs( p.yx ) ) * select( vec2f( - 1 ), vec2f( 1 ), p >= vec2f( 0 ) ), p, n.z >= 0 );

}

struct Thing {
	@location( 0 ) front: vec4f,      // w: how rough
	@location( 1 ) through: vec4f,    // w: its shine
	@location( 2 ) facing: vec4f,     // the smooth normal and the triangle's own, folded
	@location( 3 ) kind: vec4u,       // what it is, how much of it is glossy, how wide it is, which one of the things that glow (thing.wgsl)
	@location( 4 ) glow: u32,         // the light it gives of itself (volume.wgsl `squeezed`)
}

/** What one pixel shows of something solid, before any light. */
struct Solid {
	front: vec3f,     // the colour it turns back
	rough: f32,
	through: vec3f,   // the colour it lets through, as a leaf does
	shine: f32,       // how strong its gloss is: 1 as wax or glass (gloss.wgsl `STRAIGHT_ON`), 0 none
	normal: vec3f,    // the way it faces, relief and all, and the way its triangle does: both to the side that is seen
	flat_: vec3f,
	kind: u32,        // the flags of common.wgsl: FIRM for what no wind moves, LEAF for what is thin, METAL for what mirrors in its own colour
	waxy: f32,        // how much of it is glossy
	glow: vec3f,      // the light it gives of itself
}

fn written( s: Solid ) -> Thing {

	return Thing( vec4f( s.front, s.rough ), vec4f( s.through, s.shine ), vec4f( folded( s.normal ), folded( s.flat_ ) ), vec4u( ( s.kind & 255 ) + 1, u32( round( clamp( s.waxy, 0, 1 ) * 255 ) ), ( s.kind >> 8 ) & 255, 0 ), squeezed( s.glow ) );

}
