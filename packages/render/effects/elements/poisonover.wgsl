// needs: what Light.ts `looking` has, speck.wgsl, poison.wgsl
// Ink over the frame: what it leaves of what lies behind it, what it sends itself, and the mist before it.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> asked: array<Speck>;
@group( 0 ) @binding( 2 ) var<storage, read_write> lights: array<vec4f>;
@group( 0 ) @binding( 3 ) var ranges: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var farther: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var sent: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var<storage, read_write> frame: array<vec4f>;
@group( 0 ) @binding( 7 ) var<uniform> takes: vec4f;
@group( 0 ) @binding( 8 ) var<uniform> airy: vec4u;

/** Of the light at each place, what comes from the sun or the moon: ink shades that by itself in another way than the rest. */
@compute @workgroup_size( 64 ) fn parted( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &asked ) ) { return; }
	let s = asked[ id.x ];
	var beam = vec3f( 0 );
	if ( s.cover > 0 ) { beam = beamOn( s.to, s.turn + airy.x * 7 ) * turnedBy( dot( normalize( s.to - eye.at.xyz ), mist.toward ), s.ahead ); }
	lights[ 2 * id.x ] = vec4f( max( s.light - beam, vec3f( 0 ) ), 0 );
	lights[ 2 * id.x + 1 ] = vec4f( beam, 0 );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( sent );
	if ( any( id.xy >= size ) ) { return; }
	let deep = textureLoad( farther, id.xy, 0 ).w;
	if ( deep <= 0 ) { return; }
	let k = id.y * size.x + id.x;
	let range = textureLoad( ranges, id.xy, 0 ).xy;
	let veil = veilBefore( eye, id.xy, 0.5 * ( range.y - range.x ) );
	let left = exp( - takes.rgb * deep );
	frame[ k ] = vec4f( frame[ k ].rgb * left + textureLoad( sent, id.xy, 0 ).rgb * veil.left + veil.light * ( 1 - left ), frame[ k ].w );

}
