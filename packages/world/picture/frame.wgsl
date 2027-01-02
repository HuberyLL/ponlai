// What every shader of a picture knows: where it is seen from, where the light comes from, and how the sun's shadows lie.
const SQUARES = 3u;
struct Frame {
	toClip: mat4x4f,        // with the picture's shift
	fromClip: mat4x4f,
	still: mat4x4f,         // without it
	before: mat4x4f,        // the last picture's, without it
	eye: vec4f,             // the fourth: the second it is
	sun: vec4f,             // the way to the sun, or at night to the great moon; the fourth: half its width, as a slope
	sunlight: vec4f,        // how far from the eye trees are sown where woods are painted from afar ( things/Sown.ts ), metres, 0 where they are not; the fourth: what the picture will be multiplied by, about
	size: vec4f,            // the picture's width and height, and one over them
	shift: vec4f,           // of this picture and of the last, in parts of the picture
	lens: vec4f,            // near, pixels a metre is at a metre's distance, how many pictures there were before, the sea's level
	world: vec4f,           // half the world's side; how high snow stays; how many of the squares there are; the fourth: whether the last picture is worth anything
	wind: vec4f,            // the way it blows over the ground, how hard; the fourth: how thick the mist is that lies low
	squares: array<mat4x4f, SQUARES>,           // from the world into each of the sun's squares ( light/Squares.ts ), as many as `world` says
	reach: array<vec4f, SQUARES>,               // how wide a square is, metres, how deep, and one over its texels
	was: vec4f,             // the second it was in the last picture; whether the plain mean of all pictures goes on ( truth.wgsl ); how much higher than over the sea the low clouds hang; how hard it comes down at all, as rain or as snow
	shown: vec4f,           // the finished picture's width and height, and one over them: it may be larger than what is drawn ( `size` ), and is gathered from many of those
	grounds: array<vec4f, 3>,                   // how far from the eye the ground of each level goes ( land/Tiles.ts )
	rain: vec4f,            // how hard it rains, 1 a downpour; how wet that has left what lies open: up to 0.6 water soaks in, then it stands on things as a film; how much drips from the crowns; and whether `roofs` ( rain/rained.wgsl ) tells of what stands here
	falls: vec4f,           // how far the rain is blown aside for each metre that it falls; and the corner of the square that `roofs` tells of
}

fn placeOf( f: ptr<uniform, Frame>, uv: vec2f, depth: f32 ) -> vec3f {

	let p = ( *f ).fromClip * vec4f( uv.x * 2 - 1, 1 - uv.y * 2, depth, 1 );
	return p.xyz / p.w;

}
/** the way a pixel looks */
fn wayOf( f: ptr<uniform, Frame>, uv: vec2f ) -> vec3f {

	// ( as a place without end, not as one just before the eye less the eye itself: that is lost among kilometres )
	return normalize( ( ( *f ).fromClip * vec4f( uv.x * 2 - 1, 1 - uv.y * 2, 0, 1 ) ).xyz );

}

/** How much of the map's woods has crowns over a place: all, but where trees are sown round the eye alone, past which the woods are only painted. */
fn crownsOver( f: ptr<uniform, Frame>, p: vec3f ) -> f32 {

	let reach = ( *f ).sunlight.x;
	return select( 1.0, 1 - smoothstep( 0.72, 1.0, distance( p.xz, ( *f ).eye.xz ) / max( reach, 1.0 ) ), reach > 0 );

}

/** where a way stands in a picture without the shift */
fn straightAt( f: ptr<uniform, Frame>, way: vec3f ) -> vec2f {

	let p = ( *f ).still * vec4f( way, 0 );
	return p.xy / p.w * vec2f( 0.5, -0.5 ) + 0.5;

}

/** A direction on the eight sides of an octahedron laid flat, -1 to 1, y up. */
fn flat8( n: vec3f ) -> vec2f {

	let p = n.xz / ( abs( n.x ) + abs( n.y ) + abs( n.z ) );
	return select( p, ( 1 - abs( p.yx ) ) * select( vec2f( -1 ), vec2f( 1 ), p >= vec2f( 0 ) ), n.y < 0 );

}
fn round8( e: vec2f ) -> vec3f {

	var n = vec3f( e.x, 1 - abs( e.x ) - abs( e.y ), e.y );
	let t = max( -n.y, 0.0 );
	n.x += select( t, -t, n.x >= 0 );
	n.z += select( t, -t, n.z >= 0 );
	return normalize( n );

}

fn hash1( p: vec2u ) -> f32 {

	var h = ( p.x * 1597334677u ) ^ ( p.y * 3812015801u );
	h = ( h ^ ( h >> 15 ) ) * 2246822519u;
	return f32( h ^ ( h >> 13 ) ) / 4294967296.0;

}
/** evenly spread noise over the picture, another one each time ( Jimenez 2014 ) */
fn woven( pixel: vec2f, turn: f32 ) -> f32 { return fract( 52.9829189 * fract( dot( pixel + 5.588238 * ( turn % 64 ), vec2f( 0.06711056, 0.00583715 ) ) ) ); }

/** what a far plant is called in the fourth number of `moves`, and so much more the more strongly it shines, 0 to 1 */
const FAR_PLANT = 2.0;
const FAR_SHINES = 0.45;

/** How much light comes through a surface and how far the ways that are gathered in it agree, in one number, and back: the finer the nearer that is to all of them, for a mirror that is a hair less than whole is already a much blunter one. */
fn toldOf( through: f32, agree: f32 ) -> f32 { return 2 * round( sqrt( 1 - clamp( agree, 0, 1 ) ) * 15 ) + 0.98 * clamp( through, 0, 1 ); }
fn throughOf( told: f32 ) -> f32 { return ( told - 2 * floor( told / 2 ) ) / 0.98; }
fn agreeOf( told: f32 ) -> f32 { let apart = floor( told / 2 ) / 15; return 1 - apart * apart; }

/** from how high over the sea the rain falls, metres: from the low clouds, which hang higher over high land */
fn rainsFrom( f: ptr<uniform, Frame> ) -> f32 { return 900.0 + ( *f ).was.z; }
/**
 * How much of the light on its way through the rain a metre scatters: from a downpour one sees half a mile ( about twice what Atlas 1953 measured, as a rain that is
 * seen has large drops ); snow hides no less. High land is looked over from miles away and would be lost in that: there a mountain ten miles off still stands pale behind it.
 */
fn rainVeil( f: ptr<uniform, Frame> ) -> f32 { return 0.005 * pow( 0.03, min( ( *f ).was.z / 1700.0, 1.0 ) ) * pow( ( *f ).was.w, 1.3 ); }
