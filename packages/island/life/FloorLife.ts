import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { type Shared, type WaveMaps, type OceanFFT, runSteps } from '../../render/index.ts';
import { fbm2, hash3i, mulberry32, smoothstep, type Rng } from '../../render/data.ts';
import type { Rock } from '../world/types.ts';
import { makeRockSDF, rockExtent } from '../world/Stones.ts';
import type { SeaHabitat } from './SeaHabitat.ts';
import type { SeaEcology } from './SeaEcology.ts';
import * as G from './FloorGeometry.ts';
import * as FS from './FloorSpecies.ts';
import { haloAt, reefMapSteps, type ReefFootprint, type ReefMap } from './ReefMap.ts';
import { LOD_PIXELS, MAX_EXCURSION, TALL_PHASE, WARP_PHASE, makeFloorMaterial, seagrassPaint, sargassumPaint, coralPaint, poritesPaint, microatollPaint, softCoralPaint, seaFanPaint, urchinPaint, rockPaint, seaCucumberPaint, giantClamPaint, type FloorPainter, type FloorSwell } from './FloorMaterial.ts';

// The sea floor's fixed life.
//
// The sea floor's fixed life: the seagrass meadows, and the fringing reef round a warm island
// (stony and soft corals, sea fans, Sargassum, giant clams, long-spined urchins, sea cucumbers),
// each at its real size, on the substrate and at the depths it grows on (FloorSpecies.ts,
// FloorGeometry.ts), laid out from the sea's ecology (SeaEcology.ts) on the floor's own zones
// (Seabed.ts SeaZones, read through SeaHabitat.ts):
//   - the seagrasses (Thalassia hemprichii and Cymodocea rotundata, in patches of one or the other)
//     wherever the floor's seagrass cover is (Bathymetry.ts seabedBeds: the meadows on the
//     shallows' sand; the blades alone draw them, the sand under them is the bed's), a clump of
//     shoots per cell of a 0.3 m grid with the cover's chance, the clumps overlapping into a closed
//     meadow
//   - on the stones (at the cliffs' feet and farther out, Stones.ts), sessile life needs a hard
//     surface: points on each stone's surface (its own SDF) facing up or out, their number with the
//     stone's area, each given the kind its depth, slope and swell suit (`pick`), kept apart by the
//     kinds' sizes. Sargassum in a few clumps on the shallow rock's edges, a golden brown (an
//     acoustic survey of Sargassum beds off Yamaguchi found them from 0 to 11 m, most often round
//     5 m: Journal of the Marine Acoustics Society of Japan 42(1); here it keeps to the shallowest
//     few metres, a few patches and no bed, so it never covers the reef flat as noise), held a
//     quarter of the water's depth under the surface (`fit`); table and branching Acropora on tops
//     and upper faces to about 9 m, most where it is calmer; massive Porites lower; soft corals
//     (Dendronephthya) and sea fans on the steeper faces and deeper, the fans turned across the
//     swell (a gorgonian grows broadside to the water's motion, to filter it); long-spined urchins
//     at the stones' feet, a few together; and a sea cucumber or two (Holothuria leucospilota), its
//     rear tucked under the stone's edge and its front out over the sand, as the species keeps to
//     rock and rubble (Hamamoto et al. 2022, PeerJ 10:e14181, found its density correlated with the
//     rubble's cover)
//   - last on a stone, in the gaps the rest leave on its sunlit top, a small giant clam (Tridacna
//     maxima) now and then, set in the rock from one to five metres, where the light its mantle's
//     symbiotic algae live on is strongest (CLAM_DEPTH)
//   - on the sand between the reef's features, the rubble's outcrops (SeaEcology.ts `outcrops`):
//     piles of angular rock blocks a metre or two across (`outcrops`), their upper sides crowded
//     with the same settlers at the outcrop's depth, encrusting sponges on their shaded sides
//     (FloorMaterial.ts `rockPaint`), urchins and sea cucumbers at its foot
//   - the reef's ground (`communities`, SeaHabitat.ts `reefCover`), laid out from large to small, as
//     a reef is read from above: few large forms, their colonies clustered round them, the space
//     between them deliberate. The zone sets how much the colonies cover (on the reef flat some
//     tenths, the bommies, the spurs and the patch reefs most of it; none in the sand pools and
//     sheets, the grooves, the channels or a meadow); community patches 5 to 30 m across, one kind
//     dominant in each (massive Porites where the swell is strong and on the bommies, tables or
//     branching Acropora in the calm, a few Sargassum patches on the crest), bare rock and sand
//     between; in each patch the large forms first (Porites heads one to five metres across,
//     microatolls in the moat, tables of one and a half to three), then the colonies round their
//     edges and through the stands, kept apart by their sizes; last the small life, only within
//     SMALL.reach of the coast and drawn only near the camera (FloorKind `reach`). See PATCH. A
//     share of the stony corals' colonies is dead, standing and grown over with algal turf
//     (FloorKind `dead`); the tables overlap in tiers, each plate raised on its stalk to clear the
//     plates round it, and each with its own outline (FloorKind `tiers`, `warp`); each Porites head
//     has its own outline and height (`warp`, `tall`)
//   - round every reef (the stones', the outcrops, the large coral forms) the floor it changes: its
//     own pale sand at its foot and its grazing halo in a meadow (ReefMap.ts), stamped
//     into the map the floor's material reads; the seagrass keeps out of the halos.
// The seagrass is drawn no deeper than MEADOW_DEPTH: deeper, the floor's tint shows the meadow.
// Everything is a function of the land (the ecology's fields, the floor's zones, the stones) and
// fixed seeds, laid out once at load. Nothing integrates: the sway is a function of the scene clock
// (FloorMaterial.ts), so the test mode needs nothing of it (docs/reference/test-mode.md).
//
// The tier's `seaFloor` (Quality.ts) sets the share of the living colonies laid out: below 1, each is
// kept or left by a hash of its place (`write`), the reef's cost falling with it, and the settlers
// kept grow to keep the reef's cover (up to THIN_GROW); the seagrass, which costs little, and the
// rock blocks are laid out whole.
//
// Drawn as one instanced mesh per kind, its buffers of a fixed capacity (a layout past a kind's
// capacity is thinned evenly, with a warning), in the world's group, so the refracted sun's map
// shades it (RefractedSun.ts bindTerrain) and the opaque prepass takes it (OpaquePrepass.ts). It
// casts no shadow. Each kind's colonies are kept sorted by CELL metres square of the floor, and only
// the squares that can lie in the camera's view are drawn (`update`). Every kind has a far level
// too, a model of a fifteenth to two fifths of the triangles (the Sargassum's, of a fortieth: one
// card for every two of its laterals' leaves; the soft coral's and the sea fan's, of a twenty-fifth:
// their main limbs thickened and the soft coral's polyp bundles gathered): each instance is drawn by
// the level its screen size picks (FloorMaterial.ts LOD_PIXELS; the Sargassum's own `lodPixels`,
// three times that, as its leaves, some 1.5 cm across on a plant over a metre tall, are under a
// pixel wide at LOD_PIXELS). The far level's mesh draws every colony in view; the near level's only
// those near enough to want it, copied into its own instances each frame
// (tools/island/sea-draws.mjs counts them).

type Range = readonly [ number, number ];

// (`lift`: a plate's tier, `tiers`)
interface Site { x: number; y: number; z: number; scale: number; up: THREE.Vector3; yaw: number; seed: number; morph: number; lift?: number }

// A kind whose plates stand in tiers (`tiers`): its form at scale 1 (m; FloorGeometry.ts TABLE_FORM),
// its reach round the stalk by the angle in its own frame, and the most a tier raises its plate.
interface TierForm { stalk: number; stalkRadius: number; below: number; above: number; reach: number; reachAt: ( a: number ) => number; most: number }

export interface FloorKind {
	name: string;
	palette: FS.FloorPalette; paint: FloorPainter;
	// the model; a kind with `lod` has a far level too (`geometry( true )`), drawn while the colony
	// spans fewer than `lodPixels` on screen (FloorMaterial.ts LOD_PIXELS if not set: a kind whose near
	// level's detail is much finer than its size, as the Sargassum's leaves, switches later)
	geometry: ( far?: boolean ) => THREE.BufferGeometry; lod?: boolean; lodPixels?: number;
	// a ribbon's full width at scale 1 (m), for the far widening; double-sided ribbons
	thin?: number; doubleSided?: boolean;
	// a canopy of small leaves (FloorMaterial.ts `canopy`): the height at scale 1 (m) of the plane
	// through its top on which its leaves read the caustics once they are a pixel or two on the
	// screen, and a leaf's width at scale 1 (m), against which their size on the screen is measured
	canopy?: { height: number; leaf: number };
	capacity: number;
	// laid out whole at any density (the tier's `seaFloor`): the seagrass, which costs little, and the
	// rock blocks, round which the reef map draws its rings
	whole?: boolean;
	// the length (m) over which a part bends with the water (FloorMaterial.ts)
	stiffness: number;
	scale: Range;
	// on a stone: the footprint's radius at scale 1 (m), the depth range (m) and the slope (the
	// surface normal's y) it grows on, its weight there, and how far it leans from the surface's
	// normal to the vertical
	radius: number;
	depth?: Range; slope?: Range; weight?: number; upright?: number;
	// its weight's factor where the swell at the bed is still and where it is strongest
	// (SeaEcology.ts `wave`, 0 .. 1), linear between: Sargassum holds the exposed rock, the stony corals
	// the sheltered
	wave?: Range;
	// turned broadside to the swell
	acrossSwell?: boolean;
	// a kind that grows in stands of its own (STAND_CELL)
	stand?: boolean;
	// the share of two colonies' summed radii kept between two of this kind (their branches
	// interlocking in a thicket); the layout's own share if not set
	crowd?: number;
	// the share of its colonies that are dead, standing and grown over with algal turf: painted with
	// the palette's last morph (FloorSpecies.ts)
	dead?: number;
	// the model's height at scale 1 (m), for a kind that reaches up into the water: its scale is held
	// to leave a quarter of the water over it (`fit`)
	height?: number;
	// each colony's own outline and height (FloorMaterial.ts `warp`, `tall`), and the plates' tiers
	// (`tiers`)
	warp?: number; tall?: number; tiers?: TierForm;
	// the model's height at scale 1 (m) the reef's communities hold under the surface (`heightOf`)
	rise?: number;
	// the small life's: drawn only within this distance of the camera (m)
	reach?: number;
}

const TAU = Math.PI * 2;
const _eye = new THREE.Vector3();
// the least gap between two plates in tiers (m), and the shares of its scale a table tries in turn
// where it does not fit: `tiers`
const TIER_GAP = 0.01, TIER_SHRINK = [ 1, 0.7, 0.5 ] as const;
// a number in [0, 1) from a site's random number
const hashUnit = ( seed: number ) => mulberry32( Math.floor( seed * 4294967296 ) ^ 0x71e5 )();
// The reef's communities (`communities`), laid out from large to small.
//   - PATCH: the floor is cut into patches about `cell` metres apart (a jittered Voronoi diagram, its
//     domain warped by `warp` metres so the outlines wander), and each patch is a community of one
//     kind, or bare. A patch holds a community with the chance the zone's cover asks for: the cover
//     (SeaHabitat.ts `reefCover`) over `core`, the share of an occupied patch its colonies cover, so
//     the zone's cover holds over the patches and the rest is bare rock or sand (on the reef flat
//     some two patches in five; the bommies, spurs and patch reefs nearly all). The communities
//     (COMMUNITY) are weighed at a point by its depth, the swell at the bed and the zone, and the
//     patch's random number picks one, so a patch changes community only where the habitat does.
//     Toward the patch's edge (`edge`: m inside it, none at the first, full at the second) its
//     colonies thin out, leaving the sand channels and bare rock between patches.
//   - LARGE: in each patch the large forms first, a candidate a `cell` square, nearest the patch's
//     middle (`middle`: m inside it over which their chance rises): massive Porites heads (`head`:
//     their scale, about their width in metres) where the swell is strong and on the bommies; in the
//     moat a microatoll instead where one grown up to the low water (MICROATOLL) takes a size in
//     `micro`; table Acropora (`table`) in the calm. Kept apart by `apart` of their summed radii.
//   - MEDIUM: then the colonies round them, a candidate a `cell` square, likelier the nearer a large
//     form's edge (`near`: m over which that falls by e), so corals crowd round the heads, and filling
//     the stands of tables and branching Acropora; their chance far from a large form and next to
//     one by the community (MEDIUM_CHANCE), their kinds by the community too, their scales by kind.
//   - SMALL: last the small life, urchins, sea cucumbers, giant clams, soft corals and fans, only
//     within `reach` metres of the coast and `depth` metres deep (a candidate a `cell` square), where
//     the island's views come close enough to see them; drawn only near the camera (FloorKind
//     `reach`).
// Each colony's scale is held so a quarter of the water stays over it (`heightOf`).
const PATCH = { cell: 13, warp: 5, core: 0.55, edge: [ 0.4, 2.4 ], salt: 0x9a7c } as const;
const LARGE = { cell: 2.6, chance: 0.45, middle: [ 1, 4 ], head: [ 1.6, 5 ], micro: [ 1.6, 5 ], table: [ 1.5, 3 ], apart: 1.15 } as const;
const MEDIUM = { cell: 0.8, near: 1.4 } as const;
const SMALL = { cell: 0.7, reach: 45, depth: 14 } as const;
// a microatoll's top under the sea's mean level (m): about where the lowest tides leave it
const MICRO_TOP = [ 0.45, 0.7 ] as const;
// the communities, and the chance of a medium colony in a patch of each, at a large form's edge and
// away from one ( [ far, near ] )
const COMMUNITY = { massive: 0, tables: 1, branching: 2, sargassum: 3 } as const;
const MEDIUM_CHANCE = [ [ 0.06, 0.76 ], [ 0.3, 0.7 ], [ 0.62, 0.82 ], [ 0.5, 0.5 ] ] as const;
// the square (m) the colonies are kept in for drawing only those in view
const CELL = 16;
// the salt of the hash that keeps a colony at a density under 1
const THIN_SALT = 0x5eaf;
// the most a settler kept at a density under 1 grows (`write`)
const THIN_GROW = 1.3;
// the shallowest and the deepest the seagrass's shoots are drawn at (m): `meadow` (the beds' cover
// already ends by then: Bathymetry.ts SEAGRASS_DEPTH)
const MEADOW_SHALLOW = 0.4, MEADOW_DEPTH = 9;
// the deepest the sea cucumbers lie (m)
const CUCUMBER_DEPTH = 11;
// the height (m) above which a stone's faces are out of the water too often for anything to settle
const DRY = - 0.4;
// The small giant clams on the stones (`clamShare`, laid out after every other settler): the depths
// (m) they live at, faded over a metre or two at each end as `pick` fades a kind; the least slope (the
// surface normal's y) they sit on; and how many a square metre of such rock takes where nothing else
// grows: few, a turquoise speck here and there, as the reef's own (`communities`).
const CLAM_DEPTH = [ 1, 5 ] as const;
const CLAM_SLOPE = 0.6;
const CLAM_COVER = 0.04;
// the share of the clams' cover at `depth` (m)
const clamShare = ( depth: number ) => smoothstep( CLAM_DEPTH[ 0 ] - 0.5, CLAM_DEPTH[ 0 ] + 0.5, depth ) * ( 1 - smoothstep( CLAM_DEPTH[ 1 ] - 1, CLAM_DEPTH[ 1 ] + 1, depth ) );
// The stands on the stones and the outcrops (`standAt`, `pick`). The kinds with a `stand` grow in
// stands of their own, as the coral communities of a fringing reef do, with bare rock between them.
// The rock is cut into cells of about STAND_CELL metres (a jittered Voronoi diagram, its domain warped
// by STAND_WARP metres so the stands' outlines wander), and each cell has a random number: at a
// point, the stand kinds that could grow there are laid end to end by their weights and the cell's
// number picks one, so a kind holds about its weight's share of the cells and a cell changes kind only
// where the habitat does (across the depths, the slopes, the swell). A settler is picked by the
// weights as before, and a stand kind picked is the stand's own with STAND_SHARE: the kinds that grow
// singly (the massive Porites, the soft corals and the fans) keep their share, scattered through the
// stands. Within STAND_GAP metres of a cell's edge the stand kinds thin out to none.
const STAND_CELL = 9;
const STAND_WARP = 6;
const STAND_SHARE = 0.85;
const STAND_GAP = [ 0.2, 1.1 ] as const;
const STAND_SALT = 0x57a0;
/** The cell of a jittered Voronoi diagram of `cell` metres at ( x, z ), its domain warped by `warp`
 * metres: its two random numbers, and how far inside the cell the point lies (m: half the difference
 * of its distances to the nearest two cells' centres). */
function voronoi( x: number, z: number, cell: number, warp: number, salt: number ): { u: number; v: number; inside: number } {

	const wx = x + warp * fbm2( x * 0.08 + 5.3, z * 0.08 - 1.7, 2 );
	const wz = z + warp * fbm2( x * 0.08 - 7.9, z * 0.08 + 3.1, 2 );
	const i0 = Math.floor( wx / cell ), j0 = Math.floor( wz / cell );
	let d1 = Infinity, d2 = Infinity, bi = 0, bj = 0;
	for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

		const cx = ( i + 0.15 + 0.7 * hash3i( i, j, salt ) ) * cell, cz = ( j + 0.15 + 0.7 * hash3i( i, j, salt + 1 ) ) * cell;
		const d = Math.hypot( cx - wx, cz - wz );
		if ( d < d1 ) {

			d2 = d1; d1 = d; bi = i; bj = j;

		} else if ( d < d2 ) d2 = d;

	}
	return { u: hash3i( bi, bj, salt + 2 ), v: hash3i( bi, bj, salt + 3 ), inside: ( d2 - d1 ) / 2 };

}
const standAt = ( x: number, z: number ) => voronoi( x, z, STAND_CELL, STAND_WARP, STAND_SALT );
// the share of a band of depths (m) from a to b, faded over a metre or two at each end as `pick` fades
// a kind
const band = ( depth: number, a: number, b: number ) => smoothstep( a - 0.5, a + 0.5, depth ) * ( 1 - smoothstep( b - 1, b + 1, depth ) );
// a colony's height factor (FloorMaterial.ts `tall`) from its random number, as the shader takes it
const tallOf = ( K: FloorKind, seed: number ) => 1 + ( K.tall ?? 0 ) * ( 2 * ( ( Math.fround( seed ) * TALL_PHASE ) % 1 ) - 1 );
const between = ( rng: Rng, r: Range ) => r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * rng();
// a kind's scale held under the surface at `depth` (a kind with a `height`); 0 where even its least
// would not fit
const fit = ( K: FloorKind, scale: number, depth: number ) => {

	if ( ! K.height ) return scale;
	const s = Math.min( scale, 0.75 * depth / K.height );
	return s >= K.scale[ 0 ] * 0.7 ? s : 0;

};
// an integer seed from a cell's hash
const seedOf = ( i: number, j: number, salt: number ) => Math.floor( hash3i( i, j, salt ) * 4294967296 );

/** A kind's material over its near model `near`, its extent from the origin `extent` (m), as the
 * floor makes it (also tools/render/wgsl-build's floor-life entry). */
export function floorMaterial( K: FloorKind, near: THREE.BufferGeometry, extent: number, shared: Shared, waveMaps: WaveMaps, swell: FloorSwell ): THREE.MeshStandardNodeMaterial {

	return makeFloorMaterial( { name: K.name, palette: K.palette, paint: K.paint, thin: K.thin, doubleSided: K.doubleSided, canopy: K.canopy, lod: K.lod ? { extent, pixels: K.lodPixels ?? LOD_PIXELS } : undefined, baked: near.hasAttribute( 'aLight' ), warp: K.warp, tall: K.tall, lift: K.tiers?.stalk, reach: K.reach, shared, waveMaps, swell } );

}

/** The kinds of the floor's fixed life, as the page builds them (also tools/render/wgsl-build's
 * floor-life entry). */
export function floorKinds(): FloorKind[] {

	return [
		{
			name: 'thalassia', whole: true, palette: FS.THALASSIA, paint: seagrassPaint( FS.THALASSIA.rough ), geometry: ( far ) => G.seagrassGeometry( 'thalassia', far ), lod: true,
			thin: 0.007, doubleSided: true, capacity: 26000, stiffness: 0.1, scale: [ 0.6, 1.3 ], radius: 0.15,
		},
		{
			name: 'cymodocea', whole: true, palette: FS.CYMODOCEA, paint: seagrassPaint( FS.CYMODOCEA.rough ), geometry: ( far ) => G.seagrassGeometry( 'cymodocea', far ), lod: true,
			thin: 0.003, doubleSided: true, capacity: 16000, stiffness: 0.06, scale: [ 0.7, 1.3 ], radius: 0.12,
		},
		{
			name: 'sargassum', palette: FS.SARGASSUM, paint: sargassumPaint( FS.SARGASSUM.rough ), geometry: G.sargassumGeometry, lod: true, lodPixels: 180,
			doubleSided: true, canopy: { height: G.FLOOR_HEIGHT.sargassum * 0.7, leaf: 0.011 }, capacity: 3000, stiffness: 0.3, scale: [ 0.7, 1.4 ], radius: 0.3,
			depth: [ 0.8, 4.5 ], slope: [ 0.5, 1 ], weight: 0.5, upright: 0.85, wave: [ 0.6, 1.4 ], height: G.FLOOR_HEIGHT.sargassum, stand: true,
		},
		{
			name: 'table coral', palette: FS.TABLE_CORAL, paint: coralPaint( FS.TABLE_CORAL.rough, 90, 0.82, 90 ), geometry: G.tableCoralGeometry, lod: true,
			capacity: 4000, stiffness: 1e3, scale: [ 0.8, 3 ], radius: 0.45, rise: 0.4,
			depth: [ 2, 9 ], slope: [ 0.7, 1 ], weight: 0.8, upright: 0.85, wave: [ 1.25, 0.65 ], stand: true, dead: 0.12,
			warp: 0.12, tiers: { ...G.TABLE_FORM, reachAt: G.tableReach, most: 0.2 },
		},
		{
			name: 'branching coral', palette: FS.BRANCHING_CORAL, paint: coralPaint( FS.BRANCHING_CORAL.rough, 140, 0.4 ), geometry: G.branchingCoralGeometry, lod: true,
			capacity: 12000, stiffness: 1e3, scale: [ 0.85, 2.1 ], radius: 0.27, rise: 0.32,
			depth: [ 1.8, 10 ], slope: [ 0.45, 1 ], weight: 1.6, upright: 0.75, wave: [ 1.25, 0.65 ], stand: true, crowd: 0.5, dead: 0.12,
		},
		{
			name: 'massive coral', palette: FS.MASSIVE_CORAL, paint: poritesPaint( FS.MASSIVE_CORAL.rough, FS.MASSIVE_CORAL.main[ FS.MASSIVE_CORAL.main.length - 1 ] ), geometry: G.massiveCoralGeometry, lod: true,
			capacity: 6000, stiffness: 1e3, scale: [ 0.5, 5 ], radius: 0.5, rise: 0.42,
			depth: [ 3, 13 ], slope: [ 0.35, 1 ], weight: 0.3, upright: 0.4, wave: [ 1.1, 0.8 ], dead: 0.08, warp: 0.15, tall: 0.25,
		},
		{
			// (laid out by the reef's communities alone: no depth or slope, so `pick` never takes it)
			name: 'microatoll', palette: FS.MASSIVE_CORAL, paint: microatollPaint( FS.MASSIVE_CORAL.rough, FS.MASSIVE_CORAL.main[ FS.MASSIVE_CORAL.main.length - 1 ] ), geometry: G.microatollGeometry, lod: true,
			capacity: 1500, stiffness: 1e3, scale: [ LARGE.micro[ 0 ], LARGE.micro[ 1 ] ], radius: G.MICROATOLL.radius, warp: 0.06,
		},
		{
			name: 'soft coral', palette: FS.SOFT_CORAL, paint: softCoralPaint( FS.SOFT_CORAL.rough ), geometry: G.softCoralGeometry, lod: true,
			capacity: 4000, stiffness: 0.6, scale: [ 0.7, 1.4 ], radius: 0.13, reach: 90,
			depth: [ 4, 15 ], slope: [ 0.1, 0.85 ], weight: 0.9, upright: 0.55,
		},
		{
			name: 'sea fan', palette: FS.SEA_FAN, paint: seaFanPaint( FS.SEA_FAN.rough ), geometry: G.seaFanGeometry, lod: true,
			capacity: 3000, stiffness: 1.2, scale: [ 0.6, 1.4 ], radius: 0.2, reach: 90,
			depth: [ 5, 16 ], slope: [ 0.1, 0.8 ], weight: 0.8, upright: 0.7, acrossSwell: true,
		},
		{
			name: 'rock blocks', whole: true, palette: FS.ROCK, paint: rockPaint( FS.ROCK.rough, FS.SPONGE ), geometry: G.rockBlockGeometry, lod: true,
			capacity: 8000, stiffness: 1e3, scale: [ 0.5, 2.2 ], radius: 0.5,
		},
		{
			name: 'urchins', palette: FS.URCHIN, paint: urchinPaint( FS.URCHIN.rough ), geometry: G.urchinGeometry, lod: true,
			capacity: 4000, stiffness: 1e3, scale: [ 0.8, 1.2 ], radius: 0.11, reach: 70,
		},
		{
			name: 'sea cucumbers', palette: FS.SEA_CUCUMBER, paint: seaCucumberPaint( FS.SEA_CUCUMBER.rough ), geometry: G.seaCucumberGeometry, lod: true,
			capacity: 2000, stiffness: 1e3, scale: [ 0.7, 1.2 ], radius: 0.12, reach: 70,
		},
		{
			name: 'giant clams', palette: FS.GIANT_CLAM, paint: giantClamPaint( FS.GIANT_CLAM.rough, FS.CLAM_SHELL ), geometry: G.giantClamGeometry, lod: true,
			capacity: 1000, stiffness: 1e3, scale: [ 0.6, 1.25 ], radius: 0.16, upright: 0.7, reach: 70,
		},
	];

}

/** The sea floor's fixed life (see the header). */
export class FloorLife {

	readonly group = new THREE.Group();
	private readonly kinds: FloorKind[];
	private readonly meshes: THREE.Mesh[];
	// each kind's colonies (`store`: place, turn and vary, four floats each), sorted by CELL metres
	// square of the floor (`cells`: a sphere round each cell's colonies, and their range), and the
	// cells the last frame drew (`seen`); the mesh in `meshes` (a kind with two levels: its far
	// level) draws copies of the colonies of the cells in view (`attrs`)
	private readonly store: Record<'iPlace' | 'iTurn' | 'iVary', Float32Array>[] = [];
	private readonly cells: { sphere: THREE.Sphere; start: number; count: number }[][] = [];
	private readonly seen: { list: Int32Array; count: number }[] = [];
	private readonly attrs: Record<'iPlace' | 'iTurn' | 'iVary', THREE.InstancedBufferAttribute>[];
	// a kind with two levels: its near level's mesh, its own instances (`nearAttrs`: those near
	// enough to want it, copied each frame, and which they were, `nearList`), and its model's
	// bounding radius at scale 1 (m)
	private readonly nearMeshes: ( THREE.Mesh | null )[] = [];
	private readonly nearAttrs: ( Record<'iPlace' | 'iTurn' | 'iVary', THREE.InstancedBufferAttribute> | null )[] = [];
	private readonly nearList: { index: Int32Array; count: number }[] = [];
	// each kind's reach round its place at scale 1 (m): its model's bounding sphere's, with its outline
	// and its tiers (the squares' spheres), and the model's alone (its level's screen size)
	private readonly extents: number[] = [];
	private readonly lodExtents: number[] = [];
	private readonly frustum = new THREE.Frustum();
	private readonly _m = new THREE.Matrix4();
	private readonly fft: OceanFFT;
	private readonly swell: FloorSwell = {
		wave: uniform( new THREE.Vector3( 1, 0, 1 ) ), amplitude: uniform( 0 ),
		time: uniform( 0 ), previousTime: uniform( 0 ), pixelAngle: uniform( 0.001 ),
	};
	private shown: Record<string, number> = {};

	private readonly density: number;

	/** `density`: the share of the living colonies laid out (the tier's `seaFloor`, Quality.ts). */
	constructor( ecology: SeaEcology, shared: Shared, waveMaps: WaveMaps, fft: OceanFFT, reefMap: ReefMap, density: number ) {

		this.group.name = 'floor life';
		this.fft = fft;
		this.density = density;
		this.kinds = floorKinds();
		this.attrs = [];
		this.meshes = this.kinds.map( ( K ) => {

			const near = K.geometry();
			near.computeBoundingSphere();
			const extent = near.boundingSphere!.center.length() + near.boundingSphere!.radius;
			this.lodExtents.push( extent );
			this.extents.push( extent * ( 1 + ( K.warp ?? 0 ) ) * ( 1 + ( K.tall ?? 0 ) ) + ( K.tiers?.most ?? 0 ) );
			const material = floorMaterial( K, near, extent, shared, waveMaps, this.swell );
			const attr = () => new THREE.InstancedBufferAttribute( new Float32Array( K.capacity * 4 ), 4 );
			const attrs = { iPlace: attr(), iTurn: attr(), iVary: attr() };
			this.attrs.push( attrs );
			const store = () => new Float32Array( K.capacity * 4 );
			this.store.push( { iPlace: store(), iTurn: store(), iVary: store() } );
			this.cells.push( [] );
			this.seen.push( { list: new Int32Array( 0 ), count: - 1 } );
			const nearAttrs = K.lod ? { iPlace: attr(), iTurn: attr(), iVary: attr() } : null;
			this.nearAttrs.push( nearAttrs );
			this.nearList.push( { index: new Int32Array( K.lod ? K.capacity : 0 ), count: 0 } );
			// a mesh over `base`, its level (0 near, 1 far) in `aLod` for a kind with two levels, over
			// its instances
			const meshOf = ( base: THREE.BufferGeometry, level: number, instances = attrs ) => {

				const geometry = new THREE.InstancedBufferGeometry();
				geometry.index = base.index;
				for ( const a of [ 'position', 'normal', 'aData', 'aSide', 'aLight' ] ) if ( base.hasAttribute( a ) ) geometry.setAttribute( a, base.getAttribute( a ) );
				if ( K.lod ) geometry.setAttribute( 'aLod', new THREE.BufferAttribute( new Float32Array( base.getAttribute( 'position' ).count ).fill( level ), 1 ) );
				for ( const [ a, b ] of Object.entries( instances ) ) geometry.setAttribute( a, b );
				geometry.instanceCount = 0;
				const mesh = new THREE.Mesh( geometry, material );
				mesh.name = K.name;
				mesh.frustumCulled = false;
				mesh.castShadow = false;
				mesh.receiveShadow = true;
				// (the rain's bake would draw its geometry once at the origin; the rain never reaches it)
				mesh.userData.rainBake = false;
				this.group.add( mesh );
				return mesh;

			};
			this.nearMeshes.push( nearAttrs ? meshOf( near, 0, nearAttrs ) : null );
			return meshOf( K.lod ? K.geometry( true ) : near, 1 );

		} );
		const laid = runSteps( this.layout( ecology ) );
		this.apply( laid );
		reefMap.set( laid.map );

	}

	/** How many of each kind grow (the diagnostics). */
	counts(): Record<string, number> {

		return { ...this.shown };

	}

	/** Where each kind grows (the diagnostics' map, tools/island/sea-map.mjs): every `every`-th
	 * colony's ( x, z ), by kind. */
	places( every = 1 ): Record<string, number[]> {

		const out: Record<string, number[]> = {};
		this.kinds.forEach( ( K, i ) => {

			const place = this.store[ i ].iPlace, list: number[] = out[ K.name ] = [];
			for ( let k = 0; k < this.shown[ K.name ]; k += every ) list.push( place[ k * 4 ], place[ k * 4 + 2 ] );

		} );
		return out;

	}

	/** The swell's terms and the clock at scene time `time`, `dt` the clock's step since the last
	 * frame (0 paused); `camera` and `height` (the render's height in pixels) give the pixel's angle;
	 * `view`, the view-projection of all the frame draws under the sea (the camera's without one),
	 * the colonies drawn. */
	update( time: number, dt: number, camera: THREE.PerspectiveCamera, height: number, view?: THREE.Matrix4 ): void {

		const s = this.fft.swellState();
		this.swell.wave.value.set( s.x, s.z, s.omega );
		// a regular wave of the same energy: the significant height over 2 sqrt( 2 )
		this.swell.amplitude.value = s.height / ( 2 * Math.SQRT2 );
		this.swell.time.value = time;
		this.swell.previousTime.value = time - dt;
		const pixelAngle = 2 * Math.tan( THREE.MathUtils.degToRad( camera.fov ) / 2 ) / Math.max( height, 1 );
		this.swell.pixelAngle.value = pixelAngle;
		// a kind's near level draws only the colonies near enough to want it, copied in their order
		// into its own instances; the material still picks each colony's level exactly (the game's
		// views see the reef from some 40 m and more, nearly all of it at the far level, and a near
		// level drawn over every colony spent its vertices on the far ones it collapsed)
		// Only the cells in view are drawn: their colonies copied, in their order, into the mesh's
		// instances, again only when the cells in view change (the horizon's views look away from
		// most of the reef, and every colony drawn costs its vertices three passes over).
		const eye = _eye.setFromMatrixPosition( camera.matrixWorld );
		this.frustum.setFromProjectionMatrix( view ?? this._m.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse ) );
		this.kinds.forEach( ( K, i ) => {

			const from = this.store[ i ], cells = this.cells[ i ], seen = this.seen[ i ];
			let count = 0, same = true;
			for ( let c = 0; c < cells.length; c ++ ) {

				const sphere = cells[ c ].sphere;
				if ( ! this.frustum.intersectsSphere( sphere ) ) continue;
				// (the small life: only the squares within its reach of the camera)
				if ( K.reach && sphere.center.distanceTo( eye ) - sphere.radius > K.reach ) continue;
				if ( count >= seen.count || seen.list[ count ] !== c ) same = false;
				seen.list[ count ++ ] = c;

			}
			if ( count !== seen.count ) same = false;
			seen.count = count;
			if ( ! same ) {

				const to = this.attrs[ i ];
				let n = 0;
				for ( let k = 0; k < count; k ++ ) {

					const C = cells[ seen.list[ k ] ];
					for ( const key of [ 'iPlace', 'iTurn', 'iVary' ] as const ) ( to[ key ].array as Float32Array ).set( from[ key ].subarray( C.start * 4, ( C.start + C.count ) * 4 ), n * 4 );
					n += C.count;

				}
				for ( const a of Object.values( to ) ) {

					a.clearUpdateRanges();
					a.addUpdateRange( 0, n * 4 );
					a.needsUpdate = true;

				}
				( this.meshes[ i ].geometry as THREE.InstancedBufferGeometry ).instanceCount = n;

			}
			// a kind's near level draws only the colonies near enough to want it, copied in their
			// order into its own instances; the material still picks each colony's level exactly (the
			// game's views see the reef from some 40 m and more, nearly all of it at the far level, and
			// a near level drawn over every colony spent its vertices on the far ones it collapsed)
			const near = this.nearMeshes[ i ], to = this.nearAttrs[ i ];
			if ( ! near || ! to ) return;
			const place = from.iPlace;
			// (with a margin for a camera that moves after the update)
			const reach = this.lodExtents[ i ] / ( ( this.kinds[ i ].lodPixels ?? LOD_PIXELS ) * pixelAngle ) * 1.25;
			const list = this.nearList[ i ];
			let m = 0, kept = true;
			for ( let c = 0; c < count; c ++ ) {

				const C = cells[ seen.list[ c ] ];
				for ( let k = C.start; k < C.start + C.count; k ++ ) {

					const dx = place[ k * 4 ] - eye.x, dy = place[ k * 4 + 1 ] - eye.y, dz = place[ k * 4 + 2 ] - eye.z;
					const r = place[ k * 4 + 3 ] * reach;
					if ( dx * dx + dy * dy + dz * dz >= r * r ) continue;
					if ( m >= list.count || list.index[ m ] !== k ) kept = false;
					list.index[ m ++ ] = k;

				}

			}
			if ( m !== list.count ) kept = false;
			list.count = m;
			( near.geometry as THREE.InstancedBufferGeometry ).instanceCount = m;
			if ( kept || m === 0 ) return;
			for ( const key of [ 'iPlace', 'iTurn', 'iVary' ] as const ) {

				const a = from[ key ], b = to[ key ].array as Float32Array;
				for ( let c = 0; c < m; c ++ ) b.set( a.subarray( list.index[ c ] * 4, list.index[ c ] * 4 + 4 ), c * 4 );
				to[ key ].clearUpdateRanges();
				to[ key ].addUpdateRange( 0, m * 4 );
				to[ key ].needsUpdate = true;

			}

		} );

	}

	// ------------------------------------------------------------------ the layout

	private * layout( E: SeaEcology ): Generator<void, FloorLaid> {

		const sites: Site[][] = this.kinds.map( () => [] );
		// the reefs first, each footprint stamped into the reef map (ReefMap.ts), whose halos the
		// meadow's shoots keep out of
		const reefs: ReefFootprint[] = [];
		yield* this.reef( E, sites, reefs );
		yield* this.outcrops( E, sites, reefs );
		yield* this.communities( E, sites, reefs );
		const map = yield* reefMapSteps( reefs );
		yield* this.meadow( E, map, sites );
		const laid: FloorLaid = { store: [], cells: [], counts: [], map };
		for ( let i = 0; i < this.kinds.length; i ++ ) yield* this.write( i, sites[ i ], laid );
		return laid;

	}

	private apply( laid: FloorLaid ): void {

		this.kinds.forEach( ( K, i ) => {

			this.store[ i ] = laid.store[ i ];
			this.cells[ i ] = laid.cells[ i ];
			this.seen[ i ] = { list: new Int32Array( laid.cells[ i ].length ), count: - 1 };
			this.shown[ K.name ] = laid.counts[ i ];
			// (the near level's copies are taken again)
			this.nearList[ i ].count = - 1;

		} );

	}

	// The seagrass meadows: a clump of shoots per grid cell with the cover's chance (Bathymetry.ts
	// seabedBeds: the meadows on the shallows' sand), but in the reefs' grazing halos;
	// the clumps' heights vary little (their shoots' own vary more), so no clump stands apart. Each
	// clump is Thalassia or Cymodocea by a patchy field of the place, the Cymodocea more in the
	// shallowest water (the two grow mixed on a reef flat, in patches of one or the other).
	private * meadow( H: SeaHabitat, map: Uint8Array, sites: Site[][] ): Generator<void, void> {

		const cell = 0.3, B = H.bounds, thalassia = this.index( 'thalassia' ), cymodocea = this.index( 'cymodocea' );
		for ( let j = Math.floor( B.z0 / cell ); j * cell < B.z1; j ++ ) {

			for ( let i = Math.floor( B.x0 / cell ); i * cell < B.x1; i ++ ) {

				const rng = mulberry32( seedOf( i, j, 0xe31 ) );
				const x = ( i + rng() ) * cell, z = ( j + rng() ) * cell;
				const g0 = H.grass( x, z );
				if ( g0 <= 0.15 ) continue;
				const g = g0 * ( 1 - haloAt( map, x, z ) );
				if ( g <= 0.15 || rng() > smoothstep( 0.15, 0.6, g ) ) continue;
				const y = H.floor( x, z ), depth = - y;
				// (no deeper than MEADOW_DEPTH: past it the eye sees the meadow's tint on the floor and
				// not its blades, SeabedLook.ts)
				if ( depth < MEADOW_SHALLOW || depth > MEADOW_DEPTH || H.coast( x, z ) < 1 ) continue;
				const cymo = smoothstep( - 0.2, 0.2, fbm2( x * 0.11 - 3.9, z * 0.11 + 6.2, 2 ) + 0.25 * ( 1.5 - depth ) );
				const k = rng() < cymo ? cymodocea : thalassia, K = this.kinds[ k ];
				// the leaves lengthen a little with the depth (less light, calmer water); a thin edge's
				// shoots are short
				const length = ( 0.85 + 0.05 * depth ) * ( 0.9 + 0.2 * rng() ) * ( 0.75 + 0.25 * smoothstep( 0.15, 0.6, g ) );
				const tilt = new THREE.Vector3( ( rng() - 0.5 ) * 0.2, 1, ( rng() - 0.5 ) * 0.2 ).normalize();
				sites[ k ].push( { x, y: y - 0.02, z, scale: Math.min( Math.max( length, K.scale[ 0 ] ), K.scale[ 1 ] ), up: tilt, yaw: rng() * TAU, seed: rng(), morph: Math.floor( rng() * 3 ) } );

			}
			yield;

		}

	}

	// the reef on the stones and at their feet
	private * reef( E: SeaEcology, sites: Site[][], reefs: ReefFootprint[] ): Generator<void, void> {

		const urchin = this.index( 'urchins' ), cucumber = this.index( 'sea cucumbers' ), clam = this.index( 'giant clams' );
		const swellYaw = Math.atan2( E.swell.x, E.swell.z );
		for ( const r of E.reefs ) {

			const rng = mulberry32( ( r.seed * 2654435761 ) >>> 0 ^ 0x4eef );
			const sdf = makeRockSDF( r );
			reefs.push( { x: r.x, z: r.z, radius: ( rockExtent( r, 1, 0 ) + rockExtent( r, - 1, 0 ) + rockExtent( r, 0, 1 ) + rockExtent( r, 0, - 1 ) ) / 4 } );
			const taken: { x: number; y: number; z: number; r: number; k?: number }[] = [];
			const fits = ( x: number, y: number, z: number, rad: number, k = - 1 ) => ! taken.some( ( t ) => Math.hypot( t.x - x, t.y - y, t.z - z ) < ( t.r + rad ) * this.apart( t.k, k, 0.8 ) );
			// the stone's upper surface, about 2 pi s^2: some 1.8 settlers a square metre
			const want = Math.round( TAU * r.s * r.s * 1.8 );
			for ( let tries = 0, n = 0; tries < want * 4 && n < want; tries ++ ) {

				const p = surfacePoint( r, sdf, rng );
				// (nothing settles on a stone's faces at or above the low water)
				if ( ! p || p.y > DRY ) continue;
				const k = this.pick( - p.y, p.n.y, rng, E.wave( p.x, p.z, - p.y ), p.x, p.z );
				if ( k < 0 ) continue;
				const K = this.kinds[ k ];
				const scale = fit( K, between( rng, K.scale ), - p.y ), rad = K.radius * scale;
				if ( scale <= 0 || ! fits( p.x, p.y, p.z, rad, k ) ) continue;
				taken.push( { x: p.x, y: p.y, z: p.z, r: rad, k } );
				const up = p.n.clone().lerp( new THREE.Vector3( 0, 1, 0 ), K.upright ?? 0.5 ).normalize();
				const yaw = K.acrossSwell ? swellYaw + ( rng() - 0.5 ) * 0.5 : rng() * TAU;
				sites[ k ].push( { x: p.x, y: p.y - 0.01, z: p.z, scale, up, yaw, seed: rng(), morph: this.morph( K, rng ) } );
				n ++;

			}
			// long-spined urchins at the foot, in the stone's lee, a few together
			if ( - r.floor < 10 && rng() < 0.7 ) {

				const a = rng() * TAU, count = 1 + Math.floor( rng() * 4 );
				for ( let u = 0; u < count; u ++ ) {

					const b = a + ( rng() - 0.5 ) * 1.2;
					const ux = Math.cos( b ), uz = Math.sin( b );
					const d = rockExtent( r, ux, uz ) * ( 1.02 + rng() * 0.25 );
					const x = r.x + ux * d, z = r.z + uz * d, y = E.floor( x, z );
					if ( ! fits( x, y, z, 0.1 ) ) continue;
					taken.push( { x, y, z, r: 0.1 } );
					sites[ urchin ].push( { x, y: y - 0.015, z, scale: between( rng, this.kinds[ urchin ].scale ), up: new THREE.Vector3( 0, 1, 0 ), yaw: rng() * TAU, seed: rng(), morph: 0 } );

				}

			}
			// sea cucumbers at the foot, one or two, their rear under the stone's edge and their front
			// out over the sand
			if ( - r.floor < CUCUMBER_DEPTH && rng() < 0.45 ) {

				const count = 1 + Math.floor( rng() * 2 );
				for ( let u = 0; u < count; u ++ ) {

					const b = rng() * TAU, ux = Math.cos( b ), uz = Math.sin( b );
					const d = rockExtent( r, ux, uz ) + 0.12;
					const x = r.x + ux * d, z = r.z + uz * d, y = E.floor( x, z );
					if ( ! fits( x, y, z, 0.14 ) ) continue;
					taken.push( { x, y, z, r: 0.14 } );
					this.lie( E, sites[ cucumber ], rng, x, z, Math.atan2( - uz, ux ) );

				}

			}
			// giant clams last, in the gaps the rest left on the sunlit upper surface, so the stone's other
			// life is laid out as it is without them (three times the points, each taken with a third of
			// the chance, so a small stone's rounded count loses less)
			if ( r.y + r.sy * 2.2 > - CLAM_DEPTH[ 1 ] - 1 ) {

				const K = this.kinds[ clam ], tries = Math.round( TAU * r.s * r.s * CLAM_COVER * 3 );
				for ( let t = 0; t < tries; t ++ ) {

					const p = surfacePoint( r, sdf, rng );
					if ( ! p || p.n.y < CLAM_SLOPE || rng() >= clamShare( - p.y ) / 3 ) continue;
					const scale = between( rng, K.scale ), rad = K.radius * scale;
					if ( ! fits( p.x, p.y, p.z, rad, clam ) ) continue;
					taken.push( { x: p.x, y: p.y, z: p.z, r: rad, k: clam } );
					sites[ clam ].push( this.clamSite( rng, p.x, p.y - 0.01, p.z, p.n, scale ) );

				}

			}
			yield;

		}

	}

	// the index of the kind named `name`
	private index( name: string ): number {

		return this.kinds.findIndex( ( K ) => K.name === name );

	}

	// the share of two colonies' summed radii kept between them, of kinds `a` and `b` (-1 for none):
	// between two of a kind with a `crowd`, its own; else the layout's `own`
	private apart( a: number | undefined, b: number, own: number ): number {

		return a === b && b >= 0 ? this.kinds[ b ].crowd ?? own : own;

	}

	// a colony's morph: one of its palette's living morphs, or, with the kind's `dead` chance, the
	// last, a dead colony's turf
	private morph( K: FloorKind, rng: Rng ): number {

		const living = Math.max( K.palette.main.length, K.palette.tip.length ) - ( K.dead ? 1 : 0 );
		return K.dead && rng() < K.dead ? living : Math.floor( rng() * living );

	}

	// a sea cucumber lying at ( x, z ) on the floor, its length along the heading `yaw`
	private lie( E: SeaHabitat, out: Site[], rng: Rng, x: number, z: number, yaw: number ): void {

		const K = this.kinds[ this.index( 'sea cucumbers' ) ], e = 0.2;
		const up = new THREE.Vector3( E.floor( x - e, z ) - E.floor( x + e, z ), 2 * e, E.floor( x, z - e ) - E.floor( x, z + e ) ).normalize();
		out.push( { x, y: E.floor( x, z ) - 0.012, z, scale: between( rng, K.scale ), up, yaw: yaw + ( rng() - 0.5 ) * 0.8, seed: rng(), morph: Math.floor( rng() * K.palette.main.length ) } );

	}

	// a giant clam at ( x, y, z ) on rock whose normal is `n`, its gape turned up toward the light
	private clamSite( rng: Rng, x: number, y: number, z: number, n: THREE.Vector3, scale: number ): Site {

		const K = this.kinds[ this.index( 'giant clams' ) ];
		return { x, y, z, scale, up: n.clone().lerp( _up, K.upright ?? 0.5 ).normalize(), yaw: rng() * TAU, seed: rng(), morph: this.morph( K, rng ) };

	}

	// a settler's kind at ( x, z ), `depth` on a surface whose normal's y is `ny`, the swell at the
	// bed `wave`, by the kinds' weights there and the stand there (STAND_CELL; one to three draws of
	// `rng`); -1 where none grows, in a gap between stands too
	private pick( depth: number, ny: number, rng: Rng, wave: number, x: number, z: number ): number {

		const w = this.kinds.map( ( K ) => {

			if ( ! K.depth || ! K.slope ) return 0;
			const inDepth = smoothstep( K.depth[ 0 ] - 0.5, K.depth[ 0 ] + 0.5, depth ) * ( 1 - smoothstep( K.depth[ 1 ] - 1, K.depth[ 1 ] + 1, depth ) );
			const inSlope = smoothstep( K.slope[ 0 ] - 0.1, K.slope[ 0 ] + 0.1, ny ) * ( 1 - smoothstep( K.slope[ 1 ] - 0.05, K.slope[ 1 ] + 0.05, ny ) );
			const byWave = K.wave ? K.wave[ 0 ] + ( K.wave[ 1 ] - K.wave[ 0 ] ) * wave : 1;
			return inDepth * inSlope * ( K.weight ?? 1 ) * byWave;

		} );
		let total = 0, standing = 0;
		for ( let k = 0; k < w.length; k ++ ) {

			total += w[ k ];
			if ( this.kinds[ k ].stand ) standing += w[ k ];

		}
		if ( total <= 0 ) return - 1;
		let pick = rng() * total, k = 0;
		while ( k < w.length - 1 && ( pick -= w[ k ] ) > 0 ) k ++;
		// a stand kind is none in the gaps between stands, and with STAND_SHARE the stand's own: the
		// stand kinds here end to end by their weights, picked by the cell's number (the kinds that
		// grow singly keep their share, in the gaps too)
		if ( ! this.kinds[ k ].stand ) return k;
		const stand = standAt( x, z );
		if ( rng() > smoothstep( STAND_GAP[ 0 ], STAND_GAP[ 1 ], stand.inside ) ) return - 1;
		if ( rng() >= STAND_SHARE ) return k;
		let at = stand.u * standing;
		for ( let j = 0; j < w.length; j ++ ) {

			if ( ! this.kinds[ j ].stand || w[ j ] <= 0 ) continue;
			k = j;
			if ( ( at -= w[ j ] ) <= 0 ) break;

		}
		return k;

	}

	// The reef's communities on the reef's ground (SeaHabitat.ts `reefCover`: the crest, the moat's
	// pavement and bommies, the spurs, the front, the slopes' patch reefs, the ridges, the knolls, the
	// terraces), laid out from large to small (PATCH, LARGE, MEDIUM, SMALL): the patches and their
	// communities, then the large forms in each, the colonies round them and through the stands, and
	// last the small life near the coast. Each pass takes a candidate per square of its own world grid
	// over the ground's squares, its numbers from the square's hash, so the layout is a function of the
	// land alone; every reef form stamps its footprint into the reef map (its sand and its halo).
	private * communities( E: SeaEcology, sites: Site[][], reefs: ReefFootprint[] ): Generator<void, void> {

		const H = E, B = H.reach, e = 0.25, swellYaw = Math.atan2( E.swell.x, E.swell.z );
		const massive = this.index( 'massive coral' ), table = this.index( 'table coral' ), branching = this.index( 'branching coral' );
		const micro = this.index( 'microatoll' ), sargassum = this.index( 'sargassum' ), soft = this.index( 'soft coral' ), fan = this.index( 'sea fan' );
		const urchin = this.index( 'urchins' ), cucumber = this.index( 'sea cucumbers' ), clam = this.index( 'giant clams' );
		// the scales of the colonies round the large forms and through the stands (MEDIUM), by kind
		const mediumScale = new Map<number, Range>( [ [ massive, [ 0.7, 1.5 ] ], [ table, [ 0.9, 2 ] ], [ branching, [ 1.1, 2.1 ] ], [ sargassum, [ 0.7, 1.3 ] ] ] );
		// the large forms, by LARGE_GRID square, and every other colony by a 2 m square, to keep them
		// apart
		const LARGE_GRID = 6;
		type Taken = { x: number; z: number; r: number; k: number };
		const large = new Map<number, Taken[]>(), all = new Map<number, Taken[]>();
		const key = ( i: number, j: number ) => ( i + 4096 ) * 8192 + ( j + 4096 );
		const put = ( map: Map<number, Taken[]>, cell: number, t: Taken ) => {

			const c = key( Math.floor( t.x / cell ), Math.floor( t.z / cell ) );
			let list = map.get( c );
			if ( ! list ) map.set( c, list = [] );
			list.push( t );

		};
		// how far ( x, z ) lies outside the nearest large form's footprint (m; Infinity past a grid
		// square), and whether a colony of radius r there clears the large forms by `share` of their
		// summed radii
		const edgeOfLarge = ( x: number, z: number ) => {

			const i0 = Math.floor( x / LARGE_GRID ), j0 = Math.floor( z / LARGE_GRID );
			let best = Infinity;
			for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

				for ( const t of large.get( key( i, j ) ) ?? [] ) best = Math.min( best, Math.hypot( t.x - x, t.z - z ) - t.r );

			}
			return best;

		};
		const clearOfLarge = ( x: number, z: number, r: number, share: number ) => {

			const i0 = Math.floor( x / LARGE_GRID ), j0 = Math.floor( z / LARGE_GRID );
			for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

				for ( const t of large.get( key( i, j ) ) ?? [] ) if ( Math.hypot( t.x - x, t.z - z ) < ( t.r + r ) * share ) return false;

			}
			return true;

		};
		const fits = ( x: number, z: number, r: number, k: number ) => {

			const i0 = Math.floor( x / 2 ), j0 = Math.floor( z / 2 );
			for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

				for ( const t of all.get( key( i, j ) ) ?? [] ) if ( Math.hypot( t.x - x, t.z - z ) < ( t.r + r ) * this.apart( t.k, k, 0.6 ) ) return false;

			}
			return true;

		};
		const normalAt = ( x: number, z: number ) => new THREE.Vector3( H.floor( x - e, z ) - H.floor( x + e, z ), 2 * e, H.floor( x, z - e ) - H.floor( x, z + e ) ).normalize();
		const settle = ( k: number, x: number, y: number, z: number, scale: number, n: THREE.Vector3, rng: Rng, seed = rng() ) => {

			const K = this.kinds[ k ];
			const yaw = K.acrossSwell ? swellYaw + ( rng() - 0.5 ) * 0.5 : rng() * TAU;
			sites[ k ].push( { x, y, z, scale, up: n.clone().lerp( _up, K.upright ?? 0.5 ).normalize(), yaw, seed, morph: this.morph( K, rng ) } );

		};
		// the community at a point (COMMUNITY; -1 for none): the weights of each by the depth, the swell
		// at the bed, the coral heads' ground and the crest, laid end to end and picked by the patch's
		// number `u`
		const communityAt = ( u: number, depth: number, wave: number, head: number, crest: number ) => {

			const calm = 1 - 0.8 * wave;
			const w0 = ( 0.5 + 1.5 * wave ) * ( 1 + 2 * head ) * band( depth, 0.8, 22 ), w1 = 1.1 * calm * band( depth, 1.6, 14 );
			const w2 = 1.3 * calm * band( depth, 1, 12 ), w3 = 0.5 * crest * wave * ( 1 - smoothstep( 2.5, 4, depth ) );
			const total = w0 + w1 + w2 + w3;
			if ( total <= 0 ) return - 1;
			let at = u * total;
			if ( ( at -= w0 ) < 0 ) return COMMUNITY.massive;
			if ( ( at -= w1 ) < 0 ) return COMMUNITY.tables;
			return at < w2 ? COMMUNITY.branching : COMMUNITY.sargassum;

		};
		// a pass over the ground's squares: a candidate per `cell` square whose lattice square holds
		// reef's ground, `salt` its hash's
		const pass = function* ( cell: number, salt: number, visit: ( rng: Rng, x: number, z: number ) => void ): Generator<void, void> {

			for ( let j = Math.floor( B.z0 / cell ); j * cell < B.z1; j ++ ) {

				const zj = Math.floor( ( ( j + 0.5 ) * cell - B.z0 ) / H.zoneCell );
				for ( let i = Math.floor( B.x0 / cell ); i * cell < B.x1; i ++ ) {

					if ( ! H.groundIn( Math.floor( ( ( i + 0.5 ) * cell - B.x0 ) / H.zoneCell ), zj ) ) continue;
					const rng = mulberry32( seedOf( i, j, salt ) );
					visit( rng, ( i + 0.15 + 0.7 * rng() ) * cell, ( j + 0.15 + 0.7 * rng() ) * cell );

				}
				if ( ( j & 7 ) === 7 ) yield;

			}

		};
		// the patch and its community at ( x, z ) on the reef's ground, or null where it is bare
		const patchAt = ( x: number, z: number, depth: number, cover: number ) => {

			const P = voronoi( x, z, PATCH.cell, PATCH.warp, PATCH.salt );
			const head = H.headCover( x, z );
			if ( P.v >= Math.max( Math.min( 1, cover / PATCH.core ), 0.9 * head ) ) return null;
			const wave = E.wave( x, z, depth ), flat = H.flatAt( x, z );
			const c = communityAt( P.u, depth, wave, head, flat.crest );
			return c < 0 ? null : { c, inside: P.inside, wave, moat: flat.moat };

		};

		// ---- the large forms, nearest the patches' middles
		yield* pass( LARGE.cell, 0x1a49, ( rng, x, z ) => {

			const { cover } = H.reefCover( x, z ), y = H.floor( x, z ), depth = - y;
			if ( cover <= 0 || depth < 0.8 ) return;
			const P = patchAt( x, z, depth, cover );
			if ( ! P || P.c === COMMUNITY.sargassum || ( P.c === COMMUNITY.branching && rng() > 0.15 ) ) return;
			if ( rng() > LARGE.chance * smoothstep( LARGE.middle[ 0 ], LARGE.middle[ 1 ], P.inside ) ) return;
			if ( ! H.offStones( x, z, 0.5 ) || ! E.offOutcrops( x, z, 0.5 ) ) return;
			const seed = rng();
			let k = - 1, scale = 0;
			if ( P.c === COMMUNITY.tables ) {

				k = table;
				scale = Math.min( between( rng, LARGE.table ), this.heightOf( table, depth, seed ) );
				if ( scale < LARGE.table[ 0 ] * 0.8 ) return;

			} else {

				// a microatoll where the moat's floor lets one grown up to the low water take a size in
				// LARGE.micro (its top's height is its scale times MICROATOLL.height)
				if ( P.moat > 0.3 && rng() < 0.8 ) {

					const s = ( depth - between( rng, MICRO_TOP ) ) / G.MICROATOLL.height;
					if ( s >= LARGE.micro[ 0 ] && s <= LARGE.micro[ 1 ] ) { k = micro; scale = s; }

				}
				if ( k < 0 ) {

					k = massive;
					const want = ( LARGE.head[ 0 ] + ( LARGE.head[ 1 ] - LARGE.head[ 0 ] ) * rng() ** 1.4 ) * Math.min( 1, 0.45 + P.inside / 7 );
					scale = Math.min( want, this.heightOf( massive, depth, seed ) );
					if ( scale < 1.2 ) return;

				}

			}
			const r = this.kinds[ k ].radius * scale;
			if ( ! clearOfLarge( x, z, r, LARGE.apart ) ) return;
			put( large, LARGE_GRID, { x, z, r, k } );
			settle( k, x, y - 0.04, z, scale, normalAt( x, z ), rng, seed );
			reefs.push( { x, z, radius: r } );

		} );

		// ---- the colonies round the large forms and through the stands
		yield* pass( MEDIUM.cell, 0x3ed1, ( rng, x, z ) => {

			const { cover } = H.reefCover( x, z ), y = H.floor( x, z ), depth = - y;
			if ( cover <= 0 || depth < 0.6 ) return;
			const P = patchAt( x, z, depth, cover );
			if ( ! P ) return;
			const edge = edgeOfLarge( x, z );
			if ( edge < 0 ) return;
			const near = Math.exp( - edge / MEDIUM.near ), [ far, close ] = MEDIUM_CHANCE[ P.c ];
			const inPatch = smoothstep( PATCH.edge[ 0 ], PATCH.edge[ 1 ], P.inside );
			if ( rng() > ( far + ( close - far ) * near ) * Math.max( inPatch, near ) ) return;
			// the kind by the community
			const calm = 1 - P.wave, u = rng();
			let k: number;
			if ( P.c === COMMUNITY.sargassum ) k = sargassum;
			else if ( P.c === COMMUNITY.tables ) k = u < 0.75 ? table : u < 0.9 ? branching : massive;
			else if ( P.c === COMMUNITY.branching ) k = u < 0.85 ? branching : u < 0.93 ? table : massive;
			else {

				const wm = 0.45, wt = 0.3 * calm * band( depth, 1.6, 14 ), wb = 0.45 * calm * band( depth, 1, 12 );
				const at = u * ( wm + wt + wb );
				k = at < wm ? massive : at < wm + wt ? table : branching;

			}
			const seed = rng(), range = mediumScale.get( k )!;
			const scale = Math.min( between( rng, range ), this.heightOf( k, depth, seed ) );
			if ( scale < range[ 0 ] * 0.6 ) return;
			const r = this.kinds[ k ].radius * scale;
			if ( ! clearOfLarge( x, z, r, 0.8 ) || ! fits( x, z, r, k ) || ! H.offStones( x, z, 0.1 ) || ! E.offOutcrops( x, z, 0.1 ) ) return;
			put( all, 2, { x, z, r, k } );
			// (no footprint of its own: the sand and the halo gather round the large forms, the stones
			// and the outcrops, and a ring round every colony would pale the whole patch)
			settle( k, x, y - 0.02, z, scale, normalAt( x, z ), rng, seed );

		} );

		// ---- the small life, near the coast and shallow
		yield* pass( SMALL.cell, 0x5a11, ( rng, x, z ) => {

			const y = H.floor( x, z ), depth = - y;
			if ( depth < 0.5 || depth > SMALL.depth || H.coast( x, z ) > SMALL.reach ) return;
			const { cover, hard } = H.reefCover( x, z );
			const edge = edgeOfLarge( x, z );
			if ( edge < 0 || ! H.offStones( x, z, 0.1 ) || ! E.offOutcrops( x, z, 0.1 ) ) return;
			const near = Math.exp( - edge ), n = normalAt( x, z );
			// long-spined urchins sheltering at the heads' feet and in the pavement's crevices, a few
			// together
			if ( depth < 6 && hard > 0.4 && rng() < 0.04 * Math.max( near, 0.2 ) ) {

				const count = 1 + Math.floor( rng() * 4 );
				for ( let u = 0; u < count; u ++ ) {

					const ux = x + ( rng() - 0.5 ) * 0.6, uz = z + ( rng() - 0.5 ) * 0.6;
					if ( ! fits( ux, uz, 0.1, urchin ) ) continue;
					put( all, 2, { x: ux, z: uz, r: 0.1, k: urchin } );
					sites[ urchin ].push( { x: ux, y: H.floor( ux, uz ) - 0.015, z: uz, scale: between( rng, this.kinds[ urchin ].scale ), up: _up.clone(), yaw: rng() * TAU, seed: rng(), morph: 0 } );

				}
				return;

			}
			// soft corals and fans on the front's faces and the patches' flanks, by the depth, the slope
			// and the swell
			if ( cover > 0 && rng() < 0.035 * cover * ( 0.4 + near ) ) {

				const k = this.pick( depth, n.y, rng, E.wave( x, z, depth ), x, z );
				if ( k !== soft && k !== fan ) return;
				const K = this.kinds[ k ], scale = between( rng, K.scale ), r = K.radius * scale;
				if ( ! fits( x, z, r, k ) ) return;
				put( all, 2, { x, z, r, k } );
				settle( k, x, y - 0.02, z, scale, n, rng );
				return;

			}
			// a sea cucumber now and then on the sand and the rubble round the patches
			if ( depth < CUCUMBER_DEPTH && rng() < 0.004 * ( hard > 0.3 ? 1 : 0.5 ) ) {

				if ( ! fits( x, z, 0.14, cucumber ) ) return;
				put( all, 2, { x, z, r: 0.14, k: cucumber } );
				this.lie( E, sites[ cucumber ], rng, x, z, rng() * TAU );
				return;

			}
			// a small giant clam set in the rock beside a head, in the shallows' light: few
			if ( near > 0.4 && n.y > CLAM_SLOPE && rng() < 0.012 * near * clamShare( depth ) ) {

				const K = this.kinds[ clam ], scale = between( rng, K.scale ), r = K.radius * scale;
				if ( ! fits( x, z, r, clam ) ) return;
				put( all, 2, { x, z, r, k: clam } );
				sites[ clam ].push( this.clamSite( rng, x, y - 0.02, z, n, scale ) );

			}

		} );

	}

	// the largest scale of kind `k` (its `rise`, and its `tall` by the colony's random number `seed`)
	// that leaves a quarter of the water over it on a floor `depth` deep (Infinity for a kind without)
	private heightOf( k: number, depth: number, seed: number ): number {

		const K = this.kinds[ k ], h = K.rise ?? K.height;
		return h ? 0.75 * depth / ( h * tallOf( K, seed ) ) : Infinity;

	}

	// The open floor's outcrops (SeaEcology.ts `outcrops`): each a pile of the rubble's rock blocks,
	// the largest at its centre, the rest round it, and on their upper sides the settlers the stones
	// carry, at the outcrop's depth and swell, kept apart by their sizes; a few urchins at its foot.
	private * outcrops( E: SeaEcology, sites: Site[][], reefs: ReefFootprint[] ): Generator<void, void> {

		const rock = this.index( 'rock blocks' ), urchin = this.index( 'urchins' ), cucumber = this.index( 'sea cucumbers' );
		const R = this.kinds[ rock ], swellYaw = Math.atan2( E.swell.x, E.swell.z );
		const dir = new THREE.Vector3(), local = new THREE.Vector3(), normal = new THREE.Vector3(), q = new THREE.Quaternion();
		let k = 0;
		for ( const o of E.outcrops ) {

			const rng = mulberry32( Math.floor( o.seed * 4294967296 ) ^ 0x0c7a );
			// (the pile reaches some 0.55 of its size across from its centre)
			reefs.push( { x: o.x, z: o.z, radius: o.size * 0.55 } );
			const taken: { x: number; y: number; z: number; r: number; k?: number }[] = [];
			const fits = ( x: number, y: number, z: number, rad: number, k = - 1 ) => ! taken.some( ( t ) => Math.hypot( t.x - x, t.y - y, t.z - z ) < ( t.r + rad ) * this.apart( t.k, k, 0.6 ) );
			const blocks = 2 + Math.round( o.size * ( 0.8 + 0.8 * rng() ) );
			for ( let b = 0; b < blocks; b ++ ) {

				const a = o.yaw + b * 2.39996 + ( rng() - 0.5 ) * 0.6;
				const d = b === 0 ? 0 : o.size * 0.45 * Math.sqrt( b / blocks ) * ( 0.6 + 0.4 * rng() );
				const x = o.x + Math.cos( a ) * d, z = o.z + Math.sin( a ) * d;
				const scale = Math.min( Math.max( o.size * ( b === 0 ? 0.55 : 0.25 + 0.25 * rng() ), R.scale[ 0 ] ), R.scale[ 1 ] );
				const y = E.floor( x, z ) - 0.03 * scale;
				const up = new THREE.Vector3( ( rng() - 0.5 ) * 0.3, 1, ( rng() - 0.5 ) * 0.3 ).normalize(), yaw = rng() * TAU;
				sites[ rock ].push( { x, y, z, scale, up, yaw, seed: rng(), morph: Math.floor( rng() * 3 ) } );

				// its upper side crowded with settlers, their edges overlapping, as an outcrop at this
				// depth is mostly grown over (some 5 a square metre of the upper side)
				q.setFromUnitVectors( _up, up ).multiply( _turn.setFromAxisAngle( _up, yaw ) );
				const want = Math.round( 5 * 1.4 * scale * scale * ( 0.7 + 0.6 * rng() ) );
				for ( let tries = 0, n = 0; tries < want * 4 && n < want; tries ++ ) {

					const cy = 0.25 + 0.75 * rng(), ca = rng() * TAU, sy = Math.sqrt( 1 - cy * cy );
					G.rockBlockSurface( dir.set( sy * Math.cos( ca ), cy, sy * Math.sin( ca ) ), local, normal );
					local.multiplyScalar( scale ).applyQuaternion( q );
					normal.applyQuaternion( q );
					const px = x + local.x, py = y + local.y, pz = z + local.z;
					const kind = this.pick( - py, normal.y, rng, E.wave( px, pz, - py ), px, pz );
					if ( kind < 0 ) continue;
					const K = this.kinds[ kind ];
					const s = fit( K, between( rng, K.scale ), - py ), rad = K.radius * s;
					if ( s <= 0 || ! fits( px, py, pz, rad, kind ) ) continue;
					taken.push( { x: px, y: py, z: pz, r: rad, k: kind } );
					const upright = normal.clone().lerp( _up, K.upright ?? 0.5 ).normalize();
					const turn = K.acrossSwell ? swellYaw + ( rng() - 0.5 ) * 0.5 : rng() * TAU;
					sites[ kind ].push( { x: px, y: py - 0.01, z: pz, scale: s, up: upright, yaw: turn, seed: rng(), morph: this.morph( K, rng ) } );
					n ++;

				}

			}
			// long-spined urchins at its foot, a few together
			if ( rng() < 0.5 ) {

				const a = rng() * TAU, count = 1 + Math.floor( rng() * 4 );
				for ( let u = 0; u < count; u ++ ) {

					const b = a + ( rng() - 0.5 ) * 1.2, d = o.size * ( 0.45 + rng() * 0.15 );
					const x = o.x + Math.cos( b ) * d, z = o.z + Math.sin( b ) * d, y = E.floor( x, z );
					if ( ! fits( x, y, z, 0.1 ) ) continue;
					taken.push( { x, y, z, r: 0.1 } );
					sites[ urchin ].push( { x, y: y - 0.015, z, scale: between( rng, this.kinds[ urchin ].scale ), up: _up.clone(), yaw: rng() * TAU, seed: rng(), morph: 0 } );

				}

			}
			// sea cucumbers at its foot, their fronts out over the sand
			if ( - o.floor < CUCUMBER_DEPTH && rng() < 0.4 ) {

				const count = 1 + Math.floor( rng() * 2 );
				for ( let u = 0; u < count; u ++ ) {

					const b = rng() * TAU, ux = Math.cos( b ), uz = Math.sin( b ), d = o.size * 0.5 + 0.12;
					const x = o.x + ux * d, z = o.z + uz * d, y = E.floor( x, z );
					if ( ! fits( x, y, z, 0.14 ) ) continue;
					taken.push( { x, y, z, r: 0.14 } );
					this.lie( E, sites[ cucumber ], rng, x, z, Math.atan2( - uz, ux ) );

				}

			}
			if ( ( ++ k & 7 ) === 0 ) yield;

		}

	}

	private readonly _q = new THREE.Quaternion();
	private readonly _y = new THREE.Quaternion();

	// The tables' tiers (a kind's `tiers`). Neighbouring tables overlap at different heights, the
	// larger often over the smaller, as on a reef, but a plate cannot grow through another, nor round
	// another's stalk. Each table, in the sites' order (the layout's, a function of the land), takes
	// the tier nearest its own (a hash of its random number, the low tiers the likelier) at which its
	// plate clears, above or below, every plate taken before it that it overlaps, and at which neither
	// plate reaches the other's stalk where it stands: a plate under another may reach under its
	// stalk only from below the stalk's foot. A table that no tier clears grows smaller (TIER_SHRINK),
	// a young table under the old ones, and failing that is left out. A plate's
	// heights are taken whole (from under its centre to the top of its fringe, and its tilt across
	// its reach), its reach toward a stalk from its outline in that direction (FloorGeometry.ts
	// `tableReach`, warped as FloorMaterial.ts `warp` does). `grow`: the scale's factor at the tier's
	// density (`write`). The sites kept, each with its lift (at scale 1, m: iVary.z).
	private tiers( K: FloorKind, T: TierForm, sites: Site[], grow: number ): Site[] {

		const warp = K.warp ?? 0;
		interface Plate { x: number; z: number; y: number; scale: number; yaw: number; seed: number; top: number; bottom: number; reach: number; stalk: number }
		// the reach of plate `P` toward the direction `angle` (world, rad, from +x toward +z)
		const reachOf = ( P: Plate, angle: number ) => {

			const a = angle + P.yaw, seed = Math.fround( P.seed );
			const w = 0.6 * Math.sin( 2 * a + seed * WARP_PHASE[ 0 ] ) + 0.4 * Math.sin( 3 * a + seed * WARP_PHASE[ 1 ] );
			return T.reachAt( a ) * ( 1 + warp * w ) * P.scale;

		};
		let most = 0;
		for ( const s of sites ) most = Math.max( most, T.reach * ( 1 + warp ) * s.scale * grow );
		const cell = Math.max( 2 * most, 0.5 ), grid = new Map<number, Plate[]>();
		const key = ( i: number, j: number ) => ( i + 32768 ) * 65536 + ( j + 32768 );
		// site `s` at `shrink` of its scale: its plate and its lift, or null where no tier clears it
		const place = ( s: Site, shrink: number ): { P: Plate; lift: number } | null => {

			const scale = s.scale * shrink * grow, tilt = Math.hypot( s.up.x, s.up.z );
			const reach = T.reach * ( 1 + warp ) * scale;
			const P: Plate = {
				x: s.x, z: s.z, y: s.y, scale, yaw: s.yaw, seed: s.seed, top: 0, bottom: 0, reach,
				// (its top moves with the tilt as the stalk grows)
				stalk: ( T.stalkRadius + tilt * ( T.stalk + T.most ) ) * scale,
			};
			const above = T.above * scale + tilt * reach, below = T.below * scale + tilt * reach;
			// the plate's centre's height at a lift, and the lift at a height
			const height = ( lift: number ) => s.y + s.up.y * ( T.stalk + lift ) * scale;
			const liftAt = ( h: number ) => ( h - s.y ) / ( s.up.y * scale ) - T.stalk;
			// the heights of the plate's centre it may not take: (from, to) for each neighbour
			const shut: number[] = [];
			const i0 = Math.floor( s.x / cell ), j0 = Math.floor( s.z / cell );
			for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

				for ( const N of grid.get( key( i, j ) ) ?? [] ) {

					const dx = N.x - s.x, dz = N.z - s.z, d = Math.hypot( dx, dz );
					if ( d >= reach + N.reach ) continue;
					const toward = Math.atan2( dz, dx );
					// under N: clear of its plate, and, if this plate reaches N's stalk, under its foot
					const underStalk = reachOf( P, toward ) + N.stalk > d;
					const under = ( underStalk ? N.y : N.bottom ) - TIER_GAP - above;
					// over N: clear of its plate, and N's plate not reaching this stalk unless it lies
					// under this stalk's foot
					const overStalk = reachOf( N, toward + Math.PI ) + P.stalk > d && N.top + TIER_GAP > s.y;
					const over = overStalk ? Infinity : N.top + TIER_GAP + below;
					shut.push( under, over );

				}

			}
			const clear = ( lift: number ) => {

				const h = height( lift );
				for ( let k = 0; k < shut.length; k += 2 ) if ( h > shut[ k ] && h < shut[ k + 1 ] ) return false;
				return true;

			};
			const want = T.most * hashUnit( s.seed ) ** 3;
			let best = - 1;
			const consider = ( lift: number ) => {

				const l = Math.min( Math.max( lift, 0 ), T.most );
				if ( clear( l ) && ( best < 0 || Math.abs( l - want ) < Math.abs( best - want ) ) ) best = l;

			};
			consider( want );
			consider( 0 );
			consider( T.most );
			for ( const h of shut ) if ( Number.isFinite( h ) ) consider( liftAt( h ) );
			if ( best < 0 ) return null;
			P.top = height( best ) + above;
			P.bottom = height( best ) - below;
			return { P, lift: best };

		};
		const kept: Site[] = [];
		for ( const s of sites ) {

			for ( const shrink of TIER_SHRINK ) {

				const placed = place( s, shrink );
				if ( ! placed ) continue;
				const c = key( Math.floor( s.x / cell ), Math.floor( s.z / cell ) );
				let list = grid.get( c );
				if ( ! list ) grid.set( c, list = [] );
				list.push( placed.P );
				kept.push( { ...s, scale: s.scale * shrink, lift: placed.lift } );
				break;

			}

		}
		return kept;

	}

	// kind `i`'s sites into its arrays, sorted by CELL square (their order kept within one), and
	// each square's sphere: round its colonies' places, and their reach (the model's radius at its
	// scale) and the most the water moves them. At a density under 1 a kind not laid out whole keeps
	// a site where a hash of its place falls under the density, so the share left out is even over
	// the floor and a function of the place alone. Past the kind's capacity every so many sites are
	// left out, evenly over the floor.
	private * write( i: number, all: Site[], laid: FloorLaid ): Generator<void, void> {

		const K = this.kinds[ i ], density = this.density;
		// the settlers kept grow by the share left out, so the reef keeps its cover (the stochastic
		// simplification of aggregate detail: Cook, Halstead, Planck and Ryu 2007), up to THIN_GROW
		const grow = density < 1 && ! K.whole && K.depth && ! K.height ? Math.min( 1 / Math.sqrt( density ), THIN_GROW ) : 1;
		const thinned = density < 1 && ! K.whole ? all.filter( ( s ) => hash3i( Math.round( s.x * 256 ), Math.round( s.z * 256 ), THIN_SALT ) < density ) : all;
		const unsorted = K.tiers ? this.tiers( K, K.tiers, thinned, grow ) : thinned;
		const n = Math.min( unsorted.length, K.capacity );
		if ( unsorted.length > K.capacity ) console.warn( `floor life: ${ unsorted.length } ${ K.name }, over its capacity of ${ K.capacity }; thinned evenly` );
		const kept = unsorted.length > n ? Array.from( { length: n }, ( _, k ) => unsorted[ Math.floor( k * unsorted.length / n ) ] ) : unsorted;
		const cellOf = ( s: Site ) => ( Math.floor( s.x / CELL ) + 1024 ) * 2048 + Math.floor( s.z / CELL ) + 1024;
		const keys = new Float64Array( n );
		for ( let k = 0; k < n; k ++ ) keys[ k ] = cellOf( kept[ k ] ) * 1048576 + k;
		keys.sort();
		yield;
		const sites = Array.from( keys, ( v ) => kept[ v % 1048576 ] );
		const store = () => new Float32Array( K.capacity * 4 );
		const A = { iPlace: store(), iTurn: store(), iVary: store() };
		for ( let k = 0; k < n; k ++ ) {

			const s = sites[ k ];
			this._q.setFromUnitVectors( _up, s.up ).multiply( this._y.setFromAxisAngle( _up, s.yaw ) );
			A.iPlace.set( [ s.x, s.y, s.z, s.scale * grow ], k * 4 );
			A.iTurn.set( [ this._q.x, this._q.y, this._q.z, this._q.w ], k * 4 );
			A.iVary.set( [ s.seed, s.morph, s.lift ?? 0, K.stiffness ], k * 4 );
			if ( ( k & 2047 ) === 2047 ) yield;

		}
		const cells: { sphere: THREE.Sphere; start: number; count: number }[] = [];
		const box = new THREE.Box3(), p = new THREE.Vector3();
		for ( let k = 0; k < n; ) {

			const cell = cellOf( sites[ k ] ), start = k;
			let reach = 0;
			box.makeEmpty();
			for ( ; k < n && cellOf( sites[ k ] ) === cell; k ++ ) {

				box.expandByPoint( p.set( sites[ k ].x, sites[ k ].y, sites[ k ].z ) );
				reach = Math.max( reach, sites[ k ].scale * grow * this.extents[ i ] );

			}
			const sphere = box.getBoundingSphere( new THREE.Sphere() );
			sphere.radius += reach + MAX_EXCURSION;
			cells.push( { sphere, start, count: k - start } );

		}
		laid.store[ i ] = A;
		laid.cells[ i ] = cells;
		laid.counts[ i ] = n;
		yield;

	}

}

/** A layout of the floor's life, ready to take in: each kind's arrays, squares and count, and the
 * reef map's bytes (ReefMap.ts). */
export interface FloorLaid {
	store: Record<'iPlace' | 'iTurn' | 'iVary', Float32Array>[];
	cells: { sphere: THREE.Sphere; start: number; count: number }[][];
	counts: number[];
	map: Uint8Array;
}

const _up = new THREE.Vector3( 0, 1, 0 ), _turn = new THREE.Quaternion();

// a point on the stone's surface facing up or out: down a vertical ray from above it, by bisection
// on its SDF; its normal from the SDF's gradient. Null where the ray misses or the face looks down.
function surfacePoint( r: Rock, sdf: ( x: number, y: number, z: number ) => number, rng: Rng ): { x: number; y: number; z: number; n: THREE.Vector3 } | null {

	const a = rng() * TAU, ux = Math.cos( a ), uz = Math.sin( a );
	const d = rockExtent( r, ux, uz ) * Math.sqrt( rng() ) * 0.98;
	const x = r.x + ux * d, z = r.z + uz * d;
	let hi = r.y + r.sy * 2.2, lo = r.floor - 0.05;
	if ( sdf( x, lo, z ) > 0 || sdf( x, hi, z ) < 0 ) return null;
	for ( let k = 0; k < 22; k ++ ) {

		const m = ( hi + lo ) / 2;
		if ( sdf( x, m, z ) > 0 ) hi = m; else lo = m;

	}
	const y = ( hi + lo ) / 2;
	if ( y < r.floor + 0.04 ) return null;
	const e = 0.01;
	const n = new THREE.Vector3(
		sdf( x + e, y, z ) - sdf( x - e, y, z ),
		sdf( x, y + e, z ) - sdf( x, y - e, z ),
		sdf( x, y, z + e ) - sdf( x, y, z - e ),
	).normalize();
	if ( ! ( n.y > 0.05 ) ) return null;
	return { x, y, z, n };

}
