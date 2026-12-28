// needs: person.wgsl, render/light/bodies.wgsl, what the host makes of a pixel ( `bodyTells` )
// The eyes: one pair of balls for everybody, set in each head from its numbers.
//
// The balls lie still in the head, and their points hold what the lids, the lashes, the brow and the nose leave them of the light: the lashes over an open eye take as much of a high sun as the
// lid does, and an eye without their shade stares. The iris and the cornea, a second, smaller dome that stands out of the ball, move over it with the gaze. Nothing is painted on it: the pixel
// bends the line of sight where it enters the cornea and follows it to the iris, a dished ring behind it, so the iris lies deep in the eye and moves as one looks round it. The film of
// tears is the ball's own shine, as smooth as water. Toward the nose the white passes into the wet flesh that fills the corner; the small round piece that stands out of it there is among what
// is worn, and lit as the ball beneath.
@group( 0 ) @binding( 10 ) var repeating: sampler;
@group( 0 ) @binding( 12 ) var softTile: texture_2d<f32>;

/** the ball's radius is 1: the edge the cornea rises from, how far before the ball's middle its own middle lies, how large it is, and how far behind that edge the plane of the iris lies */
const LIMB = 0.50;
const DOME_AT = 0.44876667;
const DOME = 0.65123333;
const BEHIND = 0.071;
/** how far ( radians ) round the lashes' edge their shade grows to its full depth */
const FAN = 0.12;
/** how far ( radians ) behind the lid's edge the light may stand before its glint is gone */
const GLINT = 0.55;
/** how far ( radians ) round its middle the flesh in an eye's corner is all flesh, and where the white begins */
const CORNER = vec2f( 0.13, 0.25 );
const EYE_ROUGH = 0.10;

struct EyePoint {
	@location( 0 ) out: vec3f,
	@location( 1 ) side: f32,
	@location( 2 ) stands0: vec4f,
	@location( 3 ) stands1: vec4f,
	@location( 4 ) stands2: vec4f,
	@location( 5 ) stands3: vec4f,
	@location( 6 ) fan0: vec4f,
	@location( 7 ) fan1: vec4f,
	@location( 8 ) open: vec4f,
}
struct EyePixel {
	@builtin( position ) clip: vec4f,
	@location( 0 ) on_: vec3f,           // the place on the ball and the way to the eye that looks at it, both in the eye's own axes: z where it looks, y up
	@location( 1 ) from_: vec3f,
	@location( 2 ) x: vec3f,             // those axes in the world
	@location( 3 ) y: vec3f,
	@location( 4 ) z: vec3f,
	@location( 5 ) past: vec4f,          // the light over the lids and over the lashes, what comes through the hair, and how open it lies
	@location( 6 ) moved: vec3f,
	@location( 7 ) corner: f32,
	@location( 8 ) @interpolate( flat ) who: u32,
}

@vertex fn vs_eyes( p: EyePoint, @builtin( instance_index ) i: u32 ) -> EyePixel {

	var o: EyePixel;
	let second = p.side > 0.5;
	let ball = select( persons[ i ].eye0, persons[ i ].eye1, second );
	let look = select( persons[ i ].look0, persons[ i ].look1, second );
	let corner = select( persons[ i ].corner0, persons[ i ].corner1, second );
	let top = persons[ i ].top.xyz;
	let face = persons[ i ].face.xyz;
	// a point's direction from the ball's middle, and how far the ball or the cornea lies that way, by where the eye looks
	let across = normalize( cross( top, face ) );
	let out = across * p.out.x + cross( face, across ) * p.out.y + face * p.out.z;
	let along_ = dot( out, look.xyz );
	let dome = along_ * DOME_AT + sqrt( max( DOME * DOME - DOME_AT * DOME_AT * ( 1 - along_ * along_ ), 0 ) );
	let far = max( dome, 1 );
	let place = ball.xyz + out * ( far * ball.w );
	const HEAD_ALONE = vec4f( 1, 0, 0, 0 );
	let head = vec4u( u32( sees.chain.x ), 0, 0, 0 );
	let held = mixedOf( persons[ i ].bones.x, head, HEAD_ALONE );
	let stands = standsOf( i );
	let at = carried( stands, carried( held, place ) );
	o.moved = at - carried( stoodOf( i ), carried( mixedOf( persons[ i ].bones.y, head, HEAD_ALONE ), place ) );
	o.clip = clipOf( at );
	let x = normalize( cross( top, look.xyz ) );
	let y = cross( look.xyz, x );
	o.x = turnedWith( stands, turnedWith( held, x ) );
	o.y = turnedWith( stands, turnedWith( held, y ) );
	o.z = turnedWith( stands, turnedWith( held, look.xyz ) );
	o.on_ = vec3f( dot( out, x ), dot( out, y ), along_ ) * far;
	o.from_ = - vec3f( dot( at, o.x ), dot( at, o.y ), dot( at, o.z ) );
	let l = turnedFrom( held, lampFor( i ) );
	o.past = vec4f( heightOverBody( array<vec4f, 4>( p.stands0, p.stands1, p.stands2, p.stands3 ), 4, out, l ), heightOverBody( array<vec4f, 4>( p.fan0, p.fan1, vec4f( 0 ), vec4f( 0 ) ), 2, out, l ),
		throughHair( i, place, l, 0.01, 0 ), p.open.x );
	o.corner = dot( out, corner.xyz );
	o.who = i;
	return o;

}

/** The iris's fibres: noise laid round the pupil, read at the level its pixels ask for, which the seam behind the ball must not see. */
fn fibresAt( round_: f32, u: f32, times: f32, along_: f32, shift: f32, pixel: f32 ) -> f32 {

	return textureSampleLevel( softTile, repeating, vec2f( round_ * times, u * along_ + shift ), clamp( log2( pixel * times * 512 / ( FULL_TURN * 0.3 ) ), 0, 9 ) ).b;

}

@fragment fn fs_eyes( i: EyePixel ) -> Told {

	let face = persons[ i.who ].face;
	let iris = persons[ i.who ].iris;
	let core = persons[ i.who ].core;
	let top = persons[ i.who ].top;
	let p = i.on_;
	let V = normalize( i.from_ );
	let across = length( p.xy );
	let cornea = 1 - smoothstep( LIMB - 0.05, LIMB + 0.03, across );
	let N = normalize( mix( normalize( p ), normalize( p - vec3f( 0, 0, DOME_AT ) ), cornea ) );
	// --- to the iris
	let limb = face.w;
	let T = refract( - V, N, 1 / 1.376 );
	let h = p.xy + T.xy * ( ( p.z - ( sqrt( 1 - limb * limb ) - BEHIND ) ) / max( - T.z, 0.05 ) );
	let u = length( h ) / limb;
	let round_ = atan2( h.y, h.x ) / FULL_TURN;
	let pixel = max( length( fwidth( h ) ), 1e-6 );
	let f1 = fibresAt( round_, u, 2, 0.05, core.w * 0.137, pixel );
	let f2 = fibresAt( round_, u, 6, 0.08, core.w * 0.137 + 0.31, pixel );
	let edge = u + ( f1 - 0.5 ) * 0.30;
	var c = mix( core.rgb, iris.rgb, ramp( 0.36, 0.62, edge ) );
	c *= mix( 0.28, 1.85, ramp( 0.2, 0.85, f1 * 0.55 + f2 * 0.75 - 0.15 ) );
	c = mix( c, vec3f( 0.018, 0.013, 0.010 ), smoothstep( 0.70, 1.0, u ) * 0.93 );
	c = mix( c, vec3f( 0.05, 0.025, 0.010 ), ( 1 - smoothstep( 0.30, 0.40, edge ) ) * 0.35 );
	c = mix( c, vec3f( 0.0015 ), 1 - smoothstep( iris.w - 0.025, iris.w + 0.035, u ) );
	// --- the white: redder toward its corners, with fine veins, darker where it goes under the iris
	let cloud = textureSample( softTile, repeating, p.xy * ( 5.5 / 20 ) + core.w * 0.071 ).b;
	let vein = 1 - smoothstep( 0, 0.022, abs( cloud - 0.5 ) );
	var s = mix( persons[ i.who ].sclera.rgb, vec3f( 0.44, 0.25, 0.19 ), smoothstep( 0.58, 0.95, across ) * 0.75 );
	s = mix( s, vec3f( 0.42, 0.12, 0.09 ), vein * mix( 0.10, 0.45, ramp( 0.52, 0.85, across ) ) );
	s = mix( s, vec3f( 0.16, 0.12, 0.10 ), ( 1 - smoothstep( limb - 0.02, limb + 0.10, across ) ) * 0.55 );
	let within = 1 - smoothstep( limb - 0.025, limb + 0.012, across );
	// ( the angle to the corner's middle, as its chord )
	s = mix( s, persons[ i.who ].flesh.rgb, 1 - smoothstep( CORNER.x, CORNER.y, sqrt( max( ( 1 - i.corner ) * 2, 0 ) ) ) );
	c = mix( s, c, within );
	// the sky it mirrors ends at the lashes and the brow
	let high = smoothstep( top.w - 0.36, top.w + 0.03, p.y + abs( p.x ) * 0.16 );
	let seen_ = ( 1 - smoothstep( 0.25, 0.75, reflect( - V, N ).y ) ) * ( 1 - high );
	// --- how the sun reaches it: past the lids, the brow and the nose; through the lashes; through the hair
	let lets = persons[ i.who ].look0.w;
	let shade = pastBody( i.past.x ) * mix( lets, 1, smoothstep( - FAN, FAN, i.past.y ) ) * i.past.z;
	// ( an eye without the sun's glint is dead: the lid's edge takes it later than it takes the light )
	let glint = smoothstep( - GLINT, -0.2, i.past.x ) * i.past.z;
	let dish = normalize( mix( N, normalize( vec3f( h * -1.15, 1 ) ), within ) );
	let axes = mat3x3f( normalize( i.x ), normalize( i.y ), normalize( i.z ) );
	let n = normalize( axes * N );
	return bodyTells( c, EYE_ROUGH, n, n, i.past.w * mix( 0.35, 1, seen_ ), i.moved, sees.whats.y, eyeWords( glint, shade, normalize( axes * dish ) ) );

}
