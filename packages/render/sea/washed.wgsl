// washed.wgsl: ground that the sea runs over, while it stands out of the water: the foam that is left lying on it, the film that still shines on it, and
// the dark of what is damp.
//
// Wet ground is darker than dry for two reasons. What it sends up meets a surface of water from below, which mirrors back all that comes at
// a slant, so that the ground gets several chances to take it (Lekner and Dorf 1988). And light that falls in among grains with water between
// them is turned aside less at each, so that it goes deeper and more of it stays (Twomey, Bohren and Mergenthaler 1986). Both hold for damp
// ground as for ground under deep water; so one colour does for all, the dry one, and where a wash ends in nothing there is no edge.
// A shader that uses it binds what froth.wgsl, sunlit.wgsl, heavens.wgsl and lit.wgsl ask for, the picture of wet.wgsl as `wet`, and its own numbers as `V`.
//!use froth.wgsl
//!use heavens.wgsl
//!use lit.wgsl
//!use sunlit.wgsl

struct Washed {
	over: vec4f,			// the colour of thin foam on ground; the depth at which the water carries the foam and the ground has none any more
	white: vec4f,			// and of foam that lies thick; how far the damp creeps on through the ground, metres
	uneven: f32,			// how blotched its edge is then
	shown: f32,				// 0: without the foam
	sun: f32,				// half the width of the sun's disc, as a slope
	damp: f32,				// how damp all the ground is anyway: after rain, or where the tide has just gone out
};

// How much of a film shines on the ground there, and how damp it is. Water creeps on through sand, so the dark ends in blotches and not at the line of
// the last wave.
fn wet_at( x: vec2f, wide: f32 ) -> vec2f {

	let q = T.field[ 0 ];
	let side = q.z * T.n;
	let p = ( x - q.xy ) / side;
	if ( T.fields == 0u || any( p < vec2f( 0.0 ) ) || any( p > vec2f( 1.0 ) ) ) { return vec2f( 0.0, V.damp ); }

	let own = textureSampleLevel( wet, smooth_round, p, clamp( log2( max( wide / q.z, 1e-3 ) ), 0.0, T.levels - 1.0 ) ).xy;
	if ( V.white.w <= 0.0 ) { return max( own, vec2f( 0.0, V.damp ) ); }

	// (a cubic spline over cells of this size is as soft as the creeping is far)
	let level = clamp( log2( V.white.w / q.z / 0.58 ), 0.0, T.levels - 1.0 );
	let l = i32( level );
	let damp = mix( wet_spline( p, l ), wet_spline( p, min( l + 1, i32( T.levels ) - 1 ) ), fract( level ) );
	let y = x / 1.6;
	let blots = noise2( y, 64u ) + 0.6 * noise2( 2.0 * y + 23.1, 65u ) + 0.36 * noise2( 4.0 * y - 11.7, 66u ) + 0.216 * noise2( 8.0 * y + 5.3, 67u );
	return vec2f( own.x, max( smoothstep( 0.0, 1.0, damp + V.uneven * blots ), V.damp ) );

}

fn wet_spline( p: vec2f, level: i32 ) -> f32 {

	let n = vec2i( textureDimensions( wet, level ) );
	let y = p * vec2f( n ) - 0.5;
	let i = vec2i( floor( y ) );
	let a = spline( y.x - floor( y.x ) );
	let b = spline( y.y - floor( y.y ) );
	var sum = 0.0;
	for ( var v = 0; v < 4; v ++ ) { for ( var u = 0; u < 4; u ++ ) { sum += a[ u ] * b[ v ] * textureLoad( wet, clamp( i + vec2i( u - 1, v - 1 ), vec2i( 0 ), n - 1 ), level ).y; } }
	return sum;

}

// The colour of ground whose pores are full of water, by its dry one. pores: how many times less a grain turns light aside in water than in
// air: 2 for sand, 1.35 for rock, which has few of them. (Kubelka and Munk's law for a thick layer.)
fn soaked( colour: vec3f, pores: f32 ) -> vec3f {

	let k = pores * ( 1.0 - colour ) * ( 1.0 - colour ) / max( 2.0 * colour, vec3f( 1e-4 ) );
	return 1.0 / ( 1.0 + k + sqrt( k * ( k + 2.0 ) ) );

}

// What the eye gets of ground of this dry colour, in the water or out of it. n: the way it looks; v: towards the eye; sunny: the share of the sun that
// reaches it; around: the light that it gets from everywhere else; open: how much of the sky it sees; wide: the breadth of a pixel there. through: the eye sees
// it through the water's surface; what it sees with nothing between stands out of the water, even where the picture of that is too coarse to say so.
fn washed( p: vec3f, n: vec3f, v: vec3f, colour: vec3f, pores: f32, sunny: f32, around: vec3f, open: f32, wide: f32, through: bool ) -> vec3f {

	let s = W.toward.xyz;
	let o = max( dot( n, v ), 1e-3 );
	let i = max( dot( n, s ), 0.0 );
	let mist = veiled( p, n );
	let sun = W.sunlight.rgb * ( sunny * i * mist.x + mist.y );
	let there = water_there( p.xy );
	let under = there.x - p.z;
	let flat = smoothstep( 0.15, 0.45, n.z );		// a picture laid from above is drawn out into stripes down a steep face, where neither foam nor a film stays anyway
	let wetted = soaked( colour, pores );
	let returned = depths_at( 0.0, 1 );
	let damp = wetted / ( WATER * WATER ) / ( 1.0 - wetted * returned );
	var light = vec3f( 0.0 );

	if ( through && under > 0.0 ) {

		light = sunlit( under, n, wetted, sun_on_ground( p.xy, n, under ), around / from_sky( vec3f( 0.0, 0.0, 1.0 ) ) );

		// What runs down a steep face is no sea that stands over it but a film along it: its light comes in from all that the face looks at.
		let filmy = smoothstep( 0.2, 0.6, there.y ) * ( 1.0 - smoothstep( 0.03, 0.15, under / sqrt( 1.0 + there.y * there.y ) ) );
		if ( filmy > 0.0 ) { light = mix( light, damp / PI * ( ( 1.0 - fresnel( i, WATER ) ) * sun + ( 1.0 - returned ) * WATER * WATER * around ), filmy ); }

	} else {

		let left = wet_at( p.xy, 0.5 * wide );
		let film = left.x * flat;
		// (what the wet grains mirror, each its own way, makes up for the light that this keeps out)
		light = mix( colour, damp, select( left.y, 1.0, under > 0.0 ) ) / PI * ( sun + around );

		if ( film > 0.0 ) {

			// The thinner the film, the more of the grains stand out of it.
			let a = pow( mix( 0.45, 0.12, film ), 2.0 );
			let r = a * a;
			let m = normalize( v + s );
			let c = max( dot( v, m ), 0.05 );
			let R = r + V.sun * V.sun / ( 2.0 * c );
			light = mix( light, mix( around / PI, sky_at( reflect( - v, n ), 12.0 * r + 1e-4 ), open ), film * fresnel( o, WATER ) );
			if ( i > 0.0 ) { light += film * sunny * mist.x * W.sunlight.rgb * fresnel( c, WATER ) * facets( dot( n, m ), R ) / ( 4.0 * o * ( 1.0 + hidden( o, R ) + hidden( i, R ) ) ); }

		}

	}

	let foam = froth_at( p.xy, 0.5 * wide );
	let lies = V.shown * foam.x * flat * clamp( 1.0 - under / V.over.w, 0.0, 1.0 );
	return mix( light, mix( V.over.rgb, V.white.rgb, foam.w ) / PI * ( sun + around ), lies );

}
