// needs: frame.wgsl
// The lit picture as four numbers a pixel and back again, for what the guests lay over it: the light's own steps add to such a sum.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<storage, read_write> sum: array<vec4f>;
@group( 0 ) @binding( 2 ) var lit: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var laid: texture_storage_2d<rgba16float, write>;

@group( 0 ) @binding( 4 ) var fresh: texture_storage_2d<r32float, write>;

@compute @workgroup_size( 8, 8 ) fn take( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	sum[ at.y * u32( frame.size.x ) + at.x ] = vec4f( textureLoad( lit, at.xy, 0 ).rgb, 1 );

}
/** How much of each pixel what was laid over it makes: by so much the last pictures, in which that was somewhere else, tell nothing of it ( picture/went.wgsl ). */
@compute @workgroup_size( 8, 8 ) fn covers( @builtin( global_invocation_id ) at: vec3u ) {

	const MOST = 0.7;
	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	let was = textureLoad( lit, at.xy, 0 ).rgb;
	let is = sum[ at.y * u32( frame.size.x ) + at.x ].rgb;
	textureStore( fresh, at.xy, vec4f( MOST * saturate( length( is - was ) / max( length( max( is, was ) ), 1e-6 ) ) ) );

}
@compute @workgroup_size( 8, 8 ) fn give( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	textureStore( laid, at.xy, vec4f( min( sum[ at.y * u32( frame.size.x ) + at.x ].rgb, vec3f( 60000 ) ), 1 ) );

}
