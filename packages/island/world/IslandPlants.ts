import { fbm2, hash3i, mulberry32, smoothstep, type Bounds } from '../../render/data.ts';
import { GROVES, groveAt, grovesOf, outsideGroves, middleOf, plantsOn } from './BambooGroves.ts';
import { sampleField, surfaceHeights } from './ChunkMerge.ts';
import { BED, type BananaSite, type BroadleafSite, type FernSite, type PalmSite, type UnderstoryKind } from './PlantSites.ts';
import { sampleRimGround } from './RimGround.ts';
import { SEABED_TILE } from './SeabedTile.ts';
import { beachShare, inlandDepth, swellFacing, type TerrainGrids } from './Terrain.ts';
import type { WorldData } from './types.ts';
import { coastGround, LAND_REACH, type HeightFn } from './WorldShapes.ts';

// The island's plants beside the bamboo, in layers round its woods.
//
// Beside the bamboo: pines, banana clumps, the understory's kinds, ferns and palms.
// The island holds plants in layers round its woods, with open meadow between them, never filled
// (docs/design/island.md, The other plants): the tallest layer is the bamboo's groves (BambooGroves.ts)
// and a few stands of pines; a middle layer stands at the woods' open edges and in small islands on
// the meadow; a low layer grows in the woods' shade. Beside the groves:
// - The broadleaf trees (Broadleaf.ts): lone trees on the open meadow, landmarks far apart. One per
//   `per` m² of the land (`least` to `most`), each standing `inland` m in from the coast (off its
//   walk, WalkLoop.ts), `clear` m clear of every grove and `room` m from the others. Parked while
//   their look is reworked: `most` 0 places none (and so no ferns under their crowns).
// - The pines (Pine.ts): in stands of a few (`trees`) on the open land, one stand per `per` m² of
//   the land (`least` to `most`), each stand's first pine `inland` m in from the coast and `clear` m
//   clear of every grove, the others round it within `spread` m and `apart` m from each other (a
//   pine's `room` is its trunk's alone, so the shade's plants grow under its crown). The first is
//   the tallest and the others smaller the farther out (`scale`), with a young pine or two just
//   beyond the stand (`young`), so a stand is never a row of equal cones. Each stand takes the place farthest
//   from the woods already there (every grove's edge, the stands taken and the land's middle:
//   BambooGroves.ts `middleOf`), at least `gap` m from them, so the woods spread over the land with
//   the meadow open between them. A land that gives fewer than `assured` pines that way (a narrow
//   one, a ring island's, or one whose open land lies about the middle) takes more stands by the same
//   rule from wider candidates (`wide`: nearer the coast, the groves and each other, where people
//   walk) until it holds them.
// - The banana clumps (Banana.ts): in small groups on the open side of a grove's edge, where the
//   meadow meets the culms. Each cell of a world lattice (`cell`) looks for a point on a grove's
//   edge (`edge`: the groves' density there) and, by its own draw (`chance`), starts a group there:
//   `clumps` clumps along the edge, `spread` m apart, each `out` m out from it (down the density's
//   slope) where the groves' density is under `open`.
// - The heliconias (Herbs.ts): the middle layer with the bananas, in groups close in front of a
//   grove's open edge as the bananas' (`edges`).
// - The woods' skirt (`skirt`; Shrub.ts, Herbs.ts): shrubs, with heliconias and strelitzias by the
//   groves, in a band 1 to 3 m out beyond every grove's canopy and pine's crown, the larger nearer
//   the wood, broken by a low noise; so the woods step down to the meadow rather than rising from it
//   bare. No ferns there: in the sun a fern seen from above reads as a dark star on the grass.
// - The meadow's islands (`islands`): now and then on the open meadow, well clear of the woods, a
//   shrub or a few with a group of strelitzias on one side, or a clump of shrubs of mixed sizes;
//   each kept only whole (`group`), so a strelitzia never stands alone on the grass. A land with
//   fewer than `assured` shrubs after them (a narrow one, with few woods to skirt) takes more islands
//   from a lattice of its own (`wide`: nearer the coast, the groves and the pines, where people walk),
//   in its cells' hash order, until it holds them.
// - The shade's plants: the monsteras, the elephant ears (Herbs.ts) and the ferns (Fern.ts), low
//   in the shade just inside a grove's edge (`shade`: the groves' density, kept by `shadeChance`)
//   and under the pines' crowns (`crown`), each kind in drifts of its own (`drift`: a low noise
//   per kind, the monsteras and the elephant ears where theirs is over `over`, the ferns between
//   them); in a ring under each broadleaf tree's crown (`crown`), and now and then along the top of
//   a cliff, between its edge and the coast's walk (`cliff`: at least `inset` m in from the edge by
//   the rim ground and less than `inland` m in from the coast), ferns alone, smaller there.
// - The palms (Palm.ts): on a beach, above its swash, alone or in groups of a few, leaning out
//   to the sea. Each cell of a world lattice (`cell`) looks for a point on a beach's sand (`sand`,
//   at least `above` m over the sea, where the coast is beach: Terrain.ts `beachShare`) and, by its
//   own draw (`chance`), starts a group there, so their count follows the beach's length, up to
//   `most` (the groups first by a hash of their cell) where a beach runs all the way round; `above`
//   keeps them over the swash, on the beach's upper half. A land that holds fewer than `assured`
//   palms that way (a short beach) takes the groups of the beach's cells that lost their draw, and
//   where that is still too few (a very short beach, or none) groups on the top of its coast in the
//   lee (`coast`: between the cliff's edge and the coast's walk, where people walk, leaning out over
//   the sea), until it holds them.
// Every plant keeps a room clear of those placed before it (`room`, by kind: the trees first, then
// the pines, the palms, the bananas, the middle layer and the shade's), so none stands in another's
// crown. Each kind's places are drawn from a hash of their world lattice cell and the land's fields
// alone, the same on every load of one world and for any land; a plant's `tint` is its seed, which
// names it. A land without its plants (`plants=off`, BambooGroves.ts `setPlants`) holds none of them.
//
// Two passes, one placement: the land's own (`plantLand`) places every kind but the shade's last
// lattice from the land and its grids alone (the land's height for the gates, the footprint's
// distance for the beach's sand, the edge of the turf's top from the footprint: RimGround.ts
// `landRimDistance`), in the world's workers with the land (LandPlacement.ts), so it is cached
// with the land's record and the headless game holds the same plants (the resources among them:
// Resources.ts). The page's (`plantIsland`) seats those on its height map and places the shade's
// lattice after them, from the rim ground: the shade in a grove's edge and the ferns on a cliff's
// top, which need the cliff's real edge, interleaved in one lattice and kept clear of the plants
// placed before them as one pass keeps them. So every list and its order is that of one pass.
// Plain numbers and no three.js.

export const PLANTS = {
	trees: { per: 2000, least: 0, most: 0, inland: 7, clear: 10, room: 26, lattice: 2 },
	pines: {
		per: 2600, least: 1, most: 5, trees: [ 3, 6 ] as const, inland: 11, clear: 7, gap: 12, spread: 7, apart: 4, tries: 24,
		// the pines every world holds at least (a stand's worth: the game's timber), and where more
		// stands go while it holds fewer: a first pine `inland` m in (the others 2 m less, so none on
		// the coast's walk), `clear` m clear of every grove, `gap` m from the woods
		assured: 4, wide: { inland: 7, clear: 4, gap: 4 },
		// the first pine's scale, and the others', smaller the farther out from the first
		scale: { first: [ 0.95, 1.15 ] as const, others: [ 0.6, 1.05 ] as const },
		// the young pines at a stand's edge: `out` m beyond its `spread`, `apart` m from every pine
		young: { count: [ 1, 2 ] as const, scale: [ 0.3, 0.5 ] as const, out: [ 0.5, 3 ] as const, apart: 3, tries: 12 },
		// a pine's crown's radius at scale 1: its longest branch (Pine.ts PINE.branch.length; the
		// forms take 0.78 to 1.18 of it)
		crown: 3.8,
	},
	bananas: { cell: 8, tries: 32, edge: [ 0.02, 0.6 ] as const, chance: 1, clumps: [ 2, 5 ] as const, spread: 2.2, out: [ 1.2, 3.5 ] as const, open: 0.15 },
	ferns: {
		cell: 1.6, shade: [ 0.35, 0.9 ] as const, shadeChance: 0.9,
		crown: { count: [ 7, 11 ] as const, ring: [ 1.6, 4.5 ] as const },
		// under a pine's crown
		pine: { count: [ 3, 6 ] as const, ring: [ 1.4, 3.6 ] as const },
		cliff: { inset: 1.2, inland: 5, chance: 0.15, scale: [ 0.7, 1 ] as const },
	},
	palms: {
		cell: 8, tries: 12, sand: 0.6, above: 0.45, beach: 0.5, chance: 0.5, group: [ 1, 4 ] as const, spread: 2.6, most: 12,
		// the palms every world holds at least (the first islanders drink their coconuts), and where
		// more stand while it holds fewer: the top of the coast `inset` m in from the cliff's edge and
		// under `inland` m in from the coast, where it faces the swell less than `lee` (Terrain.ts
		// `swellFacing`: the lee, where a beach would be)
		assured: 4, coast: { salt: 5507, inset: 1.2, inland: 5, lee: 0 },
	},
	edges: {
		heliconia: { salt: 6611, cell: 7, chance: 0.55, clumps: [ 3, 6 ] as const, spread: 1.1, out: [ 0.3, 1.8 ] as const, open: 0.4 },
	},
	// the woods' skirt: a lattice of `cell` m, each point `out` m beyond the nearest canopy (a grove's
	// edge less `canopy.grove` m, its culms' lean and leaves, or a pine's crown), where a low noise
	// (`gaps`: wavelength m, the level over which the skirt grows) leaves it open now and then; by
	// its own draw (`chance`, falling to `far` of it at the skirt's outer side): within `near` m of
	// the canopy the larger shrubs (and by a grove, `heliconia` of them heliconias), beyond it the
	// smaller (and by a grove, `strelitzia` of them strelitzias). No ferns: in the sun, seen from
	// above, a fern reads as a dark star on the grass
	skirt: {
		cell: 1.3, out: [ 1, 3 ] as const, canopy: { grove: 2 }, gaps: { scale: 9, over: - 0.3 }, chance: 1, far: 0.7, near: 1.8,
		heliconia: 0.3, strelitzia: 0.2,
	},
	// the meadow's islands: a cell's chance of one, in its first open place (`tries`); a shrub or a
	// few with strelitzias fanned on one side, or (`clump`'s share) a clump of shrubs of mixed sizes,
	// one in the middle and the others round it `ring` m out; each kept only whole (`least` of each
	// placed), so no strelitzia stands alone
	islands: {
		cell: 14, chance: 0.75, tries: 8, inland: 9, clear: 6, pines: 9, shrubs: [ 1, 3 ] as const, strelitzias: [ 2, 5 ] as const, ring: [ 1.6, 3.6 ] as const, fan: 1.2,
		clump: { share: 0.45, shrubs: [ 3, 5 ] as const, ring: [ 2.4, 3 ] as const },
		least: { shrubs: 1, strelitzias: 2, clump: 3 },
		// the shrubs every world holds at least (their dead branches the first islanders gather), and
		// where more islands go while it holds fewer: `inland` m in, `clear` m clear of every grove and
		// `pines` m from every pine
		assured: 8, wide: { salt: 7767, inland: 7, clear: 3, pines: 5 },
	},
	// the shade's drifts: their noise's wavelength (m), and the level over which a kind's holds it
	drift: { scale: 11, over: 0 },
	room: { broadleaf: 9, pine: 1.6, palm: 5, banana: 3, shrub: 2.4, heliconia: 1.3, strelitzia: 1.3, elephantEar: 1.7, monstera: 1.6, fern: 1.4 },
};

/** The island's plants of each kind (see the header). */
export interface IslandPlants {
	trees: BroadleafSite[];
	pines: BroadleafSite[];
	understory: Record<UnderstoryKind, BroadleafSite[]>;
	ferns: FernSite[];
	bananas: BananaSite[];
	palms: PalmSite[];
}

type Kind = keyof typeof PLANTS.room;

/** What the island's plants are placed on: the land's terrain rasters (`terrain`), the box of its
 * chunks the lattices run over (`box`), the distance from the edge of the turf's top (`rim`, m,
 * negative inland: the rim ground's), the land's height (`height`: the gates read it, and the feet
 * stand on it), the share of the ground that is a beach's sand (`sand`) and whether people walk
 * there (`walk`: WorldShapes.ts `walkableAt`; the kinds' fallbacks stand only where they do). */
export interface PlantGround {
	terrain: TerrainGrids;
	box: Bounds;
	rim: ( x: number, z: number ) => number;
	height: HeightFn;
	sand: ( x: number, z: number ) => number;
	walk: ( x: number, z: number ) => boolean;
}

const range = ( r: readonly [ number, number ], t: number ) => r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * t;
const stream = ( i: number, j: number, salt: number ) => mulberry32( ( hash3i( i, j, salt ) * 4294967296 ) >>> 0 );
const ring = [ 0, 1, 2, 3, 4, 5, 6, 7 ].map( ( k ) => [ Math.cos( k * Math.PI / 4 ), Math.sin( k * Math.PI / 4 ) ] );
const understoryKind = ( kind: UnderstoryKind ) => BED.understory.kinds.find( ( u ) => u.kind === kind )!;
// a plant's foot: an understory's sunk by its kind's sink at its scale, a fern's by the ferns'
const underY = ( top: HeightFn, kind: UnderstoryKind, x: number, z: number, scale: number ) => top( x, z ) - understoryKind( kind ).sink * scale;
const fernY = ( top: HeightFn, x: number, z: number ) => top( x, z ) - BED.ferns.sink;

const noPlants = (): IslandPlants => ( {
	trees: [], pines: [], understory: Object.fromEntries( BED.understory.kinds.map( ( k ) => [ k.kind, [] ] ) ) as unknown as Record<UnderstoryKind, BroadleafSite[]>,
	ferns: [], bananas: [], palms: [],
} );

/** The island's plants on the land of `ground` (see the header) but the shade's lattice
 * (`plantIsland`): the trees, the pines, the palms, the bananas, the middle layer and the shade
 * under the trees' crowns. None on a land without its plants (BambooGroves.ts `setPlants`). The
 * world's workers place them from the land alone (LandPlacement.ts); every plant they place stands
 * farther than the coast's band from the coast, where that ground's rim distance is the rim
 * ground's. */
export function plantLand( ground: PlantGround ): IslandPlants {

	const plants = noPlants();
	if ( ! plantsOn() ) return plants;
	const { onTop, keep, group, lattice, under, shade, fern } = planter( ground, plants );
	const g = ground.terrain, top = ground.height;

	// --- the broadleaf trees: lone, on the open meadow, far apart
	const T = PLANTS.trees, trees = plants.trees;
	const candidates: { x: number; z: number; rank: number }[] = [];
	let land = 0;
	lattice( T.lattice, ( i, j ) => {

		const x = ( i + 0.5 ) * T.lattice, z = ( j + 0.5 ) * T.lattice, depth = inlandDepth( g, x, z );
		if ( depth > 0 ) land ++;
		if ( depth < T.inland || ! onTop( x, z, 1 ) || groveAt( x, z ) > 0 ) return;
		for ( const s of [ 0.5, 1 ] ) for ( const [ cx, cz ] of ring ) if ( groveAt( x + cx * T.clear * s, z + cz * T.clear * s ) > 0 ) return;
		candidates.push( { x, z, rank: hash3i( i, j, 7411 ) } );

	} );
	const count = Math.min( T.most, Math.max( T.least, Math.round( land * T.lattice * T.lattice / T.per ) ) );
	candidates.sort( ( a, b ) => a.rank - b.rank );
	for ( const c of candidates ) {

		if ( trees.length >= count ) break;
		if ( trees.some( ( t ) => Math.hypot( t.x - c.x, t.z - c.z ) < T.room ) ) continue;
		keep( c.x, c.z, 'broadleaf' );
		const rng = mulberry32( ( c.rank * 4294967296 ) >>> 0 );
		trees.push( { x: c.x, y: top( c.x, c.z ), z: c.z, yaw: rng() * Math.PI * 2, scale: range( BED.trees.scale, rng() ), prototype: Math.floor( rng() * BED.trees.count ), tint: rng() } );

	}

	// --- the pines: a few stands on the open land, clear of the groves and of the land's middle
	const Pn = PLANTS.pines, pines = plants.pines, middle = middleOf();
	const clearOfGroves = ( x: number, z: number, r: number ) => groveAt( x, z ) === 0 && ring.every( ( [ cx, cz ] ) => groveAt( x + cx * r, z + cz * r ) === 0 );
	const pineAt = ( x: number, z: number, inland: number, clear: number ) => inlandDepth( g, x, z ) >= inland && onTop( x, z, 1 ) && clearOfGroves( x, z, clear ) && Math.hypot( x - middle.x, z - middle.z ) >= GROVES.middle;
	const stands: { x: number; z: number; rank: number }[] = [];
	lattice( T.lattice * 2, ( i, j ) => {

		const rng = stream( i, j, 7703 ), x = ( i + rng() ) * T.lattice * 2, z = ( j + rng() ) * T.lattice * 2;
		if ( pineAt( x, z, Pn.inland, Pn.clear ) ) stands.push( { x, z, rank: hash3i( i, j, 7717 ) } );

	} );
	stands.sort( ( a, b ) => a.rank - b.rank );
	const standCount = Math.min( Pn.most, Math.max( Pn.least, Math.round( land * T.lattice * T.lattice / Pn.per ) ) );
	// each stand where the woods are farthest: from every grove's edge, the stands taken and the
	// middle (the first candidate in hash order among equals)
	const woods = grovesOf(), taken: { x: number; z: number }[] = [];
	const room = ( c: { x: number; z: number } ) => Math.min(
		Math.hypot( c.x - middle.x, c.z - middle.z ),
		...woods.map( ( w ) => Math.hypot( c.x - w.x, c.z - w.z ) - w.r ),
		...taken.map( ( t ) => Math.hypot( c.x - t.x, c.z - t.z ) - Pn.spread ),
	);
	// takes stands among `sites`, each where the woods are farthest and at least `gap` from them,
	// while `more` holds; each pine of a stand where `fits` lets it
	const grow = ( sites: typeof stands, gap: number, more: () => boolean, fits: ( x: number, z: number ) => boolean ) => {

		while ( more() ) {

			let best: { x: number; z: number; rank: number } | null = null, most = gap;
			for ( const c of sites ) {

				const r = room( c );
				if ( r > most ) {

					most = r;
					best = c;

				}

			}
			if ( ! best ) break;
			const c = best;
			taken.push( c );
			const rng = mulberry32( ( c.rank * 4294967296 ) >>> 0 ), n = Math.round( range( Pn.trees, rng() ) );
			const plant = ( x: number, z: number, scale: number, apart: number, yaw: number, prototype: number, tint: number ) => {

				if ( ! fits( x, z ) || pines.some( ( p ) => Math.hypot( p.x - x, p.z - z ) < apart ) || ! keep( x, z, 'pine' ) ) return false;
				pines.push( { x, y: top( x, z ), z, yaw, scale, prototype, tint } );
				return true;

			};
			let planted = 0;
			for ( let t = 0; t < Pn.tries && planted < n; t ++ ) {

				// the first the tallest, the others smaller the farther out
				const a = rng() * Math.PI * 2, out = t === 0 ? 0 : Math.sqrt( rng() ), r = Pn.spread * out;
				const x = c.x + Math.cos( a ) * r, z = c.z + Math.sin( a ) * r;
				const yaw = rng() * Math.PI * 2, size = rng(), prototype = Math.floor( rng() * BED.pines.across.length ), tint = rng();
				const scale = t === 0 ? range( Pn.scale.first, size ) : range( Pn.scale.others, size * ( 1 - 0.6 * out ) );
				if ( plant( x, z, scale, Pn.apart, yaw, prototype, tint ) ) planted ++;

			}
			const Y = Pn.young, young = Math.round( range( Y.count, rng() ) );
			for ( let t = 0, grown = 0; t < Y.tries && grown < young; t ++ ) {

				const a = rng() * Math.PI * 2, r = Pn.spread + range( Y.out, rng() );
				const yaw = rng() * Math.PI * 2, scale = range( Y.scale, rng() ), prototype = Math.floor( rng() * BED.pines.across.length ), tint = rng();
				if ( plant( c.x + Math.cos( a ) * r, c.z + Math.sin( a ) * r, scale, Y.apart, yaw, prototype, tint ) ) grown ++;

			}

		}

	};
	grow( stands, Pn.gap, () => taken.length < standCount, ( x, z ) => pineAt( x, z, Pn.inland - 3, Pn.clear * 0.6 ) );
	// too few pines (a narrow land, a ring island's, or its open land all about the middle): more
	// stands nearer the coast and the groves, where people walk (`wide`)
	if ( pines.length < Pn.assured ) {

		const Wd = Pn.wide, sites: typeof stands = [];
		lattice( T.lattice * 2, ( i, j ) => {

			const rng = stream( i, j, 7703 ), x = ( i + rng() ) * T.lattice * 2, z = ( j + rng() ) * T.lattice * 2;
			if ( pineAt( x, z, Wd.inland, Wd.clear ) && ground.walk( x, z ) ) sites.push( { x, z, rank: hash3i( i, j, 7717 ) } );

		} );
		sites.sort( ( a, b ) => a.rank - b.rank );
		grow( sites, Wd.gap, () => pines.length < Pn.assured, ( x, z ) => pineAt( x, z, Wd.inland - 2, Wd.clear * 0.6 ) && ground.walk( x, z ) );

	}

	// --- the palms: on a beach's sand, alone or a few together, leaning out to the sea
	const P = PLANTS.palms, palms = plants.palms;
	const onBeach = ( x: number, z: number ) => beachShare( g, x, z ) >= P.beach && ground.sand( x, z ) >= P.sand && top( x, z ) >= P.above;
	type PalmGroup = { at: { x: number; z: number }; rng: () => number; rank: number };
	// a group's first palm: the first of a cell's `tries` points where `fits` lets it, from its stream
	const found = ( i: number, j: number, rng: () => number, fits: ( x: number, z: number ) => boolean ): PalmGroup | null => {

		for ( let t = 0; t < P.tries; t ++ ) {

			const x = ( i + rng() ) * P.cell, z = ( j + rng() ) * P.cell;
			if ( fits( x, z ) ) return { at: { x, z }, rng, rank: hash3i( i, j, 5503 ) };

		}
		return null;

	};
	const groups: PalmGroup[] = [], lost: { i: number; j: number; rng: () => number }[] = [];
	lattice( P.cell, ( i, j ) => {

		const rng = stream( i, j, 5501 );
		if ( rng() >= P.chance ) return void lost.push( { i, j, rng } );
		const group = found( i, j, rng, onBeach );
		if ( group ) groups.push( group );

	} );
	// the groups in their ranks' order while `more` holds, each palm where `fits` lets it
	const plantGroups = ( list: ( PalmGroup | null )[], fits: ( x: number, z: number ) => boolean, more: () => boolean ) => {

		const sorted = list.filter( ( q ) => q !== null ).sort( ( a, b ) => a.rank - b.rank );
		for ( const { at, rng } of sorted ) {

			if ( ! more() ) break;
			const n = Math.round( range( P.group, rng() ) );
			for ( let k = 0; k < n && palms.length < P.most; k ++ ) {

				const a = rng() * Math.PI * 2, r = k === 0 ? 0 : P.spread * ( 0.6 + 0.8 * rng() );
				const x = at.x + Math.cos( a ) * r, z = at.z + Math.sin( a ) * r;
				// out to the sea: down the land's distance, turned a little
				const e = 1, out = Math.atan2( inlandDepth( g, x, z - e ) - inlandDepth( g, x, z + e ), inlandDepth( g, x - e, z ) - inlandDepth( g, x + e, z ) ) + ( rng() - 0.5 ) * 0.8;
				const B = BED.palms, prototype = Math.floor( rng() * B.prototypes ), tint = rng(), height = range( B.height, rng() ), scale = range( B.scale, rng() ), lean = range( B.lean, rng() ), curve = rng();
				if ( ! fits( x, z ) || ! keep( x, z, 'palm' ) ) continue;
				palms.push( { x, y: top( x, z ), z, yaw: out, prototype, tint, height, scale, lean, curve } );

			}

		}

	};
	plantGroups( groups, onBeach, () => true );
	// too few palms (a short beach): the groups of the beach's cells that lost their draw
	const few = () => palms.length < P.assured;
	if ( few() ) plantGroups( lost.map( ( c ) => found( c.i, c.j, c.rng, onBeach ) ), onBeach, few );
	// still too few (no beach, or a very short one): the top of the coast in its lee, between the
	// cliff's edge and the coast's walk, where people walk
	if ( few() ) {

		const C = P.coast;
		const onCoast = ( x: number, z: number ) => onTop( x, z, C.inset ) && inlandDepth( g, x, z ) < C.inland && swellFacing( g, x, z ) < C.lee && ground.walk( x, z );
		const sites: ( PalmGroup | null )[] = [];
		lattice( P.cell, ( i, j ) => void sites.push( found( i, j, stream( i, j, C.salt ), onCoast ) ) );
		plantGroups( sites, onCoast, few );

	}

	// --- the bananas: small groups on the open side of a grove's edge
	const B = PLANTS.bananas, bananas = plants.bananas;
	const open = ( x: number, z: number ) => inlandDepth( g, x, z ) >= GROVES.ring[ 0 ] && onTop( x, z, 1 ) && groveAt( x, z ) < B.open;
	lattice( B.cell, ( i, j ) => {

		const rng = stream( i, j, 6607 );
		if ( rng() >= B.chance ) return;
		let at: { x: number; z: number; out: { x: number; z: number } } | null = null;
		for ( let t = 0; t < B.tries && ! at; t ++ ) {

			const x = ( i + rng() ) * B.cell, z = ( j + rng() ) * B.cell, d = groveAt( x, z ), out = outOfGroves( x, z );
			if ( d >= B.edge[ 0 ] && d <= B.edge[ 1 ] && out && inlandDepth( g, x, z ) >= GROVES.ring[ 0 ] ) at = { x, z, out };

		}
		if ( ! at ) return;
		const n = Math.round( range( B.clumps, rng() ) );
		for ( let k = 0; k < n; k ++ ) {

			// along the edge and a little out from it
			const along = ( k - ( n - 1 ) / 2 ) * B.spread + ( rng() - 0.5 ) * 0.8, outward = range( B.out, rng() );
			const x = at.x - at.out.z * along + at.out.x * outward, z = at.z + at.out.x * along + at.out.z * outward;
			const yaw = rng() * Math.PI * 2, scale = range( BED.bananas.scale, rng() ), prototype = Math.floor( rng() * BED.bananas.prototypes ), tint = rng();
			if ( ! open( x, z ) || ! keep( x, z, 'banana' ) ) continue;
			bananas.push( { x, y: top( x, z ), z, yaw, scale, prototype, tint } );

		}

	} );

	// --- the middle layer: the heliconias along a grove's open edge, the woods' skirt and the
	// meadow's islands
	const F = PLANTS.ferns;
	const E = PLANTS.edges.heliconia;
	lattice( E.cell, ( i, j ) => {

		const rng = stream( i, j, E.salt );
		if ( rng() >= E.chance ) return;
		let at: { x: number; z: number; out: { x: number; z: number } } | null = null;
		for ( let t = 0; t < B.tries && ! at; t ++ ) {

			const x = ( i + rng() ) * E.cell, z = ( j + rng() ) * E.cell, d = groveAt( x, z ), out = outOfGroves( x, z );
			if ( d >= B.edge[ 0 ] && d <= B.edge[ 1 ] && out && inlandDepth( g, x, z ) >= GROVES.ring[ 0 ] ) at = { x, z, out };

		}
		if ( ! at ) return;
		const n = Math.round( range( E.clumps, rng() ) );
		for ( let k = 0; k < n; k ++ ) {

			const along = ( k - ( n - 1 ) / 2 ) * E.spread + ( rng() - 0.5 ) * 0.6, outward = range( E.out, rng() );
			const x = at.x - at.out.z * along + at.out.x * outward, z = at.z + at.out.x * along + at.out.z * outward;
			if ( inlandDepth( g, x, z ) >= GROVES.ring[ 0 ] && groveAt( x, z ) < E.open ) under( 'heliconia', x, z, rng );

		}

	} );

	// the skirt: round every grove's edge and pine's crown, beyond the canopy
	const K = PLANTS.skirt;
	const nearestPine = ( x: number, z: number ) => pines.reduce( ( m, p ) => Math.min( m, Math.hypot( p.x - x, p.z - z ) ), Infinity );
	lattice( K.cell, ( i, j ) => {

		const rng = stream( i, j, 7741 );
		const x = ( i + 0.15 + 0.7 * rng() ) * K.cell, z = ( j + 0.15 + 0.7 * rng() ) * K.cell, draw = rng();
		const grove = outsideGroves( x, z ) - K.canopy.grove;
		const pine = pines.reduce( ( m, p ) => Math.min( m, Math.hypot( p.x - x, p.z - z ) - Pn.crown * p.scale ), Infinity );
		const out = Math.min( grove, pine ), share = ( out - K.out[ 0 ] ) / ( K.out[ 1 ] - K.out[ 0 ] );
		if ( share < 0 || share > 1 || groveAt( x, z ) > 0 || inlandDepth( g, x, z ) < GROVES.ring[ 0 ] ) return;
		if ( fbm2( x / K.gaps.scale - 31.7, z / K.gaps.scale + 17.3, 2 ) < K.gaps.over || draw >= K.chance * ( 1 - ( 1 - K.far ) * share ) ) return;
		const kind = rng();
		if ( out < K.near && grove < pine && kind < K.heliconia ) under( 'heliconia', x, z, rng );
		else if ( out >= K.near && grove < pine && kind < K.strelitzia ) under( 'strelitzia', x, z, rng );
		else under( 'shrub', x, z, rng, out < K.near ? 0.45 + 0.55 * rng() : 0.55 * rng() );

	} );
	const I = PLANTS.islands;
	// a meadow island from the cell ( i, j )'s stream: at the first of its `tries` points that `fits`,
	// whole or not at all; whether one stood
	const meadowIsland = ( i: number, j: number, rng: () => number, fits: ( x: number, z: number ) => boolean ) => {

		for ( let t = 0; t < I.tries; t ++ ) {

			const x = ( i + rng() ) * I.cell, z = ( j + rng() ) * I.cell;
			if ( ! fits( x, z ) ) continue;
			const C = I.clump;
			const whole = rng() < C.share ? group( () => {

				// the largest in the middle, the others round it, turned evenly with a jitter
				const n = Math.round( range( C.shrubs, rng() ) ), turn = rng() * Math.PI * 2;
				let placed = under( 'shrub', x, z, rng, 0.7 + 0.3 * rng() ) ? 1 : 0;
				for ( let k = 1; k < n; k ++ ) {

					const a = turn + ( k + 0.4 * ( rng() - 0.5 ) ) / ( n - 1 ) * Math.PI * 2, r = range( C.ring, rng() );
					if ( under( 'shrub', x + Math.cos( a ) * r, z + Math.sin( a ) * r, rng, 0.7 * rng() ) ) placed ++;

				}
				return placed >= I.least.clump;

			} ) : group( () => {

				const shrubs = Math.round( range( I.shrubs, rng() ) ), flowers = Math.round( range( I.strelitzias, rng() ) );
				let placedShrubs = 0, placedFlowers = 0;
				for ( let k = 0; k < shrubs; k ++ ) {

					const a = rng() * Math.PI * 2, r = k === 0 ? 0 : 1.2 + rng();
					if ( under( 'shrub', x + Math.cos( a ) * r, z + Math.sin( a ) * r, rng ) ) placedShrubs ++;

				}
				// the strelitzias fanned on one side of the shrubs
				const side = rng() * Math.PI * 2;
				for ( let k = 0; k < flowers; k ++ ) {

					const a = side + ( rng() - 0.5 ) * I.fan * 2, r = range( I.ring, rng() );
					if ( under( 'strelitzia', x + Math.cos( a ) * r, z + Math.sin( a ) * r, rng ) ) placedFlowers ++;

				}
				return placedShrubs >= I.least.shrubs && placedFlowers >= I.least.strelitzias;

			} );
			if ( whole ) return true;

		}
		return false;

	};
	lattice( I.cell, ( i, j ) => {

		const rng = stream( i, j, 7759 );
		if ( rng() < I.chance ) meadowIsland( i, j, rng, ( x, z ) => inlandDepth( g, x, z ) >= I.inland && onTop( x, z, 1 ) && clearOfGroves( x, z, I.clear ) && nearestPine( x, z ) >= I.pines );

	} );
	// too few shrubs (a narrow land with few woods to skirt): more of the meadow's islands, nearer the
	// coast and the woods, where people walk (`wide`), in their cells' hash order
	const shrubSites = plants.understory.shrub;
	if ( shrubSites.length < I.assured ) {

		const Wd = I.wide, cells: { i: number; j: number; rank: number }[] = [];
		lattice( I.cell, ( i, j ) => void cells.push( { i, j, rank: hash3i( i, j, Wd.salt ) } ) );
		cells.sort( ( a, b ) => a.rank - b.rank );
		const fits = ( x: number, z: number ) => inlandDepth( g, x, z ) >= Wd.inland && onTop( x, z, 1 ) && clearOfGroves( x, z, Wd.clear ) && nearestPine( x, z ) >= Wd.pines && ground.walk( x, z );
		for ( const { i, j } of cells ) {

			if ( shrubSites.length >= I.assured ) break;
			meadowIsland( i, j, stream( i, j, Wd.salt ), fits );

		}

	}

	// --- the shade's plants under the pines' and the trees' crowns, in drifts by kind (the
	// groves' edges' shade and the cliffs' tops come after: `plantIsland`)
	for ( const [ k, pine ] of pines.entries() ) {

		const rng = stream( k, 2, 8807 ), n = Math.round( range( F.pine.count, rng() ) );
		for ( let q = 0; q < n; q ++ ) {

			const a = ( q + rng() ) / n * Math.PI * 2, r = range( F.pine.ring, rng() );
			const x = pine.x + Math.cos( a ) * r, z = pine.z + Math.sin( a ) * r;
			if ( onTop( x, z, 1 ) && groveAt( x, z ) === 0 ) shade( x, z, rng );

		}

	}
	for ( const [ t, tree ] of trees.entries() ) {

		const rng = stream( t, 0, 8803 ), n = Math.round( range( F.crown.count, rng() ) );
		for ( let k = 0; k < n; k ++ ) {

			const a = ( k + rng() ) / n * Math.PI * 2, r = range( F.crown.ring, rng() );
			const x = tree.x + Math.cos( a ) * r, z = tree.z + Math.sin( a ) * r;
			if ( onTop( x, z, 1 ) ) fern( x, z, rng, BED.ferns.scale );

		}

	}
	return plants;

}

/** The island's plants on `data`'s land (see the header): those of its land's own placement
 * (`plantLand`, in the land's record: WorldData `placed`) on the page's height map, then the shade's
 * lattice, which reads the rim ground's distance at a cliff's top: the shade in a grove's edge and
 * the ferns along a cliff's top, among the others and kept clear of them as one placement keeps
 * them, and clear of the outcrops' stones (Outcrops.ts). None on a land without its plants (BambooGroves.ts `setPlants`). */
export function plantIsland( data: WorldData ): IslandPlants {

	if ( ! plantsOn() ) return noPlants();
	const top = surfaceHeights( data ), plants = seatPlants( data.placed.plants, top );
	const g = data.grids.terrain, coast = { sand: 0, bank: 0 };
	const chunks = [ ...data.islands ].sort( ( a, b ) => a.cj - b.cj || a.ci - b.ci );
	const box = chunks.reduce( ( b, { ci, cj } ) => ( {
		x0: Math.min( b.x0, ci * SEABED_TILE ), z0: Math.min( b.z0, cj * SEABED_TILE ),
		x1: Math.max( b.x1, ( ci + 1 ) * SEABED_TILE ), z1: Math.max( b.z1, ( cj + 1 ) * SEABED_TILE ),
	} ), { x0: Infinity, z0: Infinity, x1: - Infinity, z1: - Infinity } );
	const { onTop, lattice, shade, fern } = planter( {
		terrain: g, box, rim: ( x, z ) => sampleRimGround( data.rimGround, x, z ).distance, height: top,
		sand: ( x, z ) => {

			const d = sampleField( data.shore, x, z );
			if ( Math.abs( d ) >= LAND_REACH ) return 0;
			coastGround( g, d, x, z, coast );
			return coast.sand;

		},
	}, plants, data.placed.outcrops.flatMap( ( o ) => o.stones ) );

	// --- the shade's plants in a grove's edge's shade, in drifts by kind; ferns now and then on a
	// cliff's top
	const F = PLANTS.ferns;
	lattice( F.cell, ( i, j ) => {

		const rng = stream( i, j, 9901 );
		const x = ( i + 0.15 + 0.7 * rng() ) * F.cell, z = ( j + 0.15 + 0.7 * rng() ) * F.cell, draw = rng();
		const d = groveAt( x, z );
		if ( d >= F.shade[ 0 ] && d <= F.shade[ 1 ] ) {

			// most likely midway into the edge's shade
			const mid = 1 - Math.abs( ( d - F.shade[ 0 ] ) / ( F.shade[ 1 ] - F.shade[ 0 ] ) * 2 - 1 );
			if ( draw < F.shadeChance * smoothstep( 0, 0.5, mid ) && onTop( x, z, 0.6 ) ) shade( x, z, rng );
			return;

		}
		const C = F.cliff;
		if ( draw < C.chance && onTop( x, z, C.inset ) && inlandDepth( g, x, z ) < C.inland && beachShare( g, x, z ) < 0.3 ) fern( x, z, rng, C.scale );

	} );
	return plants;

}

/** `plants` with their feet on `top` (the understory and the ferns sunk as they are planted): the
 * land's placement seats them on the land's height, the page on its height map. */
export function seatPlants( plants: IslandPlants, top: HeightFn ): IslandPlants {

	const at = <T extends BroadleafSite>( sites: T[] ) => sites.map( ( p ) => ( { ...p, y: top( p.x, p.z ) } ) );
	const understory = Object.fromEntries( BED.understory.kinds.map( ( k ) => [ k.kind, plants.understory[ k.kind ].map( ( p ) => ( { ...p, y: underY( top, k.kind, p.x, p.z, p.scale ) } ) ) ] ) ) as unknown as Record<UnderstoryKind, BroadleafSite[]>;
	return {
		trees: at( plants.trees ), pines: at( plants.pines ), understory,
		ferns: plants.ferns.map( ( p ) => ( { ...p, y: fernY( top, p.x, p.z ) } ) ),
		bananas: at( plants.bananas ), palms: at( plants.palms ),
	};

}

// the way out of the groves at ( x, z ) (unit, or null where they are flat)
function outOfGroves( x: number, z: number ): { x: number; z: number } | null {

	const e = 0.5, gx = groveAt( x + e, z ) - groveAt( x - e, z ), gz = groveAt( x, z + e ) - groveAt( x, z - e ), l = Math.hypot( gx, gz );
	return l > 1e-4 ? { x: - gx / l, z: - gz / l } : null;

}

// The steps one placement shares, adding to `plants`, each plant kept clear of those already in
// them (their rooms, by kind: `keep`) and of `stones` (the outcrops' stones, by their rooms:
// Outcrops.ts).
function planter( ground: Omit<PlantGround, 'walk'>, plants: IslandPlants, stones: readonly { x: number; z: number; room: number }[] = [] ) {

	const top = ground.height, box = ground.box;
	// the land's top, off the cliff's edge (an inset under RimGround.ts RIM_REACH, the farthest in the
	// rim ground's distance reads)
	const onTop = ( x: number, z: number, inset: number ) => ground.rim( x, z ) < - inset;

	// the plants kept so far, by the cell of a lattice of the widest room
	const most = Math.max( ...Object.values( PLANTS.room ) );
	const cells = new Map<number, { x: number; z: number; room: number }[]>();
	const key = ( i: number, j: number ) => ( i + 4096 ) * 8192 + j + 4096;
	// while a group is placed, the steps that take back each plant kept (`group`)
	let undo: ( () => void )[] | null = null;
	const hold = ( x: number, z: number, kind: Kind, room = PLANTS.room[ kind ] ) => {

		const ci = Math.floor( x / most ), cj = Math.floor( z / most ), k = key( ci, cj );
		if ( ! cells.has( k ) ) cells.set( k, [] );
		const cell = cells.get( k )!;
		cell.push( { x, z, room } );
		undo?.push( () => cell.pop() );

	};
	const keep = ( x: number, z: number, kind: Kind ) => {

		const room = PLANTS.room[ kind ], ci = Math.floor( x / most ), cj = Math.floor( z / most );
		for ( let j = cj - 1; j <= cj + 1; j ++ ) for ( let i = ci - 1; i <= ci + 1; i ++ ) {

			for ( const p of cells.get( key( i, j ) ) ?? [] ) if ( Math.hypot( p.x - x, p.z - z ) < ( p.room + room ) / 2 ) return false;

		}
		hold( x, z, kind );
		return true;

	};
	// the plants already in `plants` hold their rooms (they were kept clear of each other)
	for ( const p of plants.trees ) hold( p.x, p.z, 'broadleaf' );
	for ( const p of plants.pines ) hold( p.x, p.z, 'pine' );
	for ( const p of plants.palms ) hold( p.x, p.z, 'palm' );
	for ( const p of plants.bananas ) hold( p.x, p.z, 'banana' );
	for ( const k of BED.understory.kinds ) for ( const p of plants.understory[ k.kind ] ) hold( p.x, p.z, k.kind );
	for ( const p of plants.ferns ) hold( p.x, p.z, 'fern' );
	// (a stone's room is under the widest plant's, the lattice's cell)
	for ( const s of stones ) hold( s.x, s.z, 'fern', s.room );
	// a plant added to `list`, taken back with the group it is placed in
	const add = <T>( list: T[], site: T ) => {

		list.push( site );
		undo?.push( () => list.pop() );

	};
	// places a group whole: `place` returns whether enough of it stood, else every plant it kept is
	// taken back
	const group = ( place: () => boolean ) => {

		undo = [];
		const whole = place(), steps = undo;
		undo = null;
		if ( ! whole ) for ( let k = steps.length - 1; k >= 0; k -- ) steps[ k ]();
		return whole;

	};
	// every cell of a world lattice of `cell` m over the land's chunks, in row order
	const lattice = ( cell: number, visit: ( i: number, j: number ) => void ) => {

		for ( let j = Math.floor( box.z0 / cell ); j * cell < box.z1; j ++ ) for ( let i = Math.floor( box.x0 / cell ); i * cell < box.x1; i ++ ) visit( i, j );

	};
	// a plant of the understory at ( x, z ), its scale at `size` of its kind's range (drawn if not
	// given); whether it stood
	const under = ( kind: UnderstoryKind, x: number, z: number, rng: () => number, size?: number ) => {

		const k = understoryKind( kind );
		const yaw = rng() * Math.PI * 2, scale = range( k.scale, size ?? rng() ), prototype = Math.floor( rng() * k.prototypes ), tint = rng();
		if ( ! onTop( x, z, 0.8 ) || ! keep( x, z, kind ) ) return false;
		add( plants.understory[ kind ], { x, y: underY( top, kind, x, z, scale ), z, yaw, scale, prototype, tint } );
		return true;

	};
	const fern = ( x: number, z: number, rng: () => number, scale: readonly [ number, number ] ) => {

		const yaw = rng() * Math.PI * 2, s = range( scale, rng() ), prototype = Math.floor( rng() * BED.ferns.prototypes ), tint = rng();
		if ( ! keep( x, z, 'fern' ) ) return false;
		add( plants.ferns, { x, y: fernY( top, x, z ), z, yaw, scale: s, prototype, tint } );
		return true;

	};
	// a shade plant at ( x, z ): a monstera or an elephant ear in its kind's drift, a fern between
	const D = PLANTS.drift;
	const shade = ( x: number, z: number, rng: () => number ) => {

		const f = 1 / D.scale, m = fbm2( x * f + 11.3, z * f - 7.9, 2 ), e = fbm2( x * f - 23.1, z * f + 5.4, 2 );
		if ( m > D.over && m >= e ) under( 'monstera', x, z, rng );
		else if ( e > D.over ) under( 'elephantEar', x, z, rng );
		else fern( x, z, rng, BED.ferns.scale );

	};
	return { onTop, keep, group, lattice, under, fern, shade };

}
