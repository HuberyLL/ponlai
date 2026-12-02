// The island's height map: the land's top and the sea floor, from the distance to the coast.
//
// The island's height map: the land's top and the sea floor as one function of the distance to
// the coast and the nearest coast's kind (CoastField.ts), in metres above the sea.
//
// The land is a plateau PLATEAU m above the sea with a very gentle swell (GROUND: under a house's
// 8 m footprint it rises and falls by at most about 10 cm, which Playability.ts measures); it rises
// or falls only in a band along the coast, whose shape is the coast's kind:
// - a beach: from the waterline a steeper face up to the berm (the foreshore the swash runs up,
//   `foreshoreSlope`), rounded into a near-level berm, a low dune ridge, then down to the plateau
//   (the beach's width from the coast field);
// - a grass bank: the plateau eases down to the bank's lip, an earth step of the bank's height,
//   a rubble apron under it down to the water; along the shore the step's face is open in patches
//   a few metres long (`bankExposed`), and between them the turf has slumped over a lower step;
// - a sea cliff: the land rises toward the cliff's top over the last CLIFF_RISE m; the cliff's face
//   and its foot are the cliff wall's (Cliff.ts), which the island's SDF lays over this map, and
//   the map's own value under the wall is the cliff's foot (a wave-cut platform just above the sea,
//   `seaFloor`).
// Off the coast the sea floor: a nearshore curve (a beach's an equilibrium beach profile compressed
// in distance, `beachNear`; a bank's and a cliff's a concave parabola), down to a terrace (a reef
// flat) TERRACE m deep, which runs out to a distance that varies along the coast; an outer slope
// down to SLOPE_DEPTH m, cut into spurs and grooves (`outerSpurs`); then the deep sea, DEEP m by
// about DEEP_REACH m from the coast. The kinds set the nearshore curve's length (a beach shoals
// gently, a cliff drops off), the rest varies with slow noises of the point alone, so the floor far
// out does not depend on which coast is nearest.
// Beside the heights, the map gives what the ground is along the coast, for the soil and the ground
// cover: the share of a beach's sand and of a bank's ground (`sandShare`, `bankShare`), where a
// beach's dune grass grows (`duneGrass`), where a bank's turf ends (`bankBare`) and the share of its
// open earth (`bankOpen`).
// Every value is exact arithmetic of the point, its distance and the coast field's sample, so a
// chunk and the main thread get the same bits from the same inputs.

import { fbm2, noise3, smoothstep } from '../../render/data.ts';
import type { CoastSample } from './CoastField.ts';

/** The plateau's level above the sea (m). */
export const PLATEAU = 2;
// The plateau's swell: a noise of wavelength `scale` (m) and amplitude `height` (m), with a finer
// one over it.
export const GROUND = { height: 0.1, scale: 70, fine: 0.015, fineScale: 11 };
/** The highest the land's top reaches (m): the tallest cliff top and its swell. */
export const LAND_PEAK = 4.3;
// the land's rise toward a cliff's top, over this many metres inland from the coast
const CLIFF_RISE = 8;
/** A grass bank's lip above the sea (m): the top of its earth step. */
export const BANK_LIP = 0.85;
// how far inland the plateau eases down to a bank's lip (m)
const BANK_EASE = 7;
// the bank's rubble apron and its earth step, inland from the waterline (m)
const BANK_STEP = [ 1.2, 1.6 ] as const;
// a grass bank's step where its turf has slumped over it (a share of its height), and the range of
// `bankExposed`'s noise over which its face opens
const BANK_SLUMP = 0.35, BANK_OPEN = [ 0.06, 0.26 ] as const;
/** A beach's berm, its top at the face and at its back (m). */
export const BERM = [ 0.9, 1.1 ] as const;
// the dune ridge over the plateau (m)
const DUNE = 0.3, DUNE_BACK = 3;
// a beach's face: its share of the beach's width, and the fillet into the berm (a share of the width
// either side of the face's top)
const BEACH_FACE = { share: 0.5, fillet: 0.12 } as const;
/** The cliff's foot: a platform this high above the sea (m). */
export const FOOT = 0.2;
// the platform's width (m)
const FOOT_WIDTH = [ 2, 6 ] as const;
// the sea floor: the terrace's depth, where it ends, the outer slope's foot (m)
const TERRACE = [ 3, 10 ] as const, TERRACE_END = [ 35, 70 ] as const, SLOPE_DEPTH = 40, SLOPE_RUN = 50;
/** The sea floor's highest level drawn as floor (m): the island's solid draws the floor above it
 * (the shallows), the floor's tiles what lies below (Bathymetry.ts). Stone crowns keep their own,
 * lower budget (-1.30 m, Stones.ts), so nothing ever reaches the surface. */
export const SHELF_CEILING = - 1.6;
/** The deep sea's depth (m) and the distance from the coast by which the floor reaches it. */
export const DEEP = 50, DEEP_REACH = 135;
// the outer slope's spurs: their spacing along the coast and height (m), `outerSpurs`
const SPURS = { spacing: 26, height: 4 } as const;
// the nearshore curve's length (m) by kind
const SHORE = { beach: 38, bank: 22, cliff: 12 } as const;

/** The plateau's level at ( x, z ) (m). */
export function plateau( x: number, z: number ): number {

	const G = GROUND;
	return PLATEAU + G.height * noise3( x / G.scale + 3.7, 6.1, z / G.scale - 8.2 ) + G.fine * noise3( x / G.fineScale - 1.3, 2.9, z / G.fineScale + 4.4 );

}

// a smooth step from a to b as x goes from x0 to x1
const ramp = ( x0: number, x1: number, a: number, b: number, x: number ) => a + ( b - a ) * smoothstep( x0, x1, x );

/** The beach's top u m inland (width w, the plateau p). The face and the berm meet in a fillet
 * BEACH_FACE.fillet of the width either side of the face's top: a sharp break in the slope there
 * drew a straight line of light against shade along the whole beach. */
function beachTop( u: number, w: number, p: number ): number {

	const face = BEACH_FACE.share * w, berm = 0.85 * w, crest = w + 1.5, f = BEACH_FACE.fillet * w;
	const a = BERM[ 0 ] / face, b = ( BERM[ 1 ] - BERM[ 0 ] ) / ( berm - face );
	if ( u < face - f ) return a * u;
	// (the face's line less a parabola, which leaves it at the berm's slope at face + f)
	if ( u < face + f ) return a * u - ( a - b ) * ( u - face + f ) * ( u - face + f ) / ( 4 * f );
	if ( u < berm ) return BERM[ 0 ] + b * ( u - face );
	if ( u < crest ) return ramp( berm, crest, BERM[ 1 ], p + DUNE, u );
	return ramp( crest, crest + DUNE_BACK, p + DUNE, p, u );

}

/** A beach's foreshore slope (rise over run) at a beach of width w (m): its face's, from the
 * waterline to the berm, the slope the swash runs up (render's ocean/Surf.ts `swash`). */
export function foreshoreSlope( w: number ): number {

	return BERM[ 0 ] / ( BEACH_FACE.share * w );

}

/** The grass bank's top u m inland (the bank's step b, the plateau p): the apron, the earth step
 * up to the lip, the plateau. */
function bankTop( u: number, b: number, p: number ): number {

	const [ apron, step ] = BANK_STEP;
	if ( u < apron ) return ramp( 0, apron, 0, BANK_LIP - b, u );
	if ( u < step ) return ramp( apron, step, BANK_LIP - b, BANK_LIP, u );
	return ramp( step, BANK_EASE, BANK_LIP, p, u );

}

/** How far inland the coast's band reaches at a coast sample (m): beyond it the land is the
 * plateau. The widest band of the kinds present, since each kind's profile reaches the plateau at
 * its own width. */
export function bandWidth( c: CoastSample ): number {

	const e = 1e-3;
	return Math.max( c.cliff > e ? CLIFF_RISE : 0, c.beach > e ? c.beachWidth + 1.5 + DUNE_BACK : 0, c.bank > e ? BANK_EASE : 0 );

}

/** The land's top u >= 0 m inland from the coast at ( x, z ). */
export function landTop( u: number, c: CoastSample, x: number, z: number ): number {

	const p = plateau( x, z );
	let h = 0;
	if ( c.cliff > 0 ) h += c.cliff * ramp( 2, CLIFF_RISE, c.cliffTop, p, u );
	if ( c.beach > 0 ) h += c.beach * beachTop( u, c.beachWidth, p );
	if ( c.bank > 0 ) h += c.bank * bankTop( u, c.bankHeight * ( BANK_SLUMP + ( 1 - BANK_SLUMP ) * bankExposed( x, z ) ), p );
	return h;

}

// How far a coast kind's ground shows by its weight in the coast field: the kinds blend over tens of
// metres, and a plain mix of sand, earth and stone by those weights drew a grey-brown band between
// them. The sand and the bank's earth take the ground once their kind leads.
const KIND_SHOWS = [ 0.25, 0.6 ] as const;

/** The share of the ground that is a beach's sand at signed distance d from the coast (m, negative
 * inland): the whole beach and the dune ridge, fading over the dune's back into the meadow's soil;
 * out to sea the shallows' sand. */
export function sandShare( d: number, c: CoastSample ): number {

	if ( c.beach <= 0 ) return 0;
	const crest = c.beachWidth + 1.5;
	const inland = d >= 0 ? 1 : 1 - smoothstep( crest, crest + DUNE_BACK, - d );
	return smoothstep( KIND_SHOWS[ 0 ], KIND_SHOWS[ 1 ], c.beach ) * inland;

}

/** The share of the ground that is a grass bank's at signed distance d from the coast (m, negative
 * inland): its earth step and the rubble under it, out into the shallows. */
export function bankShare( d: number, c: CoastSample ): number {

	if ( c.bank <= 0 ) return 0;
	const inland = d >= 0 ? 1 : 1 - smoothstep( BANK_STEP[ 1 ] + 0.6, BANK_STEP[ 1 ] + 2, - d );
	return smoothstep( KIND_SHOWS[ 0 ], KIND_SHOWS[ 1 ], c.bank ) * inland;

}

/** Where a beach's dune grass grows, u m inland (width w): none on the berm, sparse clumps over the
 * dune ridge thickening toward its back, the meadow's full turf beyond (a share, 0 to 1). */
export function duneGrass( u: number, w: number ): number {

	const berm = 0.85 * w, crest = w + 1.5;
	return smoothstep( berm + 0.5, crest + DUNE_BACK * 0.6, u );

}

/** How much a grass bank's earth face is open at ( x, z ), 0 to 1: a noise over a few metres
 * along the shore, so the bare earth shows in patches (about a third of the bank's length) between
 * stretches where the turf has slumped over the step and comes down nearly to the water. */
export function bankExposed( x: number, z: number ): number {

	const n = noise3( x / 5.5 + 1.9, 7.3, z / 5.5 - 4.6 ) + 0.4 * noise3( x / 2.1 - 7.7, 2.2, z / 2.1 + 3.1 );
	return smoothstep( BANK_OPEN[ 0 ], BANK_OPEN[ 1 ], n );

}

/** How far inland (m) a grass bank's turf ends at ( x, z ): where the face is open (`bankExposed`)
 * the apron and the step under the lip are bare, the sod's edge wandering with a noise over tens of
 * metres from where it hangs over the step's top to a little behind the lip; less where the face
 * opens only partly, and none where it is closed, so the turf runs down the slumped step to the swash
 * (WorldShapes.ts `turfAt`). */
export function bankBare( x: number, z: number ): number {

	const wander = smoothstep( - 0.45, 0.45, noise3( x / 11 + 3.7, 4.4, z / 11 - 8.2 ) );
	return BANK_STEP[ 1 ] * ( 0.9 + 0.15 * wander ) * bankExposed( x, z );

}

/** The share of the ground that is a grass bank's open earth at signed distance d from the coast
 * (m, negative inland): the bank's ground (`bankShare`) where its turf has ended (`bankBare`), in
 * the plan, over 15 cm either side of the sod's edge; all of it out from the coast. */
export function bankOpen( d: number, c: CoastSample, x: number, z: number ): number {

	const share = bankShare( d, c );
	if ( share <= 0 || d >= 0 ) return share;
	const bare = bankBare( x, z );
	return share * ( 1 - smoothstep( bare - 0.15, bare + 0.15, - d ) );

}

/** The cliff's foot platform's width at ( x, z ) (m). */
const footWidth = ( x: number, z: number ) => FOOT_WIDTH[ 0 ] + ( FOOT_WIDTH[ 1 ] - FOOT_WIDTH[ 0 ] ) * smoothstep( - 0.4, 0.4, noise3( x / 23 + 5.1, 8.8, z / 23 - 2.6 ) );

/** The sea floor s >= 0 m out from the coast at ( x, z ) (m, negative below the sea). */
export function seaFloor( s: number, c: CoastSample, x: number, z: number ): number {

	const { terrace, end } = terraceAt( x, z );
	// the nearshore curve, by kind: from the waterline (a cliff's from its foot platform) down to the terrace
	let near = 0;
	const curve = ( v: number ) => v >= 1 ? 1 : 1 - ( 1 - v ) * ( 1 - v );
	if ( c.beach > 0 ) near -= c.beach * beachNear( s, terrace );
	if ( c.bank > 0 ) near -= c.bank * terrace * curve( s / SHORE.bank );
	if ( c.cliff > 0 ) {

		const p = footWidth( x, z );
		near += c.cliff * ( s < p ? FOOT : FOOT - ( FOOT + terrace ) * curve( ( s - p ) / SHORE.cliff ) );

	}
	// the terrace's gentle fall, the outer slope, the deep sea
	let h = near - 2 * smoothstep( 15, end, s );
	h -= ( SLOPE_DEPTH - terrace - 2 ) * smoothstep( end, end + SLOPE_RUN, s );
	h -= ( DEEP - SLOPE_DEPTH ) * smoothstep( end + SLOPE_RUN, DEEP_REACH, s );
	// the floor's undulation, growing with the depth (none at the shore)
	const depth = - h;
	h += Math.min( 3, 0.08 * depth ) * smoothstep( 1.5, 6, depth ) * fbm2( x / 17 + 2.2, z / 17 - 6.4, 3 );
	return h;

}

// A beach's nearshore: Dean's equilibrium profile, depth = A x^(2/3) at x m out (R. G. Dean,
// "Equilibrium beach profiles: characteristics and applications", Journal of Coastal Research
// 7(1), 1991), out to DEAN.reach, then a cubic that keeps its slope there and levels onto the
// terrace by SHORE.beach. A fine sand's A is about 0.1 m^(1/3); ours is 0.3, the same curve 4.7
// times shorter, so the shallows (above SHELF_CEILING) end about 12 m out, as the world's chunks
// need (Chunks.ts ISLAND_NEAR), and a sea's significant wave breaks some 12 m out
// (render's ocean/Surf.ts `breaking`).
const DEAN = { A: 0.3, reach: 16 } as const;
function beachNear( s: number, terrace: number ): number {

	if ( s >= SHORE.beach ) return terrace;
	const r = DEAN.reach;
	if ( s <= r ) {

		const c = cbrt( s );
		return DEAN.A * c * c;

	}
	const c = cbrt( r ), h = DEAN.A * c * c, slope = 2 / 3 * DEAN.A / c;
	const L = SHORE.beach - r, t = ( s - r ) / L, t2 = t * t, t3 = t2 * t;
	return ( 2 * t3 - 3 * t2 + 1 ) * h + ( t3 - 2 * t2 + t ) * slope * L + ( 3 * t2 - 2 * t3 ) * terrace;

}

// The cube root of v >= 0 by Newton's method, from above, in a fixed count of steps: arithmetic and
// a square root alone, so every thread gets the same bits.
function cbrt( v: number ): number {

	if ( v <= 0 ) return 0;
	let y = v < 1 ? 1 : Math.sqrt( v );
	for ( let i = 0; i < 16; i ++ ) y = ( 2 * y + v / ( y * y ) ) / 3;
	return y;

}

// the terrace's depth and where it ends (m) at ( x, z )
function terraceAt( x: number, z: number ): { terrace: number; end: number } {

	const n = 0.5 + 0.8 * fbm2( x / 120 - 11.3, z / 120 + 7.9, 2 );
	const t = Math.min( 1, Math.max( 0, n ) );
	return { terrace: TERRACE[ 0 ] + t * ( TERRACE[ 1 ] - TERRACE[ 0 ] ), end: TERRACE_END[ 0 ] + ( 1 - t ) * ( TERRACE_END[ 1 ] - TERRACE_END[ 0 ] ) };

}

/** The outer slope's spurs and grooves at ( x, z ), s >= 0 m out from the coast, whose nearest coast
 * point is ( ax, az ) (m to add to `seaFloor`): ridges running down the slope, as on a reef front,
 * where the floor's runoff and the swell's backwash cut grooves between buttresses. Their height
 * comes from a ridged noise of the coast point alone, so a ridge keeps its line down the whole slope;
 * SPURS gives their spacing along the coast and their height (m), and they fade in over the slope's
 * top and out at its foot. */
export function outerSpurs( s: number, x: number, z: number, ax: number, az: number ): number {

	const { end } = terraceAt( x, z );
	const on = smoothstep( end - 4, end + 10, s ) * ( 1 - smoothstep( end + SLOPE_RUN - 20, end + SLOPE_RUN + 5, s ) );
	if ( on <= 0 ) return 0;
	const n = noise3( ax / SPURS.spacing + 4.1, 9.3, az / SPURS.spacing - 2.7 ) + 0.35 * noise3( ax / ( SPURS.spacing * 0.43 ) - 6.6, 1.2, az / ( SPURS.spacing * 0.43 ) + 3.9 );
	const ridge = 1 - Math.min( 1, Math.abs( n ) * 1.6 );
	return SPURS.height * on * ( ridge * ridge - 0.35 );

}

/** The height map at ( x, z ) from the signed distance d to the coast (negative inland). */
export function heightAt( d: number, c: CoastSample, x: number, z: number ): number {

	return d <= 0 ? landTop( - d, c, x, z ) : seaFloor( d, c, x, z );

}
