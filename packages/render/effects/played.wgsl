// needs: common.wgsl
// A fire that was worked out ahead as a fluid and is played back round and round (Played.ts), as the light's march
// through vapour asks for it (render/light/vapour.wgsl, which this stands in for): it shines, and turns no light aside.
struct Played {
	at: vec3f,        // where its foot is
	wide: f32,        // how many metres one of its own is, along the ground
	lo: vec3f,        // the box that holds it, in its own metres
	high: f32,        // and how many, upward
	size: vec3f,
	thick: f32,       // what part of a beam a metre of the hottest of it swallows, there
	cells: vec3f,     // cells along the box
	frame: f32,       // which picture of it is shown, and how far on it is to the next
	across: vec2f,    // how many pictures lie side by side in the block, along x and along z
	frames: f32,
	bright: f32,      // what a blackbody of 1800 K sends to the eye
}
@group( 0 ) @binding( 27 ) var<uniform> played: Played;
@group( 0 ) @binding( 28 ) var block: texture_3d<f32>;
@group( 0 ) @binding( 29 ) var clamps: sampler;
@group( 0 ) @binding( 30 ) var<storage, read> heat: array<vec4f>;      // what a blackbody sends, by how hot it is

fn inPlayed( v: vec3f ) -> vec3f { return v / vec3f( played.wide, played.high, played.wide ); }

fn vapourSpan( from_: vec3f, d: vec3f, metres: f32 ) -> vec2f {

	let lo = played.at + played.lo * vec3f( played.wide, played.high, played.wide );
	let a = ( lo - from_ ) / d;
	let b = ( lo + played.size * vec3f( played.wide, played.high, played.wide ) - from_ ) / d;
	let near = min( a, b );
	let last = max( a, b );
	return vec2f( max( max( near.x, near.y ), max( near.z, 0 ) ), min( min( last.x, last.y ), min( last.z, metres ) ) );

}

/** How much of it glows at a place, and how hot it is there, each from 0 to 1. */
fn burning( p: vec3f ) -> vec2f {

	let q = ( inPlayed( p - played.at ) - played.lo ) / played.size;
	if ( any( q < vec3f( 0 ) ) || any( q > vec3f( 1 ) ) ) { return vec2f( 0 ); }
	// (half a cell from the next picture's room at the least)
	let c = clamp( q * played.cells, vec3f( 0.5 ), played.cells - 0.5 );
	let room = vec3f( textureDimensions( block ) );
	let one = floor( played.frame );
	let two = ( one + 1 ) % played.frames;
	let a = textureSampleLevel( block, clamps, ( c + vec3f( one % played.across.x, 0, floor( one / played.across.x ) ) * played.cells ) / room, 0 ).xy;
	let b = textureSampleLevel( block, clamps, ( c + vec3f( two % played.across.x, 0, floor( two / played.across.x ) ) * played.cells ) / room, 0 ).xy;
	return mix( a, b, played.frame - one );

}

fn vapourAt( p: vec3f ) -> f32 { return played.thick * burning( p ).x; }
fn vapourBefore( p: vec3f ) -> vec2f { return vec2f( 0 ); }
fn vapourWhite() -> vec3f { return vec3f( 0 ); }
fn vapourAhead() -> f32 { return 0; }
fn vapourShines( p: vec3f ) -> vec3f {

	let at = clamp( burning( p ).y, 0, 1 ) * f32( arrayLength( &heat ) - 1 );
	let i = min( u32( at ), arrayLength( &heat ) - 2 );
	return mix( heat[ i ].rgb, heat[ i + 1 ].rgb, at - f32( i ) ) * played.bright;

}
