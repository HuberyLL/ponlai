// needs: aloft.wgsl, frame.wgsl, airs.wgsl, airslit.wgsl, shadows.wgsl, hides.wgsl, poolsupon.wgsl, liquids.wgsl, facets.wgsl and what that needs, sea.wgsl, shallows.wgsl, foams.wgsl
// Lights the water and all else that runs ( Liquids.ts ): a part of the light is mirrored by its face, the rest goes down, loses its red in every
// metre, meets the ground, and comes back with what the liquid itself has scattered on the way, and with what shines in it. Foam lies on it, or a skin of its own.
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
/** Foam that lies thin lets the water's own light through; over ground just under it, it is greyer. */
fn thinOf( l: Liquid ) -> vec3f { return mix( l.milk, l.skin, 0.7 ); }
fn overOf( l: Liquid ) -> vec3f { return 0.7 * l.skin; }

/**
 * What is seen of a pattern that lies level under the face, `under` metres down, along a way that goes down there: where in it, and how much of it one pixel covers, metres,
 * the mean of along and across.
 */
struct Under { at: vec2f, wide: f32 }
fn underAt( p: vec3f, down: vec3f, under: f32, wide: f32 ) -> Under {

	let c = max( -down.y, 0.12 );
	return Under( p.xz + down.xz / c * under, wide / sqrt( c ) );

}
fn patternAt( u: Under, side: f32, off: vec2f ) -> vec4f { return patternIn( again, u.at / side + off, u.wide / side ); }
/** A net of light that is never the same: two of them go over each other, and what they have in common is seen. */
fn netOf( u: Under, side: f32, time: f32 ) -> f32 {

	let a = patternAt( u, side, vec2f( 0.021, 0.013 ) * time ).b;
	return min( a, patternIn( again, vec2f( -u.at.y, u.at.x ) / ( 0.77 * side ) + vec2f( -0.017, 0.024 ) * time + 0.4, u.wide / ( 0.77 * side ) ).b );

}

/** How a flash runs, from one end of its cell to the other: how far it has strayed where it has come so far, both in cells. */
fn strays( x: f32, one: f32 ) -> f32 { return 0.42 * ( uneven( vec2f( 5.0 * x + one, one ), 41 ) - 0.5 ) + 0.15 * ( uneven( vec2f( 17.0 * x + one, one ), 42 ) - 0.5 ) + 0.05 * ( uneven( vec2f( 59.0 * x, one ), 43 ) - 0.5 ); }
/**
 * Flashes in the water, large and small: each cell of the plane has one now and then, that forks, and goes out at once. x: the flash, y: what is lit round it.
 * A pixel covers the ground from `at` so far `along` the look and so far `across` it: along a flat look that is many times as far, and a line drawn for the width across it would fall between the pixels and be a row of dots.
 */
fn strikesAt( at: vec2f, along: vec2f, across: vec2f ) -> vec2f {

	var sum = vec2f( 0 );
	for ( var k = 0; k < 2; k ++ ) {

		let side = select( 150.0, 64.0, k > 0 );
		let leans = select( vec2f( 1, 0 ), vec2f( 0.6, -0.8 ), k > 0 );
		let q = vec2f( dot( at, leans ), dot( at, vec2f( -leans.y, leans.x ) ) ) / side;
		let c = vec2i( floor( q ) );
		let beat = frame.eye.w * mix( 0.6, 1.1, lot2( c, 51 + k ) ) + 9.0 * lot2( c, 53 + k );
		let now = c + vec2i( i32( floor( beat ) ) * 7, i32( floor( beat ) ) * 13 );
		if ( lot2( now, 55 ) > 0.45 ) { continue; }
		let t = fract( beat );
		let lights = exp( -5.0 * t ) * ( 0.6 + 0.4 * sin( 70 * t ) );
		if ( lights < 0.02 ) { continue; }
		let one = 40.0 * lot2( now, 56 );
		let turn = 6.2831853 * lot2( now, 57 );
		let runs = vec2f( cos( turn ), sin( turn ) );
		let f = q - vec2f( c ) - 0.5;
		let x = dot( f, runs );
		let y = dot( f, vec2f( -runs.y, runs.x ) );
		// ( no nearer to the cell's edge than its light goes )
		let main_ = smoothstep( 0.4, 0.2, abs( x ) );
		let forks = 0.3 * lot2( now, 58 ) - 0.2;
		let fork = smoothstep( 0.0, 0.02, x - forks ) * smoothstep( 0.24, 0.08, x - forks ) * smoothstep( 0.42, 0.3, length( f ) );
		// how far beside it and beside its fork this is, how steep they run here, and so how far a pixel reaches across them
		let runs_ = vec2f( dot( leans, vec2f( runs.x, -runs.y ) ), dot( leans, vec2f( runs.y, runs.x ) ) );
		let long_ = vec2f( dot( along, vec2f( runs_.x, runs_.y ) ), dot( along, vec2f( -runs_.y, runs_.x ) ) );
		let short_ = vec2f( dot( across, vec2f( runs_.x, runs_.y ) ), dot( across, vec2f( -runs_.y, runs_.x ) ) );
		let step_ = max( 0.5 * max( abs( long_.x ), abs( short_.x ) ) / side, 0.003 );
		let lean = select( -0.9, 0.9, lot2( now, 59 ) > 0.5 );
		let strayed = vec2f( strays( x, one ), strays( x, one + 7 ) );
		let steep = ( vec2f( strays( x + step_, one ), strays( x + step_, one + 7 ) ) - strayed ) / step_ * vec2f( 1, 0.5 ) + vec2f( 0, lean );
		let away = abs( vec2f( y - strayed.x, y - strays( forks, one ) - ( x - forks ) * lean - 0.5 * ( strayed.y - strays( forks, one + 7 ) ) ) ) * side;
		let reach = sqrt( ( long_.y - steep * long_.x ) * ( long_.y - steep * long_.x ) + ( short_.y - steep * short_.x ) * ( short_.y - steep * short_.x ) );
		let thick = vec2f( 0.0022, 0.0013 ) * side;
		let drawn_ = max( thick, 0.8 * reach );
		// ( it dazzles: so thin that a pixel is wider it is still more than its share )
		let lines = exp( -away * away / ( drawn_ * drawn_ ) ) * pow( thick / drawn_, vec2f( 0.7 ) ) * vec2f( main_, fork );
		sum += lights * vec2f( lines.x + lines.y, ( exp( -away.x / ( 0.035 * side ) ) * main_ + 0.5 * exp( -away.y / ( 0.025 * side ) ) * fork ) * smoothstep( 0.5, 0.36, max( abs( f.x ), abs( f.y ) ) ) );

	}
	return sum;

}

/** What is seen of `c` through so much air, along a way that lies so in the picture of the sky. */
fn airBefore( c: vec3f, uv: vec2f, way: vec3f, far: f32, sight: vec2f ) -> vec3f {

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
	return hazed;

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
	let sight = straightAt( &frame, way );
	let pool = poolsBefore( sight, far );
	if ( seenPast( cloudsAt( aloft( way ), sight, true ), pool, far, false ) < UNSEEN ) { textureStore( wetted, at.xy, vec4f( pool.seen.rgb, 0 ) ); return; }
	let face = textureLoad( faces, at.xy, 0 );
	let river = face.w >= 1.5;
	let falls = face.w >= 4.5;
	// ( of what falls: how much of it there is )
	let foam = face.w - select( select( 0.0, 2.0, river ), 5.0, falls );
	let liquid = liquidAt( p.xz, river );
	let n = round8( face.xy );
	let turn = woven( vec2f( at.xy ), frame.lens.z );
	let sun = frame.sun.xyz;
	let takes = liquid.takes;
	let fills = liquid.fills;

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
	if ( falls ) {

		// what falls is drops and air: light goes round in it, so that it is white on all sides. ( What shines keeps its own colour where it is thick. )
		let colour = mix( mix( thinOf( liquid ), liquid.milk, liquid.gloss ), liquid.skin, foam * ( 1 - 0.6 * liquid.gloss ) );
		// ( between the strands of water it is darker, for one stands before the other )
		let own_ = colour * mix( mix( 0.25, 0.85, foam ), 1.0, liquid.gloss ) * ( sunny * max( 0.42 + 0.58 * dot( n, sun ), 0.12 ) + mix( above, fromSky( n ), 0.6 ) ) / PI + ( liquid.glow + 0.55 * liquid.veins ) * exp( -( 1 - foam ) * liquid.dims );
		textureStore( wetted, at.xy, vec4f( airBefore( mix( under.rgb, own_, select( 1.0, face.z, depth > 0 ) ), uv, way, far, sight ), 1 ) );
		return;

	}
	// ( light that is on its way down is lost as well as what comes back: about twice the way )
	let gone = exp( -takes * long );
	// ---- what hangs in it is seen through its face, that leans it this way and that
	let down = refract( way, n, 1 / 1.34 );
	let wide = far / frame.lens.y;
	// ( along the look a pixel covers as much more of the level water as the look is flat: what is broad and soft is taken for the mean of both )
	let flat_ = max( -way.y, 0.03 );
	let level_way = normalize( way.xz + vec2f( 1e-5, 0 ) );
	let broad = wide * sqrt( max( -down.y, 0.12 ) / flat_ );
	// what has a skin or veins is thicker in some places than in others, and that drifts. ( Water is not: with pale and dark places in it, it is taken for ice. )
	let veined = any( liquid.veins > vec3f( 0 ) );
	var cloud = 0.5;
	var drifts = vec3f( 1 );
	if ( fills.g < 8 && ( veined || any( liquid.dims > vec3f( 0 ) ) ) ) {

		// ( small ones in large ones that are turned against them, or from high up one would see them repeat )
		let u = underAt( p, down, min( 2.5, 0.8 * long ), max( broad, 0.05 ) );
		let side = max( 24.0, 2.6 * liquid.vein );
		let large = patternIn( again, vec2f( u.at.x * 0.8 - u.at.y * 0.6, u.at.x * 0.6 + u.at.y * 0.8 ) / ( 4.7 * side ) - 0.0011 * frame.eye.w, u.wide / ( 4.7 * side ) ).r;
		cloud = clamp( 0.55 * patternAt( u, side, vec2f( 0.004, -0.003 ) * frame.eye.w ).r + 0.9 * large - 0.22, 0.0, 1.0 );
		// ( where it is thin one sees down into the blue; what has a skin is as thick everywhere )
		if ( all( liquid.dims == vec3f( 0 ) ) ) { drifts = mix( vec3f( 0.75, 0.82, 0.94 ), vec3f( 1.25, 1.18, 1.06 ), cloud ); }

	}
	let own = light * liquid.own * drifts * ( 1 - exp( -fills * long ) );
	var c = select( vec3f( 0 ), textureLoad( lit, spot, 0 ).rgb, ground > 0 ) * gone + own;
	// where a crest stands before the sun its light comes through: what enters at the back of so much water is scattered on, forward most of all
	let crest = p.y - frame.lens.w;
	if ( ! river && crest > 0.05 ) {

		let back_lit = max( dot( level_way, sun.xz ), 0.0 ) * smoothstep( 0.02, 0.3, dot( n.xz, -level_way ) );
		let thick = 2 * crest / max( length( n.xz ) / max( n.y, 0.1 ), 0.25 );
		c += sunny / PI * back_lit * liquid.own * FORWARD * ( 1 - exp( -fills * thick ) ) * exp( -takes * thick );

	}
	// and what shines in it: all of it, as deep as it goes; veins, one under the other; and stars
	var shines = liquid.glow * ( 1 - exp( -fills * long ) ) * ( 0.35 + 1.3 * cloud );
	if ( veined ) {

		let deep_ = min( 1.4, 0.7 * long );
		let side = 2 * liquid.vein;
		var net = netOf( underAt( p, down, deep_, broad ), side, 0.6 * frame.eye.w ) + 0.5 * netOf( underAt( p, down, 2.4 * deep_, broad ), 1.7 * side, 0.4 * frame.eye.w );
		var struck = vec2f( 0 );
		if ( liquid.flickers > 0 ) { struck = strikesAt( underAt( p, down, deep_, wide ).at, level_way * wide / flat_, vec2f( -level_way.y, level_way.x ) * wide ) * liquid.flickers; }
		// ( they lie close in some places and far apart in others, and where they lie close all that is round them is lit )
		let dense = cloud * cloud;
		shines += liquid.veins * ( ( net * ( 0.25 + 1.9 * dense ) + 0.4 * dense * dense ) * ( 1 - 0.85 * liquid.flickers ) + 16 * struck.x + 1.6 * struck.y ) * smoothstep( 0.05, 0.6, long );

	}
	if ( liquid.stars > 0 ) {

		// ( they are as small wherever one stands: from high up only larger ones are left, that lie farther apart )
		let step_ = max( log2( far / 14 ), 0.0 );
		for ( var k = 0; k < 4; k ++ ) {

			let large = exp2( floor( step_ ) + f32( k & 1 ) );
			let counts = select( 1 - fract( step_ ), fract( step_ ), ( k & 1 ) > 0 );
			let deep_ = select( 0.7, 4.5, k > 1 ) * large;
			let star = patternAt( underAt( p, down, deep_, 0.8 * wide ), select( 6.0, 13.0, k > 1 ) * large, vec2f( 0.31 * f32( k >> 1 ) ) ).a;
			shines += liquid.stars * liquids.size.z * select( vec3f( 0.055, 0.075, 0.09 ), vec3f( 0.095, 0.066, 0.028 ), k > 1 ) * star * counts * smoothstep( 0.4, 1.5, long / deep_ );

		}

	}
	c += shines;

	// ---- what the air in it does: water full of bubbles is milky, and sends the light back before it gets down
	var froth = vec4f( 0 );
	if ( far < 900 ) { froth = frothAt( p.xz, far * frame.size.z * 0.5 ); }
	// ( farther off, and on a river, only how much foam there is is known: where it is close it is thick )
	froth = max( froth, vec4f( 0, 0, foam, smoothstep( 0.5, 1.0, foam ) * 0.7 ) );
	let shoal = 1 - smoothstep( 0.08, 0.5, long );
	if ( froth.y > 0 ) { c = mix( c, mix( liquid.milk, overOf( liquid ), shoal ) * light, froth.y ); }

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
	// ( what lies much nearer or farther is other water: but along a flat look the next row of pixels is far off already, and were it left out the water there would mirror the sky alone )
	let apart = front * max( 0.05, 4 / ( frame.lens.y * max( -way.y, 1e-3 ) ) );
	for ( var k = 0; k < 9; k ++ ) {

		let four = vec2i( at.xy / 2 ) + vec2i( k % 3, k / 3 ) - 1;
		if ( any( four < vec2i( 0 ) ) ) { continue; }
		let q = askingIn( vec2u( four ), frame.lens.z );
		if ( any( vec2f( q ) >= frame.size.xy ) ) { continue; }
		let front_there = textureLoad( fronts, q, 0 );
		if ( front_there <= textureLoad( depths, q, 0 ) || abs( front_there - front ) > apart ) { continue; }
		let off = vec2f( q ) - vec2f( at.xy );
		var one = textureLoad( met, four, 0 );
		if ( one.w < 0 ) { one = vec4f( textureLoad( lit, vec2u( one.xy ), 0 ).rgb, 0 ); }
		// ( one alone that met the sun in a piece of gold would be a white block for one picture: what is brighter than white walls in this light counts
		// for less beside the others, and where all are as bright, before a lamp, for as much as ever )
		let counts = exp( -narrow * dot( off, off ) ) / ( 1 + max( one.x, max( one.y, one.z ) ) / max( 2 * max( light.x, max( light.y, light.z ) ), 1e-6 ) );
		stands += counts * one;
		told += counts;

	}
	stands = select( vec4f( 0, 0, 0, 1 ), stands / max( told, 1e-20 ), told > 1e-20 );
	let seen = stands.rgb * sent + sky * stands.w;
	// ( the sun is too small to be met so: how many of them send it to the eye is worked out; its own width counts as roughness )
	let h = normalize( v + sun );
	let o_ = max( dot( v, h ), 0.05 );
	let R = r + 0.003 * froth.w + frame.sun.w * frame.sun.w / ( 2 * o_ );
	let ns = dot( n, sun );
	var glint = vec3f( 0 );
	if ( ns > 0 ) { glint = sunny * fresnel( o_, WATER ) * facets( dot( n, h ), R ) / ( 4 * nv * ( 1 + hidden( nv, R ) + hidden( ns, R ) ) ); }
	let glint_ = min( glint, vec3f( 400.0 ) * lamp_ );
	// ( metal mirrors all, in its own colour )
	if ( liquid.metal > 0 ) {

		// ( and more of that than of the sky's blue, or gold were green under it )
		let met_ = stands.rgb + sky / max( sent, 1e-3 ) * stands.w + glint_ / fresnel( o_, WATER );
		let all_ = liquid.own * mix( met_, vec3f( dot( met_, vec3f( 0.21, 0.72, 0.07 ) ) ), 0.65 );
		c = mix( c * stood + seen + glint_, all_ + shines * stood, liquid.metal );

	} else { c = c * stood + seen + glint_; }

	// ---- foam: thin it lets the water show through its bubbles, thick it is white; one side of it is turned to a low sun; and what tumbles
	// is white with the air in it and has the shine of water all the same
	if ( foam > 0 ) {

		let thin = mix( thinOf( liquid ), overOf( liquid ), shoal );
		let colour = mix( thin, liquid.skin, max( froth.w, froth.z * 0.6 ) );
		let given = ( sunny * max( mix( sun.y, dot( n, sun ), 0.7 ), 0.04 ) + mix( above, fromSky( n ), 0.7 ) ) / PI;
		c = mix( c, colour * given + max( froth.w, liquid.gloss ) * ( seen + glint_ ), foam );
		// ( what shines under it comes through, redder where it is thicker. From afar how much is told is no longer how thick it is, but how much of the pixel lies under it )
		if ( any( liquid.dims > vec3f( 0 ) ) ) {

			let thick = exp( -foam * liquid.dims );
			let share = mix( exp( -0.15 * liquid.dims ), exp( -liquid.dims ), foam );
			c += shines * stood * ( mix( thick, share, smoothstep( 0.1, 0.6, wide / max( liquidStep( p.xz, river, 8 ).w, 0.1 ) ) ) - ( 1 - foam ) );

		}

	}
	// ( no hard edge where the water ends )
	if ( ground > 0 ) { c = mix( textureLoad( lit, at.xy, 0 ).rgb, c, smoothstep( 0.0, 0.03, max( 0.0, p.y - placeOf( &frame, uv, max( depth, 1e-9 ) ).y ) ) ); }

	textureStore( wetted, at.xy, vec4f( airBefore( c, uv, way, far, sight ), 1 ) );

}
