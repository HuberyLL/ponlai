// needs: common.wgsl, volume.wgsl, writes.wgsl, castmap.wgsl, castown.wgsl, lumps.wgsl, power.wgsl, wood.wgsl
// The stems and tendrils of the wood: from each node to the next a piece of a pipe that is nowhere quite round, green and
// smooth where it is young, and with a bark that has split where it is old. The sap's light shows through what is young, and in what has split.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> nodes: array<Node>;
@group( 0 ) @binding( 2 ) var<storage, read> stems: array<Stem>;
@group( 0 ) @binding( 3 ) var<storage, read> powers: array<Power>;
override SIDES: u32 = 10u;

struct Corner {
	@builtin( position ) clip: vec4f,
	@location( 0 ) at: vec3f,
	@location( 1 ) off: vec3f,             // off its middle, one long
	@location( 2 ) goes: vec3f,
	@location( 3 ) skin: vec3f,            // the place on it as if it were straight: across, across, and how far from its foot, metres
	@location( 4 ) state: vec4f,           // how old it is, seconds; how far withered; into the rolled tip; sap, or below 0 soil
	@location( 5 ) @interpolate( flat ) who: vec2u,
	@location( 6 ) @interpolate( flat ) cover: f32,
}
const NOWHERE = Corner( vec4f( 0, 0, 2, 1 ), vec3f( 0 ), vec3f( 0 ), vec3f( 0 ), vec3f( 0 ), vec4f( 0 ), vec2u( 0 ), 0 );

/** How far off its middle its skin is there, over how thick it is: old, it has grown unevenly. */
fn swollen( a: f32, far: f32, own: u32, old: f32 ) -> f32 {

	let lot = 6.28 * chances( vec3u( own, 23, 1 ), 0 );
	return 1 + old * ( 0.13 * sin( 2 * a + 21 * far + lot.x ) + 0.09 * sin( 3 * a - 34 * far + lot.y ) + 0.05 * sin( 5 * a + 57 * far + lot.z ) );

}

fn onPipe( v: u32, k: u32, least: f32 ) -> Corner {

	let one = nodes[ k ];
	let two = nodes[ min( k + 1, arrayLength( &nodes ) - 1 ) ];
	if ( one.stem != two.stem || one.tip > 0.999 || one.gone >= 1 || max( one.wide, two.wide ) <= 0 ) { return NOWHERE; }
	let c = v % 6;
	var n = one;
	if ( c == 2 || c == 4 || c == 5 ) { n = two; }
	let a = 2 * PI * f32( v / 6 + select( 0u, 1u, c == 1 || c == 2 || c == 4 ) ) / f32( SIDES );
	let off = n.off * cos( a ) + cross( n.goes, n.off ) * sin( a );
	// (soil lies round it in clods)
	let old = smoothstep( 0.5, 1.6, n.age / stems[ n.stem ].opens ) * ( 1 - n.tip ) + 1.8 * max( - n.sap, 0 );
	let round = swollen( a, n.far, n.stem, old );
	let wide = max( n.wide, least );
	let steep = ( swollen( a + 0.05, n.far, n.stem, old ) - swollen( a - 0.05, n.far, n.stem, old ) ) * 10;
	let faces = normalize( off - ( cross( n.goes, off ) ) * ( steep / round ) );
	return Corner( vec4f( 0 ), n.at + off * ( wide * round ), faces, n.goes, vec3f( cos( a ) * n.wide, sin( a ) * n.wide, n.far ), vec4f( n.age, n.gone, n.tip, n.sap ), vec2u( n.stem, k ), n.wide / wide );

}

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) k: u32 ) -> Corner {

	// (what is thinner than a pixel is drawn as wide as one, and is there for so much less of it)
	let pixel = length( nodes[ k ].at - eye.at.xyz ) * length( eye.up.xyz ) * 2 / eye.up.w;
	var c = onPipe( v, k, 0.65 * pixel );
	if ( c.cover == 0 ) { return c; }
	let clip = eye.toClip * vec4f( c.at, 1 );
	c.clip = clip + vec4f( eye.jitter.xy * clip.w, 0, 0 );
	return c;

}

@vertex fn sunward( @builtin( vertex_index ) v: u32, @builtin( instance_index ) k: u32 ) -> @builtin( position ) vec4f {

	let c = onPipe( v, k, 0.0 );
	return select( castAt( c.at ), vec4f( 0, 0, 2, 1 ), c.cover == 0 );

}

/** How high the bark stands: long ridges with splits between them. y: how deep in a split it is. */
fn barkAt( q: vec3f ) -> vec2f {

	let a = lumpsAt( vec3f( q.xy * 46, q.z * 4.4 ) );
	let b = lumpsAt( vec3f( q.xy * 120, q.z * 17 ) + 0.37 );
	let split = 1 - smoothstep( 0.02, 0.2, abs( a.x + 0.25 * b.x ) );
	return vec2f( 0.5 * a.y + 0.35 * b.y - 1.1 * split, split );

}

@fragment fn fs( i: Corner ) -> Thing {

	let s = stems[ i.who.x ];
	let e = powers[ s.form ];
	let v = normalize( eye.at.xyz - i.at );
	let lot = chances( vec3u( i.who.x, 29, 1 ), 0 );
	// (down to a third of a pixel it may be drawn too wide: to leave some of it out shows more, as a line of dots)
	if ( i.cover < 0.33 ) {

		let grain = chances( vec3u( vec2u( i.clip.xy ), bitcast<u32>( eye.jitter.x ) ), 0 ).x;
		if ( grain > 3 * i.cover ) { discard; }

	}
	var n = normalize( i.off );
	let goes = normalize( i.goes );
	let round = cross( goes, n );
	let age = i.state.x;
	let gone = i.state.y;
	let old = smoothstep( 0.55, 1.5, age / s.opens + 0.5 * lumpsAt( i.skin * vec3f( 9, 9, 3 ) + lot ).z ) * ( 1 - i.state.z * min( s.rolls, 1 ) ) * smoothstep( 0.0015, 0.004, s.thick );
	let h = 0.0006;
	let bark = barkAt( i.skin );
	let around = vec3f( - i.skin.y, i.skin.x, 0 ) / max( length( i.skin.xy ), 1e-5 );
	let tilt = vec2f( barkAt( i.skin + around * h ).x - bark.x, barkAt( i.skin + vec3f( 0, 0, 4 * h ) ).x - bark.x );
	// (on a root as thick as a wrist, seen from so far that a split is no wider than a pixel, the bark would only be grain)
	let pixel = length( i.at - eye.at.xyz ) * length( eye.up.xyz ) * 2 / eye.up.w;
	let seen = mix( 1.0, smoothstep( 0.007, 0.0015, pixel ), smoothstep( 0.0275, 0.033, s.thick ) );
	n = normalize( n - ( round * tilt.x + goes * ( 0.25 * tilt.y ) ) * ( 0.75 * old * seen ) );
	// it crumbles, once it is dry, from many places at once
	if ( gone > 0.4 ) { if ( 0.5 + 0.6 * lumpsAt( i.skin * vec3f( 30, 30, 14 ) + lot ).w < ( gone - 0.4 ) / 0.6 ) { discard; } }
	let rim = pow( 1 - clamp( dot( n, v ), 0, 1 ), 3 );
	// green: ribbed lengthwise, reddish on one side where the light has been on it, with fine hairs at its rim
	let ribs = 0.5 + 0.5 * sin( atan2( i.skin.y, i.skin.x ) * 6 );
	var green = mix( vec3f( 0.13, 0.21, 0.035 ), vec3f( 0.2, 0.29, 0.06 ), ribs ) + rim * vec3f( 0.16, 0.17, 0.09 );
	green = mix( green, vec3f( 0.25, 0.1, 0.05 ), 0.45 * lot.y * smoothstep( 0.2, 0.8, dot( n, vec3f( 0.3, 0.9, 0.2 ) ) ) );
	// old: a red-brown skin that has torn lengthwise, with pale pores strewn over it
	let pores = smoothstep( 0.42, 0.6, lumpsAt( vec3f( i.skin.xy * 90, i.skin.z * 60 ) + lot.zxy ).y );
	let wood = mix( mix( mix( vec3f( 0.13, 0.06, 0.037 ), vec3f( 0.27, 0.155, 0.095 ), clamp( 0.5 + bark.x, 0, 1 ) ), vec3f( 0.4, 0.31, 0.2 ), 0.7 * pores * seen ), vec3f( 0.03, 0.016, 0.01 ), 0.9 * bark.y * mix( 0.35, 1, seen ) );
	let dry = smoothstep( 0.0, 0.4, gone );
	var front = mix( mix( green, wood, old ), vec3f( 0.3, 0.23, 0.15 ) * ( 0.7 + 0.3 * bark.x ), 0.8 * dry );
	// (a thin shoot lets light through; one as thick as a finger is dark on the side away from it)
	let through = vec3f( 0.22, 0.36, 0.045 ) * ( 0.7 * smoothstep( 0.0065, 0.0024, length( i.skin.xy ) ) * ( 1 - old ) * ( 1 - dry ) );
	let shines = max( i.state.w, 0 ) * mix( 0.5 + 0.9 * i.state.z * i.state.z, 1.7 * bark.y, old );
	let glow = mix( e.cool, e.hot, clamp( 1.6 * i.state.w, 0, 1 ) ) * ( shines * s.sap );
	let crumbs = lumpsAt( i.at * 38 );
	let soil = select( 0.0, smoothstep( 0.2, 0.45, - i.state.w + 0.22 * crumbs.w ), i.state.w < 0 );
	front = mix( front, vec3f( 0.15, 0.1, 0.062 ) * ( 1 + 0.45 * crumbs.x ), soil );
	n = normalize( n + 0.8 * soil * crumbs.xyz );
	let kind = FIRM | ( clamp( u32( 4000 * length( i.skin.xy ) ), 1, 255 ) << 8 ) | select( 0u, LEAF, old < 0.5 );
	return written( Solid( front, mix( 0.42, 0.85, max( max( old, dry ), soil ) ), through * ( 1 - soil ), mix( 0.55, 0.15, max( old, dry ) ), n, normalize( i.off ), kind, 1, glow ) );

}
