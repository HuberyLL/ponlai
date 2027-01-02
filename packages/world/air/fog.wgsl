// needs: aloft.wgsl, frame.wgsl, airs.wgsl, shadows.wgsl, glared.wgsl, steam.wgsl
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
/** how much of the sky the crowns of the map's woods keep: all they can; 0 in a world whose woods stand on the map alone ( World.ts ) */
override CROWNS: f32 = 1;
fn farOf( w: f32 ) -> f32 { return FOG_FINE * ( exp2( w * log2( 1 + FOG_FAR / FOG_FINE ) ) - 1 ); }

/** the mist that lies on the low ground and the water: how much it scatters, a metre */
fn mistAt( p: vec3f ) -> f32 { return frame.wind.w * exp( -max( 0.0, p.y - frame.lens.w ) / 45 ) + rainVeil( &frame ) * ( 1.0 - smoothstep( 0.6, 1.0, ( p.y - frame.lens.w ) / rainsFrom( &frame ) ) ); }
/** The mist at the feet of falls ( water/Falls.ts ): clouds, thick in the middle, each told by where it is and how wide, and how much it scatters there, a metre. */
struct Mists { count: vec4f, clouds: array<array<vec4f, 2>, 12> }
@group( 0 ) @binding( 121 ) var<uniform> mists: Mists;
/** Where a way from the eye passes through one: how thick it is on it, how far off its middle is, and how wide it is. */
fn metAt( way: vec3f, k: u32 ) -> vec3f {

	let c = mists.clouds[ k ];
	let off = c[ 0 ].xyz - frame.eye.xyz;
	let mid = dot( off, way );
	let past = off - way * mid;
	return vec3f( c[ 1 ].x * c[ 0 ].w * 0.8862 * exp( -dot( past, past ) / ( c[ 0 ].w * c[ 0 ].w ) ), mid, c[ 0 ].w );

}
/** The sum of a bell's curve up to a place, -1 to 1. ( `tanh` of a large number is none on some cards. ) */
fn bell( at: f32 ) -> f32 { let x = clamp( at, -2.5, 2.5 ); return tanh( 1.2 * x + 0.15 * x * x * x ); }
/** Light goes to and fro in so thick a cloud, and from the white water and the ground round it: it is hardly blue where the sun does not reach it. */
fn whiter( light: vec3f ) -> vec3f { return mix( light, vec3f( dot( light, vec3f( 0.2126, 0.7152, 0.0722 ) ) ), 0.65 ); }

/** which way it sends light on ( Cornette and Shanks 1992 ) */
fn sentBy( c: f32 ) -> f32 {

	const LEAN = 0.8;
	const K = 3.0 / ( 8.0 * PI ) * ( 1 - LEAN * LEAN ) / ( 2 + LEAN * LEAN );
	return K * ( 1 + c * c ) / pow( 1 + LEAN * LEAN - 2 * LEAN * c, 1.5 );

}
/** of the light that comes down on level ground from all round, what a drop or a mote that sees dark ground under it sends on each way */
const ROUND = 0.6 / PI;

/** how much of a cell is new when it is asked anew */
const SETTLES = 0.154;
/** what falls there from all round; w: how much of the lamp's light does */
@compute @workgroup_size( 4, 4, 4 ) fn fill( @builtin( global_invocation_id ) at: vec3u ) {

	let size = vec3f( textureDimensions( cells ) );
	var had = vec4f( -1 );
	if ( frame.world.w > 0 ) {

		let mid = frame.eye.xyz + wayOf( &frame, ( vec2f( at.xy ) + 0.5 ) / size.xy ) * farOf( ( f32( at.z ) + 0.5 ) / size.z );
		let q = frame.before * vec4f( mid, 1 );
		let old = vec3f( q.xy / q.w * vec2f( 0.5, -0.5 ) + 0.5, slice( distance( mid, frame.eye.xyz ) ) );
		if ( q.w > 0 && all( old.xy > vec2f( 0 ) ) && all( old.xy < vec2f( 1 ) ) ) { had = textureSampleLevel( last, smoothly, old, 0 ); }

	}
	// ( of the cells that the last picture tells of every other one is asked anew, each in its turn, and of those alone the beams near by are told: light/beams.wgsl )
	let asked = ( ( at.x + at.y + at.z + u32( frame.lens.z ) ) & 1u ) == 0u;
	if ( had.a >= 0 && ! asked ) { textureStore( cells, at, had ); return; }
	let turn = fract( hash1( at.xy + at.z * 57u ) + frame.lens.z * 0.618034 );
	let uvw = ( vec3f( at ) + vec3f( 0.5, 0.5, turn ) ) / size;
	let p = frame.eye.xyz + wayOf( &frame, uvw.xy ) * farOf( uvw.z );
	// ( under the crowns the air sees little of the sky )
	let uv = p.xz / ( 2 * frame.world.x ) + 0.5;
	let crowns = CROWNS * crownsOver( &frame, p ) * textureSampleLevel( maps, smoothly, uv, 0 ).g * smoothstep( 14.0, 6.0, p.y - textureSampleLevel( grounds, smoothly, uv, 0 ).r );
	var beams = vec4f( 0 );
	if ( asked && at.z < textureDimensions( airs ).z ) { beams = textureLoad( airs, at, 0 ); }
	if ( beams.y < 1 ) { beams.x = mix( sunThere( p, 0 ), beams.x, beams.y ); }
	var now = vec4f( ( round_light( placed( p, frame.lens.w ) ) + through( 1.0 ) ) * ( 1 - 0.75 * crowns ), beams.x );
	if ( placed_air.size.y > 0 ) { let past = pastAir( p ); now = vec4f( now.rgb * past.round + past.glow, now.a ); }
	now += vec4f( glareOn( p, vec3f( 0 ) ), 0 );
	textureStore( cells, at, select( now, mix( had, now, SETTLES ), had.a >= 0 ) );

}

@compute @workgroup_size( 8, 8 ) fn gather( @builtin( global_invocation_id ) at: vec3u ) {

	let size = vec3u( textureDimensions( cells ) );
	let way = wayOf( &frame, ( vec2f( at.xy ) + 0.5 ) / vec2f( size.xy ) );
	let d = aloft( way );
	let much = held( d );
	let sends = sentBy( dot( way, frame.sun.xyz ) );
	// ( the mist lies close to the eye: the air of a place dims what falls on all of it as it does there )
	let lamp_ = select( vec3f( 1 ), placed_air.eye.rgb, placed_air.size.y > 0 );
	var sum = vec3f( 0 );
	var gone = 1.0;
	var before = 0.0;
	var had = Air( vec3f( 1 ), vec3f( 0 ) );
	// ( of the clouds only those that lie on this way )
	var met: array<vec3f, 12>;
	var many = 0u;
	for ( var j = 0u; j < u32( mists.count.x ); j ++ ) { let m = metAt( way, j ); if ( m.x > 0.004 ) { met[ many ] = m; many ++; } }
	var within = 0.0;
	var steamed = 0.0;
	for ( var k = 0u; k < size.z; k ++ ) {

		let far = farOf( ( f32( k ) + 0.5 ) / f32( size.z ) );
		let s = textureLoad( last, vec3u( at.xy, k ), 0 );
		let p = frame.eye.xyz + way * ( before + far ) * 0.5;
		let air = airTo( d, far );
		// what the air of this stretch adds: its own light where the lamp shines, grey where not
		let adds = mix( max( had.left - air.left, vec3f( 0 ) ) * ROUND * s.rgb, max( air.light - had.light, vec3f( 0 ) ), s.a );
		var thick = mistAt( p ) * ( far - before );
		var fell = 0.0;
		if ( many > 0 ) {

			var cloud = 0.0;
			for ( var j = 0u; j < many; j ++ ) { cloud += met[ j ].x * ( bell( ( far - met[ j ].y ) / met[ j ].z ) - bell( -met[ j ].y / met[ j ].z ) ); }
			fell = max( cloud - within, 0.0 );
			thick += fell;
			within = cloud;

		}
		let steam = steamOn( frame.eye.xyz + way * before, frame.eye.xyz + way * far, far, frame.eye.w );
		thick += steam;
		steamed += steam;
		let part = exp( -thick );
		var fires = vec3f( 0 );
		if ( all( vec3u( at.xy, k ) < textureDimensions( glows ) ) ) { fires = textureLoad( glows, vec3u( at.xy, k ), 0 ).rgb; }
		sum += much * gone * ( adds + air.left * ( lamp_ * sunlight( p.y - frame.lens.w ) * s.a * sends + mix( s.rgb, whiter( s.rgb ), fell / max( thick, 1e-6 ) ) * ROUND + fires ) * ( 1 - part ) );
		gone *= part;
		// ( the fourth: what the mist alone leaves; the clean air's share is told by its colours elsewhere )
		textureStore( cells, vec3u( at.xy, k ), vec4f( sum, exp( -mistOver( way, far ) - within - steamed ) ) );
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
	let over = rainsFrom( &frame ) - ( frame.eye.y - frame.lens.w );
	let wet = select( clamp( far - over / min( way.y, -1e-4 ), 0.0, far ), min( far, max( over, 0.0 ) / max( way.y, 1e-4 ) ), way.y > 0 );
	return frame.wind.w * far * mist + rainVeil( &frame ) * select( wet, far, over > 0 && way.y <= 0 );

}
