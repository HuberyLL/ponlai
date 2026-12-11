import { hash3i, mulberry32 } from '../../render/data.ts';
import type { PlantSite } from '../../render/index.ts';
import { GROVES, groveAt, growCulm, type CulmSite } from './BambooGroves.ts';
import { surfaceHeights } from './ChunkMerge.ts';
import { sampleRimGround } from './RimGround.ts';
import { SEABED_TILE } from './SeabedTile.ts';
import type { WorldData } from './types.ts';

// The plant bed: one plant of each kind and a patch of each on an open stretch of the land.
//
// The plant bed (`plantBed`, a URL option of the island page): a testbed where the plant kinds are
// built, compared and measured side by side, near and far, in the island's own light, wind and
// camera. Nothing of it exists without the option.
// - Where: the land's most open stretch, found from the land and the groves alone (`pickBed`):
//   every point of a lattice over the land's chunks whose disc of BED.radius lies on the land's top
//   (BED.inset in from the cliff's edge all round), scored by the groves' density over the wider
//   disc it clears (BED.clear: the fewer culms it clears, the better), then by the bed's fall in
//   height (the flatter, the better), the first of equal scores in the chunks' order. So it follows
//   any land and is the same on every load of one world.
// - What: two rows across the bearing from the land's centroid to the bed, the singles' row on the
//   coast's side of the centre and the patches' behind it, a slot per kind in each (BED.kinds, in
//   that order along the row, each as wide as its kind needs). The island's own culms inside
//   BED.clear are cleared (Bamboo.ts), so the bed holds only its own plants in a ring of open
//   meadow; the meadow and the yunpeng stay.
// - The bamboo grows as the groves grow it (BambooGroves.ts `growCulm`): the single as a grove's
//   culm, the patch a grove's lattice of cells in a disc, each leaning out from the patch's middle.
// - The broadleaf trees (Broadleaf.ts): the single the first prototype, upright and unscaled; the
//   patch a ring of its prototypes in turn, each turned, scaled and tinted by a hash of its number,
//   their crowns meeting as a stand's do.
// - The ferns (Fern.ts): the single the first prototype, unscaled; the patch a jittered lattice in
//   its disc, each fern's prototype, turn, scale and tint by a hash of its cell.
// - The bananas (Banana.ts): the single clump the first prototype, unscaled; the patch a jittered
//   lattice in its disc, each clump's prototype, turn, scale and seed by a hash of its cell.
// - The palms (Palm.ts): the single the first prototype at 10 m, leaning toward the coast; the grove
//   a ring of its prototypes in turn, each leaning out from the ring's middle (as palms in a clump
//   do), its height, crown, lean and curve by a hash of its number.
// - The understory (Herbs.ts, Shrub.ts): a third and a fourth row further out along the bearing
//   (BED.understory), the singles' on the coast's side, each a slot per kind as the first rows'. The
//   single the first prototype, unscaled; the patch a jittered lattice in its disc, each plant's
//   prototype, turn, scale (tidewater's range) and seed by a hash of its cell, sunk a little into the
//   ground (as tidewater's).
// - The pines (Pine.ts): a row behind the understory's rows (BED.pines), across the bearing, the
//   middle one the first prototype, unturned and unscaled, the others the next prototypes, each
//   turned and scaled by a hash of its number.
// - The default plant (render/vegetation/DefaultPlant.ts) stands at its slots as a kind registered
//   without art.
// - The views: tools/island/parity/views.mjs `bed-*` frame the bed from the coast's side, by the
//   bed's centre and bearing on the debug handle (`plantBed`).
// - The stand (`plantStand`, with the bed): the bed's kinds over the island's groves in place of
//   their bamboo, to measure the kinds at the island's scale rather than a patch's (`standOver`).
//   `plantStand=<kind>` plants that kind alone at every culm's place; named bare, the four kinds:
//   each culm's place takes a kind by a hash of the place, and the kinds plant in turn, the widest
//   first, each at its own places in the groves' order, a plant kept where it stands STAND.spacing
//   clear of every plant kept before it (its own half and the other's), so the stand is as dense as
//   the kinds' crowns allow, follows the groves and holds some of each. Not a placement of the
//   island's plants: a load to measure by.

export const BED = {
	radius: 24, // the bed's disc (m): every plant of it stands inside
	clear: 30, // the disc cleared of the island's culms (m): a ring of open meadow round the bed, so its plants read against the meadow and not a grove's
	inset: 1, // the disc's least distance in from the cliff's edge (m)
	lattice: 2, // the candidates' spacing (m)
	rows: 6, // the rows' distance either side of the centre along the bearing (m)
	defaultSpacing: 1.2, // the default plant's spacing in its patch (m)
	// the kinds in their order along the rows: each slot's width along the row and its patch's
	// radius (m), the broadleaf's wide enough for a crown; every patch inside the bed's disc
	kinds: [
		{ kind: 'default', width: 5, patch: 2 },
		{ kind: 'bamboo', width: 7, patch: 3 },
		{ kind: 'fern', width: 5, patch: 2 },
		{ kind: 'banana', width: 6, patch: 2.5 },
		{ kind: 'broadleaf', width: 11, patch: 4 },
		{ kind: 'palm', width: 10, patch: 3 },
	] as const,
	// the broadleaf patch: its trees on a ring of the patch's radius, the prototypes in turn, each
	// turned and scaled by a hash of its number (scale from the first to the second)
	trees: { count: 3, scale: [ 0.85, 1.1 ] as const },
	// the fern patch: a jittered lattice of `spacing` (m) in the patch's disc, each fern of a
	// prototype, turn, scale (tidewater's range) and tint by a hash of its cell; sunk `sink` (m) into
	// the ground (as tidewater's); its prototypes (Fern.ts FERN.seeds)
	ferns: { spacing: 1.1, scale: [ 0.75, 1.45 ] as const, sink: 0.03, prototypes: 3 },
	// the banana patch: a jittered lattice of `spacing` (m) in the patch's disc, each clump of a
	// prototype, turn, scale and seed by a hash of its cell; its prototypes (Banana.ts BANANA.seeds)
	bananas: { spacing: 2.2, scale: [ 0.85, 1.15 ] as const, prototypes: 2 },
	// the understory's rows: their distance either side of the centre along the bearing (m), and the
	// kinds in their order along the rows as `kinds`; each patch a jittered lattice of `spacing` (m),
	// each plant scaled from `scale[ 0 ]` to `scale[ 1 ]` (tidewater's ranges) and sunk `sink` (m, at
	// scale 1) into the ground; its prototypes (Herbs.ts HERBS seeds, Shrub.ts SHRUB variants)
	understory: {
		rows: 14,
		kinds: [
			{ kind: 'monstera', width: 6, patch: 2, spacing: 1.3, scale: [ 0.8, 1.4 ] as const, sink: 0.04, prototypes: 2 },
			{ kind: 'elephantEar', width: 6, patch: 2, spacing: 1.4, scale: [ 0.95, 1.5 ] as const, sink: 0.04, prototypes: 2 },
			{ kind: 'heliconia', width: 6, patch: 2, spacing: 1.1, scale: [ 0.85, 1.2 ] as const, sink: 0.04, prototypes: 2 },
			{ kind: 'strelitzia', width: 6, patch: 2, spacing: 1.1, scale: [ 0.85, 1.15 ] as const, sink: 0.03, prototypes: 2 },
			{ kind: 'shrub', width: 7, patch: 2.5, spacing: 2, scale: [ 0.75, 1.3 ] as const, sink: 0.08, prototypes: 2 },
		] as const,
	},
	// the pines: their distance behind the centre along the bearing, their places across it (m, the
	// middle one first), and the others' scales
	pines: { behind: 21, across: [ 0, - 7, 7 ] as const, scale: [ 0.85, 1.1 ] as const },
	// the palms: the single's trunk height (m), the share of it its top leans out (Palm.ts palmBend)
	// and its curve; the grove's palms on a ring of the patch's radius, the prototypes in turn, each
	// leaning out from the ring's middle, its height, crown scale, lean and curve by a hash of its
	// number (tidewater's beach palms halfway up the beach: their heights, scales and leans); its
	// prototypes (Palm.ts PALM.seeds)
	palms: {
		single: { height: 10, lean: 0.2, curve: 0.6 },
		count: 4, height: [ 7, 13.5 ] as const, scale: [ 0.85, 1.17 ] as const, lean: [ 0.14, 0.34 ] as const, prototypes: 2,
	},
};

export type BedKind = typeof BED.kinds[ number ][ 'kind' ];
export type UnderstoryKind = typeof BED.understory.kinds[ number ][ 'kind' ];

/** The stand's kinds and the room each keeps (m, a crown's width): see the header. */
export const STAND = { spacing: { broadleaf: 9, palm: 6, banana: 3.5, fern: 1.6 } } as const;
export type StandKind = keyof typeof STAND.spacing;
export const STAND_KINDS = Object.keys( STAND.spacing ) as StandKind[];

/** A broadleaf tree of the bed (Broadleaf.ts): its foot, its turn, its height's scale over the
 * prototype's, its prototype and its place on the leaves' tint (0..1). */
export interface BroadleafSite { x: number; y: number; z: number; yaw: number; scale: number; prototype: number; tint: number }

/** A fern of the bed (Fern.ts), as a broadleaf tree's site. */
export type FernSite = BroadleafSite;

/** A banana clump of the bed (Banana.ts), as a broadleaf tree's site, its `tint` the clump's seed
 * (0..1). */
export type BananaSite = BroadleafSite;

/** A palm of the bed (Palm.ts), as a broadleaf tree's site (`scale` its crown's and girth's, `yaw`
 * the way it leans, `tint` its seed), with its trunk's height (m), the share of it its top leans
 * out and its curve (0 straight, 1 upright at the top: Palm.ts palmBend). */
export type PalmSite = BroadleafSite & { height: number; lean: number; curve: number };

/** The bed: its centre on the ground, the bearing from the land's centroid ( toward ) and across
 * it, its radius, and each kind's plants. */
export interface PlantBed {
	centre: { x: number; y: number; z: number };
	toward: { x: number; z: number };
	across: { x: number; z: number };
	radius: number;
	/** the default plant's sites: the single first, then the patch */
	defaults: PlantSite[];
	/** the bamboo's culms: the single first, then the patch */
	culms: CulmSite[];
	/** the broadleaf trees: the single first, then the patch */
	trees: BroadleafSite[];
	/** the ferns: the single first, then the patch */
	ferns: FernSite[];
	/** the banana clumps: the single first, then the patch */
	bananas: BananaSite[];
	/** the palms: the single first, then the grove */
	palms: PalmSite[];
	/** the understory's plants by kind (Herbs.ts, Shrub.ts), each the single first, then the patch */
	understory: Record<UnderstoryKind, BroadleafSite[]>;
	/** the pines: the first prototype, then the others */
	pines: BroadleafSite[];
	/** whether ( x, z ) lies inside the disc cleared of the island's culms (BED.clear) */
	holds: ( x: number, z: number ) => boolean;
}

// the disc's sample points: its centre and rings at a half and the whole radius
const RING = 8;
const discPoints = ( x: number, z: number, r: number ) => {

	const points: [ number, number ][] = [ [ x, z ] ];
	for ( const s of [ 0.5, 1 ] ) for ( let k = 0; k < RING; k ++ ) {

		const a = k / RING * Math.PI * 2;
		points.push( [ x + Math.cos( a ) * r * s, z + Math.sin( a ) * r * s ] );

	}
	return points;

};

/** The bed on `data`'s land, its bearing from the land's `centroid` (see the header). */
export function pickBed( data: WorldData, centroid: { x: number; z: number }, stand: { culms: readonly CulmSite[]; kinds: readonly StandKind[] } | null = null ): PlantBed {

	const top = surfaceHeights( data ), { centre } = bedSite( data, centroid );
	const bed = layBed( centre.x, centre.z, centroid, top );
	return stand ? standOver( bed, stand.culms, stand.kinds, top ) : bed;

}

/** The bed's stretch alone, as `pickBed` finds it, without its plants: its centre and its frame
 * (`toward` the coast from the land's centroid, `across` it). The test hamlet stands there
 * (HamletPlan.ts). */
export function bedSite( data: WorldData, centroid: { x: number; z: number } ): { centre: { x: number; z: number } } & Pick<PlantBed, 'toward' | 'across'> {

	const top = surfaceHeights( data );
	const chunks = [ ...data.islands ].sort( ( a, b ) => a.cj - b.cj || a.ci - b.ci );
	let best: { x: number; z: number; grove: number; fall: number } | null = null;
	for ( const { ci, cj } of chunks ) {

		const x0 = ci * SEABED_TILE, z0 = cj * SEABED_TILE;
		for ( let z = z0 + BED.lattice / 2; z < z0 + SEABED_TILE; z += BED.lattice ) for ( let x = x0 + BED.lattice / 2; x < x0 + SEABED_TILE; x += BED.lattice ) {

			const points = discPoints( x, z, BED.radius );
			// the whole disc on the land's top
			if ( points.some( ( [ px, pz ] ) => sampleRimGround( data.rimGround, px, pz ).distance > - BED.inset ) ) continue;
			let grove = 0, lo = Infinity, hi = - Infinity;
			for ( const [ px, pz ] of discPoints( x, z, BED.clear ) ) grove += groveAt( px, pz );
			for ( const [ px, pz ] of points ) {

				const y = top( px, pz );
				lo = Math.min( lo, y );
				hi = Math.max( hi, y );

			}
			const fall = hi - lo;
			if ( ! best || grove < best.grove - 1e-9 || ( Math.abs( grove - best.grove ) <= 1e-9 && fall < best.fall ) ) best = { x, z, grove, fall };

		}

	}
	if ( ! best ) throw new Error( `PlantBed: no stretch of the land holds a disc of ${ BED.radius } m` );
	return { centre: { x: best.x, z: best.z }, ...bedFrame( best.x, best.z, centroid ) };

}

// The bed's frame at ( x, z ): toward the coast from the land's centroid, and across it.
function bedFrame( x: number, z: number, centroid: { x: number; z: number } ): { toward: { x: number; z: number }; across: { x: number; z: number } } {

	const dx = x - centroid.x, dz = z - centroid.z, l = Math.hypot( dx, dz );
	const toward = l > 1e-3 ? { x: dx / l, z: dz / l } : { x: 1, z: 0 };
	return { toward, across: { x: - toward.z, z: toward.x } };

}

/** The bed with the stand of `kinds` over the island's `culms` (see the header): the kinds' sites
 * after the bed's own, and every culm of the island cleared. */
function standOver( bed: PlantBed, culms: readonly CulmSite[], kinds: readonly StandKind[], top: ( x: number, z: number ) => number ): PlantBed {

	// (`kinds` in STAND's order: the widest first)
	const most = Math.max( ...Object.values( STAND.spacing ) );
	// the plants kept, by the cell of a lattice of the widest room
	const cells = new Map<string, { x: number; z: number; room: number }[]>();
	const key = ( i: number, j: number ) => `${ i },${ j }`;
	const clear = ( x: number, z: number, room: number ) => {

		const ci = Math.floor( x / most ), cj = Math.floor( z / most );
		for ( let j = cj - 1; j <= cj + 1; j ++ ) for ( let i = ci - 1; i <= ci + 1; i ++ ) {

			for ( const p of cells.get( key( i, j ) ) ?? [] ) if ( Math.hypot( p.x - x, p.z - z ) < ( p.room + room ) / 2 ) return false;

		}
		return true;

	};
	const range = ( r: readonly [ number, number ], t: number ) => r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * t;
	const trees: BroadleafSite[] = [], ferns: FernSite[] = [], bananas: BananaSite[] = [], palms: PalmSite[] = [];
	for ( const kind of kinds ) for ( const c of culms ) {

		const h = hash3i( Math.round( c.x * 100 ), Math.round( c.z * 100 ), 6113 );
		if ( kinds[ Math.min( kinds.length - 1, Math.floor( h * kinds.length ) ) ] !== kind ) continue;
		const room = STAND.spacing[ kind ];
		if ( ! clear( c.x, c.z, room ) ) continue;
		const ci = Math.floor( c.x / most ), cj = Math.floor( c.z / most );
		if ( ! cells.has( key( ci, cj ) ) ) cells.set( key( ci, cj ), [] );
		cells.get( key( ci, cj ) )!.push( { x: c.x, z: c.z, room } );
		const rng = mulberry32( ( h * 4294967296 ) >>> 0 );
		const site = { x: c.x, y: top( c.x, c.z ), z: c.z, yaw: rng() * Math.PI * 2 };
		if ( kind === 'broadleaf' ) trees.push( { ...site, scale: range( BED.trees.scale, rng() ), prototype: Math.floor( rng() * BED.trees.count ), tint: rng() } );
		else if ( kind === 'fern' ) ferns.push( { ...site, y: site.y - BED.ferns.sink, scale: range( BED.ferns.scale, rng() ), prototype: Math.floor( rng() * BED.ferns.prototypes ), tint: rng() } );
		else if ( kind === 'banana' ) bananas.push( { ...site, scale: range( BED.bananas.scale, rng() ), prototype: Math.floor( rng() * BED.bananas.prototypes ), tint: rng() } );
		else {

			const P = BED.palms;
			palms.push( { ...site, prototype: Math.floor( rng() * P.prototypes ), tint: rng(), height: range( P.height, rng() ), scale: range( P.scale, rng() ), lean: range( P.lean, rng() ), curve: rng() } );

		}

	}
	return {
		...bed,
		trees: [ ...bed.trees, ...trees ], ferns: [ ...bed.ferns, ...ferns ], bananas: [ ...bed.bananas, ...bananas ], palms: [ ...bed.palms, ...palms ],
		holds: () => true,
	};

}

// the bed's rows and slots about its centre
function layBed( x: number, z: number, centroid: { x: number; z: number }, top: ( x: number, z: number ) => number ): PlantBed {

	const { toward, across } = bedFrame( x, z, centroid );
	// the kind's slot in a row on the coast's side (+1) or behind (-1): the slots side by side along
	// the row, each as wide as its kind's, the row centred on the bed's centre
	const total = BED.kinds.reduce( ( sum, k ) => sum + k.width, 0 );
	const slot = ( kind: BedKind, side: number ) => {

		let u = - total / 2;
		for ( const k of BED.kinds ) {

			if ( k.kind === kind ) break;
			u += k.width;

		}
		u += BED.kinds.find( ( k ) => k.kind === kind )!.width / 2;
		const v = side * BED.rows;
		return { x: x + across.x * u + toward.x * v, z: z + across.z * u + toward.z * v };

	};
	const patch = ( kind: BedKind ) => BED.kinds.find( ( k ) => k.kind === kind )!.patch;
	const site = ( px: number, pz: number ): PlantSite => ( { x: px, y: top( px, pz ), z: pz } );

	// the default plant: one, then a lattice in the patch's disc
	const one = slot( 'default', 1 ), field = slot( 'default', - 1 );
	const defaults: PlantSite[] = [ site( one.x, one.z ) ];
	const n = Math.floor( patch( 'default' ) / BED.defaultSpacing );
	for ( let j = - n; j <= n; j ++ ) for ( let i = - n; i <= n; i ++ ) {

		if ( Math.hypot( i, j ) * BED.defaultSpacing > patch( 'default' ) ) continue;
		defaults.push( site( field.x + i * BED.defaultSpacing, field.z + j * BED.defaultSpacing ) );

	}

	// the bamboo: one grove's culm, upright, then a grove's cells in the patch's disc, leaning out
	const stream = ( i: number, j: number ) => mulberry32( ( hash3i( i, j, 9203 ) * 4294967296 ) >>> 0 );
	const single = slot( 'bamboo', 1 ), grove = slot( 'bamboo', - 1 );
	const culms: CulmSite[] = [ growCulm( stream( 0, 0 ), single.x, single.z, 1, 0, top ) ];
	const cell = GROVES.cell, m = Math.ceil( patch( 'bamboo' ) / cell );
	for ( let j = - m; j < m; j ++ ) for ( let i = - m; i < m; i ++ ) {

		const rng = stream( i + 1000, j + 1000 );
		const px = grove.x + ( i + 0.167 + 0.667 * rng() ) * cell, pz = grove.z + ( j + 0.167 + 0.667 * rng() ) * cell;
		const ox = px - grove.x, oz = pz - grove.z;
		if ( Math.hypot( ox, oz ) > patch( 'bamboo' ) || rng() >= GROVES.dense ) continue;
		culms.push( growCulm( rng, px, pz, 1, Math.atan2( oz, ox ), top ) );

	}

	// the broadleaf: one of the first prototype at its full height, then a ring of the prototypes
	// in turn
	const tree = slot( 'broadleaf', 1 ), stand = slot( 'broadleaf', - 1 );
	const trees: BroadleafSite[] = [ { ...site( tree.x, tree.z ), yaw: 0, scale: 1, prototype: 0, tint: 0.5 } ];
	const T = BED.trees;
	for ( let k = 0; k < T.count; k ++ ) {

		const rng = stream( k, 2000 );
		const a = k / T.count * Math.PI * 2 + rng();
		const px = stand.x + Math.cos( a ) * patch( 'broadleaf' ), pz = stand.z + Math.sin( a ) * patch( 'broadleaf' );
		trees.push( { ...site( px, pz ), yaw: rng() * Math.PI * 2, scale: T.scale[ 0 ] + ( T.scale[ 1 ] - T.scale[ 0 ] ) * rng(), prototype: k, tint: rng() } );

	}

	// the ferns: one of the first prototype, unscaled, then a jittered lattice in the patch's disc
	const fern = slot( 'fern', 1 ), brake = slot( 'fern', - 1 );
	const F = BED.ferns;
	const sunk = ( px: number, pz: number ) => ( { x: px, y: top( px, pz ) - F.sink, z: pz } );
	const ferns: FernSite[] = [ { ...sunk( fern.x, fern.z ), yaw: 0, scale: 1, prototype: 0, tint: 0.5 } ];
	const f = Math.ceil( patch( 'fern' ) / F.spacing );
	for ( let j = - f; j <= f; j ++ ) for ( let i = - f; i <= f; i ++ ) {

		const rng = stream( i + 3000, j + 3000 );
		const px = brake.x + ( i + 0.7 * ( rng() - 0.5 ) ) * F.spacing, pz = brake.z + ( j + 0.7 * ( rng() - 0.5 ) ) * F.spacing;
		if ( Math.hypot( px - brake.x, pz - brake.z ) > patch( 'fern' ) ) continue;
		ferns.push( { ...sunk( px, pz ), yaw: rng() * Math.PI * 2, scale: F.scale[ 0 ] + ( F.scale[ 1 ] - F.scale[ 0 ] ) * rng(), prototype: Math.floor( rng() * F.prototypes ), tint: rng() } );

	}

	// the bananas: one clump of the first prototype, unscaled, then a jittered lattice in the patch's
	// disc
	const banana = slot( 'banana', 1 ), plantation = slot( 'banana', - 1 );
	const B = BED.bananas;
	const bananas: BananaSite[] = [ { ...site( banana.x, banana.z ), yaw: 0, scale: 1, prototype: 0, tint: 0.5 } ];
	const g = Math.ceil( patch( 'banana' ) / B.spacing );
	for ( let j = - g; j <= g; j ++ ) for ( let i = - g; i <= g; i ++ ) {

		const rng = stream( i + 4000, j + 4000 );
		const px = plantation.x + ( i + 0.5 * ( rng() - 0.5 ) ) * B.spacing, pz = plantation.z + ( j + 0.5 * ( rng() - 0.5 ) ) * B.spacing;
		if ( Math.hypot( px - plantation.x, pz - plantation.z ) > patch( 'banana' ) ) continue;
		bananas.push( { ...site( px, pz ), yaw: rng() * Math.PI * 2, scale: B.scale[ 0 ] + ( B.scale[ 1 ] - B.scale[ 0 ] ) * rng(), prototype: Math.floor( rng() * B.prototypes ), tint: rng() } );

	}

	// the palms: one of the first prototype leaning toward the coast, then a ring of the prototypes
	// in turn, each leaning out from the ring's middle
	const palm = slot( 'palm', 1 ), palmGrove = slot( 'palm', - 1 );
	const P = BED.palms;
	const range = ( r: readonly [ number, number ], t: number ) => r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * t;
	const palms: PalmSite[] = [ { ...site( palm.x, palm.z ), yaw: Math.atan2( toward.z, toward.x ), scale: 1, prototype: 0, tint: 0.5, ...P.single } ];
	for ( let k = 0; k < P.count; k ++ ) {

		const rng = stream( k, 5000 );
		const a = k / P.count * Math.PI * 2 + rng();
		const px = palmGrove.x + Math.cos( a ) * patch( 'palm' ), pz = palmGrove.z + Math.sin( a ) * patch( 'palm' );
		palms.push( {
			...site( px, pz ), yaw: a, prototype: k % P.prototypes, tint: rng(),
			height: range( P.height, rng() ), scale: range( P.scale, rng() ), lean: range( P.lean, rng() ), curve: rng(),
		} );

	}

	// the understory: per kind, one of the first prototype, unscaled, in the row on the coast's side,
	// then a jittered lattice in the patch's disc behind
	const U = BED.understory;
	const width = U.kinds.reduce( ( sum, k ) => sum + k.width, 0 );
	const understory = {} as Record<UnderstoryKind, BroadleafSite[]>;
	let u = - width / 2;
	U.kinds.forEach( ( k, n ) => {

		u += k.width / 2;
		const at = ( side: number ) => ( { x: x + across.x * u + toward.x * side * U.rows, z: z + across.z * u + toward.z * side * U.rows } );
		const sunk = ( px: number, pz: number, s: number ) => ( { x: px, y: top( px, pz ) - k.sink * s, z: pz } );
		const one = at( 1 ), bed = at( - 1 );
		const plants: BroadleafSite[] = [ { ...sunk( one.x, one.z, 1 ), yaw: 0, scale: 1, prototype: 0, tint: 0.5 } ];
		const c = Math.ceil( k.patch / k.spacing );
		for ( let j = - c; j <= c; j ++ ) for ( let i = - c; i <= c; i ++ ) {

			const rng = stream( i + 6000 + 100 * n, j + 6000 );
			const px = bed.x + ( i + 0.6 * ( rng() - 0.5 ) ) * k.spacing, pz = bed.z + ( j + 0.6 * ( rng() - 0.5 ) ) * k.spacing;
			if ( Math.hypot( px - bed.x, pz - bed.z ) > k.patch ) continue;
			const yaw = rng() * Math.PI * 2, scale = range( k.scale, rng() );
			plants.push( { ...sunk( px, pz, scale ), yaw, scale, prototype: Math.floor( rng() * k.prototypes ), tint: rng() } );

		}
		understory[ k.kind ] = plants;
		u += k.width / 2;

	} );

	// the pines: the first unturned and unscaled, the others turned and scaled
	const Pn = BED.pines;
	const pines: BroadleafSite[] = Pn.across.map( ( u, k ) => {

		const at = site( x + across.x * u - toward.x * Pn.behind, z + across.z * u - toward.z * Pn.behind );
		if ( k === 0 ) return { ...at, yaw: 0, scale: 1, prototype: 0, tint: 0.5 };
		const rng = stream( k, 7000 );
		return { ...at, yaw: rng() * Math.PI * 2, scale: range( Pn.scale, rng() ), prototype: k, tint: rng() };

	} );

	const r2 = BED.clear * BED.clear;
	return {
		centre: site( x, z ), toward, across, radius: BED.radius, defaults, culms, trees, ferns, bananas, palms, understory, pines,
		holds: ( px, pz ) => ( px - x ) ** 2 + ( pz - z ) ** 2 <= r2,
	};

}
