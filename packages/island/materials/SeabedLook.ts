import type * as THREE from 'three/webgpu';
import { If, float, vec3, mix, smoothstep } from 'three/tsl';
import { FLOOR_ALBEDO } from '../world/SeabedTile.ts';

// The sea floor's colour: sand, seagrass, rubble and the reefs' sand from measured reflectances, for its material.

// The rubble's tones against the gravel's: RUBBLE_TONE only carries the dry rock's tone onto the
// floor. The island's rock, about 0.25 dry, 0.94 of it under the water (TerrainMaterial.ts
// SUBMERGED_ROCK, which is where the submerged stone darkens), under a film of algae near 0.06 over
// about three quarters of it, comes to about 0.10 on average, three times the gravel's tones at the
// floor's gain (2.2 to 4.4 for a cover of 0.9 to 0.5).
const RUBBLE_TONE = 3.0;
// The rubble in the reefs' own sand (life/ReefMap.ts) wears a turf of algae, darker than the sand
// between: its share of the clean sand's colour.
const REEF_RUBBLE = 0.78;

type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;
type F = THREE.Node<'float'>;

// the clean sand's spread about its mean (FLOOR_ALBEDO.sand), its low and high ends
const SAND_SPREAD = [ 0.785, 1.215 ] as const;
// The floor's hard ground (world/Bathymetry.ts `seabedBeds`: the rock that stands through the
// sand): a pavement of dead coral rock under a
// turf of filamentous algae grazed short, with bare carbonate and the pink crusts of coralline algae
// in it. A turf of algae reflects about as little as a brown coral does, far less than the sand
// (Hochberg, Atkinson and Andréfouët 2003, Remote Sens. Environ. 85:159; life/FloorSpecies.ts). The
// values are ours, linear: the pavement's mean an olive-brown about a third of the sand's (PAVEMENT),
// mottled by MOTTLE over a few metres and a few decimetres (the grazed and crusted patches paler,
// the thick turf darker); the crest its darkest band, where the turf grows thickest under the surge
// (CREST); the rubble of broken colonies on the slopes' sand paler, about half the sand's, pale
// fragments under a thinner turf (RUBBLE_GROUND).
const PAVEMENT = [ 0.17, 0.15, 0.1 ] as const, CREST = [ 0.1, 0.088, 0.066 ] as const, RUBBLE_GROUND = [ 0.3, 0.265, 0.2 ] as const;
const MOTTLE = [ 0.72, 1.28 ] as const;

/** The floor's sand (under the water; see `seabedAlbedo`): `silt` 1 for the clean sand, 0.63 for the
 * basin's silted sand. The beaches' sand is the same sand (BeachSand.ts). */
export function floorSand( broad: F, detail: V3, silt: F ): V3 {

	const mean = vec3( ...FLOOR_ALBEDO.sand );
	return mix( mean.mul( SAND_SPREAD[ 0 ] ), mean.mul( SAND_SPREAD[ 1 ] ), smoothstep( 0.1, 0.9, detail.z.mul( 0.23 ).add( broad.mul( 0.87 ) ) ) )
		.mul( detail.y.mul( 0.1 ).add( 0.95 ) ).mul( silt );

}

// The sea floor's colour, for its material (TerrainMaterial's seabed). The seagrass and the rubble
// take FLOOR_ALBEDO's gain alike; the ground bounce and the ambient probes read it too. Each is a
// measured reflectance worked into linear sRGB:
// - the sand a clean coral sand, a reef's carbonate sand (the broken skeletons of corals, shells,
//   foraminifera and calcareous algae), pale cream: its mean (FLOOR_ALBEDO.sand) is the "sand"
//   bottom reflectance measured under the water in a coral reef's lagoon by Maritorena, Morel and
//   Gentili 1994 (Limnol. Oceanogr. 39:1689, their Figure 6), integrated against the CIE 1931
//   2-degree observer under D65 over 380 to 780 nm (tools/render/spectrum-rgb.py): ( 0.566, 0.447,
//   0.327 ), red over green 1.27, blue over green 0.73. It varies by SAND_SPREAD about that mean.
//   The basin's floor is silted sand, a sand with silt in it, 0.63 of the clean sand; it is not the
//   measured silt and clay (about 5 %), which films the submerged stones (TerrainMaterial.ts);
// - the seagrass our reading of the eelgrass measured in Werdell & Roesler 2003 (Limnol. Oceanogr.
//   48:557);
// - the rubble the island's rock under the water (its tone by RUBBLE_TONE, its darkening under the
//   water TerrainMaterial.ts SUBMERGED_ROCK's) mostly under a film of algae;
// - the reefs' own sand at their feet: the clean sand, never silted nor grown over, its rubble
//   darker (REEF_RUBBLE);
// - the reef's hard ground, the pavement of the reef flat, the crest and the spurs and the rubble of
//   the slopes (PAVEMENT), under the meadow and the reefs' sand.
//   bed:      seagrass cover and pale-sand share, baked per vertex (Bathymetry's seabedBeds)
//   ground:   the reef's hard ground's share and its tone (0 rubble, 0.5 pavement, 1 the crest),
//             baked per vertex (Bathymetry's seabedBeds)
//   reef:     the reefs' own sand and their grazing halo (life/ReefMap.ts): the sand's share, and
//             the share of the meadow grazed bare
//   broad:    the sand's broad variation (the detail textures' normalsB alpha, some 77 m a tile)
//   detail:   the tiled detail heights (r rock, g moss cushions, b sand ripples), or their means
//   shore:    the distance to the shoreline (m)
//   wander:   a low noise round 0 over a few metres, already in the material's hands
//   gravelAt: samples the gravel at a rate (tiles a metre) under a rotation and offset, at an
//             explicit level, so it can be called inside the apron's branch
// Returns the albedo with the seagrass share and `rubble`, the rubble's or the reefs' coarse sand's
// (the material bends its normal by both), `stones`, the share of the point that is a stone rather
// than the sand between them, and `relief`, the height of the stones over the sand (the material
// takes their slope from its screen derivatives, outside the branch).
export function seabedAlbedo( bed: V2, ground: V2, reef: V2, broad: F, detail: V3, shore: F, wander: F, gravelAt: ( rate: number, c: number, sn: number, at: number ) => V4 ): { albedo: V3; grass: F; rubble: F; stones: F; relief: F } {

	// Broad sand colour carries the shallows; low-relief ripples stay subordinate so the
	// ocean does not look like a transparent lid over an engraved, striped floor. The clean sand
	// averages FLOOR_ALBEDO.sand over its spread (its high end about 1.55 times its low); the basin's
	// floor is silted sand, a sand with silt in it, 0.63 of the clean sand (not the bare silt and
	// clay on the submerged stones: see the header).
	const clean = floorSand( broad, detail, float( 1 ) );
	const sand = clean.mul( mix( float( 0.63 ), float( 1 ), bed.y ) );
	// seagrass beds: dark olive meadows whose edges fray over a few decimetres (a meadow's edge is a
	// sharp step from leaves to bare sand, not a gradient), about ( 0.048, 0.059, 0.024 ) on average
	// (see the header); grazed bare round the reefs
	const grass = smoothstep( 0.4, 0.6, bed.x.mul( float( 1 ).sub( reef.y ) ).add( detail.x.sub( 0.5 ).mul( 0.35 ) ) );
	const grassC = mix( vec3( 0.198, 0.243, 0.099 ), vec3( 0.297, 0.365, 0.149 ), detail.y ).mul( FLOOR_ALBEDO.gain );
	// the reefs' own sand at their feet, its edge frayed by the detail's lumps, its rubble darker
	const skirt = smoothstep( 0.3, 0.7, reef.x.add( detail.x.sub( 0.5 ).mul( 0.5 ) ) );
	const reefSand = clean.mul( mix( float( 1 ), float( REEF_RUBBLE ), smoothstep( 0.45, 0.75, detail.y ) ) );
	// the reef's hard ground under the meadow and the reefs' sand, its edge frayed by the detail's
	// lumps and the low noise, its tone mottled (PAVEMENT)
	// (none where its share is 0: the noise frays an edge, it lays no rock on open sand)
	const hard = smoothstep( 0.35, 0.65, ground.x.add( detail.x.sub( 0.5 ).mul( 0.45 ) ).add( wander.mul( 0.5 ) ) ).mul( smoothstep( 0, 0.15, ground.x ) );
	const tone = mix( mix( vec3( ...RUBBLE_GROUND ), vec3( ...PAVEMENT ), smoothstep( 0.1, 0.5, ground.y ) ), vec3( ...CREST ), smoothstep( 0.55, 0.95, ground.y ) );
	const rock = tone.mul( mix( float( MOTTLE[ 0 ] ), float( MOTTLE[ 1 ] ), smoothstep( 0.2, 0.8, detail.y.mul( 0.6 ).add( broad.mul( 0.4 ) ) ) ) );
	// (a reef's sand gathers on the sand round it, not on the pavement it stands on)
	const albedo = mix( mix( mix( sand, rock, hard ), grassC, grass ), reefSand, skirt.mul( float( 1 ).sub( hard ) ) ).toVar();
	const relief = float( 0 ).toVar(), stones = float( 0 ).toVar();
	// rubble shed from the cliffs: an apron of stones round the foot, gone by 2 to 4 m from the shore
	// on the dark floor and by little over a metre on the shelf's pale flats, its edge wandering so
	// it never follows the coast as a band. Only its fragments pay for the stones. They come from
	// three layers of the gravel, 0.1 to 0.35 m and a few larger, about half the floor between them:
	// where two stones overlap the taller stands, so they meet as stones do rather than cut each
	// other. Their blend to the sand spans the rim, and the bed between them is silted a little
	// darker than the clean sand. The tones keep close, a low mottle of grey-brown with the olive film
	// of algae and diatoms the submerged stones wear (TerrainMaterial); the eye takes the stones from
	// their lit and shaded sides. As the apron thins the level rises, so the sand buries them.
	const flat = smoothstep( 0.7, 0.9, bed.y );
	const apron = float( 1 ).sub( smoothstep( mix( 1.4, 0.2, flat ), mix( broad.mul( 2 ).add( 2.2 ), 1.3, flat ), shore.add( wander.mul( 5 ) ) ) ).toVar();
	If( apron.greaterThan( 0 ), () => {

		const small = gravelAt( 0.13, 1, 0, 0.13 ), middle = gravelAt( 0.085, 0.6, 0.8, 0.37 ), large = gravelAt( 0.05, - 0.8, 0.6, 0.71 );
		// the layer's first stones (no cover in G) stand a little paler than its next ones
		const toneOf = ( layer: V4, tone: number ) => mix( float( tone * 1.2 ), float( tone ), smoothstep( 0, 0.5, layer.y ) );
		const overLarge = smoothstep( - 0.06, 0.06, middle.z.sub( large.z ) );
		const under = mix( large.z, middle.z, overLarge ), underTone = mix( toneOf( large, 0.185 ), toneOf( middle, 0.175 ), overLarge );
		const overUnder = smoothstep( - 0.06, 0.06, small.z.sub( under ) );
		const height = mix( under, small.z, overUnder ).toVar(), tone = mix( underTone, toneOf( small, 0.195 ), overUnder );
		const level = mix( float( 1.05 ), float( 0.05 ), smoothstep( 0, 0.4, apron ) ).toVar();
		const crown = smoothstep( level, level.add( 0.5 ), height ).mul( 0.3 ).add( 0.7 );
		const value = tone.mul( detail.x.sub( 0.5 ).mul( 0.4 ).add( 1 ) ).mul( crown );
		const film = mix( vec3( 1 ), vec3( 0.84, 0.74, 0.46 ), smoothstep( 0.45, 0.75, detail.y ).mul( 0.4 ) );
		const stone = vec3( 1, 0.95, 0.84 ).mul( value ).mul( film ).mul( RUBBLE_TONE * FLOOR_ALBEDO.gain );
		stones.assign( smoothstep( level, level.add( 0.45 ), height ) );
		albedo.assign( mix( albedo.mul( mix( float( 1 ), float( 0.85 ), apron ) ), stone, stones ) );
		relief.assign( height.sub( level ).max( 0 ) );

	} );
	return { albedo, grass, rubble: apron.max( skirt ).max( hard.mul( 0.7 ) ), stones, relief };

}
