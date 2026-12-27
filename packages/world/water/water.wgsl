// needs: aloft.wgsl, frame.wgsl, shadows.wgsl, kinds.wgsl, facets.wgsl and what that needs
// Lights the water: a part of the light is mirrored by its face, the rest goes down, loses its red in every metre, meets the
// ground, and comes back with what the water itself has scattered on the way. Foam lies on it, white as it is thick.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var lit: texture_2d<f32>;                       // what stands and lies there, the ground under water as it is lit there
@group( 0 ) @binding( 3 ) var depths: texture_depth_2d;                   // of that
@group( 0 ) @binding( 4 ) var fronts: texture_depth_2d;                   // and with the water before it
@group( 0 ) @binding( 5 ) var faces: texture_2d<f32>;
@group( 0 ) @binding( 8 ) var wetted: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 6 ) var fog: texture_3d<f32>;
@group( 0 ) @binding( 9 ) var watered: texture_2d<f32>;                   // near by: how much of the lamp's light gets to its face, and how much that counts ( light/beams.wgsl )

@group( 0 ) @binding( 60 ) var met: texture_2d<f32>;                      // what stands where it mirrors ( mirrors.wgsl )

/** how many pixels tell one what it mirrors, and which */
const ASKS = 5;
const NEXT = array<vec2i, 9>( vec2i( 0, 0 ), vec2i( 1, 0 ), vec2i( -1, 0 ), vec2i( 0, 1 ), vec2i( 0, -1 ), vec2i( 1, 1 ), vec2i( -1, -1 ), vec2i( 1, -1 ), vec2i( -1, 1 ) );
struct Mirrored { light: vec3f, stood: f32 }
/** What the small face that a pixel drew sends to the eye of what it mirrors, and how much of what lies under it does. */
fn mirroredAt( pixel: vec2u, v: vec3f ) -> Mirrored {

	let face = textureLoad( faces, pixel, 0 );
	let facet = facetOf( round8( face.xy ), v, max( face.z, 2e-5 ), drawn( pixel, frame.lens.z ) );
	let stands = textureLoad( met, pixel, 0 );
	var light = vec3f( 0 );
	if ( stands.w < 0 ) { light = textureLoad( lit, vec2u( stands.xy ), 0 ).rgb; } else { light = stands.rgb + bright( facet.back ) * stands.w; }
	return Mirrored( light * facet.sent, facet.stood + facet.inner );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	let depth = textureLoad( depths, at.xy, 0 );
	let front = textureLoad( fronts, at.xy, 0 );
	let under = textureLoad( lit, at.xy, 0 );
	if ( front <= depth ) { textureStore( wetted, at.xy, under ); return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	let way = wayOf( &frame, uv );
	let v = -way;
	let p = placeOf( &frame, uv, front );
	let far = distance( p, frame.eye.xyz );
	let face = textureLoad( faces, at.xy, 0 );
	let river = face.w >= 1.5;
	let foam = face.w - select( 0.0, 2.0, river );
	let n = round8( face.xy );
	let turn = woven( vec2f( at.xy ), frame.lens.z );
	let sun = frame.sun.xyz;
	let takes = select( TAKES, RIVER_TAKES, river );
	let fills = select( FILLS, RIVER_FILLS, river );

	// ---- down into it: bent at the face, so what lies there is seen beside where it is
	var spot = at.xy;
	var deep = 60.0;
	if ( depth > 0 ) { deep = distance( placeOf( &frame, uv, depth ), p ); }
	let bent = n.xz * min( deep, 6.0 ) * 0.24;
	let side = frame.still * vec4f( p + way * min( deep, 60.0 ) - vec3f( bent.x, 0, bent.y ), 1 );
	let straight = frame.still * vec4f( p + way * min( deep, 60.0 ), 1 );
	let o = uv + ( side.xy / side.w - straight.xy / straight.w ) * vec2f( 0.5, -0.5 );
	let q = vec2u( clamp( o, vec2f( 0 ), vec2f( 0.9999 ) ) * frame.size.xy );
	// ( never of what stands before the water )
	if ( textureLoad( fronts, q, 0 ) > textureLoad( depths, q, 0 ) && textureLoad( depths, q, 0 ) < front ) { spot = q; }
	let ground = textureLoad( depths, spot, 0 );
	var long = 1e4;
	if ( ground > 0 ) {

		let g = placeOf( &frame, ( vec2f( spot ) + 0.5 ) * frame.size.zw, ground );
		// ( in water light goes down steeper than it came: the way there is shorter than it looks )
		let c = sqrt( 1 - ( 1 - way.y * way.y ) / 1.796 );
		long = max( 0.0, p.y - g.y ) / max( c, 0.3 );
		long = mix( long, distance( g, p ), 0.25 );

	}
	let by_near = textureLoad( watered, at.xy, 0 );
	var shade = by_near.x;
	if ( by_near.y < 1 ) { shade = mix( sunAt( p + vec3f( 0, 0.05, 0 ), vec3f( 0, 1, 0 ), turn ), shade, by_near.y ); }
	let lamp_ = sunlight( p.y - frame.lens.w );
	let sunny = lamp_ * shade;
	let above = skyLight( vec3f( 0, 1, 0 ) );
	let light = ( sunny * max( sun.y, 0.0 ) * ( 1 - fresnel( max( sun.y, 0.0 ), WATER ) ) + above * 0.94 ) / PI;
	// ( light that is on its way down is lost as well as what comes back: about twice the way )
	let gone = exp( -takes * long );
	let own = light * select( OWN, RIVER_OWN, river ) * ( 1 - exp( -fills * long ) );
	var c = select( vec3f( 0 ), textureLoad( lit, spot, 0 ).rgb, ground > 0 ) * gone + own;
	// where a wave stands thin before the sun its light comes through
	let through_ = pow( max( 0.0, dot( way, normalize( sun + n * 0.35 ) ) ), 4.0 ) * max( 0.0, 1 - n.y ) * 2.4;
	c += sunny * vec3f( 0.02, 0.12, 0.1 ) * through_ * select( 1.0, 0.2, river );

	// ---- and what its face mirrors: one of its small faces in each picture and those that its neighbours drew, or it would be a grain that no
	// upscaler gathers
	let r = max( face.z, 2e-5 );
	let nv = max( dot( n, v ), 1e-3 );
	var many = Mirrored( vec3f( 0 ), 0 );
	var counted = 0.0;
	let first = i32( frame.lens.z ) % 4;
	for ( var k = 0; k < ASKS; k ++ ) {

		let q = vec2i( at.xy ) + NEXT[ select( 0, 1 + ( k + first * 2 ) % 8, k > 0 ) ];
		if ( any( q < vec2i( 0 ) ) || any( vec2f( q ) >= frame.size.xy ) ) { continue; }
		let there = textureLoad( fronts, q, 0 );
		if ( there <= textureLoad( depths, q, 0 ) || abs( there - front ) > 0.05 * front ) { continue; }
		let one = mirroredAt( vec2u( q ), v );
		many.light += one.light;
		many.stood += one.stood;
		counted += 1;

	}
	let seen = many.light / max( counted, 1 );
	// ( the sun is too small to be met so: how many of them send it to the eye is worked out; its own width counts as roughness )
	let h = normalize( v + sun );
	let o_ = max( dot( v, h ), 0.05 );
	let R = r + frame.sun.w * frame.sun.w / ( 2 * o_ );
	let ns = dot( n, sun );
	var glint = vec3f( 0 );
	if ( ns > 0 ) { glint = sunny * fresnel( o_, WATER ) * facets( dot( n, h ), R ) / ( 4 * nv * ( 1 + hidden( nv, R ) + hidden( ns, R ) ) ); }
	c = c * many.stood / max( counted, 1 ) + seen + min( glint, vec3f( 400.0 ) * lamp_ );

	// ---- foam, thick where it is much
	if ( foam > 0 ) {

		// ( thin foam is only half white: the water shows through its bubbles )
		let white = mix( THIN_FOAM, THICK_FOAM, foam ) * ( sunny * max( mix( sun.y, dot( n, sun ), 0.5 ), 0.05 ) + above ) / PI;
		c = mix( c, white, foam * 0.92 );

	}
	// ( no hard edge where the water ends )
	if ( ground > 0 ) { c = mix( textureLoad( lit, at.xy, 0 ).rgb, c, smoothstep( 0.0, 0.03, max( 0.0, p.y - placeOf( &frame, uv, max( depth, 1e-9 ) ).y ) ) ); }

	let air = textureSampleLevel( fog, smoothly, vec3f( uv, slice( far ) ), 0 );
	let d_ = aloft( way );
	let clear = airTo( d_, far );
	var hazed = c * clear.left * air.a + air.rgb;
	// ( far off the sky tells itself what stands before the sea: the clouds' shade in the air, and rain )
	if ( far > NEAR_SEA ) {

		let clouds = cloudsAt( d_, straightAt( &frame, way ), true );
		hazed = mix( hazed, held( d_ ) * ( clouds.light + clouds.kept * clear.light ) + clouds.left * clear.left * c, smoothstep( NEAR_SEA, 2 * NEAR_SEA, far ) );

	}
	c = hazed;
	textureStore( wetted, at.xy, vec4f( c, 1 ) );

}
