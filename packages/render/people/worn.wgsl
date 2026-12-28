// needs: person.wgsl, render/light/bodies.wgsl, what the host makes of a pixel ( `bodyTells` ) and of the weather ( `wetAt` )
// What people wear: cloth of bast thread with figures woven in, twisted cords, jade, shell, bone and wood, flowers, and the flesh in the corners of the eyes, which is as small a thing as
// they are.
//
// One shader draws them all; each point says of what kind its thing is and by what dyes. The cloth's threads and its figures are tiles laid by the place on the cloth, so they fade evenly with
// distance; the cloth is one layer seen from both sides, its inner side darker by what it lies against.
@group( 0 ) @binding( 10 ) var repeating: sampler;
@group( 0 ) @binding( 12 ) var softTile: texture_2d<f32>;
@group( 0 ) @binding( 13 ) var weaveTile: texture_2d<f32>;
@group( 0 ) @binding( 14 ) var figureTiles: texture_2d_array<f32>;

/** the kinds of things ( Rows.ts ), and two of the cloths' figures: waves, which have lines along both edges, and a border, which is woven once, along the hem */
const KINDS = 8.0;
const CLOTH = 0.0;
const CORD = 1.0;
const JADE = 2.0;
const SHELL = 3.0;
const BONE = 4.0;
const WOOD = 5.0;
const WET_FLESH = 6.0;
const PETAL = 7.0;
const WAVES = 3.0;
const BORDER = 5.0;
/** how broad the weave's tile is, metres: its threads times the way between two */
const WEAVE_WIDE = 0.0736;
/** how far over the hips and legs what hangs stays at least, by the third of its numbers `open`, metres: some of it lies a little under what LowerBody.ts holds of them, and 0 is for what does not hang */
const LOW = 0.0255;
const LOWEST = -0.0051;

struct WornPoint {
	@location( 0 ) position: vec3f,
	@location( 1 ) normal: vec4f,
	@location( 2 ) dye: vec4f,
	@location( 3 ) second: vec4f,
	@location( 4 ) stands0: vec4f,
	@location( 5 ) stands1: vec4f,
	@location( 6 ) open: vec4f,
	@location( 7 ) place: vec3f,
	@location( 8 ) figure: vec2f,
	@location( 9 ) holds: vec4u,
	@location( 10 ) below: vec4u,
	@location( 11 ) over: vec4f,
}
struct WornPixel {
	@builtin( position ) clip: vec4f,
	@location( 0 ) dye: vec4f,
	@location( 1 ) second: vec4f,
	@location( 2 ) place: vec3f,
	@location( 3 ) figure: vec2f,
	@location( 4 ) light: vec4f,         // over the body, through the hair, and how open either side lies
	@location( 5 ) n: vec3f,
	@location( 6 ) at: vec3f,
	@location( 7 ) moved: vec3f,
}

/** Where a point is by the bones that begin at a row. */
fn wornAt( p: WornPoint, i: u32, first: f32, held: Rows ) -> vec3f {

	// ( cloth that hangs goes with knots of its own, between which it would pass through a knee )
	var at = keptOver( carried( held, p.position ), p.position, heldBy( first, p.below ), p.over );
	if ( p.open.z > 0 ) { at = offBody( i, first, at, p.over.xyz, p.open.z * LOW + LOWEST ); }
	return at;

}
/** how much of a thing's light comes out on every side */
fn clearOf( kind: f32 ) -> f32 { return select( select( 0.0, 0.5, abs( kind - PETAL ) <= 0.5 ), 1.0, abs( kind - JADE ) <= 0.5 || abs( kind - SHELL ) <= 0.5 ); }

@vertex fn vs_worn( p: WornPoint, @builtin( instance_index ) i: u32 ) -> WornPixel {

	var o: WornPixel;
	let row = persons[ i ].bones;
	let held = heldBy( row.x, p.holds );
	let stands = standsOf( i );
	let here = wornAt( p, i, row.x, held );
	o.at = carried( stands, here );
	o.moved = o.at - carried( stoodOf( i ), wornAt( p, i, row.y, heldBy( row.y, p.holds ) ) );
	o.clip = clipOf( o.at );
	let n = p.normal.xyz;
	o.n = turnedWith( stands, turnedWith( held, n ) );
	let lamp = lampFor( i );
	let l = turnedFrom( held, lamp );
	// ( light that comes through a thing from behind has to pass what stands there: the head, of which the hair's cloud knows; its own heights are those over the side it looks to )
	let clear = clearOf( p.dye.w * KINDS );
	let behind = clamp( dot( l, n ) * -5 + 0.5, 0, 1 ) * clear;
	let past = min( heightOverBody( array<vec4f, 4>( p.stands0, p.stands1, vec4f( 0 ), vec4f( 0 ) ), 2, n, l ), pastHeadNow( i, here, lamp, 15 ) );
	o.light = vec4f( mix( past, 1, behind ), throughHair( i, p.position, l, 0.012, clear ), p.open.xy );
	o.dye = p.dye;
	o.second = p.second;
	o.place = p.place;
	o.figure = p.figure;
	return o;

}
@vertex fn vs_worn_cast( p: WornPoint, @builtin( instance_index ) i: u32 ) -> @builtin( position ) vec4f {

	let first = persons[ i ].bones.x;
	return clipOf( carried( standsOf( i ), wornAt( p, i, first, heldBy( first, p.holds ) ) ) );

}

@fragment fn fs_worn( i: WornPixel, @builtin( front_facing ) outside: bool ) -> Told {

	let kind = i.dye.w * KINDS;
	let pattern = i.second.w * KINDS;
	let first = i.dye.rgb * i.dye.rgb;
	let other = i.second.rgb * i.second.rgb;
	let place = i.place;
	let lay = i.figure.x - i.figure.y;
	let smooth_ = normalize( i.n );
	let ways = gradientsOf( smooth_, dpdx( i.at ), dpdy( i.at ), dpdx( place.xy ), dpdy( place.xy ) );
	let weave = textureSample( weaveTile, repeating, place.xy / WEAVE_WIDE );
	let large = textureSample( softTile, repeating, place.xy * 0.55 + 0.21 );
	let woven_ = textureSample( figureTiles, repeating, i.figure, u32( pattern + 0.5 ) ).r;
	let hair = textureSample( softTile, repeating, place.xy * 14 ).a;
	let inside = textureSample( softTile, repeating, place.xy * 0.05 + place.z * 0.031 );
	let grain = textureSample( softTile, repeating, place.xy * 0.21 + place.z * 0.37 );
	var c: vec3f;
	var rough: f32;
	var f0 = 0.022;
	var push = vec3f( 0 );
	var lost = 0.0;
	var milky = 1.0;
	if ( kind < CLOTH + 0.5 ) {

		let lines = ( 1 - smoothstep( 0.0011, 0.0017, abs( place.z ) ) ) * step( abs( pattern - WAVES ), 0.5 );
		let figured = max( woven_ * ( 1 - step( 1, i.figure.y ) * step( abs( pattern - BORDER ), 0.5 ) ), lines );
		c = mix( first, other, figured ) * ( weave.b * 1.3 ) * mix( vec3f( 0.93, 0.91, 0.87 ), vec3f( 1.07, 1.09, 1.13 ), ramp( 0.3, 0.7, large.b ) );
		let slope = ( weave.rg - 0.5 ) * 2;
		push = ways.x * slope.x + ways.y * slope.y;
		lost = max( weave.a - dot( weave.rg - 0.5, weave.rg - 0.5 ) * 4, 0 ) * 0.5;
		rough = 0.86;
		milky = 0;

	} else if ( kind < CORD + 0.5 ) {

		// strands laid round each other, dark where they meet
		let s = sin( lay * FULL_TURN / 2 );
		c = first * ( mix( 0.42, 1.18, smoothstep( 0, 0.75, abs( s ) ) ) * mix( 0.78, 1.22, ramp( 0.25, 0.75, hair ) ) );
		let swell = cos( lay * FULL_TURN / 2 ) * sign( s ) * 0.75;
		push = ways.x * ( swell * 0.8 ) - ways.y * ( swell * 0.6 );
		rough = 0.62;
		milky = 0;

	} else if ( kind < JADE + 0.5 ) {

		// ( jade, shell, bone, wood: what grew in them, by their own place, cm )
		c = mix( mix( vec3f( 0.40, 0.54, 0.40 ), vec3f( 0.70, 0.74, 0.61 ), ramp( 0.35, 0.68, inside.b ) ), vec3f( 0.30, 0.17, 0.07 ), ramp( 0.60, 0.74, grain.b ) * 0.5 );
		rough = 0.20;
		f0 = 0.056;

	} else if ( kind < SHELL + 0.5 ) {

		let rings = sin( place.x * 46 + grain.b * 9 );
		c = mix( vec3f( 0.60, 0.47, 0.35 ), vec3f( 0.30, 0.135, 0.070 ), ramp( -0.2, 1, rings ) * ramp( 0.35, 0.65, grain.b ) * 0.75 );
		rough = 0.26;
		f0 = 0.042;

	} else if ( kind < BONE + 0.5 ) {

		c = mix( mix( vec3f( 0.60, 0.48, 0.32 ), vec3f( 0.25, 0.135, 0.060 ), ramp( 0.42, 0.66, grain.b ) ), vec3f( 0.16, 0.080, 0.036 ), ramp( 0.55, 0.75, grain.a ) * 0.6 );
		rough = 0.42;
		f0 = 0.042;

	} else if ( kind < WOOD + 0.5 ) {

		c = vec3f( 0.075, 0.034, 0.016 ) * mix( 0.7, 1.4, grain.a );
		rough = 0.40;
		f0 = 0.042;
		milky = 0;

	} else if ( kind < WET_FLESH + 0.5 ) {

		c = first;
		rough = 0.22;
		f0 = 0.042;

	} else {

		// a flower: of one dye at its foot and of the other at its edge, as its threads are at their tips
		c = mix( other, first, smoothstep( 0.03, 0.4, place.x ) );
		rough = 0.48;

	}
	// ( what is spun drinks the rain and darkens, stone and shell only shine )
	let rained = wetAt( i.at, smooth_, i.clip.xy );
	c *= 1 - 0.45 * rained.x * step( kind, CORD + 0.5 );
	rough = mix( rough, select( 0.14, 0.42, kind < CORD + 0.5 ), rained.y * 0.8 );
	// --- how the light reaches it: the side that looks at the eye, and what it lies against ( its points were asked what stands before their outer side: the inner one lies in the shade of it )
	let side = select( -1.0, 1.0, outside );
	let own = pastBody( i.light.x ) * i.light.y * select( i.light.w * i.light.w, 1.0, outside );
	return bodyTells( c, pow( min( pow( rough, 4 ) + lost, 1 ), 0.25 ), normalize( smooth_ - push ) * side, smooth_ * side, select( i.light.w, i.light.z, outside ), i.moved, sees.whats.w, wornWords( own, milky, clearOf( kind ), f0 ) );

}
