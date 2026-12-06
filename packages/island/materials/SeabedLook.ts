import type * as THREE from 'three/webgpu';
import { float, vec3, max, mix, smoothstep } from 'three/tsl';
import { FLOOR_ALBEDO } from '../world/SeabedTile.ts';
import { REEF_LIMIT } from '../world/Reef.ts';
import { CLEAN_DEPTH } from '../world/Bathymetry.ts';

// The sea floor's ground, for its material.
//
// The sea floor's ground: sand, the island's rock at its foot, the reef's rock and the reefs' sand,
// from measured reflectances, and what marks the sand: rubble at the rock's foot and a film of
// microalgae where the water is still. What grows or lies on the floor is not drawn here: seagrass,
// corals and stones of every size are meshes that stand on this ground.

// The rubble in the reefs' own sand (life/ReefMap.ts) wears a turf of algae, darker than the sand
// between: its share of the clean sand's colour.
const REEF_RUBBLE = 0.78;

type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type F = THREE.Node<'float'>;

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
 * the basin's silted sand. The beaches' sand is the same sand (BeachSand.ts). */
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

// The sea floor's colour, for its material (TerrainMaterial's seabed). Each is a measured
// reflectance worked into linear sRGB:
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
export function seabedAlbedo( bed: V2, ground: THREE.Node<'vec4'>, reef: V2, broad: F, detail: V3, wander: F, marks?: SandMarks ): { albedo: V3; coarse: F } {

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
