// What the light's shaders share: the camera's rays, folded directions, and the question every light
// is asked with - does anything stand between this place and that direction?

const PI = 3.14159265358979;

struct Eye {
	toClip: mat4x4f,
	at: vec4f,        // w: the near plane
	right: vec4f,     // as long as half the picture is wide a metre away; w: the picture's width in pixels
	up: vec4f,        // as long as half the picture is high; w: its height
	ahead: vec4f,     // w: the height under which nothing is shown: that of the water a picture is mirrored in
	jitter: vec4f,    // xy: this frame's shift of the picture, in halves of it; z: how wide a pixel of the picture it is shown as is, over one of its own
}

/** The ray through a pixel's middle; its end lies one metre along the view. */
fn rayOf( eye: Eye, pixel: vec2u ) -> vec3f {

	let q = ( vec2f( pixel ) + 0.5 ) / vec2f( eye.right.w, eye.up.w ) * 2 - 1;
	return eye.ahead.xyz + eye.right.xyz * ( q.x - eye.jitter.x ) + eye.up.xyz * ( - q.y - eye.jitter.y );

}

fn unfolded( f: vec2f ) -> vec3f {

	let n = vec3f( f, 1 - abs( f.x ) - abs( f.y ) );
	let t = max( - n.z, 0 );
	return normalize( vec3f( n.xy - select( vec2f( - t ), vec2f( t ), n.xy >= vec2f( 0 ) ), n.z ) );

}

/** What stands nearest a light, seen along one direction from far off. */
struct Map {
	u: vec4f,         // a place's coordinates in the map: across and up, -1 to 1
	v: vec4f,
	d: vec4f,         // and its depth, 0 nearest the light
	toward: vec4f,    // the direction of the light; w: how many texels across
	light: vec4f,     // what comes from there onto a card that faces it, over a white card's brightness times pi
	slope: vec4f,     // xy: turns a plane's lean into depth a texel; z: the depth two things must differ by; w: how much deeper rough things are drawn, and how much thinner thick ones
}

fn mapped( m: Map, p: vec3f ) -> vec3f {

	let q = vec4f( p, 1 );
	return vec3f( dot( m.u, q ), dot( m.v, q ), dot( m.d, q ) );

}

/** Whether a map tells of a place: it lies in the picture and before the map's far end. */
fn holds( at: vec3f ) -> bool { return all( abs( at.xy ) < vec2f( 0.995 ) ) && at.z < 1; }

/** Where between four texels a place lies: `st` whole texels, `f` the way to the next. */
struct Between { i: vec2f, f: vec2f }
fn between( m: Map, at: vec3f ) -> Between {

	let st = vec2f( at.x, - at.y ) * 0.5 * m.toward.w + 0.5 * m.toward.w - 0.5;
	let i = floor( st );
	return Between( i, st - i );

}

/** How deep the surface of a place lies at the four texels round it, in the order a gather gives them: on the plane
 * of its own triangle, and no further from its own depth than it goes on (`surface`). */
fn plane( m: Map, z: f32, g: vec4f, f: vec2f ) -> vec4f {

	let facing = dot( g.xyz, m.toward.xyz );
	let steep = select( - 1.0, 1.0, facing > 0 ) / max( abs( facing ), 0.04 );
	let lean = vec2f( dot( g.xyz, m.u.xyz ), - dot( g.xyz, m.v.xyz ) ) * m.slope.xy * steep;
	let low = - dot( lean, f );
	let goes = vec4f( g.w * length( m.d.xyz ) );
	return z - min( m.slope.z, apartOf( g ) * length( m.d.xyz ) ) + clamp( vec4f( low + lean.y, low + lean.x + lean.y, low + lean.x, low ), - goes, goes );

}

fn blended( free: vec4f, f: vec2f ) -> f32 { return mix( mix( free.w, free.z, f.x ), mix( free.x, free.y, f.x ), f.y ); }

/** Whether a place sees the light of a map: 0 to 1 across a texel. `g` is its own surface (`surface`):
 * the four texels round it are judged against that plane, not against the place alone, so a
 * leaf in the light never shades itself and what touches it still does. */
fn seen( maps: texture_depth_2d_array, taps: sampler, m: Map, layer: u32, at: vec3f, g: vec4f ) -> f32 {

	let b = between( m, at );
	let there = textureGather( maps, taps, ( b.i + 1 ) / m.toward.w, layer );
	return blended( select( vec4f( 0 ), vec4f( 1 ), there >= plane( m, at.z, g, b.f ) ), b.f );

}

/** The sun's light past the crowns, on a few sheets one above the other (dapple.wgsl). They follow the land: each is a
 * certain way up every beam from where that beam lands. */
struct Fall {
	u: vec4f,         // a place's coordinates in the picture, -1 to 1: the same on every sheet
	v: vec4f,
	middle: vec4f,    // w: how many sheets
	across: vec4f,    // half the picture as steps in the world; w: the height from which it is told where a beam lands
	up: vec4f,        // w: how much higher the next sheet is
	toward: vec4f,    // the middle of the sun; w: directions over its disc
	light: vec4f,     // what all of it brings to a card that faces it, as in `Map`; w: the pictures' layer with its lowest sheets
}

/** So far up its beam from where that lands the first sheet is, metres. */
const LOWEST = 2.0;
/** The pictures' last layer tells of all levels where their beams land, one square beside the other, so many texels each way. */
const LANDFALL = 256u;
fn landsAt( spot: vec2f, level: u32, size: f32 ) -> vec2f {

	let q = clamp( ( vec2f( spot.x, - spot.y ) * 0.5 + 0.5 ) * f32( LANDFALL ), vec2f( 0.5 ), vec2f( f32( LANDFALL ) - 0.5 ) );
	return ( q + vec2f( f32( level * LANDFALL ), 0 ) ) / size;

}

/** What a thing is made of: the colour it turns back on either side, the one it lets through; how rough
 * its face and its back are; how much of it is glossy, how strongly, and what part of the light from
 * everywhere that turns back. `kind`: the flags below, with how wide it is in the second byte (`wideOf`). */
struct Material { front: vec3f, gloss: f32, through: vec3f, matt: f32, shine: f32, kind: u32, waxy: f32, sheen: f32 }

/** What a thing turns back of light from everywhere, colour and gloss together. */
fn turnedBack( m: Material ) -> vec3f { return mix( m.front, vec3f( m.waxy ), m.sheen ); }
const LEAF = 1u;      // thin: lit from both sides
const HIGH = 2u;      // stands high: a tree's
const METAL = 4u;
const THICK = 8u;     // nothing is seen through it, however coarse the cells
const GROUND = 16u;   // counts with the low things and with the high ones
const SMALL = 32u;    // as small as the gaps round it, like a tree's leaves and twigs: only the sky's own maps can tell its shade
const FIRM = 64u;     // no wind moves it
const GLOWS = 128u;   // glows all over: its own light on itself is in what is seen of it, not in what falls on it
const CARPET = 65536u;      // and grows as a carpet, of which all counts as one thing

/** How far the surface of a small thing goes on, metres: a leaf of moss, a blade of grass. It is told in halves of a
 * millimetre; what does not tell it is as wide as can be. */
fn wideOf( kind: u32 ) -> f32 {

	let halves = ( kind >> 8 ) & 255;
	return select( f32( halves ) * 0.0005, WIDE, halves == 0 );

}
const WIDE = 1000.0;

/** The surface a place lies on, as a map is asked about it: the way its triangle faces, and how far it goes on. A map's texel
 * is wider than a leaf of moss: beside the leaf it shows another, which may well stand in the light. */
fn surface( faces: vec3f, kind: u32 ) -> vec4f { return vec4f( faces, wideOf( kind ) ); }

/** So far before such a surface must a thing stand to shade it, metres, where a map would have it further for its own
 * coarseness: the leaves of moss lie closer than that to one another. */
fn apartOf( surface: vec4f ) -> f32 { return 0.001 + 0.25 * surface.w; }

/** A number of 16 bits for the one copy of a thing that stands at a place, never 0 (Glows.ts has it too). */
fn copyAt( x: f32, z: f32 ) -> u32 { return max( ( bitcast<u32>( x ) ^ ( bitcast<u32>( z ) * 2654435761u ) ) >> 16, 1 ); }

/** The same in one byte, to tell a thing that glows from its neighbours: 1 to 254, and 255 for all that is a carpet; 0 for what does not glow (Glows.ts). */
fn glowingAs( kind: u32, copy: u32 ) -> u32 { return select( 0, select( 1 + copy % 254, 255, ( kind & CARPET ) > 0 ), ( kind & GLOWS ) > 0 ); }

/** What part of the light a smooth surface turns back that meets it at an angle; `eta`: how much slower light runs past it, `c`: the angle's cosine. */
fn mirrors( eta: f32, c: f32 ) -> f32 {

	let g = sqrt( eta * eta - 1 + c * c );
	let a = ( g - c ) / ( g + c );
	let b = ( c * ( g + c ) - 1 ) / ( c * ( g - c ) + 1 );
	return 0.5 * a * a * ( 1 + b * b );

}

/** What a lamp brings to a thing, nothing standing between: which way it lies and how far, metres; what it brings from there to a card that faces it; and what falls on the thing's front and on its back from all round. */
struct Shed { toward: vec3f, far: f32, light: vec3f, front: vec3f, back: vec3f }

/** How bright a colour is. */
fn brightness( c: vec3f ) -> f32 { return dot( c, vec3f( 0.2126, 0.7152, 0.0722 ) ); }

/** Three numbers from 0 to 1, others for each `who`; those of `n` one after another fill the room between evenly
 * (Jarzynski and Olano, Hash Functions for GPU Rendering, 2020; Roberts, The Unreasonable Effectiveness of
 * Quasirandom Sequences, 2018). */
fn chances( who: vec3u, n: u32 ) -> vec3f {

	var v = who * 1664525u + 1013904223u;
	v.x += v.y * v.z;
	v.y += v.z * v.x;
	v.z += v.x * v.y;
	v ^= v >> vec3u( 16 );
	v.x += v.y * v.z;
	v.y += v.z * v.x;
	v.z += v.x * v.y;
	return fract( vec3f( v >> vec3u( 8 ) ) / 16777216 + fract( f32( n ) * vec3f( 0.8191725134, 0.6710436067, 0.5497004779 ) ) );

}
