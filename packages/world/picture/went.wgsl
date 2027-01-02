// needs: frame.wgsl, soft.wgsl
// What every pixel of a drawn picture hands on to be gathered: its light, softened and between 0 and 1; how far off it lies; and how far it has gone over the
// picture since the last one, with the eye and by itself. The picture's own shift is no motion.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var lit: texture_2d<f32>;                               // the fourth is 0 where clouds hide what stands there altogether ( light/light.wgsl )
@group( 0 ) @binding( 2 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 3 ) var moves: texture_2d<f32>;                             // how far what is there has gone in the world, metres
@group( 0 ) @binding( 4 ) var colour: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 5 ) var ahead: texture_storage_2d<r32float, write>;         // along the way the eye looks, metres, below 0
@group( 0 ) @binding( 6 ) var went: texture_storage_2d<rgba16float, write>;       // in halves of the picture, x right and y up; the fourth: how little the last pictures tell of it
@group( 0 ) @binding( 7 ) var laid: texture_2d<f32>;                              // how much of a pixel is of what was laid over the picture last: smoke, sparks ( guests/held.wgsl ); a single texel where nothing was
/** what lies as far off as the sky ( farther than the upscaler takes for a surface ), and how far the way to it is followed */
const SKY = 1e5;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( vec2f( id.xy ) >= frame.size.xy ) ) { return; }
	let uv = ( vec2f( id.xy ) + 0.5 ) * frame.size.zw;
	let light = textureLoad( lit, id.xy, 0 );
	// ( clouds before the land are taken as those before the sky, which are steady by themselves: they do not go over the picture as the land behind them does )
	let depth = select( 0.0, textureLoad( depths, id.xy, 0 ), light.a > 0 );
	var p = vec4f( frame.eye.xyz + wayOf( &frame, uv ) * SKY, 1 );
	if ( depth > 0 ) { p = vec4f( placeOf( &frame, uv, depth ), 1 ); }
	let now = frame.still * p;
	// ( what tells of itself what it is has no room for how far it went, and says instead how little it stays where it is: guests/writes.wgsl )
	let told = textureLoad( moves, id.xy, 0 );
	let itself = told.w > 1700;
	let was = frame.before * vec4f( p.xyz - select( told.xyz, vec3f( 0 ), itself ), 1 );
	var fresh = select( 0.0, ( told.w - 1800 ) / 100, itself );
	if ( all( id.xy < textureDimensions( laid ) ) ) { fresh = max( fresh, textureLoad( laid, id.xy, 0 ).r ); }
	textureStore( colour, id.xy, vec4f( soft( max( light.rgb, vec3f( 0 ) ) ) * frame.sunlight.w, 1 ) );
	textureStore( ahead, id.xy, vec4f( select( - SKY, - now.w, depth > 0 ), 0, 0, 0 ) );
	textureStore( went, id.xy, vec4f( now.xy / now.w - was.xy / was.w, 0, fresh ) );

}
