// The gathered light as a picture: exposed, its brights rolled off, four bytes a pixel.
@group( 0 ) @binding( 0 ) var<uniform> how: vec4f;      // the turns gathered, the exposure
@group( 0 ) @binding( 1 ) var<storage, read> light: array<vec4f>;
@group( 0 ) @binding( 2 ) var<storage, read_write> bytes: array<u32>;

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let k = id.y * 65535 * 64 + id.x;
	if ( k >= arrayLength( &bytes ) ) { return; }
	let c = light[ k ].rgb / how.x * how.y;
	// (Narkowicz, ACES Filmic Tone Mapping Curve, 2015)
	let m = clamp( ( c * ( 2.51 * c + 0.03 ) ) / ( c * ( 2.43 * c + 0.59 ) + 0.14 ), vec3f( 0 ), vec3f( 1 ) );
	bytes[ k ] = pack4x8unorm( vec4f( select( 1.055 * pow( m, vec3f( 1 / 2.4 ) ) - 0.055, m * 12.92, m <= vec3f( 0.0031308 ) ), 1 ) );

}
