import { fbm2, hash3i, mulberry32, smoothstep } from '../../render/data.ts';
import { GROVES, groveAt, grovesOf, outsideGroves, plantsOn, startOf } from './BambooGroves.ts';
import { sampleField, surfaceHeights } from './ChunkMerge.ts';
import { BED, type BananaSite, type BroadleafSite, type FernSite, type PalmSite, type UnderstoryKind } from './PlantBed.ts';
import { sampleRimGround } from './RimGround.ts';
import { SEABED_TILE } from './SeabedTile.ts';
import { beachShare, inlandDepth } from './Terrain.ts';
import type { WorldData } from './types.ts';
import { coastGround, LAND_REACH } from './WorldShapes.ts';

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
//   from the woods already there (every grove's edge, the stands taken and the game's start:
//   BambooGroves.ts `startOf`), at least `gap` m from them, so the woods spread over the land with
//   the meadow open between them.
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
//   each kept only whole (`group`), so a strelitzia never stands alone on the grass.
// - The shade's plants: the monsteras, the elephant ears (Herbs.ts) and the ferns (Fern.ts), low
//   in the shade just inside a grove's edge (`shade`: the groves' density, kept by `shadeChance`)
//   and under the pines' crowns (`crown`), each kind in drifts of its own (`drift`: a low noise
//   per kind, the monsteras and the elephant ears where theirs is over `over`, the ferns between
//   them); in a ring under each broadleaf tree's crown (`crown`), and now and then along the top of
//   a cliff, between its edge and the coast's walk (`cliff`: at least `inset` m in from the edge by
//   the rim ground and less than `inland` m in from the coast), ferns alone, smaller there.
// - The palms (Palm.ts): only on a beach, above its swash, alone or in groups of a few, leaning out
//   to the sea. Each cell of a world lattice (`cell`) looks for a point on a beach's sand (`sand`,
//   at least `above` m over the sea, where the coast is beach: Terrain.ts `beachShare`) and, by its
//   own draw (`chance`), starts a group there, so their count follows the beach's length, up to
//   `most` (the groups first by a hash of their cell) where a beach runs all the way round. None on
//   a rock coast; `above` keeps them over the swash, on the beach's upper half.
// Every plant keeps a room clear of those placed before it (`room`, by kind: the trees first, then
// the pines, the palms, the bananas, the middle layer and the shade's), so none stands in another's
// crown. Each kind's places are drawn from a hash of their world lattice cell and the land's fields
// alone, the same on every load of one world and for any land; a plant's `tint` is its seed, which
// names it. A land without its plants (`plants=off`, BambooGroves.ts `setPlants`) holds none of them.
// Plain numbers and no three.js.

export const PLANTS = {
	trees: { per: 2000, least: 0, most: 0, inland: 7, clear: 10, room: 26, lattice: 2 },
	pines: {
		per: 2600, least: 1, most: 5, trees: [ 3, 6 ] as const, inland: 11, clear: 7, gap: 12, spread: 7, apart: 4, tries: 24,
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
	palms: { cell: 8, tries: 12, sand: 0.6, above: 0.45, beach: 0.5, chance: 0.5, group: [ 1, 4 ] as const, spread: 2.6, most: 12 },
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

/** The plants on `data`'s land (see the header); none on a land without its plants
 * (BambooGroves.ts `setPlants`). */
export function plantIsland( data: WorldData ): IslandPlants {

	if ( ! plantsOn() ) {

		const understory = Object.fromEntries( BED.understory.kinds.map( ( k ) => [ k.kind, [] ] ) ) as unknown as Record<UnderstoryKind, BroadleafSite[]>;
		return { trees: [], pines: [], understory, ferns: [], bananas: [], palms: [] };

	}

	const g = data.grids.terrain, top = surfaceHeights( data );
	const chunks = [ ...data.islands ].sort( ( a, b ) => a.cj - b.cj || a.ci - b.ci );
	const box = chunks.reduce( ( b, { ci, cj } ) => ( {
		x0: Math.min( b.x0, ci * SEABED_TILE ), z0: Math.min( b.z0, cj * SEABED_TILE ),
		x1: Math.max( b.x1, ( ci + 1 ) * SEABED_TILE ), z1: Math.max( b.z1, ( cj + 1 ) * SEABED_TILE ),
	} ), { x0: Infinity, z0: Infinity, x1: - Infinity, z1: - Infinity } );
	const range = ( r: readonly [ number, number ], t: number ) => r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * t;
	const stream = ( i: number, j: number, salt: number ) => mulberry32( ( hash3i( i, j, salt ) * 4294967296 ) >>> 0 );
	const coast = { sand: 0, bank: 0 };
	const sandAt = ( x: number, z: number ) => {

		const d = sampleField( data.shore, x, z );
		if ( Math.abs( d ) >= LAND_REACH ) return 0;
		coastGround( g, d, x, z, coast );
		return coast.sand;

	};
	// the land's top, off the cliff's edge (an inset under RimGround.ts RIM_REACH, the farthest in the
	// rim ground's distance reads)
	const onTop = ( x: number, z: number, inset: number ) => sampleRimGround( data.rimGround, x, z ).distance < - inset;
	// the way out of the groves at ( x, z ) (unit, or null where they are flat)
	const outOfGroves = ( x: number, z: number ) => {

		const e = 0.5, gx = groveAt( x + e, z ) - groveAt( x - e, z ), gz = groveAt( x, z + e ) - groveAt( x, z - e ), l = Math.hypot( gx, gz );
		return l > 1e-4 ? { x: - gx / l, z: - gz / l } : null;

	};

	// the plants kept so far, by the cell of a lattice of the widest room
	const most = Math.max( ...Object.values( PLANTS.room ) );
	const cells = new Map<number, { x: number; z: number; room: number }[]>();
	const key = ( i: number, j: number ) => ( i + 4096 ) * 8192 + j + 4096;
	// while a group is placed, the steps that take back each plant kept (`group`)
	let undo: ( () => void )[] | null = null;
	const keep = ( x: number, z: number, kind: Kind ) => {

		const room = PLANTS.room[ kind ], ci = Math.floor( x / most ), cj = Math.floor( z / most );
		for ( let j = cj - 1; j <= cj + 1; j ++ ) for ( let i = ci - 1; i <= ci + 1; i ++ ) {

			for ( const p of cells.get( key( i, j ) ) ?? [] ) if ( Math.hypot( p.x - x, p.z - z ) < ( p.room + room ) / 2 ) return false;

		}
		const k = key( ci, cj );
		if ( ! cells.has( k ) ) cells.set( k, [] );
		const cell = cells.get( k )!;
		cell.push( { x, z, room } );
		undo?.push( () => cell.pop() );
		return true;

	};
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

	// --- the broadleaf trees: lone, on the open meadow, far apart
	const T = PLANTS.trees, trees: BroadleafSite[] = [];
	const candidates: { x: number; z: number; rank: number }[] = [];
	let land = 0;
	const ring = [ 0, 1, 2, 3, 4, 5, 6, 7 ].map( ( k ) => [ Math.cos( k * Math.PI / 4 ), Math.sin( k * Math.PI / 4 ) ] );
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

	// --- the pines: a few stands on the open land, clear of the groves and of the game's start
	const Pn = PLANTS.pines, pines: BroadleafSite[] = [], start = startOf();
	const clearOfGroves = ( x: number, z: number, r: number ) => groveAt( x, z ) === 0 && ring.every( ( [ cx, cz ] ) => groveAt( x + cx * r, z + cz * r ) === 0 );
	const pineAt = ( x: number, z: number, inland: number, clear: number ) => inlandDepth( g, x, z ) >= inland && onTop( x, z, 1 ) && clearOfGroves( x, z, clear ) && Math.hypot( x - start.x, z - start.z ) >= GROVES.start;
	const stands: { x: number; z: number; rank: number }[] = [];
	lattice( T.lattice * 2, ( i, j ) => {

		const rng = stream( i, j, 7703 ), x = ( i + rng() ) * T.lattice * 2, z = ( j + rng() ) * T.lattice * 2;
		if ( pineAt( x, z, Pn.inland, Pn.clear ) ) stands.push( { x, z, rank: hash3i( i, j, 7717 ) } );

	} );
	stands.sort( ( a, b ) => a.rank - b.rank );
	const standCount = Math.min( Pn.most, Math.max( Pn.least, Math.round( land * T.lattice * T.lattice / Pn.per ) ) );
	// each stand where the woods are farthest: from every grove's edge, the stands taken and the
	// start (the first candidate in hash order among equals)
	const woods = grovesOf(), taken: { x: number; z: number }[] = [];
	const room = ( c: { x: number; z: number } ) => Math.min(
		Math.hypot( c.x - start.x, c.z - start.z ),
		...woods.map( ( w ) => Math.hypot( c.x - w.x, c.z - w.z ) - w.r ),
		...taken.map( ( t ) => Math.hypot( c.x - t.x, c.z - t.z ) - Pn.spread ),
	);
	while ( taken.length < standCount ) {

		let best: { x: number; z: number; rank: number } | null = null, most = Pn.gap;
		for ( const c of stands ) {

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

			if ( ! pineAt( x, z, Pn.inland - 3, Pn.clear * 0.6 ) || pines.some( ( p ) => Math.hypot( p.x - x, p.z - z ) < apart ) || ! keep( x, z, 'pine' ) ) return false;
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

	// --- the palms: on a beach's sand, alone or a few together, leaning out to the sea
	const P = PLANTS.palms, palms: PalmSite[] = [];
	const onBeach = ( x: number, z: number ) => beachShare( g, x, z ) >= P.beach && sandAt( x, z ) >= P.sand && top( x, z ) >= P.above;
	const groups: { at: { x: number; z: number }; rng: () => number; rank: number }[] = [];
	lattice( P.cell, ( i, j ) => {

		const rng = stream( i, j, 5501 );
		if ( rng() >= P.chance ) return;
		for ( let t = 0; t < P.tries; t ++ ) {

			const x = ( i + rng() ) * P.cell, z = ( j + rng() ) * P.cell;
			if ( onBeach( x, z ) ) return void groups.push( { at: { x, z }, rng, rank: hash3i( i, j, 5503 ) } );

		}

	} );
	groups.sort( ( a, b ) => a.rank - b.rank );
	for ( const { at, rng } of groups ) {

		const n = Math.round( range( P.group, rng() ) );
		for ( let k = 0; k < n && palms.length < P.most; k ++ ) {

			const a = rng() * Math.PI * 2, r = k === 0 ? 0 : P.spread * ( 0.6 + 0.8 * rng() );
			const x = at.x + Math.cos( a ) * r, z = at.z + Math.sin( a ) * r;
			// out to the sea: down the land's distance, turned a little
			const e = 1, out = Math.atan2( inlandDepth( g, x, z - e ) - inlandDepth( g, x, z + e ), inlandDepth( g, x - e, z ) - inlandDepth( g, x + e, z ) ) + ( rng() - 0.5 ) * 0.8;
			const B = BED.palms, prototype = Math.floor( rng() * B.prototypes ), tint = rng(), height = range( B.height, rng() ), scale = range( B.scale, rng() ), lean = range( B.lean, rng() ), curve = rng();
			if ( ! onBeach( x, z ) || ! keep( x, z, 'palm' ) ) continue;
			palms.push( { x, y: top( x, z ), z, yaw: out, prototype, tint, height, scale, lean, curve } );

		}

	}

	// --- the bananas: small groups on the open side of a grove's edge
	const B = PLANTS.bananas, bananas: BananaSite[] = [];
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
	const understory = Object.fromEntries( BED.understory.kinds.map( ( k ) => [ k.kind, [] ] ) ) as unknown as Record<UnderstoryKind, BroadleafSite[]>;
	// a plant of the understory at ( x, z ), its scale at `size` of its kind's range (drawn if not
	// given); whether it stood
	const under = ( kind: UnderstoryKind, x: number, z: number, rng: () => number, size?: number ) => {

		const k = BED.understory.kinds.find( ( u ) => u.kind === kind )!;
		const yaw = rng() * Math.PI * 2, scale = range( k.scale, size ?? rng() ), prototype = Math.floor( rng() * k.prototypes ), tint = rng();
		if ( ! onTop( x, z, 0.8 ) || ! keep( x, z, kind ) ) return false;
		add( understory[ kind ], { x, y: top( x, z ) - k.sink * scale, z, yaw, scale, prototype, tint } );
		return true;

	};
	const F = PLANTS.ferns, ferns: FernSite[] = [];
	const fern = ( x: number, z: number, rng: () => number, scale: readonly [ number, number ] ) => {

		const yaw = rng() * Math.PI * 2, s = range( scale, rng() ), prototype = Math.floor( rng() * BED.ferns.prototypes ), tint = rng();
		if ( ! keep( x, z, 'fern' ) ) return false;
		add( ferns, { x, y: top( x, z ) - BED.ferns.sink, z, yaw, scale: s, prototype, tint } );
		return true;

	};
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
	lattice( I.cell, ( i, j ) => {

		const rng = stream( i, j, 7759 );
		if ( rng() >= I.chance ) return;
		for ( let t = 0; t < I.tries; t ++ ) {

			const x = ( i + rng() ) * I.cell, z = ( j + rng() ) * I.cell;
			if ( inlandDepth( g, x, z ) < I.inland || ! onTop( x, z, 1 ) || ! clearOfGroves( x, z, I.clear ) || nearestPine( x, z ) < I.pines ) continue;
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
			if ( whole ) return;

		}

	} );

	// --- the shade's plants: in a grove's edge's shade and under the pines' crowns, in drifts by kind;
	// ferns under the trees' crowns, now and then on a cliff's top
	// a shade plant at ( x, z ): a monstera or an elephant ear in its kind's drift, a fern between
	const D = PLANTS.drift;
	const shade = ( x: number, z: number, rng: () => number ) => {

		const f = 1 / D.scale, m = fbm2( x * f + 11.3, z * f - 7.9, 2 ), e = fbm2( x * f - 23.1, z * f + 5.4, 2 );
		if ( m > D.over && m >= e ) under( 'monstera', x, z, rng );
		else if ( e > D.over ) under( 'elephantEar', x, z, rng );
		else fern( x, z, rng, BED.ferns.scale );

	};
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

	return { trees, pines, understory, ferns, bananas, palms };

}
