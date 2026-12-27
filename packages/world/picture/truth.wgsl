// needs: frame.wgsl, soft.wgsl
// What the gathering is measured against: the plain mean, for every pixel of the finished picture, of all places that were looked at
// within it since it began, while nothing in the pictures moves but their shift. It is
// the mean of the softened light, as the others gather it: of a glint that one look in a hundred meets no mean is steady.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var lit: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var last: texture_2d<f32>;                              // a: how many places it is the mean of
@group( 0 ) @binding( 3 ) var steady: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 4 ) var sharp: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( vec2f( id.xy ) >= frame.shown.xy ) ) { return; }
	// the pixel among those that were drawn, each of which looked at its middle less the shift
	let ratio = frame.size.xy * frame.shown.zw;
	let shift = frame.shift.xy * frame.size.xy * vec2f( 1, -1 );
	let low = vec2f( id.xy ) * ratio;
	let high = low + ratio;
	var mean = textureLoad( last, id.xy, 0 ) * select( 0.0, 1.0, frame.was.y > 0 );
	for ( var j = i32( floor( low.y ) ) - 1; j <= i32( floor( high.y ) ) + 1; j ++ ) { for ( var i = i32( floor( low.x ) ) - 1; i <= i32( floor( high.x ) ) + 1; i ++ ) {

		let looked = vec2f( vec2i( i, j ) ) + 0.5 - shift;
		if ( any( looked < low ) || any( looked >= high ) || any( vec2i( i, j ) < vec2i( 0 ) ) || any( vec2i( i, j ) >= vec2i( frame.size.xy ) ) ) { continue; }
		mean = vec4f( mix( mean.rgb, soft( max( textureLoad( lit, vec2i( i, j ), 0 ).rgb, vec3f( 0 ) ) ), 1 / ( mean.a + 1 ) ), mean.a + 1 );

	} }
	textureStore( steady, id.xy, mean );
	textureStore( sharp, id.xy, vec4f( hard( mean.rgb ), 1 ) );

}
