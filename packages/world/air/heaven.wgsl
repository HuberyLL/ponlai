// needs: aloft.wgsl, frame.wgsl, shadows.wgsl, airs.wgsl, poolsupon.wgsl
// Puts the sky behind the picture: the clear air, the clouds, what stands beyond them, rings and the sun's own face where nothing else
// is seen; and before all of it what lies nearer: a cloud, the air of places, the sea of clouds, a rainbow, the glow that a strong light makes in the lens.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 2 ) var fronts: texture_depth_2d;
@group( 0 ) @binding( 3 ) var before: texture_2d<f32>;						// the land and the water, lit
@group( 0 ) @binding( 4 ) var after: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 5 ) var heaven: texture_2d<f32>;						// what stands beyond the air, texel for texel as this picture looks
@group( 0 ) @binding( 6 ) var bolt: texture_2d<f32>;						// the line of a stroke of lightning, the same
@group( 0 ) @binding( 7 ) var flash: texture_2d<f32>;						// and what the clouds make of its light
@group( 0 ) @binding( 8 ) var<storage, read_write> free_out: array<f32, 8>;
@group( 0 ) @binding( 137 ) var depths: texture_depth_2d;						// how deep the picture is without the water
@group( 0 ) @binding( 43 ) var fog: texture_3d<f32>;						// the light in the air before the eye ( fog.wgsl )

/** so far behind a cloud's face two thirds of what stands there are lost in it, m */
const DEEP_IN = 400.0;
/** who stands under smoke looks through it at whatever lies over him farther than this, metres */
const UNDER_SMOKE = 5000.0;
/** over how many metres of height burning ground lights the clouds a third as much */
const HIGH_GLOW = 6000.0;
/** how bright a sun is shown at most whose face is wide, beside its light on what faces it: brighter, all of it would be white */
const GREAT = 9.0;

// The mean light turned once in the clouds within a degree of a place in their picture ( rings.wgsl ).
fn thin_about( uv: vec2f ) -> f32 {

	let texels = vec2f( textureDimensions( front ) );
	let wide = tan( radians( 1.0 ) ) / ( 2.0 * heavens.up.w );
	let turn = TAU * rnd();
	var s = 0.0;
	for ( var k = 0u; k < 16u; k ++ ) {

		let q = uv + wide * sqrt( ( f32( k ) + 0.5 ) / 16.0 ) * cis( turn + f32( k ) * 2.399963 ) * vec2f( texels.y / texels.x, 1.0 );
		s += once( 1.0 - textureSampleLevel( front, smooth_, clamp( q, vec2f( 0.002 ), vec2f( 0.998 ) ), 0.0 ).w ) / 16.0;

	}
	return s;

}
// The rings in the clouds this way, which stand so far off and hide so much.
fn rings( d: vec3f, far: f32, hides: f32, uv: vec2f ) -> vec3f {

	var l = vec3f( 0.0 );
	let off = from_moon( d ) / heavens.moon.w - 1.0;
	if ( heavens.ring.x > 0.0 && off < 1.0 ) { l = heavens.ring.x * moon_ring( off, hides, thin_about( uv ) ); }
	if ( heavens.ring.y > 0.0 ) { l += heavens.ring.y * sunlight( 8000.0 ) * sun_ring( apart( d, V.sun.xyz ), hides * clamp( ( risen( V.eye.xyz + d * far ).z - 6000.0 ) / 1500.0, 0.0, 1.0 ) ); }
	return l * airTo( d, far ).left;

}

/** The sun's own face, so many degrees off its middle. The wider it is shown the more its light is spread, and no more of it is told than lets it keep its colour. */
fn face( off: f32 ) -> vec3f {

	let wide = heavens.right.w;
	if ( wide <= 1.0 ) { return select( vec3f( 0.0 ), SHINES * sunlight( V.eye.z ), off < FACE ); }
	let at = off / ( FACE * wide );
	let edge = 2.0 * heavens.up.w * frame.size.w / radians( FACE * wide );
	return min( SHINES / ( wide * wide ), GREAT ) * ( 0.55 + 0.45 * sqrt( max( 1.0 - at * at, 0.0 ) ) ) * smoothstep( 1.0 + edge, 1.0 - edge, at ) * sunlight( V.eye.z );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.size.xy ) ) { return; }
	state = hash3( vec3u( at.xy, u32( frame.lens.z ) ) ).x;
	let depth = textureLoad( fronts, at.xy, 0 );
	let uv = ( vec2f( at.xy ) + 0.5 ) * frame.size.zw;
	let way = wayOf( &frame, uv );
	let d = aloft( way );
	// ( the clouds' picture stands without this one's shift )
	let q = straightAt( &frame, way );
	let wet = textureLoad( depths, at.xy, 0 ) < depth;
	var clouds = cloudsAt( d, q, wet && d.z < - 2.0 * sqrt( max( V.eye.z, 0.0 ) * BEND ) );
	if ( depth > 0.0 && ! wet ) { clouds = cloudsBefore( q ); }
	// ( a cloud over burning land is full of its smoke, and lit from below by its glow )
	var dims = vec3f( 1 );
	if ( clouds.left < 1.0 && placed_air.size.y > 0.0 ) {

		let there = frame.eye.xz + way.xz * clouds.far;
		let a = airAt( there );
		// ( where the smoke over them is thin they are as any other: a single dark one against a bright sky looks cut out )
		// ( in a storm its own clouds hang so low that they hide the smoke, and are black as they are: no colour is laid on them )
		// ( and who stands under the smoke sees all clouds over him from there, those too that lie beyond it: else a near one is cut out of those behind. Only low over the horizon there is a way out )
		let here = frame.eye.xz + way.xz * min( clouds.far, UNDER_SMOKE );
		let near = airAt( here );
		let under = smoothstep( 0.6, 1.9, 2.0 * max( a.pall.w * a.pall.y, near.pall.w * near.pall.y * smoothstep( 0.12, 0.35, way.y ) ) ) * smoothstep( 1.4, 1.0, placed_air.size.w );
		dims = pastAirBy( a, a.lies.x ).round * mix( 1.0, sqrt( min( daySent( there ), daySent( here ) ) ), under );
		// ( and what of them the sky leaves dark looks down on the burning ground: the lower the more )
		let sky = skyLight( vec3f( 0.0, 1.0, 0.0 ) ).y / PI * ( 1.0 - clouds.left );
		let below = 1.0 - clouds.light.y / max( clouds.light.y + 0.25 * sky, 1e-9 );
		let over = max( frame.eye.y + way.y * clouds.far - a.lies.x, 0.0 );
		clouds.light = clouds.light * dims + ( 1.0 - clouds.left ) * 0.06 * mix( 0.35, 1.0, below ) * exp( - over / HIGH_GLOW ) * under * max( a.glow.rgb, near.glow.rgb );

	}
	var stop = 1e9;
	// what of the place's air lies before all that is laid together here
	var dusty = vec4f( 0, 0, 0, 1 );
	var l = textureLoad( before, at.xy, 0 ).xyz;
	if ( depth > 0.0 ) {

		stop = distance( placeOf( &frame, uv, depth ), frame.eye.xyz );
		dusty = airsBefore( uv, stop );
		if ( clouds.left < 0.97 && clouds.far < stop ) {

			// ( a part of it stands behind the cloud and hides the land alone )
			let first = airsBefore( uv, clouds.far );
			l = airLaid( l, vec4f( dusty.rgb - first.rgb, dusty.a ) / max( first.a, 1e-3 ) );
			dusty = first;

			// ( a mountain that stands in a cloud is lost in it little by little, the further behind the cloud's face it lies. A texel of the clouds' that the land's edge crosses tells of those behind the land: they lie farther than it )
			let within = 1 - exp( - ( stop - clouds.far ) / DEEP_IN );
			let own = select( 1.0, smoothstep( 2.0 * NEAR_SEA, NEAR_SEA, stop ), wet );
			// ( the light of the air before the cloud is in the cloud's picture; of what the land's has already as much is taken back as the cloud hides. And the grey light under a closed
			// sky is in both: it is taken out of the cloud's, or what stands behind rain would be whiter than the sky )
			let air = airTo( d, stop );
			let grey = greyUnder( clouds, 1.0 - air.left, 1.0 );
			let over = max( clouds.light - clouds.left * grey, vec3f( 0.0 ) ) + clouds.left * l + max( clouds.kept - clouds.left, vec3f( 0.0 ) ) * air.light * dims;
			l = mix( l, over, within * own * smoothstep( 0.97, 0.5, clouds.left ) );

		}

	} else {

		// ( before a cloud lies only as much of it as there is up to that )
		dusty = mix( airsBefore( uv, clouds.far ), airsBefore( uv, stop ), clouds.left );
		let level = vec3f( d.xy, max( d.z, 0.0005 ) );
		l = held( d ) * ( clouds.light + clouds.kept * textureSampleLevel( world, smooth_, round_at( level ), 0.0 ).xyz ) + clouds.left * textureLoad( heaven, at.xy, 0 ).xyz + rings( d, clouds.far, 1.0 - clouds.left, q );
		if ( heavens.ring.w > 0.0 ) { l += heavens.ring.w * ( textureSampleLevel( flash, smooth_, q, 0.0 ).xyz + textureLoad( bolt, at.xy, 0 ).xyz ); }
		// ( the rain or snow round the eye stands before the sky as before the land; the clear air's own light the sky has already )
		if ( frame.was.w > 0.0 ) {

			let n = vec2f( textureDimensions( fog ).xy );
			let air = textureSampleLevel( fog, smooth_, vec3f( clamp( uv, 0.5 / n, 1.0 - 0.5 / n ), slice( min( 0.95 * FOG_FAR, rainsFrom( &frame ) / max( way.y, 1e-3 ) ) ) ), 0.0 );
			l = l * air.a + air.xyz * ( 1.0 - air.a );

		}
		if ( heavens.ring.z > 0.0 ) { l += clouds.left * heavens.ring.z * face( apart( d, V.sun.xyz ) ); }

	}
	// ( from high up one sees it through the clouds, and those hide it )
	let pool = poolsBefore( q, stop );
	l = airLaid( l, dusty );
	let shows = mix( 1.0, clouds.left, smoothstep( 1.0, 1.3, pool.far / max( clouds.far, 1.0 ) ) );
	let dusty_pool = airsBefore( uv, pool.far );
	l = l * mix( 1.0, pool.seen.a, shows ) + airLaid( pool.seen.rgb, vec4f( dusty_pool.rgb * ( 1.0 - pool.seen.a ), dusty_pool.a ) ) * shows;
	if ( free[ 1 ] > 0.0 ) { l += heavens.ring.z * placed_air.eye.w * sunlight( V.eye.z ) * free[ 1 ] * astray( apart( d, normalize( vec3f( free[ 2 ], free[ 3 ], free[ 4 ] ) ) ) ); }
	l += bow( V.eye.xyz, d, min( stop, select( 140000.0, clouds.far, rnd() > clouds.left ) ) );
	textureStore( after, at.xy, vec4f( min( l, vec3f( 60000.0 ) ), 1.0 ) );

}

// One of 64 ways spread evenly over a round so many degrees wide to each side.
fn over_round( mid: vec3f, wide: f32, k: u32 ) -> vec3f {

	let over = normalize( vec3f( mid.y, - mid.x, 0.0 ) );
	let q = cis( f32( k ) * 2.399963 );
	return normalize( mid + tan( radians( wide ) ) * sqrt( ( f32( k ) + 0.5 ) / 64.0 ) * ( q.x * over + q.y * cross( over, mid ) ) );

}
/** How much of the great moon and of the sun's face is seen from the eye, past the clouds; the sun past the land and the trees too. And how much of the lamp's light the mist over the eye lets down to it. */
@compute @workgroup_size( 1 ) fn stand_free() {

	var moon = 0.0;
	var sun = vec4f( 0.0 );
	for ( var k = 0u; k < 64u; k ++ ) {

		moon += textureSampleLevel( dome, smooth_, domed( over_round( heavens.moon.xyz, heavens.moon.w, k ) ), 0.0 ).w / 64.0;
		let d = over_round( V.sun.xyz, FACE * heavens.right.w, k );
		if ( meets_sea( V.eye.xyz, d ) > 1e8 ) { sun += textureSampleLevel( dome, smooth_, domed( d ), 0.0 ).w / 64.0 * vec4f( d, 1.0 ); }

	}
	// ( the lamp's own maps tell it, from a hand's breadth all round the eye: so it goes evenly behind a trunk )
	var past = 0.0;
	let side = normalize( cross( frame.sun.xyz, vec3f( 0.0, 1.0, 0.0 ) ) );
	for ( var k = 0; k < 16; k ++ ) { let o = spiral( f32( k ), 16.0, 0.0 ) * 0.2; past += sunPast( frame.eye.xyz + side * o.x + cross( side, frame.sun.xyz ) * o.y, 0u ) / 16.0; }
	free_out[ 0 ] = moon;
	free_out[ 1 ] = sun.w * past;
	free_out[ 2 ] = sun.x;
	free_out[ 3 ] = sun.y;
	free_out[ 4 ] = sun.z;
	// ( the lens opens in the mist; but where what the mist turns aside comes down all the same the mist is bright itself, and it opens half as far )
	let deep = pools_deep( frame.eye.xyz );
	free_out[ 5 ] = select( past_deep( deep ), 1.0 / sqrt( 1.0 + 0.092 * deep ), placed_air.glows.y > 0.0 );

}
