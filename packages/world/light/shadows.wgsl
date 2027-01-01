// needs: aloft.wgsl, frame.wgsl, pools.wgsl
// How much of the lamp's face is seen from a place, the sun's or at night the moon's, called the sun here. The nearer to it has the larger depth.
@group( 0 ) @binding( 97 ) var sunMaps: texture_depth_2d_array;
@group( 0 ) @binding( 98 ) var against: sampler_comparison;

/** which of the squares a place is in, the finest first, as many as there are where in none; and how much of it is the next one's already: towards its edge each goes over into that, so that no line goes over the ground with the eye. */
struct Within { k: u32, next: f32 }
fn squaresThere() -> u32 { return u32( frame.world.z ); }
fn withinAt( at: vec3f, first: u32 ) -> Within {

	let many = squaresThere();
	for ( var k = first; k < many; k ++ ) {

		let p = frame.squares[ k ] * vec4f( at, 1 );
		let off = max( abs( p.x ), abs( p.y ) );
		if ( off < 0.96 && p.z > 0 && p.z < 1 ) { return Within( k, select( smoothstep( 0.7, 0.95, off ), 0.0, k == many - 1 ) ); }

	}
	return Within( many, 0 );

}

/** past the clouds of the sky; and past the sea of clouds too */
fn underSky( at: vec3f ) -> f32 { return through_clouds( placed( at, frame.lens.w ), 0.0 ); }
fn underClouds( at: vec3f ) -> f32 { return underSky( at ) * past_pools( at ); }
/** Both at once: how much of the lamp's light comes straight to a place; and how much of it, on level ground, from all over, turned in what shades it. */
fn underAll( at: vec3f ) -> vec2f {

	let w = placed( at, frame.lens.w );
	let sky = through_clouds( w, 0.0 );
	let deep = pools_deep( at );
	let mist = past_deep( deep );
	let heaped = placed_air.glows.y;
	if ( heaped <= 0.0 ) { return vec2f( sky * mist, 0.0 ); }
	let turned = heaped * max( through_clouds( w, 1.0 ) - sky, 0.0 ) + sky * max( 1.0 / ( 1.0 + 0.092 * deep ) - mist, 0.0 );
	return vec2f( sky * mist, turned * max( frame.sun.y, 0.0 ) );

}

/** one look, for the air */
fn sunThere( at: vec3f, first: u32 ) -> f32 { return sunPast( at, first ) * underClouds( at ); }
fn sunPast( at: vec3f, first: u32 ) -> f32 {

	let w = withinAt( at, first );
	if ( w.k == squaresThere() ) { return 1; }
	let own = lookPast( at, w.k );
	return select( mix( own, lookPast( at, min( w.k + 1, squaresThere() - 1 ) ), w.next ), own, w.next == 0 );

}
fn lookPast( at: vec3f, k: u32 ) -> f32 {

	let p = frame.squares[ k ] * vec4f( at, 1 );
	return textureSampleCompareLevel( sunMaps, against, p.xy * vec2f( 0.5, -0.5 ) + 0.5, k, p.z );

}

/** how many looks find what shades a place, and how many how much of it is in the way */
const FINDS = 16.0;
const LOOKS_PAST = 24.0;
/** but a third or half of them where they all go over the same few texels, as far off they do: 16 in a round two texels wide met each of them twice, 24 in one of a single texel none that 8 do not */
const FINDS_FEW = 8.0;
const LOOKS_FEW = 8.0;
fn spiral( k: f32, n: f32, turn: f32 ) -> vec2f {

	let a = k * 2.39996323 + turn * 6.2831853;
	return sqrt( ( k + 0.5 ) / n ) * vec2f( cos( a ), sin( a ) );

}
/** how each of its looks turns on from the one before it: who goes through them all needs one sine, not one for each */
const TURNS_ON = mat2x2f( -0.73736888, 0.67549029, -0.67549029, -0.73736888 );

/** With an edge as soft as the sun is wide: first how far off what shades it is, then how much of it is in the way ( Fernando 2005 ). */
fn sunAt( at: vec3f, n: vec3f, turn: f32 ) -> f32 { return sunByLand( at, n, turn ) * underClouds( at ); }
fn sunByLand( at: vec3f, n: vec3f, turn: f32 ) -> f32 {

	let w = withinAt( at, 0 );
	if ( w.k == squaresThere() ) { return 1; }
	let own = sunIn( at, n, turn, w.k );
	if ( w.next == 0 ) { return own; }
	return mix( own, sunIn( at, n, turn, w.k + 1 ), w.next );

}
fn sunIn( at: vec3f, n: vec3f, turn: f32, layer: u32 ) -> f32 {

	let reach = frame.reach[ layer ];                // width, depth, one over its texels
	let texel = reach.x * reach.z;
	let slope = clamp( dot( n, frame.sun.xyz ), 0.0, 1.0 );
	let p = frame.squares[ layer ] * vec4f( at + n * texel * ( 0.6 + 1.6 * ( 1 - slope ) ), 1 );
	let uv = p.xy * vec2f( 0.5, -0.5 ) + 0.5;
	let texels = vec2f( textureDimensions( sunMaps ) );
	let deep = p.z + 0.0004 * texel / reach.y;
	// ( what is wide enough to matter: the sun's width at 40 m, but no less than two texels )
	let search = clamp( frame.sun.w * 40 / reach.x, 2 * reach.z, 0.03 );
	let finds = select( FINDS, FINDS_FEW, search < 2.2 * reach.z );
	let begins = vec2f( cos( turn * 6.2831853 ), sin( turn * 6.2831853 ) );
	var sum = 0.0;
	var count = 0.0;
	var way = begins;
	for ( var i = 0.0; i < finds; i += 1 ) {

		let d = textureLoad( sunMaps, vec2i( clamp( uv + way * ( sqrt( ( i + 0.5 ) / finds ) * search ), vec2f( 0 ), vec2f( 0.9999 ) ) * texels ), layer, 0 );
		if ( d > deep ) { sum += d; count += 1; }
		way = TURNS_ON * way;

	}
	if ( count == 0 ) { return 1; }
	let off = ( sum / count - deep ) * reach.y;
	let wide = clamp( frame.sun.w * off / reach.x, 0.9 * reach.z, 0.03 );
	// ( all round stands before it, farther out than the looks go: most of what lies in the shade )
	if ( count == finds && wide <= search ) { return 0; }
	let looks = select( LOOKS_PAST, LOOKS_FEW, wide < 1.2 * reach.z );
	var lit = 0.0;
	way = begins;
	for ( var i = 0.0; i < looks; i += 1 ) {

		lit += textureSampleCompareLevel( sunMaps, against, uv + way * ( sqrt( ( i + 0.5 ) / looks ) * wide ), layer, deep );
		way = TURNS_ON * way;

	}
	return lit / looks;

}
