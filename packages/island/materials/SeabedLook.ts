import type * as THREE from 'three/webgpu';
import { float, vec3, mix, smoothstep } from 'three/tsl';
import { FLOOR_ALBEDO } from '../world/SeabedTile.ts';

// The sea floor's ground, for its material.
//
// The sea floor's ground: sand, the island's rock at its foot and the reefs' sand, from measured
// reflectances. What grows or lies on the floor is not drawn here: seagrass, corals and stones of
// every size are meshes that stand on this ground.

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
/** The rock under its turf of algae (FOOT_ROCK), its tone mottled by `grain` (0 .. 1): the island's
 * rock at a rocky coast's foot, and a reef body's top (TerrainMaterial.ts). */
export const turfedRock = ( grain: F ): V3 => vec3( ...FOOT_ROCK ).mul( mix( float( MOTTLE[ 0 ] ), float( MOTTLE[ 1 ] ), smoothstep( 0.2, 0.8, grain ) ) );
/** The floor's sand (under the water; see `seabedAlbedo`): `silt` 1 for the clean sand, 0.63 for the
 * basin's silted sand. The beaches' sand is the same sand (BeachSand.ts). */
export function floorSand( broad: F, detail: V3, silt: F ): V3 {

	const mean = vec3( ...FLOOR_ALBEDO.sand );
	return mix( mean.mul( SAND_SPREAD[ 0 ] ), mean.mul( SAND_SPREAD[ 1 ] ), smoothstep( 0.1, 0.9, detail.z.mul( 0.23 ).add( broad.mul( 0.87 ) ) ) )
		.mul( detail.y.mul( 0.1 ).add( 0.95 ) ).mul( silt );

}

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
// - the island's rock at a rocky coast's foot (FOOT_ROCK), under the reefs' sand.
//   bed:      seagrass cover (not drawn: the floor's life reads it) and pale-sand share, baked per
//             vertex (Bathymetry's seabedBeds)
//   ground:   the hard ground's share and its kind (0 the ground among a group of stones, which is
//             sand, 1 the island's rock), baked per vertex (Bathymetry's seabedBeds)
//   reef:     the reefs' own sand and their grazing halo (life/ReefMap.ts): the sand's share, and
//             the share of the meadow grazed bare
//   broad:    the sand's broad variation (the detail textures' normalsB alpha, some 77 m a tile)
//   detail:   the tiled detail heights (r rock, g moss cushions, b sand ripples), or their means
//   wander:   a low noise round 0 over a few metres, already in the material's hands
// Returns the albedo with `coarse`, the rock's or the reefs' coarse sand's share (the material
// bends its normal by it).
export function seabedAlbedo( bed: V2, ground: V2, reef: V2, broad: F, detail: V3, wander: F ): { albedo: V3; coarse: F } {

	// Broad sand colour carries the shallows; low-relief ripples stay subordinate so the
	// ocean does not look like a transparent lid over an engraved, striped floor. The clean sand
	// averages FLOOR_ALBEDO.sand over its spread (its high end about 1.55 times its low); the basin's
	// floor is silted sand, a sand with silt in it, 0.63 of the clean sand (not the bare silt and
	// clay on the submerged stones: see the header).
	const clean = floorSand( broad, detail, float( 1 ) );
	const sand = clean.mul( mix( float( 0.63 ), float( 1 ), bed.y ) );
	// the reefs' own sand at their feet, its edge frayed by the detail's lumps, its rubble darker
	const skirt = smoothstep( 0.3, 0.7, reef.x.add( detail.x.sub( 0.5 ).mul( 0.5 ) ) );
	const reefSand = clean.mul( mix( float( 1 ), float( REEF_RUBBLE ), smoothstep( 0.45, 0.75, detail.y ) ) );
	// the hard ground, its edge frayed by the detail's lumps and the low noise
	// (none where its share is 0: the noise frays an edge, it lays nothing on open sand)
	const hard = smoothstep( 0.35, 0.65, ground.x.add( detail.x.sub( 0.5 ).mul( 0.45 ) ).add( wander.mul( 0.5 ) ) ).mul( smoothstep( 0, 0.15, ground.x ) );
	// of it the island's rock, its tone mottled (FOOT_ROCK); the ground among a group of stones is
	// the sand
	const rocky = hard.mul( smoothstep( 0.25, 0.75, ground.y ) );
	const rock = turfedRock( detail.y.mul( 0.6 ).add( broad.mul( 0.4 ) ) );
	// (a reef's sand gathers on the sand round it, not on the rock it stands on)
	const albedo = mix( mix( sand, rock, rocky ), reefSand, skirt.mul( float( 1 ).sub( rocky ) ) );
	return { albedo, coarse: skirt.max( rocky.mul( 0.7 ) ) };

}
