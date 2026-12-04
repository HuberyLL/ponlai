// The stones in the sea round the island: where they lie and their shapes.
//
// The stones in the sea round the island: where they lie (placeStones) and their shapes
// (makeRockSDF). They stand on the sea's bed as solids of their own (Terrain.ts: the bed is sand,
// and what stands on it is a mesh), from cobbles half buried in the sand to stacks that stand out
// of the water. Runs in the mesh worker.
//
// Stones come in groups, each grown from one cell of a world-anchored grid, by class:
//   A  fallen blocks (6 m cells over the coast): blocks broken off the wall, heaped below its
//      fresh scars and the stretches of coast that shed blocks (Cliff.ts cliffEvents), each walked out from a coast point until its traced
//      outline clears the island's solid, so it rests against the cliff's underwater toe wherever
//      it runs (a few roll on down the talus), with up to three cobbles spalled from it;
//   B  near patches (7 m cells, 1.6 - 6.5 m out, none within 5.2 m of a higher-priority one):
//      debris patches on the shelf, a large main fragment, a few medium ones and gravel, up to three
//      times as likely off a fall;
//      (A and B lie off the sea cliffs alone, by the cliff's share of the coast, WorldShapes.ts
//      `cliffAt`: a grass bank has no wall to shed them, and a beach's shallows hold none)
//   C  the shallows' groups (12 m cells, from 7 m out): a main stone, a few medium ones and gravel,
//      where the terrain has a group of stones (Terrain.ts `rocks`): more off the rock coast, none
//      in a beach's surf, none below the shallows;
//   D  single stones (9 m cells, from 7 m out, none within 1.4 major axes of a group of C): single
//      fragments in the same places, fewer.
// Other stones keep a wider berth of the island than the fallen blocks. A stone is as tall as its
// size and thickness make it, so one in shallow water stands out of the sea; and the main stone of
// some of the groups of B and C is a stack (P_STACK), a large block that stands where it broke,
// tall enough to stand out of the sea where the water is shallow enough for its size (STACK).
//
// A cell holds at most one group. Its candidate point and its acceptance draw from the cell's own
// random stream (`mulberry32( hash3i( class, ci, cj ) )`, mixed), each fallen-block try and each
// stone of a patch from its own (`stream`, from its group and its index there), and a stone's seed
// (its shape and tint) is a hash of its group and its index there, so nothing depends on a running
// count, a cap or what was placed elsewhere, and a try that the land changes re-rolls no other.
// Each group builds its own list against the land, the floor and the island alone, in sequence,
// each stone tested against the stones before it (a fallen-block cell tries points all over it, as
// the running stream packed blocks along the toe). Between groups a stone yields only to a larger
// one it overlaps (of two the same size, the one of an earlier class, then of a higher group hash),
// judged against the other groups' own lists. Own lists never read other groups, so a drop cannot
// cascade, and a group reads nothing beyond its reach but its probes, so every chain behind a stone
// is bounded: the stones in a box depend only on the land, floor and island within STONES_READ
// (19.5 m) of it, by construction (the derivation is at STONES_READ), and a chunk builds its own
// stones alone, inside its window (Chunks.ts).
//
// Judging the outranking on what each try or stone makes alone rather than on the other groups'
// lists dropped 32 % of the fallen blocks and 23 % of the near patches' stones: a cell's tries
// that its own list turns down still outranked. Bounding the fallen-block cells' reach (3.5 m,
// which trims almost no block) bounds their lists instead.
//
// This replaced 2 m fallen-block cells of one block each and priority by class: neighbouring blocks
// then dropped each other as a thinning does, packing about two thirds as densely as the running
// stream, and the patches' main fragments fell under the blocks with no retry, so the large stones
// were lost. Dropped stones are still never retried.
//
// Large blocks heap only below the stretches that shed them (cliffEvents), and elsewhere the shelf is mostly clear: an even
// scatter round the whole coast (the running stream's 255 stones per 100 m, large ones as close
// together as at random, none of the coast without them) read as stones sprinkled on. The shares
// below give about 145 per 100 m, the large stones within 12 m of the coast clustered (Clark-Evans
// 0.8 - 0.9 on seeds 1 - 3 of a large land) and up to a fifth of the coast without one;
// tools/island/verify-world-stats.mjs keeps each class's stones per metre of coast, and the large stones
// near the coast, within a fifth of those counts.

import { noise3, hash3i, mulberry32, smoothstep, type Rng, type Bounds } from '../../render/data.ts';
import { cliffAt, groundAt, LAND_REACH, type Footprint, type HeightFn } from './WorldShapes.ts';
import { terrainSample } from './Terrain.ts';
import type { SDF, Rock } from './types.ts';
import { cliffEvents, JOINTS } from './Cliff.ts';

// ------------------------------------------------------------------ classes

const A = 0, B = 1, C = 2, D = 3;

// A patch's major half axis (m) from a uniform draw u: near patches 2.5 - 5.3, outer 3.0 - 5.8.
const majorAxis = ( outer: boolean, u: number ) => ( outer ? 3.0 : 2.5 ) + u * 2.8;

interface StoneClass {
	// the cell's side (m) and the share of it the candidate point may take, about its centre
	cell: number; jitter: number;
	// the farthest a group's stone lies from its cell (m), enforced as the group builds
	reach: number;
}

// Fallen blocks are tried all over their cell and walked out from it: their reach bounds the chain
// behind a stone (STONES_READ), and trims under 1 % of the blocks (on seeds 1 - 6 over lands of
// several sizes the farthest beyond the cell were 5.0 m). A patch's stones lie within its ellipse, at most 1.025
// times its major half axis from its point, which a near patch keeps 1.05 m inside its cell.
const CLASSES: StoneClass[] = [
	{ cell: 6, jitter: 1, reach: 3.5 },
	{ cell: 7, jitter: 0.7, reach: 4.5 },
	{ cell: 12, jitter: 1, reach: 6 },
	{ cell: 9, jitter: 1, reach: 0 },
];

/** Each class's cell side and reach (m), fallen blocks to isolated stones, for the checks. */
export const CELL = CLASSES.map( ( c ) => c.cell ), REACH = CLASSES.map( ( c ) => c.reach );

// A stone's extent is at most EXTENT times its size (`rockExtent`: 0.94 times its longest axis),
// so two stones farther apart than OVERLAP never overlap (the largest are 2.35 m).
const EXTENT = 0.94 * 1.30, OVERLAP = 6;

// the largest fallen block (m)
const BLOCK_MAX = 1.7;

/**
 * How far beyond a box (m, along x or z) the window's land, floor and island can change the stones
 * placed in it, by construction. A stone is decided by its group's own list and by the other
 * groups' lists that hold a larger stone overlapping it (`outranked`). A list depends on every
 * stone its group tries, and a group reads nothing beyond its reach (`within`, tested before any
 * read) but the probes round each spot it tries: a fallen block's outline, 1.45 times its size; a
 * patch stone's ring of island probes, 1.15 times its extent and 0.1 m (the floor under a stone lies
 * within those). So the longest chain runs from the stone to a fallen block overlapping it (no
 * smaller than the stone, so at most twice a block's extent away), across that block's cell and
 * twice its reach, to the outline of a block tried at the far side: 19.5 m.
 * Shorter: a patch's list behind a patch stone overlapping the stone, at most 5.6 + 13.7 m (its
 * point 1.025 major axes from it, the patch's spots as far again and their probes); a stone's own
 * list, 15.5 (fallen blocks), 12.6 (near patches), 13.7 (outer), 8.1 (isolated: the outer patches'
 * points round it). The chunks place the stones round them with it (Chunks.ts), inside their window.
 */
export const STONES_READ = 2 * 0.98 * EXTENT * BLOCK_MAX + CLASSES[ A ].cell + 2 * CLASSES[ A ].reach + 1.45 * BLOCK_MAX;

// Fallen blocks: a 6 m cell near the coast tries BLOCK_TRIES points in it, each taking a block
// where its draw falls below the wall's shed there times K_A and the block clears the group's own
// list; the tries saturate the list below a fall. The other classes: the share of cells that take a
// group (a near patch's scaled by the fall at its coast point). A near patch draws 19 - 24 stones,
// the running stream's 14 - 19 and what the blocks overlapping it drop: patches beside the toe keep
// about half, those farther out nearly all.
const BLOCK_TRIES = 24, K_A = 2, P_NEAR = 0.35, P_OUTER = 0.7, P_ISOLATED = 0.5;
// the shallows' groups and the single stones keep this far off the coast (m)
const OFF_COAST = 7;
// The share of the groups whose main stone is a stack (near patches, the shallows' groups), and
// the tallest a stack is for its size.
const P_STACK = [ 0.3, 0.4 ] as const, STACK = 2.3;

// ------------------------------------------------------------------ stone shapes

// A stone is a piece of the island's rock, so it breaks as the cliff does (Cliff.ts): along two
// sets of steep joints and along the bedding's partings. Its body is a stack of beds, each a prism
// whose sides lie on the joints (the two sets, and the corners broken off between them) and whose
// top and bottom lie on a parting. Going up, a bed steps back on some sides or juts a little on
// one, the top bed often covers only part of the bed below, and a large stone may be split by an
// open joint: it reads by its steps, ledges and clefts, never as a rounded lump (a soft maximum of
// some twenty planes all round, which this replaced, came out as a faceted ball). A fallen block
// lies tilted, its beds with it; a large, thick stone stands as it broke, its beds near level and
// its joints the cliff's own (`standing`). A standing stone narrows going up, as a stack the sea
// has cut does: every bed stands a little inside the bed below, and on the side the weather takes
// (`weather`) the beds step back far more, a stair of ledges against the steep face opposite, so
// it never stands as a box. Above the water the breaks stay sharp; at the waterline and under it
// they are rounded (`WAVES`), as the cliff's are.
//
// The stone keeps to a frame scaled by its size and height: its body lies between -BOTTOM and
// about TOP + 0.45 of its height about its centre (the tilt lifts a corner by at most 0.45), and
// within about its `rockExtent` in plan, which is what the placement and the bounds rely on.
const TOP = 0.88, BOTTOM = 0.72;
// a stone this large (m) and this thick for its size stands as it broke
const STAND = { size: 1.0, ratio: 0.62 } as const;
// the heights (m above the sea) over which a break goes from rounded to sharp
const WAVES = [ - 0.4, 0.15 ] as const;
// the azimuth the rock's beds dip toward (rad, from +x toward +z), the same all over the world
const DIP = JOINTS.azimuth + 0.9;

function rockAxes( seed: number, thickness: number ): [ number, number ] {

	const slab = thickness < 0.40;
	return [ 1.03 + hash3i( seed, 13, 41 ) * 0.27,
		( slab ? 0.46 : 0.66 ) + hash3i( seed, 29, 83 ) * ( slab ? 0.29 : 0.32 ) ];

}

// Directional extent admits small companions along an elongated slab's narrow side. A single
// large exclusion circle around every stone would sterilise the interiors of the debris patches.
export function rockExtent( r: Rock, ux: number, uz: number ): number {

	const [ ax, az ] = rockAxes( r.seed, r.sy / r.s );
	const c = Math.cos( r.rot ), s = Math.sin( r.rot );
	const dx = ( c * ux + s * uz ) / ( r.s * ax ), dz = ( - s * ux + c * uz ) / ( r.s * az );
	return 0.94 / Math.hypot( dx, dz );

}

// Eight horizontal directions for footprint and clearance probes around a stone.
const RING = Array.from( { length: 8 }, ( _, i ) => [ Math.cos( i * Math.PI / 4 ), Math.sin( i * Math.PI / 4 ) ] );

// Points on a stone's surface, relative to its centre, as ( dx, height / sy, dz ): rays at most
// 0.25 m apart round its widest outline at seven heights, each found by bisection along a
// horizontal ray of its own SDF. The stone's SDF is scaled to its height, so the points depend
// only on its seed, size, orientation and slab or block proportions, not on where it lies.
function rockOutline( r: Rock ): number[] {

	const sdf = makeRockSDF( r, true );
	const points: number[] = [];
	const n = Math.max( 16, Math.ceil( Math.PI * 2 * r.s * 1.3 / 0.25 / 4 ) * 4 );
	for ( const qy of [ - 0.71, - 0.6, - 0.35, - 0.05, 0.3, 0.6, 0.85 ] ) {

		const y = r.y + qy * r.sy;
		if ( sdf( r.x, y, r.z ) >= 0 ) continue;
		for ( let k = 0; k < n; k ++ ) {

			const ux = Math.cos( k * Math.PI * 2 / n ), uz = Math.sin( k * Math.PI * 2 / n );
			let lo = 0, hi = r.s * 1.45;
			for ( let i = 0; i < 7; i ++ ) {

				const mid = ( lo + hi ) * 0.5;
				if ( sdf( r.x + ux * mid, y, r.z + uz * mid ) < 0 ) lo = mid; else hi = mid;

			}
			points.push( ux * hi, qy, uz * hi );

		}

	}
	return points;

}

// A stone's beds: each a convex piece, its planes as ( nx, ny, nz, offset ) in metres in the
// bedding's frame (four numbers a plane), and the rotation into that frame from the stone's own.
interface RockShape { pieces: Float64Array[]; tilt: number[]; most: number }

function rockShape( r: Rock ): RockShape {

	const rng = mulberry32( r.seed * 7919 + 13 );
	const ratio = r.sy / r.s;
	const [ ax, az ] = rockAxes( r.seed, ratio );
	const X = r.s * ax, Y = r.sy, Z = r.s * az;
	const standing = r.s >= STAND.size && ratio >= STAND.ratio;

	// The beds' dip: a turn by `a` about a level axis. A standing stone keeps the rock's own dip, a
	// few degrees toward one side of the world (DIP), so the ledges of every stack slope one way; a
	// fallen one's beds dip any way, by no more than lifts its highest corner 0.45 of its height.
	const a = standing ? 0.05 + rng() * 0.09 : Math.min( 0.04 + rng() * 0.2, 0.35 * ratio );
	const t = standing ? DIP - r.rot + ( rng() - 0.5 ) * 0.5 : rng() * Math.PI * 2;
	const ux = Math.cos( t ), uz = Math.sin( t ), ca = Math.cos( a ), sa = Math.sin( a ), va = 1 - ca;
	const tilt = [
		ca + ux * ux * va, - uz * sa, ux * uz * va,
		uz * sa, ca, - ux * sa,
		ux * uz * va, ux * sa, ca + uz * uz * va,
	];

	// a plane given in the stone's scaled frame, in metres
	const plane = ( out: number[], nx: number, ny: number, nz: number, o: number ) => {

		const mx = nx / X, my = ny / Y, mz = nz / Z, l = Math.hypot( mx, my, mz );
		out.push( mx / l, my / l, mz / l, o / l );

	};

	// The sides: the two joint sets' four faces, and the four corners broken off between them. Each
	// has its azimuth, its offset and its batter (how far it leans in going up; a joint face may
	// overhang a little). Unequal offsets and corners keep the plan off a rectangle.
	const first = ( rng() - 0.5 ) * 0.24, second = first + JOINTS.between + ( rng() - 0.5 ) * 0.24;
	const joints = [ first, second, first + Math.PI + ( rng() - 0.5 ) * 0.3, second + Math.PI + ( rng() - 0.5 ) * 0.3 ];
	const azimuth: number[] = [], offset: number[] = [], batter: number[] = [];
	for ( let i = 0; i < 4; i ++ ) {

		const next = i < 3 ? joints[ i + 1 ] : joints[ 0 ] + Math.PI * 2;
		azimuth.push( joints[ i ], joints[ i ] + ( next - joints[ i ] ) * ( 0.3 + rng() * 0.4 ) );
		// (a standing stone's corners are broken off deeper and its faces lean in, off a prism)
		offset.push( ( standing ? 0.42 : 0.5 ) + rng() * ( standing ? 0.46 : 0.38 ), ( standing ? 0.5 : 0.72 ) + rng() * ( standing ? 0.24 : 0.27 ) );
		batter.push( standing ? 0.18 + rng() * 0.3 : - 0.08 + rng() * 0.36, ( standing ? 0.2 : 0 ) + rng() * ( standing ? 0.32 : 0.4 ) );

	}
	// One or two broken shoulders: a face that slopes down from the top across several beds.
	const shoulders: number[] = [];
	for ( let i = rng() < 0.5 ? 1 : 2; i > 0; i -- ) {

		const az = rng() * Math.PI * 2, ny = 0.45 + rng() * 0.3, c = Math.sqrt( 1 - ny * ny );
		shoulders.push( Math.cos( az ) * c, ny, Math.sin( az ) * c, 0.78 + rng() * 0.27 );

	}

	// The beds: partings some 0.2 to 0.6 m apart, unevenly; a cobble is one bed.
	const height = ( TOP + BOTTOM ) * Y;
	const beds = r.s < 0.45 ? 1 : Math.max( 1, Math.min( 7, Math.round( height / ( 0.22 + rng() * 0.38 ) ) ) );
	const parting = [ - BOTTOM - 0.5 ];
	{

		const weight: number[] = [];
		let sum = 0;
		for ( let j = 0; j < beds; j ++ ) sum += weight[ j ] = 0.5 + rng();
		let y = - BOTTOM;
		for ( let j = 0; j < beds; j ++ ) parting.push( y += weight[ j ] / sum * ( TOP + BOTTOM ) );

	}

	// An open joint through the upper beds of a large stone, along the second set.
	const cleft = r.s > 1.1 && rng() < 0.4;
	const cleftFrom = Math.floor( beds / 2 ), cleftAt = ( rng() - 0.5 ) * 0.5, cleftGap = 0.05 + rng() * 0.06;

	// the side of a standing stone the weather takes: the beds step back most on it and its two
	// neighbours
	const weather = standing ? Math.floor( rng() * 8 ) : - 1;

	const pieces: Float64Array[] = [];
	const inset = new Float64Array( 8 );
	// where the upper beds have broken off along a joint: every bed above keeps the break
	const breaks: number[] = [];
	let most = 0;
	for ( let j = 0; j < beds; j ++ ) {

		// going up, a side steps back, or juts a little where a harder bed holds; a soft bed is
		// worn back all round, which leaves a line under the bed above it
		if ( j > 0 ) for ( let i = 0; i < 8; i ++ ) {

			const u = rng(), step = 0.03 + rng() * 0.12;
			if ( u < 0.35 ) inset[ i ] = Math.min( 0.4, inset[ i ] + step );
			else if ( u < 0.45 ) inset[ i ] = Math.max( - 0.05, inset[ i ] - 0.05 );
			if ( standing ) {

				const away = Math.min( ( i - weather + 8 ) % 8, ( weather - i + 8 ) % 8 );
				inset[ i ] = Math.min( 0.62, inset[ i ] + ( away <= 1 ? 0.05 + rng() * 0.11 : 0.012 + rng() * 0.035 ) );

			}

		}
		const soft = j > 0 && j < beds - 1 && rng() < 0.25 ? 0.03 + rng() * 0.04 : 0;
		// one of the top two beds' breaks: a joint face across the stone that leaves over half of it
		if ( j > 0 && j >= beds - 2 && rng() < 0.55 ) {

			const side = Math.floor( rng() * 4 ) * 2;
			breaks.push( Math.cos( azimuth[ side ] ), 0, Math.sin( azimuth[ side ] ), rng() * 0.45 );

		}
		const planes: number[] = [];
		for ( let i = 0; i < 8; i ++ ) {

			const b = batter[ i ], c = Math.sqrt( 1 - b * b );
			plane( planes, Math.cos( azimuth[ i ] ) * c, b, Math.sin( azimuth[ i ] ) * c, offset[ i ] * ( 1 - inset[ i ] - soft ) );

		}
		// its top on a parting, its bottom just under the parting below, so the beds overlap inside
		// the stone
		plane( planes, 0, 1, 0, parting[ j + 1 ] );
		plane( planes, 0, - 1, 0, - parting[ j ] + 0.04 );
		for ( let i = 0; i < shoulders.length; i += 4 ) plane( planes, shoulders[ i ], shoulders[ i + 1 ], shoulders[ i + 2 ], shoulders[ i + 3 ] );
		for ( let i = 0; i < breaks.length; i += 4 ) plane( planes, breaks[ i ], breaks[ i + 1 ], breaks[ i + 2 ], breaks[ i + 3 ] );
		if ( cleft && j >= cleftFrom ) {

			const nx = Math.cos( azimuth[ 2 ] ), nz = Math.sin( azimuth[ 2 ] );
			const other = planes.slice();
			plane( planes, nx, 0, nz, cleftAt - cleftGap );
			plane( other, - nx, 0, - nz, - cleftAt - cleftGap );
			pieces.push( new Float64Array( other ) );

		}
		pieces.push( new Float64Array( planes ) );
		most = Math.max( most, planes.length / 4 );

	}
	return { pieces, tilt, most };

}

/** The stone's solid. Its breaks are sharp above the waves and rounded under them; `worn` rounds
 * them all, which makes the shape the same wherever the stone lies (the placement's outline). */
export function makeRockSDF( r: Rock, worn = false ): SDF {

	const c = Math.cos( r.rot ), s = Math.sin( r.rot );
	const [ ax, az ] = rockAxes( r.seed, r.sy / r.s );
	const X = r.s * ax, Y = r.sy, Z = r.s * az;
	const { pieces, tilt, most } = rockShape( r );
	const k = Math.min( r.s, r.sy );
	// The rounding of a break (m): a cobble is worn round, a block's edges only blunted; above the
	// waves a break keeps a few centimetres at most.
	const small = 1 - smoothstep( 0.4, 1.0, r.s );
	const wet = Math.min( 0.1, k * ( 0.05 + 0.15 * small ) ), dry = Math.min( 0.02, wet * 0.3 );
	const hard = new Float64Array( pieces.length ), vals = new Float64Array( most );
	const rockSDF: SDF = ( x, y, z ) => {

		const wx = x - r.x, wz = z - r.z, ly = y - r.y;
		const lx = c * wx + s * wz, lz = - s * wx + c * wz;
		const qx = lx / X, qy = ly / Y, qz = lz / Z;
		const rad = Math.sqrt( qx * qx + qy * qy + qz * qz );
		if ( rad > 2.2 ) return ( rad - 1.9 ) * k;
		const bx = tilt[ 0 ] * lx + tilt[ 1 ] * ly + tilt[ 2 ] * lz, by = tilt[ 3 ] * lx + tilt[ 4 ] * ly + tilt[ 5 ] * lz, bz = tilt[ 6 ] * lx + tilt[ 7 ] * ly + tilt[ 8 ] * lz;
		const bevel = worn ? wet : wet + ( dry - wet ) * smoothstep( WAVES[ 0 ], WAVES[ 1 ], y );
		// each bed's nearest face first: only the beds near the nearest one can matter
		let near = 1e9;
		for ( let p = 0; p < pieces.length; p ++ ) {

			const P = pieces[ p ];
			let m = - 1e9;
			for ( let i = 0; i < P.length; i += 4 ) m = Math.max( m, bx * P[ i ] + by * P[ i + 1 ] + bz * P[ i + 2 ] - P[ i + 3 ] );
			hard[ p ] = m;
			if ( m < near ) near = m;

		}
		// The beds join by a plain minimum (their steps and clefts stay sharp creases); a bed's own
		// faces by a soft maximum (log-sum-exp), which rounds its edges by about `bevel`.
		let d = 1e9;
		for ( let p = 0; p < pieces.length; p ++ ) {

			if ( hard[ p ] > near + 4 * bevel ) continue;
			const P = pieces[ p ], n = P.length / 4, m = hard[ p ];
			for ( let i = 0; i < n; i ++ ) vals[ i ] = bx * P[ i * 4 ] + by * P[ i * 4 + 1 ] + bz * P[ i * 4 + 2 ] - P[ i * 4 + 3 ];
			let sum = 0;
			for ( let i = 0; i < n; i ++ ) sum += Math.exp( ( vals[ i ] - m ) / bevel );
			d = Math.min( d, m + bevel * Math.log( sum ) );

		}
		// the stone's foot is level whatever its tilt: it lies under the floor
		d = Math.max( d, - BOTTOM * Y - ly );
		return d + noise3( qx * 1.8 + r.seed * 1.37, qy * 1.6, qz * 1.8 ) * 0.012 * k;

	};

	rockSDF.tint = ( x, y, z ) => Math.min( 1, Math.max( 0, ( r.seed * 0.618034 ) % 1 + noise3( x * 0.5, y * 0.4, z * 0.5 ) * 0.06 ) );
	return rockSDF;

}

// ------------------------------------------------------------------ groups

// One cell's group: its candidate point and, for patches, the patch's form.
interface Group {
	cls: number; ci: number; cj: number;
	// the group's hash: its priority within the class, and (as an integer) its identity
	priority: number; key: number;
	// its candidate point (a fallen-block cell's centre)
	x: number; z: number;
	// a patch's orientation, half axes (m) and stone count
	rot: number; major: number; minor: number; count: number;
	// the stones it would place on its own, built on first use
	stones?: Rock[];
}

// MurmurHash3's finaliser: a cell's hash is mixed again before it seeds a stream, as the meadow's
// anchor streams are (Anchors.ts), so a rare gate drawn from it keeps its expected rate.
function mix32( h: number ): number {

	h = Math.imul( h ^ h >>> 16, 0x85ebca6b );
	h = Math.imul( h ^ h >>> 13, 0xc2b2ae35 );
	return ( h ^ h >>> 16 ) >>> 0;

}

// The random stream of a group's try (fallen blocks) or stone (patches, isolated stones), from the
// group and its index there: what one try draws, or how many draws its land tests took, never moves
// another's.
const stream = ( g: Group, k: number ): Rng => mulberry32( mix32( hash3i( g.key, k, 7307 ) * 4294967296 | 0 ) );

// A stone's seed from its group and its index there (a fallen-block try t's block 4 t, its cobbles
// 4 t + 1 .. 3; a patch's k-th stone k): positive, below 2^30.
const stoneSeed = ( g: Group, k: number ) => 1 + Math.floor( hash3i( g.key, k, 6007 ) * 0x3ffffffe );

const grow = ( b: Bounds, m: number ): Bounds => ( { x0: b.x0 - m, z0: b.z0 - m, x1: b.x1 + m, z1: b.z1 + m } );

/**
 * The stones whose centre lies in the half-open box `own` (by default every stone of the land),
 * seated on the rendered floor `floor` (Bathymetry's `floorAt`) clear of the island's solid. The
 * result depends on the land, floor and island within STONES_READ of the box alone; stones come in
 * class order, then their cells' ( j, i ) order, then their order in their group. `cells`, if
 * given, receives each stone's class (0 fallen block .. 3 isolated stone) and its group's cell
 * ( ci, cj ), for the checks.
 */
export function placeStones( fp: Footprint, floor: HeightFn, island: SDF, own: Bounds = grow( fp.bounds, LAND_REACH + 8 ), cells?: number[] ): Rock[] {

	const dist = ( x: number, z: number ) => fp.dist( x, z );
	const ground = terrainSample();
	// the seaward normal of the footprint's distance field
	const normal = ( x: number, z: number ): [ number, number ] => {

		const e = 0.2;
		const nx = dist( x + e, z ) - dist( x - e, z ), nz = dist( x, z + e ) - dist( x, z - e );
		const l = Math.hypot( nx, nz );
		return l < 1e-6 ? [ 0, 0 ] : [ nx / l, nz / l ];

	};
	// How much the wall sheds above a point at its foot: under its recent scars, and along the
	// stretches where the coast sheds blocks (cliffEvents), where the coast is a cliff (a grass
	// bank has no wall to shed them).
	const shed = ( x: number, z: number ) => cliffAt( fp, x, z ) * Math.max( island.shed?.( x, z ) ?? 0,
		smoothstep( 0.45, 0.85, cliffEvents( x, z ) ) * 0.9 );
	// Whether a point lies within its group's reach of the group's cell. Every stone a group tries,
	// kept or not, is tested first, so a group reads nothing beyond its reach and its probes.
	const within = ( g: Group, x: number, z: number ): boolean => {

		const { cell, reach } = CLASSES[ g.cls ];
		const ox = Math.max( g.ci * cell - x, 0, x - g.ci * cell - cell ), oz = Math.max( g.cj * cell - z, 0, z - g.cj * cell - cell );
		return ox * ox + oz * oz <= reach * reach;

	};

	// ---- stones, as today's placement builds and tests them

	// Builds a stone seated on the floor; `top` (m above the sea) makes it a stack.
	const build = ( seed: number, x: number, z: number, size: number, thickness: number, rot: number, variation: number, top?: number ): Rock => {

		const cr = Math.cos( rot ), sr = Math.sin( rot );
		// Seat the stone on the lowest floor under its body. On the cliff-foot talus the centre
		// alone left the downhill edge hanging above the slope; the uphill side is buried instead,
		// as a fallen block settles into scree.
		const lowest = ( ratio: number ) => {

			const [ ax, az ] = rockAxes( seed, ratio );
			let h = floor( x, z );
			for ( const reach of [ 0.45, 0.75 ] ) for ( const [ ux, uz ] of RING ) {

				const lx = ux * size * ax * reach, lz = uz * size * az * reach;
				h = Math.min( h, floor( x + cr * lx - sr * lz, z + sr * lx + cr * lz ) );

			}
			return h;

		};
		const slab = thickness < 0.40;
		const burial = slab ? 0.08 + variation * 0.28 : 0.12 + variation * 0.28;
		// Larger fragments show most of their natural mass above the sediment; gravel remains
		// partly blanketed. Their buried lower faces still give each body a real floor contact.
		const lift = size > 0.9 ? 0.18 + variation * 0.14
			: size > 0.5 && hash3i( seed, 71, 19 ) < 0.65 ? 0.12 + variation * 0.14 : - burial;
		// A stone is as tall as its size and thickness make it, whatever the water over it: one in
		// shallow water stands out of the sea. A stack is as tall as takes its top to `top`, up to
		// STACK times its size.
		const h = lowest( thickness );
		const sy = top === undefined ? size * thickness : Math.min( STACK * size, Math.max( size * thickness, ( top - h ) / ( TOP + lift ) ) );
		return { x, z, s: size, sy, y: h + sy * lift, floor: h, rot, seed };

	};
	// Most stones keep clear of the island through a ring of probes just beyond their bounding
	// ellipse at base, middle and crown: cheap, and generous enough for any stone.
	const wideOfIsland = ( r: Rock ): boolean => {

		for ( const [ ux, uz ] of RING ) {

			const reach = rockExtent( r, ux, uz ) * 1.15 + 0.1;
			for ( const y of [ r.floor, r.y, r.y + r.sy * 0.9 ] )
				if ( island( r.x + ux * reach, y, r.z + uz * reach ) < 0.06 ) return false;

		}
		return true;

	};
	// Stones walked to the cliff's underwater toe come closer: a few centimetres between the
	// stone's real outline (not its bounding ellipse, which held blocks a body's width off the
	// wall) and the island's solid, so they rest right against the toe wherever it runs.
	let outlineKey = '', outline: number[] = [];
	const touchesIsland = ( r: Rock ): boolean => {

		// The island's field is no true distance where the cliff relief is displaced (locally up
		// to about 3.3 times as steep), so the quick test for a stone well clear of it allows
		// for that; anything nearer is traced.
		const bound = ( r.s * 1.45 + 0.05 ) * 3.5;
		if ( island( r.x, r.floor, r.z ) > bound && island( r.x, r.y, r.z ) > bound
			&& island( r.x, r.y + r.sy, r.z ) > bound ) return false;
		// The walk tries one stone at many spots; its outline is traced once and kept.
		const key = `${r.seed} ${r.s} ${r.sy} ${r.rot}`;
		if ( key !== outlineKey ) {

			outlineKey = key;
			outline = rockOutline( r );

		}
		for ( let i = 0; i < outline.length; i += 3 )
			if ( island( r.x + outline[ i ], r.y + outline[ i + 1 ] * r.sy, r.z + outline[ i + 2 ] ) < 0.05 ) return true;
		return false;

	};
	const overlaps = ( r: Rock, other: Rock ): boolean => {

		const dx = other.x - r.x, dz = other.z - r.z, distance = Math.hypot( dx, dz );
		if ( distance === 0 ) return true;
		if ( distance > ( other.s + r.s ) * 2 ) return false;
		const ux = dx / distance, uz = dz / distance;
		return distance < ( rockExtent( r, ux, uz ) + rockExtent( other, ux, uz ) ) * 0.98;

	};
	const clearOf = ( list: Rock[], r: Rock ) => ! list.some( ( other ) => overlaps( r, other ) );
	// Adds a stone to a group's list where the floor, the island and the list leave it room.
	const place = ( g: Group, list: Rock[], seed: number, x: number, z: number, size: number, thickness: number, rot: number, rng: Rng, top?: number ): boolean => {

		if ( ! within( g, x, z ) ) return false;
		// (a group's stones lie within its ellipse, a few metres past the group's centre)
		const d = dist( x, z );
		if ( d < Math.max( 0.36, size * 0.32 ) ) return false;
		const r = build( seed, x, z, size, thickness, rot, rng(), top );
		if ( ! clearOf( list, r ) || ( d < 6 && ! wideOfIsland( r ) ) ) return false;
		list.push( r );
		return true;

	};
	// Walks out from a coast point to the first spot where the stone clears the island's solid:
	// the foot of the wall's underwater toe, wherever the cliff and its batter run. Spots beyond the
	// group's reach count as blocked, unread.
	const atToe = ( g: Group, seed: number, cx: number, cz: number, nx: number, nz: number, size: number, thickness: number, rot: number, variation: number ): Rock | null => {

		const at = ( t: number ) => {

			const x = cx + nx * t, z = cz + nz * t;
			if ( ! within( g, x, z ) ) return null;
			const r = build( seed, x, z, size, thickness, rot, variation );
			return touchesIsland( r ) ? null : r;

		};
		// coarse steps out, then halve the last one back towards the wall
		const start = Math.max( 0.36, size * 0.32 );
		let hi = start, rock = at( hi );
		while ( ! rock && hi < 5.75 ) rock = at( hi += 0.25 );
		if ( ! rock ) return null;
		let lo = Math.max( start, hi - 0.25 );
		for ( let i = 0; i < 3 && hi > lo; i ++ ) {

			const mid = ( lo + hi ) * 0.5, r = at( mid );
			if ( r ) {

				hi = mid;
				rock = r;

			} else lo = mid;

		}
		return rock;

	};

	// ---- each class's own list

	// A fallen-block try: a block broken off the wall at a coast point d metres in from the try's
	// point ( x, z ), resting against the toe or rolled on down the talus, kept where it clears the
	// group's list, and cobbles spalled from it, half lodged against the toe beside it, the rest
	// scattered mostly on its seaward side. Every draw is the try's own.
	const fall = ( g: Group, t: number, list: Rock[] ) => {

		const rng = stream( g, t ), { cell } = CLASSES[ A ];
		const x = ( g.ci + rng() ) * cell, z = ( g.cj + rng() ) * cell, u = rng(), d = dist( x, z );
		if ( d < 0 || d > 3 || u >= shed( x, z ) * K_A ) return;
		const [ nx, nz ] = normal( x, z );
		if ( nx === 0 && nz === 0 ) return;
		const size = 0.6 + Math.pow( rng(), 1.3 ) * ( BLOCK_MAX - 0.6 );
		const thickness = rng() < 0.2 ? 0.30 + rng() * 0.09 : 0.58 + rng() * 0.30;
		// long axes lie roughly along the wall they fell from, with some tumbled
		const rot = rng() < 0.7 ? Math.atan2( - nx, nz ) + ( rng() - 0.5 ) * 1.0 : rng() * Math.PI;
		// Most blocks come to rest against the toe; a few roll on down the talus.
		let roll = Math.pow( rng(), 2.5 ) * 2.5;
		const variation = rng(), seed = stoneSeed( g, 4 * t );
		let block = atToe( g, seed, x - nx * d, z - nz * d, nx, nz, size, thickness, rot, variation );
		if ( ! block ) return;
		if ( roll > 0.05 ) {

			// The roll stops at the group's reach: the reach is convex, so the block leaves it once.
			if ( ! within( g, block.x + nx * roll, block.z + nz * roll ) ) {

				let lo = 0, hi = roll;
				for ( let i = 0; i < 8; i ++ ) {

					const mid = ( lo + hi ) * 0.5;
					if ( within( g, block.x + nx * mid, block.z + nz * mid ) ) lo = mid; else hi = mid;

				}
				roll = lo;

			}
			if ( roll > 0.05 ) block = build( seed, block.x + nx * roll, block.z + nz * roll, size, thickness, rot, variation );

		}
		if ( ! block || dist( block.x, block.z ) > 6 || touchesIsland( block ) || ! clearOf( list, block ) ) return;
		list.push( block );
		const { x: bx, z: bz } = block, [ bnx, bnz ] = normal( bx, bz ), bd = dist( bx, bz );
		for ( let k = 0; k < 3; k ++ ) {

			const size = 0.16 + Math.pow( rng(), 1.5 ) * 0.38, thickness = 0.38 + rng() * 0.40, rot = rng() * Math.PI;
			const seed = stoneSeed( g, 4 * t + 1 + k );
			if ( rng() < 0.5 ) {

				const along = ( rng() - 0.5 ) * 5;
				const rock = atToe( g, seed, bx - bnx * bd - bnz * along, bz - bnz * bd + bnx * along, bnx, bnz, size, thickness, rot, rng() );
				if ( rock && clearOf( list, rock ) ) list.push( rock );
				continue;

			}
			const a = rng() * Math.PI * 2, rr = 0.8 + rng() * 2.2;
			const x = bx + Math.cos( a ) * rr, z = bz + Math.sin( a ) * rr;
			if ( ! within( g, x, z ) || dist( x, z ) < bd - 0.4 ) continue;
			place( g, list, seed, x, z, size, thickness, rot, rng );

		}

	};
	// A cell's fallen blocks, its tries in sequence at points all over it: each lands where the wall
	// sheds and clears the blocks and cobbles before it, as a running stream packs them along the
	// toe.
	const fallenBlocks = ( g: Group, list: Rock[] ) => {

		for ( let t = 0; t < BLOCK_TRIES; t ++ ) fall( g, t, list );

	};

	// Patchy hard bottom beside sandy sediment is inspired by USGS coastal seafloor observations:
	// https://pubs.usgs.gov/sir/2019/5073/ . This is an art-directed distribution, not sediment
	// physics. A patch is a large main fragment, a few medium ones and gravel, the gravel mostly in
	// one-sided child patches. Each stone tries spots from its own stream until one leaves it room.
	const patch = ( g: Group, list: Rock[] ) => {

		const outer = g.cls === C, mediums = outer ? 3 : 5;
		const stack = hash3i( g.key, 53, 211 ) < P_STACK[ outer ? 1 : 0 ];
		const c = Math.cos( g.rot ), s = Math.sin( g.rot );
		const side = hash3i( g.key, 331, 7 ) < 0.5 ? - 1 : 1;
		const child = [
			[ side * g.major * 0.68, g.minor * ( hash3i( g.key, 11, 83 ) - 0.5 ) * 0.60 ],
			[ side * g.major * 0.42, g.minor * ( hash3i( g.key, 59, 113 ) < 0.5 ? - 0.58 : 0.58 ) ],
		];
		// the patch's 90 tries a stone, spent by its stones in turn
		let left = g.count * 90;
		for ( let k = 0; k < g.count; k ++ ) {

			const rng = stream( g, k ), seed = stoneSeed( g, k );
			let placed = false;
			while ( ! placed && left -- > 0 ) {

				const angle = rng() * Math.PI * 2;
				// Square-root radius fills each patch's interior instead of tracing another ring.
				const radius = Math.sqrt( rng() ) * ( k === 0 ? 0.28 : 1 );
				let u = Math.cos( angle ) * radius * g.major, v = Math.sin( angle ) * radius * g.minor;
				if ( k >= mediums && rng() < 0.93 ) {

					// One-sided child patches leave an exposed main face instead of arranging gravel
					// into a decorative halo around the main fragment's non-overlap boundary.
					const branch = rng() < 0.68 ? 0 : 1;
					u = child[ branch ][ 0 ] + Math.cos( angle ) * radius * g.major * ( branch === 0 ? 0.34 : 0.28 );
					v = child[ branch ][ 1 ] + Math.sin( angle ) * radius * g.minor * ( branch === 0 ? 0.36 : 0.30 );
					if ( u * u / ( g.major * g.major ) + v * v / ( g.minor * g.minor ) > 1.05 ) continue;

				}
				const x = g.x + c * u - s * v, z = g.z + s * u + c * v;
				let size: number, thickness: number, top: number | undefined, standing = false;
				if ( k === 0 ) {

					size = ( outer ? 1.10 : 1.35 ) + rng() * 1.0;
					const mix = rng(), variation = rng();
					// a group's main stone is a block or a slab in equal shares, or a stack: a large
					// block that stands where it broke, tall enough to stand out of the sea where
					// the water is shallow enough for its size
					const block = stack || mix < 0.5;
					thickness = block ? 0.65 + variation * 0.20 : 0.23 + variation * 0.15;
					standing = block;
					if ( stack ) {

						size = 1.6 + mix * 0.75;
						top = 0.5 + variation * 1.1;

					}

				} else if ( k < mediums ) {

					size = 0.44 + rng() * 0.74;
					thickness = 0.36 + rng() * 0.41;

				} else {

					size = 0.13 + Math.pow( rng(), 1.3 ) * 0.32;
					thickness = 0.34 + rng() * 0.38;

				}
				// (a block that stands where it broke keeps the rock's joints, its long side along
				// either set: Cliff.ts)
				const rot = standing ? JOINTS.azimuth + ( rng() < 0.5 ? 0 : JOINTS.between ) + ( rng() - 0.5 ) * 0.16
					: rng() < 0.65 ? g.rot + ( rng() - 0.5 ) * 1.6 : rng() * Math.PI;
				placed = place( g, list, seed, x, z, size, thickness, rot, rng, top );

			}
			if ( ! placed ) break;

		}

	};

	// Isolated fragments are sparse in the shallows, leaving broad sand corridors between the
	// denser cliff debris and the few offshore patches.
	const isolated = ( g: Group, list: Rock[] ) => {

		const rng = stream( g, 0 );
		place( g, list, stoneSeed( g, 0 ), g.x, g.z, 0.25 + rng() * 0.75, 0.30 + rng() * 0.45, rng() * Math.PI, rng );

	};

	const fill = [ fallenBlocks, patch, patch, isolated ];
	const ownList = ( g: Group ): Rock[] => {

		if ( ! g.stones ) {

			g.stones = [];
			fill[ g.cls ]( g, g.stones );

		}
		return g.stones;

	};

	// ---- candidates

	// A cell's candidate: its point and whether its own draws and the land there accept it, before
	// any test against other candidates. Patches draw their form at once (the isolated stones read
	// the outer patches' axes). A fallen-block cell is tried all over, so it takes a group wherever
	// any of it may lie within 3 m of the coast (the land's distance changes by at most a metre a
	// metre).
	const candidates = new Map<string, Group | null>();
	const candidate = ( cls: number, ci: number, cj: number ): Group | null => {

		const id = `${ cls } ${ ci } ${ cj }`;
		let g = candidates.get( id );
		if ( g !== undefined ) return g;
		const { cell, jitter } = CLASSES[ cls ];
		const priority = hash3i( cls, ci, cj ), key = priority * 4294967296 | 0;
		const rng = mulberry32( mix32( key ) );
		let x: number, z: number, ok: boolean;
		if ( cls === A ) {

			x = ( ci + 0.5 ) * cell;
			z = ( cj + 0.5 ) * cell;
			ok = Math.abs( dist( x, z ) - 1.5 ) <= 1.5 + cell * Math.SQRT1_2;

		} else {

			x = ( ci + 0.5 + ( rng() - 0.5 ) * jitter ) * cell;
			z = ( cj + 0.5 + ( rng() - 0.5 ) * jitter ) * cell;
			const u = rng(), d = dist( x, z );
			if ( cls === B ) {

				// (debris patches lie off a cliff, mostly off the wall's falls: cliffEvents at the
				// coast point inside the patch's point; a grass bank sheds none)
				const [ nx, nz ] = normal( x, z );
				ok = d >= 1.6 && d < 6.5 && u < P_NEAR * cliffAt( fp, x, z ) * ( 1 + 2 * cliffEvents( x - nx * d, z - nz * d ) );

			}
			// (the shallows' groups and the single stones lie where the terrain has a group of stones,
			// which is where the bed's ground is strewn with rubble: Terrain.ts `rocks`)
			else ok = d >= OFF_COAST && u < ( cls === C ? P_OUTER : P_ISOLATED ) * groundAt( fp, x, z, ground ).rocks;

		}
		g = null;
		if ( ok ) {

			g = { cls, ci, cj, priority, key, x, z, rot: 0, major: 0, minor: 0, count: 0 };
			if ( cls === B || cls === C ) {

				const outer = cls === C;
				const [ nx, nz ] = normal( x, z );
				g.rot = Math.atan2( - nx, nz ) + ( rng() - 0.5 ) * 0.9;
				g.major = majorAxis( outer, rng() );
				g.minor = ( outer ? 1.4 : 1.1 ) + rng() * 1.7;
				// (a near patch keeps about today's 14 - 19 once its outranked stones drop)
				g.count = outer ? 9 + Math.floor( rng() * 4 ) : 19 + Math.floor( rng() * 6 );

			}

		}
		candidates.set( id, g );
		return g;

	};
	// Calls `visit` with the candidates of a class whose cells meet the box, in ( j, i ) order.
	const each = ( cls: number, box: Bounds, visit: ( g: Group ) => boolean | void ): boolean => {

		const { cell } = CLASSES[ cls ];
		for ( let cj = Math.floor( box.z0 / cell ); cj <= Math.floor( box.z1 / cell ); cj ++ ) {

			for ( let ci = Math.floor( box.x0 / cell ); ci <= Math.floor( box.x1 / cell ); ci ++ ) {

				const g = candidate( cls, ci, cj );
				if ( g && visit( g ) === true ) return true;

			}

		}
		return false;

	};
	const around = ( x: number, z: number, r: number ): Bounds => ( { x0: x - r, z0: z - r, x1: x + r, z1: z + r } );
	// A candidate makes a group unless a near patch has a higher-priority one within 5.2 m, or an
	// isolated stone lies within 1.4 times the major axis of an outer patch's.
	const groups = new Map<Group, boolean>();
	const isGroup = ( g: Group ): boolean => {

		let ok = groups.get( g );
		if ( ok !== undefined ) return ok;
		if ( g.cls === B ) ok = ! each( B, around( g.x, g.z, 5.2 ), ( o ) => o !== g && o.priority > g.priority && Math.hypot( o.x - g.x, o.z - g.z ) < 5.2 );
		else if ( g.cls === D ) ok = ! each( C, around( g.x, g.z, majorAxis( true, 1 ) * 1.4 ), ( o ) => Math.hypot( o.x - g.x, o.z - g.z ) < o.major * 1.4 );
		else ok = true;
		groups.set( g, ok );
		return ok;

	};
	// Whether a stone of group g overlaps a larger stone in another group's own list (of two stones
	// the same size, the one of an earlier class, then of a higher group hash).
	const outranked = ( g: Group, r: Rock ): boolean => {

		for ( let cls = A; cls <= D; cls ++ ) {

			const hit = each( cls, around( r.x, r.z, CLASSES[ cls ].reach + OVERLAP ), ( h ) => {

				if ( h === g || ! isGroup( h ) ) return false;
				const first = cls < g.cls || ( cls === g.cls && h.priority > g.priority );
				return ownList( h ).some( ( o ) => ( o.s > r.s || ( o.s === r.s && first ) ) && overlaps( r, o ) );

			} );
			if ( hit ) return true;

		}
		return false;

	};

	const stones: Rock[] = [];
	for ( let cls = A; cls <= D; cls ++ ) each( cls, grow( own, CLASSES[ cls ].reach ), ( g ) => {

		if ( ! isGroup( g ) ) return;
		for ( const r of ownList( g ) ) {

			if ( r.x >= own.x0 && r.x < own.x1 && r.z >= own.z0 && r.z < own.z1 && ! outranked( g, r ) ) {

				stones.push( r );
				cells?.push( cls, g.ci, g.cj );

			}

		}

	} );
	return stones;

}
