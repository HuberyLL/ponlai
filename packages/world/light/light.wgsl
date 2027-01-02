// needs: aloft.wgsl, frame.wgsl, airs.wgsl, airslit.wgsl, shadows.wgsl, hides.wgsl, poolsupon.wgsl, sea.wgsl, `UNDER` ( water/Liquids.ts ), glared.wgsl, kinds.wgsl, damp.wgsl, spread.wgsl ( of the detail system ), casts.wgsl
// Puts the light together: what the sun, the sky and the ground beside it give each place that is seen, and what the
// air between takes of that and adds. Where nothing is seen there stands nothing yet: heaven.wgsl puts the sky there.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var colours: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 8 ) var lit: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 12 ) var hollows: texture_2d<f32>;               // how much of the sky a place sees past what is near it, and the way that is open
@group( 0 ) @binding( 43 ) var fog: texture_3d<f32>;
@group( 0 ) @binding( 44 ) var maps: texture_2d<f32>;                  // the world from above: how open to the sky, how deep in the wood, how wet
@group( 0 ) @binding( 45 ) var fronts: texture_depth_2d;               // how deep the picture is with the water before it
@group( 0 ) @binding( 48 ) var sunken: texture_2d<f32>;                // of what lies under water: what of the lamp's light comes down to it, and how deep it lies ( sunken.wgsl )
@group( 0 ) @binding( 49 ) var moves: texture_2d<f32>;                 // the fourth: what it is ( faces.wgsl )
@group( 0 ) @binding( 46 ) var<storage, read> near: array<vec4f>;      // what near things send to the eye, as the light round it has worked it out ( Around.ts ); the fourth: 0 where it has not
@group( 0 ) @binding( 47 ) var<uniform> nearer: vec4f;                 // how much of that is shown; from where on, metres, it gives way to what this file tells, and to where
@group( 0 ) @binding( 51 ) var<storage, read> skins: array<f32>;           // of each stuff the things are made of what paint.wgsl `Skin` says
@group( 0 ) @binding( 50 ) var<storage, read> calm: vec4f;                // the sky's light on all faces together, the first of `fallen`, as it was when no lightning burned

/** how much of the sky the crowns of the map's woods keep: all they can; 0 in a world whose woods stand on the map alone ( World.ts ) */
override CROWNS: f32 = 1;
/** how much of the light that falls on it the sea of clouds throws back */
const WHITE_POOLS = 0.75;
fn fresnel( c: f32, f0: f32 ) -> f32 { return f0 + ( 1 - f0 ) * pow( 1 - c, 5.0 ); }
/** light that is thrown back, without its colour ( GGX, Smith's shadowing by Hammon 2017 ) */
fn shine( n: vec3f, v: vec3f, l: vec3f, rough: f32, f0: f32 ) -> f32 {

	let h = normalize( v + l );
	let a = max( 0.002, rough * rough );
	let nh = max( dot( n, h ), 0.0 );
	let nl = max( dot( n, l ), 0.0 );
	let nv = max( dot( n, v ), 1e-3 );
	let d = nh * nh * ( a * a - 1 ) + 1;
	return min( 40.0, a * a / ( PI * d * d ) * 0.5 / mix( 2 * nl * nv, nl + nv, a ) * fresnel( max( dot( v, h ), 0.0 ), f0 ) ) * nl;

}

/** what the air of the place that is asked for makes of the light on its way down to it ( airs.wgsl ), and what of the lamp's comes from all over for it */
var<private> above: PastAir = NO_AIR;
var<private> strays: vec3f = vec3f( 0 );
/** the sky's light on a face, through that */
fn fromSky( n: vec3f ) -> vec3f { return skyLight( n ) * above.round + ( strays + above.glow ) * ( 0.6 + 0.4 * n.y ); }
/**
 * How rough a surface looks beside which others face other ways: it mirrors the sun as all the leaves and ripples there do, for one of them alone would
 * now and then flash ( Tokuyoshi and Kaplanyan, Improved Geometric Specular Antialiasing, 2019 ). From afar a leaf is drawn some pixels wide in place of
 * the many round it, so those that are asked lie beyond it.
 */
fn roughAmong( at: vec2u, n: vec3f, rough: f32 ) -> f32 {

	const BESIDE = array<vec2i, 4>( vec2i( 3, 1 ), vec2i( -1, 3 ), vec2i( -3, -1 ), vec2i( 1, -3 ) );
	let last = vec2i( frame.size.xy ) - 1;
	var apart = 0.0;
	for ( var k = 0; k < 4; k ++ ) { let d = round8( textureLoad( facing, clamp( vec2i( at ) + BESIDE[ k ], vec2i( 0 ), last ), 0 ).xy ) - n; apart += dot( d, d ) / 2; }
	return pow( min( pow( rough, 4.0 ) + min( apart / PI, 0.18 ), 1.0 ), 0.25 );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	let depth = textureLoad( depths, at.xy, 0 );
	let way = wayOf( &frame, uv );
	let turn = woven( vec2f( at.xy ), frame.lens.z );
	if ( depth == 0 ) { textureStore( lit, at.xy, vec4f( 0 ) ); return; }
	let p = placeOf( &frame, uv, depth );
	let far = distance( p, frame.eye.xyz );
	let sunk = textureLoad( fronts, at.xy, 0 ) > depth;
	// ( nothing that deep water lies over shows through it )
	if ( sunk && abs( textureLoad( sunken, at.xy, 0 ).a ) > DARK_UNDER ) { textureStore( lit, at.xy, vec4f( 0, 0, 0, 1 ) ); return; }
	let sight = straightAt( &frame, way );
	let clouds = cloudsBefore( sight );
	let pool = poolsBefore( sight, far );
	// ( water may mirror the place all the same: to it, it is as white as what hides it. The fourth number says that nothing of the place itself is seen: picture/went.wgsl )
	if ( seenPast( clouds, pool, far, ! sunk ) < UNSEEN ) { textureStore( lit, at.xy, vec4f( clouds.light + clouds.left * pool.seen.rgb, 0 ) ); return; }
	above = pastAir( p );
	let by_near = near[ at.y * u32( frame.size.x ) + at.x ];
	let close = select( 0.0, nearer.x * ( 1 - smoothstep( nearer.y, nearer.z, far ) ), by_near.w > 0 );
	var c = vec3f( 0 );
	if ( close < 1 ) { c = lightFar( at.xy, uv, way, p, turn, sunk ); }
	c = mix( c, by_near.rgb + flash( at.xy, uv, p, sunk ), close );
	if ( ! sunk ) { c += fromPools( at.xy, uv, p ) + fromLiquids( at.xy, uv, p ); }
	// ( under water, what the air takes and adds is added at the water's face )
	if ( ! sunk ) {

		let air = textureSampleLevel( fog, smoothly, vec3f( uv, slice( far ) ), 0 );
		c = c * airTo( aloft( way ), far ).left * air.a + air.rgb + airBeyond( aloft( way ), far, sight, above.round ) * air.a;

	}
	textureStore( lit, at.xy, vec4f( c, 1 ) );

}

/** What the sea of clouds under a place throws back at it of the light of the lamp and the sky. */
fn fromPools( at: vec2u, uv: vec2f, p: vec3f ) -> vec3f {

	let more = textureLoad( facing, at, 0 );
	let n = round8( more.xy );
	let under = poolsUnder( p, n );
	if ( under <= 0.0 ) { return vec3f( 0 ); }
	let kept = textureLoad( colours, at, 0 ).rgb;
	let falls = fromSky( vec3f( 0, 1, 0 ) ) + sunlight( p.y - frame.lens.w ) * above.lamp * max( frame.sun.y, 0.0 ) * underSky( p );
	return kept * kept * falls * ( WHITE_POOLS * under * min( more.z, textureSampleLevel( hollows, smoothly, uv, 0 ).r ) / PI );

}
/** What the liquids round it throw on it that shine. */
fn fromLiquids( at: vec2u, uv: vec2f, p: vec3f ) -> vec3f {

	if ( glare.gain <= 0 ) { return vec3f( 0 ); }
	let more = textureLoad( facing, at, 0 );
	let kept = textureLoad( colours, at, 0 ).rgb;
	let n = round8( more.xy );
	return kept * kept * ( glareOn( p, n ) + 0.6 * throughOf( more.w ) * glareOn( p, -n ) ) * ( min( more.z, textureSampleLevel( hollows, smoothly, uv, 0 ).r ) / PI );

}
/** What a stroke of lightning adds to what lies near by, whose light comes from a sky that is asked a few times a second only ( Around.ts ). */
fn flash( at: vec2u, uv: vec2f, p: vec3f, sunk: bool ) -> vec3f {

	if ( heavens.ring.w <= 0 || sunk ) { return vec3f( 0 ); }
	let kept = textureLoad( colours, at, 0 ).rgb;
	let more = textureLoad( facing, at, 0 );
	let n = round8( more.xy );
	let map = textureSampleLevel( maps, smoothly, p.xz / ( 2 * frame.world.x ) + 0.5, 0 );
	let open = min( more.z, textureSampleLevel( hollows, smoothly, uv, 0 ).r ) * mix( 1.0, map.r, 0.85 ) * ( 1 - 0.68 * CROWNS * crownsOver( &frame, p ) * map.g );
	let share = max( vec3f( 0 ), 1 - calm.xyz / max( fallen[ 0 ].xyz, vec3f( 1e-9 ) ) );
	return kept * kept * ( fromSky( n ) + throughOf( more.w ) * fromSky( -n ) ) * share * open / PI;

}
/** how many numbers a skin has, and which of them says how strongly it shines */
const SKIN_LONG = 36u;
const HOW_STRONGLY = 34u;
/** How much of the light that falls straight on a surface mirrors, by what it is ( faces.wgsl ), as the light round the eye has it ( render/light/gloss.wgsl ). */
fn mirrorsOf( what: f32 ) -> f32 {

	if ( what > 1.5 && what < 2.5 ) { return 0.0674 * ( what - FAR_PLANT ) / FAR_SHINES; }
	if ( what > 2.5 && what < 1538.5 ) { return 0.0674 * skins[ u32( what - 2.5 ) * SKIN_LONG + HOW_STRONGLY ]; }
	return 0.04;

}
/** The light of what lies far off, from what is known of the whole world: the sun's by its squares, the sky's by the way a face looks and how open the land lies. */
fn lightFar( at: vec2u, uv: vec2f, way: vec3f, p: vec3f, turn: f32, sunk: bool ) -> vec3f {

	let kept = textureLoad( colours, at, 0 );
	let more = textureLoad( facing, at, 0 );
	var colour = kept.rgb * kept.rgb;
	let n = round8( more.xy );
	let v = -way;
	let sun = frame.sun.xyz;
	let map = textureSampleLevel( maps, smoothly, p.xz / ( 2 * frame.world.x ) + 0.5, 0 );
	let hollow = textureSampleLevel( hollows, smoothly, uv, 0 );
	let under_all = underAll( p );
	let clouds = under_all.x;
	strays = sunlight( p.y - frame.lens.w ) * ( above.astray * clouds + above.round * under_all.y );
	let leaf = throughOf( more.w );
	let agree = agreeOf( more.w );
	// ( a stand-in for many leaves faces many ways )
	let nl = select( max( dot( n, sun ), 0.0 ), litSolid( n, agree, v, sun ), agree < 1 );
	// ( where the clouds let nothing down the land takes nothing more; and a face turned away from the sun gets none of it, lit or not: what shades it is asked with one look, for the ground beside it )
	var past_land = 1.0;
	if ( clouds > 0.002 ) { if ( nl > 0.0 || leaf > 0.0 ) { past_land = sunByLand( p, n, turn ); } else { past_land = sunPast( p, 0 ); } }
	let shade = past_land * clouds;
	let lamp_ = sunlight( p.y - frame.lens.w ) * above.lamp;
	var sunny = lamp_ * shade;
	if ( shade > 0 ) { sunny *= leftByGuests( p ); }
	// under water the light has come through some of it, and its waves have gathered it into lines
	var left = vec3f( 1 );
	if ( sunk ) {

		let under = textureLoad( sunken, at, 0 );
		left = exp( -takesUnder( under.a ) * abs( under.a ) * 1.15 );
		sunny *= under.rgb;
		if ( under.a < 0 && textureLoad( moves, at, 0 ).w > 2.5 ) { colour = dampOf( colour, PORES_ROCK ); }

	}
	// ( through a leaf comes what falls on the side that is not seen )
	let nb = select( max( -dot( n, sun ), 0.0 ), litSolid( n, agree, v, -sun ), agree < 1 );

	// what little of it is open: hollows of the surface, what stands near, what the land hides; light goes on between bright walls ( Jimenez 2016 )
	// ( under the trees the crowns keep most of the sky )
	let crowns = CROWNS * crownsOver( &frame, p ) * map.g * smoothstep( 13.0, 2.0, p.y - textureSampleLevel( grounds, smoothly, p.xz / ( 2 * frame.world.x ) + 0.5, 0 ).r );
	let open = min( more.z, hollow.r ) * mix( 1.0, map.r, 0.85 ) * ( 1 - 0.68 * crowns );
	let much = max( vec3f( open ), ( ( open * ( 2.0404 * colour - 0.3324 ) + ( -4.7951 * colour + 0.6417 ) ) * open + ( 2.7552 * colour + 0.6903 ) ) * open );
	// the ground beside it, lit by the sun and the sky, lights what does not look up
	let ground = vec3f( 0.13, 0.12, 0.075 );
	let onLevel = lamp_ * max( 0.0, sun.y ) * clouds;
	let below = ground * ( onLevel * mix( 0.35 - 0.3 * crowns, 1.0, past_land ) * 0.75 + fromSky( vec3f( 0, 1, 0 ) ) * map.r * ( 1 - 0.68 * crowns ) );
	let around_ = mix( ( fromSky( vec3f( 0, 1, 0 ) ) + fromSky( vec3f( 0, -1, 0 ) ) ) * 0.5, fromSky( n ), agree );
	// ( and what the lit leaves over it let through, green, from all sides )
	let leafy = onLevel * crowns * vec3f( 0.05, 0.075, 0.02 ) * ( 0.7 + 0.3 * n.y );
	let given = left * ( around_ + leafy / max( 1 - 0.68 * crowns, 0.3 ) ) * much + below * ( 0.5 - 0.5 * n.y ) * mix( 0.4, 1.0, hollow.r );
	var c = colour * ( given + sunny * nl ) / PI * ( 1 - 0.04 );
	// through a leaf comes what it does not keep, yellower than what it throws back
	if ( leaf > 0 ) {

		let past = colour * vec3f( 1.25, 1.2, 0.55 ) * leaf;
		c += past * ( sunny * nb + ( fromSky( -n ) * much + below * ( 0.5 + 0.5 * n.y ) ) * 0.8 ) / PI;

	}
	let f0 = mirrorsOf( textureLoad( moves, at, 0 ).w );
	if ( sunk ) { return c; }
	let rough = kept.a;
	if ( any( sunny > vec3f( 0 ) ) ) {

		let among = roughAmong( at, n, rough );
		// ( a pixel of a far cliff holds metres of rock that look all ways: the film of water on it mirrors the sun in all of them together, not in one flash )
		let film = max( among, 0.5 * smoothstep( 0.1, 2.0, distance( p, frame.eye.xyz ) / frame.lens.y ) );
		c += sunny * select( shine( n, v, sun, film, f0 ), gloss( n, agree, v, sun, among, f0, false ), agree < 1 );

	}
	let back = reflect( way, n );
	let to = normalize( vec3f( back.x, abs( back.y ) + 0.02 + rough * 0.3, back.z ) );
	// ( only what is smooth mirrors one place of the sky: to a leaf the glare round the sun is a part of a wide piece of it, and would else now and then be all )
	let mirrored = airAcross( p, to, mix( bright( to ), skyLight( to ) / PI, smoothstep( 0.1, 0.4, rough ) ), clouds ) * fresnel( max( dot( n, v ), 0.0 ), f0 );
	// ( leaves that face all ways alike mirror all of the sky: of those that are seen the mean of `fresnel` is f0 and 1/21 of the rest )
	let anyhow = around_ / PI * ( f0 + ( 1 - f0 ) / 21 );
	c += mix( anyhow, mirrored, sameSeen( n, agree, v, false ) ) * ( 1 - rough ) * ( 1 - rough * 0.5 ) * open;
	return c;

}
