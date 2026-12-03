import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { type Shared, type WaveMaps, type OceanFFT, runSteps } from '../../render/index.ts';
import { fbm2, hash3i, mulberry32, smoothstep, type Rng } from '../../render/data.ts';
import type { Rock } from '../world/types.ts';
import { makeRockSDF, rockExtent } from '../world/Stones.ts';
import type { SeaHabitat } from './SeaHabitat.ts';
import { ECOLOGY_HALF, type SeaEcology } from './SeaEcology.ts';
import * as G from './FloorGeometry.ts';
import * as FS from './FloorSpecies.ts';
import { haloAt, reefMapSteps, type ReefFootprint, type ReefMap } from './ReefMap.ts';
import { LOD_PIXELS, MAX_EXCURSION, WARP_PHASE, makeFloorMaterial, seagrassPaint, sargassumPaint, coralPaint, poritesPaint, softCoralPaint, seaFanPaint, urchinPaint, rockPaint, seaCucumberPaint, giantClamPaint, type FloorPainter, type FloorSwell } from './FloorMaterial.ts';

// The sea floor's fixed life.
//
// The sea floor's fixed life: the seagrass meadows, and the fringing reef round a warm island
// (stony and soft corals, sea fans, Sargassum, giant clams, long-spined urchins, sea cucumbers),
// each at its real size, on the substrate and at the depths it grows on (FloorSpecies.ts,
// FloorGeometry.ts), laid out from the sea's ecology (SeaEcology.ts) on the floor's own zones
// (Seabed.ts SeaZones, read through SeaHabitat.ts):
//   - the seagrasses (Thalassia hemprichii and Cymodocea rotundata, in patches of one or the other)
//     wherever the floor's seagrass cover is (Bathymetry.ts seabedBeds: the moat's sand pools and
//     pavement, the sheltered sand shallows of a bay; the floor's material tints it), a clump of
//     shoots per cell of a 0.3 m grid with the cover's chance, the clumps overlapping into a closed
//     meadow
//   - on the stones (at the cliffs' feet and the banks', Stones.ts), sessile life needs a hard
//     surface: points on each stone's surface (its own SDF) facing up or out, their number with the
//     stone's area, each given the kind its depth, slope and swell suit (`pick`), kept apart by the
//     kinds' sizes. Sargassum in clumps on the shallow rock from just under the surface to about
//     7 m, a golden-brown bed (an acoustic survey of Sargassum beds off Yamaguchi found them from 0 to
//     11 m, most often round 5 m: Journal of the Marine Acoustics Society of Japan 42(1)), held a
//     quarter of the water's depth under the surface (`fit`); table and branching Acropora on tops
//     and upper faces to about 9 m, most where it is calmer; massive Porites lower; soft corals
//     (Dendronephthya) and sea fans on the steeper faces and deeper, the fans turned across the
//     swell (a gorgonian grows broadside to the water's motion, to filter it); long-spined urchins
//     at the stones' feet, a few together; and a sea cucumber or two (Holothuria leucospilota), its
//     rear tucked under the stone's edge and its front out over the sand, as the species keeps to
//     rock and rubble (Hamamoto et al. 2022, PeerJ 10:e14181, found its density correlated with the
//     rubble's cover)
//   - the reef's ground (`patchReefs`, SeaHabitat.ts `reefCover`): the same kinds by depth, slope
//     and swell, with the cover each zone holds: a few on the crest's pavement, scattered over the
//     moat's, crowding the moat's bommies, the spurs, the front, the upper slope's patch reefs, the
//     headlands' ridges and the knolls, sparse on the upper slope's sand, the terraces and the lower
//     slope; none in the sand pools, the grooves, the channels or a meadow; urchins in the hard
//     ground's crevices, a sea cucumber now and then
//   - last, in the gaps the rest leave on the stones' sunlit tops and gentle upper faces and on the
//     reef's hard ground, small giant clams (Tridacna maxima) set in the rock from one to five
//     metres, where the light their mantles' symbiotic algae live on is strongest (CLAM_DEPTH). Their
//     draws are their own, so the reef round them is laid out as it is without them.
//   - on the sand between the reef's features, the rubble's outcrops (SeaEcology.ts `outcrops`):
//     piles of angular rock blocks a metre or two across (`outcrops`), their upper sides crowded
//     with the same settlers at the outcrop's depth, encrusting sponges on their shaded sides
//     (FloorMaterial.ts `rockPaint`), urchins and sea cucumbers at its foot
//   - the reef's large coral heads on the moat's bommies, the patch reefs and the knolls' tops
//     (`bommies`): single colonies at the large end of their sizes
//   - the kinds that grow in stands (Sargassum, the table and the branching Acropora) cover the reef
//     in stands of one kind some ten metres across, sand channels and bare rock between them, and a
//     Porites head, a soft coral or a sea fan here and there within (`pick`, STAND_CELL); a share
//     of the stony corals' colonies is dead, standing and grown over with algal turf (FloorKind
//     `dead`); the tables of a stand overlap in tiers, each plate raised on its stalk to clear the
//     plates round it, and each with its own outline (FloorKind `tiers`, `warp`); each Porites dome
//     has its own outline and height, from a low helmet to a tall one (`warp`, `tall`)
//   - round every reef (the stones', the outcrops, the coral heads) the floor it changes: its own
//     pale sand at its foot and its grazing halo in a meadow (ReefMap.ts), stamped into the map the
//     floor's material reads; the seagrass keeps out of the halos.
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
}

const TAU = Math.PI * 2;
const _eye = new THREE.Vector3();
// the least gap between two plates in tiers (m), and the shares of its scale a table tries in turn
// where it does not fit: `tiers`
const TIER_GAP = 0.01, TIER_SHRINK = [ 1, 0.7, 0.5 ] as const;
// a number in [0, 1) from a site's random number
const hashUnit = ( seed: number ) => mulberry32( Math.floor( seed * 4294967296 ) ^ 0x71e5 )();
// the patch reefs' cell (m): `patchReefs`
const PATCH_CELL = 0.5;
// the reef's large coral heads' cell (m), the share of a cell's chance where the heads' share is
// full, and the depths (m) they stand at: `bommies`
const BOMMIE_CELL = 1.6, BOMMIE_COVER = 0.35, BOMMIE_DEPTH = [ 1.2, 18 ] as const;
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
// The small giant clams (`clamShare`, laid out after every other settler): the depths (m) they live
// at, faded over a metre or two at each end as `pick` fades a kind; the least slope (the surface
// normal's y) they sit on; how many a square metre of such rock takes where nothing else grows; and
// the salt of a patch reef cell's clam.
const CLAM_DEPTH = [ 1, 5 ] as const;
const CLAM_SLOPE = 0.6;
const CLAM_COVER = 0.35;
const CLAM_SALT = 0xc1a3;
// the share of the clams' cover at `depth` (m)
const clamShare = ( depth: number ) => smoothstep( CLAM_DEPTH[ 0 ] - 0.5, CLAM_DEPTH[ 0 ] + 0.5, depth ) * ( 1 - smoothstep( CLAM_DEPTH[ 1 ] - 1, CLAM_DEPTH[ 1 ] + 1, depth ) );
// The stands (`standAt`, `pick`). The kinds with a `stand` grow in stands of their own, as the
// coral communities of a fringing reef do: tables of Acropora crowding over most of a
// stretch of rock, thickets of branching Acropora, beds of Sargassum, with sand or bare
// rock between them. The floor is cut into cells of about STAND_CELL metres (a jittered Voronoi
// diagram, its domain warped by STAND_WARP metres so the stands' outlines wander), and each cell has
// a random number: at a point, the stand kinds that could grow there are laid end to end by their
// weights and the cell's number picks one, so a kind holds about its weight's share of the cells and
// a cell changes kind only where the habitat does (across the depths, the slopes, the swell). A
// settler is picked by the weights as before, and a stand kind picked is the stand's own with
// STAND_SHARE: the kinds that grow singly (the massive Porites, the soft corals and the fans) keep
// their share, scattered through the stands. Within STAND_GAP metres of a cell's edge the stand
// kinds thin out to none: the sand channels and bare rock between stands, a Porites head or a soft
// coral here and there.
const STAND_CELL = 9;
const STAND_WARP = 6;
const STAND_SHARE = 0.85;
const STAND_GAP = [ 0.2, 1.1 ] as const;
const STAND_SALT = 0x57a0;
/** The stand at ( x, z ) (see STAND_CELL): its cell's random number, and how far inside the cell
 * the point lies (m: half the difference of its distances to the nearest two cells' centres). */
function standAt( x: number, z: number ): { u: number; inside: number } {

	const wx = x + STAND_WARP * fbm2( x * 0.08 + 5.3, z * 0.08 - 1.7, 2 );
	const wz = z + STAND_WARP * fbm2( x * 0.08 - 7.9, z * 0.08 + 3.1, 2 );
	const i0 = Math.floor( wx / STAND_CELL ), j0 = Math.floor( wz / STAND_CELL );
	let d1 = Infinity, d2 = Infinity, u = 0;
	for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

		const cx = ( i + 0.15 + 0.7 * hash3i( i, j, STAND_SALT ) ) * STAND_CELL, cz = ( j + 0.15 + 0.7 * hash3i( i, j, STAND_SALT + 1 ) ) * STAND_CELL;
		const d = Math.hypot( cx - wx, cz - wz );
		if ( d < d1 ) {

			d2 = d1; d1 = d; u = hash3i( i, j, STAND_SALT + 2 );

		} else if ( d < d2 ) d2 = d;

	}
	return { u, inside: ( d2 - d1 ) / 2 };

}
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

	return makeFloorMaterial( { name: K.name, palette: K.palette, paint: K.paint, thin: K.thin, doubleSided: K.doubleSided, canopy: K.canopy, lod: K.lod ? { extent, pixels: K.lodPixels ?? LOD_PIXELS } : undefined, baked: near.hasAttribute( 'aLight' ), warp: K.warp, tall: K.tall, lift: K.tiers?.stalk, shared, waveMaps, swell } );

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
			doubleSided: true, canopy: { height: G.FLOOR_HEIGHT.sargassum * 0.7, leaf: 0.011 }, capacity: 5000, stiffness: 0.3, scale: [ 0.7, 1.5 ], radius: 0.3,
			depth: [ 0.8, 6.5 ], slope: [ 0.5, 1 ], weight: 1.6, upright: 0.85, wave: [ 0.6, 1.4 ], height: G.FLOOR_HEIGHT.sargassum, stand: true,
		},
		{
			name: 'table coral', palette: FS.TABLE_CORAL, paint: coralPaint( FS.TABLE_CORAL.rough, 90, 0.82, 90 ), geometry: G.tableCoralGeometry, lod: true,
			capacity: 4000, stiffness: 1e3, scale: [ 0.6, 2.4 ], radius: 0.45,
			depth: [ 2, 9 ], slope: [ 0.7, 1 ], weight: 0.8, upright: 0.85, wave: [ 1.25, 0.65 ], stand: true, dead: 0.12,
			warp: 0.12, tiers: { ...G.TABLE_FORM, reachAt: G.tableReach, most: 0.2 },
		},
		{
			name: 'branching coral', palette: FS.BRANCHING_CORAL, paint: coralPaint( FS.BRANCHING_CORAL.rough, 140, 0.4 ), geometry: G.branchingCoralGeometry, lod: true,
			capacity: 11000, stiffness: 1e3, scale: [ 0.85, 1.6 ], radius: 0.27,
			depth: [ 1.8, 10 ], slope: [ 0.45, 1 ], weight: 1.6, upright: 0.75, wave: [ 1.25, 0.65 ], stand: true, crowd: 0.5, dead: 0.12,
		},
		{
			name: 'massive coral', palette: FS.MASSIVE_CORAL, paint: poritesPaint( FS.MASSIVE_CORAL.rough, FS.MASSIVE_CORAL.main[ FS.MASSIVE_CORAL.main.length - 1 ] ), geometry: G.massiveCoralGeometry, lod: true,
			capacity: 8000, stiffness: 1e3, scale: [ 0.4, 2.6 ], radius: 0.5,
			depth: [ 3, 13 ], slope: [ 0.35, 1 ], weight: 0.3, upright: 0.4, wave: [ 1.1, 0.8 ], dead: 0.08, warp: 0.15, tall: 0.25,
		},
		{
			name: 'soft coral', palette: FS.SOFT_CORAL, paint: softCoralPaint( FS.SOFT_CORAL.rough ), geometry: G.softCoralGeometry, lod: true,
			capacity: 8000, stiffness: 0.6, scale: [ 0.7, 1.4 ], radius: 0.13,
			depth: [ 4, 15 ], slope: [ 0.1, 0.85 ], weight: 0.9, upright: 0.55,
		},
		{
			name: 'sea fan', palette: FS.SEA_FAN, paint: seaFanPaint( FS.SEA_FAN.rough ), geometry: G.seaFanGeometry, lod: true,
			capacity: 4000, stiffness: 1.2, scale: [ 0.6, 1.4 ], radius: 0.2,
			depth: [ 5, 16 ], slope: [ 0.1, 0.8 ], weight: 0.8, upright: 0.7, acrossSwell: true,
		},
		{
			name: 'rock blocks', whole: true, palette: FS.ROCK, paint: rockPaint( FS.ROCK.rough, FS.SPONGE ), geometry: G.rockBlockGeometry, lod: true,
			capacity: 8000, stiffness: 1e3, scale: [ 0.5, 2.2 ], radius: 0.5,
		},
		{
			name: 'urchins', palette: FS.URCHIN, paint: urchinPaint( FS.URCHIN.rough ), geometry: G.urchinGeometry, lod: true,
			capacity: 6000, stiffness: 1e3, scale: [ 0.8, 1.2 ], radius: 0.11,
		},
		{
			name: 'sea cucumbers', palette: FS.SEA_CUCUMBER, paint: seaCucumberPaint( FS.SEA_CUCUMBER.rough ), geometry: G.seaCucumberGeometry, lod: true,
			capacity: 3000, stiffness: 1e3, scale: [ 0.7, 1.2 ], radius: 0.12,
		},
		{
			name: 'giant clams', palette: FS.GIANT_CLAM, paint: giantClamPaint( FS.GIANT_CLAM.rough, FS.CLAM_SHELL ), geometry: G.giantClamGeometry, lod: true,
			capacity: 3000, stiffness: 1e3, scale: [ 0.6, 1.25 ], radius: 0.16, upright: 0.7,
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
		this.kinds.forEach( ( _K, i ) => {

			const from = this.store[ i ], cells = this.cells[ i ], seen = this.seen[ i ];
			let count = 0, same = true;
			for ( let c = 0; c < cells.length; c ++ ) {

				if ( ! this.frustum.intersectsSphere( cells[ c ].sphere ) ) continue;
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
		yield* this.patchReefs( E, sites );
		yield* this.outcrops( E, sites, reefs );
		yield* this.bommies( E, sites, reefs );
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
	// seabedBeds: the moat's sand and the sheltered sand shallows), but in the reefs' grazing halos;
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
				if ( ! p ) continue;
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

	// The reef's ground (SeaHabitat.ts `reefCover`: the crest, the moat's pavement and bommies, the
	// spurs, the front, the slopes' patch reefs, the ridges, the knolls, the terraces): a cell of
	// PATCH_CELL metres takes a colony with the cover's chance, its kind by the depth, the floor's
	// slope and the swell at the bed as on the stones, kept apart by the kinds' sizes (colonies of a
	// reef crowd, their edges overlapping), and the hard ground's crevices take urchins.
	private * patchReefs( E: SeaEcology, sites: Site[][] ): Generator<void, void> {

		const H = E, B = H.reach, urchin = this.index( 'urchins' ), cucumber = this.index( 'sea cucumbers' ), clam = this.index( 'giant clams' );
		// the cells of hard ground a clam may take, laid out after the rest: i, j pairs
		const clamCells: number[] = [];
		const swellYaw = Math.atan2( E.swell.x, E.swell.z );
		// the colonies taken, by a 2 m grid cell, to keep them apart
		const grid = new Map<number, { x: number; z: number; r: number; k: number }[]>();
		const key = ( i: number, j: number ) => ( i + 4096 ) * 8192 + ( j + 4096 );
		const fits = ( x: number, z: number, r: number, k = - 1 ) => {

			const i0 = Math.floor( x / 2 ), j0 = Math.floor( z / 2 );
			for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

				for ( const t of grid.get( key( i, j ) ) ?? [] ) if ( Math.hypot( t.x - x, t.z - z ) < ( t.r + r ) * this.apart( t.k, k, 0.6 ) ) return false;

			}
			return true;

		};
		const take = ( x: number, z: number, r: number, k = - 1 ) => {

			const c = key( Math.floor( x / 2 ), Math.floor( z / 2 ) );
			let list = grid.get( c );
			if ( ! list ) grid.set( c, list = [] );
			list.push( { x, z, r, k } );

		};
		const e = 0.25, per = Math.round( H.zoneCell / PATCH_CELL ), zones = Math.round( ( B.x1 - B.x0 ) / H.zoneCell );
		// (by the squares of the reef's ground's lattice that hold any, PATCH_CELL cells each side)
		for ( let zj = 0; zj < zones; zj ++ ) {

			for ( let zi = 0; zi < zones; zi ++ ) for ( let cj = 0; cj < per; cj ++ ) for ( let ci = 0; ci < per; ci ++ ) {

				if ( ! H.groundIn( zi, zj ) ) continue;
				const i = Math.round( B.x0 / PATCH_CELL ) + zi * per + ci, j = Math.round( B.z0 / PATCH_CELL ) + zj * per + cj;
				const rng = mulberry32( seedOf( i, j, 0x7ee5 ) );
				const x = ( i + rng() ) * PATCH_CELL, z = ( j + rng() ) * PATCH_CELL;
				const { cover, hard } = H.reefCover( x, z );
				if ( cover <= 0 ) continue;
				if ( hard > 0.5 ) clamCells.push( i, j );
				if ( rng() > cover || ! H.offStones( x, z, 0.1 ) ) continue;
				const y = H.floor( x, z ), depth = - y;
				const n = new THREE.Vector3( H.floor( x - e, z ) - H.floor( x + e, z ), 2 * e, H.floor( x, z - e ) - H.floor( x, z + e ) ).normalize();
				// urchins in the crevices of the hard ground, a few together
				if ( hard > 0.5 && rng() < 0.04 ) {

					const count = 1 + Math.floor( rng() * 4 );
					for ( let u = 0; u < count; u ++ ) {

						const ux = x + ( rng() - 0.5 ) * 0.6, uz = z + ( rng() - 0.5 ) * 0.6;
						if ( ! fits( ux, uz, 0.1 ) ) continue;
						take( ux, uz, 0.1 );
						sites[ urchin ].push( { x: ux, y: H.floor( ux, uz ) - 0.015, z: uz, scale: between( rng, this.kinds[ urchin ].scale ), up: new THREE.Vector3( 0, 1, 0 ), yaw: rng() * TAU, seed: rng(), morph: 0 } );

					}
					continue;

				}
				// a sea cucumber now and then on the hard ground and the rubble
				if ( hard > 0.3 && depth < CUCUMBER_DEPTH && rng() < 0.02 ) {

					if ( fits( x, z, 0.14 ) ) {

						take( x, z, 0.14 );
						this.lie( E, sites[ cucumber ], rng, x, z, rng() * TAU );

					}
					continue;

				}
				const k = this.pick( depth, n.y, rng, E.wave( x, z, depth ), x, z );
				if ( k < 0 ) continue;
				const K = this.kinds[ k ];
				const scale = fit( K, between( rng, K.scale ), depth ), rad = K.radius * scale;
				if ( scale <= 0 || ! fits( x, z, rad, k ) ) continue;
				take( x, z, rad, k );
				const up = n.clone().lerp( new THREE.Vector3( 0, 1, 0 ), K.upright ?? 0.5 ).normalize();
				const yaw = K.acrossSwell ? swellYaw + ( rng() - 0.5 ) * 0.5 : rng() * TAU;
				sites[ k ].push( { x, y: y - 0.02, z, scale, up, yaw, seed: rng(), morph: this.morph( K, rng ) } );

			}
			yield;

		}
		// giant clams last, in the gaps the colonies left on the hard ground, each cell's from draws of its
		// own, so the patch reefs are laid out as they are without them
		const KC = this.kinds[ clam ], chance = CLAM_COVER * PATCH_CELL * PATCH_CELL;
		for ( let c = 0; c < clamCells.length; c += 2 ) {

			if ( c > 0 && c % 8192 === 0 ) yield;
			const i = clamCells[ c ], j = clamCells[ c + 1 ];
			const rng = mulberry32( seedOf( i, j, CLAM_SALT ) );
			const x = ( i + rng() ) * PATCH_CELL, z = ( j + rng() ) * PATCH_CELL, y = H.floor( x, z );
			if ( rng() >= chance * clamShare( - y ) || H.reefCover( x, z ).hard <= 0.5 || ! H.offStones( x, z, 0.1 ) ) continue;
			const n = new THREE.Vector3( H.floor( x - e, z ) - H.floor( x + e, z ), 2 * e, H.floor( x, z - e ) - H.floor( x, z + e ) ).normalize();
			const scale = between( rng, KC.scale ), rad = KC.radius * scale;
			if ( n.y < CLAM_SLOPE || ! fits( x, z, rad, clam ) ) continue;
			take( x, z, rad, clam );
			sites[ clam ].push( this.clamSite( rng, x, y - 0.02, z, n, scale ) );

		}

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

	// The reef's large coral heads (SeaHabitat.ts `headCover`: the moat's bommies, the upper slope's
	// patch reefs, the knolls' tops): a cell of BOMMIE_CELL metres over the square the life is laid
	// out in (SeaEcology.ts ECOLOGY_HALF) takes a head with the heads' share times BOMMIE_COVER, a
	// massive Porites or a table Acropora at the large end of their sizes, which read through the
	// water from the island's views where smaller colonies do not; none on an outcrop, none deeper
	// than BOMMIE_DEPTH.
	private * bommies( E: SeaEcology, sites: Site[][], reefs: ReefFootprint[] ): Generator<void, void> {

		const table = this.kinds.findIndex( ( K ) => K.name === 'table coral' ), massive = this.kinds.findIndex( ( K ) => K.name === 'massive coral' );
		const e = 0.4, n = Math.ceil( ECOLOGY_HALF / BOMMIE_CELL );
		for ( let j = - n; j < n; j ++ ) {

			for ( let i = - n; i < n; i ++ ) {

				const rng = mulberry32( seedOf( i, j, 0xb033 ) );
				const x = ( i + 0.15 + rng() * 0.7 ) * BOMMIE_CELL, z = ( j + 0.15 + rng() * 0.7 ) * BOMMIE_CELL;
				const cover = E.headCover( x, z ) * BOMMIE_COVER;
				if ( cover <= 0 || rng() > cover || ! E.offStones( x, z, 0.3 ) || ! E.offOutcrops( x, z, 0.3 ) ) continue;
				const y = E.floor( x, z );
				if ( - y < BOMMIE_DEPTH[ 0 ] || - y > BOMMIE_DEPTH[ 1 ] ) continue;
				const nrm = new THREE.Vector3( E.floor( x - e, z ) - E.floor( x + e, z ), 2 * e, E.floor( x, z - e ) - E.floor( x, z + e ) ).normalize();
				const k = rng() < 0.6 ? massive : table, K = this.kinds[ k ];
				// the large end of the kind's sizes, held to leave a quarter of the water over it in the
				// moat (a colony some 0.45 m tall at scale 1)
				const scale = Math.min( K.scale[ 1 ] * ( 0.75 + 0.35 * rng() ), 0.75 * - y / 0.45 );
				if ( scale < K.scale[ 0 ] ) continue;
				const up = nrm.lerp( _up, K.upright ?? 0.5 ).normalize();
				sites[ k ].push( { x, y: y - 0.04, z, scale, up, yaw: rng() * TAU, seed: rng(), morph: this.morph( K, rng ) } );
				reefs.push( { x, z, radius: K.radius * scale } );

			}
			yield;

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
