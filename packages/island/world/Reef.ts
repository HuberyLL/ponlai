// The reef: the terrain's rock standing through the sea's sand, as one function of the point.
//
// The bed under the sea is sand: a level flat a couple of metres down that falls away at its
// seaward edge, the brink (Terrain.ts). The reef is the terrain's rock standing through that sand,
// a part of the height map and never a mesh of its own: a platform whose top lies about a metre
// under the sea, built along the brink and out over the fall. So from above the sea has three
// levels with hard lines between them: the flat's pale sand, the reef's dark top and the deep past
// the reef's front.
//
// One rule draws all of it, its parameters changing smoothly over the floor:
// - The reef is a band along the flat's brink where the coast has reef enough (`amount`: much on
//   the island's swell side, little in the lee, and a noise leaves stretches bare away from the
//   swell side's middle). So every island has its reef on the side the swell comes from, about a
//   third of the way round, and the reef never closes into a ring. The band's sizes follow the
//   island's radius: it is most of the shallows' width there, behind a flat of sand.
// - The band's two sides differ, as a reef's do. Its back, toward the flat, wanders by tens of
//   metres with two noises (lobes and bays), slopes gently, and the sand lies up against it
//   (`sand`: the bed's apron, a little under the top), so the rock comes out of the sand over a few
//   decimetres. Its front, toward the sea, is steep and cut into spurs and grooves that run down
//   the fall: a noise averaged along the way out to sea (a line integral convolution, Cabral and
//   Leedom, SIGGRAPH 1993), so its streaks point seaward wherever the coast turns.
// - Passes of sand cut the band from the flat out to the sea, where a noise of the direction from
//   the world's centre crosses zero, as wide as another noise makes them; the bed in a pass is the
//   flat's. So a reef is a few large masses.
// - Behind the band, patch reefs stand on the flat where a noise passes a threshold: few, metres
//   to tens of metres across, their tops a little lower than the band's, the sand banked up round
//   them.
// - The top is level but for its relief, a little deeper toward the back of the band than at its
//   front, and holds pools of sand. Behind the front a wide band's top breaks up into rock and
//   pockets of sand: a hard front and a mottled back.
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

// The band, sized by the island (R, its radius) so a small island's reef is a large one's, smaller:
// the amounts of reef between which it gains its width; its width as a share of the shallows'
// (between two values by a noise of `shareSize` R) and at most (R, and m); the share of it that
// lies behind the flat's brink (the rest stands out over the fall) and the share of the flat, from
// the shore, that its back leaves as sand; the widths (R) under which a band is too thin to stand:
// across them `LIMIT` m come off its outline.
const BAND = { amount: [ 0.4, 0.5 ], share: [ 0.5, 0.8 ], shareSize: 1.2, most: 0.75, mostM: 48, back: 0.55, moat: 0.45, thin: [ 0.14, 0.2 ] } as const;
// The band's back: a broad noise's size (R), its reach as a share of the band's width and at most
// (R), and a fine noise's size and reach (m).
const BACK = { broad: 0.7, broadReach: 0.6, broadMost: 0.3, fine: 9, fineReach: 3 } as const;
// The spurs and grooves of the front: the noise's size (m), the step (m) between the five samples
// averaged along the way out to sea, and how far (m) they move the front.
const SPUR = { size: 6, step: 2.4, reach: 7 } as const;
// The passes: sand channels that cut the band from the flat out to the sea, so a reef is a few
// masses and never one slab. They lie where a noise of the direction from the world's centre
// crosses zero (`turns`: the radius of the circle the directions draw in the noise, so as many
// passes to a small island as to a large one), bent by a noise of the place (its share and its
// size, R); their width (R) at the width noise's two ends and that noise's size (R); the step (m)
// the noise's slope is taken over, and the distance from a pass's side (m) over which the bed comes
// back to the reef's apron.
const CHANNEL = { turns: 1.1, wind: 0.35, windSize: 0.6, width: [ 0.14, 0.42 ], widthSize: 0.8, step: 0.6, bank: 2.5 } as const;
// The patch reefs: their noise's size (m) and its thresholds at no reef and at much; the way across
// the flat between which they begin, the distances behind the band's back (m, negative: inside
// it) over which they end; the most a patch's inside reads (m), how much deeper its top lies than
// the band's (m), the plane's warp (a noise's size and reach, m), the amounts of reef between
// which a coast comes to have them, and how far (m) their outlines are drawn in, so that none is
// a crumb.
const PATCH = { size: 20, threshold: [ 0.4, 0.24 ], across: [ 0.3, 0.6 ], behind: [ - 2, 4 ], most: 6, deeper: 0.35, warp: 22, warpReach: 6, amount: [ 0.25, 0.45 ], trim: 1.2 } as const;
// The top (m): its depth under the sea at the front between two values by a noise of `crestSize`
// m, how much deeper it lies at the back of the band and the distances in from the front over
// which it gets there, its relief, the width of the rounded shoulder at the outline, and the
// slopes (rise over run) of the back and of the front, and the foot: from `footFrom` m outside
// the outline the rock falls away by `foot` times the square of the distance past it.
const TOP = { crest: [ 0.75, 1.15 ], crestSize: 60, back: 0.3, backRun: [ 3, 10 ], relief: 0.15, shoulder: 1.2, slope: [ 0.75, 1.15 ], foot: 0.1, footFrom: 8 } as const;
// The pools of sand in the top: their noise's size (m) and the window of it they fill, how far the
// rock sinks in one and how far under the top its sand lies (m), and how far inside the outline
// they begin and are whole (m), so a pool keeps a rim of rock.
const POOL = { size: 6.5, window: [ 0.57, 0.73 ], depth: 0.35, sand: 0.2, rim: [ 1.5, 3 ] } as const;
// The pockets: the sand that breaks up the top behind the reef's front, so a wide reef is a hard
// front with a mottled back. Their noise's size (R) and the window of it they fill, the distances
// in from the front (R) over which they begin and are whole, and how far inside the outline (m).
const POCKET = { size: 0.3, window: [ 0.44, 0.54 ], crest: [ 0.1, 0.22 ], rim: [ 2, 4.5 ] } as const;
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
/** How far past the flat's brink the reef's rock can stand over the bed (m): the band's front and
 * its foot down the fall. */
export const REEF_REACH = ( 1 - BAND.back ) * BAND.mostM + SPUR.reach + 12;

const lerp = ( a: number, b: number, t: number ) => a + ( b - a ) * t;
const smin = ( a: number, b: number, k: number ) => - smax( - a, - b, k );
const slow = ( x: number, z: number ) => Math.min( 1, Math.max( 0, 0.5 + 0.9 * fbm2( x, z, 2 ) ) );

// The passes' noise at a point: of the direction from the world's centre, bent by the place.
function pass( x: number, z: number, ox: number, oz: number, R: number ): number {

	const r = Math.sqrt( x * x + z * z ) + 1e-6, S = CHANNEL.windSize * R;
	return fbm2( CHANNEL.turns * x / r + ox - 12.7, CHANNEL.turns * z / r + oz + 44.2, 1 ) + CHANNEL.wind * fbm2( x / S + ox + 3.1, z / S + oz - 27.4, 1 );

}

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
 * distance (m); `q` the terrain's seaward coordinate, `edge` its value at the flat's brink and
 * `shallows` at the shallows' (m); `bed` the sand's depth there (m, positive); `amount` how much reef the coast has there (0 .. 1);
 * `surf` a beach's surf (0 .. 1); ( nx, nz ) the way out to sea (a unit vector); `R` the island's
 * radius (m).
 */
export function planReef( x: number, z: number, ox: number, oz: number, d: number, q: number, edge: number, shallows: number, bed: number, amount: number, surf: number, nx: number, nz: number, R: number, out: ReefPlan ): ReefPlan {

	out.inside = - LIMIT; out.rock = - bed - LIMIT; out.sand = bed; out.pool = 0;
	const crest = lerp( TOP.crest[ 0 ], TOP.crest[ 1 ], slow( x / TOP.crestSize + ox + 1.7, z / TOP.crestSize + oz - 4.2 ) );
	const none = Math.max( 1 - smoothstep( NONE.coast[ 0 ], NONE.coast[ 1 ], d ), 1 - smoothstep( NONE.least[ 0 ], NONE.least[ 1 ], bed - crest ), surf );
	if ( none >= 1 ) return out;

	// ---- the band: behind the flat's brink by its back's share, out over the fall by the rest
	const full = Math.min( BAND.mostM, BAND.most * R, shallows * smoothstep( BAND.amount[ 0 ], BAND.amount[ 1 ], amount ) * lerp( BAND.share[ 0 ], BAND.share[ 1 ], slow( x / ( BAND.shareSize * R ) + ox - 3.8, z / ( BAND.shareSize * R ) + oz + 8.5 ) ) );
	const front = ( 1 - BAND.back ) * full, back = Math.min( BAND.back * full, ( 1 - BAND.moat ) * edge ), stands = smoothstep( BAND.thin[ 0 ] * R, BAND.thin[ 1 ] * R, back + front );
	// (how far the point lies seaward of the band's back, and landward of its front)
	const b = q - edge + back + Math.min( BACK.broadMost * R, BACK.broadReach * ( back + front ) ) * fbm2( x / ( BACK.broad * R ) + ox + 2.6, z / ( BACK.broad * R ) + oz - 5.1, 2 ) + BACK.fineReach * fbm2( x / BACK.fine + 4.4, z / BACK.fine + 1.3, 2 );
	let f = edge + front - q;
	if ( stands > 0 && f < 0.5 * SPUR.reach + LIMIT && f > - REEF_REACH ) {

		let spur = 0;
		for ( let k = - 2; k <= 2; k ++ ) spur += fbm2( ( x + k * SPUR.step * nx ) / SPUR.size + ox + 21.3, ( z + k * SPUR.step * nz ) / SPUR.size + oz - 17.8, 1 );
		f += SPUR.reach * stands * spur / 5;

	}
	let band = smin( b, f, 1 ) - LIMIT * ( 1 - stands );

	// ---- the channels through the band
	let open = 0;
	if ( band > - CHANNEL.bank - 1 ) {

		const wide = R * lerp( CHANNEL.width[ 0 ], CHANNEL.width[ 1 ], slow( x / ( CHANNEL.widthSize * R ) + ox + 6.3, z / ( CHANNEL.widthSize * R ) + oz - 9.9 ) );
		const e = CHANNEL.step, c = pass( x, z, ox, oz, R ), cdx = ( pass( x + e, z, ox, oz, R ) - c ) / e, cdz = ( pass( x, z + e, ox, oz, R ) - c ) / e;
		const side = Math.abs( c ) / Math.sqrt( cdx * cdx + cdz * cdz + 1e-6 ) - 0.5 * wide;
		band = smin( band, side, 0.8 );
		open = 1 - smoothstep( 0, CHANNEL.bank, side );

	}

	// ---- the patch reefs behind the band
	const behind = smoothstep( PATCH.across[ 0 ], PATCH.across[ 1 ], q / edge ) * ( 1 - smoothstep( PATCH.behind[ 0 ], PATCH.behind[ 1 ], b ) ) * ( 1 - smoothstep( - 4, 0, q - edge ) ) * smoothstep( PATCH.amount[ 0 ], PATCH.amount[ 1 ], amount );
	let patch = - Infinity;
	// (the warped plane the patches and the pools are drawn in, so their outlines bend)
	const wx = x + PATCH.warpReach * fbm2( x / PATCH.warp + ox + 9.2, z / PATCH.warp + oz - 1.4, 2 ), wz = z + PATCH.warpReach * fbm2( x / PATCH.warp + ox - 8.2, z / PATCH.warp + oz + 3.7, 2 );
	if ( behind > 0 ) {

		const S = PATCH.size, e = CHANNEL.step, px = wx / S + ox + 31.4, pz = wz / S + oz + 15.9;
		const p = fbm2( px, pz, 2 ), pdx = ( fbm2( px + e / S, pz, 2 ) - p ) / e, pdz = ( fbm2( px, pz + e / S, 2 ) - p ) / e;
		patch = Math.min( PATCH.most, ( p - lerp( PATCH.threshold[ 0 ], PATCH.threshold[ 1 ], amount ) ) / Math.sqrt( pdx * pdx + pdz * pdz + 1e-4 ) - PATCH.trim ) - LIMIT * ( 1 - behind );

	}
	const isPatch = patch > band;
	const inside = Math.max( band, patch ) - LIMIT * none;
	out.inside = inside;

	// ---- the top, its pools, and the sides down from the outline
	const top = crest + ( isPatch ? PATCH.deeper : TOP.back * smoothstep( TOP.backRun[ 0 ], TOP.backRun[ 1 ], f ) ) + TOP.relief * fbm2( x / 2.1 + ox + 0.8, z / 2.1 + oz + 5.6, 2 );
	let pool = inside > POOL.rim[ 0 ] ? smoothstep( POOL.rim[ 0 ], POOL.rim[ 1 ], inside ) * smoothstep( POOL.window[ 0 ], POOL.window[ 1 ], slow( wx / POOL.size + ox - 2.2, wz / POOL.size + oz + 11.3 ) ) : 0;
	if ( ! isPatch && inside > POCKET.rim[ 0 ] && f > POCKET.crest[ 0 ] * R ) pool = Math.max( pool, smoothstep( POCKET.rim[ 0 ], POCKET.rim[ 1 ], inside ) * smoothstep( POCKET.crest[ 0 ] * R, POCKET.crest[ 1 ] * R, f )
		* smoothstep( POCKET.window[ 0 ], POCKET.window[ 1 ], slow( wx / ( POCKET.size * R ) + ox + 14.6, wz / ( POCKET.size * R ) + oz - 7.7 ) ) );
	const slope = isPatch ? TOP.slope[ 0 ] : lerp( TOP.slope[ 0 ], TOP.slope[ 1 ], smoothstep( - 1.5, 1.5, b - f ) );
	// (a smooth maximum with zero: level inside the shoulder, the slope's own line outside it)
	// (and past `footFrom` m outside it the rock falls away faster and faster, so the reef's foot
	// never comes up through the bed again farther down the fall)
	const outside = smax( - inside, 0, TOP.shoulder ), foot = Math.max( 0, outside - TOP.footFrom );
	out.rock = - top - slope * outside - TOP.foot * foot * foot - POOL.depth * pool;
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
	deep: number; // 0 the flat's shore side .. 1 the shallows' edge
	facing: number; // 0 .. 1 how far round to the island's swell side the point lies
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
