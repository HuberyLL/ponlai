// needs: common.wgsl, bodies.wgsl, gloss.wgsl, thing.wgsl
// How a living body answers light. All that comes from round about falls on it as on any other thing; what is its own is how much of that its folds give back, and what it does with
// light from one direction, the sun's or a lamp's.
//
// - Skin: light that entered comes out again a little beside where it went in, the red the farthest: so it runs past the edge of its shade and takes the fine relief only in part. What is
//   thin lets light through. A film of oil and water gives a second, smoother shine.
// - Hair: the light off a fibre, through it and round inside it, and what the fibres hand on to each other ( Marschner et al. 2003, "Light Scattering from Human Hair Fibers", in the short
//   form of Karis 2016, "Physically Based Hair Shading in Unreal" ); how it spreads along the fibre, and its colour, are those of Chiang et al. 2016, "A Practical and Controllable Hair
//   and Fur Model for Production Path Tracing". Fitted to path-traced heads.
// - The eye: the colour lies in a dish behind the cornea, which alone has the gloss.
// - What is worn: jade, shell and petals let light in, and it comes out again round their edges.

/** how far past the edge of its shade the light that entered skin comes out again, and how much of the fine relief that takes, by colour */
const WRAP = vec3f( 0.13, 0.07, 0.035 );
const CRISP = vec3f( 0.25, 0.45, 0.6 );
/** light through the ears and the fingers: as a share of what falls on them, and the colour that is left of it */
const THROUGH_FLESH = 0.5;
const FLESH_LEAVES = vec3f( 1, 0.52, 0.37 );
/** what skin's film turns back straight on */
const FILM_F0 = 0.030;
/** what a hair without its pigment takes a radius */
const BARE = vec3f( 0.00253637, 0.0042156, 0.00828572 );
/** what light from behind a head of hair sends to the eye by the surfaces of more than one fibre, as a share of what one of them mirrors, spread evenly along the fibres: the pale
 * edge of hair against the sun */
const HAIR_EDGE = 0.24;

/** What is a body's own in how a thing is lit from round about ( thing.wgsl ). `rough`: the number that stands for its roughness. */
fn bodied( t: ptr<function, Thing>, rough: f32 ) {

	let kind = ( *t ).kind;
	let words = ( *t ).words;
	if ( ( kind & SKIN ) > 0 ) {

		// What light a fold still gets has come off flesh, more than once: it reddens as it dims, never greys, the more so the lighter the skin ( Jimenez et al. 2016, "Practical Realtime
		// Strategies for Accurate Indirect Occlusion": its fit of the light that bounces within, over the openness ).
		let o = min( ( *t ).round.g, 1 );
		let c = ( *t ).front;
		let back = max( ( ( c * 2.0404 - 0.3324 ) * o + ( c * -4.7951 + 0.6417 ) ) * o + ( c * 2.7552 + 0.6903 ), vec3f( 1 ) );
		( *t ).round *= back;
		// ( the film mirrors the sky as well: one smoother layer over the skin's own; where the body stands in the way it mirrors flesh )
		( *t ).waxy = ( unpack4x8unorm( words.z ).y * FILM_FULL * 0.9 + 1 ) * ( unpack4x8unorm( words.y ).y * 0.8 + 0.2 ) / back;

	} else if ( ( kind & HAIR ) > 0 ) {

		// ( a fibre mirrors a fan of directions about itself, as broad as what a dull surface sees: what it mirrors stands where others have their roughness )
		( *t ).front += rough;
		( *t ).shine.v = normalize( eye.at.xyz - ( *t ).place );

	} else if ( ( kind & WORN ) > 0 ) { ( *t ).shine = glossOf( ( *t ).normal, ( *t ).shine.v, rough, unpack4x8unorm( words.z ).y * GLOSS_FULL / STRAIGHT_ON ); }

}

/** What light keeps on a way of so many radii through such hairs. */
fn insideHair( takes: vec3f, white: f32, radii: f32 ) -> vec3f { return mix( exp( - takes * radii ), exp( - BARE * radii ), white ); }
/** What a fibre in a mass of hair sends back of the light that comes in to it, from inside: a little that it met first, and what the mass hands it. */
fn handedOn( takes: vec3f, white: f32, mass: vec3f ) -> vec3f { return insideHair( takes, white, 2.5 ) * ( mass * 0.8 + 0.065 ); }

/** A fibre's lobe about the mirror's cone, `spread` its variance. It keeps its energy: the more the fibre leans to the light, the narrower it is in the sines, and the brighter. `tilt`:
 * what the scales on the fibre turn the cone by. */
fn lobeAlong( spread: f32, sl: f32, sv: f32, tilt: f32 ) -> f32 {

	let s = sin( tilt );
	let c = cos( tilt );
	let cl = sqrt( max( 1 - sl * sl, 4e-4 ) );
	let cv = sqrt( max( 1 - sv * sv, 4e-4 ) );
	let turned = max( cv * c - sv * s, 0.02 );
	return exp( ( cl * turned - sl * ( sv * c + cv * s ) - 1 ) / spread ) / sqrt( spread * cl * turned * 2 * PI );

}
/** What a fibre among others mirrors of the light at such a cosine: from straight ahead more than its own index of 1.5 has it mirror, for its neighbours' shine comes on top. */
fn hairMirrors( c: f32 ) -> f32 { return pow( clamp( 1 - c, 0, 1 ), 4.6 ) * 0.911 + 0.089; }

/** What a strand sends toward the eye of light from one direction, the cosine included. `near`: from a lamp, of which no strand knows its own share: it takes what a head's strands get on average. */
fn strandSends( s: Strand, n: vec3f, v: vec3f, l: vec3f, near: bool ) -> vec3f {

	const TILT = 0.035;
	let spread = s.lobe * s.lobe;
	let sl = clamp( dot( s.along, l ), -1, 1 );
	let sv = clamp( dot( s.along, v ), -1, 1 );
	let vl = dot( v, l );
	let cd = max( cos( abs( asin( sv ) - asin( sl ) ) * 0.5 ), 0.05 );
	let lp = l - s.along * sl;
	let vp = v - s.along * sv;
	let phi = dot( lp, vp ) / sqrt( dot( lp, lp ) * dot( vp, vp ) + 1e-4 );
	let half = sqrt( clamp( phi * 0.5 + 0.5, 0, 1 ) );
	// off its surface, tilted toward the root by the fibre's scales; with the light behind, once more for what met several fibres ( behind the hair as well as behind the strand: of a
	// strand seen along its length the angle about it says nothing )
	let met = hairMirrors( sqrt( clamp( vl * 0.5 + 0.5, 0, 1 ) ) );
	let level = sqrt( max( ( 1 - sl * sl ) * ( 1 - sv * sv ), 1e-3 ) );
	let behind = 1 - smoothstep( -0.85, 0.15, max( phi, vl ) );
	let off = met * ( lobeAlong( spread, sl, sv, 2 * TILT ) * half * 0.25 + behind * HAIR_EDGE / sqrt( level ) );
	// through it
	let a = 1 / ( 1.19 / cd + cd * 0.36 );
	let h = half * ( a * ( 0.6 - phi * 0.8 ) + 1 );
	let enters = 1 - hairMirrors( cd * sqrt( clamp( 1 - h * h, 0, 1 ) ) );
	let chord = sqrt( clamp( 1 - h * a * h * a, 0, 1 ) ) * 2 / cd;
	let passed = insideHair( s.takes, s.white, chord ) * ( lobeAlong( spread * 0.25, sl, sv, - TILT ) * enters * enters * exp( phi * -3.65 - 3.98 ) );
	// once round inside it
	let f = hairMirrors( cd * 0.5 );
	let returned = insideHair( s.takes, s.white, 3.3 / cd ) * ( lobeAlong( spread * 4, sl, sv, -4 * TILT ) * ( 1 - f ) * ( 1 - f ) * f * exp( phi * 17 - 16.78 ) );
	// What the strands hand on to each other: as a soft body whose light reddens with its depth. A mass of them is lit as it faces the light, a strand alone shows the eye the side
	// that faces it.
	let shares = select( s.shares, vec3f( 0.45, 1, 1 ), near );
	let across = 1 - abs( sl );
	let side = normalize( v - s.along * sv + vec3f( 0, 1e-6, 0 ) );
	let round = clamp( ( dot( side, l ) + 1 ) * 0.25, 0, 1 );
	let tint = pow( clamp( s.mass / max( brightness( s.mass ), 1e-4 ), vec3f( 1e-3 ), vec3f( 8 ) ), vec3f( 1 - shares.y ) );
	let out = normalize( n - s.along * dot( n, s.along ) + vec3f( 0, 1e-6, 0 ) );
	let onMass = clamp( ( dot( out, l ) + 0.05 ) / 1.05, 0, 1 );
	let handed = handedOn( s.takes, s.white, s.mass ) * tint * ( mix( mix( round, across, 0.33 ), onMass, s.among ) / PI );
	return ( passed * select( s.onward, 1.0, near ) + returned ) * shares.y + off * shares.x + handed * shares.z;

}

/** What a body sends to the eye of light from one direction, over what multiplies all of its gloss ( `waxy` ): with that it goes in with the gloss ( thing.wgsl `sent` ). `light`: what falls on a card that
 * faces it; `wide`: how wide the lamp is, at least, as an angle; `near`: it is one that stands near by, of which the body's own shade on itself is not known. */
fn bodySends( t: Thing, toward: vec3f, light: vec3f, wide: f32, near: bool ) -> vec3f {

	if ( ( t.kind & HAIR ) > 0 ) { return light * strandSends( strandOf( t.words ), t.normal, t.shine.v, toward, near ) / t.waxy; }
	let one = unpack4x8unorm( t.words.y ).xy;
	let two = unpack4x8unorm( t.words.z ).xy;
	let c = dot( t.normal, toward );
	let gloss = glossToward( t.shine, toward, max( t.shine.alpha, wide ) ) * t.shine.more;
	let own = select( one.x, 1.0, near );
	let enters = ( 1 - t.shine.taken ) / PI;
	if ( ( t.kind & SKIN ) > 0 ) {

		let whole = dot( smoothOf( t.words ), toward );
		// ( the light that ran past the edge is missing before it: the sum stays )
		let turned = clamp( ( mix( vec3f( whole ), vec3f( c ), CRISP ) + WRAP ) / ( 1 + WRAP ), vec3f( 0 ), vec3f( 1 ) ) / ( 1 + 0.6 * WRAP );
		var film = t.shine;
		let coat = unpack4x8unorm( t.words.w ).x;
		film.eta = ( 1 + sqrt( FILM_F0 ) ) / ( 1 - sqrt( FILM_F0 ) );
		film.alpha = max( coat * coat, wide );
		let shines = gloss + glossToward( film, toward, film.alpha ) * two.y * FILM_FULL;
		// through the ears, the wings of the nose and between the fingers, when the light is behind them
		let past = clamp( 0.5 - 0.5 * dot( t.shine.v, toward ), 0, 1 );
		let through = FLESH_LEAVES * sqrt( t.front ) * ( clamp( 0.4 - 0.6 * whole, 0, 1 ) * past * past * select( two.x, 0.0, near ) * THROUGH_FLESH / PI );
		return light * ( ( t.front * turned * enters + shines ) * own + through ) / t.waxy;

	}
	if ( ( t.kind & EYE ) > 0 ) {

		// ( a little of the light runs round the white as it does in flesh )
		let dish = unfoldedUp( unpack4x8snorm( t.words.z ).xy );
		return light * ( t.front * ( clamp( ( dot( dish, toward ) + 0.12 ) / 1.12, 0, 1 ) * enters * select( one.y, 1.0, near ) ) + gloss * own ) / t.waxy;

	}
	let round = clamp( ( c + 0.6 ) / 1.6, 0, 1 ) * 0.8;
	return light * own * ( t.front * ( mix( max( c, 0 ), mix( round, 0.5, two.x ), one.y ) * enters ) + gloss ) / t.waxy;

}
