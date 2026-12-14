import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { LEVEL_SWITCH, PLANT_PART, PlantInstances, levelDraws, type PlantDraw, type PlantInstance, type Shared, type VegetationKind, type WaveMaps } from '../../render/index.ts';
import { fbm2, hash3i, mulberry32, noise3, runSteps, smoothstep, type Rng } from '../../render/data.ts';
import { MEADOW_COVER } from '../world/Seabed.ts';
import { islandQuality } from '../IslandQuality.ts';
import type { SeaHabitat } from './SeaHabitat.ts';
import * as G from './FloorGeometry.ts';
import * as FS from './FloorSpecies.ts';
import { haloAt, reefMapSteps, type ReefMap } from './ReefMap.ts';
import { LOD_PIXELS, MAX_EXCURSION, MIN_PIXELS, WARP_PHASE, floorHeading, makeFloorMaterial, floorCasterPosition, plantFloorInstance, seagrassPaint, sargassumPaint, tablePaint, thicketPaint, giantClamPaint, seaCucumberPaint, seaStarPaint, type FloorPainter, type FloorSway, type FloorSwell } from './FloorMaterial.ts';

// The sea floor's fixed life.
//
// The sea floor's fixed life, as the island's views see it, looking down through the water from
// tens of metres: few kinds, many of each. A wide top of the reef shows three things from above:
// the corals' dark stands, the Sargassum's golden-brown beds, and the bare reef rock and its pools
// of sand between them; the sand round the reef is bright, with the seagrass's meadows on it. Each
// kind is at its real size (FloorSpecies.ts, FloorGeometry.ts) and is laid out from the sea's
// habitat (SeaHabitat.ts), from the zone to the stand to the colony, the large before the small:
//   - on the tops of the reef's bodies (Reef.ts, read through SeaHabitat.ts's lattice), each of
//     these on its own ground, none in a pool of sand:
//       - the Sargassum's beds (BEDS) on the shallow tops, in a belt along the coast through
//         the middle of the platform, longer along the coast than across it, their edges ragged: an attached, upright plant per
//         square of a grid, every one held under the sea's surface
//       - the corals' stands (COVER) over most of the rest, most along a body's rim and fewer in
//         the middle of a wide top, some 5 to 20 m across, the reef rock bare between them. A stand
//         is of one kind by where it lies (ZONE): table Acropora along every body's outline, in a
//         band that is widest where the coast faces the swell; branching Acropora on the rest. The
//         tables are laid out in passes from the largest to the smallest (TABLES), each pass taking
//         the room the last left and overlapping the plates before it, which `tiers` then raises
//         clear of each other, as tables shingle a reef's edge. The branching corals' pieces
//         (THICKETS) overlap each other by about half, each with its own outline, heading and
//         height, into one continuous thicket per stand. A stand's colonies are mostly of one morph
//         (MORPH). Every coral stays CLEAR metres under the sea's mean level.
//   - on the sand, the tape seagrass (Enhalus acoroides) by the floor's seagrass cover (Terrain.ts
//     `meadow`: the sheltered shallows' sand, never on a reef body or close to one). Where the cover
//     is whole, a clump of shoots per MEADOW.cell square, the clumps overlapping into a closed
//     meadow; where it is thin, lone tufts of a few clumps (TUFTS), fewer the thinner it is. The
//     leaves lengthen with the depth, from under a metre in the shallows to about two in the
//     deepest meadows. The blades alone draw it, and cast the shade on the sand under and beside
//     them (`casts`), so the shade ends where the leaves do. It keeps out of
//     the pale sand round a body (ReefMap.ts) and is drawn no deeper than MEADOW.depth.
//   - the animals that lie on the floor, few of each, where each lives: giant clams (Tridacna) set
//     in the reef's bare rock in the light of the shallow tops (CLAMS); slender sea stars (Linckia)
//     on that bare rock and on the sand at a body's foot; horned sea stars (Protoreaster nodosus)
//     on the sand of the meadows' thin ground; black sea cucumbers (Holothuria atra) on the sand,
//     most at a body's foot and in its pools of sand (LYING).
// Nothing grows on the stones at the cliffs' feet (Stones.ts). Everything is a function of the land
// (the habitat's fields, the reef's bodies) and fixed seeds, laid out once at load: every pass takes
// one candidate per square of its own world-anchored grid, its numbers from the square's hash.
// Nothing integrates: the sway is a function of the scene clock (FloorMaterial.ts), so the test mode
// needs nothing of it (docs/reference/test-mode.md).
//
// The tier's `seaFloor` (Quality.ts) sets the share of the corals' colonies and of the Sargassum
// laid out: below 1, each is kept or left by a hash of its place (`write`), the reef's cost falling
// with it, and the corals kept grow to keep the reef's cover (up to THIN_GROW); the seagrass, which
// costs little, is laid out whole. The setting changes on a running page (`setDensity`): the sites
// the load found are kept, and kept or left again and written as a load at the new share writes
// them, so the page draws what a fresh load with the setting draws.
//
// The seagrass and the Sargassum are plants as the land's are: each a kind of the shared plants
// (render/vegetation/PlantInstances.ts; `plantKinds`, registered with the vegetation by the island's
// stages), culled on the GPU, switched between their two levels where the colony spans its kind's
// `lodPixels`, and thinned past where their finest parts grow under MIN_PIXELS on screen (`plant`),
// by the rule every plant thins by (Lod.ts THIN); the Sargassum's share kept by the tier is the
// plants' `share`. They are placed by the plants' rule (FloorMaterial.ts `plantFloorInstance`) and
// cast into the refracted sun's map from the plants' rest casters at their far level. The rest
// below holds for the corals and the animals.
// Drawn as one instanced mesh per kind, its buffers made for every site the layout found, which no
// share exceeds (the layout runs once, at load, before them, so a kind has no limit of its own: how
// much grows is the layout's constants', judged on what a frame costs), in the world's group, so
// the refracted sun's map shades it (RefractedSun.ts bindTerrain) and the opaque prepass takes it (OpaquePrepass.ts). A kind
// that `casts` (the tables, whose plates stand over the sand, and the seagrass and the Sargassum,
// whose leaves shade the sand and the rock under them) is drawn into that map too, every colony at rest (`casters`); the others
// cast no shadow. Each kind's colonies are kept sorted by
// CELL metres square of the floor, and only the squares that can lie in the camera's view are drawn
// (`update`). Every kind has two levels
// (FloorGeometry.ts): each instance is drawn by the level its screen size picks (the kind's
// `lodPixels`), and the kinds' switches are set so that the island's views draw the far level, but
// for the largest tables seen from the nearest. The far level's mesh draws every colony in view;
// the near level's only those near enough to want it, copied into its own instances each frame
// (tools/island/sea-draws.mjs counts them).

type Range = readonly [ number, number ];

// (`lift`: a plate's tier, `tiers`)
export interface FloorSite { x: number; y: number; z: number; scale: number; up: THREE.Vector3; yaw: number; seed: number; morph: number; lift?: number }

// A kind whose plates stand in tiers (`tiers`): its form at scale 1 (m; FloorGeometry.ts TABLE_FORM),
// its reach round the stalk by the angle in its own frame, and the most a tier raises its plate: `most`
// metres, and `rise` metres for each metre of its scale (a small plate stands on a short stalk).
interface TierForm { stalk: number; stalkRadius: number; below: number; above: number; reach: number; reachAt: ( a: number ) => number; most: number; rise: number }

export interface FloorKind {
	name: string;
	palette: FS.FloorPalette; paint: FloorPainter;
	// the model's two levels (`geometry( true )` the far one), the near one drawn while the colony
	// spans more than `lodPixels` on screen (FloorMaterial.ts LOD_PIXELS if not set)
	geometry: ( far?: boolean ) => THREE.BufferGeometry; lod?: boolean; lodPixels?: number;
	// a third, coarser level (FloorGeometry.ts, the corals), drawn while the colony spans fewer than
	// its `pixels` on screen
	farthest?: { geometry: () => THREE.BufferGeometry; pixels: number };
	// a ribbon's full width at scale 1 (m), for the far widening; double-sided ribbons
	thin?: number; doubleSided?: boolean;
	// how much of the light a thin leaf lets through (FloorMaterial.ts; a coral lets none)
	translucency?: number;
	// a canopy of small leaves (FloorMaterial.ts `canopy`): the height at scale 1 (m) of the plane
	// through its top on which its leaves read the caustics once they are a pixel or two on the
	// screen, and a leaf's width at scale 1 (m), against which their size on the screen is measured
	canopy?: { height: number; leaf: number };
	// laid out whole at any density (the tier's `seaFloor`): the seagrass, which costs little
	whole?: boolean;
	// drawn as a kind of the shared plants (see the header): its model's height at scale 1 (m, where
	// its share along the stem runs to 1), and the width at scale 1 (m) of its finest part, which
	// thins it where under MIN_PIXELS on screen
	plant?: { height: number; thin: number };
	// its colonies kept at a density under 1 grow to keep the reef's cover (`write`): the corals
	regrow?: boolean;
	// how it moves with the water (FloorMaterial.ts FloorSway): the seagrass and the Sargassum; the
	// corals and the animals stand still
	sway?: FloorSway;
	scale: Range;
	// the footprint's radius at scale 1 (m)
	radius: number;
	// each colony's own outline and height (FloorMaterial.ts `warp`, `tall`), and the plates' tiers
	// (`tiers`)
	warp?: number; tall?: number; tiers?: TierForm;
	// whether it casts in the refracted sun's map (`casters`): a kind whose shadow on the floor is
	// seen beside it, a plate standing over the sand; or under it, a meadow's leaves over the sand
	// between them, a Sargassum bed's crowns over the reef's rock (without it the bed stood lit
	// underneath, as if afloat over the rock) (a shade by the cover alone, its leaves casting none, ended at the cover's edge
	// in a hard line beyond the leaves, a dark blob round a small patch)
	casts?: boolean;
}

const TAU = Math.PI * 2;
const _eye = new THREE.Vector3(), _p = new THREE.Vector3();
const _up = new THREE.Vector3( 0, 1, 0 );
// the least gap between two plates in tiers (m), and the shares of its scale a table tries in turn
// where it does not fit: `tiers`
const TIER_GAP = 0.01, TIER_SHRINK = [ 1, 0.7, 0.5 ] as const;
// a number in [0, 1) from a site's random number
const hashUnit = ( seed: number ) => mulberry32( Math.floor( seed * 4294967296 ) ^ 0x71e5 )();

// The reef's tops (`reef`), from the zone to the stand to the colony. Nothing grows where a pool of
// sand's share (Reef.ts `pool`) is over POOL: under it the rock only dips toward the pool, and the
// sand lies from a share of about three quarters.
//   - BEDS: the Sargassum's beds, on the tops between the first and the second of `depth` metres
//     under the sea (whole between the inner two, fading to none at the outer). A noise over those
//     tops, `along` metres long along the coast and `across` metres across it (it is read round
//     the island's centre, on a circle `out` metres past the island's mean radius), raised by
//     `band` in the belt across the platform (Reef.ts `deep`: whole between the inner two of `belt`,
//     none past the outer) and by `facing` where the coast faces the swell (Reef.ts `facing`), and
//     lowered by `rim` along a body's rim, which the corals keep; cut at the level that leaves
//     `share` of those tops over it (the level is taken from the tops themselves, so the share
//     holds on any reef). A bed takes a plant a `cell` square with a chance that rises from none at
//     the level to whole `edge` of the noise over it, so a bed thins out to a ragged edge; a plant's
//     scale (its height, m) lies in `scale`, the taller toward the bed's middle, and its top stays
//     `clear` metres under the sea's mean level. The corals keep `gap` of the noise off a bed.
//   - COVER: the corals' stands. A noise of about `size` metres over the tops, raised by `rim`
//     along a body's rim (Reef.ts `rim`) and lowered by up to `middle` from the first to the second
//     of `wide` metres inside its outline, as most grows at a reef's edge; cut at the level that
//     leaves `share` of the tops off the beds over it. A colony's chance rises from none at the
//     level to whole `edge` of the noise over it, so a stand thins out at its border, and the rest
//     is bare reef rock.
//   - ZONE: a stand's kind. The tables' weight is how near the body's outline the point lies
//     (whole within the first of `outer` metres inside it, none past the second) times the share
//     of the swell the coast near by faces (`lee` where it faces none, whole from the first to the
//     second of `facing`), so the tables edge every body and their band is widest on the swell's
//     side; a noise of `wander` metres moves it by up to `sway`, so the border between the two
//     corals wanders; over a half, tables, else branching corals.
//   - TABLES: the tables' passes, the largest first: a candidate a `cell` square with `chance`
//     (times the cover's), its scale (the plate's diameter, m) in `scale`. A plate's centre lies at
//     least `inside` of its radius and `edge` metres inside the body's outline, so a plate at the
//     edge overhangs it a little, and `apart` of two plates' summed radii from every plate before
//     it, so they overlap in tiers. A pass that `joins` takes a plate only within `touch` of the
//     summed radii of a plate before it, so the small plates gather round the large into a stand
//     and none lies alone on the rock. It leans by `lean` (rad) out toward the outline, as a table at
//     a reef's edge does toward the open water, and stands `sunk` metres into the top. A plate
//     takes its stand's morph with the chance `own`.
//   - THICKETS: the branching corals' pieces: a candidate a `cell` square (with the cover's chance),
//     its scale (the piece's radius, m) in `scale`, the smaller toward its stand's border (`rim`:
//     its share there); its radius times `inside` lies inside the body's outline, so the thicket
//     ends at the top's edge; `apart` of two pieces' summed radii between them, so each overlaps its
//     neighbours by more than half; clear of a table's plate by `offTables` of its own radius, and
//     of a pool of sand under it. It stands `sunk` metres into the top, on the lowest of the top
//     under it. A piece takes its stand's morph with the chance `own`.
//   - MORPH: the stands of one morph, a jittered Voronoi diagram of `cell` metres, its domain
//     warped by `warp` metres.
//   - CLEAR: the least water (m) left over a coral at the sea's mean level.
const POOL = 0.4;
const BEDS = { depth: [ 0.75, 0.95, 1.7, 1.95 ], along: 11, across: 6.5, out: 25, belt: [ 0.25, 0.45, 0.65, 0.85 ], band: 0.35, facing: 0.2, rim: 0.12, share: 0.2, edge: 0.05, gap: 0.03, cell: 0.45, scale: [ 0.45, 1.2 ], clear: 0.12 } as const;
const COVER = { size: 12, share: 0.9, edge: 0.06, rim: 0.1, middle: 0.06, wide: [ 4, 10 ] } as const;
const ZONE = { facing: [ 0.35, 0.65 ], lee: 0.45, outer: [ 3, 7 ], wander: 9, sway: 0.9 } as const;
const TABLES = {
	passes: [
		{ cell: 2.2, chance: 0.8, scale: [ 1.7, 2.5 ], joins: false },
		{ cell: 1.1, chance: 0.9, scale: [ 1, 1.7 ], joins: false },
		{ cell: 0.65, chance: 0.9, scale: [ 0.7, 1 ], joins: true },
		{ cell: 0.45, chance: 0.9, scale: [ 0.6, 0.75 ], joins: true },
	],
	inside: 0.75, edge: 0.3, apart: 0.55, touch: 0.95, lean: [ 0.01, 0.04 ], sunk: 0.03, own: 0.65,
} as const;
const THICKETS = { cell: 1.25, scale: [ 0.9, 1.5 ], rim: 0.6, inside: 0.9, apart: 0.42, offTables: 0.5, sunk: 0.05, own: 0.85 } as const;
const MORPH = { cell: 9, warp: 4, salt: 0x9a7c } as const;
const CLEAR = 0.45;
// the square (m) the reef's tops are sampled on for the beds' and the cover's levels
const LEVEL_CELL = 1;
const coverNoise = ( x: number, z: number ) => fbm2( x / COVER.size + 17.3, z / COVER.size - 4.9, 3 );
const zoneNoise = ( x: number, z: number ) => fbm2( x / ZONE.wander + 3.3, z / ZONE.wander + 11.7, 2 );
// The tape seagrass's meadow (`meadow`): a clump a `cell` square; the cover's chance, none at the
// first of `cover` and whole at the second; the deepest it is drawn (m: the beds' cover already ends
// by then, Bathymetry.ts SEAGRASS_DEPTH); and how far it keeps from a stone (m). A clump's leaves
// lengthen with the depth, `length[ 0 ]` plus `length[ 1 ]` for each metre of it (its scale: 1.15 m
// of leaf at 1), and a larger clump covers more of the floor, so fewer are laid: the chance falls
// by the scale to the power `fewer`.
// Under the meadow's cover the sand carries lone tufts (TUFTS): one to a `cell` square at most, with
// the chance `most` where the cover is `cover` and in proportion under it, none under `least`; a
// tuft is a few clumps within its `radius` (m), most at its middle, and stands whole inside its
// square.
const MEADOW = { cell: 0.3, cover: MEADOW_COVER, depth: 9, offStones: 0.3, length: [ 0.75, 0.22 ], fewer: 1 } as const;
const TUFTS = { cell: 2.4, cover: 0.16, least: 0.02, most: 0.55, radius: [ 0.25, 0.7 ], fill: 0.85 } as const;
// The giant clams (`reef`): a candidate a `cell` square of a body's top, at least `inside` metres
// inside its outline, with `chance` between the `depth`s (m) their mantle's symbiotic algae have
// the light at, where the top is level (its normal's y at least `level`). It and what lies on the rock (LYING `rock`) keep BARE of the summed radii from a
// table's plate and from a thicket's piece, whose outlines wander past their radii.
const CLAMS = { cell: 2.5, chance: 0.9, depth: [ 1, 5 ], inside: 0.6, level: 0.9 } as const;
const BARE = { tables: 1.15, thickets: 1 } as const;
// What lies on the floor (`reef`, `sand`), by kind: a candidate a `cell` square between the `depth`s
// (m), taken with the chance `rock` on a body's bare top; on the sand, `open` anywhere, more by
// `foot` at a body's foot and in its pools of sand (whole within the first of FOOT metres of its
// outline, none past the second) and by `grass` where the seagrass grows (whole from the first to
// the second of GRASS, its cover), on the sand its clumps leave open: the meadows' thin ground, their
// edges and their gaps. It lies `sink` metres into the floor at scale 1.
const LYING = {
	'sea cucumbers': { cell: 2, depth: [ 0.8, 8 ], rock: 0, open: 0.04, foot: 0.3, grass: 0.2, sink: 0.012, salt: 0x2c0b },
	'sea stars': { cell: 2.5, depth: [ 0.7, 6 ], rock: 0.7, open: 0.01, foot: 0.15, grass: 0, sink: 0.002, salt: 0x57a3 },
	'horned sea stars': { cell: 2, depth: [ 0.7, 5 ], rock: 0, open: 0.03, foot: 0, grass: 0.7, sink: 0.002, salt: 0x57a4 },
} as const;
const FOOT = [ 0.5, 6 ] as const;
const GRASS = [ 0.02, 0.2 ] as const;
// the share of a kind that lives between the depths `d` at `depth` (m), fading over a metre at
// each end
const depthShare = ( d: Range, depth: number ) => smoothstep( d[ 0 ] - 0.5, d[ 0 ] + 0.5, depth ) * ( 1 - smoothstep( d[ 1 ] - 1, d[ 1 ] + 1, depth ) );
// the square (m) the colonies are kept in for drawing only those in view
const CELL = 16;
// a cell's levels in a frame, for a kind with a third (`FloorLife.update`)
const BOTH = 0, FAR_ONLY = 1, FARTHEST_ONLY = 2;
// the salt of the hash that keeps a colony at a density under 1
const THIN_SALT = 0x5eaf;
// the most a coral kept at a density under 1 grows (`write`)
const THIN_GROW = 1.3;
/** The cell of a jittered Voronoi diagram of `cell` metres at ( x, z ), its domain warped by `warp`
 * metres: its random number. */
function voronoi( x: number, z: number, cell: number, warp: number, salt: number ): number {

	const wx = x + warp * fbm2( x * 0.08 + 5.3, z * 0.08 - 1.7, 2 );
	const wz = z + warp * fbm2( x * 0.08 - 7.9, z * 0.08 + 3.1, 2 );
	const i0 = Math.floor( wx / cell ), j0 = Math.floor( wz / cell );
	let d1 = Infinity, bi = 0, bj = 0;
	for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

		const cx = ( i + 0.15 + 0.7 * hash3i( i, j, salt ) ) * cell, cz = ( j + 0.15 + 0.7 * hash3i( i, j, salt + 1 ) ) * cell;
		const d = Math.hypot( cx - wx, cz - wz );
		if ( d < d1 ) {

			d1 = d; bi = i; bj = j;

		}

	}
	return hash3i( bi, bj, salt + 2 );

}
// the value under which the share `q` of `values` lies (sorts them)
const quantile = ( values: number[], q: number ) => values.sort( ( a, b ) => a - b )[ Math.min( Math.floor( q * values.length ), values.length - 1 ) ];
// Discs on the floor, kept in squares of `cell` metres (at least the largest two's summed radii):
// `fits` says whether a disc of radius `r` at ( x, z ) keeps `share` of the summed radii from every
// disc added.
function discs( cell: number ) {

	const grid = new Map<number, number[]>();
	const key = ( i: number, j: number ) => ( i + 32768 ) * 65536 + ( j + 32768 );
	return {
		add( x: number, z: number, r: number ): void {

			const k = key( Math.floor( x / cell ), Math.floor( z / cell ) );
			let list = grid.get( k );
			if ( ! list ) grid.set( k, list = [] );
			list.push( x, z, r );

		},
		fits( x: number, z: number, r: number, share: number ): boolean {

			const i0 = Math.floor( x / cell ), j0 = Math.floor( z / cell );
			for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) {

				const list = grid.get( key( i, j ) );
				if ( ! list ) continue;
				for ( let k = 0; k < list.length; k += 3 ) if ( Math.hypot( list[ k ] - x, list[ k + 1 ] - z ) < ( list[ k + 2 ] + r ) * share ) return false;

			}
			return true;

		},
	};

}
const between = ( rng: Rng, r: Range ) => r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * rng();
// an integer seed from a cell's hash
const seedOf = ( i: number, j: number, salt: number ) => Math.floor( hash3i( i, j, salt ) * 4294967296 );

/** A kind's material over its near model `near`, its extent from the origin `extent` (m), as the
 * floor makes it (also tools/render/wgsl-build's floor-life entry). */
export function floorMaterial( K: FloorKind, near: THREE.BufferGeometry, extent: number, shared: Shared, waveMaps: WaveMaps, swell: FloorSwell ): THREE.MeshStandardNodeMaterial {

	return makeFloorMaterial( { name: K.name, palette: K.palette, paint: K.paint, thin: K.thin, doubleSided: K.doubleSided, translucency: K.translucency, canopy: K.canopy, lod: K.lod ? { extent, pixels: K.lodPixels ?? LOD_PIXELS, farthest: K.farthest?.pixels } : undefined, baked: near.hasAttribute( 'aLight' ), warp: K.warp, tall: K.tall, lift: K.tiers?.stalk, sway: K.sway, shared, waveMaps, swell } );

}

// the most a tier raises a table's plate (m), and the most for each metre of its scale
const TIER_MOST = 0.45, TIER_RISE = 0.35;

// How the seagrass and the Sargassum sway (FloorMaterial.ts FloorSway). A tape seagrass's leaf is a
// thin strap: it bends within its first 30 cm, leans up to about 35 degrees, falls a little behind
// the water (a sixth of a second a metre up: more and its tips sway out of step with the waves
// seen over them), keeps one and a half times the surface's motion however deep its meadow lies
// (a few metres down the water's own is a centimetre or two, and the meadow read as still from
// the island camera), and flaps across its face about once every one to two seconds, a
// centimetre and some more where the water runs fast. A Sargassum's axes are stiffer and its
// bladders hold it up: it bends over a longer base, leans up to about 20 degrees (a bed laid flat
// by the swell reads as a dark patch from above), falls behind less, and its crown quivers as one,
// a little faster.
const SEAGRASS_SWAY: FloorSway = { stiffness: 0.3, lean: 0.6, least: 1.5, lag: 0.15, flutter: { mode: 'blade', amplitude: 0.012, gain: 0.08, rate: [ 0.5, 0.9 ], wave: 0.5 } };
const SARGASSUM_SWAY: FloorSway = { stiffness: 0.45, lean: 0.35, least: 0, lag: 0.1, flutter: { mode: 'crown', amplitude: 0.008, gain: 0.05, rate: [ 0.6, 1.1 ], wave: 0.35 } };

/** The kinds of the floor's fixed life, as the page builds them (also tools/render/wgsl-build's
 * floor-life entry). */
export function floorKinds(): FloorKind[] {

	return [
		{
			// (`plant.thin`: about the width of the far level's leaf, which the island's views draw)
			name: 'enhalus', whole: true, casts: true, palette: FS.ENHALUS, paint: seagrassPaint( FS.ENHALUS.rough ), geometry: G.enhalusGeometry, lod: true, lodPixels: 220,
			plant: { height: G.FLOOR_HEIGHT.enhalus, thin: 0.036 }, doubleSided: true, translucency: FS.LEAF_TRANSLUCENCY, sway: SEAGRASS_SWAY, scale: [ 0.6, 1.7 ], radius: 0.26,
		},
		{
			// (its scale is its height in metres: FloorGeometry.ts FLOOR_HEIGHT)
			// (`plant.thin`: its leaf's width, as its canopy's)
			name: 'sargassum', casts: true, palette: FS.SARGASSUM, paint: sargassumPaint( FS.SARGASSUM.rough ), geometry: G.sargassumGeometry, lod: true, lodPixels: 260,
			plant: { height: G.FLOOR_HEIGHT.sargassum, thin: 0.022 }, doubleSided: true, translucency: FS.LEAF_TRANSLUCENCY, canopy: { height: G.FLOOR_HEIGHT.sargassum * 0.75, leaf: 0.022 }, sway: SARGASSUM_SWAY, scale: [ BEDS.scale[ 0 ], BEDS.scale[ 1 ] ], radius: 0.35,
		},
		{
			name: 'table coral', regrow: true, casts: true, palette: FS.TABLE_CORAL, paint: tablePaint( FS.TABLE_CORAL.rough ), geometry: G.tableCoralGeometry, lod: true, lodPixels: 90,
			farthest: { geometry: () => G.tableCoralGeometry( 'farthest' ), pixels: 48 },
			scale: [ 0.6, 2.5 ], radius: 0.5,
			warp: 0.18, tiers: { ...G.TABLE_FORM, reachAt: G.tableReach, most: TIER_MOST, rise: TIER_RISE },
		},
		{
			name: 'branching coral', regrow: true, palette: FS.BRANCHING_CORAL, paint: thicketPaint( FS.BRANCHING_CORAL.rough ), geometry: G.branchingCoralGeometry, lod: true, lodPixels: 320,
			farthest: { geometry: () => G.branchingCoralGeometry( 'farthest' ), pixels: 80 },
			scale: [ 0.45, 1.5 ], radius: 1,
			warp: 0.2, tall: 0.2,
		},
		{
			// (its scale times CLAM.length is its shell's length: 0.35 to 0.85 m)
			name: 'giant clams', palette: FS.GIANT_CLAM, paint: giantClamPaint( FS.GIANT_CLAM.rough, FS.CLAM_SHELL ), geometry: G.giantClamGeometry, lod: true,
			scale: [ 1.25, 3 ], radius: 0.16,
		},
		{
			name: 'sea cucumbers', palette: FS.SEA_CUCUMBER, paint: seaCucumberPaint( FS.SEA_CUCUMBER.rough ), geometry: G.seaCucumberGeometry, lod: true,
			scale: [ 0.7, 1.5 ], radius: 0.18,
		},
		{
			name: 'sea stars', palette: FS.SEA_STAR, paint: seaStarPaint( FS.SEA_STAR.rough, false ), geometry: ( far ) => G.seaStarGeometry( 'slender', far ), lod: true,
			scale: [ 0.8, 1.3 ], radius: G.STARS.slender.arm,
		},
		{
			name: 'horned sea stars', palette: FS.HORNED_STAR, paint: seaStarPaint( FS.HORNED_STAR.rough, true ), geometry: ( far ) => G.seaStarGeometry( 'horned', far ), lod: true,
			scale: [ 0.9, 1.4 ], radius: G.STARS.horned.arm,
		},
	];

}

// a kind that casts in the refracted sun's map: its instances there and their bounds
type Caster = { kind: number; geometry: THREE.InstancedBufferGeometry; attrs: Record<'iPlace' | 'iTurn' | 'iVary', THREE.InstancedBufferAttribute>; bounds: THREE.Box3 };

/** A kind drawn as plants (see the header; also tools/render/wgsl-build's floor-life entry): its
 * two levels, each vertex with its share along the stem (PLANT_PART: its height over the model's,
 * the parts off the stem's tube, so a plant takes its scale whole and its lean as a shear), and a
 * plant at every site: turned and leant onto the floor it grows on (its `up`), its own heading
 * kept (FloorMaterial.ts `plantFloorInstance`), switching where the colony spans `lodPixels` (the
 * stem's width that switches at the plants' LEVEL_SWITCH pixels then) and thinning from where its
 * finest part is MIN_PIXELS wide; its share kept by the tier, `share`, for a kind not laid out
 * whole. */
export function floorPlants( K: FloorKind, near: THREE.BufferGeometry, extent: number, sites: readonly FloorSite[], o: { shared: Shared; waveMaps: WaveMaps; swell: FloorSwell; density: number } ): { plants: PlantInstances; kind: VegetationKind; share: THREE.UniformNode<'float', number> | null } {

	const P = K.plant!, pixels = K.lodPixels ?? LOD_PIXELS;
	const parted = ( geometry: THREE.BufferGeometry ) => {

		const position = geometry.getAttribute( 'position' ), part = new Float32Array( position.count * 2 );
		for ( let k = 0; k < position.count; k ++ ) part[ k * 2 ] = Math.max( position.getY( k ), 0 ) / P.height;
		geometry.setAttribute( PLANT_PART, new THREE.BufferAttribute( part, 2 ) );
		geometry.name = K.name;
		return geometry;

	};
	const draws: PlantDraw[] = levelDraws( 0, 0, parted( near ), parted( K.geometry( true ) ), true );
	const plants = sites.map( ( s ): PlantInstance => {

		const lean = Math.acos( Math.min( s.up.y, 1 ) ), yaw = Math.atan2( s.up.z, s.up.x ), scale = s.scale;
		return {
			prototype: 0, x: s.x, y: s.y, z: s.z, yaw, height: P.height * scale, scale, girth: scale, limb: scale, lean, bow: 0, load: 0,
			width: extent * scale * LEVEL_SWITCH.pixels / pixels, reach: extent * scale + MAX_EXCURSION, look: [ s.seed, s.morph, s.yaw + yaw, scale ],
		};

	} );
	const share = K.whole ? null : uniform( o.density );
	const material = ( instances: PlantInstances ) => makeFloorMaterial( {
		name: K.name, palette: K.palette, paint: K.paint, doubleSided: K.doubleSided, translucency: K.translucency, canopy: K.canopy,
		baked: near.hasAttribute( 'aLight' ), sway: K.sway, shared: o.shared, waveMaps: o.waveMaps, swell: o.swell, instance: plantFloorInstance( instances.vertex() ),
	} );
	let whole: THREE.Material | null = null, fading: THREE.Material | null = null;
	const instances = new PlantInstances( {
		name: K.name, parts: [ K.name ], draws, plants, casts: false, share: share ?? undefined,
		// (the reference: where its finest part is MIN_PIXELS wide, as a share of where the colony
		// spans `lodPixels`)
		thin: { reference: P.thin * pixels / ( MIN_PIXELS * extent ) },
		material: ( draw, own ) => {

			if ( draw.fade === 0 ) return whole ??= material( own );
			if ( ! fading ) {

				const m = material( own );
				own.useStipple( m );
				fading = m;

			}
			return fading;

		},
	} );
	const kind: VegetationKind = {
		name: K.name, root: instances.roots[ 0 ], prepass: false, shadowFilter: 'ordinary', sunCaster: false, rainBake: false, mirrored: false,
		cost: K.whole ? 'none' : 'seaFloor', testMode: 'stateless',
	};
	return { plants: instances, kind, share };

}

/** The sea floor's fixed life (see the header). */
export class FloorLife {

	readonly group = new THREE.Group();
	/** The casters of the refracted sun's map (render/lighting/RefractedSun.ts `addPlaced`): each
	 * kind that `casts`, every colony at rest. */
	readonly casters: { geometry: THREE.BufferGeometry; position: THREE.Node<'vec3'>; name: string; bounds: THREE.Box3 }[] = [];
	// each caster's kind and its instances (`casters`: every colony laid out)
	private readonly casting: Caster[] = [];
	private readonly kinds: FloorKind[];
	// every site the layout found, by kind, before the share kept (`write`)
	private readonly sites: FloorSite[][];
	// each kind's far mesh (a kind drawn as plants: none)
	private readonly meshes: ( THREE.Mesh | null )[];
	/** The kinds drawn as plants (see the header), for the vegetation's registry. */
	readonly plantKinds: VegetationKind[] = [];
	// their share kept by the tier (`setDensity`), for a kind not laid out whole
	private readonly plantShares: THREE.UniformNode<'float', number>[] = [];
	// their plants, by kind (null for the others)
	private readonly plants: ( PlantInstances | null )[] = [];
	// each kind's colonies (`store`: place, turn and vary, four floats each), sorted by CELL metres
	// square of the floor (`cells`: a sphere round each cell's colonies, and their range), and the
	// cells the last frame drew (`seen`); the mesh in `meshes` (a kind with two levels: its far
	// level) draws copies of the colonies of the cells in view (`attrs`)
	private readonly store: Record<'iPlace' | 'iTurn' | 'iVary', Float32Array>[] = [];
	private readonly cells: { sphere: THREE.Sphere; start: number; count: number }[][] = [];
	private readonly seen: { list: Int32Array; count: number }[] = [];
	private readonly attrs: ( Record<'iPlace' | 'iTurn' | 'iVary', THREE.InstancedBufferAttribute> | null )[];
	// a kind with two levels: its near level's mesh, its own instances (`nearAttrs`: those near
	// enough to want it, copied each frame, and which they were, `nearList`), and its model's
	// bounding radius at scale 1 (m)
	private readonly nearMeshes: ( THREE.Mesh | null )[] = [];
	// a kind with a third level (`farthest`): its mesh and its own instances, and each cell's least
	// and greatest scale (`cellScales`, two floats a cell) and level in the last frame (`cellLevels`:
	// FAR_ONLY, FARTHEST_ONLY or both)
	private readonly farthestMeshes: ( THREE.Mesh | null )[] = [];
	private readonly farthestAttrs: ( Record<'iPlace' | 'iTurn' | 'iVary', THREE.InstancedBufferAttribute> | null )[] = [];
	private readonly cellScales: Float32Array[] = [];
	private readonly cellLevels: Uint8Array[] = [];
	private readonly nearAttrs: ( Record<'iPlace' | 'iTurn' | 'iVary', THREE.InstancedBufferAttribute> | null )[] = [];
	private readonly nearList: { index: Int32Array; count: number }[] = [];
	// each kind's reach round its place at scale 1 (m): its model's bounding sphere's, with its outline
	// and its tiers (the squares' spheres), and the model's alone (its level's screen size)
	private readonly extents: number[] = [];
	private readonly lodExtents: number[] = [];
	private readonly frustum = new THREE.Frustum();
	private readonly _m = new THREE.Matrix4();
	private readonly swell: FloorSwell = { time: uniform( 0 ), previousTime: uniform( 0 ), pixelAngle: uniform( 0.001 ) };
	private shown: Record<string, number> = {};

	private density: number;

	/** Lays out the share of the living colonies the tier's `seaFloor` keeps (IslandQuality.ts). */
	constructor( habitat: SeaHabitat, shared: Shared, waveMaps: WaveMaps, reefMap: ReefMap ) {

		this.group.name = 'floor life';
		const density = islandQuality().seaFloor;
		this.density = density;
		this.kinds = floorKinds();
		this.attrs = [];
		const nears = this.kinds.map( ( K ) => {

			const near = K.geometry();
			near.computeBoundingSphere();
			const extent = near.boundingSphere!.center.length() + near.boundingSphere!.radius;
			this.lodExtents.push( extent );
			this.extents.push( extent * ( 1 + ( K.warp ?? 0 ) ) * ( 1 + ( K.tall ?? 0 ) ) + ( K.tiers?.rise ?? 0 ) );
			return near;

		} );
		// the layout first: each kind's buffers hold every site it found, whatever the island's size
		// and whatever share of them is kept (`setDensity`)
		const laid = runSteps( this.layout( habitat ) );
		this.sites = laid.sites;
		this.meshes = this.kinds.map( ( K, i ) => {

			const near = nears[ i ], extent = this.lodExtents[ i ], room = Math.max( laid.sites[ i ].length, 1 );
			this.store.push( laid.store[ i ] );
			this.cells.push( [] );
			this.seen.push( { list: new Int32Array( 0 ), count: - 1 } );
			if ( K.plant ) {

				this.attrs.push( null );
				this.nearAttrs.push( null );
				this.nearList.push( { index: new Int32Array( 0 ), count: 0 } );
				this.nearMeshes.push( null );
				this.farthestMeshes.push( null );
				this.farthestAttrs.push( null );
				const own = floorPlants( K, near, extent, laid.sites[ i ], { shared, waveMaps, swell: this.swell, density } );
				this.plants.push( own.plants );
				this.plantKinds.push( own.kind );
				if ( own.share ) this.plantShares.push( own.share );
				return null;

			}
			this.plants.push( null );
			const material = floorMaterial( K, near, extent, shared, waveMaps, this.swell );
			const attr = () => new THREE.InstancedBufferAttribute( new Float32Array( room * 4 ), 4 );
			const attrs = { iPlace: attr(), iTurn: attr(), iVary: attr() };
			this.attrs.push( attrs );
			const nearAttrs = K.lod ? { iPlace: attr(), iTurn: attr(), iVary: attr() } : null;
			this.nearAttrs.push( nearAttrs );
			this.nearList.push( { index: new Int32Array( K.lod ? room : 0 ), count: 0 } );
			// a mesh over `base`, its level (0 near, 1 far, 2 farthest) in `aLod` for a kind with levels, over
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
			const farthestAttrs = K.farthest ? { iPlace: attr(), iTurn: attr(), iVary: attr() } : null;
			this.farthestAttrs.push( farthestAttrs );
			this.farthestMeshes.push( farthestAttrs ? meshOf( K.farthest!.geometry(), 2, farthestAttrs ) : null );
			return meshOf( K.lod ? K.geometry( true ) : near, 1 );

		} );
		this.apply( laid );
		reefMap.set( laid.map );
		// the kinds that cast in the refracted sun's map: every colony laid out, at the far level
		// (the map is drawn when the sun turns, not as the camera moves)
		this.kinds.forEach( ( K, i ) => {

			if ( ! K.casts || laid.sites[ i ].length === 0 ) return;
			const plants = this.plants[ i ];
			if ( plants ) {

				// (bounded as the other kinds' casters are, `placeCaster`: the plants' own bounds hold
				// their cull's pads, and the map's fit follows its casters' bounds)
				const rest = plants.restCaster( 1, ( p, look ) => floorHeading( p, look.z ) ), bounds = new THREE.Box3();
				rest.geometry.computeBoundingSphere();
				const sphere = rest.geometry.boundingSphere!, reach = sphere.center.length() + sphere.radius;
				for ( const site of laid.sites[ i ] ) bounds.expandByPoint( _p.set( site.x, site.y, site.z ).addScalar( - reach * site.scale ) ).expandByPoint( _p.set( site.x, site.y, site.z ).addScalar( reach * site.scale ) );
				this.casters.push( { geometry: rest.geometry, position: rest.position, name: K.name, bounds } );
				return;

			}
			const geometry = new THREE.InstancedBufferGeometry();
			const base = this.meshes[ i ]!.geometry;
			geometry.index = base.index;
			for ( const a of [ 'position', 'aData' ] ) geometry.setAttribute( a, base.getAttribute( a ) );
			const attrs = this.attrs[ i ]!;
			const own = {
				iPlace: new THREE.InstancedBufferAttribute( new Float32Array( attrs.iPlace.array.length ), 4 ),
				iTurn: new THREE.InstancedBufferAttribute( new Float32Array( attrs.iTurn.array.length ), 4 ),
				iVary: new THREE.InstancedBufferAttribute( new Float32Array( attrs.iVary.array.length ), 4 ),
			};
			for ( const [ a, attribute ] of Object.entries( own ) ) geometry.setAttribute( a, attribute );
			const caster = { kind: i, geometry, attrs: own, bounds: new THREE.Box3() };
			this.casting.push( caster );
			this.placeCaster( caster );
			this.casters.push( { geometry, position: floorCasterPosition( { warp: K.warp, tall: K.tall, lift: K.tiers?.stalk } ), name: K.name, bounds: caster.bounds } );

		} );

	}

	/** Lays the colonies out again at `density` (the tier's `seaFloor`, applied on a running page):
	 * the sites the load found, kept, grown and written as a load at that share does. True when the
	 * share changed, and with it the casters of the refracted sun's map. The layout runs at once, in
	 * the frame of the switch, which takes longer: a menu's choice, not a per-frame change. */
	setDensity( density: number ): boolean {

		if ( density === this.density ) return false;
		this.density = density;
		for ( const share of this.plantShares ) share.value = density;
		const laid: FloorLaid = { store: [], cells: [], counts: [], map: new Uint8Array( 0 ), sites: this.sites };
		for ( let i = 0; i < this.kinds.length; i ++ ) runSteps( this.write( i, this.sites[ i ], laid ) );
		this.apply( laid );
		for ( const caster of this.casting ) this.placeCaster( caster );
		return true;

	}

	// a caster's instances: every colony of its kind laid out, at rest, and where they stand, each
	// within its rest shape's sphere grown by the warp, the height and the tier's lift
	// (FloorMaterial.ts `restShape`), at its scale
	private placeCaster( caster: Caster ): void {

		const i = caster.kind, K = this.kinds[ i ], n = this.shown[ K.name ];
		for ( const key of [ 'iPlace', 'iTurn', 'iVary' ] as const ) {

			const a = caster.attrs[ key ];
			( a.array as Float32Array ).set( this.store[ i ][ key ] );
			a.clearUpdateRanges();
			a.addUpdateRange( 0, n * 4 );
			a.needsUpdate = true;

		}
		caster.geometry.instanceCount = n;
		const base = this.meshes[ i ]!.geometry;
		if ( ! base.boundingSphere ) base.computeBoundingSphere();
		const sphere = base.boundingSphere!, reach = ( sphere.center.length() + sphere.radius ) * ( 1 + ( K.warp ?? 0 ) ) * ( 1 + ( K.tall ?? 0 ) );
		const place = this.store[ i ].iPlace, vary = this.store[ i ].iVary, bounds = caster.bounds.makeEmpty();
		for ( let k = 0; k < n * 4; k += 4 ) {

			const r = ( reach + Math.max( vary[ k + 2 ], 0 ) ) * place[ k + 3 ];
			bounds.expandByPoint( _p.set( place[ k ] - r, place[ k + 1 ] - r, place[ k + 2 ] - r ) );
			bounds.expandByPoint( _p.set( place[ k ] + r, place[ k + 1 ] + r, place[ k + 2 ] + r ) );

		}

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

	/** The clock at scene time `time`, `dt` the clock's step since the last frame (0 paused);
	 * `camera` and `height` (the render's height in pixels) give the pixel's angle; `view`, the
	 * view-projection of all the frame draws under the sea (the camera's without one), the colonies
	 * drawn. */
	update( time: number, dt: number, camera: THREE.PerspectiveCamera, height: number, view?: THREE.Matrix4 ): void {

		this.swell.time.value = time;
		this.swell.previousTime.value = time - dt;
		const pixelAngle = 2 * Math.tan( THREE.MathUtils.degToRad( camera.fov ) / 2 ) / Math.max( height, 1 );
		this.swell.pixelAngle.value = pixelAngle;
		// Only the cells in view are drawn: their colonies copied, in their order, into the mesh's
		// instances, again only when the cells in view change (the horizon's views look away from
		// most of the reef, and every colony drawn costs its vertices three passes over).
		const eye = _eye.setFromMatrixPosition( camera.matrixWorld );
		this.frustum.setFromProjectionMatrix( view ?? this._m.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse ) );
		this.kinds.forEach( ( _K, i ) => {

			// (a kind drawn as plants is culled by them)
			const mesh = this.meshes[ i ], to = this.attrs[ i ];
			if ( ! mesh || ! to ) return;
			const from = this.store[ i ], cells = this.cells[ i ], seen = this.seen[ i ];
			// a kind with a third level sorts its cells by the sizes their colonies may span on screen
			// (with a margin for a camera that moves after the update): a cell whose colonies are all
			// above the farthest level's pixels goes to the far mesh alone, one whose colonies are all
			// below to the farthest mesh alone, one between to both, and the material picks each
			// colony's level exactly (the farthest views see nearly every cell at the farthest level,
			// and a far level drawn over them spent its vertices on the colonies it collapsed)
			const farthest = this.farthestMeshes[ i ], farthestTo = this.farthestAttrs[ i ];
			const levels = this.cellLevels[ i ], scales = this.cellScales[ i ];
			const span = farthest ? this.lodExtents[ i ] / ( this.kinds[ i ].farthest!.pixels * pixelAngle ) : 0;
			let count = 0, same = true;
			for ( let c = 0; c < cells.length; c ++ ) {

				const sphere = cells[ c ].sphere;
				if ( ! this.frustum.intersectsSphere( sphere ) ) continue;
				if ( count >= seen.count || seen.list[ count ] !== c ) same = false;
				seen.list[ count ++ ] = c;
				if ( ! farthest ) continue;
				// (a colony spans fewer than the pixels while its distance is above span times its scale)
				const d = sphere.center.distanceTo( eye ), near = Math.max( d - sphere.radius, 0 ), far = d + sphere.radius;
				const level = near > span * scales[ c * 2 + 1 ] * 1.25 ? FARTHEST_ONLY : far * 1.25 < span * scales[ c * 2 ] ? FAR_ONLY : BOTH;
				if ( levels[ c ] !== level ) same = false;
				levels[ c ] = level;

			}
			if ( count !== seen.count ) same = false;
			seen.count = count;
			if ( ! same ) {

				// the cells' colonies copied, in their order, into a mesh's instances
				const copy = ( into: THREE.Mesh, to: Record<'iPlace' | 'iTurn' | 'iVary', THREE.InstancedBufferAttribute>, skip: number ) => {

					let n = 0;
					for ( let k = 0; k < count; k ++ ) {

						if ( farthest && levels[ seen.list[ k ] ] === skip ) continue;
						const C = cells[ seen.list[ k ] ];
						for ( const key of [ 'iPlace', 'iTurn', 'iVary' ] as const ) ( to[ key ].array as Float32Array ).set( from[ key ].subarray( C.start * 4, ( C.start + C.count ) * 4 ), n * 4 );
						n += C.count;

					}
					for ( const a of Object.values( to ) ) {

						a.clearUpdateRanges();
						a.addUpdateRange( 0, n * 4 );
						a.needsUpdate = true;

					}
					( into.geometry as THREE.InstancedBufferGeometry ).instanceCount = n;

				};
				copy( mesh, to, FARTHEST_ONLY );
				if ( farthest && farthestTo ) copy( farthest, farthestTo, FAR_ONLY );

			}
			// a kind's near level draws only the colonies near enough to want it, copied in their
			// order into its own instances; the material still picks each colony's level exactly (the
			// game's views see the reef from some 40 m and more, nearly all of it at the far level, and
			// a near level drawn over every colony spent its vertices on the far ones it collapsed)
			const near = this.nearMeshes[ i ], nearTo = this.nearAttrs[ i ];
			if ( ! near || ! nearTo ) return;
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

				const a = from[ key ], b = nearTo[ key ].array as Float32Array;
				for ( let c = 0; c < m; c ++ ) b.set( a.subarray( list.index[ c ] * 4, list.index[ c ] * 4 + 4 ), c * 4 );
				nearTo[ key ].clearUpdateRanges();
				nearTo[ key ].addUpdateRange( 0, m * 4 );
				nearTo[ key ].needsUpdate = true;

			}

		} );

	}

	// ------------------------------------------------------------------ the layout

	private * layout( H: SeaHabitat ): Generator<void, FloorLaid> {

		const sites: FloorSite[][] = this.kinds.map( () => [] );
		yield* this.reef( H, sites );
		// the reef map (ReefMap.ts), whose pale sand round the bodies the meadow's shoots keep out of
		const map = yield* reefMapSteps( H );
		const clumps = discs( 2 );
		yield* this.meadow( H, map, sites, clumps );
		yield* this.sand( H, sites, clumps );
		const laid: FloorLaid = { store: [], cells: [], counts: [], map, sites };
		for ( let i = 0; i < this.kinds.length; i ++ ) yield* this.write( i, sites[ i ], laid );
		return laid;

	}

	private apply( laid: FloorLaid ): void {

		this.kinds.forEach( ( K, i ) => {

			this.store[ i ] = laid.store[ i ];
			this.cells[ i ] = laid.cells[ i ];
			this.seen[ i ] = { list: new Int32Array( laid.cells[ i ].length ), count: - 1 };
			if ( K.farthest ) {

				const scales = new Float32Array( laid.cells[ i ].length * 2 ), place = laid.store[ i ].iPlace;
				laid.cells[ i ].forEach( ( C, c ) => {

					let lo = Infinity, hi = 0;
					for ( let k = C.start; k < C.start + C.count; k ++ ) {

						lo = Math.min( lo, place[ k * 4 + 3 ] );
						hi = Math.max( hi, place[ k * 4 + 3 ] );

					}
					scales[ c * 2 ] = lo;
					scales[ c * 2 + 1 ] = hi;

				} );
				this.cellScales[ i ] = scales;
				this.cellLevels[ i ] = new Uint8Array( laid.cells[ i ].length );

			}
			this.shown[ K.name ] = laid.counts[ i ];
			// (the near level's copies are taken again)
			this.nearList[ i ].count = - 1;

		} );

	}

	// The tape seagrass's meadow (MEADOW): a clump of shoots per grid cell with the cover's chance
	// (Seabed.ts `meadow`), except in the pale sand round a reef body and next to a stone; the clumps'
	// heights vary little (their shoots' own vary more), so no clump stands apart. `clumps` takes
	// each clump's footprint, for what lies on the sand between them (`sand`).
	private * meadow( H: SeaHabitat, map: Uint8Array, sites: FloorSite[][], clumps: ReturnType<typeof discs> ): Generator<void, void> {

		const cell = MEADOW.cell, B = H.bounds, k = this.index( 'enhalus' ), K = this.kinds[ k ];
		for ( let j = Math.floor( B.z0 / cell ); j * cell < B.z1; j ++ ) {

			for ( let i = Math.floor( B.x0 / cell ); i * cell < B.x1; i ++ ) {

				const rng = mulberry32( seedOf( i, j, 0xe31 ) );
				const x = ( i + rng() ) * cell, z = ( j + rng() ) * cell;
				const g0 = H.grass( x, z );
				if ( g0 <= TUFTS.least ) continue;
				const g = g0 * ( 1 - haloAt( map, x, z ) );
				// how full the ground is here: the meadow's cover, or a lone tuft's own
				let full = smoothstep( MEADOW.cover[ 0 ], MEADOW.cover[ 1 ], g );
				if ( full < 1 ) {

					const T = TUFTS, ti = Math.floor( x / T.cell ), tj = Math.floor( z / T.cell ), tuft = mulberry32( seedOf( ti, tj, 0x7f7 ) );
					if ( tuft() < T.most * Math.min( 1, g / T.cover ) ) {

						const cx = ( ti + 0.3 + 0.4 * tuft() ) * T.cell, cz = ( tj + 0.3 + 0.4 * tuft() ) * T.cell;
						const r = T.radius[ 0 ] + ( T.radius[ 1 ] - T.radius[ 0 ] ) * tuft(), dd = ( ( x - cx ) ** 2 + ( z - cz ) ** 2 ) / ( r * r );
						if ( dd < 1 ) full = Math.max( full, T.fill * ( 1 - dd ) );

					}

				}
				if ( full <= 0 ) continue;
				const y = H.bed( x, z ), depth = - y;
				// (no deeper than MEADOW.depth: past it the eye sees the meadow's tint on the floor and
				// not its blades, GroundLook.ts)
				if ( depth > MEADOW.depth || H.coast( x, z ) < 1 || ! H.offStones( x, z, MEADOW.offStones ) ) continue;
				// the leaves lengthen with the depth (less light, calmer water); a thin edge's shoots
				// are short; and a quarter of the water stays over the tallest leaf
				const length = ( MEADOW.length[ 0 ] + MEADOW.length[ 1 ] * depth ) * ( 0.9 + 0.2 * rng() ) * ( 0.75 + 0.25 * full );
				const scale = Math.min( Math.max( length, K.scale[ 0 ] ), K.scale[ 1 ], 0.75 * depth / G.FLOOR_HEIGHT.enhalus );
				if ( scale < K.scale[ 0 ] * 0.7 ) continue;
				if ( rng() >= full / Math.max( 1, scale ) ** MEADOW.fewer ) continue;
				const tilt = new THREE.Vector3( ( rng() - 0.5 ) * 0.2, 1, ( rng() - 0.5 ) * 0.2 ).normalize();
				sites[ k ].push( { x, y: y - 0.02, z, scale, up: tilt, yaw: rng() * TAU, seed: rng(), morph: Math.floor( rng() * K.palette.main.length ) } );
				clumps.add( x, z, K.radius * scale );

			}
			yield;

		}

	}

	// The life on the tops of the reef's bodies (BEDS, COVER, ZONE, TABLES, THICKETS, MORPH): the
	// Sargassum's beds first, then on the rest the tables from the largest pass to the smallest, then
	// the branching corals' pieces. Each pass takes a candidate per square of its own world grid over
	// the reef's box, its numbers from the square's hash, so the layout is a function of the land
	// alone.
	private * reef( H: SeaHabitat, sites: FloorSite[][] ): Generator<void, void> {

		const B = H.reefBox;
		if ( B.x1 < B.x0 ) return;
		const weed = this.index( 'sargassum' ), table = this.index( 'table coral' ), branching = this.index( 'branching coral' );
		// how far a top at the height `top` lies in the beds' depths (0 .. 1)
		const shallow = ( top: number ) => smoothstep( BEDS.depth[ 0 ], BEDS.depth[ 1 ], - top ) * ( 1 - smoothstep( BEDS.depth[ 2 ], BEDS.depth[ 3 ], - top ) );
		// the beds' noise, read round the island's centre: along the coast and across it
		const C = H.centre, ring = ( C.radius + BEDS.out ) / BEDS.along;
		const bedNoise = ( x: number, z: number ) => {

			const dx = x - C.x, dz = z - C.z, d = Math.max( Math.hypot( dx, dz ), 1e-6 );
			const u = dx / d * ring, v = dz / d * ring, w = d / BEDS.across;
			return ( noise3( u - 8.1, v + 2.6, w ) + 0.5 * noise3( 2.03 * u + 17.1, 2.03 * v + 3.7, 2.03 * w + 9.2 ) ) / 1.5;

		};
		const belt = ( deep: number ) => smoothstep( BEDS.belt[ 0 ], BEDS.belt[ 1 ], deep ) * ( 1 - smoothstep( BEDS.belt[ 2 ], BEDS.belt[ 3 ], deep ) );
		const bedAt = ( x: number, z: number ) => bedNoise( x, z ) + BEDS.band * ( belt( H.reefDeep( x, z ) ) - 0.5 ) + BEDS.facing * ( H.reefFacing( x, z ) - 0.5 ) - BEDS.rim * H.reefRim( x, z );
		const coverAt = ( x: number, z: number, inside: number ) => coverNoise( x, z ) + COVER.rim * H.reefRim( x, z ) - COVER.middle * smoothstep( COVER.wide[ 0 ], COVER.wide[ 1 ], inside );
		// the beds' and the cover's levels, from the noises over the tops themselves: the beds' over
		// the shallow tops, the cover's over the tops off the beds
		const tops: { x: number; z: number; inside: number; shallow: number }[] = [];
		for ( let z = B.z0; z <= B.z1; z += LEVEL_CELL ) for ( let x = B.x0; x <= B.x1; x += LEVEL_CELL ) {

			const inside = H.reefInside( x, z );
			if ( inside > 0 && H.reefPool( x, z ) <= POOL ) tops.push( { x, z, inside, shallow: shallow( H.reefTop( x, z ) ) } );

		}
		if ( ! tops.length ) return;
		yield;
		const beds = tops.filter( ( t ) => t.shallow > 0.5 ).map( ( t ) => bedAt( t.x, t.z ) );
		const bedLevel = beds.length ? quantile( beds, 1 - BEDS.share ) : Infinity;
		// how far over the beds' level ( x, z ) lies, on a top at the height `top`; under 0 off a bed
		const bed = ( x: number, z: number, top: number ) => shallow( top ) > 0.3 ? bedAt( x, z ) - bedLevel : - 1;
		const covers = tops.filter( ( t ) => ! ( t.shallow > 0.3 && bedAt( t.x, t.z ) > bedLevel - BEDS.gap ) ).map( ( t ) => coverAt( t.x, t.z, t.inside ) );
		const coverLevel = covers.length ? quantile( covers, 1 - COVER.share ) : Infinity;
		yield;
		// a colony's chance at ( x, z ) by the cover, and its stand's share of whole by `wide` times
		// the border's width
		const cover = ( x: number, z: number, inside: number, wide = 1 ) => smoothstep( 0, wide * COVER.edge, coverAt( x, z, inside ) - coverLevel );
		const tabular = ( x: number, z: number, inside: number ) => ( ZONE.lee + ( 1 - ZONE.lee ) * smoothstep( ZONE.facing[ 0 ], ZONE.facing[ 1 ], H.reefFacing( x, z ) ) ) * ( 1 - smoothstep( ZONE.outer[ 0 ], ZONE.outer[ 1 ], inside ) ) + ZONE.sway * zoneNoise( x, z ) > 0.5;
		// the top's normal at ( x, z ) and the way out of the body there (unit, horizontal), from
		// the lattice's differences over `e` metres
		const e = 0.5;
		const normalAt = ( x: number, z: number ) => new THREE.Vector3( H.reefTop( x - e, z ) - H.reefTop( x + e, z ), 2 * e, H.reefTop( x, z - e ) - H.reefTop( x, z + e ) ).normalize();
		const outAt = ( x: number, z: number ) => {

			const gx = H.reefInside( x - e, z ) - H.reefInside( x + e, z ), gz = H.reefInside( x, z - e ) - H.reefInside( x, z + e ), g = Math.hypot( gx, gz );
			return g > 1e-6 ? { x: gx / g, z: gz / g } : { x: 0, z: 0 };

		};
		// a colony's morph: its stand's with the chance `own`, else any
		const morphOf = ( K: FloorKind, rng: Rng, x: number, z: number, own: number ) => {

			const n = K.palette.main.length;
			if ( rng() >= own ) return Math.floor( rng() * n );
			return Math.floor( voronoi( x, z, MORPH.cell, MORPH.warp, MORPH.salt + this.kinds.indexOf( K ) ) * n );

		};
		// every candidate of a grid of `cell` metres over the reef's box: its square's generator and
		// its jittered point and how far inside a body that lies, where it lies in one and out of its
		// pools
		const each = function* ( cell: number, salt: number, visit: ( rng: Rng, x: number, z: number, inside: number ) => void ): Generator<void, void> {

			for ( let j = Math.floor( B.z0 / cell ); j * cell < B.z1; j ++ ) {

				for ( let i = Math.floor( B.x0 / cell ); i * cell < B.x1; i ++ ) {

					const rng = mulberry32( seedOf( i, j, salt ) );
					const x = ( i + rng() ) * cell, z = ( j + rng() ) * cell;
					const inside = H.reefInside( x, z );
					if ( inside > 0 && H.reefPool( x, z ) <= POOL ) visit( rng, x, z, inside );

				}
				if ( ( j & 15 ) === 15 ) yield;

			}

		};

		// the Sargassum's beds
		{

			const K = this.kinds[ weed ];
			yield* each( BEDS.cell, 0x3a91, ( rng, x, z, inside ) => {

				const top = H.reefTop( x, z ), over = bed( x, z, top );
				if ( inside < 0.3 || over <= 0 || rng() >= shallow( top ) * smoothstep( 0, BEDS.edge, over ) ) return;
				// the taller toward the bed's middle, and under the sea's surface
				const wanted = between( rng, BEDS.scale ) * ( 0.7 + 0.3 * smoothstep( 0, 3 * BEDS.edge, over ) );
				const scale = Math.min( wanted, ( - top - BEDS.clear ) / G.FLOOR_HEIGHT.sargassum );
				if ( scale < BEDS.scale[ 0 ] * 0.8 ) return;
				sites[ weed ].push( { x, y: top - 0.01, z, scale, up: normalAt( x, z ).lerp( _up, 0.85 ).normalize(), yaw: rng() * TAU, seed: rng(), morph: morphOf( K, rng, x, z, 0.7 ) } );

			} );

		}

		// the tables, the largest first
		const K = this.kinds[ table ], T = K.tiers!;
		const reach = T.reach * ( 1 + ( K.warp ?? 0 ) );
		const plates = discs( 2 * reach * K.scale[ 1 ] * 1.05 );
		for ( let p = 0; p < TABLES.passes.length; p ++ ) {

			const P = TABLES.passes[ p ];
			yield* each( P.cell, 0x7ab1 + p, ( rng, x, z, inside ) => {

				const top = H.reefTop( x, z ), y = top - TABLES.sunk;
				if ( bed( x, z, top ) > - BEDS.gap || ! tabular( x, z, inside ) || rng() >= P.chance * cover( x, z, inside ) ) return;
				// (its plate's top, on the lowest tier, stays under the water)
				const scale = Math.min( between( rng, P.scale ), ( - CLEAR - y ) / ( T.stalk + T.above ) ), r = reach * scale;
				if ( scale < K.scale[ 0 ] || inside < TABLES.inside * r + TABLES.edge || ! plates.fits( x, z, r, TABLES.apart ) ) return;
				if ( P.joins && plates.fits( x, z, r, TABLES.touch ) ) return;
				plates.add( x, z, r );
				const out = outAt( x, z ), lean = between( rng, TABLES.lean ), n = normalAt( x, z );
				const up = new THREE.Vector3( n.x * 0.3 + out.x * lean, 1, n.z * 0.3 + out.z * lean ).normalize();
				sites[ table ].push( { x, y, z, scale, up, yaw: rng() * TAU, seed: rng(), morph: morphOf( K, rng, x, z, TABLES.own ) } );

			} );

		}

		// the branching corals' pieces
		const pieces = discs( 2 * this.kinds[ branching ].radius * this.kinds[ branching ].scale[ 1 ] * 1.05 );
		{

			const K = this.kinds[ branching ], tallest = G.FLOOR_HEIGHT.thicket * ( 1 + ( K.tall ?? 0 ) );
			yield* each( THICKETS.cell, 0x51c3, ( rng, x, z, inside ) => {

				const top = H.reefTop( x, z );
				if ( bed( x, z, top ) > - BEDS.gap || tabular( x, z, inside ) || rng() >= cover( x, z, inside ) ) return;
				// smaller toward the stand's border and the body's outline, and under the water
				const wanted = between( rng, THICKETS.scale ) * ( THICKETS.rim + ( 1 - THICKETS.rim ) * cover( x, z, inside, 3 ) );
				const scale = Math.min( wanted, inside / ( THICKETS.inside * K.radius ), ( - CLEAR - top ) / tallest ), r = K.radius * scale;
				if ( scale < K.scale[ 0 ] || ! pieces.fits( x, z, r, THICKETS.apart ) || ! plates.fits( x, z, r * THICKETS.offTables, 1 ) ) return;
				// on the lowest of the top under it, turned onto the top's slope there
				const d = 0.6 * r, a = H.reefTop( x - d, z ), b = H.reefTop( x + d, z ), f = H.reefTop( x, z - d ), g = H.reefTop( x, z + d );
				if ( Math.max( H.reefPool( x - d, z ), H.reefPool( x + d, z ), H.reefPool( x, z - d ), H.reefPool( x, z + d ) ) > 0.5 ) return;
				pieces.add( x, z, r );
				const y = Math.min( top, ( a + b + f + g ) / 4 ) - THICKETS.sunk;
				const up = new THREE.Vector3( a - b, 2 * d, f - g ).normalize();
				sites[ branching ].push( { x, y, z, scale, up, yaw: rng() * TAU, seed: rng(), morph: morphOf( K, rng, x, z, THICKETS.own ) } );

			} );

		}

		// on the rock the corals and the Sargassum leave bare: the giant clams, set in it with their
		// gape turned up toward the light, then what lies on it (LYING `rock`)
		const lying = discs( 2 );
		const bare = ( x: number, z: number, top: number, r: number ) => bed( x, z, top ) <= - BEDS.gap && plates.fits( x, z, r, BARE.tables ) && pieces.fits( x, z, r, BARE.thickets ) && lying.fits( x, z, r, 1 );
		{

			const k = this.index( 'giant clams' ), K = this.kinds[ k ], high = G.CLAM.height - G.CLAM.sunk + G.CLAM.swell;
			yield* each( CLAMS.cell, 0x6c1a, ( rng, x, z, inside ) => {

				const top = H.reefTop( x, z );
				if ( inside < CLAMS.inside || rng() >= CLAMS.chance * depthShare( CLAMS.depth, - top ) ) return;
				const scale = between( rng, K.scale ), r = K.radius * scale, n = normalAt( x, z );
				if ( n.y < CLAMS.level || top + high * scale > - CLEAR || ! bare( x, z, top, r ) ) return;
				lying.add( x, z, r );
				sites[ k ].push( { x, y: top - 0.01, z, scale, up: n.lerp( _up, 0.5 ).normalize(), yaw: rng() * TAU, seed: rng(), morph: Math.floor( rng() * K.palette.main.length ) } );

			} );

		}
		for ( const [ name, L ] of Object.entries( LYING ) ) {

			if ( L.rock <= 0 ) continue;
			const k = this.index( name ), K = this.kinds[ k ];
			yield* each( L.cell, L.salt, ( rng, x, z ) => {

				const top = H.reefTop( x, z );
				if ( rng() >= L.rock * depthShare( L.depth, - top ) ) return;
				const scale = between( rng, K.scale ), r = K.radius * scale;
				if ( ! bare( x, z, top, r ) ) return;
				lying.add( x, z, r );
				sites[ k ].push( { x, y: top - L.sink * scale, z, scale, up: normalAt( x, z ), yaw: rng() * TAU, seed: rng(), morph: Math.floor( rng() * K.palette.main.length ) } );

			} );

		}

	}

	// What lies on the sand (LYING): the sea cucumbers and the sea stars, each kind a candidate per
	// square of its own grid, on the sand off the reef's rock and in the pools of sand in a body's
	// top, clear of the stones, of the seagrass's clumps (`clumps`) and of each other, turned onto the
	// floor's slope.
	private * sand( H: SeaHabitat, sites: FloorSite[][], clumps: ReturnType<typeof discs> ): Generator<void, void> {

		const B = H.bounds, lying = discs( 2 ), e = 0.2;
		for ( const [ name, L ] of Object.entries( LYING ) ) {

			const k = this.index( name ), K = this.kinds[ k ], cell = L.cell;
			for ( let j = Math.floor( B.z0 / cell ); j * cell < B.z1; j ++ ) {

				for ( let i = Math.floor( B.x0 / cell ); i * cell < B.x1; i ++ ) {

					// (the salt apart from the same grid's over the reef's tops)
					const rng = mulberry32( seedOf( i, j, L.salt + 0x100 ) );
					const x = ( i + rng() ) * cell, z = ( j + rng() ) * cell;
					if ( H.coast( x, z ) < 2 ) continue;
					const inside = H.reefInside( x, z ), pool = inside > - 0.3;
					// (on a body, only in a pool's sand)
					if ( pool && H.reefPool( x, z ) < 0.8 ) continue;
					const y = H.floor( x, z ), g = H.grass( x, z );
					const foot = pool ? 1 : 1 - smoothstep( FOOT[ 0 ], FOOT[ 1 ], - inside );
					const grass = smoothstep( GRASS[ 0 ], GRASS[ 1 ], g );
					if ( rng() >= depthShare( L.depth, - y ) * ( L.open + L.foot * foot + L.grass * grass ) ) continue;
					const scale = between( rng, K.scale ), r = K.radius * scale;
					if ( ! H.offStones( x, z, 0.3 + r ) || ! lying.fits( x, z, r, 1 ) || ! clumps.fits( x, z, r, 1 ) ) continue;
					lying.add( x, z, r );
					const up = new THREE.Vector3( H.floor( x - e, z ) - H.floor( x + e, z ), 2 * e, H.floor( x, z - e ) - H.floor( x, z + e ) ).normalize();
					sites[ k ].push( { x, y: y - L.sink * scale, z, scale, up, yaw: rng() * TAU, seed: rng(), morph: Math.floor( rng() * K.palette.main.length ) } );

				}
				if ( ( j & 15 ) === 15 ) yield;

			}

		}

	}

	// the index of the kind named `name`
	private index( name: string ): number {

		return this.kinds.findIndex( ( K ) => K.name === name );

	}

	private readonly _q = new THREE.Quaternion();
	private readonly _y = new THREE.Quaternion();

	// The tables' tiers (a kind's `tiers`). Neighbouring tables overlap at different heights, the
	// larger often over the smaller, as on a reef, but a plate cannot grow through another, nor round
	// another's stalk. Each table, in the sites' order (the layout's, a function of the land), takes
	// the tier nearest its own (a hash of its random number, up to the kind's `most` metres and `rise`
	// metres for each metre of its scale) at which its plate clears, above or below, every plate
	// taken before it that it overlaps, and at which neither plate reaches the other's stalk where it
	// stands: a plate under another may reach under its stalk only from below the stalk's foot. A
	// table that no tier clears grows smaller (TIER_SHRINK), a young table under the old ones, and
	// failing that is left out; no tier raises a plate's top over CLEAR metres under the sea's mean
	// level. A plate's heights are taken whole (from under its centre to the top of its fringe, and
	// its tilt across its reach), its reach toward a stalk from its outline in that direction
	// (FloorGeometry.ts `tableReach`, warped as FloorMaterial.ts `warp` does). `grow`: the scale's
	// factor at the tier's density (`write`). The sites kept, each with its lift (as the model takes
	// it, at scale 1, m: iVary.z).
	private tiers( K: FloorKind, T: TierForm, sites: FloorSite[], grow: number ): FloorSite[] {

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
		const place = ( s: FloorSite, shrink: number ): { P: Plate; lift: number } | null => {

			const scale = s.scale * shrink * grow, tilt = Math.hypot( s.up.x, s.up.z );
			const reach = T.reach * ( 1 + warp ) * scale;
			const P: Plate = {
				x: s.x, z: s.z, y: s.y, scale, yaw: s.yaw, seed: s.seed, top: 0, bottom: 0, reach,
				// (its top moves with the tilt as the stalk grows)
				stalk: ( T.stalkRadius + tilt * ( T.stalk + T.rise ) ) * scale,
			};
			const above = T.above * scale + tilt * reach, below = T.below * scale + tilt * reach;
			// the plate's centre's height at a lift, and the lift at a height
			const height = ( lift: number ) => s.y + s.up.y * ( T.stalk * scale + lift );
			const liftAt = ( h: number ) => ( h - s.y ) / s.up.y - T.stalk * scale;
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
			// (the plate's top stays CLEAR under the sea's mean level)
			const ceiling = Math.min( T.most, T.rise * scale, liftAt( - CLEAR - above ) );
			if ( ceiling < 0 ) return null;
			const want = ceiling * hashUnit( s.seed );
			let best = - 1;
			const consider = ( lift: number ) => {

				const l = Math.min( Math.max( lift, 0 ), ceiling );
				if ( clear( l ) && ( best < 0 || Math.abs( l - want ) < Math.abs( best - want ) ) ) best = l;

			};
			consider( want );
			consider( 0 );
			consider( ceiling );
			for ( const h of shut ) if ( Number.isFinite( h ) ) consider( liftAt( h ) );
			if ( best < 0 ) return null;
			P.top = height( best ) + above;
			P.bottom = height( best ) - below;
			return { P, lift: best };

		};
		const kept: FloorSite[] = [];
		for ( const s of sites ) {

			for ( const shrink of TIER_SHRINK ) {

				const placed = place( s, shrink );
				if ( ! placed ) continue;
				const c = key( Math.floor( s.x / cell ), Math.floor( s.z / cell ) );
				let list = grid.get( c );
				if ( ! list ) grid.set( c, list = [] );
				list.push( placed.P );
				kept.push( { ...s, scale: s.scale * shrink, lift: placed.lift / ( s.scale * shrink * grow ) } );
				break;

			}

		}
		return kept;

	}

	// kind `i`'s sites into its arrays, sorted by CELL square (their order kept within one), and
	// each square's sphere: round its colonies' places, and their reach (the model's radius at its
	// scale) and the most the water moves them. At a density under 1 a kind not laid out whole keeps
	// a site where a hash of its place falls under the density, so the share left out is even over
	// the floor and a function of the place alone.
	private * write( i: number, all: FloorSite[], laid: FloorLaid ): Generator<void, void> {

		const K = this.kinds[ i ], density = this.density;
		// the corals kept grow by the share left out, so the reef keeps its cover (the stochastic
		// simplification of aggregate detail: Cook, Halstead, Planck and Ryu 2007), up to THIN_GROW
		const grow = density < 1 && K.regrow ? Math.min( 1 / Math.sqrt( density ), THIN_GROW ) : 1;
		const thinned = density < 1 && ! K.whole ? all.filter( ( s ) => hash3i( Math.round( s.x * 256 ), Math.round( s.z * 256 ), THIN_SALT ) < density ) : all;
		const unsorted = K.tiers ? this.tiers( K, K.tiers, thinned, grow ) : thinned;
		const n = unsorted.length, kept = unsorted;
		const cellOf = ( s: FloorSite ) => ( Math.floor( s.x / CELL ) + 1024 ) * 2048 + Math.floor( s.z / CELL ) + 1024;
		const keys = new Float64Array( n );
		for ( let k = 0; k < n; k ++ ) keys[ k ] = cellOf( kept[ k ] ) * 1048576 + k;
		keys.sort();
		yield;
		const sites = Array.from( keys, ( v ) => kept[ v % 1048576 ] );
		const store = () => new Float32Array( n * 4 );
		const A ={ iPlace: store(), iTurn: store(), iVary: store() };
		for ( let k = 0; k < n; k ++ ) {

			const s = sites[ k ];
			this._q.setFromUnitVectors( _up, s.up ).multiply( this._y.setFromAxisAngle( _up, s.yaw ) );
			A.iPlace.set( [ s.x, s.y, s.z, s.scale * grow ], k * 4 );
			A.iTurn.set( [ this._q.x, this._q.y, this._q.z, this._q.w ], k * 4 );
			A.iVary.set( [ s.seed, s.morph, s.lift ?? 0, 0 ], k * 4 );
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
 * reef map's bytes (ReefMap.ts) and every site found. */
export interface FloorLaid {
	store: Record<'iPlace' | 'iTurn' | 'iVary', Float32Array>[];
	cells: { sphere: THREE.Sphere; start: number; count: number }[][];
	counts: number[];
	map: Uint8Array;
	// every site found, by kind, before the share kept
	sites: FloorSite[][];
}
