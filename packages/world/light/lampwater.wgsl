// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, lamps.wgsl ( of the light ), fresnel.wgsl ( render/sea )
// What the light of fires and lamps does on the water's face: small waves send it to the eye in a trail, and foam is white in it. It is
// added to the finished water ( water/water.wgsl knows the sun and the sky alone ); what lies under the water was lit by them already.
@group( 0 ) @binding( 24 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 25 ) var fronts: texture_depth_2d;
@group( 0 ) @binding( 26 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 27 ) var skin: texture_2d<f32>;                     // the water's face ( water/surface.wgsl )
@group( 0 ) @binding( 28 ) var<storage, read_write> sum: array<vec4f>;

const FOAM_WHITE = 0.75;
const FAINT = 1e-6;
/** Its small waves are too short to stand in the way of light over them: they only lean ( water/facets.wgsl ). */
fn blownAt( q: vec3f ) -> vec3f { return vec3f( 0 ); }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	let size = textureDimensions( fronts );
	if ( any( at.xy >= size ) ) { return; }
	let front = textureLoad( fronts, at.xy, 0 );
	if ( front == 0 || front <= textureLoad( depths, at.xy, 0 ) ) { return; }
	let ray = rayOf( eye, at.xy );
	let p = eye.at.xyz + ray * ( eye.at.w / front );
	let v = - normalize( ray );
	let face = textureLoad( skin, at.xy, 0 );
	let falls = face.w >= 4.5;
	let foam = select( clamp( face.w - select( 0.0, 2.0, face.w >= 1.5 ), 0, 1 ), face.z, falls );
	let rough = select( max( face.z, 2e-5 ), 0.3, falls );
	let n = unfolded( face.xy ).xzy;
	let nv = max( dot( n, v ), 1e-3 );
	let begins = chances( vec3u( at.xy, 71 ), u32( eye.jitter.x * 65536 + 65536 ) );
	let list = lampsAt( p, begins.yz );
	var light = vec3f( 0 );
	for ( var k = 0u; k < min( list.y, LAMPS ); k ++ ) {

		let i = lampNth( list.x + k );
		let shed = lampSheds( i, p, n, 0 );
		let ns = dot( n, shed.toward );
		if ( ns <= 0 ) { continue; }
		let h = normalize( v + shed.toward );
		let o = max( dot( v, h ), 0.05 );
		// ( twice the variance of the slopes that a pixel does not show, and the lamp's own width counts as roughness )
		let wide = lampWide( i ) / shed.far;
		let r = rough + wide * wide / ( 2 * o );
		// ( as the sun does: water/water.wgsl. A lamp's light is counted by what a white face sends of it, hence the pi )
		let mirrored = PI * fresnel( o, WATER ) * facets( dot( n, h ), r ) / ( 4 * nv * ( 1 + hidden( nv, r ) + hidden( ns, r ) ) );
		let sent = shed.light * leftAfter( shed.far ) * ( mirrored * ( 1 - foam ) + foam * FOAM_WHITE * ns );
		if ( brightness( sent ) < FAINT ) { continue; }
		light += sent * lampOpen( i, p + vec3f( 0, 0.03, 0 ), vec3f( 0 ), vec4f( 0 ), false, begins.xy, begins );

	}
	sum[ at.y * size.x + at.x ] += vec4f( light, 0 );

}
