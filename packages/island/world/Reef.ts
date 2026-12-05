// The reef: the terrain's rock standing through the sea's sand, as one function of the point.
//
// The bed under the sea is sand: a level floor a couple of metres down (the lagoon) that falls away
// at its seaward edge (Terrain.ts). The reef is the terrain's rock standing through that sand, a
// part of the height map and never a mesh of its own: a platform whose top lies about a metre under
// the sea, built along the edge of the lagoon's floor and out over the fall. So from above the sea
// has three levels with hard lines between them: the lagoon's pale floor, the reef's dark top and
// the deep past the reef's front.
//
// One rule draws all of it, its parameters changing smoothly over the floor:
// - The reef is a band along the lagoon's edge, as wide as the coast there has reef (`amount`: much
//   where the coast faces the swell, some off the rock in the lee, none off a beach in the lee, and
//   an island-wide noise leaves whole stretches bare). Where the amount is low the band has no
//   width: the reef comes in arcs with open sea between them and never closes into a ring.
// - The band's two sides differ, as a reef's do. Its back, toward the lagoon, wanders by tens of
//   metres with two noises (lobes and bays), slopes gently, and the sand lies up against it
//   (`sand`: the bed's apron, a little under the top), so the rock comes out of the sand over a few
//   decimetres. Its front, toward the sea, is steep and cut into spurs and grooves that run down
//   the fall: a noise averaged along the way out to sea (a line integral convolution, Cabral and
//   Leedom, SIGGRAPH 1993), so its streaks point seaward wherever the coast turns.
// - Channels of sand cut through the band along the lines where a noise crosses zero, as wide as
//   another noise makes them and closed in places; the bed in a channel is the lagoon's.
// - Behind the band, patch reefs stand in the lagoon where a noise passes a threshold: few, metres
//   to tens of metres across, their tops a little lower than the band's, the sand banked up round
//   them.
// - The top is level but for its relief, a little deeper toward the back of the band than at its
//   front, and holds pools of sand.
//
// A point's distance inside the reef's outline (`inside`) is exact across the band (it is measured
// along the terrain's seaward coordinate) and, for a patch, the noise's value over its slope: right
// at the outline and an estimate away from it.
//
// The reef reads the terrain's fields at the point alone, so every chunk gets the same bits
// (Chunks.ts). Exact arithmetic only (+ - * /, square roots, floor; the noise from render/data.ts).

import { fbm2, smax, smoothstep } from '../../render/data.ts';
import type { TerrainGrids, TerrainSample } from './Terrain.ts';
import type { Footprint } from './WorldShapes.ts';
import type { SDF } from './types.ts';

// The band: the amounts of reef between which it gains its width; its width as a share of the
// shallows' (between two values by a noise of `shareSize` m) and at most (m); the share of it that
// lies behind the lagoon's edge (the rest stands out over the fall); the widths (m) under which a
// band is too thin to stand: across them `LIMIT` m come off its outline.
const BAND = { amount: [ 0.3, 0.75 ], share: [ 0.3, 0.55 ], shareSize: 50, most: 32, back: 0.55, thin: [ 5, 10 ] } as const;
// The band's back: a broad noise's size (m), its reach as a share of the band's back and at most
// (m), and a fine noise's size and reach (m).
const BACK = { broad: 30, broadReach: 0.9, broadMost: 10, fine: 9, fineReach: 3 } as const;
// The spurs and grooves of the front: the noise's size (m), the step (m) between the five samples
// averaged along the way out to sea, and how far (m) they move the front.
const SPUR = { size: 6, step: 2.4, reach: 7 } as const;
// The channels: their noise's size (m), their width (m) at the width noise's two ends (negative:
// closed), the width noise's size (m), the step (m) their noise's slope is taken over, and the
// distance from a channel's side (m) over which the bed comes back to the reef's apron.
const CHANNEL = { size: 40, width: [ - 3, 6 ], widthSize: 17, step: 0.6, bank: 2.5 } as const;
// The patch reefs: their noise's size (m) and its thresholds at no reef and at much; the way across
// the lagoon between which they begin, the distances behind the band's back (m, negative: inside
// it) over which they end; the most a patch's inside reads (m), how much deeper its top lies than
// the band's (m), and the plane's warp (a noise's size and reach, m).
const PATCH = { size: 20, threshold: [ 0.4, 0.24 ], across: [ 0.3, 0.6 ], behind: [ - 2, 4 ], most: 6, deeper: 0.35, warp: 22, warpReach: 6 } as const;
// The top (m): its depth under the sea at the front between two values by a noise of `crestSize`
// m, how much deeper it lies at the back of the band and the distances in from the front over
// which it gets there, its relief, the width of the rounded shoulder at the outline, and the
// slopes (rise over run) of the back and of the front.
const TOP = { crest: [ 0.75, 1.15 ], crestSize: 60, back: 0.3, backRun: [ 3, 10 ], relief: 0.15, shoulder: 1.2, slope: [ 0.75, 1.15 ] } as const;
// The pools of sand in the top: their noise's size (m) and the window of it they fill, how far the
// rock sinks in one and how far under the top its sand lies (m), and how far inside the outline
// they begin and are whole (m), so a pool keeps a rim of rock.
const POOL = { size: 6.5, window: [ 0.57, 0.73 ], depth: 0.35, sand: 0.2, rim: [ 1.5, 3 ] } as const;
// The sand against the reef: how far under the top the apron lies (m), and how far out from the
// band's back and from a patch (m) the bed rises to it.
const APRON = { under: 0.45, run: 7, patchRun: 4 } as const;
// Where no reef stands: within `coast` m of the land (the cliff's foot and its fallen blocks), in a
// beach's surf (Terrain.ts), and where the bed leaves it less than `least` m to stand. Each takes
// `LIMIT` m off the outline across its band, so an outline that meets one is worn back, not cut.
const NONE = { coast: [ 6, 11 ], least: [ 0.4, 0.8 ] } as const;
const LIMIT = 8;
// How far in from the outline the reef's rim reaches (m): where most grows on it.
const RIM = 1.6;

/** The least `inside` reads far from the reef (m). */
export const REEF_LIMIT = LIMIT;
/** How near the land the reef comes at the nearest (m). */
export const REEF_COAST = NONE.coast[ 0 ];
/** How far past the lagoon's edge the reef's rock can stand over the bed (m): the band's front and
 * its foot down the fall. */
export const REEF_REACH = ( 1 - BAND.back ) * BAND.most + SPUR.reach + 12;

const lerp = ( a: number, b: number, t: number ) => a + ( b - a ) * t;
const smin = ( a: number, b: number, k: number ) => - smax( - a, - b, k );
const slow = ( x: number, z: number ) => Math.min( 1, Math.max( 0, 0.5 + 0.9 * fbm2( x, z, 2 ) ) );

/** The reef's plan at a point, for the terrain. */
export interface ReefPlan {
	inside: number; // how far inside the reef's outline the point lies (m; negative outside, -REEF_LIMIT or less far from it)
	rock: number; // the reef's rock there (m above the sea's level; far under the bed away from the reef)
	sand: number; // the bed's depth there with the reef's apron and pools (m, positive)
	pool: number; // 0 .. 1 a pool of sand in the top
}
export const reefPlan = (): ReefPlan => ( { inside: - LIMIT, rock: 0, sand: 0, pool: 0 } );

/**
 * The reef's plan at ( x, z ) into `out`. `ox`, `oz` are the world's noise offsets; `d` the land's
 * distance (m); `q` the terrain's seaward coordinate, `edge` its value at the lagoon's edge and
 * `shallows` at the shallows' (m); `bed` the sand's depth there (m, positive); `amount` how much reef the coast has there (0 .. 1);
 * `surf` a beach's surf (0 .. 1); ( nx, nz ) the way out to sea (a unit vector).
 */
export function planReef( x: number, z: number, ox: number, oz: number, d: number, q: number, edge: number, shallows: number, bed: number, amount: number, surf: number, nx: number, nz: number, out: ReefPlan ): ReefPlan {

	out.inside = - LIMIT; out.rock = - bed - LIMIT; out.sand = bed; out.pool = 0;
	const crest = lerp( TOP.crest[ 0 ], TOP.crest[ 1 ], slow( x / TOP.crestSize + ox + 1.7, z / TOP.crestSize + oz - 4.2 ) );
	const none = Math.max( 1 - smoothstep( NONE.coast[ 0 ], NONE.coast[ 1 ], d ), 1 - smoothstep( NONE.least[ 0 ], NONE.least[ 1 ], bed - crest ), surf );
	if ( none >= 1 ) return out;

	// ---- the band: behind the lagoon's edge by its back's share, out over the fall by the rest
	const width = Math.min( BAND.most, shallows * smoothstep( BAND.amount[ 0 ], BAND.amount[ 1 ], amount ) * lerp( BAND.share[ 0 ], BAND.share[ 1 ], slow( x / BAND.shareSize + ox - 3.8, z / BAND.shareSize + oz + 8.5 ) ) );
	const back = BAND.back * width, stands = smoothstep( BAND.thin[ 0 ], BAND.thin[ 1 ], width );
	// (how far the point lies seaward of the band's back, and landward of its front)
	const b = q - edge + back + Math.min( BACK.broadMost, BACK.broadReach * back ) * fbm2( x / BACK.broad + ox + 2.6, z / BACK.broad + oz - 5.1, 2 ) + BACK.fineReach * fbm2( x / BACK.fine + 4.4, z / BACK.fine + 1.3, 2 );
	let f = edge + width - back - q;
	if ( stands > 0 && f < 0.5 * SPUR.reach + LIMIT && f > - REEF_REACH ) {

		let spur = 0;
		for ( let k = - 2; k <= 2; k ++ ) spur += fbm2( ( x + k * SPUR.step * nx ) / SPUR.size + ox + 21.3, ( z + k * SPUR.step * nz ) / SPUR.size + oz - 17.8, 1 );
		f += SPUR.reach * stands * spur / 5;

	}
	let band = smin( b, f, 1 ) - LIMIT * ( 1 - stands );

	// ---- the channels through the band
	let open = 0;
	if ( band > - CHANNEL.bank - 1 ) {

		const wide = lerp( CHANNEL.width[ 0 ], CHANNEL.width[ 1 ], slow( x / CHANNEL.widthSize + ox + 6.3, z / CHANNEL.widthSize + oz - 9.9 ) );
		if ( wide > - 2 ) {

			const C = CHANNEL.size, e = CHANNEL.step, cx = x / C + ox - 12.7, cz = z / C + oz + 44.2;
			const c = fbm2( cx, cz, 2 ), cdx = ( fbm2( cx + e / C, cz, 2 ) - c ) / e, cdz = ( fbm2( cx, cz + e / C, 2 ) - c ) / e;
			const side = Math.abs( c ) / Math.sqrt( cdx * cdx + cdz * cdz + 1e-4 ) - 0.5 * wide;
			band = smin( band, side, 0.8 );
			open = 1 - smoothstep( 0, CHANNEL.bank, side );

		}

	}

	// ---- the patch reefs behind the band
	const behind = smoothstep( PATCH.across[ 0 ], PATCH.across[ 1 ], q / edge ) * ( 1 - smoothstep( PATCH.behind[ 0 ], PATCH.behind[ 1 ], b ) ) * ( 1 - smoothstep( - 4, 0, q - edge ) );
	let patch = - Infinity;
	// (the warped plane the patches and the pools are drawn in, so their outlines bend)
	const wx = x + PATCH.warpReach * fbm2( x / PATCH.warp + ox + 9.2, z / PATCH.warp + oz - 1.4, 2 ), wz = z + PATCH.warpReach * fbm2( x / PATCH.warp + ox - 8.2, z / PATCH.warp + oz + 3.7, 2 );
	if ( behind > 0 ) {

		const S = PATCH.size, e = CHANNEL.step, px = wx / S + ox + 31.4, pz = wz / S + oz + 15.9;
		const p = fbm2( px, pz, 2 ), pdx = ( fbm2( px + e / S, pz, 2 ) - p ) / e, pdz = ( fbm2( px, pz + e / S, 2 ) - p ) / e;
		patch = Math.min( PATCH.most, ( p - lerp( PATCH.threshold[ 0 ], PATCH.threshold[ 1 ], amount ) ) / Math.sqrt( pdx * pdx + pdz * pdz + 1e-4 ) ) - LIMIT * ( 1 - behind );

	}
	const isPatch = patch > band;
	const inside = Math.max( band, patch ) - LIMIT * none;
	out.inside = inside;

	// ---- the top, its pools, and the sides down from the outline
	const top = crest + ( isPatch ? PATCH.deeper : TOP.back * smoothstep( TOP.backRun[ 0 ], TOP.backRun[ 1 ], f ) ) + TOP.relief * fbm2( x / 2.1 + ox + 0.8, z / 2.1 + oz + 5.6, 2 );
	const pool = inside > POOL.rim[ 0 ] ? smoothstep( POOL.rim[ 0 ], POOL.rim[ 1 ], inside ) * smoothstep( POOL.window[ 0 ], POOL.window[ 1 ], slow( wx / POOL.size + ox - 2.2, wz / POOL.size + oz + 11.3 ) ) : 0;
	const slope = isPatch ? TOP.slope[ 0 ] : lerp( TOP.slope[ 0 ], TOP.slope[ 1 ], smoothstep( - 1.5, 1.5, b - f ) );
	// (a smooth maximum with zero: level inside the shoulder, the slope's own line outside it)
	out.rock = - top - slope * smax( - inside, 0, TOP.shoulder ) - POOL.depth * pool;
	out.pool = pool;

	// ---- the sand: banked up against the band's back and round a patch, level in a pool
	const apron = Math.max( smoothstep( - APRON.run, 1, b ) * smoothstep( - 1, 3, f ) * stands * ( 1 - open ), smoothstep( - APRON.patchRun, 0.5, patch ) ) * ( 1 - none );
	let sand = lerp( bed, Math.min( bed, top + APRON.under ), apron );
	if ( pool > 0 ) sand = lerp( sand, Math.min( sand, top + POOL.sand ), pool );
	out.sand = sand;
	return out;

}

/** The reef at a point, for what lives on it. */
export interface ReefSample {
	inside: number; // how far inside the reef's outline the point lies (m; negative outside, -REEF_LIMIT or less far from it)
	top: number; // the ground there (m above the sea's level): the reef's top inside its outline
	rise: number; // how far the reef's rock stands over the sand there (m)
	share: number; // 0 .. 1 how much reef the coast has there
	deep: number; // 0 the lagoon's shore side .. 1 the shallows' edge
	facing: number; // 0 .. 1 how much the coast near by faces the swell
	pool: number; // 0 .. 1 a pool of sand in the top
	rim: number; // 1 at the outline .. 0 from `RIM` m inside it
}
export const reefSample = (): ReefSample => ( { inside: - LIMIT, top: 0, rise: 0, share: 0, deep: 0, facing: 0, pool: 0, rim: 0 } );

/** The reef at a point into `out`, from the terrain's sample `t` there (Terrain.ts `terrainAt`). */
export function reefAt( _g: TerrainGrids, t: TerrainSample, _d: number, _x: number, _z: number, out: ReefSample ): ReefSample {

	out.inside = Math.max( - LIMIT, t.reef ); out.top = t.height; out.rise = Math.max( 0, t.rock - t.sand );
	out.share = t.reefAmount; out.deep = smoothstep( 0.3, 0.95, t.across ); out.facing = t.facing;
	out.pool = t.reefPool; out.rim = t.reef > - LIMIT ? 1 - smoothstep( 0, RIM, t.reef ) : 0;
	return out;

}

/** The heights (m) the reef's own mesh lay between. */
export const REEF_BOTTOM = - 12, REEF_TOP = - 0.5;

/**
 * The reef's own solid: none. The reef is the terrain's rock (Terrain.ts), drawn by the floor's
 * tiles; the field is positive everywhere, so its mesh is empty.
 */
export function makeReefSDF( _fp: Footprint ): SDF {

	const sdf: SDF = () => 1;
	sdf.tint = () => 0.5;
	return sdf;

}
