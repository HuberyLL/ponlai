// The reef: the island's platform of rock under the sea and the sand in its lows.
//
// It is one function of the point, read by the terrain (Terrain.ts).
//
// The island stands on a platform of reef rock that runs all the way round it. The platform is
// drawn as a reef grows: in zones from the shore to the open sea, each at its own depth.
// - Behind the shore's first metres lies the moat: a floor of sand a few metres down, the deepest
//   of the platform, with a few patch reefs standing in it.
// - Seaward of it the rock comes up through the sand, first as a net of ridges and separate masses
//   (the back reef), then as the reef flat: rock a metre or two down whose lows hold sand.
// - The crest is the platform's seaward rim and its shallowest part, under a metre down.
// - Past the crest the fore reef falls away, cut into spurs and grooves that run down the slope, to
//   a terrace some metres down; from the terrace's edge the bed falls to the deep floor
//   (Terrain.ts).
// Two layers make all of it, as on the land: the rock, and the sand that lies in the rock's lows.
// The rock's tops reach an envelope, the depth a reef grows up to in that zone, and between its
// masses the rock is low; the sand's level is a smooth field that lies under the tops and over the
// lows. So a pool of sand has the outline the rock's own relief gives it, and the share of the
// floor that is rock is the share of a noise over a threshold (`cover`), which changes by zone and
// round the island: much rock and a whole crest on the swell's side, more sand and a broken crest
// in the lee.
// Passes cut the platform from the moat out to the sea, where a noise of the direction from the
// world's centre crosses zero: channels of sand that deepen seaward. A few holes, metres deeper
// than the floor round them, lie in the flat.
//
// A point's distance inside the reef's outline (`inside`) is an estimate from how far the rock
// stands over the sand there: right in sign, and about right in metres near the outline.
//
// The reef reads the terrain's fields at the point alone, so every chunk gets the same bits
// (Chunks.ts). Exact arithmetic only (+ - * /, square roots, floor; the noise from render/data.ts).

import { fbm2, smax, smoothstep } from '../../render/data.ts';
import type { TerrainGrids, TerrainSample } from './Terrain.ts';

// The crest (m): its depth between two values by a noise of `size` m, how much deeper it lies in
// the lee, and the least depth any rock of the reef has (the floor's tiles draw what lies under
// the sea, Bathymetry.ts OPEN_TOP).
const CREST = { depth: [ 0.6, 0.95 ], size: 60, lee: 0.5, least: 0.5 } as const;
// The fore reef: its run from the crest to the terrace's edge (a share of the island's radius,
// between two lengths, m); the slope (rise over run) it falls at from the crest and the width (m)
// the crest's edge is rounded over; the terrace's depth (m, between two values by a noise of
// `terraceSize` m), its own slope and the width (m) of the join between the two; the depths about
// the terrace's (m) across which the sand comes to lie over the rock, a noise's reach and size
// (m) that make that line ragged, and how far over the rock the sand lies (m).
const FORE = { run: [ 0.32, 11, 24 ], slope: 0.7, round: 2.5, terrace: [ 6, 8 ], terraceSize: 50, shelf: 0.06, join: 1.2, bury: [ - 1, 2.5 ], ragged: 1.2, raggedSize: 9, over: 0.4 } as const;
// The spurs and grooves: a noise averaged along the way out to sea (a line integral convolution,
// Cabral and Leedom, SIGGRAPH 1993), so its streaks point seaward wherever the coast turns. Its
// size (m), the step (m) between the five samples, how far (m) it moves the crest's line, how deep
// (m) a groove is cut, the window of the noise a groove fills, how far behind the crest (m) the
// grooves begin, and the share of a groove's depth at which its sand lies.
const SPUR = { size: 6, step: 2.4, reach: 10, groove: 1.6, window: [ 0.02, 0.3 ], back: 8, sand: 0.75 } as const;
// The rock's tops (m), by the way in from the crest (0 at the crest .. 1 at the shore): how much
// deeper they lie behind the crest and again in the moat, and the bands of the way in over which
// they get there; a broad swell of the tops, lumps and a fine relief, each a noise's reach and size.
const TOP = { back: 0.8, backBand: [ 0.03, 0.5 ], moat: 0.9, moatBand: [ 0.45, 0.8 ], swell: 0.8, swellSize: 17, lumps: 0.3, lumpSize: 6, relief: 0.2, reliefSize: 2.1 } as const;
// The sand (m): how far under the rock's tops it lies in the flat's pools, near the crest and far
// behind it, and the band of the way in between the two; the moat's depth between two values by a
// noise of `moatSize` m and the band over which the sand goes down to it; and how far under the
// sand the rock lies between its masses.
const SAND = { pond: [ 0.6, 1.5 ], pondBand: [ 0.05, 0.4 ], moat: [ 2.5, 3.8 ], moatSize: 60, moatBand: [ 0.45, 0.75 ], under: 1.2 } as const;
// The rock's share of the floor in the crest, the flat and the moat, each in the lee and on the
// swell's side; the bands of the way in between them; and the widths of the noise's window across
// which a mass rises: from the sand's level up to its top (`rise`) and, outside its outline, from
// the low rock up to the sand's level (`edge`). The outline is where the rock comes through the
// sand, and the rock leaves the sand there at no slope and steepens above it, as a foot that sand
// has drifted against: a mass's side takes metres, so the floor's lattice draws it and its outline
// without steps.
const COVER = { crest: [ 0.45, 0.98 ], flat: [ 0.35, 0.8 ], moat: [ 0.2, 0.3 ], crestBand: [ 0.05, 0.18 ], flatBand: [ 0.4, 0.7 ], edge: 0.05, rise: 0.09 } as const;
// The masses: their noise's size (m, four octaves), the warp of the plane they are drawn in (a
// noise's size and reach, m), a finer noise over it (its reach in the masses' noise and its
// size, m), so an outline has detail down to a couple of metres, and the size (m) of the noise
// that draws the moat's patch reefs.
const MASS = { size: 24, warp: 22, warpReach: 6, fine: 0.14, fineSize: 5, patch: 10 } as const;
// The net of ridges in the back reef: its noise's size (m), a ridge's height in the masses' noise
// at its line and its fall per unit of that noise away from it, and the band of the way in that
// carries it (none, whole, whole, none).
const NET = { size: 30, peak: 0.35, fall: 2.5, band: [ 0.2, 0.35, 0.65, 0.85 ] } as const;
// The passes: channels of sand from the moat out to the sea. They lie where a noise of the
// direction from the world's centre crosses zero (`turns`: the radius of the circle the directions
// draw in the noise, so as many passes to a small island as to a large one), bent by a noise of
// the place (how far it moves the place and its size, R); their width (R) at the width noise's two ends and that
// noise's size (R); the step (m) the noise's slope is taken over, the distance from a pass's side
// (m) over which the reef comes back and a noise's reach and size (m) that make that side ragged, how much deeper than the moat a pass is at the crest's line
// (m), and how far under the bed the rock lies in one (m).
const CHANNEL = { turns: 0.55, wind: 0.25, windSize: 0.6, width: [ 0.1, 0.3 ], widthSize: 0.8, step: 0.6, bank: 6, ragged: 4, raggedSize: 8, deeper: 1.2, bury: 2 } as const;
// The holes: their noise's size (R) and the window of it they fill, their depth under the sand
// round them (m), and the band of the way in that has them (none, whole, whole, none).
const HOLE = { size: 0.5, window: [ 0.82, 0.94 ], depth: 4, band: [ 0.04, 0.14, 0.4, 0.5 ] } as const;
// The zones across the platform are read two ways: from the crest (`u`: 0 at the crest .. 1 at the
// shore) for the crest and the flat behind it, and from the shore (`v`: 1 at the shore .. 0 at the
// crest, or `most` R out on a platform wider than that) for the moat and the back reef.
const ZONES = { most: 1.2 } as const;
// Where no reef stands: within `coast` m of the land, whatever the coast is made of (the cliff's
// foot and its fallen blocks, the beach's swash), and in a lagoon (Terrain.ts).
const NONE = { coast: [ 4, 8 ] } as const;
// How `inside` is read (m of it per m the rock stands over the sand), and its limit.
const INSIDE = 3, LIMIT = 8;
// How far in from the outline the reef's rim reaches (m): where most grows on it.
const RIM = 1.6;
// The masses' noise at which a share of the floor lies over it: the share, then the noise's value.
const LEVELS = [ [ 0, 0.5 ], [ 0.1, 0.2 ], [ 0.25, 0.11 ], [ 0.5, 0 ], [ 0.75, - 0.11 ], [ 0.9, - 0.2 ], [ 1, - 0.5 ] ] as const;

/** The least `inside` reads far from the reef (m). */
export const REEF_LIMIT = LIMIT;
/** The terrace's middle depth (m): the bed's depth where the fall to the deep floor begins. */
export const REEF_TERRACE = 0.5 * ( FORE.terrace[ 0 ] + FORE.terrace[ 1 ] );

const lerp = ( a: number, b: number, t: number ) => a + ( b - a ) * t;
const clamp01 = ( v: number ) => Math.min( 1, Math.max( 0, v ) );
const smin = ( a: number, b: number, k: number ) => - smax( - a, - b, k );
const slow = ( x: number, z: number ) => clamp01( 0.5 + 0.9 * fbm2( x, z, 2 ) );
// a band of the way in: none before b[ 0 ], whole from b[ 1 ] to b[ 2 ], none past b[ 3 ]
const band = ( b: readonly number[], u: number ) => smoothstep( b[ 0 ], b[ 1 ], u ) * ( 1 - smoothstep( b[ 2 ], b[ 3 ], u ) );

/** The fore reef's run from the crest to the terrace's edge (m), for an island of radius R (m). */
export const foreRun = ( R: number ): number => Math.min( FORE.run[ 2 ], Math.max( FORE.run[ 1 ], FORE.run[ 0 ] * R ) );

// the masses' noise over which `cover` of the floor lies
function threshold( cover: number ): number {

	for ( let i = 1; i < LEVELS.length; i ++ ) if ( cover <= LEVELS[ i ][ 0 ] ) {

		const a = LEVELS[ i - 1 ], b = LEVELS[ i ];
		return lerp( a[ 1 ], b[ 1 ], ( cover - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ) );

	}
	return LEVELS[ LEVELS.length - 1 ][ 1 ];

}

// The passes' noise at a point: of the direction from the world's centre, bent by the place.
function pass( x: number, z: number, ox: number, oz: number, R: number ): number {

	// (the place is moved before its direction is taken, so a pass bends on its way out and the
	// noise's zero line never closes into a loop)
	const S = CHANNEL.windSize * R, B = CHANNEL.wind * R;
	const wx = x + B * fbm2( x / S + ox + 3.1, z / S + oz - 27.4, 1 ), wz = z + B * fbm2( x / S + ox - 18.6, z / S + oz + 9.3, 1 ), r = Math.sqrt( wx * wx + wz * wz ) + 1e-6;
	return fbm2( CHANNEL.turns * wx / r + ox - 12.7, CHANNEL.turns * wz / r + oz + 44.2, 1 );

}

/** The reef's plan at a point, for the terrain. */
export interface ReefPlan {
	inside: number; // how far inside the reef's outline the point lies (m; negative outside, -REEF_LIMIT far from it)
	rock: number; // the reef's rock there (m above the sea's level)
	sand: number; // the sand's depth there (m, positive)
	pool: number; // 0 .. 1 sand in a low of the platform's rock
	cover: number; // 0 .. 1 the rock's share of the floor round the point
	pass: number; // 0 .. 1 in a pass, the sand the water runs out to sea over
}
export const reefPlan = (): ReefPlan => ( { inside: - LIMIT, rock: 0, sand: 0, pool: 0, cover: 0, pass: 0 } );

/**
 * The reef's plan at ( x, z ) into `out`. `ox`, `oz` are the world's noise offsets; `d` the land's
 * distance (m); `q` the terrain's seaward coordinate and `crestAt` its value at the crest (m);
 * `facing` how far round to the island's swell side the point lies (0 .. 1); `lagoon` a
 * lagoon's share (0 .. 1); ( nx, nz ) the way out to sea (a unit vector); `R` the
 * island's radius (m).
 */
export function planReef( x: number, z: number, ox: number, oz: number, d: number, q: number, crestAt: number, facing: number, lagoon: number, nx: number, nz: number, R: number, out: ReefPlan ): ReefPlan {

	// ---- the passes
	const wide = R * lerp( CHANNEL.width[ 0 ], CHANNEL.width[ 1 ], slow( x / ( CHANNEL.widthSize * R ) + ox + 6.3, z / ( CHANNEL.widthSize * R ) + oz - 9.9 ) );
	const e = CHANNEL.step, c = pass( x, z, ox, oz, R ), cdx = ( pass( x + e, z, ox, oz, R ) - c ) / e, cdz = ( pass( x, z + e, ox, oz, R ) - c ) / e;
	const open = ( 1 - smoothstep( 0, CHANNEL.bank, Math.abs( c ) / Math.sqrt( cdx * cdx + cdz * cdz + 1e-6 ) - 0.5 * wide + CHANNEL.ragged * fbm2( x / CHANNEL.raggedSize + ox + 51.7, z / CHANNEL.raggedSize + oz - 36.4, 2 ) ) ) * ( 1 - lagoon );
	out.pass = open;

	// ---- the levels: the moat's sand, and the crest (a pass's bed where one runs)
	const moat = lerp( SAND.moat[ 0 ], SAND.moat[ 1 ], slow( x / SAND.moatSize + ox - 0.9, z / SAND.moatSize + oz - 6.1 ) );
	const crest = lerp( lerp( CREST.depth[ 0 ], CREST.depth[ 1 ], slow( x / CREST.size + ox + 1.7, z / CREST.size + oz - 4.2 ) ) + CREST.lee * ( 1 - facing ), moat + CHANNEL.deeper, open );

	// ---- the crest's line, moved by the spurs, and the grooves between them
	const raw = q - crestAt, run = foreRun( R );
	let streak = 0;
	if ( raw > - SPUR.back - SPUR.reach && raw < run + SPUR.reach ) {

		for ( let k = - 2; k <= 2; k ++ ) streak += fbm2( ( x + k * SPUR.step * nx ) / SPUR.size + ox + 21.3, ( z + k * SPUR.step * nz ) / SPUR.size + oz - 17.8, 1 );
		streak *= ( 1 - open ) / 5;

	}
	// (how far past the crest's line the point lies, and the way in from it: 0 at the crest, 1 at
	// the shore)
	const p = raw - SPUR.reach * streak, span = Math.max( q - p, 4 ), u = clamp01( - p / span );
	// (the same from the shore's side, on a platform no wider than ZONES.most: a wide platform's
	// moat and back reef keep their widths, and its flat takes the rest)
	const v = clamp01( 1 - q / Math.min( span, ZONES.most * R ) );
	const fore = smoothstep( - 1.5, 1.5, p );

	// ---- the fore reef: from the crest down to the terrace, and the terrace
	const terrace = lerp( FORE.terrace[ 0 ], FORE.terrace[ 1 ], slow( x / FORE.terraceSize + ox + 7.7, z / FORE.terraceSize + oz + 2.4 ) );
	const level = smin( crest + FORE.slope * smax( p, 0, FORE.round ), Math.max( terrace, crest ) + FORE.shelf * Math.max( 0, p ), FORE.join );
	// (below the terrace the sand lies over the rock, as in a pass)
	const buried = Math.max( smoothstep( terrace + FORE.bury[ 0 ], terrace + FORE.bury[ 1 ], level + FORE.ragged * fbm2( x / FORE.raggedSize + ox - 19.2, z / FORE.raggedSize + oz + 33.1, 2 ) ), open );
	const groove = SPUR.groove * smoothstep( SPUR.window[ 0 ], SPUR.window[ 1 ], - streak ) * smoothstep( - SPUR.back, 0, p ) * ( 1 - buried );
	const rockFore = level + groove + CHANNEL.bury * buried;
	const sandFore = level + lerp( SPUR.sand * SPUR.groove, - FORE.over, buried );
	if ( fore >= 1 ) {

		out.rock = - Math.max( CREST.least, rockFore ); out.sand = sandFore; out.pool = 0; out.cover = 1 - buried;
		out.inside = Math.max( - LIMIT, Math.min( LIMIT, INSIDE * ( sandFore - rockFore ) ) );
		return out;

	}

	// ---- the platform: the rock's tops, the sand's level and the rock's share
	const none = Math.max( 1 - smoothstep( NONE.coast[ 0 ], NONE.coast[ 1 ], d ), lagoon );
	const base = crest + TOP.back * smoothstep( TOP.backBand[ 0 ], TOP.backBand[ 1 ], u ) + TOP.moat * smoothstep( TOP.moatBand[ 0 ], TOP.moatBand[ 1 ], v );
	const top = base + TOP.swell * smoothstep( 0.02, 0.15, u ) * fbm2( x / TOP.swellSize + ox + 4.1, z / TOP.swellSize + oz - 8.3, 2 ) + TOP.lumps * fbm2( x / TOP.lumpSize + ox - 6.4, z / TOP.lumpSize + oz + 12.2, 2 ) + TOP.relief * fbm2( x / TOP.reliefSize + ox + 0.8, z / TOP.reliefSize + oz + 5.6, 2 );
	const hole = band( HOLE.band, v ) * smoothstep( HOLE.window[ 0 ], HOLE.window[ 1 ], slow( x / ( HOLE.size * R ) + ox + 17.9, z / ( HOLE.size * R ) + oz - 23.4 ) ) * ( 1 - none );
	const sandFlat = lerp( base + lerp( SAND.pond[ 0 ], SAND.pond[ 1 ], smoothstep( SAND.pondBand[ 0 ], SAND.pondBand[ 1 ], u ) ), moat, smoothstep( SAND.moatBand[ 0 ], SAND.moatBand[ 1 ], v ) ) + HOLE.depth * hole;
	const crestBand = 1 - smoothstep( COVER.crestBand[ 0 ], COVER.crestBand[ 1 ], u ), flatBand = 1 - smoothstep( COVER.flatBand[ 0 ], COVER.flatBand[ 1 ], v );
	const cover = lerp( lerp( lerp( COVER.moat[ 0 ], COVER.moat[ 1 ], facing ), lerp( COVER.flat[ 0 ], COVER.flat[ 1 ], facing ), flatBand ), lerp( COVER.crest[ 0 ], COVER.crest[ 1 ], facing ), crestBand )
		* ( 1 - open ) * ( 1 - none ) * ( 1 - hole );
	// (how far the masses' noise lies over their threshold: under 0 outside a mass's outline)
	let over = - 1;
	if ( cover > 0.002 ) {

		// (the warped plane the masses are drawn in, so their outlines bend)
		const wx = x + MASS.warpReach * fbm2( x / MASS.warp + ox + 9.2, z / MASS.warp + oz - 1.4, 2 ), wz = z + MASS.warpReach * fbm2( x / MASS.warp + ox - 8.2, z / MASS.warp + oz + 3.7, 2 );
		// (in the moat the masses are patch reefs: a smaller noise takes over)
		let n = lerp( fbm2( wx / MASS.patch + ox - 40.3, wz / MASS.patch + oz + 8.8, 3 ), fbm2( wx / MASS.size + ox + 31.4, wz / MASS.size + oz + 15.9, 4 ), flatBand ) + MASS.fine * fbm2( x / MASS.fineSize + ox + 2.7, z / MASS.fineSize + oz - 11.8, 2 );
		const net = band( NET.band, v );
		if ( net > 0 ) n = lerp( n, Math.max( n, NET.peak - NET.fall * Math.abs( fbm2( wx / NET.size + ox - 14.1, wz / NET.size + oz + 26.6, 2 ) ) ), net );
		over = n - threshold( cover ) - ( 1 - smoothstep( 0, 0.03, cover ) );

	}
	// (at the outline the rock is at the sand's level; inside it rises to its top, whose relief
	// comes in with the rise; outside it goes down under the sand)
	const up = smoothstep( 0, COVER.rise, over );
	const rockFlat = sandFlat + ( top - sandFlat ) * up + SAND.under * smoothstep( 0, COVER.edge, - over );

	const rock = Math.max( CREST.least, lerp( rockFlat, rockFore, fore ) ), sand = lerp( sandFlat, sandFore, fore );
	out.rock = - rock; out.sand = sand; out.cover = lerp( cover, 1 - buried, fore );
	out.pool = smoothstep( 0, 0.3, rock - sand ) * ( 1 - fore ) * smoothstep( 0, 0.03, cover );
	out.inside = Math.max( - LIMIT, Math.min( LIMIT, INSIDE * ( sand - rock ) ) - LIMIT * ( 1 - fore ) * ( 1 - smoothstep( 0, 0.03, cover ) ) );
	return out;

}

/** The reef at a point, for what lives on it. */
export interface ReefSample {
	inside: number; // how far inside the reef's outline the point lies (m; negative outside, -REEF_LIMIT far from it)
	top: number; // the ground there (m above the sea's level): the reef's top inside its outline
	rise: number; // how far the reef's rock stands over the sand there (m)
	share: number; // 0 .. 1 the rock's share of the floor round the point
	deep: number; // 0 the shore's side of the platform .. 1 the shallows' edge
	facing: number; // 0 .. 1 how far round to the island's swell side the point lies
	pool: number; // 0 .. 1 sand in a low of the platform's rock
	rim: number; // 1 at the outline .. 0 from `RIM` m inside it
	pass: number; // 0 .. 1 in a pass, the channel of sand from the moat out to the sea
}
export const reefSample = (): ReefSample => ( { inside: - LIMIT, top: 0, rise: 0, share: 0, deep: 0, facing: 0, pool: 0, rim: 0, pass: 0 } );

/** The reef at a point into `out`, from the terrain's sample `t` there (Terrain.ts `terrainAt`). */
export function reefAt( _g: TerrainGrids, t: TerrainSample, _d: number, _x: number, _z: number, out: ReefSample ): ReefSample {

	out.inside = Math.max( - LIMIT, t.reef ); out.top = t.height; out.rise = Math.max( 0, t.rock - t.sand );
	out.share = t.reefAmount; out.deep = smoothstep( 0.3, 0.95, t.across ); out.facing = t.facing;
	out.pool = t.reefPool; out.rim = t.reef > - LIMIT ? 1 - smoothstep( 0, RIM, t.reef ) : 0; out.pass = t.reefPass;
	return out;

}
