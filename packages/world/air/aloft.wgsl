// aloft.wgsl: what the running sky ( render/heavens ) gives a place in the world, for whoever lights something: the lamp's light there, the
// sky's by the way a face looks, what is mirrored, and what the air on the way takes and adds. The lamp is the sun, and at night the great moon.
//
// The sky's own axes are x east, y north, z up from the sea: `aloft` turns a way of the world to them.
//!use bow.wgsl
//!use rings.wgsl
//!use sun.wgsl

struct Heavens {
	right: vec4f, up: vec4f, ahead: vec4f,		// the level picture that the exposure goes by: half its breadth and height at distance 1, and where it looks; up.w: half the height of the eye's own picture; right.w: how many times as wide the sun's face is shown as it is
	moon: vec4f,		// the way to the great moon's middle; w: half its breadth, degrees
	held: vec4f,		// what stands before the moon is held back: the share that is left there; to how many degrees from its middle, and from how many none is; how far all this goes
	ring: vec4f,		// how strong the ring round the moon is, and the sun's; z: whether the sun's own face shows; w: how brightly a stroke of lightning burns
};
@group( 0 ) @binding( 80 ) var<uniform> heavens: Heavens;
@group( 0 ) @binding( 81 ) var<storage, read> fallen: array<vec4f, 9>;		// how the whole sky lights a face by the way it looks ( dome.wgsl )
@group( 0 ) @binding( 82 ) var dome: texture_2d<f32>;						// how bright it is any way, clouds and all; w: what they leave of what stands behind
@group( 0 ) @binding( 83 ) var front: texture_2d<f32>;						// the clouds as the eye sees them: their light, and what is left of what stands behind
@group( 0 ) @binding( 84 ) var front_far: texture_2d<f32>;					// km, how far they are, times how much they hide; that
@group( 0 ) @binding( 85 ) var front_kept: texture_2d<f32>;					// by colour, how much is left of the clear air's own light
@group( 0 ) @binding( 86 ) var<storage, read> free: array<f32, 8>;			// how much of the moon no cloud hides; how much of the sun's face stands free, and the way to the middle of that

fn aloft( v: vec3f ) -> vec3f { return vec3f( v.x, - v.z, v.y ); }
/** where a place of the world lies in the sky's, its height over the round sea's */
fn placed( p: vec3f, sea: f32 ) -> vec3f { return risen( vec3f( p.x, - p.z, p.y - sea ) ); }

/** What gets through the thickest cloud all the same: a fiftieth of the lamp's light, from all over. Under a storm the clouds' own light ends sooner, and the land would be black. */
const THROUGH = 0.018;
fn through( up: f32 ) -> vec3f {

	// ( what has gone from drop to drop so often has lost the lamp's colour )
	let lamp_ = sunlight( 0.0 );
	return THROUGH * ( 0.6 + 0.4 * up ) * max( V.sun.z, 0.0 ) * mix( vec3f( 0.97, 1.0, 1.05 ) * dot( lamp_, vec3f( 0.2126, 0.7152, 0.0722 ) ), lamp_, 0.2 );

}
/** the sky's light on a face, by all that comes from its side */
fn skyLight( n: vec3f ) -> vec3f {

	let d = aloft( n );
	return through( n.y ) + max( vec3f( 0.0 ), fallen[ 0 ].xyz + fallen[ 1 ].xyz * d.y + fallen[ 2 ].xyz * d.z + fallen[ 3 ].xyz * d.x + fallen[ 4 ].xyz * d.x * d.y + fallen[ 5 ].xyz * d.y * d.z
		+ fallen[ 6 ].xyz * ( 3.0 * d.z * d.z - 1.0 ) + fallen[ 7 ].xyz * d.x * d.z + fallen[ 8 ].xyz * ( d.x * d.x - d.y * d.y ) );

}

/** where a way stands in the picture of the whole sky */
fn domed( d: vec3f ) -> vec2f { return vec2f( atan2( d.y, d.x ) / TAU, sqrt( asin( clamp( d.z, 0.0, 1.0 ) ) / ( 0.5 * PI ) ) ); }
/** what something that is not quite smooth mirrors of it */
fn bright( way: vec3f ) -> vec3f {

	let d = aloft( way );
	let l = textureSampleLevel( dome, smooth_, domed( d ), 0.0 );
	return l.xyz + ( 1.0 - l.w ) * through( d.z ) / PI;

}

// The light in the air before the eye is kept in cells that grow with their distance ( fog.wgsl ): how far they reach, metres, and
// where between the eye, 0, and there, 1, a distance lies.
const FOG_FAR = 12000.0;
const FOG_FINE = 12.0;
fn slice( far: f32 ) -> f32 { return log2( 1.0 + far / FOG_FINE ) / log2( 1.0 + FOG_FAR / FOG_FINE ); }

struct Air { left: vec3f, light: vec3f };
/** What the clear air leaves of light that comes so far, metres, and what it adds. */
fn airTo( d: vec3f, far: f32 ) -> Air {

	// ( the tables' first row lies some way off: nearer than that both grow with the way )
	let n = f32( textureDimensions( air_light ).z ) - 1.0;
	let first = FAR_AIR / ( n * n );
	let at = air_at( d, max( far, first ) );
	let part = min( far / first, 1.0 );
	return Air( 1.0 - part * ( 1.0 - textureSampleLevel( air_left, smooth_, at, 0.0 ).xyz ), part * textureSampleLevel( air_light, smooth_, at, 0.0 ).xyz );

}
// The moon is shown dimmer than it lights the world. What stands before it has to be dimmed as well, or it would outshine it; behind a closed
// sky there is nothing to hold back.
fn from_moon( d: vec3f ) -> f32 { return apart( d, heavens.moon.xyz ); }
fn held( d: vec3f ) -> f32 {

	if ( heavens.held.w <= 0.0 ) { return 1.0; }
	return 1.0 - heavens.held.w * smoothstep( 0.0, 0.3, free[ 0 ] ) * ( 1.0 - heavens.held.x ) * ( 1.0 - smoothstep( heavens.held.y, heavens.held.z, from_moon( d ) ) );

}

/** The clouds as the eye sees them one way. */
struct Clouds { light: vec3f, left: f32, kept: vec3f, far: f32 };
/** `uv`: where that way stands in the picture; `texel`: how high one of theirs is there, as an angle; `wet`: whether it is the sea that lies there, or the sky. A texel that the horizon crosses is of both its sides: so near it the next one is asked that lies all on its own. */
fn cloudsAt( d: vec3f, uv: vec2f, wet: bool ) -> Clouds {

	// ( how far the round sea's edge lies under the eye's level, and how many texels it is from there to this way )
	let texels = f32( textureDimensions( front ).y );
	let off = ( d.z + 2.0 * sqrt( max( V.eye.z, 0.0 ) * BEND ) ) / ( 2.0 * heavens.up.w / texels );
	return cloudsBefore( vec2f( uv.x, uv.y + select( - max( 1.5 - off, 0.0 ), max( 1.5 + off, 0.0 ), wet ) / texels ) );

}
/** The same before land: a look at the clouds ends at the land that stands on its way, so the texel itself is the right one, over the sea's edge as under it. */
fn cloudsBefore( uv: vec2f ) -> Clouds {

	// ( the sampler goes round, a picture does not )
	let texels = vec2f( textureDimensions( front ) );
	let q = vec2f( clamp( uv.x, 0.5 / texels.x, 1.0 - 0.5 / texels.x ), clamp( uv.y, 0.0, 1.0 ) );
	let c = textureSampleLevel( front, smooth_, q, 0.0 );
	let f = textureSampleLevel( front_far, smooth_, q, 0.0 ).xy;
	return Clouds( c.xyz, c.w, textureSampleLevel( front_kept, smooth_, q, 0.0 ).xyz, select( 140000.0, f.x / max( f.y, 1e-6 ) * 1000.0, f.y > 0.001 ) );

}

/** how much of the clear air's own light the clouds leave it on that way, by colour: as much of it as the lamp comes through to. ( Behind a thick cloud nobody has looked: about a third. ) */
fn litUnder( c: Clouds ) -> vec3f { return mix( vec3f( 0.35 ), min( c.kept / max( c.left, 0.02 ), vec3f( 1.0 ) ), smoothstep( 0.02, 0.2, c.left ) ); }
/** The grey light that air in their shade sends on instead, which takes so much of what goes through it out of its way: `share` of what all of it does up to a place. By the sky over the eye alone it would
 * be several times too much beneath a storm: it is never more than what the clouds' picture has on that way, which goes as far and farther. */
fn greyUnder( c: Clouds, takes: vec3f, share: f32 ) -> vec3f { return min( skyLight( vec3f( 0.0, 1.0, 0.0 ) ) / PI * takes * ( 1.0 - litUnder( c ) ), c.light * share ); }
/** What the air on the way to a place adds where clouds shade it: its own light where the lamp comes through to it, and the grey light under the clouds, of which their
 * picture `c` tells for the whole way that it looked along, up to `ends`. */
fn airUnder( d: vec3f, far: f32, ends: f32, c: Clouds ) -> vec3f {

	let air = airTo( d, far );
	let part = min( ( 1.0 - air.left.y ) / max( 1.0 - airTo( d, max( ends, far ) ).left.y, 1e-4 ), 1.0 );
	return held( d ) * ( litUnder( c ) * air.light + smoothstep( 0.15, 0.6, c.left ) * part * c.light );

}
/** What the air before land adds beyond the last of the haze's cells: without it far mountains would be dark, not pale. `dims`: what the air of a place leaves of light there.
 * The grey light is all here, however much a cloud hides: heaven.wgsl takes the same out again by as much as it lays that cloud over the land. ( Where the two were not the
 * same a dark line ran along each slope that a cloud just touches. ) */
fn airBeyond( d: vec3f, far: f32, uv: vec2f, dims: vec3f ) -> vec3f {

	if ( far <= FOG_FAR ) { return vec3f( 0.0 ); }
	let c = cloudsBefore( uv );
	let near = airTo( d, FOG_FAR );
	let all_ = airTo( d, far );
	let takes = max( near.left - all_.left, vec3f( 0.0 ) );
	return held( d ) * ( litUnder( c ) * max( all_.light - near.light, vec3f( 0.0 ) ) + greyUnder( c, takes, takes.y / max( 1.0 - all_.left.y, 1e-4 ) ) * dims );

}

@group( 0 ) @binding( 87 ) var round_: texture_2d<f32>;
@group( 0 ) @binding( 88 ) var round_kept: texture_2d<f32>;
@group( 0 ) @binding( 89 ) var mirror: texture_2d<f32>;						// what stands beyond the air
@group( 0 ) @binding( 90 ) var alone: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 91 ) var<storage, read_write> level_out: array<f32, 2>;
/** How much light the lamp and the sky give level ground by the sea where no cloud stands before the lamp. */
@compute @workgroup_size( 1 ) fn on_level() {

	const LIGHT = vec3f( 0.2126, 0.7152, 0.0722 );
	level_out[ 0 ] = dot( sunlight( 0.0 ), LIGHT ) * max( V.sun.z, 0.0 );
	level_out[ 1 ] = dot( skyLight( vec3f( 0.0, 1.0, 0.0 ) ), LIGHT );

}
/** The sky alone as a level camera sees it, with no land or sea before it: the exposure goes by it, so that it is the same however much sky the eye sees. */
@compute @workgroup_size( 8, 8 ) fn level( @builtin( global_invocation_id ) g: vec3u ) {

	let n = textureDimensions( alone );
	if ( any( g.xy >= n ) ) { return; }
	let u = ( vec2f( g.xy ) + 0.5 ) / vec2f( n ) * 2.0 - 1.0;
	let d = normalize( heavens.ahead.xyz + u.x * heavens.right.xyz - u.y * heavens.up.xyz );
	var l = vec4f( 0.0 );
	if ( d.z > 0.0 ) {

		let c = textureSampleLevel( round_, smooth_, domed( d ), 0.0 );
		l = vec4f( held( d ) * ( c.xyz + textureSampleLevel( round_kept, smooth_, domed( d ), 0.0 ).xyz * textureSampleLevel( world, smooth_, round_at( d ), 0.0 ).xyz ) + c.w * textureSampleLevel( mirror, smooth_, dome_at( d ), 0.0 ).xyz, 1.0 );
		if ( free[ 1 ] > 0.0 ) { l += vec4f( heavens.ring.z * sunlight( V.eye.z ) * free[ 1 ] * astray( apart( d, normalize( vec3f( free[ 2 ], free[ 3 ], free[ 4 ] ) ) ) ), 0.0 ); }

	}
	textureStore( alone, g.xy, l );

}
