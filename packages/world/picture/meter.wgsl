// needs: frame.wgsl
// What the picture is to be multiplied by. That is given by how much light the sun and the sky send down here, as a photographer
// sets it for a place and not for each thing in it; how bright the picture itself is moves it only by a part and within bounds,
// and slowly. So a turn of the head from sand to trees does not make all the world darker or lighter.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var small: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var<storage, read_write> meter: array<f32, 4>;      // the factor, the seconds since the last picture, and for whoever asks: the factor by the light alone, and by the picture alone
@group( 0 ) @binding( 3 ) var<storage, read> around: array<vec4f, 10>;
@group( 0 ) @binding( 4 ) var smoothly: sampler;
@group( 0 ) @binding( 5 ) var maps: texture_2d<f32>;                    // the world from above: how open to the sky, how deep in the wood; and how high the ground lies
@group( 0 ) @binding( 6 ) var grounds: texture_2d<f32>;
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
	let seen = AIMS * pow( mean, -0.82 );
	// ( what a grey card lying there would send back )
	let falls = around[ 9 ].rgb * max( frame.sun.y, 0.0 ) * 0.8 + around[ 0 ].rgb * 0.886227 + around[ 1 ].rgb * 1.023328;
	// ( in a wood most of it stays in the crowns )
	let uv = frame.eye.xz / ( 2 * frame.world.x ) + 0.5;
	let crowns = textureSampleLevel( maps, smoothly, uv, 0 ).g * smoothstep( 14.0, 6.0, frame.eye.y - textureSampleLevel( grounds, smoothly, uv, 0 ).r );
	let lies = AIMS * pow( max( 1e-6, 0.18 * ( 1 - 0.88 * crowns ) * dot( falls, vec3f( 0.2126, 0.7152, 0.0722 ) ) / PI ), -0.82 );
	// ( for a dark wood it opens further than it closes for bright sand )
	let off = log2( seen / lies );
	let want = clamp( lies * exp2( clamp( select( 0.5, 0.7, off > 0 ) * off, -0.5, 2.0 ) ), 0.02, 60.0 );
	meter[ 2 ] = lies;
	meter[ 3 ] = seen;
	meter[ 0 ] = select( exp2( mix( log2( max( meter[ 0 ], 1e-3 ) ), log2( want ), 1 - exp( -meter[ 1 ] * 0.9 ) ) ), want, frame.world.w == 0 || meter[ 0 ] == 0 );

}
