// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, lamps.wgsl ( of the light )
// What fires and lamps send toward the eye from each of the fog's near cells, were all that hangs there one that scatters a metre's worth in a
// metre: the fog ( air/fog.wgsl `gather` ) takes as much of it as it scatters. So a fire in a misty night has light round it.
@group( 0 ) @binding( 24 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 25 ) var<uniform> asks: vec4f;                      // the picture's number, how fine the cells begin and how far they go, metres ( air/aloft.wgsl )
@group( 0 ) @binding( 26 ) var glows: texture_storage_3d<rgba16float, write>;

/** What the wind moves counts as at rest here ( lamps.wgsl ). */
fn blownAt( q: vec3f ) -> vec3f { return vec3f( 0 ); }
/** How much of it goes on the way it went ( fog.wgsl `sentBy` has it so for the sun's ), and from how little on it is not asked for whether anything stands between. */
const LEANS = 0.8;
const FAINT = 1e-3;

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	let size = textureDimensions( glows );
	if ( any( at >= size ) ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) / vec2f( size.xy ) * vec2f( 2, -2 ) + vec2f( -1, 1 );
	let way = normalize( eye.ahead.xyz + eye.right.xyz * uv.x + eye.up.xyz * uv.y );
	let farOf = asks.y * ( exp2( ( vec2f( f32( at.z ), f32( at.z ) + 1 ) ) / 96 * log2( 1 + asks.z / asks.y ) ) - 1 );
	let p = eye.at.xyz + way * ( farOf.x + farOf.y ) * 0.5;
	// ( a cell is as wide as this: nearer than half of it a lamp is as bright as there )
	let half = max( ( farOf.y - farOf.x ) * 0.5, length( eye.up.xyz ) * farOf.y / f32( size.y ) );
	let list = lampsAt( p, vec2f( 0.5 ) );
	var light = vec3f( 0 );
	for ( var k = 0u; k < min( list.y, LAMPS ); k ++ ) {

		let i = lampNth( list.x + k );
		let shed = lampSheds( i, p, vec3f( 0 ), 0 );
		let sent = shed.light * ( turnedBy( dot( way, shed.toward ), LEANS ) * PI * shed.far * shed.far / ( shed.far * shed.far + half * half ) );
		if ( brightness( sent ) < FAINT ) { light += sent; continue; }
		light += sent * lampOpen( i, p, vec3f( 0 ), vec4f( 0 ), false, vec2f( 0.5 ), vec3f( 0.5 ) );

	}
	textureStore( glows, at, vec4f( light, 1 ) );

}
