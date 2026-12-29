// needs: common.wgsl, lumps.wgsl
// What a stone is like close by. Its hull has flat sides; within that it is found pixel by pixel, by walking the ray to where
// the rock begins (Hart, Sphere Tracing, 1996): breaks that are uneven, and uneven in the same way on both sides, an outside
// that weather has worn along its beds, edges that are chipped. All of it is told by the place in the whole that
// the stone broke from, so that what runs through one goes on in the next. Flint has none of that: it is smooth, and hollow where
// flakes were struck off it.
struct Side { faces: vec3f, off: f32, kind: f32, other: f32, sign: f32, spare: f32 }

const STONE_SKIN = 0.0;
const BREAK = 1.0;
/** The scar of a flake that was struck off: a rod with round ends is taken out of the stone. `faces` is its middle, `off` how wide it is, and its last three numbers are the way from there to its inner end. */
const FLAKE = 3.0;
fn inward( side: Side ) -> vec3f { return vec3f( side.other, side.sign, side.spare ); }
/** The place in the middle of a scar's rod that is nearest to one. */
fn inRod( side: Side, p: vec3f, size: f32 ) -> vec3f {

	let goes = inward( side );
	return size * ( side.faces + goes * clamp( dot( p - side.faces * size, goes ) / ( size * dot( goes, goes ) ), - 1, 1 ) );

}
/** How far a place is out of the rock for one side of it. */
fn offSide( side: Side, p: vec3f, size: f32 ) -> f32 {

	if ( side.kind == FLAKE ) { return side.off * size - distance( inRod( side, p, size ), p ); }
	return dot( side.faces, p ) - side.off * size;

}
/** How far a break goes to either side of its plane, over how wide the stone is, and at the most, metres (EarthCut.ts `RELIEF`). */
const RELIEF = 0.1;
const RELIEVED = 0.012;
/** Half how wide a joint is that is shut. */
const JOINT = 0.0006;

/** What is uneven at a place in the whole, all that the shape of the rock asks: how far a break stands out there, and how far the weather has eaten in, metres; the beds, about 0; and how much of a vein of quartz there is, that runs through all of it. */
struct Uneven { breaks: f32, worn: f32, bed: f32, more: f32, vein: f32 }
fn unevenAt( q: vec3f, wide: f32, beds: f32, across: vec3f ) -> Uneven {

	let most = min( RELIEF * wide, RELIEVED );
	let a = lumpsAt( q * 2.1 + 0.37 );
	// (flint has no beds, and breaks as glass does)
	if ( beds == 0 ) { return Uneven( 0, most * ( 0.5 + a.z ), 0, a.w, 0 ); }
	let up = dot( q, across );
	let level = q - across * up;
	// (beds: thin across and wide along, a little bent)
	let l = lumpsAt( level * 0.9 + across * ( ( up + 0.014 * a.w ) * 0.22 / beds ) + 0.11 );
	// a break is flat, and here and there climbs from one bed to the next in a sharp step
	let climbs = 1.5 * a.x + 0.4 * l.y;
	let steps = floor( climbs ) + smoothstep( 0.44, 0.56, fract( climbs ) );
	let breaks = clamp( 0.8 * steps * most + 0.24 * a.y * most + 0.12 * l.x * most, - most, most );
	// (the soft beds are eaten out, the hard ones stand as ledges; and here and there a piece is gone)
	let worn = most * ( 0.85 * smoothstep( - 0.12, 0.35, l.x ) + 0.7 * smoothstep( 0.0, 0.55, a.z ) );
	// (a vein is thin, bends, and comes to an end: where one goes on across a joint, the two stones were one)
	let vein = 1 - smoothstep( 0.4, 1.0, abs( a.y + 0.06 * l.w ) / ( 0.045 * clamp( a.z + 0.25, 1e-3, 0.5 ) ) );
	return Uneven( breaks, worn, l.z, a.w, vein );

}

/** What stands out most of two, and round where both do as much. */
fn rounded( a: f32, b: f32, k: f32 ) -> f32 { let h = max( k - abs( a - b ), 0 ) / k; return max( a, b ) + h * h * k * 0.25; }
