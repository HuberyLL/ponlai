/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */
import type * as THREE from 'three/webgpu';
import { float, vec2, vec3, mix, smoothstep, max, abs, fract, sin, cos, pow, dot } from 'three/tsl';
import { wetAlbedo } from '../../render/index.ts';
import { UPWIND } from './Meadow.ts';

// The beaches' sand above and just under the water, for the island's ground (TerrainMaterial.ts).
//
// It is the sea floor's clean sand (SeabedLook.ts `floorSand`), the same sand washed up. In the air
// its dry colour is SAND_TONE of the floor's over the island's ratio of a grain's albedo under water
// to its albedo dry (TerrainMaterial.ts SUBMERGED_ROCK, 0.94), balanced toward a dry quartz sand's
// yellow (SAND_WARM, its luminance kept): about 0.12 in green, under real sands (0.15 to 0.3), as
// the stone is kept darker than real stone. The exposure is set for the meadow, whose ground is
// about 0.09: the floor's sand itself in the air (about 0.21) met the tone curve's shoulder in the
// noon sun and drew the beach as one flat blue-white sheet (a display value of 0.65 linear, its
// warmth gone), and the floor's grey balance read blue under the clear sky. Under the water it turns into the floor's own colour over
// SAND_DEEP (m under the sea), so the shallows run on into the floor without a seam, the water over
// them hiding the change. Over that, by the height above the sea:
// - the swash (render's ocean/Surf.ts `swash`, read through the shore's waves): the sheet of each
//   wave's uprush and backwash, the sand it leaves wet, glossy as it has just drained (`rough`:
//   0.42 to 0.16 under the film, as tidewater's beach) and darker as long as the water stays in it,
//   the sheet's water smoothing the sand's relief under ripples of its own as it deepens, and its
//   foam: the white water riding the uprush's edge, the sheet's bubbles and the lines left at its
//   reach (tidewater's surf foam on its lace, render's ocean/SurfFoam.ts), shaded in its lumps'
//   own shadows and crevices (`foamShade`). It is the only wet edge at the
//   water: the sand has no fixed wet band of its own, so a calm beach shows the sea's lapping alone;
// - the damp sand below the berm, darkened as wet ground is (Wetness.ts `wetAlbedo`, Lekner and
//   Dorf) in drying patches;
// - swash marks, thin lines of grit at the reach of earlier uprushes, on the contours of the
//   height (SAND.swash: their spacing and the heights they lie between), faded once they are finer
//   than a pixel;
// - the wrack line at the top of the berm, where the high water leaves dried weed (SAND.wrack);
// - wind ripples on the dry sand above it, crests across the prevailing wind (Meadow.ts UPWIND)
//   SAND.ripple m apart, bent by the slow noises; finer sand on their crests, so they show in the
//   colour as well as the light; faded by their phase's screen derivative before they alias.
// These are tidewater's beach terms, scaled to this island's heights (its berm at 0.9 to 1.1 m).
// The fades take the position's screen derivatives from the caller (the ripples' and the marks'
// phases change over a pixel by their main term's: the noises bending them vary over metres), so the
// sand can be built in a branch that only the coast's pixels enter.

type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type F = THREE.Node<'float'>;
type V4 = THREE.Node<'vec4'>;

/** The beaches' swash (render's ocean/ShoreWaves.ts `swashCoast` and `swashAt`): `coast`, what it
 * reads of the shore at a point (its `coast` and its `foreshore` slope), read per vertex (the
 * ground's fragments sample all the textures a stage may); `at`, the swash from them at a point of
 * the sand where it rises at `slope` (rise over run) and a pixel covers `footprint` (m), its foam on
 * the surf's lace `lace` (the detail textures' layer) lit from `sunDir`: ( sheet, film, wet, foam )
 * and the foam's shade. */
export interface Swash {
	coast: ( p: V3 ) => { coast: V4; foreshore: F };
	at: ( coast: V4, foreshore: F, p: V3, slope: F, footprint: F, lace: THREE.TextureNode, sunDir: V3 ) => { swash: V4; shade: F };
}

/** The beach's dry sand against the floor's sand (see the header), and the depth (m) by which it
 * is the floor's under the water. */
export const SAND_TONE = 0.55, SAND_DEEP = 1.2;
/** The sand's albedo dry against under the water (TerrainMaterial.ts SUBMERGED_ROCK). */
export const SAND_DRY = 1 / 0.94;
// The dry sand's colour balance against the floor's sand (R/G 1.18, B/G 0.80, a grey sand under the
// water's blue): a yellow sand's R/G 1.4 and B/G 0.5, its luminance kept. At a dry quartz sand's
// 1.22 and 0.55 the noon frame still drew it grey green (Oklab hue 135 degrees, chroma 0.02), as the
// meadow's soil needed its own push (TerrainMaterial.ts GROUND_OCHRE).
const SAND_WARM = ( () => {

	const c = [ 1.4 / 1.18, 1, 0.5 / 0.8 ];
	const y = 0.2126 * c[ 0 ] + 0.7152 * c[ 1 ] + 0.0722 * c[ 2 ];
	return c.map( ( v ) => v / y ) as [ number, number, number ];

} )();
const SAND = {
	// the damp sand's reach above the water (m), its patches' weight from little to most
	damp: [ 1.0, 0.35 ], dampWeight: [ 0.35, 0.75 ],
	// the swash marks' spacing and the heights they lie between (m above the water)
	swash: { spacing: 0.13, lines: [ 0.15, 0.3, 0.9, 0.6 ] },
	// the swash's foam: its albedo (linear, as the water's foam is drawn on sand) and roughness
	foam: { albedo: 0.62, rough: 0.75 },
	// the wrack line (m above the water, its rise and fall), its colour (linear: dried weed)
	wrack: { band: [ 0.86, 0.92, 1.0, 0.94 ], colour: [ 0.05, 0.036, 0.02 ] },
	// wind ripples: spacing (m), the height they start on (m), their colour and relief
	ripple: 0.105, rippleFrom: [ 1.2, 1.6 ], rippleTone: 0.12, rippleRelief: 0.005,
	// roughness: dry, under a draining film (from fresh to drained), under the water (the floor's)
	rough: { dry: 0.9, film: [ 0.16, 0.42 ], under: 0.92 },
} as const;

export interface SandInput {
	/** World position and its screen derivatives (taken in uniform control flow). */
	p: V3; dpx: V3; dpy: V3;
	/** The sea's level at the point (with the swash's wobble). */
	level: F;
	/** The clean sand under the water (SeabedLook.ts `floorSand` of silt 1). */
	clean: V3;
	/** The sand's broad variation (as the floor's: tens of metres), 0 to 1. */
	broad: F;
	/** A variation over a few metres, 0 to 1. */
	mottle: F;
	/** A variation over a metre or so, 0 to 1 (the floor's detail height). */
	fine: F;
	/** The sand's fine grain as a tilt of its normal (the floor's). */
	grain: V2;
	/** The swash here: ( sheet, film, wet, foam ) (`Swash`). */
	swash: V4;
	/** The light the swash's foam lets reach it, 0 to 1 (`Swash` shade). */
	foamShade: F;
	/** The slope of the ripples on the swash's sheet, in world xz. */
	sheetRipple: V2;
}

/** The beach's sand at a point: its albedo, roughness, the tilt of its normal in world xz (the
 * normal is ( x, 1, y ) on level ground) and how wet it is in the air (0 dry to 1 under a film). */
export function beachSand( { p, dpx, dpy, level, clean, broad, mottle, fine, grain, swash, foamShade, sheetRipple }: SandInput ): { albedo: V3; rough: F; tilt: V2; wet: F } {

	const h = p.y.sub( level ).toVar();
	const air = clean.mul( vec3( ...SAND_WARM ) ).mul( SAND_TONE ).toVar();
	const dry = air.mul( SAND_DRY ).toVar();

	// the wrack line: dried weed in patches along the top of the berm
	const W = SAND.wrack;
	const hw = h.add( mottle.sub( 0.5 ).mul( 0.3 ) );
	const wrackBand = smoothstep( W.band[ 0 ], W.band[ 1 ], hw ).mul( smoothstep( W.band[ 2 ], W.band[ 3 ], hw ) );
	const wrack = wrackBand.mul( smoothstep( 0.55, 0.7, fine ) ).mul( smoothstep( 0.4, 0.6, broad ) );
	dry.assign( mix( dry, vec3( ...W.colour ), wrack.mul( 0.8 ) ) );

	// wind ripples across the prevailing wind, bent by the slow noises (a spacing varying in space
	// would swing the phase with the distance from the origin: the bend comes from the warp alone)
	const k = 2 * Math.PI / SAND.ripple, wind = vec2( UPWIND[ 0 ], UPWIND[ 1 ] );
	const phase = dot( p.xz, wind ).mul( k ).add( mottle.mul( 24 ) ).add( fine.mul( 7 ) ).add( broad.mul( 30 ) ).toVar();
	const resolved = float( 1 ).sub( smoothstep( 0.6, 2.2, abs( dot( dpx.xz, wind ) ).add( abs( dot( dpy.xz, wind ) ) ).mul( k ) ) );
	const s = sin( phase ).mul( 0.5 ).add( 0.5 ).max( 1e-4 );
	const ripple = pow( s, 1.6 );
	const windK = resolved.mul( smoothstep( SAND.rippleFrom[ 0 ], SAND.rippleFrom[ 1 ], h ) ).mul( smoothstep( 0.2, 0.5, broad.add( mottle.mul( 0.3 ) ) ) ).mul( float( 1 ).sub( wrack ) ).toVar();
	dry.mulAssign( ripple.sub( 0.5 ).mul( SAND.rippleTone ).mul( windK ).add( 1 ) );
	// d ripple / d phase, along the wind
	const dRipple = pow( s, 0.6 ).mul( cos( phase ) ).mul( 0.8 * k * SAND.rippleRelief ).mul( windK );
	const windSlope = wind.mul( dRipple );

	// the swash's film and the water it leaves in the sand, and the damp sand below the berm, drying
	// in mottled patches
	const S = SAND.swash;
	const film = swash.y.toVar();
	const patches = smoothstep( 0.3, 0.7, mottle.add( fine.sub( 0.45 ).mul( 0.6 ) ).add( broad.sub( 0.5 ).mul( 0.4 ) ) );
	const damp = smoothstep( SAND.damp[ 0 ], SAND.damp[ 1 ], h.add( mottle.sub( 0.5 ).mul( 0.3 ) ) ).mul( mix( float( SAND.dampWeight[ 0 ] ), float( SAND.dampWeight[ 1 ] ), patches ) );
	const wet = max( max( film, swash.z.mul( mix( float( 0.75 ), float( 1 ), patches ) ) ), damp ).toVar();
	const albedo = wetAlbedo( dry, wet ).toVar();

	// swash marks: grit on the contours of the height at the reach of earlier uprushes
	const line = h.add( mottle.mul( 0.18 ) ).add( fine.mul( 0.05 ) ).div( S.spacing ).toVar();
	const width = abs( dpx.y ).add( abs( dpy.y ) ).div( S.spacing ).add( 1e-4 ).toVar();
	const mark = smoothstep( width.mul( 1.5 ).add( 0.04 ), float( 0 ), abs( fract( line ).sub( 0.5 ) ) )
		.mul( smoothstep( S.lines[ 0 ], S.lines[ 1 ], h ) ).mul( smoothstep( S.lines[ 2 ], S.lines[ 3 ], h ) )
		.mul( smoothstep( 0.45, 0.65, fine.add( broad.sub( 0.5 ).mul( 0.4 ) ) ) ).mul( float( 1 ).sub( smoothstep( 0.08, 0.2, width ) ) );
	albedo.mulAssign( float( 1 ).sub( mark.mul( 0.25 ) ) );
	// the swash's foam, shaded in its own lumps' crevices and shadows (Surf.ts `swash`)
	const F0 = SAND.foam;
	const foam = swash.w.toVar();
	albedo.assign( mix( albedo, vec3( F0.albedo ).mul( foamShade ), foam ) );

	// under the water the sand as it is under water, turning into the floor's by SAND_DEEP: the wet
	// darkening in air is the sea surface's there
	const under = float( 1 ).sub( smoothstep( - 0.3, 0, h ) );
	albedo.assign( mix( albedo, mix( air, clean, smoothstep( 0, SAND_DEEP, h.negate() ) ), under ) );
	const wetRough = mix( float( SAND.rough.dry ), mix( float( SAND.rough.film[ 0 ] ), float( SAND.rough.film[ 1 ] ), float( 1 ).sub( film ) ), wet );
	const rough = mix( mix( wetRough, float( F0.rough ), foam ), float( SAND.rough.under ), under );
	// (the sheet's water smooths the sand's relief and ripples as it deepens, so only its thin edge
	// is a flat mirror; the drained film keeps the grains' glints)
	const tilt = grain.sub( windSlope ).mul( float( 1 ).sub( swash.x.mul( 0.6 ) ) ).add( sheetRipple.mul( swash.x ) );
	return { albedo, rough, tilt, wet: wet.mul( float( 1 ).sub( under ) ) };

}
