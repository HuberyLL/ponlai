// The island's terrain, on land and under the sea, as one function of the point.
//
// It gives the ground's height and what lies on top.
// The terrain is two layers and the ground is the higher of them:
// - the rock (with its soil): the island's body, a level plateau that rolls over into the coast,
//   and under the sea the island's platform of reef rock (Reef.ts) and the bed under the deep
//   floor's sand;
// - the sand: the beach, and under the sea what lies in the platform's lows and over the deep
//   floor. The shallows are what lies above the depth at which the floor fades from the island
//   view.
// What lies on top follows from the layers: sand where the sand is the higher, else rock or turf by
// the height and the slope (`surfaceOf`). So no surface has an outline of its own: a beach ends
// where its sand runs out against the rock, and a pool of sand on the reef has the outline the
// rock's relief gives it.
// Each thing reads only what lies under it: the deep floor reads nothing of the island; the
// platform reads the island's outline as a whole, the swell's side and its own noises, never the
// coast's shares, and its rock and its sand are whole before the island stands on it. The island
// is then set on the platform: the floor is the higher of the platform and the shore's sand (the
// beach's wedge), and the depth at a cliff's foot is the foot's alone. Both read the coast's
// shares and are gone within metres of the waterline. So the sea round the island does not
// change with where the beach is.
// The floor's large shapes are the terrain's, as the land's are: the platform's moat, its flat,
// its crest, the fore reef and the fall are heights here, so the depth, and with it the water's
// colour, comes in levels. The terrain also says where seagrass grows (`meadow`), as a share of
// the point. What is small stands on the floor as meshes: the stones (Stones.ts) and the floor's
// life.
//
// How each layer is drawn:
// - The coast is one profile whose parameters change along it, never kinds with borders. The rock
//   rises from the sea's level to the plateau over `run` m from `start` m inland: a sea cliff has a
//   short run from the waterline, a longer one where it gives way to the beach (a bank), and
//   behind the beach the start recedes, which leaves room for the sand. Off rock it rises as a
//   parabola, steepest at its foot; behind a beach as an S, gentle out of the sand. The parameters
//   are the beach's share and the cliff's (Beach.ts), so a beach narrows to nothing toward its
//   ends as the rock's start comes back to the waterline.
// - The shore's sand has one profile, its slopes set by the beach's share: a face through the
//   waterline, up to the berm on land; under the sea, off rock a steeper toe that meets the
//   platform's sand within metres, and off a beach a concave slope that flattens out onto the
//   platform's sand tens of metres out (COAST). Off a rock coast it lies lower
//   (COAST.sink), so the waterline there is rock, and the floor at the shore starts deeper still
//   (COAST.plunge): a cliff's foot stands in a few metres of water. Off a sea cliff the
//   floor is at its depth from the waterline out: the wall (Cliff.ts) is the rock's face down to
//   the sand, and the sand lies against the wall's foot.
// - Under the sea the floor is drawn along a smooth seaward coordinate: the platform's zones from
//   the shore to its crest (Reef.ts `planReef`: the rock, and the sand in its lows), the fore reef
//   down to a terrace, and from the terrace's edge the fall, which passes SHALLOWS.visible at the
//   shallows' width and goes on to the deep floor. The width is itself a smooth field of the
//   point: wider on the island's swell side, swelling and narrowing round the island by a noise
//   wider than the island and scalloped by a finer one, so the shallows are neither a ring of one
//   width nor an offset of the coast's line. The coordinate is the land's distance near the shore
//   and a blur of it farther out, so the floor's contours round off away from the coast and
//   carry no crease where two stretches of coast are equally near. No height reads the nearest
//   coast point.
// - The plateau is level but for a swell of centimetres (Heights.ts `plateau`): the land is flat by
//   construction, up to the coast's band.
//
// The world's rasters (`buildTerrain`, once per world) are on 2 m nodes by world index and are read
// with a quadratic B-spline, so the fields are smooth and every chunk gets the same bits.
// Exact arithmetic only (+ - * /, square roots, floor; noise from render/data.ts).

import { fbm2, smax, smoothstep } from '../../render/data.ts';
import { beachCoast, SAND_SHARE, type BeachCoast } from './Beach.ts';
import { plateau } from './Heights.ts';
import { drawIsland, drawShape, fill, mid, stream, swellTurn, type Shape } from './IslandShape.ts';
import { LAND, LAND_N, turn, type LandLattice } from './LandLattice.ts';
import { foreRun, planReef, REEF_LIMIT, REEF_TERRACE, reefPlan } from './Reef.ts';

/** The terrain's reach from the world's centre (m). */
export const TERRAIN_HALF = LAND.half + 128;
/** The rasters' node spacing (m): node ( i, j ) lies at ( i, j ) * TERRAIN_CELL - TERRAIN_HALF. */
export const TERRAIN_CELL = 2;
const CELL = TERRAIN_CELL, N = 2 * TERRAIN_HALF / CELL + 1;

// The coast's profile (m). The rock's parabola: its run on a sea cliff, on a bank and behind the
// beach, and how far inland it starts behind a whole beach (less when the beach runs all the way
// round). The sand: its face's slope, the berm's height and its rise inland, and how far the sand
// lies under the sea's level off a rock coast, and how much deeper the floor lies at one's foot.
// A cliff's foot stands in deep water, where the blocks a cliff sheds come to rest
// (Stones.ts). The floor there lies well under the shallows' ceiling (Heights.ts): a floor that
// stays near the ceiling's level cuts the island's solid into slivers along it. The foot's depth
// holds out to `foot`'s first distance from the waterline and is gone by its second (m). Under
// the sea the beach's sand steepens by `toe` (rise over run) from `toeAt` m out, rounded over
// `toeRound` m: below the swash the sand stands at its own slope down to the platform.
// A beach's sand is concave, as a beach's equilibrium profile is (Dean, "Equilibrium beach
// profiles", 1991): its face (`beachFace`, a coarse carbonate sand's) is the steepest part, and under
// the sea the sand flattens out as a parabola that levels off at `shelf` m down, `2 shelf / beachFace`
// m out, so it meets the platform's sand (a moat 2.5 to 3.8 m down, Reef.ts) without a crease. The
// toe then starts where the parabola levels off or at the platform's brink, whichever is nearer,
// rounded over `beachToeRound` m, so the sand never runs out over the fall as a shelf. The heights
// are full size and the widths compressed to the island's, so the beach is a coarse sand's, never a
// fine one's tens of metres.
// Behind a beach the rock rises as an S (`scarpBend`, its slope at the foot as a share of the
// parabola's): gentle where it comes out of the sand, steepest halfway up and level at the plateau,
// so the bank stands behind the berm without a shoulder over it. People walk it (WorldShapes.ts
// `walkableAt`): it rises at under 0.5 (tools/island/verify-walkable.mjs). Its shares are the faced
// coast's (`bankAt`): read at the point itself, the blurred shares fall going inland, so the bank's
// start would recede and its run shorten on the way up and steepen the bank by half again. Where the
// land is narrow (a ring island's), the start is held to the depth of the ridge in front of the
// point (`room`, less the run), so the bank reaches the plateau before it meets the other coast's
// and leaves no crease along the ridge between them. A beach's ends keep a short steep bank where it runs into a
// cliff's kerb: a few metres that people walk round.
// The beach's own profile comes in over `whole` of the beach's share: toward a beach's ends, where
// it meets a cliff's kerb, the coast keeps the narrow profile (the first of each pair: the face,
// a parabola, the start and the run), whose rock and sand meet the kerb's wall within its
// tolerance (verify-world-chunks S1); the wide one's start, receding twice as fast, raised the
// ground there faster than the wall's mesh follows.
const COAST = { cliffRun: 1.3, bankRun: 3.2, scarpRun: [ 5.2, 6 ], scarpBend: 0.2, scarpDive: 0.5, beachStart: [ 3.8, 8.8 ], aroundStart: [ 3.2, 7.4 ], whole: [ 0.3, 0.7 ],
	face: 0.2, beachFace: 0.14, berm: 0.85, bermRise: 0.02, shelf: 3.6, sink: 0.8, plunge: 1.7, toe: 0.4, toeAt: 2.5, toeRound: 1.5, beachToeRound: 6, foot: [ 8, 16 ] } as const;
/** The beach's face: its slope (rise over run) through the waterline, the slope the swash runs up,
 * and the berm's height at its top (m). */
export const BEACH_FACE = { slope: COAST.beachFace, berm: COAST.berm } as const;
// The shallows are the floor a player sees: the sea floor out to the depth at which it fades from
// the island view (`visible`, m: at the view's 45 degrees from straight down, on a clear day, sand
// 8 to 10 m down is still a fifth to two fifths brighter than deep water, and sand 10 to 12 m down
// is not told from it). They are the island's platform (Reef.ts). Its width on the island's swell
// side and in the lee (shares of the island's radius, drawn per world; multiplied round the island
// between `spread`'s two values by a noise `spreadSize` radii wide, moved by `scallop` m by a
// noise of `scallopSize` m, and at least `leastWidth` m); the slope (rise over run) the bed falls away at
// from the terrace's edge, the width (m) that edge is rounded over, the fall's run from it to
// `visible` as a share of a straight slope's, and the least share of the shallows' width that lies
// inside it; the run past the shallows over which the floor's life thins out (m, varied by a slow
// noise); the distance (m) down the fall in which its slope has doubled; the deep floor's depth
// (m) and how far past the shallows the floor has reached it at the latest (m).
const SHALLOWS = {
	visible: 10, wide: [ 1.3, 1.8 ], narrow: [ 0.9, 1.2 ], spread: [ 0.75, 1.3 ], spreadSize: 1.8, scallop: 8, scallopSize: 28, leastWidth: 34,
	fall: 0.5, round: 3, fallRun: 0.9, least: 0.6, edgeRun: [ 8, 22 ], steepen: 60, deep: [ 40, 55 ], deepBy: 110,
} as const;
// The platform round the island: the cosines of the angle between the direction from the world's
// centre and the swell's over which a place comes to lie on the swell side, the distance (a share
// of the island's radius) that rounds that direction off at the centre; the swell side's shares
// over which the shallows widen; and the least share of the shallows' width that lies behind the
// crest.
const REEF = { facing: [ 0, 0.8 ], built: [ 0.1, 0.6 ], centre: 0.3, least: 0.45 } as const;
// The seagrass (`meadow`, its cover): the depths (m) over which it comes in, where its shortest
// shoots keep under the surface (`shallow`), and thins out (`depth`), and the distances from the
// shore (m) over which it comes in, past the swash (`shore`); what is added to the
// meadows' noise everywhere, and how much the lee adds to it (and the swell's side takes off); the
// window of that noise over which a meadow closes (`edge`). A meadow has blowouts, holes of bare
// sand (`hole`: the window of their own noise, of `holeSize` m). Round it lie patches a few metres
// across, as far as `fringe` of the meadows' noise below its edge: a noise of `patchSize` m over a
// threshold that falls from `patch[ 0 ]` at the fringe's end to `patch[ 1 ]` at the meadow, so they
// grow fewer and smaller away from it. The rest of the sheltered sand carries lone tufts: a cover
// of `lone`, under the cover from which a meadow's shoots grow (Seabed.ts MEADOW_COVER), from
// `loneFrom` of the meadows' noise and in drifts (`drift`: the window of a noise of `driftSize` m),
// which the floor's life reads as how many tufts stand there (life/FloorLife.ts).
const MEADOW = { shallow: [ 0.7, 1.1 ], depth: [ 5, 6.5 ], shore: [ 3.5, 7 ], more: 0.1, lee: 0.2, edge: [ 0.08, 0.2 ], hole: [ 0.14, 0.2 ], holeSize: 9, fringe: 0.3, patch: [ 0.34, 0.03 ], patchEdge: 0.06, patchSize: 6, lone: 0.16, loneFrom: [ - 0.45, - 0.2 ], drift: [ - 0.12, 0.12 ], driftSize: 16 } as const;
/** The depth (m) at which the sea floor fades from the island view: the shallows' outer edge. */
export const VISIBLE_DEPTH = SHALLOWS.visible;
// How deep the rock lies under the sand under the sea (m).
const BURY = 0.5;

/** How much a coast is a sea cliff, for the wall (Cliff.ts), from the cliff's share of the coast:
 * none below a share of 0.4, all from 0.6. The band is narrow: across it the wall's top follows
 * the ground's slope down, and a long stretch of it stands as a low stone kerb. */
export const wallShare = ( cliff: number ): number => smoothstep( 0.4, 0.6, cliff );
// The waterline's share that the beach's stretch takes in a bay (drawn per world; less in the lee
// of an island without a bay, Beach.ts) and how often an island has a beach all the way round: drawn
// for every island, whatever its shape and size, and the land grows to keep the flat land's area
// (Playability.ts), so no check turns it away: of the islands that are no ring, 15% are sand all
// round. A ring's outer coast is always sand all round. Every other island has its beach in a
// stretch: every island has a beach on the open sea, where the first islanders wake (`beachStart`)
// and the palms stand (things/palm/Place.ts).
const BEACH = { fraction: [ 0.33, 0.52 ], around: 0.15 } as const;
// A lagoon's floor (m): the depth its sand levels off at in the middle, drawn per world, and the
// rasters' blur (nodes) that takes the lagoon's share from its edge into the shallows.
const LAGOON = { depth: [ 1.6, 3 ], blur: 2 } as const;

const lerp = ( a: number, b: number, t: number ) => a + ( b - a ) * t;
const clamp01 = ( v: number ) => Math.min( 1, Math.max( 0, v ) );
const smin = ( a: number, b: number, k: number ) => - smax( - a, - b, k );
// a slow noise as a share (0 .. 1)
const slow = ( x: number, z: number, scale: number, ox: number, oz: number ) => clamp01( 0.5 + 0.9 * fbm2( x / scale + ox, z / scale + oz, 2 ) );

/** What a world's draw chose for its terrain. */
export interface TerrainDraw {
	around: boolean; // the beach runs all the way round
	bare: boolean; // no beach at all: never drawn, and kept for the islands whose record holds it (IslandRecord.ts)
	fraction: number; // the coast's share that is beach in a bay
	swell: [ number, number ]; // toward where the swell comes from (IslandShape.ts `swellTurn`)
	swellHeading: number; // the same as a heading (degrees, the sea's convention)
	wide: number; narrow: number; // the shallows' width on the island's swell side and in the lee (m)
	ox: number; oz: number; // the noises' offsets
	lagoon: number; // the depth a lagoon's floor levels off at (m)
}

/** The world's terrain rasters (2 m nodes over +-TERRAIN_HALF): the land's signed distance and two
 * blurs of it, the coast's shares (Beach.ts) spread from the waterline and a wide blur of the
 * beach's; `rule` is the coast along the waterline they come from. */
export interface TerrainGrids {
	draw: TerrainDraw;
	rule: BeachCoast;
	R: number;
	dist: Float32Array; near: Float32Array; far: Float32Array;
	beach: Float32Array; cliff: Float32Array; beachWide: Float32Array;
	lagoon: Float32Array; // 0 .. 1 the share of the point that is a lagoon's water (sea the open sea cannot reach)
	room: Float32Array; // the depth of the ridge in front of the point (m, at most ROOM_REACH: `roomOf`)
}

/** The terrain at a point. */
export interface TerrainSample {
	height: number; // the ground (m above the sea's level)
	rock: number; sand: number; // the layers
	sandTop: number; // 0 rock on top .. 1 sand on top
	beach: number; cliff: number; // the coast's shares
	wide: number; // 0 .. 1 the beach's share of the coast round the point, blurred wide: 0 off the rock
	edge: number; // the seaward coordinate less the shallows' width (m): negative in the shallows
	across: number; // 0 .. 1 the way across the shallows, from the shore to their edge
	edgeRun: number; // the run past the shallows over which the floor's life thins out (m)
	meadow: number; // 0 .. 1 a seagrass meadow's share
	plateau: number; // the plateau's level here (m)
	reef: number; // how far inside the reef's outline the point lies (m; negative outside, -REEF_LIMIT or less far from it)
	reefPool: number; // 0 .. 1 a pool of sand in the reef's top
	reefAmount: number; // 0 .. 1 how much reef the coast has here
	reefPass: number; // 0 .. 1 in a pass through the reef
	facing: number; // 0 .. 1 how far round to the island's swell side the point lies (0 where no reef is drawn)
	crest: number; // the seaward coordinate less the reef's crest's (m): negative on the shallows behind the crest, positive down the fore reef past it
}
export const terrainSample = (): TerrainSample => ( { height: 0, rock: 0, sand: 0, sandTop: 0, beach: 0, cliff: 0, wide: 0, edge: 0, across: 0, edgeRun: 0, meadow: 0, plateau: 0, reef: - REEF_LIMIT, reefPool: 0, reefAmount: 0, reefPass: 0, facing: 0, crest: 0 } );
const plan = reefPlan();

// ------------------------------------------------------------------ the draw

/** The island of a seed at a land's area (m^2) for this terrain: the shape with its coast scaled to
 * the island. */
export function terrainShape( seed: number, area: number ): Shape {

	return drawIsland( drawShape( seed, area, true ), area );

}

/** What a seed draws for its island's terrain; `around` overrides the draw of a beach all round. */
export function drawTerrain( seed: number, shape: Shape, around?: boolean ): TerrainDraw {

	const rng = stream( seed, 11 ), R = Math.sqrt( shape.area / Math.PI ), P = SHALLOWS;
	// a ring's outer coast is sand all round, as its lagoon's shore is (Beach.ts): a beach in a
	// stretch would cut the loop's one look in two, and lies thin where the ring is narrow
	const ring = shape.draw.recipe === 'ring', u = rng(), drawn = ring || u < BEACH.around;
	const draw = {
		around: around ?? drawn, fraction: mid( rng, BEACH.fraction[ 0 ], BEACH.fraction[ 1 ] ), swell: turn( swellTurn( seed ) ), swellHeading: swellTurn( seed ) * 360,
		wide: R * mid( rng, P.wide[ 0 ], P.wide[ 1 ] ), narrow: R * mid( rng, P.narrow[ 0 ], P.narrow[ 1 ] ),
		ox: rng() * 256, oz: rng() * 256,
	};
	// (a draw the stream keeps, which decides nothing: the lagoon's depth is the draw after it)
	rng();
	return { ...draw, bare: false, lagoon: mid( rng, LAGOON.depth[ 0 ], LAGOON.depth[ 1 ] ) };

}

/** The land's signed distance (m, negative inland) from its lattice, continued past the lattice's
 * edge. */
export function landDistance( land: LandLattice ): ( x: number, z: number ) => number {

	const lattice = land.signedDistance( { i0: 0, j0: 0, i1: LAND_N, j1: LAND_N } ), H = LAND.half;
	return ( x, z ) => {

		const ex = Math.max( - H - x, 0, x - H ), ez = Math.max( - H - z, 0, z - H );
		return lattice.sample( x, z ) + Math.sqrt( ex * ex + ez * ez );

	};

}

// ------------------------------------------------------------------ the rasters

// three passes of a box of half width r nodes, the edge continued
function blur( src: Float32Array, r: number ): Float32Array {

	const a = Float64Array.from( src ), b = new Float64Array( N * N );
	const w = 2 * r + 1, at = ( k: number ) => Math.min( N - 1, Math.max( 0, k ) );
	for ( let pass = 0; pass < 3; pass ++ ) {

		for ( let j = 0; j < N; j ++ ) {

			let sum = 0;
			for ( let i = - r; i <= r; i ++ ) sum += a[ j * N + at( i ) ];
			for ( let i = 0; i < N; i ++ ) { b[ j * N + i ] = sum / w; sum += a[ j * N + at( i + r + 1 ) ] - a[ j * N + at( i - r ) ]; }

		}
		for ( let i = 0; i < N; i ++ ) {

			let sum = 0;
			for ( let j = - r; j <= r; j ++ ) sum += b[ at( j ) * N + i ];
			for ( let j = 0; j < N; j ++ ) { a[ j * N + i ] = sum / w; sum += b[ at( j + r + 1 ) * N + i ] - b[ at( j - r ) * N + i ]; }

		}

	}
	return Float32Array.from( a );

}

// a raster at ( x, z ): the quadratic B-spline over its nine nearest nodes (smooth; it keeps a
// field that is linear)
function read( a: Float32Array, x: number, z: number ): number {

	const fx = Math.min( N - 2, Math.max( 1, ( x + TERRAIN_HALF ) / CELL ) ), fz = Math.min( N - 2, Math.max( 1, ( z + TERRAIN_HALF ) / CELL ) );
	const i = Math.floor( fx + 0.5 ), j = Math.floor( fz + 0.5 ), tx = fx - i, tz = fz - j;
	const x0 = 0.5 * ( 0.5 - tx ) * ( 0.5 - tx ), x1 = 0.75 - tx * tx, x2 = 0.5 * ( 0.5 + tx ) * ( 0.5 + tx );
	const z0 = 0.5 * ( 0.5 - tz ) * ( 0.5 - tz ), z1 = 0.75 - tz * tz, z2 = 0.5 * ( 0.5 + tz ) * ( 0.5 + tz );
	const k = j * N + i;
	return z0 * ( x0 * a[ k - N - 1 ] + x1 * a[ k - N ] + x2 * a[ k - N + 1 ] )
		+ z1 * ( x0 * a[ k - 1 ] + x1 * a[ k ] + x2 * a[ k + 1 ] )
		+ z2 * ( x0 * a[ k + N - 1 ] + x1 * a[ k + N ] + x2 * a[ k + N + 1 ] );

}

// How deep the land reaches in front of each node (m): the depth of the ridge where its two coasts
// are equally near (a ring's, between its lagoon and the sea), at most ROOM_REACH (deeper than the
// coast's band). A window about the node is widened a node at a time (a 3 x 3 maximum of the last)
// while its deepest point still deepens as fast as going straight inland does (ROOM_RISE of a
// node's width a step); where it slows, the window has reached the ridge, and its depth is the room.
// A fixed window overstates it wherever the land widens within the window's reach along the ridge.
function roomOf( dist: Float32Array ): Float32Array {

	const room = new Float32Array( N * N ).fill( ROOM_REACH ), done = new Uint8Array( N * N );
	let last = new Float32Array( N * N ), next = new Float32Array( N * N );
	for ( let k = 0; k < N * N; k ++ ) last[ k ] = - dist[ k ];
	for ( let step = 0; step * CELL < ROOM_REACH; step ++ ) {

		for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) {

			let m = - Infinity;
			for ( let q = Math.max( 0, j - 1 ); q <= Math.min( N - 1, j + 1 ); q ++ ) for ( let p = Math.max( 0, i - 1 ); p <= Math.min( N - 1, i + 1 ); p ++ ) m = Math.max( m, last[ q * N + p ] );
			next[ j * N + i ] = m;

		}
		for ( let k = 0; k < N * N; k ++ ) if ( ! done[ k ] && next[ k ] - last[ k ] < ROOM_RISE * CELL ) {

			done[ k ] = 1;
			room[ k ] = Math.min( last[ k ], ROOM_REACH );

		}
		[ last, next ] = [ next, last ];

	}
	return room;

}

// The coast's shares spread from the waterline over the land and the sea: each is its mean over the
// waterline's points near by (a normalised blur of the points' values, Knutsson and Westin's
// normalised convolution), at SPREAD's three widths (nodes), the narrowest that still reaches the
// point. So a share changes over the land and the sea as smoothly as along the coast, in every
// direction alike, and carries no line out from the coast.
const SPREAD = [ 2, 6, 18 ] as const;
function spread( coast: BeachCoast, values: Float32Array[] ): Float32Array[] {

	const weight = new Float32Array( N * N ), sums = values.map( () => new Float32Array( N * N ) );
	for ( let k = 0; k < coast.x.length; k ++ ) {

		const q = Math.floor( ( coast.z[ k ] + TERRAIN_HALF ) / CELL + 0.5 ) * N + Math.floor( ( coast.x[ k ] + TERRAIN_HALF ) / CELL + 0.5 );
		weight[ q ] += 1;
		sums.forEach( ( s, c ) => { s[ q ] += values[ c ][ k ]; } );

	}
	const out = values.map( () => new Float32Array( N * N ) );
	// from the widest to the narrowest, each taking over where its weight is enough (a share of
	// what a straight coast through the point gives it)
	for ( let level = SPREAD.length - 1; level >= 0; level -- ) {

		const r = SPREAD[ level ], w = blur( weight, r ), full = 0.5 / ( 2 * r + 1 );
		sums.forEach( ( s, c ) => {

			const b = blur( s, r ), o = out[ c ];
			for ( let q = 0; q < N * N; q ++ ) if ( w[ q ] > 1e-6 ) o[ q ] += ( b[ q ] / w[ q ] - o[ q ] ) * ( level === SPREAD.length - 1 ? 1 : smoothstep( 0.05 * full, 0.5 * full, w[ q ] ) );

		} );

	}
	return out;

}

/** What of an island's shape its terrain reads: the land, its area (m^2) and the end of its sand
 * tail (a teardrop's, at the island's scale; null without one). A save keeps these with the draw
 * (IslandRecord.ts), so the terrain of a saved island is built again from them alone. */
export interface TerrainShape { land: LandLattice; area: number; tail: [ number, number ] | null }

/** The terrain's part of an island's shape. */
export function terrainShapeOf( shape: Shape ): TerrainShape {

	const tail = shape.draw.tail;
	return { land: shape.land, area: shape.area, tail: tail ? [ tail.x * shape.scale, tail.z * shape.scale ] : null };

}

/** The world's terrain rasters, from the island's shape, the draw and the land's distance. */
export function buildTerrain( shape: TerrainShape, draw: TerrainDraw, dist: ( x: number, z: number ) => number ): TerrainGrids {

	const R = Math.sqrt( shape.area / Math.PI );
	const b = shape.land.bounds();
	const rule = beachCoast( dist, { x0: b.xMin - 4, z0: b.zMin - 4, x1: b.xMax + 4, z1: b.zMax + 4 }, R, draw.swell, draw.fraction, draw.around, draw.bare, shape.tail ?? undefined );
	const d = new Float32Array( N * N );
	for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) d[ j * N + i ] = dist( - TERRAIN_HALF + i * CELL, - TERRAIN_HALF + j * CELL );
	const [ beach, cliff ] = spread( rule, [ rule.beach, rule.cliff ] );
	// the lagoon: the sea nodes the rasters' border does not reach through the sea
	const border: number[] = [];
	for ( let k = 0; k < N; k ++ ) border.push( k, ( N - 1 ) * N + k, k * N, k * N + N - 1 );
	const open = fill( N, N, border, ( q ) => d[ q ] > 0 ), lagoon = new Float32Array( N * N );
	for ( let q = 0; q < N * N; q ++ ) lagoon[ q ] = d[ q ] > 0 && ! open[ q ] ? 1 : 0;
	return { draw, rule, R, dist: d, near: blur( d, 2 ), far: blur( d, 9 ), beach, cliff, beachWide: blur( beach, 7 ), lagoon: blur( lagoon, LAGOON.blur ), room: blur( roomOf( d ), 1 ) };

}

/** A copy of a world's rasters that shares no buffer with it (a worker's reply transfers every
 * buffer under it). */
export function copyTerrain( g: TerrainGrids ): TerrainGrids {

	const r = g.rule;
	return {
		draw: g.draw, R: g.R, rule: { ...r, x: r.x.slice(), z: r.z.slice(), beach: r.beach.slice(), cliff: r.cliff.slice() },
		dist: g.dist.slice(), near: g.near.slice(), far: g.far.slice(), beach: g.beach.slice(), cliff: g.cliff.slice(), beachWide: g.beachWide.slice(),
		lagoon: g.lagoon.slice(), room: g.room.slice(),
	};

}

/** The beach's share of the coast nearest ( x, z ) (0 .. 1), from the rasters alone. */
export function beachShare( g: TerrainGrids, x: number, z: number ): number {

	return clamp01( read( g.beach, x, z ) );

}

/** How far under the plateau's own level (m) the ground still counts as the plateau, its flat land
 * (Playability.ts reads it so; the coast's band lies lower). */
export const FLAT_ROLL = 0.02;

/** The land's middle: the rasters' node on the flat land (`FLAT_ROLL`) nearest the world's origin,
 * from the rasters alone. The tall plants keep clear of it (things/bamboo/Groves.ts `middleOf`) and the
 * first stone outcrop stands near it (things/outcrop/Place.ts), so it is open ground to build on; a ring
 * island's or a crescent's middle is its lagoon or bay, and the land nearest it its beach, so the
 * flat land is asked for. */
export function landMiddle( g: TerrainGrids ): { x: number; z: number } {

	const s = terrainSample();
	let best = { x: 0, z: 0 }, nearest = Infinity;
	for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) {

		const d = g.dist[ j * N + i ];
		if ( d >= 0 ) continue;
		const x = - TERRAIN_HALF + i * CELL, z = - TERRAIN_HALF + j * CELL, r = x * x + z * z;
		if ( r >= nearest ) continue;
		terrainAt( g, d, x, z, s );
		if ( s.height < s.plateau - FLAT_ROLL ) continue;
		nearest = r;
		best = { x, z };

	}
	return best;

}

// Where a new game's islanders wake (`beachStart`): the spacing of the places looked at (m); how
// far round a place its sand reaches (m: room for three people a few steps apart); the sand's least
// height there (m: over the swash, as the palms', things/palm/Place.ts PALMS `above`); how near a
// palm the place lies (m), and how far from its foot at least (m); and how far past the waterline
// the place's water is read (m): the open sea's or a lagoon's.
export const WAKE = { cell: 1, room: 2, above: 0.45, palm: 8, foot: 2.5, off: 3 } as const;

/** Where a new game's first islanders wake: a place on the dry sand of a beach on the open sea, with
 * sand people walk on (`walk`) all round it, within WAKE.palm of one of `palms` (the coconuts they
 * drink first) and clear of its foot; of those places the one nearest the land's middle
 * (`landMiddle`), where they build. Where no sand lies that near a palm, the place on the sand
 * nearest one; without palms, nearest the middle; and on a land whose only sand is a lagoon's, the
 * same on that. From the rasters, `walk` and `palms` alone, the places in the rasters' row order, so
 * a land gives the same place wherever it is asked. Null on a land without such sand (one whose
 * record holds no beach). */
export function beachStart( g: TerrainGrids, walk: ( x: number, z: number ) => boolean, palms: readonly { x: number; z: number }[] ): { x: number; z: number } | null {

	const W = WAKE, s = terrainSample(), middle = landMiddle( g ), n = Math.round( 2 * TERRAIN_HALF / W.cell );
	const sandAt = ( x: number, z: number ) => {

		const d = read( g.dist, x, z );
		return d < 0 && d > - INLAND && walk( x, z ) && terrainAt( g, d, x, z, s ).sandTop > 0.5 && s.height >= W.above;

	};
	// whether the water a place lies by is a lagoon's: the water `off` m past the waterline, straight
	// out from the place
	const byLagoon = ( x: number, z: number ) => {

		const e = TERRAIN_CELL / 2, gx = read( g.dist, x + e, z ) - read( g.dist, x - e, z ), gz = read( g.dist, x, z + e ) - read( g.dist, x, z - e );
		const out = ( W.off - read( g.dist, x, z ) ) / ( Math.sqrt( gx * gx + gz * gz ) || 1 );
		return read( g.lagoon, x + gx * out, z + gz * out ) > 0.5;

	};
	// (eight ways round the place, at half the room and at all of it)
	const C = Math.SQRT1_2, ways = [ [ 1, 0 ], [ C, C ], [ 0, 1 ], [ - C, C ], [ - 1, 0 ], [ - C, - C ], [ 0, - 1 ], [ C, - C ] ];
	// the best place so far: on the open sea before a lagoon's, near a palm before far from them,
	// then by its rank (the least)
	let best: { x: number; z: number } | null = null, bestOpen = false, bestNear = false, least = Infinity;
	for ( let j = 0; j <= n; j ++ ) for ( let i = 0; i <= n; i ++ ) {

		const x = - TERRAIN_HALF + i * W.cell, z = - TERRAIN_HALF + j * W.cell;
		if ( ! sandAt( x, z ) || ! ways.every( ( [ wx, wz ] ) => sandAt( x + wx * W.room / 2, z + wz * W.room / 2 ) && sandAt( x + wx * W.room, z + wz * W.room ) ) ) continue;
		let palm = Infinity;
		for ( const p of palms ) palm = Math.min( palm, Math.sqrt( ( p.x - x ) * ( p.x - x ) + ( p.z - z ) * ( p.z - z ) ) );
		if ( palm < W.foot ) continue;
		const open = ! byLagoon( x, z ), near = palm <= W.palm, fromMiddle = ( x - middle.x ) * ( x - middle.x ) + ( z - middle.z ) * ( z - middle.z );
		const rank = near || palm === Infinity ? fromMiddle : palm;
		if ( best && ( bestOpen && ! open || bestOpen === open && ( bestNear && ! near || bestNear === near && rank >= least ) ) ) continue;
		best = { x, z }; bestOpen = open; bestNear = near; least = rank;

	}
	return best;

}

/** How far inland ( x, z ) lies (m; negative at sea), from the rasters alone: the land's distance
 * blurred a little (`near`), so it rounds off where two stretches of coast are equally near. */
export function inlandDepth( g: TerrainGrids, x: number, z: number ): number {

	return - read( g.near, x, z );

}

/** How squarely the coast near ( x, z ) faces the swell (-1 the lee .. 1 square to it), from the
 * rasters alone: the way out to sea is the gradient of the land's distance blurred wide, so it
 * turns with the coast as a whole and not with each cove. */
export function swellFacing( g: TerrainGrids, x: number, z: number ): number {

	const e = 4, nx = read( g.far, x + e, z ) - read( g.far, x - e, z ), nz = read( g.far, x, z + e ) - read( g.far, x, z - e );
	const l = Math.sqrt( nx * nx + nz * nz );
	return l < 1e-6 ? 0 : ( nx * g.draw.swell[ 0 ] + nz * g.draw.swell[ 1 ] ) / l;

}

/** Under the deepest floor (m below the sea): the deep floor's depth and its undulation. */
export const TERRAIN_DEEP = SHALLOWS.deep[ 1 ] + 3;

// ------------------------------------------------------------------ the terrain

// How far inland the coast's band reaches at most (m): the rock's start behind a beach all the way
// round at its widest, and its run, with a metre to spare. Beyond it the ground is the plateau.
const INLAND = 17;
// The land's room (`roomOf`): the most it reads (m, past the coast's band), how far short of it a
// bank reaches the plateau (m), and the deepening a step of the window, as a share of the node's
// width, below which the window has reached the ridge.
const ROOM_REACH = 18, ROOM_SPARE = 1, ROOM_RISE = 0.5;
// The distances from the coast (m, by the rasters' own) over which a caller's distance gives way to
// the rasters': a chunk knows the land's own distance only near it (WorldShapes.ts LAND_REACH).
const NEAR_DISTANCE = [ 14, 20 ] as const;

/** The land's signed distance (m) the terrain reads at ( x, z ): `near`, the caller's own there,
 * exact near the coast (a footprint's, which stops at LAND_REACH), and the world's raster beyond. */
export function terrainDistance( g: TerrainGrids, near: number, x: number, z: number ): number {

	if ( near <= 0 ) return near;
	const far = read( g.dist, x, z ), w = smoothstep( NEAR_DISTANCE[ 0 ], NEAR_DISTANCE[ 1 ], far );
	return w >= 1 ? far : w <= 0 ? near : near * ( 1 - w ) + far * w;

}

// The coast's shares the rock's profile reads at ( x, z ), u m inland (`bankAt`): those of the coast
// point it faces, u m along the way out to sea (the gradient of the land's distance, blurred a
// little), so they hold along the way up a bank and change only along the coast; at sea, its own.
// `around` is the start's share behind a beach all the way round, which wanders along the coast.
const bankShares = { beach: 0, cliff: 0, whole: 0, around: 1 };
// the beach's shares over which the faced coast's shares take over from the point's own
const BANK_FACED = [ 0.05, 0.3 ] as const;
function bankAt( g: TerrainGrids, x: number, z: number, u: number, R: number, ox: number, oz: number ): typeof bankShares {

	let fx = x, fz = z;
	if ( u > 0 ) {

		const e = CELL, gx = ( read( g.near, x + e, z ) - read( g.near, x - e, z ) ) / ( 2 * e ), gz = ( read( g.near, x, z + e ) - read( g.near, x, z - e ) ) / ( 2 * e );
		const gl = Math.max( 1, Math.sqrt( gx * gx + gz * gz ) );
		fx = x + u * gx / gl; fz = z + u * gz / gl;

	}
	// (off the beaches, where the bank is a rock coast's short one, the point's own shares)
	const o = bankShares, beach = clamp01( read( g.beach, x, z ) ), cliff = clamp01( read( g.cliff, x, z ) );
	const faced = clamp01( read( g.beach, fx, fz ) ), w = smoothstep( BANK_FACED[ 0 ], BANK_FACED[ 1 ], Math.max( beach, faced ) );
	o.beach = lerp( beach, faced, w ); o.cliff = lerp( cliff, clamp01( read( g.cliff, fx, fz ) ), w );
	fx = lerp( x, fx, w ); fz = lerp( z, fz, w );
	o.whole = smoothstep( COAST.whole[ 0 ], COAST.whole[ 1 ], o.beach );
	o.around = g.draw.around ? lerp( 0.6, 1.3, slow( fx, fz, 0.9 * R, ox - 2.2, oz + 5.5 ) ) : 1;
	return o;

}

// The samples last worked out, each at the place its arguments hash to. Two in five of a chunk's
// samples near the coast are asked for again a moment later (the island's solid, its wall and the
// floor's ground stand on one another and read the same column), and one costs dozens of noise
// octaves. A place holds its arguments exactly, so what is found is what would be worked out.
const KEPT = 4096;
const keptAt = new Float64Array( 3 * KEPT ).fill( NaN );
const kept: TerrainSample[] = Array.from( { length: KEPT }, terrainSample );
let keptOf: TerrainGrids | null = null;

function copySample( from: TerrainSample, to: TerrainSample ): TerrainSample {

	to.height = from.height; to.rock = from.rock; to.sand = from.sand; to.sandTop = from.sandTop;
	to.beach = from.beach; to.cliff = from.cliff; to.wide = from.wide; to.edge = from.edge;
	to.across = from.across; to.edgeRun = from.edgeRun; to.meadow = from.meadow; to.plateau = from.plateau;
	to.reef = from.reef; to.reefPool = from.reefPool; to.reefAmount = from.reefAmount; to.reefPass = from.reefPass;
	to.facing = from.facing; to.crest = from.crest;
	return to;

}

/** The terrain at ( x, z ), into `out`. `d` is the land's signed distance there (m, negative
 * inland), exact near the coast. */
export function terrainAt( g: TerrainGrids, d: number, x: number, z: number, out: TerrainSample ): TerrainSample {

	// (inland of the coast's band a sample costs less than looking it up)
	if ( - d > INLAND ) return sampleTerrain( g, d, x, z, out );
	if ( g !== keptOf ) {

		keptAt.fill( NaN );
		keptOf = g;

	}
	const h = Math.imul( ( x * 4096 ) | 0, 73856093 ) ^ Math.imul( ( z * 4096 ) | 0, 19349663 ) ^ ( ( d * 64 ) | 0 );
	const k = ( h ^ ( h >>> 15 ) ) & ( KEPT - 1 ), a = 3 * k;
	if ( keptAt[ a ] === x && keptAt[ a + 1 ] === z && keptAt[ a + 2 ] === d ) return copySample( kept[ k ], out );
	sampleTerrain( g, d, x, z, out );
	keptAt[ a ] = x; keptAt[ a + 1 ] = z; keptAt[ a + 2 ] = d;
	copySample( out, kept[ k ] );
	return out;

}

function sampleTerrain( g: TerrainGrids, d: number, x: number, z: number, out: TerrainSample ): TerrainSample {

	const C = COAST, F = SHALLOWS, { ox, oz } = g.draw, R = g.R;
	const P = plateau( x, z ), u = - d, s = Math.max( d, 0 );
	// inland of the coast's band the ground is the plateau (what the layers below give there,
	// without their cost: most of the land)
	if ( u > INLAND ) {

		out.height = out.rock = out.plateau = P; out.sand = 0;
		out.sandTop = out.beach = out.cliff = out.wide = out.across = out.edgeRun = out.meadow = out.reefPool = out.reefAmount = out.reefPass = out.facing = 0; out.edge = - 1; out.crest = - 1; out.reef = - REEF_LIMIT;
		return out;

	}
	const beach = clamp01( read( g.beach, x, z ) ), cliff = clamp01( read( g.cliff, x, z ) );
	const wide = smoothstep( 0.15, 0.6, read( g.beachWide, x, z ) );

	// ---- the seaward coordinate: the land's distance at the shore, its blurs farther out
	let q = s;
	if ( s > 2 ) {

		q = lerp( s, read( g.near, x, z ), smoothstep( 2, 10, s ) );
		if ( s > 15 ) q = lerp( q, read( g.far, x, z ), smoothstep( 15, 50, s ) );
		q = Math.max( q, 0.3 * s );

	}

	// ---- the shore: the sand's face through the waterline and the berm
	// (off a rock coast the sand lies lower at the shore, so the waterline there is rock and a
	// cliff's foot stands in a few metres of water; this is the shore's alone, and the platform
	// below never reads the coast's shares)
	const rocky = 1 - smoothstep( 0, SAND_SHARE, beach ), whole = smoothstep( C.whole[ 0 ], C.whole[ 1 ], beach );
	const sink0 = C.sink * rocky, plunge = C.plunge * rocky;

	// ---- the platform: the island's own, whatever its coast is made of
	// (its width swells and narrows round the island by a noise wider than the island, so the
	// shallows are no ring of one width, and its edge wanders by metres, so it is no offset of
	// the coast's line; it is wider on the island's swell side, which is the island's as a
	// whole, by the direction from the world's centre, so the width changes over the island's
	// size and never steps)
	const facing = smoothstep( REEF.facing[ 0 ], REEF.facing[ 1 ], ( x * g.draw.swell[ 0 ] + z * g.draw.swell[ 1 ] ) / Math.sqrt( x * x + z * z + REEF.centre * REEF.centre * R * R ) );
	const W = smax( lerp( g.draw.narrow, g.draw.wide, smoothstep( REEF.built[ 0 ], REEF.built[ 1 ], facing ) ) * lerp( F.spread[ 0 ], F.spread[ 1 ], slow( x, z, F.spreadSize * R, ox, oz ) )
		+ F.scallop * fbm2( x / F.scallopSize + ox + 4.9, z / F.scallopSize + oz - 3.3, 2 ), F.leastWidth, 8 );
	const edgeRun = lerp( F.edgeRun[ 0 ], F.edgeRun[ 1 ], slow( x, z, 90, ox + 5.2, oz - 2.6 ) );
	const edge = q - W;
	// (the fall to the deep floor begins at the terrace's edge, the fall's run inside the
	// shallows' edge, so the bed passes `visible` there; the crest lies the fore reef's run inside
	// that)
	const brink = Math.max( W - F.fallRun * ( F.visible - REEF_TERRACE ) / F.fall, F.least * W );
	const crestAt = Math.max( brink - foreRun( R ), REEF.least * W );
	const lagoon = d > 0 ? clamp01( read( g.lagoon, x, z ) ) : 0;
	// (the way out to sea: the gradient of the land's distance blurred wide)
	const ge = 4, gx = read( g.far, x + ge, z ) - read( g.far, x - ge, z ), gz = read( g.far, x, z + ge ) - read( g.far, x, z - ge ), gl = Math.sqrt( gx * gx + gz * gz );
	if ( d > 0 ) planReef( x, z, ox, oz, d, q, crestAt, facing, lagoon, gl < 1e-6 ? 0 : gx / gl, gl < 1e-6 ? 0 : gz / gl, R, plan );
	else { plan.inside = - REEF_LIMIT; plan.rock = - 30; plan.sand = 3; plan.pool = 0; plan.cover = 0; plan.pass = 0; }

	// ---- the fall: from the terrace's edge the bed falls away at the fall's slope, steepens and
	// levels off into the deep floor; the sand and the rock under it fall alike
	const deep = lerp( F.deep[ 0 ], F.deep[ 1 ], clamp01( 0.5 + 1.2 * fbm2( x / 170 + 4.4, z / 170 - 3.3, 3 ) ) );
	// (the fall begins over a rounded brink, the smooth maximum's; k / sqrt( 1 + k k ) starts with
	// k's slope and levels off at 1, in exact arithmetic; the deep floor is reached within the
	// rasters' reach, whatever the slope)
	const fall = smax( q - brink, 0, F.round ), reached = smoothstep( 0.3 * F.deepBy, F.deepBy, edge );
	const falls = ( from: number ): number => {

		const level = Math.min( from, deep - 2 ), k = F.fall * fall * ( 1 + fall / F.steepen ) / ( deep - level ), floor = level + ( deep - level ) * k / Math.sqrt( 1 + k * k );
		return floor + ( deep - floor ) * reached;

	};
	const floor = falls( plan.sand );
	// (the platform's sand, with the floor's undulation, growing with depth)
	let bed = floor + 0.15 * fbm2( x / 33 + ox + 8.8, z / 33 + oz + 0.7, 2 );
	bed -= Math.min( 1.5, 0.07 * bed ) * smoothstep( 6, 14, bed ) * fbm2( x / 19 + 2.2, z / 19 - 6.4, 3 );
	// a lagoon's floor levels off at its own depth: no swell scours it
	if ( lagoon > 0 ) bed = lerp( bed, smin( bed, g.draw.lagoon, 0.6 ), lagoon );
	// (the reef's rock keeps its place under or over the platform's sand through the above)
	const reefRock = - ( falls( - plan.rock ) + bed - floor );

	// ---- the island on the platform: the shore's sand
	// (a rock coast's foot is scoured to its depth within FOOT of the waterline, and the platform
	// is its own from there; the shore's sand lies on the platform as a wedge and buries what rock
	// it covers: off rock, the face's slope and a steeper toe a few metres out; off a beach, the
	// face flattening out to the shelf and the toe from there or the brink)
	const foot = ( sink0 + plunge + 0.45 ) * ( 1 - smoothstep( C.foot[ 0 ], C.foot[ 1 ], s ) );
	const shelfAt = 2 * C.shelf / C.beachFace, ql = Math.min( q, shelfAt );
	const wedge = lerp( C.face * q, C.beachFace * ( ql - ql * ql / ( 2 * shelfAt ) ), whole );
	const toeAt = lerp( C.toeAt, Math.min( shelfAt, brink ), whole );
	const depth = smin( sink0 + plunge + wedge + C.toe * smax( q - toeAt, 0, lerp( C.toeRound, C.beachToeRound, whole ) ), smax( bed, foot, 0.2 ), 0.4 );
	out.reef = d > 0 ? plan.inside : - REEF_LIMIT; out.reefPool = d > 0 ? plan.pool : 0; out.reefAmount = d > 0 ? plan.cover : 0; out.reefPass = d > 0 ? plan.pass : 0; out.facing = facing;
	const sand = d <= 0 ? - sink0 - plunge + smin( lerp( C.face, C.beachFace, whole ) * u, C.berm + C.bermRise * u, 0.2 ) : - depth;

	// ---- the rock on land: from the sea's level to the plateau, continued below its start by its
	// tangent; a parabola off rock, an S behind a beach (b t + ( 1 - b ) ( 3 t t - 2 t t t ), level
	// at the top, `b` its slope at the foot), the two blended by the whole beach's share
	// (a beach all the way round varies in width, or it would be a ring of one width)
	// (the rock's profile reads the coast's shares at the coast it faces, `bankAt`: read where it
	// stands, the shares fall inland as more of the coast round a beach comes near, so the start
	// receded and the run shortened along the way up, and the bank rose up to half as steep again
	// as its profile)
	const bank = bankAt( g, x, z, u, R, ox, oz );
	const from = g.draw.around ? C.aroundStart : C.beachStart;
	// (where the land is too narrow for the bank to rise before it meets the other side's, as across
	// a ring round a lagoon, the start comes in so the bank reaches the plateau ROOM_SPARE m short of
	// the land's deepest: started at its own, it met the plateau of the other side's rock as a step)
	const run = lerp( lerp( C.bankRun, C.cliffRun, bank.cliff ), lerp( C.scarpRun[ 0 ], C.scarpRun[ 1 ], bank.whole ), bank.beach );
	const start = Math.min( bank.around * lerp( from[ 0 ], from[ 1 ], bank.whole ) * bank.beach, Math.max( 0, read( g.room, x, z ) - run - ROOM_SPARE ) );
	const t = ( u - start ) / run, b = C.scarpBend;
	// (below its start the S's gentle tangent would lie above the beach's sand under the sea, so
	// it bends down by `scarpDive` t t there and stays buried)
	const foot0 = lerp( 2, b, bank.whole ), dive = C.scarpDive * bank.whole;
	const land = t >= 1 ? P : t >= 0 ? P * lerp( 1 - ( 1 - t ) * ( 1 - t ), b * t + ( 1 - b ) * t * t * ( 3 - 2 * t ), bank.whole ) : P * ( foot0 - dive * t ) * t;

	// ---- the rock under the sea: under the sand
	// (off a sea cliff the wall is the rock's face down to the floor, Cliff.ts: the land's rock does
	// not run on under the sea as a slope, which stood in front of the wall as a smooth ramp from
	// the waterline to the floor and hid the wall's own face under the water)
	// (the reef is the rock standing through the sand; no reef is a rock at minus infinity, which
	// the smooth maximum leaves out exactly)
	const buried = - depth - BURY;
	const rock = smax( lerp( smax( land, buried, 0.3 ), buried, d > 0 ? wallShare( cliff ) : 0 ), reefRock, 0.3 );

	// ---- the ground: the higher layer. Where a beach ends, neither layer is at the sea's level
	// at the waterline; what they leave there is taken off, so the land's edge is the waterline.
	// It is taken off only below the plateau (`t` under 1): where the rock reaches the plateau
	// within the fade, as by a cliff toward a beach's end, it stood a lip up to 0.1 m over it.
	const t0 = - start / run, land0 = start > 0 ? P * ( foot0 - dive * t0 ) * t0 : 0;
	const height = smax( rock, sand, 0.25 ) - smax( land0, - sink0 - plunge, 0.25 ) * ( 1 - smoothstep( 0, 2.5, Math.abs( d ) ) ) * clamp01( 1 - t );

	out.height = height; out.rock = rock; out.sand = sand;
	out.sandTop = smoothstep( - 0.06, 0.06, sand - rock );
	out.beach = beach; out.cliff = cliff; out.wide = wide; out.edge = edge; out.crest = q - crestAt; out.across = clamp01( q / W ); out.edgeRun = edgeRun; out.plateau = P;
	// the seagrass: on the platform's sand within MEADOW's depths, behind the crest, off the
	// shore's first metres and out of the passes, more of it in the lee. The reef
	// takes its ground out of it (`sandTop`, and Seabed.ts for a margin round it).
	out.meadow = 0;
	if ( q < crestAt - 2 && depth > MEADOW.shallow[ 0 ] && depth < MEADOW.depth[ 1 ] ) {

		const M = MEADOW;
		// (the meadows' outlines wander with two noises, so they have no straight side)
		const mx = x + 9 * fbm2( x / 26 + ox + 3.1, z / 26 + oz - 7.7, 3 ), mz = z + 8 * fbm2( x / 7 + 9.1, z / 7 + 4.3, 2 );
		const n = fbm2( mx / ( 0.7 * R ) + ox - 6.6, mz / ( 0.7 * R ) + oz + 1.9, 3 ) + M.more + M.lee * ( 0.5 - facing );
		// a meadow, with its blowouts
		const whole = smoothstep( M.edge[ 0 ], M.edge[ 1 ], n ) * ( 1 - smoothstep( M.hole[ 0 ], M.hole[ 1 ], fbm2( mx / M.holeSize + ox + 14.2, mz / M.holeSize + oz - 30.6, 2 ) ) );
		// the patches round it, fewer and smaller the farther from it
		const near = smoothstep( M.edge[ 0 ] - M.fringe, M.edge[ 0 ], n );
		const from = lerp( M.patch[ 0 ], M.patch[ 1 ], near );
		const patches = near > 0 ? smoothstep( from, from + M.patchEdge, fbm2( mx / M.patchSize + ox - 22.9, mz / M.patchSize + oz + 17.3, 3 ) ) : 0;
		// the lone tufts' ground, in drifts over the rest of the sheltered sand
		const lone = M.lone * smoothstep( M.loneFrom[ 0 ], M.loneFrom[ 1 ], n ) * smoothstep( M.drift[ 0 ], M.drift[ 1 ], fbm2( x / M.driftSize + ox + 37.5, z / M.driftSize + oz - 12.8, 2 ) );
		out.meadow = Math.max( whole, patches, lone )
			* smoothstep( M.shallow[ 0 ], M.shallow[ 1 ], depth ) * ( 1 - smoothstep( M.depth[ 0 ], M.depth[ 1 ], depth ) ) * smoothstep( 2, 8, crestAt - q ) * smoothstep( M.shore[ 0 ], M.shore[ 1 ], s ) * out.sandTop * ( 1 - plan.pass );

	}
	return out;

}

// ------------------------------------------------------------------ the surfaces

/** The surfaces, in `surfaceOf`'s order. */
export const SURFACES = [ 'turf', 'bank', 'rockFace', 'drySand', 'wetSand', 'seaSand', 'seaRock' ] as const;
export type Surface = typeof SURFACES[ number ];

/** What lies on top at a sample whose ground slopes at `slope` (rise over run): on sand, dry above
 * the swash, wet round the waterline and bare sand under the sea; on rock, turf where the land is level, a bank's earth and grass where it slopes, a rock face where it is steep, bare rock
 * at the waterline and under the sea. */
export function surfaceOf( s: TerrainSample, slope: number ): Surface {

	if ( s.sandTop > 0.5 ) return s.height > 0.3 ? 'drySand' : s.height > - 0.3 ? 'wetSand' : 'seaSand';
	if ( s.height < 0.15 ) return 'seaRock';
	return slope > 1 ? 'rockFace' : slope > 0.35 || s.height < s.plateau - 0.4 ? 'bank' : 'turf';

}
