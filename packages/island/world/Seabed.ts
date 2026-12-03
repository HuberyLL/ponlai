// The sea floor: a rocky island with fringing reefs, as a height map.
//
// The island's sea floor (m, negative below the sea) at any point off the coast. It follows the
// observed rules of fringing reefs on a rocky high island, scaled to the island:
// - A reef flat grows on the coasts open to the swell (the coast field's `waves`); the lee has a
//   narrow flat or none, and sandy slopes. Its width varies along the coast with a slow noise of
//   the coast, from under half to about one and a half times its mean.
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
// That profile is the base: along every normal it only deepens past the flat. The landforms that
// break it up are added on top as shapes of their own, each only raising the floor, so none digs a
// closed hollow:
// - A ridge runs out from each headland (`RIDGE`, `headlandRidges`): the land's spur carried on
//   under the sea, its crest falling gently along a meandering axis, narrowing to a rounded nose.
// - Knolls and pinnacles (`KNOLL`) stand off the slope on a jittered grid, each an ellipse along
//   the coast with a smaller lobe beside it, steep flanked, their tops well under the surface.
// - Submerged terraces (`TERRACE`): where a slow noise says so, the slope levels off into a shelf
//   at 10 to 18 m and steps down again, as old shorelines drowned by the sea's rise do.
// The floor's closed hollows are the moat's sand pools and, rarely, a dip of a few metres where
// the blurred coast's values change from one kind of coast to another; the channels and grooves
// open to the sea.
// Every value is a function of the point, its distance s to the coast, the coast's values there
// (`coastAt`: the coast field's at the coast, the smooth coast's out at sea), the nearest coast
// point ( ax, az ) for the features that run straight out from the coast (channels, spurs and
// grooves), and how clear of a line where that point jumps the point lies (`clear`, the distance's
// gradient's length, which falls below 1 within a couple of metres of such a line).
// The same profile names the zones a point lies in (`seaZones`: the flat, the moat, the crest, the
// front and so on), for the life on the floor; reading them changes no height.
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
// them smooth instead: the values of the cells on the coast line, box blurred (three passes) at two
// widths, BLUR cells (about 13 m and 60 m standard deviation), and divided by the blurred coast
// mask, so each point reads an average of the coast line round it, each stretch weighted by its
// length. Where a blur holds little of the coast, it gives way to a wider average (FALLBACK): the
// narrow blur to the wide one, the wide one to the island's mean coast; a blur's support ends
// abruptly, and without the fallback its edge drew a straight step across the floor. `coastAt`
// blends from the coast field's sharp values at the coast (which the land's top reads) to the
// smooth coast over the first 8 m: a fixed mix, WIDE of the wide blur, so past the reef front the
// floor follows the whole coast round it, not the stretch the point is nearest to: off a headland
// it reads its neighbours' reef and sand as well as its cliff. The weight is the coast's length,
// not the sea's area: values carried out along the normals would let the headlands, which own most
// of the sea round a convex island, set the slope everywhere, a wall all round.
// The base only deepens along a normal past the flat: every value the profile reads changes slowly out from the coast. A value that changed
// out along a normal as fast as the profile's own runs would move the front out as the point
// moves out, and the floor would rise seaward again in ridges and pits; so the mix of the blurs
// does not change with the distance, and the profile's variation along the coast (how wide the
// flat is, where the front is a wall, the upper slope's depth and run: `AlongCoast`) is a noise
// of the coast, read at the coast cells and carried out with the narrow blur, not a noise of the
// point. The lower slope's and the deep floor's depths and runs are slow noises of the point.

import { fbm2, hash3i, noise3, smax, smoothstep } from '../../render/data.ts';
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
	channelSpacing: 110, channelDepth: 5, wall: [ - 0.05, 0.35 ],
	terrace: [ 9, 14 ], terraceRun: [ 8, 26 ], lower: [ 26, 34 ], lowerRun: [ 10, 28 ],
	deep: [ 40, 55 ], deepRun: [ 30, 70 ], sandShallows: 28, bommies: 0.35,
} as const;

// The headlands' ridges (`RIDGE`, m or a share). A headland is a coast cell whose convexity is a
// local maximum over `apart` m of coast and at least `convex`; headlands closer than `apart` keep the
// most convex. Each ridge runs out along its headland's seaward bisector: its crest starts
// `start` m deep and falls at a slope between `fall` (tan, chosen per ridge) over `length` m, then
// plunges at `nose`; its half width narrows from `width` at the coast to `tip` of it at the end;
// its axis meanders by `meander` m over a wavelength of `wave` m; its flanks fall at `flank` (tan).
// The crest's depth is never above `top` m. Its root joins the slope over `blend` m (a smooth
// minimum).
export const RIDGE = {
	convex: 0.03, apart: 70, start: [ 2.5, 5 ], fall: [ 0.07, 0.15 ], length: [ 50, 110 ], nose: 0.6,
	width: [ 18, 32 ], tip: 0.3, meander: 6, wave: 70, flank: 0.55, top: 2.5, blend: 2.5,
} as const;

// The knolls and pinnacles (`KNOLL`, m or a share): on a jittered grid of `cell` m a cell holds one
// with chance `share`, if its centre lies `reach` m off the coast; an ellipse of half widths `r` and
// `r` times `aspect` (the long one along the coast), with a second, smaller lobe beside it, its
// outline roughened; it rises `rise` m with steep flanks and a rounded top, its top no shallower
// than `top` m nor than `keep` of the floor's depth round it.
export const KNOLL = {
	cell: 70, share: 0.5, r: [ 8, 22 ], aspect: [ 1, 1.8 ], reach: [ 45, 170 ], rise: [ 8, 18 ], top: 5, keep: 0.35,
} as const;

// The submerged terraces (`TERRACE`, m): where a slow noise of the point says so, the slope levels
// off at a depth between `depth` m into a shelf that ends in a step; the shelf holds the floor's
// fall over `drop` m of depth, and the step falls over `edge` m of depth. The noise's scale is
// `scale` m.
export const TERRACE = { depth: [ 10, 18 ], drop: [ 3, 6 ], edge: 2, scale: 150 } as const;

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
// the blurs' half widths (coast cells, three passes reach three times as far), the weight of the
// fallback where each blur holds little coast (its blurred coast mask's value at which the two
// weigh the same), the wide blur's share of the coast's values past the first metres, and the
// coast's values the smooth coast holds
const BLUR = [ 6, 30 ] as const, FALLBACK = [ 0.03, 1e-4 ] as const, WIDE = 0.7;
const COAST_KEYS = [ 'cliff', 'beach', 'bank', 'waves', 'convexity' ] as const;

/** The profile's variation along the coast, as noises of the coast (about -0.6 .. 0.6): `wall`
 * where the reef front is a wall, `flat` the flat's width and the reef's reach, `terrace` the
 * upper slope's depth and run. */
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
 * COAST_KEYS and ALONG_KEYS, then the wide blur's). Both row by row from ( -half, -half ). And the
 * headlands' ridges, RIDGE_STRIDE floats each (`headlandRidges`). */
export interface SeaGrid { dist: Float32Array; blur: Float32Array; ridges: Float32Array }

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
	// the values of the cells on the coast (within a cell of it), blurred and normalised by the
	// blurred coast mask: an average over the coast line alone, each stretch by its length
	const n = COAST_N, C = COAST_CELL, H = LAND.half;
	const s = coastSample(), along: AlongCoast = { wall: 0, flat: 0, terrace: 0 };
	const mask = new Float64Array( n * n ), mean = new Float64Array( K );
	const values = Array.from( { length: K }, () => new Float64Array( n * n ) );
	let cells = 0;
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const x = - H + ( i + 0.5 ) * C, z = - H + ( j + 0.5 ) * C, k = j * n + i;
		if ( Math.abs( dist( x, z ) ) > C ) continue;
		sampleCoast( field, x, z, s );
		ALONG( x, z, along );
		mask[ k ] = 1; cells ++;
		COAST_KEYS.forEach( ( key, q ) => { values[ q ][ k ] = s[ key ]; mean[ q ] += s[ key ]; } );
		ALONG_KEYS.forEach( ( key, q ) => { values[ COAST_KEYS.length + q ][ k ] = along[ key ]; mean[ COAST_KEYS.length + q ] += along[ key ]; } );

	}
	for ( let q = 0; q < K; q ++ ) mean[ q ] /= Math.max( 1, cells );
	// where a blur holds little of the coast it gives way to a wider average (FALLBACK): the narrow
	// blur to the wide one, the wide one to the island's mean coast
	const smooth = [ 1, 0 ].map( ( level ) => {

		const ones = mask.slice(), blurred = values.map( ( v ) => v.slice() );
		for ( let pass = 0; pass < 3; pass ++ ) { boxBlur( ones, n, BLUR[ level ] ); for ( const v of blurred ) boxBlur( v, n, BLUR[ level ] ); }
		return { level, ones, blurred };

	} );
	for ( let k = 0; k < n * n; k ++ ) for ( let q = 0; q < K; q ++ ) {

		const wide = smooth[ 0 ], narrow = smooth[ 1 ];
		wide.blurred[ q ][ k ] = ( wide.blurred[ q ][ k ] + FALLBACK[ 1 ] * mean[ q ] ) / ( wide.ones[ k ] + FALLBACK[ 1 ] );
		narrow.blurred[ q ][ k ] = ( narrow.blurred[ q ][ k ] + FALLBACK[ 0 ] * wide.blurred[ q ][ k ] ) / ( narrow.ones[ k ] + FALLBACK[ 0 ] );

	}
	// resampled onto the 4 m nodes (bilinear between the cells' centres, the edge continued)
	const blur = new Float32Array( BLUR_N * BLUR_N * 2 * K );
	for ( const { level, blurred } of smooth ) {

		for ( let j = 0; j < BLUR_N; j ++ ) for ( let i = 0; i < BLUR_N; i ++ ) {

			const fx = Math.min( Math.max( i * BLUR_CELL / C - 0.5, 0 ), n - 1 ), fz = Math.min( Math.max( j * BLUR_CELL / C - 0.5, 0 ), n - 1 );
			const a = Math.min( Math.floor( fx ), n - 2 ), b = Math.min( Math.floor( fz ), n - 2 ), u = fx - a, v = fz - b;
			for ( let q = 0; q < K; q ++ ) {

				const at = ( p: number, t: number ) => blurred[ q ][ t * n + p ];
				blur[ ( ( j * BLUR_N + i ) * 2 + level ) * K + q ] = ( at( a, b ) * ( 1 - u ) + at( a + 1, b ) * u ) * ( 1 - v ) + ( at( a, b + 1 ) * ( 1 - u ) + at( a + 1, b + 1 ) * u ) * v;

			}

		}

	}
	return { dist: distance, blur, ridges: headlandRidges( field, dist ) };

}

// ------------------------------------------------------------------ the headlands' ridges

// A ridge's floats: the headland's coast point ( x, z ), the seaward unit direction ( ux, uz ), the
// crest's depth at the coast and its fall (tan), the ridge's length and half width at the coast (m),
// and the meander's phase
const RIDGE_STRIDE = 9;
// the step (m) and the count of steps of the march out from a headland along the distance's
// gradient, which finds its seaward bisector
const MARCH = [ 2, 8 ] as const;

// The ridges off a world's headlands: the coast cells (within a cell of the coast) whose convexity
// is at least RIDGE.convex, the most convex first, none within RIDGE.apart m of one taken before;
// each pointed along the line the distance's gradient takes out from it (on a convex coast the
// gradient lines fan out, and the one from the tip runs out along the headland's bisector).
function headlandRidges( field: CoastField, dist: ( x: number, z: number ) => number ): Float32Array {

	const n = COAST_N, C = COAST_CELL, H = LAND.half, s = coastSample();
	const heads: { x: number; z: number; c: number; k: number }[] = [];
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const x = - H + ( i + 0.5 ) * C, z = - H + ( j + 0.5 ) * C;
		if ( Math.abs( dist( x, z ) ) > C ) continue;
		sampleCoast( field, x, z, s );
		if ( s.convexity >= RIDGE.convex ) heads.push( { x, z, c: s.convexity, k: j * n + i } );

	}
	heads.sort( ( a, b ) => b.c - a.c || a.k - b.k );
	const taken: typeof heads = [], out: number[] = [];
	for ( const h of heads ) {

		if ( taken.some( ( t ) => Math.hypot( t.x - h.x, t.z - h.z ) < RIDGE.apart ) ) continue;
		taken.push( h );
		let px = h.x, pz = h.z;
		for ( let step = 0; step < MARCH[ 1 ]; step ++ ) {

			const e = 1, gx = dist( px + e, pz ) - dist( px - e, pz ), gz = dist( px, pz + e ) - dist( px, pz - e ), g = Math.hypot( gx, gz ) || 1;
			px += MARCH[ 0 ] * gx / g; pz += MARCH[ 0 ] * gz / g;

		}
		const ux = px - h.x, uz = pz - h.z, u = Math.hypot( ux, uz ) || 1;
		const ci = Math.round( h.x ), cj = Math.round( h.z );
		out.push( h.x, h.z, ux / u, uz / u,
			range( RIDGE.start, hash3i( ci, cj, 51 ) ), range( RIDGE.fall, hash3i( ci, cj, 52 ) ),
			range( RIDGE.length, hash3i( ci, cj, 53 ) ), range( RIDGE.width, hash3i( ci, cj, 54 ) ), 6.2832 * hash3i( ci, cj, 55 ) );

	}
	return new Float32Array( out );

}

// The shallowest depth (m) the headlands' ridges reach at ( x, z ), or Infinity off them. Along a
// ridge (t m out) the crest falls from its depth at the coast at its fall to the ridge's length,
// then at RIDGE.nose; across it (n m from the meandering axis) the top is rounded over the half
// width, which narrows out to RIDGE.tip of it, and the flanks fall at RIDGE.flank.
function ridgeDepth( sea: SeaGrid, x: number, z: number ): number {

	const r = sea.ridges, R = RIDGE;
	let best = Infinity;
	for ( let o = 0; o < r.length; o += RIDGE_STRIDE ) {

		const dx = x - r[ o ], dz = z - r[ o + 1 ], ux = r[ o + 2 ], uz = r[ o + 3 ];
		const t = dx * ux + dz * uz, L = r[ o + 6 ], w0 = r[ o + 7 ];
		if ( t < 0 || t > L + 60 ) continue;
		const n = dz * ux - dx * uz - R.meander * Math.sin( 6.2832 * t / R.wave + r[ o + 8 ] ) * smoothstep( 0, 25, t );
		const a = Math.abs( n );
		if ( a > w0 + 80 ) continue;
		const u = Math.min( 1, t / L ), w = w0 * ( 1 - ( 1 - R.tip ) * Math.pow( u, 1.3 ) );
		const tail = Math.max( 0, t - 0.6 * L ), bumps = 1.2 * fbm2( t / 25 + 3 * r[ o + 8 ], r[ o + 8 ] - 5.1, 2 );
		const crest = Math.max( R.top, r[ o + 4 ] + r[ o + 5 ] * t + R.nose * tail * tail / ( 0.8 * L ) + bumps * smoothstep( 0, 15, t ) );
		const across = a < w ? R.flank * a * a / ( 2 * w ) : R.flank * ( a - 0.5 * w );
		best = Math.min( best, crest + across );

	}
	return best;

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
 * field's at the coast (and the noises of the point), the smooth coast's from 8 m out (WIDE of the
 * wide blur, the narrow blur's `along`). */
export function coastAt( field: CoastField, sea: SeaGrid, x: number, z: number, s: number, out: CoastSample, along: AlongCoast ): void {

	// (from 8 m out the smooth coast alone: the sharp sample is not read)
	const w0 = smoothstep( 1, 8, s );
	if ( w0 < 1 ) { sampleCoast( field, x, z, out ); ALONG( x, z, along ); }
	if ( w0 <= 0 ) return;
	const n = BLUR_N, last = n - 1;
	const fx = Math.min( Math.max( ( x + LAND.half ) / BLUR_CELL, 0 ), last ), fz = Math.min( Math.max( ( z + LAND.half ) / BLUR_CELL, 0 ), last );
	const i = Math.min( Math.floor( fx ), last - 1 ), j = Math.min( Math.floor( fz ), last - 1 ), tx = fx - i, tz = fz - j;
	const d = sea.blur, a = ( j * n + i ) * 2 * K, b = a + 2 * K, c = a + n * 2 * K, e = c + 2 * K;
	const at = ( o: number, share: number ) => {

		const near = ( d[ a + o ] * ( 1 - tx ) + d[ b + o ] * tx ) * ( 1 - tz ) + ( d[ c + o ] * ( 1 - tx ) + d[ e + o ] * tx ) * tz;
		const f = o + K, wide = ( d[ a + f ] * ( 1 - tx ) + d[ b + f ] * tx ) * ( 1 - tz ) + ( d[ c + f ] * ( 1 - tx ) + d[ e + f ] * tx ) * tz;
		return near * ( 1 - share ) + wide * share;

	};
	COAST_KEYS.forEach( ( key, q ) => { out[ key ] = out[ key ] * ( 1 - w0 ) + at( q, WIDE ) * w0; } );
	ALONG_KEYS.forEach( ( key, q ) => { along[ key ] = along[ key ] * ( 1 - w0 ) + at( COAST_KEYS.length + q, 0 ) * w0; } );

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
	return reefFloor( s, sample, alongSample, x, z, x - s * gx / g, z - s * gz / g, smoothstep( 0.8, 0.97, g ), sea );

}

/**
 * The floor's zones at a point: each the share (0 .. 1) of the point that lies in it, as the
 * profile that builds the floor there has them (`reefFloor`), for what lives on the floor. The
 * reef's zones inside out: the reef `flat` (the moat and the crest together), its `moat` and in it
 * the sand `pool`s and the `bommie`s, the reef `crest`, the `channel`s through the reef, the
 * `spur`s and `groove`s on the front and the upper slope; the reef `front` (`wall`: how near it is
 * to a wall), the `upper` slope and the `patch` reefs on it, the `lower` slope and the `deep` floor.
 * The coast's own: the `sand` shallows of a beach without a reef, the `cliff`'s foot and its
 * boulders under a headland. The landforms over the profile: the headlands' `ridge`s, the `knoll`s
 * and pinnacles, the submerged `terrace`s. And the coast's `exposure` to the swell (the coast
 * field's `waves`).
 */
export interface SeaZones {
	depth: number; distance: number; exposure: number;
	flat: number; moat: number; pool: number; bommie: number; crest: number; channel: number;
	spur: number; groove: number; front: number; wall: number; upper: number; patch: number;
	lower: number; deep: number; sand: number; cliff: number; ridge: number; knoll: number; terrace: number;
}

/** A zones record to fill (`seaZones`). */
export function seaZonesRecord(): SeaZones {

	return {
		depth: 0, distance: 0, exposure: 0, flat: 0, moat: 0, pool: 0, bommie: 0, crest: 0, channel: 0,
		spur: 0, groove: 0, front: 0, wall: 0, upper: 0, patch: 0, lower: 0, deep: 0, sand: 0, cliff: 0,
		ridge: 0, knoll: 0, terrace: 0,
	};

}

/** The floor's zones at ( x, z ) into `out` (see SeaZones), read as `seaFloor` reads the floor:
 * `out.depth` is the floor's depth there (m, positive below the sea). */
export function seaZones( coast: CoastField, sea: SeaGrid, near: ( x: number, z: number ) => number, x: number, z: number, out: SeaZones ): SeaZones {

	const s = Math.max( 0, seaDistance( sea, near, x, z ) ), e = GRADIENT_STEP;
	const gx = ( seaDistance( sea, near, x + e, z ) - seaDistance( sea, near, x - e, z ) ) / ( 2 * e );
	const gz = ( seaDistance( sea, near, x, z + e ) - seaDistance( sea, near, x, z - e ) ) / ( 2 * e );
	const g = Math.hypot( gx, gz ) || 1;
	coastAt( coast, sea, x, z, s, sample, alongSample );
	out.depth = - reefFloor( s, sample, alongSample, x, z, x - s * gx / g, z - s * gz / g, smoothstep( 0.8, 0.97, g ), sea, out );
	out.distance = s;
	return out;

}

// The sea floor s >= 0 m out from the coast at ( x, z ) (m, negative below the sea), from the
// coast's values at the point (`coastAt`), its nearest
// coast point ( ax, az ) and how clear it lies of the lines where that point jumps (`clear`, 0 .. 1).
// With `zones`, the zones the point lies in, written as the profile passes them (`seaZones`): the
// floor's arithmetic is the same with them or without.
function reefFloor( s: number, c: CoastSample, k: AlongCoast, x: number, z: number, ax: number, az: number, clear: number, sea: SeaGrid, zones?: SeaZones ): number {

	const V = REEF;
	// ---- the coast's values round the point
	const exposure = c.waves, rocky = c.cliff, sand = c.beach, bank = c.bank;
	const along = k.flat;
	const along01 = clamp01( 0.5 + along );
	const bay = smoothstep( 0.005, 0.04, - c.convexity ), head = smoothstep( 0.005, 0.04, c.convexity );
	// the reef flat: on exposed coasts, never under a cliff, little in a bay
	const reef = smoothstep( V.exposure[ 0 ], V.exposure[ 1 ], exposure + 0.5 * along )
		* ( 1 - smoothstep( 0.35, 0.75, rocky ) ) * ( 1 - 0.7 * bay );
	const flatWidth = range( V.width, smoothstep( 0.3, 1, exposure ) ) * ( 0.45 + 1.1 * along01 );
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
	let groove = 0;
	if ( sag > 0 ) {

		const sp = lerp( 30, 18, exposure ); // spacing (m) at the crest: closer where more exposed
		const n = noise3( ax / sp + 4.1, 9.3, az / sp - 2.7 ) + 0.3 * noise3( ax / ( 0.45 * sp ) - 6.6, 1.2, az / ( 0.45 * sp ) + 3.9 );
		groove = 1 - smoothstep( 0.04, 0.2, Math.abs( n ) );
		d += sag * ( 1 + 1.5 * exposure ) * groove;

	}
	// the boulders under a cliff, and the floor's undulation growing with depth
	d += rocky * ( 1 - smoothstep( e1, e2, s ) ) * smoothstep( p, p + 2, s ) * 0.9 * fbm2( x / 3.5 + 1.1, z / 3.5 - 2.3, 3 );
	d -= Math.min( 3, 0.07 * d ) * smoothstep( 6, 14, d ) * fbm2( x / 19 + 2.2, z / 19 - 6.4, 3 );

	// ---- bommies in the moat, patch reefs on the upper slope
	const moatZone = reef * ( 1 - channel ) * smoothstep( 0.25 * W, 0.45 * W, s ) * ( 1 - smoothstep( W - crestW, W - 0.5 * crestW, s ) );
	const bommie = moatZone > 0 ? knolls( x, z, 9, V.bommies, 1.5, 4.5, 31 ) : 0;
	if ( moatZone > 0 ) d -= moatZone * bommie * Math.max( 0, d - 0.5 );
	const slopeZone = smoothstep( e1, e1 + 4, s ) * ( 1 - smoothstep( e2 - 4, e2, s ) );
	const patch = slopeZone > 0 ? knolls( x, z, 24, 0.5 * V.bommies, 4, 10, 37 ) : 0;
	if ( slopeZone > 0 ) d -= slopeZone * patch * Math.min( 4, 0.3 * d );

	// ---- the submerged terraces: a shelf where the slope reaches the terrace's depth, ending in a
	// step. The floor never rises along the slope: over the shelf it holds the terrace's depth, and
	// the step takes it back down to the slope
	const tw = smoothstep( 0.05, 0.3, fbm2( x / TERRACE.scale + 6.3, z / TERRACE.scale - 2.8, 2 ) );
	let shelf = 0;
	if ( tw > 0 ) {

		const tz = range( TERRACE.depth, clamp01( 0.5 + fbm2( x / ( 1.3 * TERRACE.scale ) - 1.9, z / ( 1.3 * TERRACE.scale ) + 4.2, 2 ) ) );
		const drop = range( TERRACE.drop, clamp01( 0.5 + fbm2( x / 90 + 9.4, z / 90 - 3.3, 2 ) ) );
		const held = Math.min( Math.max( d - tz, 0 ), drop ) * ( 1 - smoothstep( tz + drop, tz + drop + TERRACE.edge, d ) );
		d -= tw * held;
		// (on the shelf: where it holds the floor up a metre or more)
		shelf = tw * smoothstep( 0, 1, held );

	}

	// ---- the headlands' ridges: the floor rises onto a ridge, never falls (a smooth minimum, the
	// ridge's flanks roughened)
	const base = d;
	const ridge = ridgeDepth( sea, x, z );
	if ( ridge < d + RIDGE.blend ) d = smin( d, ridge + 0.6 * fbm2( x / 7 - 4.6, z / 7 + 1.3, 2 ), RIDGE.blend );
	const onRidge = base - d;

	// ---- knolls and pinnacles off the slope, their tops no shallower than KNOLL.top m nor than
	// KNOLL.keep of the floor's depth round them
	const rise = knollRise( sea, x, z );
	const beforeKnoll = d;
	if ( rise > 0 ) d = Math.min( d, smax( d - rise, Math.max( KNOLL.top, KNOLL.keep * d ), 3 ) );
	if ( zones ) {

		// The zones, each a share of the point (SeaZones). The flat holds the moat and the crest out to
		// the front's top (W); the crest is its last crestW metres; the front runs from W to its foot
		// (e1), the upper slope on to e2, the lower slope to e3. A landform counts from a metre of
		// rise (a ridge, a knoll) or of held floor (a terrace).
		const Z = zones, inFlat = 1 - smoothstep( W - 0.5, W + 0.5, s );
		Z.exposure = exposure;
		Z.flat = reef * inFlat;
		Z.crest = reef * ( 1 - channel ) * smoothstep( W - crestW, W - 0.6 * crestW, s ) * inFlat;
		Z.moat = moatZone;
		Z.bommie = moatZone * smoothstep( 0.05, 0.3, bommie );
		Z.pool = moatZone * ( 1 - Z.bommie ) * smoothstep( 0.55, 0.85, clamp01( 0.5 + 1.4 * pools ) );
		Z.channel = channel * ( 1 - smoothstep( e1, e1 + 12, s ) );
		Z.spur = sag * ( 1 - groove );
		Z.groove = sag * groove;
		Z.front = smoothstep( W - 0.5, W + 0.5, s ) * ( 1 - smoothstep( e1 - 1, e1 + 1, s ) );
		Z.wall = wall;
		Z.upper = smoothstep( e1 - 1, e1 + 1, s ) * ( 1 - smoothstep( e2 - 1, e2 + 1, s ) );
		Z.patch = slopeZone * smoothstep( 0.05, 0.3, patch );
		Z.lower = smoothstep( e2 - 1, e2 + 1, s ) * ( 1 - smoothstep( e3 - 2, e3 + 2, s ) );
		Z.deep = smoothstep( e3 - 2, e3 + 2, s );
		Z.sand = loose;
		Z.cliff = rocky * ( 1 - smoothstep( e1, e2, s ) );
		Z.ridge = smoothstep( 0.2, 1, onRidge );
		Z.knoll = smoothstep( 0.2, 1, beforeKnoll - d );
		Z.terrace = shelf * ( 1 - Z.ridge ) * ( 1 - Z.knoll );

	}
	return - d;

}

// The highest rise (m) of the knolls at ( x, z ) (KNOLL): each an ellipse with a smaller lobe
// beside it, the long axis along the coast (the sea grid's distance gives the coast's normal at
// its centre), its outline roughened, rising with steep flanks to a rounded top.
function knollRise( sea: SeaGrid, x: number, z: number ): number {

	const K = KNOLL, salt = 41, ci = Math.floor( x / K.cell ), cj = Math.floor( z / K.cell );
	let best = 0, rough = - 1;
	for ( let j = cj - 1; j <= cj + 1; j ++ ) for ( let i = ci - 1; i <= ci + 1; i ++ ) {

		if ( hash3i( i, j, salt ) >= K.share ) continue;
		const cx = ( i + 0.15 + 0.7 * hash3i( i, j, salt + 1 ) ) * K.cell, cz = ( j + 0.15 + 0.7 * hash3i( i, j, salt + 2 ) ) * K.cell;
		const r = range( K.r, hash3i( i, j, salt + 3 ) ), rt = r * range( K.aspect, hash3i( i, j, salt + 4 ) );
		const dx = x - cx, dz = z - cz;
		if ( dx * dx + dz * dz >= 4 * rt * rt ) continue;
		const sc = gridDistance( sea, cx, cz );
		if ( sc < K.reach[ 0 ] || sc > K.reach[ 1 ] ) continue;
		const nx = gridDistance( sea, cx + 4, cz ) - gridDistance( sea, cx - 4, cz ), nz = gridDistance( sea, cx, cz + 4 ) - gridDistance( sea, cx, cz - 4 );
		const nl = Math.sqrt( nx * nx + nz * nz ) || 1;
		if ( rough < 0 ) rough = 1 + 0.3 * fbm2( x / 11 - 3.3, z / 11 + 7.9, 2 );
		const h = range( K.rise, hash3i( i, j, salt + 5 ) );
		// the main lobe, and a lobe 0.6 of its size beside it, toward a side chosen per knoll
		const side = hash3i( i, j, salt + 6 ) < 0.5 ? - 1 : 1, lx = cx + side * 0.7 * rt * ( - nz / nl ), lz = cz + side * 0.7 * rt * ( nx / nl );
		for ( const [ ox, oz, k, hk ] of [ [ cx, cz, 1, 1 ], [ lx, lz, 0.6, 0.7 ] ] ) {

			const ex = x - ox, ez = z - oz;
			const dn = ( ex * nx + ez * nz ) / nl, dt = ( ez * nx - ex * nz ) / nl;
			const q = Math.sqrt( ( dn * dn ) / ( k * k * r * r ) + ( dt * dt ) / ( k * k * rt * rt ) ) * rough;
			if ( q < 1 ) best = Math.max( best, hk * h * smoothstep( 1, 0.15, q ) );

		}

	}
	return best;

}

// a smooth minimum of a and b over a blend of k
function smin( a: number, b: number, k: number ): number {

	const h = clamp01( 0.5 + 0.5 * ( b - a ) / k );
	return lerp( b, a, h ) - k * h * ( 1 - h );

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
