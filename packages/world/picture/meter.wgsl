// needs: frame.wgsl
// How bright the picture is as a whole, and what it is to be multiplied by; the eye gets used to it in about a second.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var small: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var<storage, read_write> meter: array<f32, 4>;      // the factor, and the seconds since the last picture
const AIMS = 0.21;
@compute @workgroup_size( 1 ) fn main() {

	let size = vec2i( textureDimensions( small ) );
	var sum = 0.0;
	var weight = 0.0;
	for ( var j = 0; j < size.y; j ++ ) { for ( var i = 0; i < size.x; i ++ ) {

		let l = dot( textureLoad( small, vec2i( i, j ), 0 ).rgb, vec3f( 0.2126, 0.7152, 0.0722 ) );
		let o = ( vec2f( f32( i ), f32( j ) ) + 0.5 ) / vec2f( size ) - 0.5;
		// ( what lies in the middle and below counts for more than the sky, which would else make all under it dark )
		let w = ( 1.2 - 1.6 * dot( o, o ) ) * mix( 0.35, 1.25, smoothstep( -0.4, 0.25, o.y ) );
		sum += log2( max( 1e-6, l ) ) * w;
		weight += w;

	} }
	// ( the dark is left somewhat dark, and the bright somewhat bright )
	let mean = exp2( sum / weight );
	let want = clamp( AIMS / mean * pow( mean / 1.0, 0.18 ), 0.02, 60.0 );
	meter[ 0 ] = select( mix( meter[ 0 ], want, 1 - exp( -meter[ 1 ] * 1.8 ) ), want, frame.world.w == 0 || meter[ 0 ] == 0 );

}
