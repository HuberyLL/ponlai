// The sea floor: a rocky island with fringing reefs, as a height map.
//
// The island's sea floor (m, negative below the sea) at any point off the coast. It follows the
// observed rules of fringing reefs on a rocky high island, scaled to the island:
// - A reef flat grows on the coasts open to the swell (the coast field's `waves`); the lee has a
//   narrow flat or none, and sandy slopes. Its width varies along the coast with a slow noise.
// - The flat holds a moat a metre or a few deep, with sand pools and patch reefs (bommies), behind
//   a reef crest that rises to REEF.crest m under the surface at the flat's seaward edge, never
//   above it.
// - Channels cut the flat where a noise of the coast point crosses zero (spaced along the coast) and
//   at the head of a bay with a beach; they run from the beach out through the crest, and on down
//   the reef front as a groove.
// - The reef front drops to an upper slope (a terrace with spurs and grooves where the swell
//   reaches, the grooves running down the slope), then a lower slope to the deep floor. The front's
//   steepness varies along the coast, from a gentle slope to a wall; a headland under a cliff has
//   no flat and drops over boulders to the upper slope within a few tens of metres.
// - A beach without a reef in front has sandy shallows on a fine sand's equilibrium profile (Dean's,
//   A = 0.1) that steepen into the shoreface after `sandShallows` m, with a low bar where it faces
//   the swell.
// - The deep floor's depth is a noise of the point, so no ring of one depth runs round the island.
// Every value is a function of the point, its distance s to the coast, the coast's values there
// (`coastAt`: the coast field's at the coast, the smooth coast's out at sea), the nearest coast
// point ( ax, az ) for the features that run straight out from the coast (channels, spurs and
// grooves), and how clear of a line where that point jumps the point lies (`clear`, the distance's
// gradient's length, which falls below 1 within a couple of metres of such a line).
//
// Where it is read from (`seaFloor`). Near the coast the distance is the land's own (the
// footprint's, which a chunk holds over its window, clamped to LAND_REACH); farther out it is the
// sea grid's (`SeaGrid`), the land lattice's distance on a 2 m world grid out to SEA_HALF, built
// once per world (WorldLand.ts) with the smooth coast, as the far floor's grid is. The two blend
// over NEAR_DISTANCE, where both are exact to well under the grid's cell, so every chunk and the
// far grid read the same floor at a point, and a chunk's window holds all of it.
//
// The smooth coast. The coast field (CoastField.ts) carries each coast cell's values out ring by
// ring over its 2 m grid, so a few metres out its values change in squares and along 45 degree
// seams where the rings from two stretches of coast meet, and a profile read from it drew straight
// seams across the floor. The floor reads the coast's values out to the deep, so the sea grid holds
// them smooth instead: each 2 m cell takes the values at its nearest coast point (along the land
// distance's gradient), which are constant along the coast's normal and jump only on the lines
// where two stretches of coast are equally near, and box blurs (three passes) at two widths, BLUR
// cells (about 13 m and 60 m standard deviation), smooth those lines and the coast's own steps.
// Along a normal the smooth coast stays nearly constant, so a profile keeps its shape. `coastAt`
// blends from the coast field's sharp values at the coast (which the land's top reads) to the
// narrow blur over the first metres, then slowly to the wide one out to the deep (WIDE_OVER): the
// deep floor off one stretch of coast follows its neighbours' too, and a straight stretch between
// two headlands sends out no shelf with straight sides, while the blend is slow enough that the
// front's place never moves out faster than the point does.
// The profile's own variation along the coast (how wide the flat is, where the front is a wall,
// the terrace's depth) is a noise of the nearest coast point carried the same way (`ALONG`): read
// at the point itself, it changed along the normal, moved the front out as the point moved out and
// raised the floor going seaward in ridges tens of metres long.

import { fbm2, hash3i, noise3, smoothstep } from '../../render/data.ts';
import { coastSample, sampleCoast, COAST_CELL, COAST_N, type CoastField, type CoastSample } from './CoastField.ts';
import { LAND } from './LandLattice.ts';
import { FOOT } from './Heights.ts';

// The reef's numbers (m, or a share). The reef flat's presence: a smooth step of the coast's
// exposure (with a slow noise), and its width from the least to the most exposed reef coast; the
// moat's depth and the reef crest's; the channels' spacing along the coast and their depth at the
// crest; the noise window over which a reef front turns from a slope to a wall (lower: more walls);
// the upper slope's depth at the front's foot and its run; the lower slope's foot and run; the deep
// floor's depth and the run over which the lower slope eases onto it; how far a beach's sand
// shallows reach without a reef in front; the share of the moat's 9 m cells that hold a bommie.
// The crest's depth: about half a metre, as on the reef crests of the Ryukyus at low water.
export const REEF = {
	exposure: [ 0.3, 0.6 ], width: [ 14, 32 ], moat: [ 1.2, 2.6 ], crest: 0.6,
	channelSpacing: 110, channelDepth: 5, wall: [ 0.05, 0.45 ],
	terrace: [ 9, 14 ], terraceRun: [ 8, 26 ], lower: [ 26, 34 ], lowerRun: [ 10, 28 ],
	deep: [ 40, 55 ], deepRun: [ 30, 70 ], sandShallows: 28, bommies: 0.35,
} as const;

const lerp = ( a: number, b: number, t: number ) => a + ( b - a ) * t;
const clamp01 = ( v: number ) => Math.min( 1, Math.max( 0, v ) );
const range = ( r: readonly [ number, number ], t: number ) => lerp( r[ 0 ], r[ 1 ], t );
// A fine sand's equilibrium beach profile: depth A s^(2/3) at s m out, A = 0.1 m^(1/3) for a sand
// of about 0.2 mm (R. G. Dean, "Equilibrium beach profiles: characteristics and applications",
// Journal of Coastal Research 7(1), 1991). The cube root by Newton's method, from above, in a fixed
// count of steps: arithmetic and a square root alone, so every thread gets the same bits.
const DEAN_A = 0.1;
// The steepest slope (tan) a sand front keeps under water: about 30 degrees, the angle of repose of
// a submerged medium sand.
const SAND_REPOSE = 0.58;
function dean( s: number ): number {

	if ( s <= 0 ) return 0;
	let y = s < 1 ? 1 : Math.sqrt( s );
	for ( let i = 0; i < 16; i ++ ) y = ( 2 * y + s / ( y * y ) ) / 3;
	return DEAN_A * y * y;

}

// ------------------------------------------------------------------ the sea grid

/** The sea grid's reach from the world's centre (m): the land lattice and 128 m round it, as the
 * far floor's (Bathymetry.ts FAR_HALF). */
export const SEA_HALF = LAND.half + 128;
// the distance's nodes (2 m) and the smooth coast's (4 m, over the coast field's extent)
const SEA_CELL = 2, SEA_N = 2 * SEA_HALF / SEA_CELL + 1;
const BLUR_CELL = 4, BLUR_N = 2 * LAND.half / BLUR_CELL + 1;
// the blurs' half widths (coast cells), the distances (m) over which the narrow one gives way to
// the wide one, and the coast's values the smooth coast holds
const BLUR = [ 6, 30 ] as const, WIDE_OVER = [ 16, 120 ] as const, COAST_KEYS = [ 'cliff', 'beach', 'bank', 'waves', 'convexity' ] as const;

/** The profile's variation along the coast, as noises of the nearest coast point (about -0.6 ..
 * 0.6): `wall` where the reef front is a wall, `flat` the flat's width and the reef's reach,
 * `terrace` the upper slope's depth and run. */
export interface AlongCoast { wall: number; flat: number; terrace: number }
const ALONG = ( x: number, z: number, out: AlongCoast ): AlongCoast => {

	out.wall = noise3( x / 55 - 2.2, 5.5, z / 55 + 9.1 );
	out.flat = fbm2( x / 70 + 3.1, z / 70 - 7.7, 2 );
	out.terrace = fbm2( x / 120 + 1.7, z / 120 - 4.4, 2 );
	return out;

};
const ALONG_KEYS = [ 'wall', 'flat', 'terrace' ] as const;
const K = COAST_KEYS.length + ALONG_KEYS.length;

/** What the floor reads beyond a chunk's window, built once per world (`buildSeaGrid`): the land's
 * signed distance (m) on SEA_N x SEA_N nodes 2 m apart over +-SEA_HALF, and the smooth coast on
 * BLUR_N x BLUR_N nodes 4 m apart over the coast field (2 K floats per node: the narrow blur's
 * COAST_KEYS and ALONG_KEYS, then the wide blur's). Both row by row from ( -half, -half ). */
export interface SeaGrid { dist: Float32Array; blur: Float32Array }

// A box blur of half width r cells over an n x n grid, outside it 0, in place (rows then columns).
function boxBlur( v: Float64Array, n: number, r: number ): void {

	const line = new Float64Array( n ), w = 2 * r + 1;
	for ( let pass = 0; pass < 2; pass ++ ) {

		const stride = pass === 0 ? 1 : n, step = pass === 0 ? n : 1;
		for ( let l = 0; l < n; l ++ ) {

			const o = l * step;
			let s = 0;
			for ( let k = 0; k <= r && k < n; k ++ ) s += v[ o + k * stride ];
			for ( let k = 0; k < n; k ++ ) {

				line[ k ] = s / w;
				if ( k + r + 1 < n ) s += v[ o + ( k + r + 1 ) * stride ];
				if ( k - r >= 0 ) s -= v[ o + ( k - r ) * stride ];

			}
			for ( let k = 0; k < n; k ++ ) v[ o + k * stride ] = line[ k ];

		}

	}

}

/** The sea grid of a world from its coast field and the land's unclamped signed distance `dist`
 * (m: the land lattice's own, WorldLand.ts). */
export function buildSeaGrid( field: CoastField, dist: ( x: number, z: number ) => number ): SeaGrid {

	const distance = new Float32Array( SEA_N * SEA_N );
	for ( let j = 0; j < SEA_N; j ++ ) for ( let i = 0; i < SEA_N; i ++ ) distance[ j * SEA_N + i ] = dist( - SEA_HALF + i * SEA_CELL, - SEA_HALF + j * SEA_CELL );
	// each coast cell's values at its nearest coast point, then blurred (normalised by the blurred
	// ones, so the grid's edge keeps its values)
	const n = COAST_N, C = COAST_CELL, H = LAND.half, e = 1;
	const s = coastSample(), along: AlongCoast = { wall: 0, flat: 0, terrace: 0 };
	const values = Array.from( { length: K }, () => new Float64Array( n * n ) );
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const x = - H + ( i + 0.5 ) * C, z = - H + ( j + 0.5 ) * C, d = dist( x, z );
		const gx = dist( x + e, z ) - dist( x - e, z ), gz = dist( x, z + e ) - dist( x, z - e ), g = Math.hypot( gx, gz ) || 1;
		const ax = x - d * gx / g, az = z - d * gz / g, k = j * n + i;
		sampleCoast( field, ax, az, s );
		ALONG( ax, az, along );
		COAST_KEYS.forEach( ( key, q ) => { values[ q ][ k ] = s[ key ]; } );
		ALONG_KEYS.forEach( ( key, q ) => { values[ COAST_KEYS.length + q ][ k ] = along[ key ]; } );

	}
	// resampled onto the 4 m nodes (bilinear between the cells' centres, the edge continued)
	const blur = new Float32Array( BLUR_N * BLUR_N * 2 * K );
	BLUR.forEach( ( r, level ) => {

		const ones = new Float64Array( n * n ).fill( 1 ), blurred = values.map( ( v ) => v.slice() );
		for ( let pass = 0; pass < 3; pass ++ ) { boxBlur( ones, n, r ); for ( const v of blurred ) boxBlur( v, n, r ); }
		for ( let j = 0; j < BLUR_N; j ++ ) for ( let i = 0; i < BLUR_N; i ++ ) {

			const fx = Math.min( Math.max( i * BLUR_CELL / C - 0.5, 0 ), n - 1 ), fz = Math.min( Math.max( j * BLUR_CELL / C - 0.5, 0 ), n - 1 );
			const a = Math.min( Math.floor( fx ), n - 2 ), b = Math.min( Math.floor( fz ), n - 2 ), u = fx - a, v = fz - b;
			for ( let q = 0; q < K; q ++ ) {

				const at = ( p: number, t: number ) => blurred[ q ][ t * n + p ] / ones[ t * n + p ];
				blur[ ( ( j * BLUR_N + i ) * 2 + level ) * K + q ] = ( at( a, b ) * ( 1 - u ) + at( a + 1, b ) * u ) * ( 1 - v ) + ( at( a, b + 1 ) * ( 1 - u ) + at( a + 1, b + 1 ) * u ) * v;

			}

		}

	} );
	return { dist: distance, blur };

}

// The sea grid's distance at ( x, z ): bilinear between its nodes, the edge continued.
function gridDistance( sea: SeaGrid, x: number, z: number ): number {

	const last = SEA_N - 1;
	const fx = Math.min( Math.max( ( x + SEA_HALF ) / SEA_CELL, 0 ), last ), fz = Math.min( Math.max( ( z + SEA_HALF ) / SEA_CELL, 0 ), last );
	const i = Math.min( Math.floor( fx ), last - 1 ), j = Math.min( Math.floor( fz ), last - 1 ), u = fx - i, v = fz - j;
	const d = sea.dist, k = j * SEA_N + i;
	return ( d[ k ] * ( 1 - u ) + d[ k + 1 ] * u ) * ( 1 - v ) + ( d[ k + SEA_N ] * ( 1 - u ) + d[ k + SEA_N + 1 ] * u ) * v;

}

// The sea grid's distance (m) over which the land's own distance gives way to it: under 14 m the
// land's alone (as the island's solid reads it, so the floor and the shallows meet), from 20 m the
// grid's alone. A chunk's footprint holds the land's to LAND_REACH (24 m), past the blend and the
// gradient's step beyond it.
const NEAR_DISTANCE = [ 14, 20 ] as const;

/** The signed distance to the coast (m) the floor reads at ( x, z ): the land's own `near` (a
 * footprint's, clamped to LAND_REACH) near the coast, the sea grid's beyond (NEAR_DISTANCE). */
export function seaDistance( sea: SeaGrid, near: ( x: number, z: number ) => number, x: number, z: number ): number {

	const g = gridDistance( sea, x, z ), w = smoothstep( NEAR_DISTANCE[ 0 ], NEAR_DISTANCE[ 1 ], g );
	return w >= 1 ? g : w <= 0 ? near( x, z ) : near( x, z ) * ( 1 - w ) + g * w;

}

/** The coast's values at ( x, z ), s m out from the coast, into `out` and `along`: the coast
 * field's at the coast (and the noises of the point), the smooth coast's narrow blur from 8 m out,
 * giving way to the wide blur over WIDE_OVER. */
export function coastAt( field: CoastField, sea: SeaGrid, x: number, z: number, s: number, out: CoastSample, along: AlongCoast ): void {

	// (from 8 m out the smooth coast alone: the sharp sample is not read)
	const w0 = smoothstep( 1, 8, s ), w1 = smoothstep( WIDE_OVER[ 0 ], WIDE_OVER[ 1 ], s );
	if ( w0 < 1 ) { sampleCoast( field, x, z, out ); ALONG( x, z, along ); }
	if ( w0 <= 0 ) return;
	const n = BLUR_N, last = n - 1;
	const fx = Math.min( Math.max( ( x + LAND.half ) / BLUR_CELL, 0 ), last ), fz = Math.min( Math.max( ( z + LAND.half ) / BLUR_CELL, 0 ), last );
	const i = Math.min( Math.floor( fx ), last - 1 ), j = Math.min( Math.floor( fz ), last - 1 ), tx = fx - i, tz = fz - j;
	const d = sea.blur, a = ( j * n + i ) * 2 * K, b = a + 2 * K, c = a + n * 2 * K, e = c + 2 * K;
	const at = ( o: number ) => {

		const near = ( d[ a + o ] * ( 1 - tx ) + d[ b + o ] * tx ) * ( 1 - tz ) + ( d[ c + o ] * ( 1 - tx ) + d[ e + o ] * tx ) * tz;
		if ( w1 <= 0 ) return near;
		const f = o + K, wide = ( d[ a + f ] * ( 1 - tx ) + d[ b + f ] * tx ) * ( 1 - tz ) + ( d[ c + f ] * ( 1 - tx ) + d[ e + f ] * tx ) * tz;
		return near * ( 1 - w1 ) + wide * w1;

	};
	COAST_KEYS.forEach( ( key, q ) => { out[ key ] = out[ key ] * ( 1 - w0 ) + at( q ) * w0; } );
	ALONG_KEYS.forEach( ( key, q ) => { along[ key ] = along[ key ] * ( 1 - w0 ) + at( COAST_KEYS.length + q ) * w0; } );

}

// ------------------------------------------------------------------ the floor

// the step of the distance's gradient (m), which finds the nearest coast point
const GRADIENT_STEP = 2;
const sample = coastSample(), alongSample: AlongCoast = { wall: 0, flat: 0, terrace: 0 };

/**
 * The sea floor at ( x, z ) (m, negative below the sea), for a point off the coast: from the coast
 * field, the sea grid and `near`, the land's signed distance near the coast (a footprint's
 * `dist`; the far grid's build passes the land lattice's own). Its nearest coast point lies along
 * the distance's gradient (central differences over GRADIENT_STEP m).
 */
export function seaFloor( coast: CoastField, sea: SeaGrid, near: ( x: number, z: number ) => number, x: number, z: number ): number {

	const s = Math.max( 0, seaDistance( sea, near, x, z ) ), e = GRADIENT_STEP;
	const gx = ( seaDistance( sea, near, x + e, z ) - seaDistance( sea, near, x - e, z ) ) / ( 2 * e );
	const gz = ( seaDistance( sea, near, x, z + e ) - seaDistance( sea, near, x, z - e ) ) / ( 2 * e );
	const g = Math.hypot( gx, gz ) || 1;
	coastAt( coast, sea, x, z, s, sample, alongSample );
	return reefFloor( s, sample, alongSample, x, z, x - s * gx / g, z - s * gz / g, smoothstep( 0.8, 0.97, g ) );

}

// The sea floor s >= 0 m out from the coast at ( x, z ) (m, negative below the sea), from the
// coast's values at the point and the profile's variation along the coast (`coastAt`), its nearest
// coast point ( ax, az ) and how clear it lies of the lines where that point jumps (`clear`, 0 .. 1).
function reefFloor( s: number, c: CoastSample, k: AlongCoast, x: number, z: number, ax: number, az: number, clear: number ): number {

	const V = REEF;
	// ---- the coast's values round the point
	const exposure = c.waves, rocky = c.cliff, sand = c.beach, bank = c.bank;
	const along = k.flat;
	const along01 = clamp01( 0.5 + along );
	const bay = smoothstep( 0.005, 0.04, - c.convexity ), head = smoothstep( 0.005, 0.04, c.convexity );
	// the reef flat: on exposed coasts, never under a cliff, little in a bay
	const reef = smoothstep( V.exposure[ 0 ], V.exposure[ 1 ], exposure + 0.35 * along )
		* ( 1 - smoothstep( 0.35, 0.75, rocky ) ) * ( 1 - 0.7 * bay );
	const flatWidth = range( V.width, smoothstep( 0.3, 1, exposure ) ) * ( 0.8 + 0.4 * along01 );
	// a channel: where a noise of the coast point crosses zero, and at a beach's bay head
	const cn = noise3( ax / V.channelSpacing + 7.3, 2.9, az / V.channelSpacing - 1.7 );
	const channel = Math.max( clear * reef * ( 1 - smoothstep( 0.05, 0.13, Math.abs( cn ) ) ), reef * bay * sand );
	// the reef front's steepness: 0 a slope, 1 a wall; walls under headlands. A sandy coast without
	// a reef keeps a sand slope, no steeper than sand's angle of repose under water (`loose`: how
	// much of the front is sand)
	const loose = smoothstep( 0.25, 0.6, sand ) * ( 1 - reef );
	const wall = smoothstep( V.wall[ 0 ], V.wall[ 1 ], k.wall + 0.8 * rocky * head + 0.3 * rocky ) * ( 1 - loose );
	const tSlow = clamp01( 0.5 + 0.9 * k.terrace );
	const T = range( V.terrace, tSlow ), Lt = range( V.terraceRun, 1 - tSlow ) * ( 1 - 0.85 * wall );
	const D3 = range( V.lower, clamp01( 0.5 + fbm2( x / 90 - 5.2, z / 90 + 2.6, 2 ) ) );
	const L4 = range( V.lowerRun, clamp01( 0.5 + fbm2( x / 80 + 8.8, z / 80 + 0.7, 2 ) ) ) * ( 1 - 0.5 * wall );
	const L5 = range( V.deepRun, clamp01( 0.5 + fbm2( x / 100 - 0.9, z / 100 - 6.1, 2 ) ) );
	const deep = range( V.deep, clamp01( 0.5 + 1.2 * fbm2( x / 170 + 4.4, z / 170 - 3.3, 3 ) ) );

	// ---- the inner floor: the moat, the sand shallows, the cliff's foot
	const pools = fbm2( x / 22 + 6.6, z / 22 - 1.9, 3 );
	const moat = range( V.moat, clamp01( 0.5 + 1.4 * pools ) );
	const p = 2 + 4 * smoothstep( - 0.4, 0.4, noise3( x / 23 + 5.1, 8.8, z / 23 - 2.6 ) ); // the cliff's foot platform
	// where the front starts: the reef's flat, else the kind's own nearshore (a bank's rubble slope
	// falls to 4 m over 14 m, so the blocks shed at its foot lie under the wave trough: Stones.ts)
	const beachEnd = V.sandShallows * ( 0.8 + 0.4 * along01 );
	const W = reef * flatWidth + ( 1 - reef ) * ( sand * beachEnd + bank * 14 + rocky * ( p + 3 ) ) / Math.max( 1e-6, sand + bank + rocky );
	// the inner depth the shore curve runs down to: the moat on a reef, else the shallows' foot
	const sandFoot = 2.2 + 1.2 * exposure;
	const inner = lerp( sand * sandFoot + bank * 4 + rocky * 4, moat, reef );
	const curve = ( v: number ) => v >= 1 ? 1 : v <= 0 ? 0 : 1 - ( 1 - v ) * ( 1 - v );
	let d = 0;
	if ( sand > 0 ) {

		// Dean's profile over the sand shallows, steepening past their last third onto the inner
		// depth (the shoreface), from which the front runs on down; behind a reef the sand falls to
		// the moat within the flat's first half, so the crest rises from the moat's depth
		const shallows = dean( Math.min( s, W ) );
		d += sand * ( shallows + Math.max( 0, inner - shallows ) * smoothstep( lerp( 0.7 * W, 0.1 * W, reef ), lerp( W + 4, 0.6 * W, reef ), s ) );

	}
	if ( bank > 0 ) d += bank * inner * curve( s / Math.max( 6, Math.min( 14, W ) ) );
	if ( rocky > 0 ) d += rocky * ( s < p ? - FOOT : - FOOT + ( inner + FOOT ) * curve( ( s - p ) / 5 ) );

	// ---- the reef crest: up toward the surface over the flat's last metres
	const crestW = Math.max( 4, 0.25 * flatWidth );
	const crestRise = reef * ( 1 - channel ) * Math.max( 0, inner - V.crest ) * smoothstep( W - crestW, W - 0.3 * crestW, s ) * ( 1 - smoothstep( W - 0.3 * crestW, W + 1.5, s ) );
	d -= crestRise;

	// ---- the bar of a beach open to the swell, without a reef in front
	// (on the shallows' outer part, a third of their depth there high)
	const barAt = 0.7 * beachEnd, bar = sand * ( 1 - reef ) * smoothstep( 0.35, 0.8, exposure ) * 0.35 * dean( barAt );
	if ( bar > 0 ) { const u = ( s - barAt ) / 6; d -= bar * Math.max( 0, 1 - u * u ) * Math.max( 0, 1 - u * u ); }

	// ---- the front, the upper slope, the lower slope, the deep floor
	const steep = lerp( 0.36, 3.7, wall * wall ); // about 20 to 75 degrees
	const tanFront = steep - loose * Math.max( 0, steep - SAND_REPOSE );
	const Lf = Math.max( 2, ( T - inner ) / tanFront );
	const e1 = W + Lf, e2 = e1 + Math.max( 4, Lt ), e3 = e2 + Math.max( 4, ( D3 - T - 6 ) / lerp( 0.6, 1.6, wall ) + L4 * 0.3 );
	d += Math.max( 0, T - inner ) * smoothstep( W, e1, s );
	d += 6 * smoothstep( e1, e2, s );
	d += Math.max( 0, D3 - T - 6 ) * smoothstep( e2, e3, s );
	d += Math.max( 0, deep - D3 ) * smoothstep( e3, e3 + L5, s );

	// ---- a channel: from the beach down to channelDepth at the crest, on through the front to its
	// foot, where it opens onto the upper slope (only within a few metres past the front, so a
	// headland's fan of points that share one coast point carries no channel out to sea)
	if ( channel > 0 ) {

		const reach = 1 - smoothstep( e1, e1 + 12, s );
		const chDepth = V.channelDepth * ( 0.6 + 0.4 * smoothstep( 0, W, s ) ) + Math.max( 0, T - V.channelDepth ) * smoothstep( W, e1 + 6, s );
		d = lerp( d, Math.max( d, chDepth * curve( s / Math.max( 4, 0.6 * W ) ) ), channel * reach );

	}

	// ---- spurs and grooves on the front and the upper slope, where the swell reaches
	// (grooves run some 30 to 90 m down the slope, the longest where most exposed)
	const grooveEnd = W + lerp( 25, 45, exposure );
	const sag = clear * reef * smoothstep( 0.35, 0.8, exposure ) * ( 1 - channel ) * smoothstep( W - crestW, W + 1, s ) * ( 1 - smoothstep( grooveEnd - 12, grooveEnd, s ) );
	if ( sag > 0 ) {

		const sp = lerp( 30, 18, exposure ); // spacing (m) at the crest: closer where more exposed
		const n = noise3( ax / sp + 4.1, 9.3, az / sp - 2.7 ) + 0.3 * noise3( ax / ( 0.45 * sp ) - 6.6, 1.2, az / ( 0.45 * sp ) + 3.9 );
		const groove = 1 - smoothstep( 0.04, 0.2, Math.abs( n ) );
		d += sag * ( 1 + 1.5 * exposure ) * groove;

	}
	// the boulders under a cliff, and the floor's undulation growing with depth
	d += rocky * ( 1 - smoothstep( e1, e2, s ) ) * smoothstep( p, p + 2, s ) * 0.9 * fbm2( x / 3.5 + 1.1, z / 3.5 - 2.3, 3 );
	d -= Math.min( 3, 0.07 * d ) * smoothstep( 6, 14, d ) * fbm2( x / 19 + 2.2, z / 19 - 6.4, 3 );

	// ---- bommies in the moat, patch reefs on the upper slope
	const moatZone = reef * ( 1 - channel ) * smoothstep( 0.25 * W, 0.45 * W, s ) * ( 1 - smoothstep( W - crestW, W - 0.5 * crestW, s ) );
	if ( moatZone > 0 ) d -= moatZone * knolls( x, z, 9, V.bommies, 1.5, 4.5, 31 ) * Math.max( 0, d - 0.5 );
	const slopeZone = smoothstep( e1, e1 + 4, s ) * ( 1 - smoothstep( e2 - 4, e2, s ) );
	if ( slopeZone > 0 ) d -= slopeZone * knolls( x, z, 24, 0.5 * V.bommies, 4, 10, 37 ) * Math.min( 4, 0.3 * d );
	return - d;

}

// The highest of the knolls (0 .. 1, a dome's profile) at ( x, z ) on a jittered grid of `cell` m:
// a cell holds one with chance `share`, radius between r0 and r1 (m), seeded by `salt`.
function knolls( x: number, z: number, cell: number, share: number, r0: number, r1: number, salt: number ): number {

	const ci = Math.floor( x / cell ), cj = Math.floor( z / cell );
	let best = 0;
	for ( let j = cj - 1; j <= cj + 1; j ++ ) for ( let i = ci - 1; i <= ci + 1; i ++ ) {

		if ( hash3i( i, j, salt ) >= share ) continue;
		const cx = ( i + 0.15 + 0.7 * hash3i( i, j, salt + 1 ) ) * cell, cz = ( j + 0.15 + 0.7 * hash3i( i, j, salt + 2 ) ) * cell;
		const r = lerp( r0, r1, hash3i( i, j, salt + 3 ) );
		const dx = x - cx, dz = z - cz, q = ( dx * dx + dz * dz ) / ( r * r );
		if ( q < 1 ) best = Math.max( best, ( 1 - q ) * ( 1 - q ) * ( 0.7 + 0.3 * hash3i( i, j, salt + 4 ) ) );

	}
	return best;

}
