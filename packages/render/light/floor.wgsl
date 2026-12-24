// needs: common.wgsl
// The ground as a map of heights. It is by far the largest thing light falls on, and flat: in cells it
// would stop rays that only pass over it. Declares its bindings itself, in a group of their own.
struct Span { middle: vec2f, reach: vec2f, highest: f32 }     // what the map covers, metres; the highest ground

@group( 1 ) @binding( 0 ) var heights: texture_2d<f32>;
@group( 1 ) @binding( 1 ) var<uniform> span: Span;

fn floorAt( p: vec3f ) -> f32 {

	let size = f32( textureDimensions( heights ).x );
	let q = clamp( ( ( p.xz - span.middle ) / span.reach * 0.5 + 0.5 ) * size - 0.5, vec2f( 0 ), vec2f( size - 1.01 ) );
	let i = vec2i( q );
	let f = fract( q );
	return mix( mix( textureLoad( heights, i, 0 ).x, textureLoad( heights, i + vec2i( 1, 0 ), 0 ).x, f.x ), mix( textureLoad( heights, i + vec2i( 0, 1 ), 0 ).x, textureLoad( heights, i + vec2i( 1, 1 ), 0 ).x, f.x ), f.y );

}

/** The way the ground faces, over so many metres. */
fn floorNormal( p: vec3f, e: f32 ) -> vec3f {

	return normalize( vec3f( floorAt( p - vec3f( e, 0, 0 ) ) - floorAt( p + vec3f( e, 0, 0 ) ), 2 * e, floorAt( p - vec3f( 0, 0, e ) ) - floorAt( p + vec3f( 0, 0, e ) ) ) );

}
