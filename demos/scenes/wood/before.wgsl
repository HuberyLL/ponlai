// needs: common.wgsl, wind.wgsl
// What brings a small picture to its full size (Larger.ts) asks of each of its pixels: its light, how far off it lies, and
// how far it has moved over the picture since the last one, with the camera and in the wind.
struct Before { toClip: mat4x4f, step: f32, bright: f32 }     // where the last picture showed a place; how long ago that was, seconds; by what its light is darkened for the upscaler (Larger.ts)

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> before: Before;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 3 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var kind: texture_2d<u32>;
@group( 0 ) @binding( 5 ) var<storage, read> frame: array<vec4f>;
@group( 0 ) @binding( 6 ) var lit: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 7 ) var ahead: texture_storage_2d<r32float, write>;       // below 0, as three.js has it
@group( 0 ) @binding( 8 ) var went: texture_storage_2d<rgba16float, write>;     // xy: in halves of the picture

/** The sky lies so far off, metres. */
const SKY = 1e5;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let d = textureLoad( depth, id.xy, 0 );
	let far = select( SKY, eye.at.w / d, d > 0 );
	let place = eye.at.xyz + rayOf( eye, id.xy ) * far;
	var was = place;
	let shown = textureLoad( kind, id.xy, 0 );
	if ( shown.x > 0 && swaying() ) {

		let what = ( shown.x - 1 ) | ( shown.z << 8 );
		let rest = rested( place, unfolded( textureLoad( facing, id.xy, 0 ).zw ), what );
		ago = before.step;
		was = rest.place + swayAt( rest.place, vec3f( 0 ), what ).by;

	}
	let here = eye.toClip * vec4f( place, 1 );
	let there = before.toClip * vec4f( was, 1 );
	textureStore( lit, id.xy, vec4f( min( frame[ id.y * size.x + id.x ].rgb * before.bright, vec3f( 65504 ) ), 1 ) );
	textureStore( ahead, id.xy, vec4f( - far, 0, 0, 0 ) );
	textureStore( went, id.xy, vec4f( here.xy / here.w - there.xy / there.w, 0, 0 ) );

}
