// The island's terrain, on land and under the sea, as one function of the point.
//
// It gives the ground's height and what lies on top.
// The terrain is two layers and the ground is the higher of them:
// - the rock (with its soil): the island's body, a level plateau that rolls over into the coast,
//   and under the sea the bed the sand lies on, which never stands through it: off the coast
//   the only rock on top is the island's own face going down into the sand;
// - the sand: the beach, and under the sea a floor that deepens all the way out from the shore: the
//   shallows, out to the depth at which the floor fades from the island view, and the fall to the
//   deep floor beyond.
// What lies on top follows from the layers: sand where the sand is the higher, else rock or turf by
// the height and the slope (`surfaceOf`). So no surface has an outline of its own: a beach ends
// where its sand runs out against the rock.
// The floor is a bed and what stands on it, as the land is ground and what grows on it: the terrain
// gives the bed's shape and says where the stones' groups stand (`rocks`) and where seagrass grows
// (`meadow`), as shares of the point; the stones (Stones.ts) and the floor's life are meshes placed
// by those shares, and no height here draws a reef.
//
// How each layer is drawn:
// - The coast is one profile whose parameters change along it, never kinds with borders. The rock
//   rises from the sea's level to the plateau as a parabola that starts `start` m inland and takes
//   `run` m: a sea cliff has a short run from the waterline, a longer one where it gives way
//   to the beach (a bank), and behind the beach the start recedes, which leaves room for the sand. The parameters are the beach's share
//   and the cliff's (Beach.ts), so a beach narrows to nothing toward its ends as the rock's start
//   comes back to the waterline.
// - The sand has one profile everywhere: a face at FACE's slope through the waterline, up to the
//   berm on land and down to the shore's depth under the sea. Off a rock coast it lies lower
//   (COAST.sink), so the waterline there is rock, and the shallows start deeper still
//   (COAST.plunge): a cliff stands in deep water, a beach in shallows. Off a sea cliff the
//   floor is at its depth from the waterline out: the wall (Cliff.ts) is the rock's face down to
//   the sand, and the sand lies against the wall's foot.
// - Under the sea the floor is one profile of a smooth seaward coordinate, with no terrace and no
//   step: from the shore's depth it deepens to SHALLOWS.visible across the shallows' width, gently
//   by the shore and faster outward, and past that it falls on to the deep floor. The width is
//   itself a smooth field of the point (wide off the beach, narrow off the rock, varied by a slow
//   noise). The coordinate is the land's distance near the shore and a blur of it farther out, so
//   the floor's contours round off away from the coast and carry no crease where two stretches of
//   coast are equally near. No height reads the nearest coast point.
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

/** The terrain's reach from the world's centre (m) and its rasters' cell (m). */
export const TERRAIN_HALF = LAND.half + 128;
const CELL = 2, N = 2 * TERRAIN_HALF / CELL + 1;

// The coast's profile (m). The rock's parabola: its run on a sea cliff, on a bank and behind the
// beach, and how far inland it starts behind a whole beach (less when the beach runs all the way
// round). The sand: its face's slope, the berm's height and its rise inland, and how far the sand
// lies under the sea's level off a rock coast, and how much deeper the whole floor lies off one.
// A cliff's foot stands in deep water, where the blocks a cliff sheds come to rest
// (Stones.ts). The floor there lies well under the shallows' ceiling (Heights.ts): a floor that
// stays near the ceiling's level cuts the island's solid into slivers along it.
// The slope behind the beach is one people walk (WorldShapes.ts `walkableAt`): where it comes out
// of the sand it rises at under 0.6.
const COAST = { cliffRun: 1.3, bankRun: 3.2, scarpRun: 5.2, beachStart: 3.8, aroundStart: 3.2, face: 0.2, berm: 0.85, bermRise: 0.02, sink: 0.8, plunge: 1.7 } as const;
/** The beach's face: its slope (rise over run) through the waterline, the slope the swash runs up,
 * and the berm's height at its top (m). */
export const BEACH_FACE = { slope: COAST.face, berm: COAST.berm } as const;
// The shallows are the floor a player sees: the sea floor out to the depth at which it fades from
// the island view (`visible`, m: at the view's 45 degrees from straight down, on a clear day, sand
// 8 to 10 m down is still a fifth to two fifths brighter than deep water, and sand 10 to 12 m down
// is not told from it). Their width off the beach and off the rock (shares of the island's
// radius, drawn per world, varied along the coast by `vary`); the depth at the shore (m) and the
// distances from it (m) over which the beach's face stops bounding the floor; the power of the
// profile from the shore to `visible` (over 1: gentle by the shore and steeper outward, drawn per
// place between the two); the run past the shallows over which the floor's life thins out (m,
// varied by a slow noise); the distance (m) past the shallows in which the floor's slope has
// trebled (what lies there is not seen, and a floor that falls away sooner leaves less of it to
// draw in detail); the deep floor's depth (m) and how far past the shallows the floor has reached
// it at the latest (m).
const SHALLOWS = {
	visible: 10, wide: [ 1, 1.4 ], narrow: [ 0.55, 0.8 ], vary: 0.35, depth: 0.7, faceRun: [ 5, 12 ], power: [ 1.5, 2.1 ],
	edgeRun: [ 8, 22 ], steepen: 60, deep: [ 40, 55 ], deepBy: 110,
} as const;
/** The depth (m) at which the sea floor fades from the island view: the shallows' outer edge. */
export const VISIBLE_DEPTH = SHALLOWS.visible;
// How deep the rock lies under the sand under the sea (m).
const BURY = 0.5;

/** How much a coast is a sea cliff, for the wall (Cliff.ts), from the cliff's share of the coast:
 * none below a share of 0.4, all from 0.6. The band is narrow: across it the wall's top follows
 * the ground's slope down, and a long stretch of it stands as a low stone kerb. */
export const wallShare = ( cliff: number ): number => smoothstep( 0.4, 0.6, cliff );
// Where the stones' groups stand: the groups' size (m), the noise's window that sets how much of
// the floor they take (about a tenth off the beach), how far a rocky coast shifts it (about two
// fifths of the floor there), and the depths (m) over which they thin out to none, round the depth
// the floor is seen to.
const ROCKS = { group: 26, share: [ 0.3, 0.4 ], rocky: 0.3, fade: [ SHALLOWS.visible - 2, SHALLOWS.visible + 2 ] } as const;
// The waterline's share that the beach's stretch takes in a bay (drawn per world; less in the lee
// of an island without a bay, Beach.ts), how often an island has a beach all the way round, and how
// often an island that has not has no beach at all. Both are drawn for every island, whatever its
// shape and size, and the land grows to keep the flat land's area (Playability.ts), so no check
// turns either away: of the islands played, 15% are sand all round and about 10% rock all round.
// A ring's outer coast is sand all round at `ringAround`, else rock all round.
const BEACH = { fraction: [ 0.33, 0.52 ], around: 0.15, bare: 0.12, ringAround: 0.5 } as const;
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
	bare: boolean; // no beach at all
	fraction: number; // the coast's share that is beach in a bay
	swell: [ number, number ]; // toward where the swell comes from (IslandShape.ts `swellTurn`)
	swellHeading: number; // the same as a heading (degrees, the sea's convention)
	wide: number; narrow: number; // the shallows' width off the beach and off the rock (m)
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
}

/** The terrain at a point. */
export interface TerrainSample {
	height: number; // the ground (m above the sea's level)
	rock: number; sand: number; // the layers
	sandTop: number; // 0 rock on top .. 1 sand on top
	beach: number; cliff: number; // the coast's shares
	edge: number; // the seaward coordinate less the shallows' width (m): negative in the shallows
	edgeRun: number; // the run past the shallows over which the floor's life thins out (m)
	rocks: number; // 0 .. 1 the share of the floor a group of stones takes
	meadow: number; // 0 .. 1 a seagrass meadow's share
	plateau: number; // the plateau's level here (m)
}
export const terrainSample = (): TerrainSample => ( { height: 0, rock: 0, sand: 0, sandTop: 0, beach: 0, cliff: 0, edge: 0, edgeRun: 0, rocks: 0, meadow: 0, plateau: 0 } );

// ------------------------------------------------------------------ the draw

/** The island of a seed at a land's area (m^2) for this terrain: the shape with its coast scaled to
 * the island. */
export function terrainShape( seed: number, area: number ): Shape {

	return drawIsland( drawShape( seed, area, true ), area );

}

/** What a seed draws for its island's terrain; `around` overrides the draw of a beach all round. */
export function drawTerrain( seed: number, shape: Shape, around?: boolean ): TerrainDraw {

	const rng = stream( seed, 11 ), R = Math.sqrt( shape.area / Math.PI ), P = SHALLOWS;
	// a ring's outer coast is sand all round or rock all round (its lagoon's shore is sand,
	// Beach.ts): a beach in a stretch would cut the loop's one look in two
	const ring = shape.draw.recipe === 'ring', u = rng(), drawn = ring ? u < BEACH.ringAround : u < BEACH.around;
	const draw = {
		around: around ?? drawn, fraction: mid( rng, BEACH.fraction[ 0 ], BEACH.fraction[ 1 ] ), swell: turn( swellTurn( seed ) ), swellHeading: swellTurn( seed ) * 360,
		wide: R * mid( rng, P.wide[ 0 ], P.wide[ 1 ] ), narrow: R * mid( rng, P.narrow[ 0 ], P.narrow[ 1 ] ),
		ox: rng() * 256, oz: rng() * 256,
	};
	const bare = rng() < BEACH.bare;
	return { ...draw, bare: ring ? ! draw.around : bare, lagoon: mid( rng, LAGOON.depth[ 0 ], LAGOON.depth[ 1 ] ) };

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

/** The world's terrain rasters, from the island's shape, the draw and the land's distance. */
export function buildTerrain( shape: Shape, draw: TerrainDraw, dist: ( x: number, z: number ) => number ): TerrainGrids {

	const R = Math.sqrt( shape.area / Math.PI );
	const b = shape.land.bounds();
	const tail = shape.draw.tail;
	const rule = beachCoast( dist, { x0: b.xMin - 4, z0: b.zMin - 4, x1: b.xMax + 4, z1: b.zMax + 4 }, R, draw.swell, draw.fraction, draw.around, draw.bare, tail && [ tail.x * shape.scale, tail.z * shape.scale ] );
	const d = new Float32Array( N * N );
	for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) d[ j * N + i ] = dist( - TERRAIN_HALF + i * CELL, - TERRAIN_HALF + j * CELL );
	const [ beach, cliff ] = spread( rule, [ rule.beach, rule.cliff ] );
	// the lagoon: the sea nodes the rasters' border does not reach through the sea
	const border: number[] = [];
	for ( let k = 0; k < N; k ++ ) border.push( k, ( N - 1 ) * N + k, k * N, k * N + N - 1 );
	const open = fill( N, N, border, ( q ) => d[ q ] > 0 ), lagoon = new Float32Array( N * N );
	for ( let q = 0; q < N * N; q ++ ) lagoon[ q ] = d[ q ] > 0 && ! open[ q ] ? 1 : 0;
	return { draw, rule, R, dist: d, near: blur( d, 2 ), far: blur( d, 9 ), beach, cliff, beachWide: blur( beach, 7 ), lagoon: blur( lagoon, LAGOON.blur ) };

}

/** A copy of a world's rasters that shares no buffer with it (a worker's reply transfers every
 * buffer under it). */
export function copyTerrain( g: TerrainGrids ): TerrainGrids {

	const r = g.rule;
	return {
		draw: g.draw, R: g.R, rule: { ...r, x: r.x.slice(), z: r.z.slice(), beach: r.beach.slice(), cliff: r.cliff.slice() },
		dist: g.dist.slice(), near: g.near.slice(), far: g.far.slice(), beach: g.beach.slice(), cliff: g.cliff.slice(), beachWide: g.beachWide.slice(),
		lagoon: g.lagoon.slice(),
	};

}

/** The beach's share of the coast nearest ( x, z ) (0 .. 1), from the rasters alone. */
export function beachShare( g: TerrainGrids, x: number, z: number ): number {

	return clamp01( read( g.beach, x, z ) );

}

/** Under the deepest floor (m below the sea): the deep floor's depth and its undulation. */
export const TERRAIN_DEEP = SHALLOWS.deep[ 1 ] + 3;

// ------------------------------------------------------------------ the terrain

// How far inland the coast's band reaches at most (m): the rock's start behind a beach all the way
// round at its widest, and its run, with a metre to spare. Beyond it the ground is the plateau.
const INLAND = 11;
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

/** The terrain at ( x, z ), into `out`. `d` is the land's signed distance there (m, negative
 * inland), exact near the coast. */
export function terrainAt( g: TerrainGrids, d: number, x: number, z: number, out: TerrainSample ): TerrainSample {

	const C = COAST, F = SHALLOWS, { ox, oz } = g.draw, R = g.R;
	const P = plateau( x, z ), u = - d, s = Math.max( d, 0 );
	// inland of the coast's band the ground is the plateau (what the layers below give there,
	// without their cost: most of the land)
	if ( u > INLAND ) {

		out.height = out.rock = out.plateau = P; out.sand = 0;
		out.sandTop = out.beach = out.cliff = out.edgeRun = out.rocks = out.meadow = 0; out.edge = - 1;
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

	// ---- the sand: the face through the waterline, the berm, the shallows, the deep
	// (off a rocky coast the sand lies lower at the shore alone: the shallows' depth takes over)
	// (off a rock coast the shallows start deeper, by the rock's share of the coast near by:
	// no hollow at the rock's foot)
	const rocky = 1 - smoothstep( 0, SAND_SHARE, beach );
	const sink0 = C.sink * rocky, plunge = C.plunge * rocky, sink = sink0 * ( 1 - smoothstep( 2, 9, s ) ) + plunge;
	const W = lerp( g.draw.narrow, g.draw.wide, wide ) * ( 1 + F.vary * fbm2( x / ( 1.3 * R ) + ox, z / ( 1.3 * R ) + oz, 2 ) );
	const edgeRun = lerp( F.edgeRun[ 0 ], F.edgeRun[ 1 ], slow( x, z, 90, ox + 5.2, oz - 2.6 ) );
	const edge = q - W;
	// one profile from the shore to the deep, with no terrace and no step: the shore's depth grows
	// to `visible` across the shallows as a power of the way out; past them the floor starts with
	// the slope that power reached, steepens, and levels off into the deep floor
	const shore = F.depth + 0.5 * ( 1 - wide ) + plunge, power = lerp( F.power[ 0 ], F.power[ 1 ], slow( x, z, 70, ox - 0.9, oz - 6.1 ) );
	let floor: number;
	if ( edge <= 0 ) {

		const t = clamp01( q / W );
		// (t to the power: exp and log are not exact arithmetic; the power lies between 1.5 and
		// 2.1, so it is a blend of t sqrt( t ), t t and t t sqrt( t ))
		const a = t * Math.sqrt( t ), b = t * t, c = b * Math.sqrt( t );
		floor = shore + ( F.visible - shore ) * ( power < 2 ? lerp( a, b, ( power - 1.5 ) / 0.5 ) : lerp( b, c, ( power - 2 ) / 0.5 ) );

	} else {

		const deep = lerp( F.deep[ 0 ], F.deep[ 1 ], clamp01( 0.5 + 1.2 * fbm2( x / 170 + 4.4, z / 170 - 3.3, 3 ) ) );
		// (k / sqrt( 1 + k k ) starts with k's slope and levels off at 1, in exact arithmetic)
		const slopeOut = ( F.visible - shore ) * power / W, k = slopeOut * edge * ( 1 + edge / F.steepen ) / ( deep - F.visible );
		floor = F.visible + ( deep - F.visible ) * k / Math.sqrt( 1 + k * k );
		// (the deep floor is reached within the rasters' reach, whatever the slope)
		floor += ( deep - floor ) * smoothstep( 0.3 * F.deepBy, F.deepBy, edge );

	}
	const shelf = smax( sink + 0.45, floor + 0.25 * fbm2( x / 33 + ox + 8.8, z / 33 + oz + 0.7, 2 ), 0.2 );
	// (the face is the shore's alone: from `faceRun` out the profile is the depth, however steep)
	let depth = lerp( smin( sink + C.face * q, shelf, 0.4 ), shelf, smoothstep( F.faceRun[ 0 ], F.faceRun[ 1 ], q ) );
	// the floor's undulation, growing with depth
	depth -= Math.min( 1.5, 0.07 * depth ) * smoothstep( 6, 14, depth ) * fbm2( x / 19 + 2.2, z / 19 - 6.4, 3 );
	// a lagoon's floor levels off at its own depth: no swell scours it
	const lagoon = d > 0 ? clamp01( read( g.lagoon, x, z ) ) : 0;
	if ( lagoon > 0 ) depth = lerp( depth, smin( depth, g.draw.lagoon, 0.6 ), lagoon );
	const sand = d <= 0 ? - sink0 - plunge + smin( C.face * u, C.berm + C.bermRise * u, 0.2 ) : - depth;

	// ---- the rock on land: a parabola from the sea's level to the plateau, continued below its
	// start by its tangent
	// (a beach all the way round varies in width, or it would be a ring of one width)
	const start = ( g.draw.around ? C.aroundStart * lerp( 0.6, 1.3, slow( x, z, 0.9 * R, ox - 2.2, oz + 5.5 ) ) : C.beachStart ) * beach;
	const run = lerp( lerp( C.bankRun, C.cliffRun, cliff ), C.scarpRun, beach );
	const t = ( u - start ) / run;
	const land = t >= 1 ? P : t >= 0 ? P * ( 1 - ( 1 - t ) * ( 1 - t ) ) : 2 * P * t;

	// ---- the rock under the sea: under the sand
	// (off a sea cliff the wall is the rock's face down to the floor, Cliff.ts: the land's rock does
	// not run on under the sea as a slope, which stood in front of the wall as a smooth ramp from
	// the waterline to the floor and hid the wall's own face under the water)
	const buried = - depth - BURY;
	const rock = lerp( smax( land, buried, 0.3 ), buried, d > 0 ? wallShare( cliff ) : 0 );

	// ---- the ground: the higher layer. Where a beach ends, neither layer is at the sea's level
	// at the waterline; what they leave there is taken off, so the land's edge is the waterline
	const land0 = start > 0 ? - 2 * P * start / run : 0;
	const height = smax( rock, sand, 0.25 ) - smax( land0, - sink0 - plunge, 0.25 ) * ( 1 - smoothstep( 0, 2.5, Math.abs( d ) ) );

	out.height = height; out.rock = rock; out.sand = sand;
	out.sandTop = smoothstep( - 0.06, 0.06, sand - rock );
	out.beach = beach; out.cliff = cliff; out.edge = edge; out.edgeRun = edgeRun; out.plateau = P;
	// the stones' groups: few off the beach and none in its surf, more off the rocky coast, none
	// below the depth the floor is seen to
	const surf = smoothstep( 0.2, 0.6, beach ) * ( 1 - smoothstep( 10, 18, s ) );
	const stone = fbm2( x / ROCKS.group + ox + 3.1, z / ROCKS.group + oz - 7.7, 3 );
	const rocks = d > 0 ? smoothstep( ROCKS.share[ 0 ], ROCKS.share[ 1 ], stone + ROCKS.rocky * ( 1 - wide ) ) * ( 1 - surf ) * ( 1 - smoothstep( ROCKS.fade[ 0 ], ROCKS.fade[ 1 ], depth ) ) : 0;
	out.rocks = rocks * ( 1 - lagoon );
	// a seagrass meadow: on the shallows' sand from 1.2 m deep, off the surf, the shore's first
	// metres and the stones' groups, and thinning out over the last metres before the shallows'
	// edge (its outline wanders with two noises, so it has no straight side)
	const mx = x + 9 * stone, mz = z + 8 * fbm2( x / 7 + 9.1, z / 7 + 4.3, 2 );
	out.meadow = edge < - 1 && depth > 1.2 ? smoothstep( 0.08, 0.2, fbm2( mx / ( 0.7 * R ) + ox - 6.6, mz / ( 0.7 * R ) + oz + 1.9, 3 ) )
		* smoothstep( 1.2, 1.8, depth ) * smoothstep( 1, 7, - edge ) * smoothstep( 4, 9, s ) * out.sandTop * ( 1 - rocks ) * ( 1 - surf ) : 0;
	return out;

}

// ------------------------------------------------------------------ the surfaces

/** The surfaces, in `surfaceOf`'s order. */
export const SURFACES = [ 'turf', 'bank', 'rockFace', 'drySand', 'wetSand', 'seaSand', 'seaRock', 'stoneGround' ] as const;
export type Surface = typeof SURFACES[ number ];

/** What lies on top at a sample whose ground slopes at `slope` (rise over run): on sand, dry above
 * the swash, wet round the waterline, and under the sea bare sand or the sand among a group of
 * stones; on rock, turf where the land is level, a bank's earth and grass where it slopes, a rock face where it is steep, bare rock
 * at the waterline and under the sea. */
export function surfaceOf( s: TerrainSample, slope: number ): Surface {

	if ( s.sandTop > 0.5 ) return s.height > 0.3 ? 'drySand' : s.height > - 0.3 ? 'wetSand' : s.rocks > 0.5 ? 'stoneGround' : 'seaSand';
	if ( s.height < 0.15 ) return 'seaRock';
	return slope > 1 ? 'rockFace' : slope > 0.35 || s.height < s.plateau - 0.4 ? 'bank' : 'turf';

}
