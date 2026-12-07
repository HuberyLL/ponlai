/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */
import type * as THREE from 'three/webgpu';
import {
	If, attribute, texture, float, vec2, vec3, vec4, mat2, normalize, mix, smoothstep, max, min, abs, sin, cos, pow, dot, sqrt, length, fract, select, dFdx, dFdy,
	positionWorld, normalWorldGeometry,
} from 'three/tsl';
import { wetAlbedo, SAND_GRAIN_SLOPE, type Shared } from '../../render/index.ts';
import { UPWIND } from './Meadow.ts';
import { SOIL_PALETTE } from './Soil.ts';
import type { GroundTextures } from './GroundTextures.ts';
import { FLOOR_ALBEDO } from '../world/SeabedTile.ts';
import { REEF_LIMIT } from '../world/Reef.ts';
import { CLEAN_DEPTH } from '../world/Bathymetry.ts';
import { BANK_LIP } from '../world/WorldShapes.ts';
import { SHELF_CEILING } from '../world/Heights.ts';

// The ground's look from the land to the sea floor, for the two materials that draw it.
//
// The ground is one heightfield, above and under the water, drawn in two draws (TerrainMaterial.ts):
// the island's material draws the land's part of it with the cliff's rock (its `cliff` kind), the
// sea floor's material the rest (its `seabed` kind), and the two meet on one cut just under the sea
// (Heights.ts `shelfCeiling`). One material cannot draw both: the island's fragment stage already
// samples nearly all of WebGPU's sixteen textures (the soil, the rim's field, the meadow, the scans,
// the ambient volume, the shadows), and the floor adds the shore's field and the reefs' map. So the
// two share this module instead: the bare ground's colour, relief and roughness on both parts are
// here, the sand, the banks' earth and the floor's own ground. The island's material lays over its
// part what grows with the rock (the meadow's turf and its soil, the rim's fringe) and decides which
// of its faces are ground; both materials light it.
//
// - The sand (`floorSand`): one coral sand everywhere, the floor's under the water (silted in the
//   basins), the beaches' above it (`beachSand`), and the floor's at the point's depth on the
//   island's part under the water (`floorSandAt`), so the two parts meet in one sand.
// - The coast's ground on the island's part (`coastGround`): a beach's sand and a grass bank's
//   earth, wet at its foot and the floor's own ground under the water.
// - The floor's ground (`floorGround`): its sand, the island's rock at a rocky coast's foot, the
//   reef's rock and the reefs' sand, the rubble and the film of microalgae on it (`seabedAlbedo`),
//   and the ripples the swell rakes into it.
// Both parts read the detail textures at the floor's coordinates (`floorDetail`), so the sand's grain
// and variation run on across the cut.
//
// The beaches' sand above and just under the water (`beachSand`):
//
// It is the sea floor's clean sand (`floorSand`), the same coral sand washed up, with the floor's
// variation. The floor's sand is measured under the water (SeabedTile.ts FLOOR_ALBEDO); dry, a grain
// is brighter by the island's ratio of a grain's albedo dry to its albedo under water (SAND_DRY;
// TerrainMaterial.ts SUBMERGED_ROCK, 0.94), so the dry sand's mean is about ( 0.60, 0.48, 0.35 ): a
// pale cream sand. Under the water's edge it is the floor's sand as it is, so the shallows run on
// into the floor without a seam. Over that, by the height above the sea:
// - tidewater's beach sand (its world/Terrain.js), read from the same detail at the same scales and
//   turns (`sandDetail`: its five reads of a tile at 173, 47, 6.7, 1.9 and 0.63 m): drifts of a paler
//   and a warmer sand over tens of metres, the paler on the drier sand (SAND.drift: its three sand
//   colours as ratios about the mean of its first two, on our measured sand), its mottle over
//   metres, its grain at the 1.9 m and the 0.63 m tiles (the detail's sand layer) in the colour and,
//   as the relief it bends the normal by (SAND.grainRelief, m), in the light, and trodden patches a
//   little darker on the dry sand; the water in the sand evens out part of the relief. Its relief
//   gives way under the sea, where the floor's sand has none. Its sparse pebbles are left out;
// - the swash (render's ocean/Surf.ts `swash`, read through the shore's waves): the sheet of each
//   wave's uprush and backwash, the sand it leaves wet, glossy as it has just drained (`rough`:
//   0.42 to 0.16 under the film, as tidewater's beach) and darker as long as the water stays in it,
//   the sheet's water smoothing the sand's relief under ripples of its own as it deepens, and its
//   foam: the white water riding the uprush's edge, the sheet's bubbles and the lines left at its
//   reach (tidewater's surf foam on its lace, render's ocean/SurfFoam.ts), shaded in its lumps'
//   own shadows and crevices (`foamShade`). It is the only wet edge at the
//   water: the sand has no fixed wet band of its own, so a calm beach shows the swash's still lap
//   alone (a wet band at the water that does not move with the swell);
// - the damp sand below the berm, darkened as wet ground is (Wetness.ts `wetAlbedo`, Lekner and
//   Dorf) in drying patches, faintly: the water held in the sand under the berm, its upper edge
//   wandering over a few metres;
// - the swash marks (Surf.ts `swash`): thin, broken arcs of grit at the reach of the last waves'
//   uprushes, where no later one has run past, a few that cross;
// - the wrack line at the top of the berm, where the high water leaves dried weed (SAND.wrack), in
//   strands a few metres long (the mottle), frayed by the fine variation: never lone specks;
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
// a world field (WorldFields.ts): its texture or base node
type FieldTexture = THREE.Texture | THREE.TextureNode;

/** The beaches' swash (render's ocean/ShoreWaves.ts `swashCoast` and `swashAt`): `coast`, what it
 * reads of the shore at a point (its `coast`, and its `shore`: the foreshore slope and the uprush's
 * direction), read per vertex (the ground's fragments sample all the textures a stage may, and
 * the direction turns over metres); `at`, the swash from them at a point of
 * the sand where it rises at `slope` (rise over run) and a pixel covers `footprint` (m), its foam on
 * the surf's lace `lace` (the detail textures' layer) lit from `sunDir`: ( sheet, film, wet, foam ),
 * the foam's shade and the swash marks' share of the light. */
export interface Swash {
	coast: ( p: V3 ) => { coast: V4; shore: V3 };
	at: ( coast: V4, shore: V3, p: V3, slope: F, footprint: F, lace: THREE.TextureNode, sunDir: V3 ) => { swash: V4; shade: F; mark: F };
}

/** The sand's albedo dry against under the water (TerrainMaterial.ts SUBMERGED_ROCK). */
export const SAND_DRY = 1 / 0.94;
// The ground's roughness under the water: the floor's sand and rock, and the beach's sand where the
// water covers it.
const UNDER_ROUGH = 0.92;
const SAND = {
	// the damp sand's reach above the water (m), its patches' weight from little to most
	damp: [ 0.95, 0.55 ], dampWeight: [ 0.18, 0.42 ],
	// the swash's foam: its albedo (linear, as the water's foam is drawn on sand) and roughness
	foam: { albedo: 0.62, rough: 0.75 },
	// the wrack line (m above the water, its rise and fall), its colour (linear: dried weed)
	wrack: { band: [ 0.86, 0.92, 1.0, 0.94 ], colour: [ 0.05, 0.036, 0.02 ] },
	// wind ripples: spacing (m), the height they start on (m), their colour and relief
	ripple: 0.105, rippleFrom: [ 0.2, 0.45 ], rippleTone: 0.12, rippleRelief: 0.005,
	// roughness: dry, under a draining film (from fresh to drained)
	rough: { dry: 0.9, film: [ 0.16, 0.42 ] },
	// the depth under the still level (m) over which the sand turns to the floor's, as the water's
	// edge wanders about the still waterline (Water.ts BREAKING): above the cut to the floor's draw
	waterline: 0.05,
	// tidewater's sand (`beachSand`): the heights over which the sand is dry (m), its drifts' colours
	// (sRGB: the lower beach's, the upper's and the warmer, coarser drifts'), the relief of the grain
	// at the 1.9 m tile and at the 0.63 m tile (m), the share of the relief the water in the sand
	// evens out, and the trodden patches' darkening
	dryFrom: [ 0.15, 0.7 ],
	drift: { lower: [ 0.83, 0.75, 0.6 ], upper: [ 0.9, 0.84, 0.72 ], warm: [ 0.84, 0.72, 0.55 ] },
	grainRelief: [ 0.004, 0.003 ], wetRelief: 0.6, trodden: 0.07,
} as const;
if ( SAND.waterline >= - SHELF_CEILING ) throw new Error( 'GroundLook: the beach sand must be the floor\'s above the cut to the floor\'s draw' );
// (tidewater's sand dries from 0.8 to 3 m and its ripples start from 1.5 to 2.2 m, over a wide
// beach; ours is narrow and low, most of its open sand under half a metre with the turf coming in
// at the berm about a metre up, so both start low here, or the sand would show neither)

// SAND.drift as linear ratios about the mean of the lower and the upper beach's colours
const srgbToLinear = ( c: number ) => c <= 0.04045 ? c / 12.92 : Math.pow( ( c + 0.055 ) / 1.055, 2.4 );
const DRIFT = ( () => {

	const lin = ( c: readonly number[] ) => c.map( srgbToLinear );
	const lower = lin( SAND.drift.lower ), upper = lin( SAND.drift.upper ), warm = lin( SAND.drift.warm );
	const mean = lower.map( ( v, i ) => ( v + upper[ i ] ) / 2 );
	const ratio = ( c: number[] ) => vec3( ...c.map( ( v, i ) => v / mean[ i ] ) as [ number, number, number ] );
	return { lower: ratio( lower ), upper: ratio( upper ), warm: ratio( warm ) };

} )();

/** tidewater's reads of the detail for its sand (`sandDetail`), named by its scales: the slow fbm's
 * mix `mcr` and its 47 m read `macroB`; the 6.7 m read's (`mid`) and the 1.9 m read's (`near`) litter
 * (our moss cushions stand in for its soil channel) and fbm; the grain at the 1.9 m and the 0.63 m
 * reads, and their relief's slope in world xz (m/m). */
export interface SandDetail { mcr: F; macroB: F; midLitter: F; midFbm: F; nearLitter: F; nearFbm: F; grain: F; grainF: F; grainSlope: V2 }

/** tidewater's five reads of its detail for the sand (its Terrain.js: `macroA`, `macroB`, `dM`, `dN`,
 * `dF`), at its scales and turns, from our detail's sand layer and moss cushions, with the position's
 * screen derivatives (the reads are in a branch). */
export function sandDetail( tex: GroundTextures, p: V3, dpx: V3, dpy: V3 ): SandDetail {

	const read = ( map: THREE.TextureNode, tile: number, turn: number, offset: number ) => {

		// tidewater's rot2: ( c x - s z, s x + c z )
		const c = Math.cos( turn ), s = Math.sin( turn );
		const to = ( v: V2 ) => vec2( v.x.mul( c ).sub( v.y.mul( s ) ), v.x.mul( s ).add( v.y.mul( c ) ) ).div( tile );
		return { t: texture( map, to( p.xz ).add( offset ) ).grad( to( dpx.xz ), to( dpy.xz ) ), c, s, tile };

	};
	const macroA = read( tex.sand, 173, 0.7, 0 ).t.a, macroB = read( tex.sand, 47, 2.1, 0 ).t.a.toVar();
	const mid = read( tex.sand, 6.7, 1.3, 0.21 ).t, midL = read( tex.heights, 6.7, 1.3, 0.21 ).t.g;
	const near = read( tex.sand, 1.9, 0, 0 ), nearL = read( tex.heights, 1.9, 0, 0 ).t.g;
	const fine = read( tex.sand, 0.63, 2.4, 0.53 );
	// the grain's relief: its slope per tile (the layer's RG), turned back to world xz, over the tile
	const slope = ( r: typeof near, relief: number ) => {

		const g = r.t.rg.mul( 2 ).sub( 1 ).mul( SAND_GRAIN_SLOPE * relief / r.tile ).toVar();
		return vec2( g.x.mul( r.c ).add( g.y.mul( r.s ) ), g.y.mul( r.c ).sub( g.x.mul( r.s ) ) );

	};
	return {
		mcr: macroA.mul( 0.6 ).add( macroB.mul( 0.4 ) ), macroB, midLitter: midL, midFbm: mid.a, nearLitter: nearL, nearFbm: near.t.a,
		grain: min( near.t.b, 0.62 ), grainF: min( fine.t.b, 0.62 ),
		grainSlope: slope( near, SAND.grainRelief[ 0 ] ).add( slope( fine, SAND.grainRelief[ 1 ] ) ),
	};

}

export interface SandInput {
	/** World position and its screen derivatives (taken in uniform control flow). */
	p: V3; dpx: V3; dpy: V3;
	/** The sea's level at the point (with the swash's wobble). */
	level: F;
	/** The floor's sand under the water at the point (`floorSandAt`): clean in the
	 * shallows, where the beach's dry sand is. */
	floor: V3;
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
	/** The share of the light the swash marks take, 0 to 1 (`Swash` mark). */
	swashMark: F;
	/** The slope of the ripples on the swash's sheet, in world xz. */
	sheetRipple: V2;
	/** tidewater's reads of the detail for its sand (`sandDetail`). */
	tw: SandDetail;
}

/** The beach's sand at a point: its albedo, roughness, the tilt of its normal in world xz (the
 * normal is ( x, 1, y ) on level ground) and how wet it is in the air (0 dry to 1 under a film). */
export function beachSand( { p, dpx, dpy, level, floor, broad, mottle, fine, grain, swash, foamShade, swashMark, sheetRipple, tw }: SandInput ): { albedo: V3; rough: F; tilt: V2; wet: F } {

	const h = p.y.sub( level ).toVar();
	const dry = floor.mul( SAND_DRY ).toVar();

	// tidewater's sand: pale coral sand, drifts of warmer, coarser sand, the mottle and the grain
	const dryK = smoothstep( SAND.dryFrom[ 0 ], SAND.dryFrom[ 1 ], h );
	const drift = mix( DRIFT.lower, DRIFT.upper, smoothstep( 0.3, 0.72, tw.mcr.add( dryK.mul( 0.2 ) ) ) ).toVar();
	drift.assign( mix( drift, DRIFT.warm, smoothstep( 0.55, 0.8, tw.midFbm.add( tw.macroB.sub( 0.5 ).mul( 0.6 ) ) ).mul( 0.45 ) ) );
	dry.mulAssign( drift.mul( tw.midFbm.sub( 0.5 ).mul( 0.16 ).add( 1 ) ).mul( tw.nearFbm.sub( 0.5 ).mul( 0.1 ).add( 1 ) ) );
	dry.mulAssign( tw.grain.sub( 0.45 ).mul( 0.3 ).add( 0.97 ).mul( tw.grainF.sub( 0.45 ).mul( 0.2 ).add( 1 ) ) );
	// disturbed, trodden patches: slightly darker (footfall, crabs, wind scour)
	const trod = smoothstep( 0.52, 0.7, tw.nearLitter.add( tw.midLitter.sub( 0.5 ).mul( 0.6 ) ) ).mul( dryK );
	dry.mulAssign( float( 1 ).sub( trod.mul( SAND.trodden ) ) );

	// the wrack line: dried weed in strands along the top of the berm
	const W = SAND.wrack;
	const hw = h.add( mottle.sub( 0.5 ).mul( 0.3 ) );
	const wrackBand = smoothstep( W.band[ 0 ], W.band[ 1 ], hw ).mul( smoothstep( W.band[ 2 ], W.band[ 3 ], hw ) );
	const wrack = wrackBand.mul( smoothstep( 0.45, 0.6, mottle ) ).mul( smoothstep( 0.25, 0.55, fine ) ).mul( smoothstep( 0.4, 0.6, broad ) );
	dry.assign( mix( dry, vec3( ...W.colour ), wrack.mul( 0.8 ) ) );

	// wind ripples across the prevailing wind, bent by the slow noises (a spacing varying in space
	// would swing the phase with the distance from the origin: the bend comes from the warp alone)
	const k = 2 * Math.PI / SAND.ripple, wind = vec2( UPWIND[ 0 ], UPWIND[ 1 ] );
	const phase = dot( p.xz, wind ).mul( k ).add( tw.midFbm.mul( 24 ) ).add( tw.nearFbm.mul( 7 ) ).add( tw.macroB.mul( 30 ) ).toVar();
	const resolved = float( 1 ).sub( smoothstep( 0.6, 2.2, abs( dot( dpx.xz, wind ) ).add( abs( dot( dpy.xz, wind ) ) ).mul( k ) ) );
	const s = sin( phase ).mul( 0.5 ).add( 0.5 ).max( 1e-4 );
	const ripple = pow( s, 1.6 );
	const windK = resolved.mul( smoothstep( SAND.rippleFrom[ 0 ], SAND.rippleFrom[ 1 ], h ) ).mul( float( 1 ).sub( trod.mul( 0.7 ) ) )
		.mul( smoothstep( 0.2, 0.5, tw.macroB.add( tw.midFbm.mul( 0.3 ) ) ) ).mul( float( 1 ).sub( wrack ) ).toVar();
	dry.mulAssign( ripple.sub( 0.5 ).mul( SAND.rippleTone ).mul( windK ).add( 1 ) );
	// d ripple / d phase, along the wind
	const dRipple = pow( s, 0.6 ).mul( cos( phase ) ).mul( 0.8 * k * SAND.rippleRelief ).mul( windK );
	const windSlope = wind.mul( dRipple );

	// the swash's film and the water it leaves in the sand, and the damp sand below the berm, drying
	// in mottled patches
	const film = swash.y.toVar();
	const patches = smoothstep( 0.3, 0.7, mottle.add( fine.sub( 0.45 ).mul( 0.6 ) ).add( broad.sub( 0.5 ).mul( 0.4 ) ) );
	const damp = smoothstep( SAND.damp[ 0 ], SAND.damp[ 1 ], h.add( mottle.sub( 0.5 ).mul( 0.5 ) ).add( fine.sub( 0.5 ).mul( 0.15 ) ) ).mul( mix( float( SAND.dampWeight[ 0 ] ), float( SAND.dampWeight[ 1 ] ), patches ) );
	// (under the still level the sand is soaked through, as the swash leaves it when a trough bares it)
	const soaked = smoothstep( 0.01, - 0.01, h );
	film.assign( max( film, soaked ) );
	const wet = max( max( max( film, swash.z.mul( mix( float( 0.75 ), float( 1 ), patches ) ) ), damp ), soaked ).toVar();
	const albedo = wetAlbedo( dry, wet ).toVar();

	// the swash marks at the reach of the last waves' uprushes
	albedo.mulAssign( float( 1 ).sub( swashMark ) );
	// the swash's foam, shaded in its own lumps' crevices and shadows (Surf.ts `swash`)
	const F0 = SAND.foam;
	const foam = swash.w.toVar();
	albedo.assign( mix( albedo, vec3( F0.albedo ).mul( foamShade ), foam ) );

	// under the water the sand as it is under water, the floor's: the wet darkening in air is the sea
	// surface's there (Water.ts WATER_BODY), from just under the still level, where the water's edge
	// stays (Water.ts BREAKING), so it is the floor's sand on the cut to the floor's draw
	const under = smoothstep( 0, - SAND.waterline, h );
	albedo.assign( mix( albedo, floor, under ) );
	const wetRough = mix( float( SAND.rough.dry ), mix( float( SAND.rough.film[ 0 ] ), float( SAND.rough.film[ 1 ] ), float( 1 ).sub( film ) ), wet );
	const rough = mix( mix( wetRough, float( F0.rough ), foam ), float( UNDER_ROUGH ), under );
	// (the sheet's water smooths the sand's relief and ripples as it deepens, so only its thin edge
	// is a flat mirror; the drained film keeps the grains' glints)
	// (tidewater's relief, the grain's and the ripples', evened out in part by the water in the sand;
	// the grain's gone under the sea, where the floor's sand has none)
	const relief = tw.grainSlope.mul( float( 1 ).sub( under ) ).add( windSlope ).mul( float( 1 ).sub( wet.mul( SAND.wetRelief ) ) );
	const tilt = grain.sub( relief ).mul( float( 1 ).sub( swash.x.mul( 0.6 ) ) ).add( sheetRipple.mul( swash.x ) );
	return { albedo, rough, tilt, wet: wet.mul( float( 1 ).sub( under ) ) };

}

// ------------------------------------------------------------------ the sea floor's ground

// The rubble in the reefs' own sand (life/ReefMap.ts) wears a turf of algae, darker than the sand
// between: its share of the clean sand's colour.
const REEF_RUBBLE = 0.78;

// the clean sand's spread about its mean (FLOOR_ALBEDO.sand), its low and high ends
const SAND_SPREAD = [ 0.785, 1.215 ] as const;
// The island's rock where its face goes down into the sand at a rocky coast (world/Bathymetry.ts
// `seabedBeds`): rock under a turf of filamentous algae grazed short, with the pink crusts of
// coralline algae in it. A turf of algae reflects about as little as a brown coral does, far less
// than the sand (Hochberg, Atkinson and Andréfouët 2003, Remote Sens. Environ. 85:159;
// life/FloorSpecies.ts). The values are ours, linear: an olive-brown about a third of the sand's
// (FOOT_ROCK), mottled by MOTTLE over a few metres and a few decimetres (the grazed and crusted
// patches paler, the thick turf darker).
const FOOT_ROCK = [ 0.17, 0.15, 0.1 ] as const;
const MOTTLE = [ 0.72, 1.28 ] as const;
// The rock under its turf of algae (FOOT_ROCK), its tone mottled by `grain` (0 .. 1): the island's
// rock at a rocky coast's foot, and the reef's where it is grazed short.
const turfedRock = ( grain: F ): V3 => vec3( ...FOOT_ROCK ).mul( mix( float( MOTTLE[ 0 ] ), float( MOTTLE[ 1 ] ), smoothstep( 0.2, 0.8, grain ) ) );
/** Brown algae's albedo (linear): our own reading of the brown algae's bottom reflectance measured
 * in Maritorena, Morel & Gentili 1994 (Limnol. Oceanogr. 39:1689). */
export const BROWN_ALGAE = [ 0.078, 0.054, 0.025 ] as const;
// The reef's rock (world/Reef.ts): old coral rock on which the growth of algae stands thick and
// brown (BROWN_ALGAE) over most of the top, along the rim and down the front, and leaves patches
// metres across grazed short (`turfedRock`). Under a metre or more of water, which takes the red
// out, the grazed rock alone reads as a dulled sand; the thick growth is what makes a reef darker
// than any sand from above. The share of the hard ground that is the reef's rises over `from` (of
// the vertices' `reef`, world/Bathymetry.ts `seabedBeds`); the thick growth stands where the
// growth's noise (the vertices' `growth`, frayed by the detail's lumps by `fray`) passes the window
// `thick`, to which the rim adds `rim`: whole at the outline and outside it, gone `rimRun` m inside;
// `cover` is the thick growth's share of the rock where it stands.
const REEF_ROCK = { from: [ 0.03, 0.12 ], thick: [ 0.3, 0.44 ], fray: 0.3, rim: 0.4, rimRun: 3, cover: 0.85 } as const;
// What marks the floor's own sand (`seabedAlbedo`, `marks`). The values are ours.
// - RUBBLE: pieces of the rock, under its turf of algae (`turfedRock`), strewn on the sand where it
//   lies thin over the rock (the hard ground's share between `thin`: `most` where it is thinnest)
//   and at the foot of a reef's rock, `foot` at its outline and none `run` m outside it. A piece is one of the fine
//   lumps the material gives (`lumps`), its edge `edge` wide: the lumps over a level that falls by
//   `spread` from where none is strewn to where most are, and by `gather` over the detail's own
//   broader lumps, so the pieces lie in drifts.
// - FILM: a film of microalgae (diatoms) on the sand the water leaves still, an olive brown that
//   takes `tint` of the sand's colour. It lies in soft patches (the patches' noise between `level`,
//   moved by `broad` of the sand's broad variation), whole on the sheltered sand where the seagrass
//   grows (its cover between `grown`) and `open` of that elsewhere, none where the swell rakes the
//   sand into ripples, none shallower than the first of `depth` (m) nor deeper than the last.
const RUBBLE = { thin: [ 0.02, 0.45 ], most: 0.6, foot: 0.45, run: 2.5, spread: 0.5, gather: 0.4, edge: 0.05 } as const;
const FILM = { tint: [ 0.62, 0.66, 0.46 ], level: [ 0.36, 0.54 ], broad: 0.3, grown: [ 0.01, 0.1 ], open: 0.6, depth: [ 0.4, 0.9, 6, 9 ] } as const;
/** What the floor's own material gives `seabedAlbedo` for the marks on its sand: the patches' noise
 * (0 .. 1, some metres across), fine lumps (0 .. 1, a decimetre or two across), the share of the
 * sand the swell rakes into ripples there, and the depth (m). */
export interface SandMarks { patches: F; lumps: F; raked: F; depth: F }

// the basin's silted sand against the clean sand (see `seabedAlbedo`)
const SILTED = 0.63;

/** The floor's sand (under the water; see `seabedAlbedo`): `silt` 1 for the clean sand, SILTED for
 * the basin's silted sand. The beaches' sand is the same sand (`beachSand`). */
export function floorSand( broad: F, detail: V3, silt: F ): V3 {

	const mean = vec3( ...FLOOR_ALBEDO.sand );
	return mix( mean.mul( SAND_SPREAD[ 0 ] ), mean.mul( SAND_SPREAD[ 1 ] ), smoothstep( 0.1, 0.9, detail.z.mul( 0.23 ).add( broad.mul( 0.87 ) ) ) )
		.mul( detail.y.mul( 0.1 ).add( 0.95 ) ).mul( silt );

}

/** The clean sand's share at `depth` m under the sea, as the floor's beds bake it near the land
 * (world/Bathymetry.ts `seabedBeds`, CLEAN_DEPTH): for the island's own ground under the water, so
 * the sand on the island's mesh (the rock's foot, a bank's) is the floor's beside it. */
export const paleAt = ( depth: F ): F => float( 1 ).sub( smoothstep( CLEAN_DEPTH[ 0 ], CLEAN_DEPTH[ 1 ], depth ) );

/** The floor's sand at `depth` m under the sea (`floorSand`, silted by `paleAt`). */
export const floorSandAt = ( broad: F, detail: V3, depth: F ): V3 => floorSand( broad, detail, mix( float( SILTED ), float( 1 ), paleAt( depth ) ) );

// The sea floor's colour (`floorGround`, and the island's ground under the water). Each is a
// measured reflectance worked into linear sRGB:
// - the sand a clean coral sand, a reef's carbonate sand (the broken skeletons of corals, shells,
//   foraminifera and calcareous algae), pale cream: its mean (FLOOR_ALBEDO.sand) is the "sand"
//   bottom reflectance measured under the water in a coral reef's lagoon by Maritorena, Morel and
//   Gentili 1994 (Limnol. Oceanogr. 39:1689, their Figure 6), integrated against the CIE 1931
//   2-degree observer under D65 over 380 to 780 nm (tools/render/spectrum-rgb.py): ( 0.566, 0.447,
//   0.327 ), red over green 1.27, blue over green 0.73. It varies by SAND_SPREAD about that mean.
//   The basin's floor is silted sand, a sand with silt in it, 0.63 of the clean sand; it is not the
//   measured silt and clay (about 5 %), which films the submerged stones (TerrainMaterial.ts);
// - the reefs' own sand at their feet: the clean sand, never silted nor grown over, its rubble
//   darker (REEF_RUBBLE);
// - the island's rock at a rocky coast's foot (FOOT_ROCK), under the reefs' sand;
// - the reef's rock, that rock with its thick growth (REEF_ROCK).
//   bed:      seagrass cover (not drawn: the floor's life reads it) and pale-sand share, baked per
//             vertex (Bathymetry's seabedBeds)
//   ground:   the hard ground's share and its kind (0 the ground among a group of stones, which is
//             sand, 1 the island's rock), then where the point lies across the reef's outline and
//             the growth's noise, baked per vertex (Bathymetry's seabedBeds)
//   reef:     the reefs' own sand and their grazing halo (life/ReefMap.ts): the sand's share, and
//             the share of the meadow grazed bare
//   broad:    the sand's broad variation (the detail textures' normalsB alpha, some 77 m a tile)
//   detail:   the tiled detail heights (r rock, g moss cushions, b sand ripples), or their means
//   wander:   a low noise round 0 over a few metres, already in the material's hands
//   marks:    the floor's own material's terms for the rubble and the film on its sand (RUBBLE,
//             FILM); without them the sand carries neither
// Returns the albedo with `coarse`, the rock's, the rubble's or the reefs' coarse sand's share (the
// material bends its normal by it).
export function seabedAlbedo( bed: V2, ground: V4, reef: V2, broad: F, detail: V3, wander: F, marks?: SandMarks ): { albedo: V3; coarse: F } {

	// Broad sand colour carries the shallows; low-relief ripples stay subordinate so the
	// ocean does not look like a transparent lid over an engraved, striped floor. The clean sand
	// averages FLOOR_ALBEDO.sand over its spread (its high end about 1.55 times its low); the basin's
	// floor is silted sand, a sand with silt in it, 0.63 of the clean sand (not the bare silt and
	// clay on the submerged stones: see the header).
	const clean = floorSand( broad, detail, float( 1 ) );
	const sand = clean.mul( mix( float( SILTED ), float( 1 ), bed.y ) );
	// the reefs' own sand at their feet, its edge frayed by the detail's lumps, its rubble darker
	const skirt = smoothstep( 0.3, 0.7, reef.x.add( detail.x.sub( 0.5 ).mul( 0.5 ) ) );
	const reefSand = clean.mul( mix( float( 1 ), float( REEF_RUBBLE ), smoothstep( 0.45, 0.75, detail.y ) ) );
	// the hard ground, its edge frayed by the detail's lumps and the low noise
	// (none where its share is 0: the noise frays an edge, it lays nothing on open sand)
	const hard = smoothstep( 0.35, 0.65, ground.x.add( detail.x.sub( 0.5 ).mul( 0.45 ) ).add( wander.mul( 0.5 ) ) ).mul( smoothstep( 0, 0.15, ground.x ) );
	// of it the island's rock, its tone mottled (FOOT_ROCK); the ground among a group of stones is
	// the sand
	const rocky = hard.mul( smoothstep( 0.25, 0.75, ground.y ) );
	const grazed = turfedRock( detail.y.mul( 0.6 ).add( broad.mul( 0.4 ) ) );
	// the reef's rock: the thick growth in its patches, along the rim and down the front (REEF_ROCK)
	const inside = ground.z.sub( 0.5 ).mul( 2 * REEF_LIMIT );
	const rim = float( 1 ).sub( smoothstep( 0, REEF_ROCK.rimRun, inside ) );
	const thick = smoothstep( REEF_ROCK.thick[ 0 ], REEF_ROCK.thick[ 1 ], ground.w.add( detail.y.sub( 0.5 ).mul( REEF_ROCK.fray ) ).add( rim.mul( REEF_ROCK.rim ) ) )
		.mul( smoothstep( REEF_ROCK.from[ 0 ], REEF_ROCK.from[ 1 ], ground.z ) );
	const rock = mix( grazed, vec3( ...BROWN_ALGAE ), thick.mul( REEF_ROCK.cover ) );
	// (a reef's sand gathers on the sand round it, not on the rock it stands on)
	const albedo = mix( mix( sand, rock, rocky ), reefSand, skirt.mul( float( 1 ).sub( rocky ) ) );
	const coarse = skirt.max( rocky.mul( 0.7 ) );
	if ( ! marks ) return { albedo, coarse };
	// the film on the still sand (FILM), off the rock and the reefs' own sand
	const D = FILM.depth;
	const still = float( 1 ).sub( marks.raked ).mul( smoothstep( D[ 0 ], D[ 1 ], marks.depth ) ).mul( float( 1 ).sub( smoothstep( D[ 2 ], D[ 3 ], marks.depth ) ) );
	const film = smoothstep( FILM.level[ 0 ], FILM.level[ 1 ], marks.patches.add( broad.sub( 0.5 ).mul( FILM.broad ) ) )
		.mul( mix( float( FILM.open ), float( 1 ), smoothstep( FILM.grown[ 0 ], FILM.grown[ 1 ], bed.x ) ) ).mul( still )
		.mul( float( 1 ).sub( rocky ) ).mul( float( 1 ).sub( skirt ) );
	// the rubble at the rock's foot (RUBBLE)
	const strewn = max( smoothstep( RUBBLE.thin[ 0 ], RUBBLE.thin[ 1 ], ground.x ).mul( RUBBLE.most ), smoothstep( - RUBBLE.run, 0, inside ).mul( RUBBLE.foot ) );
	const pieces = smoothstep( 0.5 - RUBBLE.edge, 0.5 + RUBBLE.edge, marks.lumps.add( detail.x.sub( 0.5 ).mul( RUBBLE.gather ) ).add( strewn.sub( 0.5 ).mul( RUBBLE.spread ) ) )
		.mul( smoothstep( 0, 0.1, strewn ) ).mul( float( 1 ).sub( rocky ) );
	return { albedo: mix( albedo.mul( mix( vec3( 1 ), vec3( ...FILM.tint ), film ) ), grazed, pieces ), coarse: coarse.max( pieces.mul( 0.7 ) ) };

}

// ------------------------------------------------------------------ both parts

// The detail textures at the floor's coordinates: the tiled heights' tile (~3.7 m) and the broad
// variation's scale (some 77 m a tile) and offset, which the island's part reads too, so the sand's
// grain and variation run on across the cut.
const DETAIL_SCALE = 0.27, BROAD = { scale: 0.013, offset: 0.2 } as const;

/** The detail at the floor's coordinates (DETAIL_SCALE, BROAD): the coordinates `q`, the tiled
 * heights, the normals' grain and the broad variation. `grad`: the position's screen derivatives, for
 * a read in a branch that only some pixels enter (the island's part); without them the reads take
 * the implicit level (the floor's, in uniform control flow). */
function floorDetail( tex: GroundTextures, p: V3, grad?: { dpx: V3; dpy: V3 } ): { q: V2; H: V4; B: V4; broad: F } {

	const q = p.xz.mul( DETAIL_SCALE );
	const broadAt = p.xz.mul( BROAD.scale ).add( BROAD.offset );
	if ( ! grad ) return { q, H: texture( tex.heights, q ).toVar(), B: texture( tex.normalsB, q ), broad: texture( tex.normalsB, broadAt ).a };
	const qx = grad.dpx.xz.mul( DETAIL_SCALE ), qy = grad.dpy.xz.mul( DETAIL_SCALE );
	return {
		q, H: texture( tex.heights, q ).grad( qx, qy ).toVar(), B: texture( tex.normalsB, q ).grad( qx, qy ),
		broad: texture( tex.normalsB, broadAt ).grad( grad.dpx.xz.mul( BROAD.scale ), grad.dpy.xz.mul( BROAD.scale ) ).a.toVar(),
	};

}

/** The frame of the surface `n` that both parts lay the ground's tilt in: its normal is
 * t tilt.x + n + b tilt.y. */
const groundTangents = ( n: V3 ): { t: V3; b: V3 } => {

	const t = normalize( n.cross( vec3( 0, 0, 1 ) ) );
	return { t, b: t.cross( n ) };

};

// ------------------------------------------------------------------ the island's part

// A grass bank's open earth: a moist topsoil, about 0.1 in luminance (linear). Measured albedos of
// soils run from about 0.05 dark and wet to 0.4 light and dry (Oke 1987, Boundary Layer Climates,
// Table 1.1); a moist loam under turf lies near the dark end. Its root mat is darker still
// (SOIL_PALETTE.root against .cut).
const BANK_EARTH = [ 0.135, 0.092, 0.058 ] as const;
// The bank's face (WorldShapes.ts `coastGround`): its earth's top a mat of roots (`roots`: m under
// the lip) with threads hanging from it (`threads`: m under the lip they reach). At the foot, from
// `foot` (m above the water) on down to the water, wet earth; its upper edge moved by the variations
// over a few metres and over tens of metres, so it never runs along the bank as a level band.
// Under the water the bank's ground is the floor's own rock from `rock` (m under the water), so
// the island's shallows cross the sea floor's tiles at their seam (Heights.ts `shelfCeiling`) in
// the floor's own ground, sand against sand and rock against rock.
const BANK = { roots: [ 0.3, 0.05 ], threads: 0.35, foot: [ 0.25, 0.5 ], rock: [ 0.15, 0.6 ] } as const;
// The bank's foot's ground at the water against the floor's, which it turns into over FOOT_DEEP
// (m) under the water: by the depth the floor's rock begins at (BANK.rock), so the
// shallows' rock and the floor's tiles' are one tone.
const FOOT_AIR = 0.55, FOOT_DEEP = 0.6;

/** What the island's material gives `coastGround`: the point and its screen derivatives, its
 * geometry's normal and a pixel's footprint (m); the sea (its level, the clock and the sun); the
 * beaches' swash and what it reads per vertex; the coast's ground's shares (the stone's, which
 * leaves none, and the bank's); and from the rock's own look what the bank's earth shares with it:
 * its triplanar heights' rock relief, the soil map's texel, the direction along the face, the rock's
 * bent normal and the sea's level with the swash's wobble. */
export interface CoastInput {
	tex: GroundTextures; shared: Shared;
	p: V3; dpx: V3; dpy: V3; n0: V3; footprint: F;
	swash?: Swash; swashCoast?: { coast: V4; shore: V3 } | null;
	stone: F; bankGround: F;
	mottle: F; relief: F; soil: V4; along: F; nRock: V3; wl: F;
}

/** The coast's own ground on the island's part, where the soil map lays it (TerrainMaterial.ts
 * COAST_GROUND): a beach's sand (`beachSand`, the floor's sand at its depth under the water) and a
 * grass bank's earth (BANK_EARTH, BANK), each's albedo, normal and roughness. Built only where
 * the stone leaves some of the ground (`stone` under 1). */
export function coastGround( { tex, shared, p, dpx, dpy, n0, footprint, swash: swashOf, swashCoast, stone, bankGround, mottle: big2, relief, soil, along, nRock, wl }: CoastInput ) {

	const sandC = vec3( 0 ).toVar(), bankC = vec3( 0 ).toVar(), sandN = n0.toVar(), bankN = n0.toVar();
	const sandRough = float( 0.9 ).toVar(), bankRough = float( 0.96 ).toVar();
	If( stone.lessThan( 1 ), () => {

		// the floor's detail at the floor's own coordinates (`floorDetail`), so the sand
		// matches the floor's where they meet
		const { H: Hs, B: Bs, broad } = floorDetail( tex, p, { dpx, dpy } );
		const detail = vec3( Hs.x, Hs.y, 0.5 );
		// The swash, where it can reach (its run-up stays under 2 m on any sand); the run of the
		// sand's slope from the geometry's normal; its foam on the surf's lace.
		const swash = vec4( 0 ).toVar(), foamShade = float( 1 ).toVar(), swashMark = float( 0 ).toVar();
		if ( swashOf && swashCoast ) If( p.y.sub( shared.waterLevel ).lessThan( 2 ), () => {

			const slope = sqrt( max( float( 1 ).sub( n0.y.mul( n0.y ) ), 0 ) ).div( max( n0.y, 0.2 ) ).clamp( 0.03, 0.6 );
			const s = swashOf.at( swashCoast.coast, swashCoast.shore, p, slope, footprint, tex.lace, shared.sunDir );
			swash.assign( s.swash );
			foamShade.assign( s.shade );
			swashMark.assign( s.mark );

		} );
		// the ripples on the swash's sheet: the floor's relief at a few decimetres, drifting
		const wq = p.xz.mul( 0.45 ).add( vec2( shared.time.mul( 0.07 ), shared.time.mul( - 0.05 ) ) );
		const Ws = texture( tex.normalsB, wq ).grad( dpx.xz.mul( 0.45 ), dpy.xz.mul( 0.45 ) );
		// (the sea's still level: the swash is the only wet edge at the water, `beachSand`; under
		// the water the floor's sand at the point's depth, silted below the shallows as the floor's
		// tiles beside it are: the clean sand drew a pale band along the rock's foot)
		const sand = beachSand( {
			p, dpx, dpy, level: shared.waterLevel, floor: floorSandAt( broad, detail, p.y.negate() ), broad, mottle: big2, fine: Hs.y,
			grain: vec2( Bs.r.mul( 2 ).sub( 1 ), Bs.g.mul( 2 ).sub( 1 ) ).mul( 0.06 ), swash, foamShade, swashMark,
			sheetRipple: vec2( Ws.r.mul( 2 ).sub( 1 ), Ws.g.mul( 2 ).sub( 1 ) ).mul( 0.12 ),
			tw: sandDetail( tex, p, dpx, dpy ),
		} );
		// (the tilt in the surface's frame, as the floor's)
		const { t, b } = groundTangents( n0 );
		sandC.assign( sand.albedo );
		sandN.assign( normalize( t.mul( sand.tilt.x ).add( n0 ).add( b.mul( sand.tilt.y ) ) ) );
		sandRough.assign( sand.rough );
		If( bankGround.greaterThan( 0 ), () => {

			const G = BANK;
			// the step's earth, a mat of roots under the turf at its top
			const under = float( BANK_LIP ).sub( p.y ).toVar();
			const mat = smoothstep( - G.roots[ 0 ], - G.roots[ 1 ], under.negate() );
			const earth = mix( vec3( ...BANK_EARTH ), vec3( ...SOIL_PALETTE.root ), mat.mul( 0.7 ) )
				.mul( relief.mul( 0.35 ).add( 0.83 ) ).mul( mix( float( 0.88 ), float( 1.14 ), soil.a ) ).toVar();
			// root threads hanging from the mat down the face, drawn out down it
			const run = vec2( along.mul( 3.1 ), p.y.mul( 0.4 ) );
			const strands = texture( tex.heights, run ).grad( vec2( length( dpx.xz ).mul( 3.1 ), dpx.y.mul( 0.4 ) ), vec2( length( dpy.xz ).mul( 3.1 ), dpy.y.mul( 0.4 ) ) ).g;
			const threads = smoothstep( 0.6, 0.72, strands ).mul( float( 1 ).sub( smoothstep( 0, G.threads, under ) ) ).mul( float( 1 ).sub( smoothstep( 0.8, 0.95, n0.y ) ) );
			earth.assign( mix( earth, vec3( ...SOIL_PALETTE.root ).mul( 0.6 ), threads.mul( 0.8 ) ) );
			// the foot: the earth wet near the water; under the water the floor's own ground, as the
			// floor's tiles draw it where the rock is on top, so the two meet in one ground
			const above = p.y.sub( wl ).toVar();
			const floor = seabedAlbedo( vec2( 0, paleAt( p.y.negate() ) ), vec4( smoothstep( G.rock[ 0 ], G.rock[ 1 ], above.negate() ), 1, 0, 0 ), vec2( 0 ), broad, detail, big2.sub( 0.5 ) ).albedo;
			const wetFoot = wetAlbedo( earth, float( 1 ).sub( smoothstep( 0, 0.45, above ) ) );
			const footC = mix( wetFoot, floor.mul( mix( float( FOOT_AIR ), float( 1 ), smoothstep( 0, FOOT_DEEP, above.negate() ) ) ), float( 1 ).sub( smoothstep( - 0.3, 0, above ) ) );
			const foot = float( 1 ).sub( smoothstep( G.foot[ 0 ], G.foot[ 1 ], above.add( big2.sub( 0.5 ).mul( 0.3 ) ).add( broad.sub( 0.5 ).mul( 0.5 ) ) ) );
			bankC.assign( mix( earth, footC, foot ) );
			bankN.assign( normalize( mix( n0, nRock, mix( float( 0.3 ), float( 0.6 ), foot ) ) ) );
			// (damp earth, never glossy: at 0.5 the foot, which looks up at the sky, mirrored it as a pale
			// band along the waterline that read as a kerb)
			bankRough.assign( mix( float( 0.96 ), float( 0.88 ), foot ) );

		} );

	} );
	return { sandC, sandN, sandRough, bankC, bankN, bankRough };

}

// ------------------------------------------------------------------ the sea floor's part

// Wave ripples on the sand. The swell's to-and-fro over the shelf rakes the sand into ripples some
// 15 - 25 cm apart whose crests run along the coast, as the waves' own crests do once they feel the
// floor. Crest and trough are the same sand: what shows them is the light on their two slopes. Fine
// dark detritus settles in the troughs only in patches (`trough`: the darkening against the crests at
// most, `patch`: the share of the floor, on the largest variation, where it gathers). Real fields are
// not ruled lines: crests bend, split and end, and their spacing drifts. Here the crests follow the
// contours of the shoreline's distance, wandering by three octaves of the detail textures'
// low-frequency variation (`warp`: its scale per metre and its phase shift in cycles, thrice; the
// finest bends single crests), and their height comes and goes on another (`breakup`: its scale per
// metre and the floor's share where crests stand full), so crests end and rejoin along their length,
// and the fields lie in patches some tens of metres across with plain sand between (`fields`: the
// variation's scale per metre and the range over which a field fades in).
// The profile has rounded troughs and sharp crests ( ( 1 + cos ) / 2 ) squared, of a height
// `steepness` times their spacing (slopes up to about 0.5; real wave ripples stand 0.15 - 0.2 of
// their spacing). They stand on the bare sand only,
// strongest on the shelf and gone below `depth` (m under the sea), where the swell no longer stirs
// the floor, and above `shallow`, where the floor nears the waterline and the island's sand (which
// has none: the swash keeps it flat, and the two would part at the seam, Heights.ts SHELF_CEILING);
// they die out against the cliff's foot (`wall`, m) and where the contours turn sharply
// (the crease of the distance field in a cove's middle, where two stretches of coast meet), and
// below a pixel they give way to their mean. They replace the detail texture's tiled ripples, which
// ran one way across the whole world, along the coast on one side of the island and across it on the
// other, and showed as sparse grooves a metre apart in a low sun.
// the scale per metre of the noise the film of microalgae on the still sand lies in patches by
// (FILM): the detail textures' low-frequency variation, a tile some 25 m
const FILM_PATCH = 0.04;
const RIPPLE = {
	spacing: 0.2, steepness: 0.13, trough: 0.07, patch: [ 0.5, 0.62 ], depth: [ 5, 8 ], shallow: [ 0.15, 0.6 ], wall: [ 0.6, 2.2 ],
	warp: [ 0.11, 6, 0.37, 1.2, 0.83, 0.45 ], breakup: [ 0.53, 0.4 ], fields: [ 0.045, 0.38, 0.6 ],
} as const;

/** The floor round the reefs (life/ReefMap.ts): its base node, two shares a texel (r the reef's own
 * sand, g the grazing halo), and its ( x0, z0, 1 / width, 1 / depth ). */
export interface ReefMapNodes { node: THREE.TextureNode; xform: THREE.Node<'vec4'> }

/** What the sea floor's material gives `floorGround`: the detail textures, the shore's distance
 * field and its ( x0, z0, 1 / width, 1 / depth ), the floor round the reefs, the sea (its level). */
export interface FloorInput { tex: GroundTextures; shore: FieldTexture; shoreXform: V4; reefMap?: ReefMapNodes; shared: Shared }

/** The sea floor's ground at the fragment (its vertices' baked beds and ground, `seabedAlbedo`; the
 * ripples, RIPPLE): its albedo, normal, roughness, ambient occlusion, and the share of the key that
 * reaches it (1: the seagrass's shadow is the refracted sun's map's). Read in uniform control
 * flow. */
export function floorGround( { tex, shore, shoreXform, reefMap, shared }: FloorInput ): { albedo: V3; normal: V3; rough: F; ao: F; canopy: F } {

	const p = positionWorld;
	const n0 = normalize( normalWorldGeometry ).toVar();
	const { q, H, B, broad: big } = floorDetail( tex, p );
	const A =texture( tex.normalsA, q.mul( 0.7 ).add( 0.13 ) );
	const shoreAt = ( at: V2 ) => texture( shore, at.sub( shoreXform.xy ).mul( shoreXform.zw ) ).r;
	const sd = shoreAt( p.xz ).toVar();
	// seagrass cover and pale-sand share, baked per vertex without repetition (seabedBeds)
	const bed = attribute<'vec2'>( 'bed', 'vec2' );
	// the floor round the reefs: the reef's own sand and the grazing halo (life/ReefMap.ts)
	const reef = reefMap ? texture( reefMap.node, p.xz.sub( reefMap.xform.xy ).mul( reefMap.xform.zw ) ).rg : vec2( 0 );

	// (the detail texture's tiled ripples left out at their mean, 0.5: the ripples are RIPPLE's)
	const pdx = dFdx( p.xz ).toVar(), pdy = dFdy( p.xz ).toVar();
	const [ w1, s1, w2, s2, w3, s3 ] = RIPPLE.warp;
	const lowNoise = texture( tex.normalsB, p.xz.mul( w1 ).add( 0.41 ) ).a.sub( 0.5 ).toVar();
	// the hard ground's share and its kind, and the reef there, baked per vertex (seabedBeds)
	const ground = attribute<'vec4'>( 'ground', 'vec4' );
	// where the swell stirs the sand, by the depth alone, and the ripples' fields (RIPPLE); the sand
	// they leave still carries a film of microalgae in patches (FILM)
	const depth = shared.waterLevel.sub( p.y );
	const stirred = float( 1 ).sub( smoothstep( RIPPLE.depth[ 0 ], RIPPLE.depth[ 1 ], depth ) ).mul( smoothstep( RIPPLE.shallow[ 0 ], RIPPLE.shallow[ 1 ], depth ) ).toVar();
	const [ fs, f0, f1 ] = RIPPLE.fields;
	const field = smoothstep( f0, f1, texture( tex.normalsB, mat2( 0.8, - 0.6, 0.6, 0.8 ).mul( p.xz ).mul( fs ).add( 0.73 ) ).a ).toVar();
	const patches = texture( tex.normalsB, mat2( 0.6, 0.8, - 0.8, 0.6 ).mul( p.xz ).mul( FILM_PATCH ).add( 0.37 ) ).a;
	// (the detail's lumps a third of their size: the rubble's pieces, RUBBLE)
	const lumps = texture( tex.heights, q.mul( 3.1 ).add( 0.31 ) ).x;
	const look = seabedAlbedo( bed, ground, reef, big, vec3( H.x, H.y, 0.5 ), lowNoise, { patches, lumps, raked: field.mul( stirred ), depth } );
	const albedo = look.albedo.toVar(), coarse = look.coarse.toVar();

	// --- wave ripples (RIPPLE): the contours' direction over a metre and a bit (across a crease
	// the differences cancel), the crests' phase and its gradient in world xz from the screen's
	// derivatives, which carry the wander too
	const e = 0.6;
	const across = vec2( shoreAt( p.xz.add( vec2( e, 0 ) ) ).sub( shoreAt( p.xz.sub( vec2( e, 0 ) ) ) ),
		shoreAt( p.xz.add( vec2( 0, e ) ) ).sub( shoreAt( p.xz.sub( vec2( 0, e ) ) ) ) ).div( 2 * e );
	const wander = lowNoise.mul( s1 )
		.add( texture( tex.normalsB, p.zx.mul( w2 ).add( 0.17 ) ).a.sub( 0.5 ).mul( s2 ) )
		.add( texture( tex.normalsB, mat2( 0.8, 0.6, - 0.6, 0.8 ).mul( p.xz ).mul( w3 ).add( 0.29 ) ).a.sub( 0.5 ).mul( s3 ) );
	// (the crests' height along their length: full on `breakup[ 1 ]` of the floor, fading out
	// between, at most a third gone where the crests are lowest so the field never breaks into islands)
	const stand = smoothstep( 0.5 - RIPPLE.breakup[ 1 ] * 0.25, 0.5 + RIPPLE.breakup[ 1 ] * 0.25,
		texture( tex.normalsB, mat2( 0.6, - 0.8, 0.8, 0.6 ).mul( p.xz ).mul( RIPPLE.breakup[ 0 ] ).add( 0.61 ) ).a ).mul( 0.67 ).add( 0.33 );
	const phase = sd.div( RIPPLE.spacing ).add( wander ).toVar();
	const fdx = dFdx( phase ).toVar(), fdy = dFdy( phase ).toVar();
	const det = pdx.x.mul( pdy.y ).sub( pdx.y.mul( pdy.x ) );
	const safeDet = select( abs( det ).lessThan( 1e-12 ), float( 1e-12 ), det );
	const grad = vec2( fdx.mul( pdy.y ).sub( fdy.mul( pdx.y ) ), fdy.mul( pdx.x ).sub( fdx.mul( pdy.x ) ) ).div( safeDet );
	const u = fract( phase ).mul( 2 * Math.PI ).toVar();
	const crest = cos( u ).mul( 0.5 ).add( 0.5 ).toVar();
	const height = crest.mul( crest );
	const dHeight = sin( u ).mul( crest ).mul( - 2 * Math.PI ); // d height / d phase
	const site = stirred.mul( smoothstep( RIPPLE.wall[ 0 ], RIPPLE.wall[ 1 ], sd ) )
		.mul( smoothstep( 0.55, 0.85, length( across ) ) ).mul( float( 1 ).sub( coarse ) ).toVar();
	const resolved = float( 1 ).sub( smoothstep( 0.1, 0.25, max( abs( fdx ), abs( fdy ) ) ) ).toVar();
	const shown = site.mul( resolved ).mul( stand ).mul( field ).toVar();
	const rippleSlope = grad.mul( dHeight.mul( RIPPLE.steepness * RIPPLE.spacing ) ).mul( shown );
	// (the troughs darker and the crests clean where detritus gathers, about the sand's own colour
	// on the mean, 5/8 of a full trough, so the shallows keep their tone; under a pixel, that mean)
	const detritus = smoothstep( RIPPLE.patch[ 0 ], RIPPLE.patch[ 1 ], big );
	albedo.mulAssign( float( 1 ).sub( float( 1 ).sub( height ).sub( 0.625 ).mul( shown ).mul( detritus ).mul( RIPPLE.trough ) ) );

	// the sand's fine grain from the detail texture, and the ripples
	const grain = vec2( B.r.mul( 2 ).sub( 1 ), B.g.mul( 2 ).sub( 1 ) ).mul( 0.06 );
	const nSand = normalize( vec3( grain.x.sub( rippleSlope.x ), 1, grain.y.sub( rippleSlope.y ) ) );
	// the rock and the reefs' coarse sand: the detail texture's rounded lumps (its moss cushions)
	const nRock = normalize( vec3( A.b.mul( 2 ).sub( 1 ), 0, A.a.mul( 2 ).sub( 1 ) ).mul( 1.3 ).add( vec3( 0, 1, 0 ) ) );
	// keep the macro slope of the mesh
	const { t, b } = groundTangents( n0 );
	const dn = mix( nSand, nRock, coarse );
	const nW = normalize( t.mul( dn.x ).add( n0.mul( dn.y ) ).add( b.mul( dn.z ) ) );

	const detailAO = mix( float( 1 ), float( 0.85 ), coarse ).mul( mix( float( 0.8 ), float( 1 ), H.b ) );
	// Baked solid contacts and the coarse ground's can overlap: retain the stronger estimate. (The
	// sand under a seagrass meadow lies in its leaves' own shadow: they cast into the refracted sun's
	// map, life/FloorLife.ts `casts`.)
	const ao = min( attribute<'float'>( 'ao', 'float' ), detailAO );
	return { albedo, normal: nW, rough: float( UNDER_ROUGH ), ao, canopy: float( 1 ) };

}
