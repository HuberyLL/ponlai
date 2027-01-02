// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl ( of the light ), breeze.wgsl, sun.wgsl or moon.wgsl
// How much of the lamp's light gets to the air before the eye and to the face of the water, as the light round the eye knows it: what the
// fog ( air/fog.wgsl ) and the water ( water/water.wgsl ) of the world take near by in place of what the squares tell. In both the second number
// says how much that counts: none where it has no answer.
@group( 0 ) @binding( 24 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 25 ) var<uniform> asks: vec4f;                      // the picture's number, how fine the cells begin and how far they go, metres ( air/aloft.wgsl ), and how high the water's face is asked over itself
@group( 0 ) @binding( 26 ) var<uniform> gives: vec4f;                     // from where on to where the light round the eye gives way, metres; how much of it is shown; how bright the lamp is
@group( 0 ) @binding( 27 ) var fronts: texture_depth_2d;
@group( 0 ) @binding( 28 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 29 ) var airs: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 30 ) var faces_: texture_storage_2d<rgba16float, write>;

fn countsAt( far: f32 ) -> f32 { return gives.z * ( 1 - smoothstep( gives.x, gives.y, far ) ); }

/** How much of the lamp's light gets to a place, past what stands low and high; `faces`: which way the surface there looks, none in the air; `turn`: any number, another for each that asks. */
fn reaching( p: vec3f, faces: vec3f, turn: u32 ) -> f32 {

	var sum = 0.0;
	for ( var i = turn % BEAM_TURNS; i < beamParts(); i += BEAM_TURNS ) {

		let own = select( vec4f( beamToward( i ), WIDE ), vec4f( faces, 0.05 ), any( faces != vec3f( 0 ) ) );
		sum += dot( beamLight( i, p, own, vec3f( 0 ) ), vec3f( 1 ) ) * f32( BEAM_TURNS );

	}
	return min( sum / max( gives.w, 1e-9 ), 1 );

}

/** The fog's own cells, as many of them as lie near enough. */
@compute @workgroup_size( 4, 4, 4 ) fn air( @builtin( global_invocation_id ) at: vec3u ) {

	let size = textureDimensions( airs );
	// ( the fog asks every other one in a picture, and the rest in the next )
	if ( any( at >= size ) || ( ( at.x + at.y + at.z + u32( asks.x ) ) & 1u ) == 1u ) { return; }
	let turn = fract( f32( ( ( at.x * 374761393 + at.y * 668265263 + at.z * 2147483647 ) ^ ( at.x * 1274126177 ) ) >> 12 ) / 1048576 + asks.x * 0.618034 );
	let uv = ( vec2f( at.xy ) + 0.5 ) / vec2f( size.xy ) * vec2f( 2, -2 ) + vec2f( -1, 1 );
	let way = normalize( eye.ahead.xyz + eye.right.xyz * uv.x + eye.up.xyz * uv.y );
	let far = asks.y * ( exp2( ( f32( at.z ) + turn ) / 96 * log2( 1 + asks.z / asks.y ) ) - 1 );
	let counts = countsAt( far );
	if ( counts == 0 ) { textureStore( airs, at, vec4f( 0 ) ); return; }
	// ( an even number for all that are asked: by halves, or the same half of the lamp would answer each time )
	let one = ( u32( asks.x ) + at.x + at.y * 3 + at.z * 5 ) / 2;
	sparing( 4, one );
	textureStore( airs, at, vec4f( reaching( eye.at.xyz + way * far, vec3f( 0 ), one ), counts, 0, 0 ) );

}

/** The water that is seen: whatever stands between it and the lamp, low or high. */
@compute @workgroup_size( 8, 8 ) fn face( @builtin( global_invocation_id ) at: vec3u ) {

	let size = textureDimensions( faces_ );
	if ( any( at.xy >= size ) ) { return; }
	let front = textureLoad( fronts, at.xy, 0 );
	if ( front == 0 || front <= textureLoad( depths, at.xy, 0 ) ) { return; }
	let ray = rayOf( eye, at.xy );
	let p = eye.at.xyz + ray * ( eye.at.w / front );
	let counts = countsAt( length( ray ) * eye.at.w / front );
	if ( counts == 0 ) { textureStore( faces_, at.xy, vec4f( 0 ) ); return; }
	// ( two by two pixels share the directions over the lamp's disc, and change places with each picture )
	let one = at.x + at.y * 2 + u32( asks.x );
	sparing( 4, one );
	textureStore( faces_, at.xy, vec4f( reaching( p + vec3f( 0, asks.w, 0 ), vec3f( 0, 1, 0 ), one ), counts, 0, 0 ) );

}
