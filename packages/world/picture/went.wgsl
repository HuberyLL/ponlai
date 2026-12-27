// needs: frame.wgsl, soft.wgsl
// What every pixel of a drawn picture hands on to be gathered: its light, softened and between 0 and 1; how far off it lies; and how far it has gone over the
// picture since the last one, with the eye and by itself. The picture's own shift is no motion.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var lit: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 3 ) var moves: texture_2d<f32>;                             // how far what is there has gone in the world, metres
@group( 0 ) @binding( 4 ) var colour: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 5 ) var ahead: texture_storage_2d<r32float, write>;         // along the way the eye looks, metres, below 0
@group( 0 ) @binding( 6 ) var went: texture_storage_2d<rgba16float, write>;       // in halves of the picture, x right and y up; the fourth: how little the last pictures tell of it
/** what lies as far off as the sky ( farther than Fsr3Upscaler.ts takes for a surface ), and how far the way to it is followed */
const SKY = 1e5;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( vec2f( id.xy ) >= frame.size.xy ) ) { return; }
	let uv = ( vec2f( id.xy ) + 0.5 ) * frame.size.zw;
	let depth = textureLoad( depths, id.xy, 0 );
	var p = vec4f( frame.eye.xyz + wayOf( &frame, uv ) * SKY, 1 );
	if ( depth > 0 ) { p = vec4f( placeOf( &frame, uv, depth ), 1 ); }
	let now = frame.still * p;
	let was = frame.before * vec4f( p.xyz - textureLoad( moves, id.xy, 0 ).xyz, 1 );
	textureStore( colour, id.xy, vec4f( soft( max( textureLoad( lit, id.xy, 0 ).rgb, vec3f( 0 ) ) ) * frame.sunlight.w, 1 ) );
	textureStore( ahead, id.xy, vec4f( select( - SKY, - now.w, depth > 0 ), 0, 0, 0 ) );
	textureStore( went, id.xy, vec4f( now.xy / now.w - was.xy / was.w, 0, 0 ) );

}
