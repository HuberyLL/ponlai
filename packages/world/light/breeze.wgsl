// needs: common.wgsl ( of the light ), wind.wgsl ( of the detail system )
// How things sway in the world's wind, as the light asks it ( render/light/still.wgsl says what each function is for ). Of a pixel
// it is written down ( shown.wgsl ); of what stands between a place and the light only where that is is known, and so how far the wind
// moves it goes by how high it stands over the ground.
@group( 0 ) @binding( 121 ) var<uniform> breadth: vec4f;                 // half the world's side, metres; whether any thing in it sways
@group( 0 ) @binding( 122 ) var terrain: texture_2d<f32>;                // how high the ground lies, over the whole world

struct Swayed { place: vec3f, faces: vec3f }
fn landAt( at: vec2f ) -> f32 {

	let side = vec2f( textureDimensions( terrain ) );
	let q = clamp( ( at / ( 2 * breadth.x ) + 0.5 ) * side - 0.5, vec2f( 0 ), side - 1.001 );
	let i = vec2i( q );
	let f = fract( q );
	return mix( mix( textureLoad( terrain, i, 0 ).r, textureLoad( terrain, i + vec2i( 1, 0 ), 0 ).r, f.x ), mix( textureLoad( terrain, i + vec2i( 0, 1 ), 0 ).r, textureLoad( terrain, i + vec2i( 1, 1 ), 0 ).r, f.x ), f.y );

}
/** ( the maps do not say whose shade it is: where nothing but firm things stands, a wall's would go to and fro as a crown's ) */
fn swaying() -> bool { return breadth.y > 0 && wind.strength > 0; }
fn stirred( rest: vec3f, kind: u32 ) -> vec3f {

	if ( ( kind & ( FIRM | GROUND ) ) > 0 ) { return vec3f( 0 ); }
	return movedAt( rest, vec3f( max( rest.y - landAt( rest.xz ), 0 ), 0, 0 ), wind.time ) - rest;

}
fn swayed( rest: vec3f, faces: vec3f, kind: u32 ) -> Swayed { return Swayed( rest + stirred( rest, kind ), faces ); }
fn rested( place: vec3f, faces: vec3f, kind: u32 ) -> Swayed { return Swayed( place - stirred( place, kind ), faces ); }
fn waxing( rest: vec3f, kind: u32 ) -> f32 { return 1; }
