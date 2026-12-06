/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type { ShoreField } from '../RenderTypes.ts';

// The shore's wave fields as plain data, functions of the shore's distance field and the coast.
//
// The shore's wave fields as plain data (no three, no DOM): the rock's, functions of the shore's
// distance field alone, and the beaches' surf's, of the coast's beaches and floor as well, built at
// load; ShoreWaves.ts makes their textures.

/** What the beaches' surf reads of the coast (ShoreWaves.ts): the share of the coast that is a beach
 * at each point (0 to 1, carried out to sea and inland from the coast), the bed's height under
 * the water (m, the shallows' own up to the waterline) over the shore field's bounds, for the depth
 * the waves travel and break in, the beach's
 * foreshore slope (rise over run, likewise carried out), which the swash runs up, and the top of a
 * beach's berm (m above the sea), over which it spreads (Surf.ts `runup`). */
export interface SurfCoast { beach: ShoreField; floor: ShoreField; foreshore: ShoreField; berm: number }

/** A field's RGBA float texels, nx by nz. */
export interface FieldPixels { pixels: Float32Array; nx: number; nz: number }

// The fields' cell (m) over the shore field's bounds, whatever their extent: the world's fields
// cover a reef's platform tens of metres beyond the land, and the march's and the smoothing's cost
// goes as the cells' count.
const FIELD_CELL = 1;
const fieldGrid = ( shore: ShoreField ) => ( {
	nx: Math.max( 2, Math.round( shore.nx * shore.cell / FIELD_CELL ) ), nz: Math.max( 2, Math.round( shore.nz * shore.cell / FIELD_CELL ) ),
} );

// The shore's distance is clamped to LAND_REACH (the chunks' shore tiles), but the shelter's
// recovery runs from 18 to 36 m. Beyond the clamp the distance to the coast is the clamp plus the
// distance to the region under it (that region is the coast grown by the clamp), so the clamped
// cells take the distance to an unclamped cell plus that cell's own distance, an upper bound
// that is exact for a cell on the line to the coast: the least over the cells round the nearest. One exact Euclidean feature transform (Felzenszwalb and Huttenlocher, "Distance
// Transforms of Sampled Functions", 2012), separable: columns, then rows.
const SHORE_CLAMP = 24, REFINE = 2;
function unclampShore( distances: Float32Array, nx: number, nz: number, cellX: number, cellZ: number ): void {

	const count = nx * nz;
	// per cell, the squared z distance to the nearest site in its column, and that site's row
	const column = new Float64Array( count ).fill( Infinity ), row = new Int32Array( count ).fill( - 1 );
	let sites = 0;
	for ( let i = 0; i < nx; i ++ ) {

		let last = - 1;
		for ( let j = 0; j < nz; j ++ ) {

			if ( distances[ j * nx + i ] < SHORE_CLAMP ) { last = j; sites ++; }
			if ( last >= 0 ) { column[ j * nx + i ] = ( ( j - last ) * cellZ ) ** 2; row[ j * nx + i ] = last; }

		}
		last = - 1;
		for ( let j = nz - 1; j >= 0; j -- ) {

			if ( distances[ j * nx + i ] < SHORE_CLAMP ) last = j;
			const d = last >= 0 ? ( ( last - j ) * cellZ ) ** 2 : Infinity;
			if ( d < column[ j * nx + i ] ) { column[ j * nx + i ] = d; row[ j * nx + i ] = last; }

		}

	}
	if ( sites === 0 || sites === count ) return;
	// rows: the lower envelope of the parabolas ( x - x_q )^2 + column( q ) over the finite ones
	const v = new Int32Array( nx ), z = new Float64Array( nx + 1 );
	const out = distances.slice();
	for ( let j = 0; j < nz; j ++ ) {

		const o = j * nx;
		let n = - 1;
		for ( let q = 0; q < nx; q ++ ) {

			const fq = column[ o + q ];
			if ( fq === Infinity ) continue;
			const xq = q * cellX;
			let s = - Infinity;
			while ( n >= 0 ) {

				const xv = v[ n ] * cellX;
				s = ( fq + xq * xq - column[ o + v[ n ] ] - xv * xv ) / ( 2 * ( xq - xv ) );
				if ( s > z[ n ] ) break;
				n --;

			}
			n ++;
			v[ n ] = q; z[ n ] = n === 0 ? - Infinity : s; z[ n + 1 ] = Infinity;

		}
		if ( n < 0 ) continue;
		let e = 0;
		for ( let i = 0; i < nx; i ++ ) {

			const k = j * nx + i;
			while ( z[ e + 1 ] < i * cellX ) e ++;
			if ( distances[ k ] < SHORE_CLAMP ) continue;
			// the nearest site is close to the line to the coast, not on it: its neighbours may
			// lie nearer that line, so the least bound round it is taken
			const si = v[ e ], sj = row[ j * nx + si ];
			const a0 = Math.max( 0, si - REFINE ), a1 = Math.min( nx - 1, si + REFINE );
			const b0 = Math.max( 0, sj - REFINE ), b1 = Math.min( nz - 1, sj + REFINE );
			let best = Infinity;
			for ( let b = b0; b <= b1; b ++ ) {

				const ez = ( j - b ) * cellZ;
				for ( let a = a0; a <= a1; a ++ ) {

					const d = distances[ b * nx + a ], ex = ( i - a ) * cellX;
					if ( d < SHORE_CLAMP ) {

						const bound = Math.sqrt( ex * ex + ez * ez ) + d;
						if ( bound < best ) best = bound;

					}

				}

			}
			out[ k ] = best;

		}

	}
	distances.set( out );

}

/** A field's value at world ( x, z ), bilinear between its texels' centres, held at its edges. */
export function sampleShore( field: ShoreField, x: number, z: number ): number {

	const fx = Math.max( 0, Math.min( field.nx - 1, ( x - field.x0 ) / field.cell - 0.5 ) );
	const fz = Math.max( 0, Math.min( field.nz - 1, ( z - field.z0 ) / field.cell - 0.5 ) );
	const i = Math.floor( fx ), j = Math.floor( fz ), u = fx - i, v = fz - j;
	const ii = Math.min( i + 1, field.nx - 1 ), jj = Math.min( j + 1, field.nz - 1 );
	const a = field.data[ j * field.nx + i ], b = field.data[ j * field.nx + ii ];
	const c = field.data[ jj * field.nx + i ], d = field.data[ jj * field.nx + ii ];
	return ( a + ( b - a ) * u ) * ( 1 - v ) + ( c + ( d - c ) * u ) * v;

}

/** The waves' bed (`waveBed`): `sigma` (m) the Gaussian's standard deviation, a quarter of the
 * shortest wave the surf takes (the shallow-water wave over Surf.ts's least depth, 0.3 m, at the
 * shortest period, 6 s: 10.3 m long); `cell` (m) the field's cell, a share of sigma small enough
 * that the smooth bed's bilinear samples follow it. */
export const WAVE_BED = { sigma: 2.6, cell: 1 } as const;

/**
 * The bed as the waves feel it: the floor's heights low-passed at the waves' scale, for the depth
 * the coast's swell reads (ShoreWaves.ts). A wave answers to the depth
 * over a share of its length, not to each step of the floor under it (phase-resolving wave models
 * run on bathymetry smoothed to that scale): on the reef's floor the rock's steps and sand pockets
 * change the depth by metres within a metre. The land is held at `top` (m above the still
 * water, the beaches' berm) before the filter, so hills and cliffs do not lift the bed beside
 * them; the beach's face up to it keeps its slope through the waterline. Over the floor's bounds,
 * at WAVE_BED.cell (a whole number of the floor's cells), from the floor's mean in each cell and
 * a separable Gaussian, clamped at the edges.
 */
export function waveBed( floor: ShoreField, waterLevel: number, top: number ): ShoreField {

	const f = Math.max( 1, Math.round( WAVE_BED.cell / floor.cell ) ), cell = floor.cell * f;
	const nx = Math.ceil( floor.nx / f ), nz = Math.ceil( floor.nz / f ), count = nx * nz;
	const sum = new Float64Array( count ), taken = new Uint16Array( count ), ceiling = waterLevel + top;
	for ( let j = 0; j < floor.nz; j ++ ) for ( let i = 0; i < floor.nx; i ++ ) {

		const k = Math.floor( j / f ) * nx + Math.floor( i / f );
		sum[ k ] += Math.min( floor.data[ j * floor.nx + i ], ceiling );
		taken[ k ] ++;

	}
	const radius = Math.ceil( 3 * WAVE_BED.sigma / cell );
	const weights = Array.from( { length: 2 * radius + 1 }, ( _, r ) => Math.exp( - 0.5 * ( ( r - radius ) * cell / WAVE_BED.sigma ) ** 2 ) );
	const total = weights.reduce( ( a, w ) => a + w, 0 );
	const mean = new Float32Array( count ), across = new Float32Array( count ), out = new Float32Array( count );
	for ( let k = 0; k < count; k ++ ) mean[ k ] = sum[ k ] / taken[ k ];
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		let v = 0;
		for ( let r = - radius; r <= radius; r ++ ) v += weights[ r + radius ] * mean[ j * nx + Math.min( nx - 1, Math.max( 0, i + r ) ) ];
		across[ j * nx + i ] = v / total;

	}
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		let v = 0;
		for ( let r = - radius; r <= radius; r ++ ) v += weights[ r + radius ] * across[ Math.min( nz - 1, Math.max( 0, j + r ) ) * nx + i ];
		out[ j * nx + i ] = v / total;

	}
	return { data: out, nx, nz, x0: floor.x0, z0: floor.z0, cell };

}


// A geometric boundary only: confidence and distance gradient. Wave timing comes from FFT,
// so crossing wave systems never inherit the old single-period arrival-time field.
export function shoreBoundaryPixels( shore: ShoreField ): FieldPixels {

	const { nx, nz } = fieldGrid( shore );
	const width = shore.nx * shore.cell, height = shore.nz * shore.cell;
	const pixels = new Float32Array( nx * nz * 4 );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const x = shore.x0 + ( i + 0.5 ) * width / nx, z = shore.z0 + ( j + 0.5 ) * height / nz;
		const sd = sampleShore( shore, x, z );
		const gx = ( sampleShore( shore, x + 0.4, z ) - sampleShore( shore, x - 0.4, z ) ) / 0.8;
		const gz = ( sampleShore( shore, x, z + 0.4 ) - sampleShore( shore, x, z - 0.4 ) ) / 0.8;
		const k = ( j * nx + i ) * 4;
		pixels[ k ] = sd;
		pixels[ k + 1 ] = Math.min( 1, Math.max( 0, ( Math.hypot( gx, gz ) - 0.45 ) / 0.45 ) );
		pixels[ k + 2 ] = gx; pixels[ k + 3 ] = gz;

	}
	return { pixels, nx, nz };

}

/**
 * Directional energy shelter for the dominant swell. Our closed-island
 * extension: Tidewater's local direction alignment alone does not test intervening land.
 * R: swell amplitude transmission, G: central-ray visibility, BA: spatial derivatives of R.
 * This is an art-directed soft wave shadow, not a diffraction or fluid solver.
 */
export function shoreShelterPixels( shoreGrid: ShoreField, direction: { x: number; y: number }, spreadDegrees = 18 ): FieldPixels & { info: Record<string, unknown> } {

	// eslint-disable-next-line ponlai/scene-clock -- the field's build time, a readout
	const started = performance.now();
	const { nx, nz } = fieldGrid( shoreGrid );
	const info = { x0: shoreGrid.x0, z0: shoreGrid.z0, width: shoreGrid.nx * shoreGrid.cell, height: shoreGrid.nz * shoreGrid.cell,
		cellX: shoreGrid.nx * shoreGrid.cell / nx, cellZ: shoreGrid.nz * shoreGrid.cell / nz };
	const dx = direction.x, dz = direction.y;
	const shore = shoreGrid, count = nx * nz;
	const visible = new Float32Array( count ), direct = new Float32Array( count );
	const water = new Uint8Array( count ), distances = new Float32Array( count );
	const angles = [ - spreadDegrees, - spreadDegrees / 2, 0, spreadDegrees / 2, spreadDegrees ], weights = [ 1, 2, 6, 2, 1 ];
	// Each cell turns the fan by its own fraction of a step (a hash of its world position): five
	// fixed rays cut the penumbra into five steps, which read as streaks across the lee's calm.
	const jitter = ( x: number, z: number ): number => {

		let h = Math.imul( Math.round( x * 64 ) | 0, 0x27d4eb2d ) ^ Math.imul( Math.round( z * 64 ) | 0, 0x165667b1 );
		h = Math.imul( h ^ ( h >>> 15 ), 0x85ebca6b );
		h = Math.imul( h ^ ( h >>> 13 ), 0xc2b2ae35 );
		return ( ( h ^ ( h >>> 16 ) ) >>> 0 ) / 4294967296 - 0.5;

	};
	const rayAt = ( degrees: number, weight: number ) => {

		const a = degrees * Math.PI / 180;
		return { x: - dx * Math.cos( a ) + dz * Math.sin( a ), z: - dx * Math.sin( a ) - dz * Math.cos( a ), weight };

	};
	const x1 = info.x0 + info.width, z1 = info.z0 + info.height;
	const minimumStep = Math.min( info.cellX, info.cellZ, shore.cell ) * 0.5;
	// The box a contact can lie in: the shore texels at the contact's clearance or below, and a
	// texel round them (a bilinear sample is at most its four texels' largest). A ray that misses it,
	// or has passed it, is clear: the march below would find the same, at a cost that grows with the
	// fields' area times their span.
	const land = { x0: Infinity, z0: Infinity, x1: - Infinity, z1: - Infinity };
	for ( let j = 0; j < shore.nz; j ++ ) for ( let i = 0; i < shore.nx; i ++ ) {

		if ( shore.data[ j * shore.nx + i ] > 0.001 ) continue;
		const x = shore.x0 + ( i + 0.5 ) * shore.cell, z = shore.z0 + ( j + 0.5 ) * shore.cell;
		land.x0 = Math.min( land.x0, x - shore.cell ); land.x1 = Math.max( land.x1, x + shore.cell );
		land.z0 = Math.min( land.z0, z - shore.cell ); land.z1 = Math.max( land.z1, z + shore.cell );

	}
	// (the distance along a ray at which it leaves the box; - 1 when it never meets it)
	const leaves = ( x: number, z: number, rx: number, rz: number ): number => {

		let enter = 0, exit = Infinity;
		for ( const [ p, r, b0, b1 ] of [ [ x, rx, land.x0, land.x1 ], [ z, rz, land.z0, land.z1 ] ] ) {

			if ( Math.abs( r ) < 1e-12 ) { if ( p < b0 || p > b1 ) return - 1; continue; }
			const t0 = ( b0 - p ) / r, t1 = ( b1 - p ) / r;
			enter = Math.max( enter, Math.min( t0, t1 ) ); exit = Math.min( exit, Math.max( t0, t1 ) );

		}
		return exit >= enter ? exit : - 1;

	};
	const trace = ( x: number, z: number, rx: number, rz: number ): number => {

		const exit = leaves( x, z, rx, rz );
		if ( exit < 0 ) return 1;
		let distance = minimumStep;
		// The shore SDF is sampled more densely than this field. Conservative, capped steps
		// retain narrow rock shoulders without marching at fixed resolution across open sea.
		while ( distance < Math.hypot( info.width, info.height ) && distance <= exit ) {

			const px = x + rx * distance, pz = z + rz * distance;
			if ( px < info.x0 || pz < info.z0 || px > x1 || pz > z1 ) return 1;
			const clearance = sampleShore( shore, px, pz );
			// A millimetre tolerance covers grazing contacts below the shore-grid precision.
			if ( clearance <= 0.001 ) return 0;
			distance += Math.max( minimumStep, Math.min( 2, clearance * 0.65 ) );

		}
		return 1;

	};
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i, x = info.x0 + ( i + 0.5 ) * info.cellX, z = info.z0 + ( j + 0.5 ) * info.cellZ;
		const sd = sampleShore( shore, x, z );
		distances[ k ] = sd;
		if ( sd <= 0 ) continue;
		water[ k ] = 1;
		let sum = 0;
		const turn = jitter( x, z ) * spreadDegrees / 2;
		for ( let ray = 0; ray < angles.length; ray ++ ) {

			const r = rayAt( angles[ ray ] + turn, weights[ ray ] ), visibility = trace( x, z, r.x, r.z );
			sum += visibility * r.weight;
			if ( ray === 2 ) direct[ k ] = visibility;

		}
		visible[ k ] = sum / 12;

	}
	unclampShore( distances, nx, nz, info.cellX, info.cellZ );
	// Blur water neighbours only. This removes fan/grid steps (and the jitter's noise) at penumbra
	// boundaries without bleeding a fully exposed wave through the solid island into a small inlet.
	for ( let pass = 0; pass < 8; pass ++ ) {

		const previous = visible.slice();
		for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

			const k = j * nx + i;
			if ( ! water[ k ] ) continue;
			let sum = previous[ k ] * 4, weight = 4;
			for ( const next of [ i > 0 ? k - 1 : - 1, i < nx - 1 ? k + 1 : - 1, j > 0 ? k - nx : - 1, j < nz - 1 ? k + nx : - 1 ] ) {

				if ( next >= 0 && water[ next ] ) { sum += previous[ next ]; weight ++; }

			}
			visible[ k ] = sum / weight;

		}

	}
	const pixels = new Float32Array( count * 4 );
	const amplitude = ( k: number ): number => {

		if ( ! water[ k ] ) return 0;
		// Recover distant wind sea before the finite field edge; clamp-to-edge samples
		// must not carry an infinite, straight shadow strip across the offshore FFT.
		const t = Math.max( 0, Math.min( 1, ( distances[ k ] - 18 ) / 18 ) );
		const recovery = t * t * ( 3 - 2 * t );
		const i = k % nx, j = Math.floor( k / nx );
		const border = Math.min( ( i + 0.5 ) * info.cellX, ( nx - i - 0.5 ) * info.cellX,
			( j + 0.5 ) * info.cellZ, ( nz - j - 0.5 ) * info.cellZ );
		const edge = Math.max( 0, Math.min( 1, ( border - 1 ) / 4 ) );
		const edgeWeight = edge * edge * ( 3 - 2 * edge );
		// The cached correction has an exact zero rim at every heading. Only the local
		// energy shadow is bounded; the incident FFT waves continue over the whole sea.
		return 1 - ( 1 - ( 0.06 + 0.94 * visible[ k ] ) ) * ( 1 - recovery ) * edgeWeight;

	};
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i, out = k * 4;
		pixels[ out ] = amplitude( k ); pixels[ out + 1 ] = direct[ k ];
		if ( ! water[ k ] ) continue;
		// One-sided water differences avoid an artificial damping-gradient seam at land.
		const left = i > 0 && water[ k - 1 ] ? k - 1 : k, right = i < nx - 1 && water[ k + 1 ] ? k + 1 : k;
		const down = j > 0 && water[ k - nx ] ? k - nx : k, up = j < nz - 1 && water[ k + nx ] ? k + nx : k;
		pixels[ out + 2 ] = ( amplitude( right ) - amplitude( left ) ) / Math.max( ( right - left ) * info.cellX, info.cellX );
		pixels[ out + 3 ] = ( amplitude( up ) - amplitude( down ) ) / Math.max( ( up - down ) / nx * info.cellZ, info.cellZ );

	}
	// Extend the water-side amplitude and gradient into land for linear filtering. A zero
	// land amplitude would add a false shoreline ramp that its one-sided gradient omits.
	// This extension never participates in tracing or smoothing.
	const queue = new Int32Array( count ), reached = water.slice();
	let head = 0, tail = 0;
	for ( let k = 0; k < count; k ++ ) if ( water[ k ] ) queue[ tail ++ ] = k;
	while ( head < tail ) {

		const k = queue[ head ++ ], i = k % nx, j = Math.floor( k / nx );
		for ( const next of [ i > 0 ? k - 1 : - 1, i < nx - 1 ? k + 1 : - 1, j > 0 ? k - nx : - 1, j < nz - 1 ? k + nx : - 1 ] ) {

			if ( next < 0 || reached[ next ] ) continue;
			reached[ next ] = 1;
			pixels[ next * 4 ] = pixels[ k * 4 ];
			pixels[ next * 4 + 2 ] = pixels[ k * 4 + 2 ]; pixels[ next * 4 + 3 ] = pixels[ k * 4 + 3 ];
			queue[ tail ++ ] = next;

		}

	}
	// eslint-disable-next-line ponlai/scene-clock -- the field's build time, a readout
	return { pixels, nx, nz, info: { direction: [ dx, dz ], fanDegrees: angles, residualAmplitude: 0.06, buildMs: performance.now() - started } };

}

/** What the surf reads of the coast itself, whatever the swell, over the surf field's texels
 * (`surfFieldPixels`, nx by nz over the shore field's bounds): R the beaches' foreshore slope, for
 * the swash, which reads it at a point's nearest shore point; G the beach's share of the coast
 * (0 to 1), which tells the sand, where the swash takes a wave over, from the rock, where it strikes
 * and turns white. */
export function coastPixels( shore: ShoreField, nx: number, nz: number, coast: SurfCoast ): FieldPixels {

	const cellX = shore.nx * shore.cell / nx, cellZ = shore.nz * shore.cell / nz;
	const pixels = new Float32Array( nx * nz * 4 );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = ( j * nx + i ) * 4, x = shore.x0 + ( i + 0.5 ) * cellX, z = shore.z0 + ( j + 0.5 ) * cellZ;
		pixels[ k ] = sampleShore( coast.foreshore, x, z );
		pixels[ k + 1 ] = Math.min( 1, Math.max( 0, sampleShore( coast.beach, x, z ) ) );

	}
	return { pixels, nx, nz };

}

// The surf field: how long the swell takes to reach each point, the way it travels there, how much
// of it arrives and where along its crest the point lies (ShoreWaves.ts reads it).
//
// The swell enters the field's bounds as one plane wave along `direction` from the sides it comes
// in by, and travels at the shallow-water speed sqrt( g d ) of the floor's depth d there (d held
// between SURF_DEPTH's ends: deeper water carries the swell at about its deep-water speed, and a
// film of water at the shore at its least), so the travel time T is the eikonal's solution
// |grad T| = 1 / c, solved by fast marching (Sethian, "A fast marching level set method for
// monotonically advancing fronts", 1996) over the water alone: the land blocks it, and the swell
// reaches a lee only round the island. Its crests are the lines of equal T: they turn to meet the
// shore as the shallows slow them (refraction) and wrap round a headland into the bays beside it.
// The way the swell travels is T's gradient. How much of it arrives is the shelter's transmission
// (`shoreShelterPixels`) times the share of a wave that a shore facing away from the swell turns
// toward itself: refraction spreads the crest over a longer stretch of shore as it turns, and its
// height falls as the square root of the cosine of the angle it came in at (the refraction
// coefficient of linear wave theory), to nothing on a shore the swell runs along or away from.
// Over the land each channel holds the nearest water's (the swash reads the time the wave reached
// the shore).
// R: T (s), GB: the travel direction times the share arriving, A: the place along the crest (m).
//
// The place along the crest: a wave's height and its crest's wobble differ along the crest (Surf.ts
// `waveAmplitude`, `wobble`), and a stretch of crest keeps its own as it runs in, so they are
// functions of a coordinate that is constant along the swell's rays. Where the swell enters the
// bounds it is the distance across the swell's heading (tidewater's `along` on its one straight
// beach), and the march carries it in from each texel's upwind neighbours, weighted as the eikonal's
// update weights them (the characteristic through the texel). It is continuous wherever the rays
// are: it jumps only where two ways of the swell meet (behind the island, or round a reef), and
// there it is spread along the crests. (A point's nearest shore point does not serve: it jumps
// along the middle of every bay and channel.)
//
// The same march gives the coast's swell (`train`, ShoreWaves.ts `swellAt`): the open sea's swell
// as it crosses the shelf and wraps round the island, on every coast, not only the beaches. How much
// of it arrives is the shelter's transmission where the swell sees the point, and where the island
// hides it the share that bends round into its shadow: the longer the way round the land than the
// straight line (a second march at the open sea's speed), the less (DIFFRACTION: a share at the
// shadow's edge, falling over `reach` m of the way round). Its height is held under the depth-limited height of the shallowest water it
// crossed (`limit`): each point takes its upwind neighbours' limit and its own depth's, so a swell
// that crossed a reef's crest runs on into the lagoon behind it at the height the crest let
// through, as a reef flat's waves do (DEPTH_LIMITED: amplitude over depth, a wave height of about
// 0.45 times the depth).
// train R: the share arriving, G: the amplitude's limit (m), BA: the travel direction.
const SURF_DEPTH = [ 0.3, 20 ] as const, GRAVITY = 9.81;
const DIFFRACTION = { edge: 0.45, reach: 40 } as const;
const DEPTH_LIMITED = 0.22;
// how far (m, a standard deviation) the travel time is smoothed and the place along the crest is
// spread along the crests, and the step (m) of that spread (see `surfFieldPixels`)
const CREST_SPREAD = 8, SPREAD_STEP = 2;
export function surfFieldPixels( shore: ShoreField, shelter: FieldPixels, coast: SurfCoast, direction: { x: number; y: number }, waterLevel: number ):
	FieldPixels & { train: Float32Array; info: Record<string, unknown> } {

	// eslint-disable-next-line ponlai/scene-clock -- the field's build time, a readout
	const started = performance.now();
	const { nx, nz } = shelter, count = nx * nz;
	const width = shore.nx * shore.cell, height = shore.nz * shore.cell, cellX = width / nx, cellZ = height / nz;
	const speed = new Float32Array( count ), water = new Uint8Array( count ), facing = new Float32Array( count );
	const cap = new Float32Array( count ), still = new Float32Array( count );
	const kx = direction.x, kz = direction.y;
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i, x = shore.x0 + ( i + 0.5 ) * cellX, z = shore.z0 + ( j + 0.5 ) * cellZ;
		if ( sampleShore( shore, x, z ) <= 0 ) continue;
		water[ k ] = 1;
		const below = waterLevel - sampleShore( coast.floor, x, z );
		const depth = Math.min( SURF_DEPTH[ 1 ], Math.max( SURF_DEPTH[ 0 ], below ) );
		speed[ k ] = Math.sqrt( GRAVITY * depth );
		cap[ k ] = DEPTH_LIMITED * Math.max( below, 0 );
		still[ k ] = depth;
		// the shore's facing: its distance's gradient points out to sea
		const gx = sampleShore( shore, x + 2, z ) - sampleShore( shore, x - 2, z ), gz = sampleShore( shore, x, z + 2 ) - sampleShore( shore, x, z - 2 );
		const g = Math.hypot( gx, gz );
		facing[ k ] = g > 1e-4 ? - ( gx * kx + gz * kz ) / g : 1;

	}
	const limit = new Float32Array( count );
	// (a texel on a side the swell comes in by: the side's outward normal against the travel direction)
	const enters = ( i: number, j: number ) => ( i === 0 && kx > 0 ) || ( i === nx - 1 && kx < 0 ) || ( j === 0 && kz > 0 ) || ( j === nz - 1 && kz < 0 );
	// Fast marching from the sides the swell comes in by, at a speed per texel; `known` is told of
	// each texel as its time becomes final, in the order of their times.
	const march = ( speed: Float32Array, known?: ( k: number, i: number, j: number, time: Float64Array, state: Uint8Array ) => void ): Float64Array => {

	const time = new Float64Array( count ).fill( Infinity ), state = new Uint8Array( count ); // 0 far, 1 trial, 2 known
	const heap: number[] = [];
	const push = ( k: number ) => {

		heap.push( k );
		let c = heap.length - 1;
		while ( c > 0 ) {

			const p = ( c - 1 ) >> 1;
			if ( time[ heap[ p ] ] < time[ heap[ c ] ] || ( time[ heap[ p ] ] === time[ heap[ c ] ] && heap[ p ] < heap[ c ] ) ) break;
			[ heap[ p ], heap[ c ] ] = [ heap[ c ], heap[ p ] ];
			c = p;

		}

	};
	const before = ( a: number, b: number ) => time[ a ] < time[ b ] || ( time[ a ] === time[ b ] && a < b );
	const pop = (): number => {

		const top = heap[ 0 ], last = heap.pop()!;
		if ( heap.length > 0 ) {

			heap[ 0 ] = last;
			let c = 0;
			for ( ;; ) {

				const l = 2 * c + 1, r = l + 1;
				let m = c;
				if ( l < heap.length && before( heap[ l ], heap[ m ] ) ) m = l;
				if ( r < heap.length && before( heap[ r ], heap[ m ] ) ) m = r;
				if ( m === c ) break;
				[ heap[ m ], heap[ c ] ] = [ heap[ c ], heap[ m ] ];
				c = m;

			}

		}
		return top;

	};
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i;
		if ( ! water[ k ] ) continue;
		if ( ! enters( i, j ) ) continue;
		const x = shore.x0 + ( i + 0.5 ) * cellX, z = shore.z0 + ( j + 0.5 ) * cellZ;
		time[ k ] = ( x * kx + z * kz ) / deep;
		state[ k ] = 1;
		push( k );

	}
	const solve = ( i: number, j: number ): number => {

		const k = j * nx + i;
		const tx = Math.min( i > 0 && state[ k - 1 ] === 2 ? time[ k - 1 ] : Infinity, i < nx - 1 && state[ k + 1 ] === 2 ? time[ k + 1 ] : Infinity );
		const tz = Math.min( j > 0 && state[ k - nx ] === 2 ? time[ k - nx ] : Infinity, j < nz - 1 && state[ k + nx ] === 2 ? time[ k + nx ] : Infinity );
		const f = 1 / speed[ k ];
		// (the upwind quadratic ( ( T - tx ) / hx )^2 + ( ( T - tz ) / hz )^2 = f^2, or one side alone)
		if ( tx === Infinity ) return tz + f * cellZ;
		if ( tz === Infinity ) return tx + f * cellX;
		const a = 1 / ( cellX * cellX ) + 1 / ( cellZ * cellZ ), b = - 2 * ( tx / ( cellX * cellX ) + tz / ( cellZ * cellZ ) );
		const c = tx * tx / ( cellX * cellX ) + tz * tz / ( cellZ * cellZ ) - f * f;
		const disc = b * b - 4 * a * c;
		const two = disc >= 0 ? ( - b + Math.sqrt( disc ) ) / ( 2 * a ) : - Infinity;
		return two >= Math.max( tx, tz ) ? two : Math.min( tx + f * cellX, tz + f * cellZ );

	};
	while ( heap.length > 0 ) {

		const k = pop();
		if ( state[ k ] === 2 ) continue;
		state[ k ] = 2;
		const i = k % nx, j = ( k - i ) / nx;
		known?.( k, i, j, time, state );
		for ( const [ a, b ] of [ [ i - 1, j ], [ i + 1, j ], [ i, j - 1 ], [ i, j + 1 ] ] ) {

			if ( a < 0 || b < 0 || a >= nx || b >= nz ) continue;
			const n = b * nx + a;
			if ( ! water[ n ] || state[ n ] === 2 ) continue;
			const t = solve( a, b );
			if ( t < time[ n ] ) { time[ n ] = t; state[ n ] = 1; push( n ); }

		}

	}
	return time;

	};
	const deep = Math.sqrt( GRAVITY * SURF_DEPTH[ 1 ] );
	// The swell's travel time over the floor; each texel's limit is its upwind neighbours' (known,
	// earlier) under its own depth's, and the highest wave's height theirs shoaled to its depth and,
	// where they were broken, relaxed toward the stable height over the way from them.
	// the place along the crest (see the note above)
	const crest = new Float32Array( count );
	const time = march( speed, ( k, i, j, t, state ) => {

		let sum = 0, n = 0;
		// (the characteristic's weights: each upwind neighbour by its share of the time's gradient)
		let weight = 0, place = 0;
		for ( const u of [ i > 0 ? k - 1 : - 1, i < nx - 1 ? k + 1 : - 1, j > 0 ? k - nx : - 1, j < nz - 1 ? k + nx : - 1 ] ) {

			if ( u >= 0 && state[ u ] === 2 && t[ u ] < t[ k ] ) {

				const h = u === k - 1 || u === k + 1 ? cellX : cellZ, w = ( t[ k ] - t[ u ] ) / ( h * h );
				weight += w; place += w * crest[ u ];
				sum += limit[ u ]; n ++;

			}

		}
		limit[ k ] = n > 0 ? Math.min( cap[ k ], sum / n ) : cap[ k ];
		if ( weight === 0 || enters( i, j ) ) {

			// (where the swell enters, each texel of those sides its own start, whichever of them the
			// march knew first)
			const x = shore.x0 + ( i + 0.5 ) * cellX, z = shore.z0 + ( j + 0.5 ) * cellZ;
			crest[ k ] = z * kx - x * kz;

		} else crest[ k ] = place / weight;

	} );
	// The time at the open sea's speed everywhere: how much longer than the straight line the way
	// round the land is (m), 0 wherever the swell sees the point.
	const detour = march( new Float32Array( count ).fill( deep ) );
	// Smoothed over water neighbours: the first-order march leaves facets along the crests, and where
	// the swell reaches water by two ways (over a reef flat and round it through a channel) the first
	// arrival's crests meet in a corner, which a real crest rounds by diffraction over its Fresnel
	// width. The time is smoothed by CREST_SPREAD m: a straight crest keeps its place (a linear time
	// is unchanged), a corner turns into a bend.
	const reached = new Uint8Array( count );
	for ( let k = 0; k < count; k ++ ) reached[ k ] = water[ k ] && time[ k ] < Infinity ? 1 : 0;
	const smooth = ( values: Float64Array | Float32Array, passes: number ) => {

		for ( let pass = 0; pass < passes; pass ++ ) {

			const previous = values.slice();
			for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

				const k = j * nx + i;
				if ( ! reached[ k ] ) continue;
				let sum = previous[ k ] * 4, weight = 4;
				for ( const n of [ i > 0 ? k - 1 : - 1, i < nx - 1 ? k + 1 : - 1, j > 0 ? k - nx : - 1, j < nz - 1 ? k + nx : - 1 ] ) {

					if ( n >= 0 && reached[ n ] ) { sum += previous[ n ]; weight ++; }

				}
				values[ k ] = sum / weight;

			}

		}

	};
	// (a pass's variance along an axis is a quarter of the cell's square)
	smooth( time, Math.max( 4, Math.ceil( 4 * CREST_SPREAD * CREST_SPREAD / ( Math.min( cellX, cellZ ) ** 2 ) ) ) );
	smooth( facing, 6 );
	smooth( limit, 2 );
	// The march takes each texel's place along the crest from the path that reaches it first, so
	// where a crest is fed by two ways (over a reef flat and through a channel, or round both sides
	// of the island) the place jumps between neighbours. It is spread along the crests (across the
	// travel time's gradient) by CREST_SPREAD m, so the waves' heights and the crests' wobble change
	// over that width instead of at a cut.
	const crestwise = new Float32Array( count * 2 );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i;
		if ( ! reached[ k ] ) continue;
		const l = i > 0 && reached[ k - 1 ] ? k - 1 : k, r = i < nx - 1 && reached[ k + 1 ] ? k + 1 : k;
		const dn = j > 0 && reached[ k - nx ] ? k - nx : k, up = j < nz - 1 && reached[ k + nx ] ? k + nx : k;
		const gx = ( time[ r ] - time[ l ] ) / cellX, gz = ( time[ up ] - time[ dn ] ) / cellZ, g = Math.hypot( gx, gz );
		if ( g > 1e-9 ) { crestwise[ k * 2 ] = - gz / g; crestwise[ k * 2 + 1 ] = gx / g; }

	}
	const along = SPREAD_STEP;
	const spreadPasses = Math.ceil( 2 * CREST_SPREAD * CREST_SPREAD / ( along * along ) );
	// (only over the shelf: the deep water's texels, which the swell reaches straight, keep their own)
	const spreading: number[] = [];
	for ( let k = 0; k < count; k ++ ) if ( reached[ k ] && still[ k ] < SURF_DEPTH[ 1 ] ) spreading.push( k );
	// Each of those texels' two taps, a step of `along` m each way along its crest (the variance grows
	// by along^2 / 2 a pass), bilinear over the reached texels: four texels and their weights a tap,
	// the same for every field and every pass. A tap with no reached texel is the texel itself.
	const taps = new Int32Array( spreading.length * 8 ), tapWeights = new Float32Array( spreading.length * 8 );
	spreading.forEach( ( k, c ) => {

		const i = k % nx, j = ( k - i ) / nx;
		const tx = crestwise[ k * 2 ] * along / cellX, tz = crestwise[ k * 2 + 1 ] * along / cellZ;
		for ( let side = 0; side < 2; side ++ ) {

			const fx = Math.min( nx - 1, Math.max( 0, i + ( side ? - tx : tx ) ) ), fz = Math.min( nz - 1, Math.max( 0, j + ( side ? - tz : tz ) ) );
			const i0 = Math.floor( fx ), j0 = Math.floor( fz ), i1 = Math.min( nx - 1, i0 + 1 ), j1 = Math.min( nz - 1, j0 + 1 );
			const ux = fx - i0, uz = fz - j0;
			const corners = [ [ j0 * nx + i0, ( 1 - ux ) * ( 1 - uz ) ], [ j0 * nx + i1, ux * ( 1 - uz ) ], [ j1 * nx + i0, ( 1 - ux ) * uz ], [ j1 * nx + i1, ux * uz ] ]
				.map( ( [ n, w ] ) => [ n, reached[ n ] ? w : 0 ] );
			const total = corners.reduce( ( sum, [ , w ] ) => sum + w, 0 );
			corners.forEach( ( [ n, w ], e ) => {

				const at = c * 8 + side * 4 + e;
				taps[ at ] = total > 0 ? n : k;
				tapWeights[ at ] = total > 0 ? w / total / 4 : e === 0 ? 0.25 : 0;

			} );

		}

	} );
	const spread = ( values: Float32Array ) => {

		for ( let pass = 0; pass < spreadPasses; pass ++ ) {

			const previous = values.slice();
			for ( let c = 0; c < spreading.length; c ++ ) {

				let sum = previous[ spreading[ c ] ] / 2;
				for ( let at = c * 8; at < c * 8 + 8; at ++ ) sum += previous[ taps[ at ] ] * tapWeights[ at ];
				values[ spreading[ c ] ] = sum;

			}

		}
		smooth( values, 2 );

	};
	spread( crest );
	const pixels = new Float32Array( count * 4 ), train = new Float32Array( count * 4 );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i, out = k * 4;
		if ( ! reached[ k ] ) continue;
		pixels[ out + 3 ] = crest[ k ];
		// (one-sided differences at the land, as the shelter's)
		const left = i > 0 && reached[ k - 1 ] ? k - 1 : k, right = i < nx - 1 && reached[ k + 1 ] ? k + 1 : k;
		const down = j > 0 && reached[ k - nx ] ? k - nx : k, up = j < nz - 1 && reached[ k + nx ] ? k + nx : k;
		let gx = ( time[ right ] - time[ left ] ) / Math.max( ( right - left ) * cellX, cellX );
		let gz = ( time[ up ] - time[ down ] ) / Math.max( ( up - down ) / nx * cellZ, cellZ );
		const g = Math.hypot( gx, gz );
		if ( g > 1e-9 ) { gx /= g; gz /= g; } else { gx = kx; gz = kz; }
		const arriving = shelter.pixels[ out ] * Math.sqrt( Math.max( facing[ k ], 0 ) );
		pixels[ out ] = time[ k ];
		pixels[ out + 1 ] = gx * arriving; pixels[ out + 2 ] = gz * arriving;
		const x = shore.x0 + ( i + 0.5 ) * cellX, z = shore.z0 + ( j + 0.5 ) * cellZ;
		const around = Math.max( 0, detour[ k ] * deep - ( x * kx + z * kz ) );
		train[ out ] = Math.max( shelter.pixels[ out ], DIFFRACTION.edge * Math.exp( - around / DIFFRACTION.reach ) );
		train[ out + 1 ] = limit[ k ];
		train[ out + 2 ] = gx; train[ out + 3 ] = gz;

	}
	// the land takes the nearest water's; water the swell never reaches (a lake inside the land)
	// keeps its zeros, none of the swell arriving, and gives them to the land round it
	const queue = new Int32Array( count ), filled = new Uint8Array( count );
	let head = 0, tail = 0;
	for ( let k = 0; k < count; k ++ ) if ( water[ k ] ) { filled[ k ] = 1; queue[ tail ++ ] = k; }
	while ( head < tail ) {

		const k = queue[ head ++ ], i = k % nx, j = ( k - i ) / nx;
		for ( const n of [ i > 0 ? k - 1 : - 1, i < nx - 1 ? k + 1 : - 1, j > 0 ? k - nx : - 1, j < nz - 1 ? k + nx : - 1 ] ) {

			if ( n < 0 || filled[ n ] ) continue;
			filled[ n ] = 1;
			for ( const values of [ pixels, train ] ) values.copyWithin( n * 4, k * 4, k * 4 + 4 );
			queue[ tail ++ ] = n;

		}

	}
	// eslint-disable-next-line ponlai/scene-clock -- the field's build time, a readout
	return { pixels, train, nx, nz, info: { direction: [ kx, kz ], buildMs: performance.now() - started } };

}
