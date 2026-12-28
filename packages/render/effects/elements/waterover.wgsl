// needs: what Light.ts `looking` has, curled.wgsl, behind.wgsl, seenpast.wgsl, watermet.wgsl
// Water over the frame: what is seen through it, bent as it goes in and again as it comes out, a little of its red lost on
// the way; what its skin mirrors, which near its edge is what stands right behind it; the sun or the moon in it, both
// mirrored and seen through it; and what the air in it and the foam on it scatter, and a little light of its own if it has any.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> met: array<Met>;
@group( 0 ) @binding( 2 ) var scene: texture_depth_2d;
@group( 0 ) @binding( 8 ) var<storage, read_write> frame: array<vec4f>;
/** What a metre of water takes of the light; w: any number, another for each frame. The second. And of each sort of water the light that it gives where it is thick; w: how much colour it has, less than nothing: as much, and its edges are soft (watermet.wgsl `spreadOf`). */
@group( 0 ) @binding( 9 ) var<uniform> tint: array<vec4f, 34>;
// LAYER: 0: the first water that a ray meets, 1: what lies behind that

/** How much slower light is in water. */
const SLOWS = 1.333;
/** What lies under water is darker, for some of the light that it turns back never leaves the water (Lekner and Dorf, Why Some Things Are Darker When Wet, 1988). */
const WETS = 0.72;
/** But not what stands in it with light all round. */
const STANDS = 1.0;
/** What of the light that comes to it thick water sends back out of itself: it is why the inside of a wave is green. */
const SENDS = vec3f( 0.009, 0.033, 0.035 );

/** How the light lies in thick water, over what it is on the whole: its skin gathers the sun into sheets and lines that go down through it and wander, some so wide, metres. */
const GATHERS = 0.075;
fn gathered( p: vec3f ) -> f32 {

	let across = ( p - mist.toward * ( 0.85 * dot( p, mist.toward ) ) ) / GATHERS;
	let n = curled( across + vec3f( 0.23, 0.31, - 0.17 ) * tint[ 1 ].x );
	return 0.55 + 2.4 * pow( max( 1 - abs( n.x ), 0 ), 6 ) + 0.5 * pow( max( 1 - abs( n.y ), 0 ), 6 );

}

fn pixelOf( p: vec3f ) -> vec2i { return vec2i( spotIn( eye, p ) * vec2f( eye.right.w, eye.up.w ) ); }

/** How far on along a way the picture shows something, metres: `NOWHERE`: nothing that is near. It is followed in the picture, in longer and longer steps. */
const NOWHERE = 14.0;
fn metAlong( p: vec3f, d: vec3f ) -> f32 {

	let size = vec2f( eye.right.w, eye.up.w );
	var far = 0.1;
	var before = 0.04;
	for ( var i = 0; i < 14; i ++ ) {

		let q = p + d * far;
		let st = spotIn( eye, q );
		let deep = dot( q - eye.at.xyz, eye.ahead.xyz );
		if ( deep < 0.1 || any( st <= vec2f( 0 ) ) || any( st >= vec2f( 1 ) ) ) { return NOWHERE; }
		let there = eye.at.w / max( textureLoad( scene, vec2i( st * size ), 0 ), 1e-5 );
		if ( there < deep ) {

			// (what is far before it is no wall in its way: it goes on behind that)
			if ( there > deep - 1.5 * ( far - before ) - 0.1 ) { return mix( before, far, 0.7 ); }

		}
		before = far;
		far *= 1.42;

	}
	return NOWHERE;

}

/** What is seen in the water where something stands in it or lies under it, `deep` metres on along the eye's ray: that thing itself, moved aside as the bent ray `inside` is, as far as it still shows there; beside it stands something else. */
fn seenIn( p: vec3f, d: vec3f, inside: vec3f, deep: f32 ) -> vec3f {

	let size = vec2f( eye.right.w, eye.up.w );
	for ( var k = 0.6; k > 0.1; k -= 0.2 ) {

		let q = p + mix( d, inside, k ) * deep;
		let st = spotIn( eye, q );
		if ( any( st <= vec2f( 0 ) ) || any( st >= vec2f( 1 ) ) ) { continue; }
		let there = eye.at.w / max( textureLoad( scene, vec2i( st * size ), 0 ), 1e-5 );
		if ( abs( there - dot( q - eye.at.xyz, eye.ahead.xyz ) ) < 0.01 + 0.5 * deep ) { return lightBehind( st, 0 ); }

	}
	return lightBehind( spotIn( eye, p + d * deep ), 0 );

}

/** What is seen past the water along a way: what the picture shows there. A way that leads out of the picture comes back into it as if that stood between mirrors, for nobody knows what stands beside it; only one that goes far out sees what the cells round about know. */
fn seenThrough( p: vec3f, d: vec3f, blur: f32 ) -> vec3f {

	let far = metAlong( p, d );
	let q = p + d * far;
	let deep = dot( q - eye.at.xyz, eye.ahead.xyz );
	if ( deep < 0.1 ) { return glimpse( p, d, blur ); }
	let st = spotIn( eye, q );
	let out_ = max( abs( st - 0.5 ) - 0.5, vec2f( 0 ) );
	let lost = smoothstep( 0.35, 1.0, max( out_.x, out_.y ) );
	var light = vec3f( 0 );
	if ( lost < 1 ) { light += ( 1 - lost ) * lightBehind( 1 - abs( 1 - 2 * fract( 0.5 * st ) ), blur * far * 0.5 * eye.up.w / ( length( eye.up.xyz ) * deep ) ); }
	if ( lost > 0 ) { light += lost * glimpse( p, d, blur ); }
	return light;

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = vec2u( u32( eye.right.w ), u32( eye.up.w ) );
	if ( any( id.xy >= size ) ) { return; }
	let k = id.y * size.x + id.x;
	let m = met[ 2 * k + LAYER ];
	if ( m.in_ <= 0 ) { return; }
	let skin = likeOf( m.skin );
	let sort = tint[ 2 + sortOf( m.skin ) ];
	let ray = rayOf( eye, id.xy );
	let d = normalize( ray );
	let behind = length( ray ) * eye.at.w / max( textureLoad( scene, id.xy, 0 ), 1e-5 );
	let p = eye.at.xyz + d * m.in_;
	var n = facesAs( m.faces );
	n = normalize( n - d * max( dot( n, d ) + 0.02, 0 ) );
	let spread = spreadOf( id.xy, LAYER, eye, sort.w < 0 );
	let lies = m.back == LIES;
	let veil = veilBefore( eye, id.xy, m.in_ );
	let near = p + n * 0.02;
	let falls = beamOn( near, u32( tint[ 0 ].w ) );
	let past = max( behind - m.in_, 0.05 );

	// in: bent at the skin, and on to the far side, whose skin is known where this ray's own pixel sees it (Wyman, An Approximate Image-Space Approach for Interactive Refraction, 2005)
	let deep = max( m.out_ - m.in_, 1e-4 );
	let inside = refract( d, n, 1 / SLOWS );
	let q = p + inside * deep;
	let shine = glossOf( n, - d, sqrt( spread ), 0.3 );
	var goes = inside;
	var left = 1.0;
	if ( lies ) { left = mix( WETS, STANDS, smoothstep( 0.006, 0.03, deep ) ); } else {

		let at = pixelOf( q );
		var far = facesAs( m.back );
		if ( all( at >= vec2i( 0 ) ) && all( at < vec2i( size ) ) ) {

			let other = met[ 2 * ( u32( at.y ) * size.x + u32( at.x ) ) + LAYER ];
			if ( other.in_ > 0 && other.back != LIES && abs( other.out_ - distance( q, eye.at.xyz ) ) < 0.6 * deep + 0.02 ) { far = facesAs( other.back ); }

		}
		far = normalize( far - inside * min( dot( far, inside ) - 0.02, 0 ) );
		goes = refract( inside, - far, SLOWS );
		// (where it meets the far side too flat, all of it is turned back in, and leaves somewhere else)
		if ( dot( goes, goes ) < 0.5 ) { goes = reflect( inside, far ); left = 0.92; } else { left = 1 - mirrors( SLOWS, max( dot( goes, far ), 0.02 ) ); }

	}
	let through = left * ( 1 - shine.taken ) * exp( - tint[ 0 ].rgb * abs( sort.w ) * deep );
	let blur = clamp( 0.5 * spread, 0.01, 0.3 );
	var light = vec3f( 0 );
	if ( lies ) { light = seenIn( p, d, inside, deep ) * through; } else { light = seenThrough( q, goes, blur ) * through; }

	// the sun or the moon, seen through it as through a lens: where it throws them toward the eye
	// (at a soft edge it is spread as widely as the edge turns, and what is narrow is no good lens)
	let sharp = max( select( blur, spread, sort.w < 0 ), 0.14 );
	let off = distance( goes, mist.toward );
	let glow = exp( - off * off / ( sharp * sharp ) ) / ( PI * sharp * sharp );
	if ( glow > 1e-3 && ! lies ) { light += falls * through * ( min( glow, 5 ) * select( 1.0, 0.7, sort.w < 0 ) * veil.left ); }

	// what of the light round about it comes back out of it: a little where it is thick, and all where it is full of air
	let ahead = dot( d, mist.toward );
	let about = fallsOn( near, n ) * 0.6 + fallsOn( near, - n ) * 0.4 + falls * ( 0.3 + 0.7 * pow( max( 0.5 + 0.5 * ahead, 0 ), 6 ) );
	// (a film or a thread has no colour at all)
	let thick = select( ( 1 - exp( - 14 * deep ) ) * smoothstep( 0.01, 0.06, deep ), 0.0, lies );
	// (only what is a mass has room for lines of light)
	let lines = mix( 1, gathered( p + inside * ( 0.4 * deep ) ), smoothstep( 0.12, 0.22, deep ) );
	light += about * SENDS * ( lines * abs( sort.w ) * thick * ( 1 - shine.taken ) * veil.left );
	let airy = 1 - exp( - 60 * skin.z * deep );
	light = mix( light, ( about * veil.left + veil.light ) * ( 1 - shine.taken ), airy );

	// what shines in it, more where there is air to be lit by it
	light += sort.rgb * ( ( 0.4 * thick + airy ) * ( 1 - shine.taken ) * veil.left );

	// what it mirrors: near its edge what is right behind it, which the picture shows; else what is round about
	let up = reflect( d, n );
	let onward = smoothstep( 0.5, 0.85, dot( up, d ) );
	var mirrored_ = vec3f( 0 );
	if ( onward > 0 ) { mirrored_ += onward * seenPast( eye, p, up, past, blur ); }
	if ( onward < 1 ) { mirrored_ += ( 1 - onward ) * ( glimpse( p, up, max( spread, 0.05 ) ) * veil.left + veil.light ); }
	light += mirrored_ * shine.taken + falls * ( min( glossToward( shine, mist.toward, spread ), 2.5 ) * veil.left );

	// foam
	if ( skin.x > 0 ) { light = mix( light, ( fallsOn( near, n ) + falls * max( dot( n, mist.toward ), 0.2 ) ) * ( 0.85 * veil.left ) + veil.light, 0.6 * skin.x ); }
	frame[ k ] = vec4f( mix( frame[ k ].rgb, light, skin.y ), frame[ k ].a );

}
