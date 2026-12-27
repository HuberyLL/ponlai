// needs: common.wgsl
// The ground as a map of heights. It is by far the largest thing light falls on, and flat: in cells it
// would stop rays that only pass over it. Declares its bindings itself, in a group of their own.
const FLOOR_MAPS = 3;
struct Span {
	covers: array<vec4f, FLOOR_MAPS>,    // the middle of what each map covers and how far it reaches, metres, the finest first
	tells: array<vec4f, FLOOR_MAPS>,     // x: what a map would have at a height of 0; y: how much less it has a metre higher
	highest: f32,                        // the highest ground there is, and the lowest
	lowest: f32,
}

@group( 1 ) @binding( 0 ) var heights: texture_depth_2d_array;     // the ground as it is seen from straight above
@group( 1 ) @binding( 1 ) var<uniform> span: Span;

fn floorAt( p: vec3f ) -> f32 {

	let size = f32( textureDimensions( heights ).x );
	let most = vec2f( size - 1.01 );
	var level = 0;
	var q = vec2f( 0 );
	loop {

		q = ( ( p.xz - span.covers[ level ].xy ) / span.covers[ level ].zw * 0.5 + 0.5 ) * size - 0.5;
		if ( level == FLOOR_MAPS - 1 || ( all( q >= vec2f( 0 ) ) && all( q <= most ) ) ) { break; }
		level ++;

	}
	q = clamp( q, vec2f( 0 ), most );
	let i = vec2i( q );
	let f = fract( q );
	let seen_ = vec4f( textureLoad( heights, i, level, 0 ), textureLoad( heights, i + vec2i( 1, 0 ), level, 0 ), textureLoad( heights, i + vec2i( 0, 1 ), level, 0 ), textureLoad( heights, i + vec2i( 1, 1 ), level, 0 ) );
	let four = ( span.tells[ level ].x - seen_ ) / span.tells[ level ].y;
	return mix( mix( four.x, four.y, f.x ), mix( four.z, four.w, f.x ), f.y );

}

/** The way the ground faces, over so many metres. */
fn floorNormal( p: vec3f, e: f32 ) -> vec3f {

	return normalize( vec3f( floorAt( p - vec3f( e, 0, 0 ) ) - floorAt( p + vec3f( e, 0, 0 ) ), 2 * e, floorAt( p - vec3f( 0, 0, e ) ) - floorAt( p + vec3f( 0, 0, e ) ) ) );

}
