// needs: aloft.wgsl, frame.wgsl, airs.wgsl, airslit.wgsl, shadows.wgsl, hides.wgsl, poolsupon.wgsl, kinds.wgsl, facets.wgsl and what that needs, sea.wgsl, shallows.wgsl, foams.wgsl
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

@group( 0 ) @binding( 60 ) var met: texture_2d<f32>;                      // what stands where one in four pixels mirrors ( mirrors.wgsl )

/** how much more of the light that comes through water goes on almost straight than is turned any other way, about 30 degrees round the sun */
const FORWARD = 5.0;
/** how many of its small faces a pixel draws in a picture for what of the sky it mirrors */
const OWN_FACES = 4;

/** what the air of the place makes of the light on its way down to it ( airs.wgsl ) */
var<private> past_air: PastAir = NO_AIR;
fn fromSky( n: vec3f ) -> vec3f { return skyLight( n ) * past_air.round + past_air.glow; }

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
	let sight = straightAt( &frame, way );
	let pool = poolsBefore( sight, far );
	if ( seenPast( cloudsAt( aloft( way ), sight, true ), pool, far, false ) < UNSEEN ) { textureStore( wetted, at.xy, vec4f( pool.seen.rgb, 1 ) ); return; }
	let face = textureLoad( faces, at.xy, 0 );
	let river = face.w >= 1.5;
	let falls = face.w >= 4.5;
	let foam = select( face.w - select( 0.0, 2.0, river ), 1.0, falls );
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
	past_air = pastAir( p );
	let lamp_ = sunlight( p.y - frame.lens.w ) * past_air.lamp;
	let sunny = lamp_ * shade;
	let above = fromSky( vec3f( 0, 1, 0 ) ) + sunlight( p.y - frame.lens.w ) * past_air.astray * shade;
	let light = ( sunny * max( sun.y, 0.0 ) * ( 1 - fresnel( max( sun.y, 0.0 ), WATER ) ) + above * 0.94 ) / PI;
	// ( light that is on its way down is lost as well as what comes back: about twice the way )
	let gone = exp( -takes * long );
	let own = light * select( OWN, RIVER_OWN, river ) * ( 1 - exp( -fills * long ) );
	var c = select( vec3f( 0 ), textureLoad( lit, spot, 0 ).rgb, ground > 0 ) * gone + own;
	// where a crest stands before the sun its light comes through: what enters at the back of so much water is scattered on, forward most of all
	let crest = p.y - frame.lens.w;
	if ( ! river && crest > 0.05 ) {

		let level_way = normalize( vec3f( way.x, 0, way.z ) );
		let back_lit = max( dot( level_way, sun ), 0.0 ) * smoothstep( 0.02, 0.3, dot( n.xz, -level_way.xz ) );
		let thick = 2 * crest / max( length( n.xz ) / max( n.y, 0.1 ), 0.25 );
		c += sunny / PI * back_lit * OWN * FORWARD * ( 1 - exp( -FILLS * thick ) ) * exp( -TAKES * thick );

	}

	// ---- what the air in it does: water full of bubbles is milky, and sends the light back before it gets down
	var froth = vec4f( 0 );
	if ( far < 900 ) { froth = frothAt( p.xz, far * frame.size.z * 0.5 ); }
	// ( farther off, and on a river, only how much foam there is is known: where it is close it is thick )
	froth = max( froth, vec4f( 0, 0, foam, smoothstep( 0.5, 1.0, foam ) * 0.7 ) );
	let shoal = 1 - smoothstep( 0.08, 0.5, long );
	if ( froth.y > 0 ) { c = mix( c, select( mix( MILK, OVER_FOAM, shoal ), mix( RIVER_MILK, RIVER_OVER, shoal ), river ) * light, froth.y ); }

	// ---- and what its face mirrors. The sky costs little: a few small faces of its own say how much it sends of that in each picture. What stands
	// before it is known from those pixels near it that have asked: from the nearest where the water is smooth, and from more of them where its
	// small faces look far apart, or there would be more grain than the upscaler gathers
	let r = max( face.z, 2e-5 );
	let nv = max( dot( n, v ), 1e-3 );
	var sent = 0.0;
	var stood = 0.0;
	var sky = vec3f( 0 );
	for ( var k = 0; k < OWN_FACES; k ++ ) {

		let one = facetOf( n, v, r, drawn( at.xy, frame.lens.z * f32( OWN_FACES ) + f32( k ) ) );
		sky += airAcross( p, one.back, bright( one.back ), shade ) * one.sent;
		sent += one.sent;
		stood += one.stood + one.inner;

	}
	sent /= f32( OWN_FACES );
	stood /= f32( OWN_FACES );
	sky /= f32( OWN_FACES );
	var stands = vec4f( 0 );
	var told = 0.0;
	let narrow = mix( 0.6, 0.09, smoothstep( 1e-4, 4e-3, r ) );
	for ( var k = 0; k < 9; k ++ ) {

		let four = vec2i( at.xy / 2 ) + vec2i( k % 3, k / 3 ) - 1;
		if ( any( four < vec2i( 0 ) ) ) { continue; }
		let q = askingIn( vec2u( four ), frame.lens.z );
		if ( any( vec2f( q ) >= frame.size.xy ) ) { continue; }
		let front_there = textureLoad( fronts, q, 0 );
		if ( front_there <= textureLoad( depths, q, 0 ) || abs( front_there - front ) > 0.05 * front ) { continue; }
		let off = vec2f( q ) - vec2f( at.xy );
		let counts = exp( -narrow * dot( off, off ) );
		var one = textureLoad( met, four, 0 );
		if ( one.w < 0 ) { one = vec4f( textureLoad( lit, vec2u( one.xy ), 0 ).rgb, 0 ); }
		stands += counts * one;
		told += counts;

	}
	stands = select( vec4f( 0, 0, 0, 1 ), stands / max( told, 1e-9 ), told > 1e-9 );
	let seen = stands.rgb * sent + sky * stands.w;
	// ( the sun is too small to be met so: how many of them send it to the eye is worked out; its own width counts as roughness )
	let h = normalize( v + sun );
	let o_ = max( dot( v, h ), 0.05 );
	let R = r + 0.003 * froth.w + frame.sun.w * frame.sun.w / ( 2 * o_ );
	let ns = dot( n, sun );
	var glint = vec3f( 0 );
	if ( ns > 0 ) { glint = sunny * fresnel( o_, WATER ) * facets( dot( n, h ), R ) / ( 4 * nv * ( 1 + hidden( nv, R ) + hidden( ns, R ) ) ); }
	let glint_ = min( glint, vec3f( 400.0 ) * lamp_ );
	c = c * stood + seen + glint_;

	// ---- foam: thin it lets the water show through its bubbles, thick it is white; one side of it is turned to a low sun; and what tumbles
	// is white with the air in it and has the shine of water all the same
	if ( foam > 0 ) {

		let thin = select( mix( THIN_FOAM, OVER_FOAM, shoal ), mix( RIVER_THIN, RIVER_OVER, shoal ), river );
		let colour = mix( thin, select( THICK_FOAM, RIVER_THICK, river ), max( froth.w, froth.z * 0.6 ) );
		let given = ( sunny * max( mix( sun.y, dot( n, sun ), 0.7 ), 0.04 ) + mix( above, fromSky( n ), 0.7 ) ) / PI;
		c = mix( c, colour * given + froth.w * ( seen + glint_ ), foam );

	}
	// ( what falls is drops and air: light goes round in it, so that it is white on all sides )
	if ( falls ) { c = RIVER_THICK * ( sunny * max( 0.42 + 0.58 * dot( n, sun ), 0.12 ) + mix( above, fromSky( n ), 0.6 ) ) / PI; }
	// ( no hard edge where the water ends )
	if ( ground > 0 && ! falls ) { c = mix( textureLoad( lit, at.xy, 0 ).rgb, c, smoothstep( 0.0, 0.03, max( 0.0, p.y - placeOf( &frame, uv, max( depth, 1e-9 ) ).y ) ) ); }

	let air = textureSampleLevel( fog, smoothly, vec3f( uv, slice( far ) ), 0 );
	let d_ = aloft( way );
	let clear = airTo( d_, far );
	var hazed = c * clear.left * air.a + air.rgb;
	// ( far off the sky tells itself what stands before the sea: the clouds' shade in the air, and rain )
	if ( far > NEAR_SEA ) {

		let clouds = cloudsAt( d_, sight, true );
		let dims = cloudsDim( clouds, way );
		var afar = held( d_ ) * ( clouds.light * dims.keeps + dims.adds + clouds.kept * clear.light );
		let behind = clouds.left * clear.left * c;
		// ( but the rain round the eye it does not know: that lies before the sea as before the sky, heaven.wgsl. Whoever is up in the clouds has them before the rain )
		if ( frame.was.w > 0 ) {

			let near = textureSampleLevel( fog, smoothly, vec3f( uv, slice( min( far, clouds.far ) ) ), 0 );
			let rain = near.rgb * ( 1 - near.a );
			afar = afar * near.a + rain + behind * air.a + clouds.left * max( air.rgb * ( 1 - air.a ) - rain, vec3f( 0 ) );

		} else { afar += behind; }
		hazed = mix( hazed, afar, smoothstep( NEAR_SEA, 2 * NEAR_SEA, far ) );

	}
	c = hazed;
	textureStore( wetted, at.xy, vec4f( c, 1 ) );

}
