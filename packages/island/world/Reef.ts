// The reef: bodies of reef rock that stand on the sea's bed, as one function of the point.
//
// The bed under the sea is sand that only deepens (Terrain.ts). The reef is what stands up from it
// in the shallows: flat-topped bodies of reef rock with steep sides, solids of their own on the
// sand, never a rise of the bed. Where the floor has much reef the bodies join into a reef flat
// with pools and channels of sand in it; where it has less they break up into patch reefs, and by
// the shallows' edge only single knolls are left. Sand lies between them everywhere, and they never
// close into a ring round the island.
//
// One rule draws all of it, its parameters changing smoothly over the floor, with no kinds and no
// borders between them:
// - A noise over a plane warped by two more noises is the reef's ground plan: a body is where the
//   noise passes a threshold. So an outline has lobes and bays and no straight side, the bodies
//   come in every size, and a large one has holes in it.
// - How much reef a place has (`share`) sets the threshold: with a high share the bodies join and
//   the sand is left as pools, with a low one single bodies stand far apart. The share is high off
//   the rock coast and the coast that faces the swell and low off a beach in the lee; it falls
//   going out across the shallows, and two slow noises move it: one over tens of metres, which
//   clusters the bodies, and one as wide as the island, which leaves whole stretches of the coast
//   nearly bare.
// - Channels of sand run through the reef along the lines where a third noise crosses zero, so they
//   wander, branch and never run one way; a fourth noise sets their width along them and closes
//   them in places, so a channel starts and ends as a reef flat's do.
// - A body's top lies at the reef flat's level (`crest`, about a metre under the sea) where the bed
//   is shallow, and no more than `rise` over the bed where it is deep, so it follows the bed down
//   and the outer bodies' tops are darker from above. A body the bed leaves under half a metre of
//   height is none: the sand in a beach's surf and against the shore stays clean.
//
// A point's distance inside an outline (`inside`) is the noise's value over its slope there, which
// is right at the outline and an estimate away from it: the shoulder and the sides (the solid's)
// read it within a couple of metres of the outline alone.
//
// The reef reads the terrain's rasters and the land's distance alone, so every chunk gets the same
// bits at a point (Chunks.ts). Exact arithmetic only (+ - * /, square roots, floor; the noise from
// render/data.ts).

import { fbm2, noise3, smax, smoothstep } from '../../render/data.ts';
import { swellFacing, terrainAt, terrainSample, type TerrainGrids, type TerrainSample } from './Terrain.ts';
import { groundDistance, type Footprint } from './WorldShapes.ts';
import type { SDF } from './types.ts';

// The ground plan's noise: its size (m), the thresholds at a share of none and of all (the noise
// lies within about 0.5 of zero), and the step (m) its slope is taken over. The way across the
// shallows (Terrain.ts `across`) between which the reef goes from its shallow end to its deep end.
const BODY = { size: 15, threshold: [ 0.3, - 0.25 ], step: 0.6, across: [ 0.3, 0.95 ] } as const;
// How much reef a place has: off a beach in the lee and off the rock or facing the swell; its
// scale at the shallow end and at the deep end; how much the clustering noise moves it and that
// noise's size (m); the least the island-wide noise leaves of it, that noise's size (a share of the
// island's radius) and the window of it that leaves a stretch bare; and the facing (Terrain.ts
// `swellFacing`) over which a coast comes to count as facing the swell.
const SHARE = { coast: [ 0.15, 1 ], scale: [ 1.1, 0.45 ], cluster: 0.5, clusterSize: 45, bare: 0.15, bareSize: 0.9, bareWindow: [ 0.35, 0.6 ], facing: [ 0.2, 0.8 ] } as const;
// The channels: their noise's size (m), their width (m) at the width noise's two ends (negative:
// closed), how much wider they are at the deep end, and the width noise's size (m).
const CHANNEL = { size: 24, width: [ - 2.5, 5 ], deeper: 1.5, widthSize: 17 } as const;
// The plane's warp: a broad noise's size and reach (m) and a fine one's.
const WARP = { broad: 22, broadReach: 9, fine: 4, fineReach: 1.8 } as const;
// The top (m): the reef flat's depth under the sea between two values by a slow noise, the most a
// body stands over the bed likewise and how much more for each metre of depth past `from` (a knoll
// in deep water stands taller, so its top still shows from above), the least height a body has,
// the shoulder's drop at the outline and how far in it reaches, and the top's own relief.
const TOP = { crest: [ 0.9, 1.3 ], rise: [ 1.5, 2.6 ], taller: 0.35, from: 3, least: [ 0.45, 0.95 ], shoulder: 0.3, shoulderRun: 1.3, relief: 0.2 } as const;
// Where no reef stands: within `coast` m of the land (the cliff's foot and its fallen blocks), in a
// beach's surf (Terrain.ts), below `deep` m of depth and past the shallows' edge (m either side of
// it). Each takes `LIMIT` m off the bodies' outlines across its band, so an outline that meets one
// is worn back, not cut.
const NONE = { coast: [ 3.5, 7 ], deep: [ 8.5, 10 ], edge: [ - 3, 3 ] } as const;
const LIMIT = 8;
// The solid: how much a body's outline widens for each metre down its side (its sides lean out
// to the foot, steeply), how far under the bed its foot lies (m), and the sides' own relief (m).
const SOLID = { lean: 0.3, foot: 0.5, relief: 0.28 } as const;
// How far in from a body's outline its rim reaches (m): where most grows on it (the material's
// thick turf, the corals).
const RIM = 1.6;
// The pools of sand in a body's top: their noise's size (m, on the warped plane, so a pool's outline
// bends as the bodies' do) and the window of it they fill, how deep they sink (m, and at most this
// share of the body's height), and how far inside the outline they begin and are whole (m), so a
// pool keeps a rim of rock.
const POOL = { size: 6.5, window: [ 0.57, 0.73 ], depth: 0.35, share: 0.5, rim: [ 1, 2.2 ] } as const;
/** The heights (m) every body lies between: under the deepest bed that carries one, and over the
 * highest top. */
export const REEF_BOTTOM = - ( NONE.deep[ 1 ] + SOLID.foot + 0.5 ), REEF_TOP = - 0.5;

const lerp = ( a: number, b: number, t: number ) => a + ( b - a ) * t;
const smin = ( a: number, b: number, k: number ) => - smax( - a, - b, k );
const slow = ( x: number, z: number ) => Math.min( 1, Math.max( 0, 0.5 + 0.9 * fbm2( x, z, 2 ) ) );

/** The reef at a point. */
export interface ReefSample {
	inside: number; // how far inside a body's outline the point lies (m, an estimate away from it; negative outside, at least -REEF_LIMIT)
	top: number; // the body's top there (m above the sea's level); the bed's level where no body is near
	rise: number; // the top's height over the bed (m)
	share: number; // 0 .. 1 how much reef the place has
	deep: number; // 0 the reef's shallow end (the reef flat) .. 1 its deep end (the knolls)
	facing: number; // 0 .. 1 how much the coast near by faces the swell
	pool: number; // 0 .. 1 a pool of sand in the body's top
	rim: number; // 1 at a body's outline .. 0 from `RIM` m inside it
}
export const reefSample = (): ReefSample => ( { inside: - LIMIT, top: 0, rise: 0, share: 0, deep: 0, facing: 0, pool: 0, rim: 0 } );
/** The least `inside` reads (m): far from every body. */
export const REEF_LIMIT = LIMIT;

/** The reef at ( x, z ) into `out`, from the terrain's sample `t` there (Terrain.ts `terrainAt`);
 * `d` is the land's signed distance (m). */
export function reefAt( g: TerrainGrids, t: TerrainSample, d: number, x: number, z: number, out: ReefSample ): ReefSample {

	const depth = - t.height, { ox, oz } = g.draw, R = g.R;
	out.inside = - LIMIT; out.top = t.height; out.rise = 0; out.share = 0; out.deep = 0; out.facing = 0; out.pool = 0; out.rim = 0;
	if ( d < NONE.coast[ 0 ] || depth < TOP.crest[ 0 ] + TOP.least[ 0 ] || depth > NONE.deep[ 1 ] || t.edge > NONE.edge[ 1 ] ) return out;

	// ---- the top: the reef flat's level, or the most a body stands over the bed
	const crest = lerp( TOP.crest[ 0 ], TOP.crest[ 1 ], slow( x / 60 + ox + 1.7, z / 60 + oz - 4.2 ) );
	const most = lerp( TOP.rise[ 0 ], TOP.rise[ 1 ], slow( x / 38 + ox - 7.3, z / 38 + oz + 2.9 ) ) + TOP.taller * Math.max( 0, depth - TOP.from );
	const rise = smin( depth - crest, most, 0.4 );

	// ---- what the limits take off the outlines
	const surf = smoothstep( 0.2, 0.6, t.beach ) * ( 1 - smoothstep( 10, 18, d ) );
	const none = Math.max( 1 - smoothstep( NONE.coast[ 0 ], NONE.coast[ 1 ], d ), 1 - smoothstep( TOP.least[ 0 ], TOP.least[ 1 ], rise ),
		smoothstep( NONE.deep[ 0 ], NONE.deep[ 1 ], depth ), smoothstep( NONE.edge[ 0 ], NONE.edge[ 1 ], t.edge ), surf );
	if ( none >= 1 ) return out;

	// ---- how much reef the place has
	const deep = smoothstep( BODY.across[ 0 ], BODY.across[ 1 ], t.across );
	const facing = smoothstep( SHARE.facing[ 0 ], SHARE.facing[ 1 ], swellFacing( g, x, z ) );
	const bare = lerp( SHARE.bare, 1, smoothstep( SHARE.bareWindow[ 0 ], SHARE.bareWindow[ 1 ], slow( x / ( SHARE.bareSize * R ) + ox + 9.4, z / ( SHARE.bareSize * R ) + oz + 6.1 ) ) );
	const share = lerp( SHARE.coast[ 0 ], SHARE.coast[ 1 ], Math.max( 1 - t.wide, facing ) ) * bare * lerp( SHARE.scale[ 0 ], SHARE.scale[ 1 ], deep )
		+ SHARE.cluster * ( slow( x / SHARE.clusterSize + ox - 3.8, z / SHARE.clusterSize + oz + 8.5 ) - 0.5 );
	out.share = Math.min( 1, Math.max( 0, share ) ); out.deep = deep; out.facing = facing;

	// ---- the bodies: where the ground plan's noise passes the share's threshold, in the warped plane
	const wx = x + WARP.broadReach * fbm2( x / WARP.broad + ox + 2.6, z / WARP.broad + oz - 5.1, 2 ) + WARP.fineReach * fbm2( x / WARP.fine + 4.4, z / WARP.fine + 1.3, 2 );
	const wz = z + WARP.broadReach * fbm2( x / WARP.broad + ox - 8.2, z / WARP.broad + oz + 3.7, 2 ) + WARP.fineReach * fbm2( x / WARP.fine - 6.9, z / WARP.fine + 7.7, 2 );
	const e = BODY.step, S = BODY.size, bx = wx / S + ox + 31.4, bz = wz / S + oz + 15.9;
	// (two octaves: a third breaks the outlines up into crumbs a metre or two across)
	const b = fbm2( bx, bz, 2 ), bdx = ( fbm2( bx + e / S, bz, 2 ) - b ) / e, bdz = ( fbm2( bx, bz + e / S, 2 ) - b ) / e;
	let inside = ( b - lerp( BODY.threshold[ 0 ], BODY.threshold[ 1 ], share ) ) / Math.sqrt( bdx * bdx + bdz * bdz + 1e-4 );
	if ( inside <= - LIMIT ) return out;

	// ---- the channels: along the zero lines of their noise, as wide as the width noise makes them
	const width = lerp( CHANNEL.width[ 0 ], CHANNEL.width[ 1 ], slow( x / CHANNEL.widthSize + ox + 6.3, z / CHANNEL.widthSize + oz - 9.9 ) ) + CHANNEL.deeper * deep;
	if ( width > - 2 && inside > - 2 ) {

		const C = CHANNEL.size, cx = wx / C + ox - 12.7, cz = wz / C + oz + 44.2;
		const c = fbm2( cx, cz, 2 ), cdx = ( fbm2( cx + e / C, cz, 2 ) - c ) / e, cdz = ( fbm2( cx, cz + e / C, 2 ) - c ) / e;
		inside = smin( inside, Math.abs( c ) / Math.sqrt( cdx * cdx + cdz * cdz + 1e-4 ) - 0.5 * width, 0.8 );

	}
	inside -= LIMIT * none;
	out.inside = Math.min( LIMIT, Math.max( - LIMIT, inside ) );

	// ---- the top: level but for its relief and its pools, rounded off over the shoulder at the outline
	const shoulder = 1 - smoothstep( 0, TOP.shoulderRun, inside );
	const pool = inside > POOL.rim[ 0 ] ? smoothstep( POOL.rim[ 0 ], POOL.rim[ 1 ], inside ) * smoothstep( POOL.window[ 0 ], POOL.window[ 1 ], slow( wx / POOL.size + ox - 2.2, wz / POOL.size + oz + 11.3 ) ) : 0;
	out.pool = pool;
	out.rim = 1 - smoothstep( 0, RIM, inside );
	out.rise = rise - TOP.shoulder * shoulder * shoulder + TOP.relief * fbm2( x / 2.1 + ox + 0.8, z / 2.1 + oz + 5.6, 2 ) - Math.min( POOL.depth, POOL.share * rise ) * pool;
	out.top = t.height + out.rise;
	return out;

}

/**
 * The reef's solid over a footprint: negative inside a body. A body is what lies under its top,
 * inside its outline (which widens going down: the sides lean out to the foot) and above its foot,
 * a little under the bed, so every body is closed and stands in the sand. Every value is a function
 * of the point (the terrain's rasters and the footprint's distance), so the chunks mesh it alike
 * (Chunks.ts). `tint` tells the material the top's parts: 0.5 the plain top, up to 1 at the rim, down
 * to 0 in a pool of sand.
 */
export function makeReefSDF( fp: Footprint ): SDF {

	const t = terrainSample(), r = reefSample();
	// the last column asked: the mesher samples a column at a time
	let lx = NaN, lz = NaN;
	const column = ( x: number, z: number ) => {

		if ( x === lx && z === lz ) return;
		const d = groundDistance( fp, x, z );
		reefAt( fp.terrain, terrainAt( fp.terrain, d, x, z, t ), d, x, z, r );
		lx = x; lz = z;

	};
	const sdf: SDF = ( x, y, z ) => {

		if ( y > REEF_TOP ) return y - REEF_TOP + 0.25;
		column( x, z );
		const under = r.top - y;
		const side = r.inside + SOLID.lean * Math.max( 0, under ) + SOLID.relief * noise3( x * 0.45, y * 0.9, z * 0.45 );
		return Math.max( - under, - side, t.height - SOLID.foot - y );

	};
	sdf.tint = ( x, _y, z ) => {

		column( x, z );
		return r.pool > 0 ? 0.5 - 0.5 * r.pool : 0.5 + 0.5 * r.rim;

	};
	return sdf;

}
