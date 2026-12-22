import { hash3i, mulberry32 } from '../../render/data.ts';
import type { PlantSite } from '../../render/index.ts';
import { GROVES, groveAt, growCulm, type CulmSite } from './BambooGroves.ts';
import { surfaceHeights } from './ChunkMerge.ts';
import { sampleRimGround } from './RimGround.ts';
import { SEABED_TILE } from './SeabedTile.ts';
import type { WorldData } from './types.ts';
import { PLACED, sunk, type PlacedThing, type ThingBed, type ThingSite, type ThingSites } from '../things/Placed.ts';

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
// - What: rows across the bearing from the land's centroid to the bed, in pairs about the bed's
//   middle (BED.rows): the singles' on the coast's side of the centre and the patches' behind it, a
//   slot per kind in each, each as wide as its kind needs. Each thing (things/Placed.ts `bed`) says
//   its row and its width, and lays its own single and patch; the first row holds the default plant
//   and the bamboo too. The island's own culms inside BED.clear are cleared (Bamboo.ts), so the bed
//   holds only its own plants in a ring of open meadow; the meadow and the yunpeng stay.
// - The bamboo grows as the groves grow it (BambooGroves.ts `growCulm`): the single as a grove's
//   culm, the patch a grove's lattice of cells in a disc, each leaning out from the patch's middle.
// - The default plant (render/vegetation/DefaultPlant.ts) stands at its slots as a kind registered
//   without art.
// - The views: tools/island/parity/views.mjs `bed-*` frame the bed from the coast's side, by the
//   bed's centre and bearing on the debug handle (`plantBed`).
// - The stand (`plantStand`, with the bed): the bed's kinds over the island's groves in place of
//   their bamboo, to measure the kinds at the island's scale rather than a patch's (`standOver`).
//   Its kinds are the things that give a `spacing`. `plantStand=<kind>` plants that kind alone at
//   every culm's place; named bare, all of them:
//   each culm's place takes a kind by a hash of the place, and the kinds plant in turn, the widest
//   first, each at its own places in the groves' order, a plant kept where it stands its `spacing`
//   clear of every plant kept before it (its own half and the other's), so the stand is as dense as
//   the kinds' crowns allow, follows the groves and holds some of each. Not a placement of the
//   island's plants: a load to measure by.

export const BED = {
	radius: 24, // the bed's disc (m): every plant of it stands inside
	clear: 30, // the disc cleared of the island's culms (m): a ring of open meadow round the bed, so its plants read against the meadow and not a grove's
	inset: 1, // the disc's least distance in from the cliff's edge (m)
	lattice: 2, // the candidates' spacing (m)
	rows: [ 6, 14, 21 ], // the rows' distances either side of the centre along the bearing (m)
	// the default plant and the bamboo, at the start of the first row: each slot's width along the row
	// and its patch's radius (m), and the default plant's spacing in its patch (m)
	default: { width: 5, patch: 2, spacing: 1.2 },
	bamboo: { width: 7, patch: 3 },
	// the things that come first in a row, so the views show the kinds where they always stood; the
	// others follow in the things' order
	first: [ 'fern', 'banana', 'broadleaf' ],
};

// the things the bed holds, in their order along the rows
const LAID = PLACED.filter( ( thing ): thing is PlacedThing & { bed: ThingBed<ThingSite> } => thing.bed !== undefined );
const BED_THINGS = [ ...BED.first.flatMap( ( name ) => LAID.filter( ( thing ) => thing.name === name ) ), ...LAID.filter( ( { name } ) => ! BED.first.includes( name ) ) ];

/** The stand's things and the room each keeps (m, a crown's width), the widest first: see the
 * header. */
const STAND = BED_THINGS.flatMap( ( thing ) => thing.bed.spacing && thing.grow ? [ { thing, grow: thing.grow, room: thing.bed.spacing } ] : [] ).sort( ( a, b ) => b.room - a.room );
export const STAND_KINDS = STAND.map( ( { thing } ) => thing.name );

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
	/** the things' (things/Placed.ts), by their names: the single first, then the patch */
	things: ThingSites;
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
export function pickBed( data: WorldData, centroid: { x: number; z: number }, stand: { culms: readonly CulmSite[]; kinds: readonly string[] } | null = null ): PlantBed {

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
function standOver( bed: PlantBed, culms: readonly CulmSite[], kinds: readonly string[], top: ( x: number, z: number ) => number ): PlantBed {

	// (`kinds` in STAND's order: the widest first)
	const most = STAND[ 0 ].room;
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
	const things = new Map( BED_THINGS.map( ( { name } ): [ string, ThingSite[] ] => [ name, [ ...bed.things[ name ] ?? [] ] ] ) );
	for ( const { thing, grow, room } of STAND ) if ( kinds.includes( thing.name ) ) for ( const c of culms ) {

		const h = hash3i( Math.round( c.x * 100 ), Math.round( c.z * 100 ), 6113 );
		if ( kinds[ Math.min( kinds.length - 1, Math.floor( h * kinds.length ) ) ] !== thing.name ) continue;
		if ( ! clear( c.x, c.z, room ) ) continue;
		const ci = Math.floor( c.x / most ), cj = Math.floor( c.z / most );
		if ( ! cells.has( key( ci, cj ) ) ) cells.set( key( ci, cj ), [] );
		cells.get( key( ci, cj ) )!.push( { x: c.x, z: c.z, room } );
		const rng = mulberry32( ( h * 4294967296 ) >>> 0 );
		things.get( thing.name )!.push( sunk( thing, { x: c.x, y: top( c.x, c.z ), z: c.z, ...grow( rng ) } ) );

	}
	return {
		...bed, things: Object.fromEntries( things ), holds: () => true,
	};

}

// the bed's rows and slots about its centre
function layBed( x: number, z: number, centroid: { x: number; z: number }, top: ( x: number, z: number ) => number ): PlantBed {

	const { toward, across } = bedFrame( x, z, centroid );
	// the kind's slot in its row on the coast's side (+1) or behind (-1): the slots side by side along
	// the row, each as wide as its kind's, the row centred on the bed's centre
	const slots = [ { kind: 'default', row: 0, width: BED.default.width }, { kind: 'bamboo', row: 0, width: BED.bamboo.width }, ...BED_THINGS.map( ( { name, bed } ) => ( { kind: name, row: bed.row, width: bed.width } ) ) ];
	const slot = ( kind: string, side: number ) => {

		const own = slots.find( ( k ) => k.kind === kind )!, row = slots.filter( ( k ) => k.row === own.row );
		const u = row.slice( 0, row.indexOf( own ) ).reduce( ( sum, k ) => sum + k.width, own.width / 2 ) - row.reduce( ( sum, k ) => sum + k.width, 0 ) / 2;
		const v = side * BED.rows[ own.row ];
		return { x: x + across.x * u + toward.x * v, z: z + across.z * u + toward.z * v };

	};
	const site = ( px: number, pz: number ): PlantSite => ( { x: px, y: top( px, pz ), z: pz } );

	// the default plant: one, then a lattice in the patch's disc
	const one = slot( 'default', 1 ), field = slot( 'default', - 1 );
	const defaults: PlantSite[] = [ site( one.x, one.z ) ];
	const n = Math.floor( BED.default.patch / BED.default.spacing );
	for ( let j = - n; j <= n; j ++ ) for ( let i = - n; i <= n; i ++ ) {

		if ( Math.hypot( i, j ) * BED.default.spacing > BED.default.patch ) continue;
		defaults.push( site( field.x + i * BED.default.spacing, field.z + j * BED.default.spacing ) );

	}

	// the bamboo: one grove's culm, upright, then a grove's cells in the patch's disc, leaning out
	const stream = ( i: number, j: number ) => mulberry32( ( hash3i( i, j, 9203 ) * 4294967296 ) >>> 0 );
	const single = slot( 'bamboo', 1 ), grove = slot( 'bamboo', - 1 );
	const culms: CulmSite[] = [ growCulm( stream( 0, 0 ), single.x, single.z, 1, 0, top ) ];
	const cell = GROVES.cell, m = Math.ceil( BED.bamboo.patch / cell );
	for ( let j = - m; j < m; j ++ ) for ( let i = - m; i < m; i ++ ) {

		const rng = stream( i + 1000, j + 1000 );
		const px = grove.x + ( i + 0.167 + 0.667 * rng() ) * cell, pz = grove.z + ( j + 0.167 + 0.667 * rng() ) * cell;
		const ox = px - grove.x, oz = pz - grove.z;
		if ( Math.hypot( ox, oz ) > BED.bamboo.patch || rng() >= GROVES.dense ) continue;
		culms.push( growCulm( rng, px, pz, 1, Math.atan2( oz, ox ), top ) );

	}

	// the things, each in its slot
	const things = Object.fromEntries( BED_THINGS.map( ( thing ) => {

		const { name, bed } = thing;
		return [ name, bed.lay( { one: slot( name, 1 ), patch: slot( name, - 1 ), toward, seat: site, stream } ).map( ( p ) => sunk( thing, p ) ) ];

	} ) );

	const r2 = BED.clear * BED.clear;
	return {
		centre: site( x, z ), toward, across, radius: BED.radius, defaults, culms, things,
		holds: ( px, pz ) => ( px - x ) ** 2 + ( pz - z ) ** 2 <= r2,
	};

}
