// needs: aloft.wgsl, frame.wgsl, shadows.wgsl
// The light in the air before the eye, in cells that grow with their distance ( Wronski 2014 ). What the clear air takes and adds is the
// sky's own, so far land goes over into it without a seam; found here is how much of the lamp's light gets to each place in the air, past
// hills, trees and clouds, so a shadow stands in the air as it lies on the ground, and what the mist that lies low adds. `fill` finds that
// for each cell, a part of it from the last picture, and `gather` adds the cells up from the eye outwards.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 3 ) var last: texture_3d<f32>;
@group( 0 ) @binding( 9 ) var airs: texture_3d<f32>;                   // near by: how much of the lamp's light gets there, and how much that counts ( light/beams.wgsl )
@group( 0 ) @binding( 120 ) var glows: texture_3d<f32>;                 // near by: what fires and lamps send toward the eye from there, for a metre's worth of mist ( light/glows.wgsl ); a single cell where none burns
@group( 0 ) @binding( 5 ) var cells: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 7 ) var maps: texture_2d<f32>;                   // the world from above: how open to the sky, how deep in the wood
@group( 0 ) @binding( 8 ) var grounds: texture_2d<f32>;                // and how high the ground lies
fn farOf( w: f32 ) -> f32 { return FOG_FINE * ( exp2( w * log2( 1 + FOG_FAR / FOG_FINE ) ) - 1 ); }

/** the mist that lies on the low ground and the water: how much it scatters, a metre */
fn mistAt( p: vec3f ) -> f32 { return frame.wind.w * exp( -max( 0.0, p.y - frame.lens.w ) / 45 ) + select( 0.0, rainVeil( frame.rain.x ), p.y - frame.lens.w < RAINS_FROM ); }
/** which way it sends light on ( Cornette and Shanks 1992 ) */
fn sentBy( c: f32 ) -> f32 {

	const LEAN = 0.8;
	const K = 3.0 / ( 8.0 * PI ) * ( 1 - LEAN * LEAN ) / ( 2 + LEAN * LEAN );
	return K * ( 1 + c * c ) / pow( 1 + LEAN * LEAN - 2 * LEAN * c, 1.5 );

}
/** of the light that comes down on level ground from all round, what a drop or a mote that sees dark ground under it sends on each way */
const ROUND = 0.6 / PI;

/** what falls there from all round; w: how much of the lamp's light does */
@compute @workgroup_size( 4, 4, 4 ) fn fill( @builtin( global_invocation_id ) at: vec3u ) {

	let size = vec3f( textureDimensions( cells ) );
	let turn = fract( hash1( at.xy + at.z * 57u ) + frame.lens.z * 0.618034 );
	let uvw = ( vec3f( at ) + vec3f( 0.5, 0.5, turn ) ) / size;
	let p = frame.eye.xyz + wayOf( &frame, uvw.xy ) * farOf( uvw.z );
	// ( under the crowns the air sees little of the sky )
	let uv = p.xz / ( 2 * frame.world.x ) + 0.5;
	let crowns = textureSampleLevel( maps, smoothly, uv, 0 ).g * smoothstep( 14.0, 6.0, p.y - textureSampleLevel( grounds, smoothly, uv, 0 ).r );
	var beams = vec4f( 0 );
	if ( at.z < textureDimensions( airs ).z ) { beams = textureLoad( airs, at, 0 ); }
	if ( beams.y < 1 ) { beams.x = mix( sunThere( p, 0 ), beams.x, beams.y ); }
	var now = vec4f( ( round_light( placed( p, frame.lens.w ) ) + through( 1.0 ) ) * ( 1 - 0.75 * crowns ), beams.x );
	if ( frame.world.w > 0 ) {

		let mid = frame.eye.xyz + wayOf( &frame, ( vec2f( at.xy ) + 0.5 ) / size.xy ) * farOf( ( f32( at.z ) + 0.5 ) / size.z );
		let q = frame.before * vec4f( mid, 1 );
		let old = vec3f( q.xy / q.w * vec2f( 0.5, -0.5 ) + 0.5, slice( distance( mid, frame.eye.xyz ) ) );
		if ( q.w > 0 && all( old.xy > vec2f( 0 ) ) && all( old.xy < vec2f( 1 ) ) ) { now = mix( textureSampleLevel( last, smoothly, old, 0 ), now, 0.08 ); }

	}
	textureStore( cells, at, now );

}

@compute @workgroup_size( 8, 8 ) fn gather( @builtin( global_invocation_id ) at: vec3u ) {

	let size = vec3u( textureDimensions( cells ) );
	let way = wayOf( &frame, ( vec2f( at.xy ) + 0.5 ) / vec2f( size.xy ) );
	let d = aloft( way );
	let much = held( d );
	let sends = sentBy( dot( way, frame.sun.xyz ) );
	var sum = vec3f( 0 );
	var gone = 1.0;
	var before = 0.0;
	var had = Air( vec3f( 1 ), vec3f( 0 ) );
	for ( var k = 0u; k < size.z; k ++ ) {

		let far = farOf( ( f32( k ) + 0.5 ) / f32( size.z ) );
		let s = textureLoad( last, vec3u( at.xy, k ), 0 );
		let p = frame.eye.xyz + way * ( before + far ) * 0.5;
		let air = airTo( d, far );
		// what the air of this stretch adds: its own light where the lamp shines, grey where not
		let adds = mix( max( had.left - air.left, vec3f( 0 ) ) * ROUND * s.rgb, max( air.light - had.light, vec3f( 0 ) ), s.a );
		let part = exp( -mistAt( p ) * ( far - before ) );
		var fires = vec3f( 0 );
		if ( all( vec3u( at.xy, k ) < textureDimensions( glows ) ) ) { fires = textureLoad( glows, vec3u( at.xy, k ), 0 ).rgb; }
		sum += much * gone * ( adds + air.left * ( sunlight( p.y - frame.lens.w ) * s.a * sends + s.rgb * ROUND + fires ) * ( 1 - part ) );
		gone *= part;
		// ( the fourth: what the mist alone leaves; the clean air's share is told by its colours elsewhere )
		textureStore( cells, vec3u( at.xy, k ), vec4f( sum, exp( -mistOver( way, far ) ) ) );
		before = far;
		had = air;

	}

}
/** how much mist there is on the way */
fn mistOver( way: vec3f, far: f32 ) -> f32 {

	// ( by how thick it is at both ends: from kilometres up, what is left of it there and how much thicker it gets on the way down are both past what a number holds )
	let q = way.y * far / 45;
	let here = max( 0.0, frame.eye.y - frame.lens.w ) / 45;
	let mist = select( ( exp( -here ) - exp( min( -here - q, 60.0 ) ) ) / q, exp( -here ) * ( 1 - q / 2 ), abs( q ) < 1e-3 );
	let over = RAINS_FROM - ( frame.eye.y - frame.lens.w );
	let wet = select( clamp( far - over / min( way.y, -1e-4 ), 0.0, far ), min( far, max( over, 0.0 ) / max( way.y, 1e-4 ) ), way.y > 0 );
	return frame.wind.w * far * mist + rainVeil( frame.rain.x ) * select( wet, far, over > 0 && way.y <= 0 );

}
