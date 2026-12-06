import { hash3i } from '../../render/data.ts';

// A school of fish as a stepped simulation: each fish steers by its nearest neighbours.
//
// Each fish of a school steers itself (Reynolds 1987, "Flocks, Herds, and Schools: A Distributed
// Behavioral Model", SIGGRAPH: separation, alignment and cohesion with the flockmates of a
// neighbourhood set by a distance and an angle). The neighbourhood is the zones' model (Couzin,
// Krause, James, Ruxton and Franks 2002, "Collective Memory and Spatial Sorting in Animal Groups",
// J. Theor. Biol. 218: three zones, repulsion first, then orientation and attraction, and a blind
// volume behind), its radii in the fish's body lengths; and each fish reads only its NEIGHBOURS
// nearest (a fixed number rather than all within a distance: Ballerini et al. 2008, "Interaction
// ruling animal collective behavior depends on topological rather than metric distance", PNAS
// 105(4), measured six or seven in starling flocks). Repulsion takes priority softly: the more a
// fish is crowded, the less it heeds the others' heading and pull.
//
// Besides its neighbours, each fish is drawn toward its group's target (`SchoolTarget`: a point that
// moves along the group's route, SeaLife.ts), only past the target's radius and the harder the
// farther; leans to the target's heading (`follow`), the school's common direction; keeps its
// target's depth; keeps clear of the floor under it and ahead of it (the floor's rise turns it
// downhill) and under the surface; and flees a threat (`Threat`: a passing predator) within its
// reach: away from it and to the side of its track, faster and turning harder, so a school splits
// round the predator and closes behind it. A slow wander (a relaxed random heading) keeps a still
// school alive. The steering is a weighted sum (`SchoolTuning`, per kind: the kinds differ by their
// values alone); the fish turns toward it at most its turn rate and eases its speed toward a
// cruise that hurries a fish left behind its target and slows one ahead.
//
// The step. Every fish reads the state the step starts from and writes the next one apart, so the
// result does not depend on the order the fish are taken in; the neighbours come from a grid of the
// school's own (cells of half the attraction's radius, sorted by cell and then by index), the
// nearest kept by distance, then by index. The wander's randomness is an integer hash of the fish,
// the step's number and the school's seed. Nothing reads a clock: a step is a step.
//
// Where it runs (SeaLife.ts): at RATE steps a second on a grid of the scene clock (step k at
// k / RATE seconds), a frame taking the steps it crosses and drawing between the last two. A start
// (`start`) places each fish where its group's formation puts it at the start's time, with that
// motion's velocity, and WARMUP steps run before the first frame drawn: a load and a scene jump
// both start from the same place at the same step, so they draw the same frame.

/** Steps a second. */
export const RATE = 20;
/** The step (s). */
export const STEP = 1 / RATE;

const TAU = Math.PI * 2;
// the most cells a school's grid takes; a school spread wider than that coarsens it
const MOST_CELLS = 4096;
// how far ahead the floor is felt, in seconds of swimming (at least a metre)
const LOOK = 1.5;
// the floor's and the surface's soft margins (m): inside them a fish is pushed off, the harder the
// closer
const MARGIN = 0.6;

/** How a kind schools: its values alone distinguish it (SeaLife.ts). */
export interface SchoolTuning {
	/** The zones' outer radii, in body lengths: repulsion, orientation, attraction. */
	zones: readonly [ number, number, number ];
	/** How many of the nearest a fish heeds. */
	neighbours: number;
	/** The blind cone behind the fish, its full angle (rad). */
	blind: number;
	/** The steering's weights: away from the crowded, along the others' heading, toward the others. */
	repel: number; align: number; attract: number;
	/** Toward the group's target past its radius, and along its heading. */
	target: number; follow: number;
	/** Toward the target's depth (per metre off it). */
	depth: number;
	/** The share of the neighbours' steering kept up and down (schools are flat). */
	flat: number;
	/** The most turn while cruising (rad/s), the speed's easing (m/s²), the most pitch (rad). */
	turn: number; accel: number; pitch: number;
	/** The wander's weight and how fast it changes (its share renewed a step). */
	wander: number; renew: number;
	/** Against a threat: the weight away from it, the speed's rise at the closest (times the cruise). */
	flee: number; burst: number;
}

/** What the fish of a school have under and over them. */
export interface SchoolWater {
	/** The floor's height (m) at ( x, z ). */
	floor( x: number, z: number ): number;
	/** The gap kept over the floor (m) and the highest the fish swim (m). */
	clear: number; ceiling: number;
}

/** The group's target at a step: the point, its heading (unit, level), the cruising speed (m/s),
 * the radius within which it does not pull (m) and how far the school spreads (1 by day). */
export interface SchoolTarget { x: number; y: number; z: number; hx: number; hz: number; speed: number; radius: number; spread: number }

/** A predator passing: its place, its heading (unit, level) and its reach (m) inside which prey
 * flee. */
export interface Threat { x: number; y: number; z: number; hx: number; hz: number; reach: number }

/** One fish's fixed values: its length (m), its cruise (m/s) and its stroke's frequency at it (Hz). */
export interface SchoolFish { scale: number; cruise: number; freq: number }

/** A fish's state between two steps, interpolated (`sample`). */
export interface FishState { x: number; y: number; z: number; vx: number; vy: number; vz: number; phase: number; curve: number }

const smooth = ( a: number, b: number, x: number ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};

export class School {

	readonly n: number;
	private readonly fish: readonly SchoolFish[];
	private readonly tuning: SchoolTuning;
	private readonly seed: number;
	// the state at the last step (`cur`) and the one before it (`prev`): x, y, z, vx, vy, vz, the
	// stroke's phase (unwrapped) and the turn's curvature (1/m, > 0 turning left seen from above)
	private cur: Float64Array;
	private prev: Float64Array;
	private next: Float64Array;
	// the wander's heading (x, y, z per fish)
	private readonly wander: Float64Array;
	// the grid: each cell's first item, the items sorted by cell
	private cellStart = new Int32Array( 1 );
	private readonly items: Int32Array;
	private readonly cellOf: Int32Array;
	// the nearest found for one fish: index and squared distance
	private readonly nearI: Int32Array;
	private readonly nearD: Float64Array;
	/** The step the state is at. */
	stepNumber = 0;

	constructor( fish: readonly SchoolFish[], tuning: SchoolTuning, seed: number ) {

		this.n = fish.length;
		this.fish = fish;
		this.tuning = tuning;
		this.seed = seed;
		this.cur = new Float64Array( this.n * 8 );
		this.prev = new Float64Array( this.n * 8 );
		this.next = new Float64Array( this.n * 8 );
		this.wander = new Float64Array( this.n * 3 );
		this.items = new Int32Array( this.n );
		this.cellOf = new Int32Array( this.n );
		this.nearI = new Int32Array( tuning.neighbours );
		this.nearD = new Float64Array( tuning.neighbours );

	}

	/** Starts the school at step `k`: fish i at `place( i, out )`'s place and velocity, its phase
	 * `phase( i )`; the previous state the same. */
	start( k: number, place: ( i: number, out: FishState ) => void, phase: ( i: number ) => number ): void {

		const s: FishState = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, phase: 0, curve: 0 };
		for ( let i = 0; i < this.n; i ++ ) {

			place( i, s );
			const o = i * 8, c = this.cur;
			c[ o ] = s.x; c[ o + 1 ] = s.y; c[ o + 2 ] = s.z;
			c[ o + 3 ] = s.vx; c[ o + 4 ] = s.vy; c[ o + 5 ] = s.vz;
			c[ o + 6 ] = phase( i ); c[ o + 7 ] = 0;

		}
		this.prev.set( this.cur );
		this.wander.fill( 0 );
		this.stepNumber = k;

	}

	/** Fish i between the last two steps, at `f` (0 the one before the last .. 1 the last), into
	 * `out`. */
	sample( i: number, f: number, out: FishState ): FishState {

		const o = i * 8, a = this.prev, b = this.cur, g = 1 - f;
		out.x = a[ o ] * g + b[ o ] * f; out.y = a[ o + 1 ] * g + b[ o + 1 ] * f; out.z = a[ o + 2 ] * g + b[ o + 2 ] * f;
		out.vx = a[ o + 3 ] * g + b[ o + 3 ] * f; out.vy = a[ o + 4 ] * g + b[ o + 4 ] * f; out.vz = a[ o + 5 ] * g + b[ o + 5 ] * f;
		out.phase = a[ o + 6 ] * g + b[ o + 6 ] * f; out.curve = a[ o + 7 ] * g + b[ o + 7 ] * f;
		return out;

	}

	/** The last step's state of every fish (8 numbers a fish: x, y, z, vx, vy, vz, phase, curve). */
	get state(): Float64Array {

		return this.cur;

	}

	/** One step, to `stepNumber + 1`: the target and the threats at that step's time. */
	step( target: SchoolTarget, threats: readonly Threat[], water: SchoolWater ): void {

		const T = this.tuning, n = this.n, cur = this.cur, nxt = this.next, dt = STEP;
		const k = ++ this.stepNumber;
		const spread = target.spread;
		// the grid's cell: half the attraction's radius at the school's mean length
		let mean = 0;
		for ( const f of this.fish ) mean += f.scale;
		mean /= n;
		const cell = this.grid( 0.5 * T.zones[ 2 ] * mean * spread );
		const cosBlind = Math.cos( 0.5 * T.blind );
		const R = target.radius * spread;
		for ( let i = 0; i < n; i ++ ) {

			const o = i * 8, F = this.fish[ i ];
			const x = cur[ o ], y = cur[ o + 1 ], z = cur[ o + 2 ];
			let vx = cur[ o + 3 ], vy = cur[ o + 4 ], vz = cur[ o + 5 ];
			let s = Math.sqrt( vx * vx + vy * vy + vz * vz );
			let dx: number, dy: number, dz: number;
			if ( s > 1e-6 ) {

				dx = vx / s; dy = vy / s; dz = vz / s;

			} else {

				dx = target.hx; dy = 0; dz = target.hz; s = 0;

			}
			// the nearest, inside the attraction's radius and out of the blind cone
			const L = F.scale * spread, rr = T.zones[ 0 ] * L, ro = T.zones[ 1 ] * L, ra = T.zones[ 2 ] * L;
			const found = this.nearest( i, x, y, z, dx, dy, dz, ra, cosBlind, cell );
			let rpx = 0, rpy = 0, rpz = 0, alx = 0, aly = 0, alz = 0, atx = 0, aty = 0, atz = 0;
			for ( let q = 0; q < found; q ++ ) {

				const j = this.nearI[ q ] * 8, r = Math.sqrt( this.nearD[ q ] ) || 1e-6;
				const ux = ( cur[ j ] - x ) / r, uy = ( cur[ j + 1 ] - y ) / r, uz = ( cur[ j + 2 ] - z ) / r;
				if ( r < rr ) {

					const w = 1 - r / rr;
					rpx -= ux * w; rpy -= uy * w; rpz -= uz * w;

				} else if ( r < ro ) {

					const jx = cur[ j + 3 ], jy = cur[ j + 4 ], jz = cur[ j + 5 ], js = Math.sqrt( jx * jx + jy * jy + jz * jz ) || 1;
					alx += jx / js; aly += jy / js; alz += jz / js;

				} else {

					atx += ux; aty += uy; atz += uz;

				}

			}
			const crowd = Math.min( 1, Math.sqrt( rpx * rpx + rpy * rpy + rpz * rpz ) );
			const heed = 1 - 0.75 * crowd;
			const al = Math.sqrt( alx * alx + aly * aly + alz * alz ) || 1, at = Math.sqrt( atx * atx + aty * aty + atz * atz ) || 1;
			let ex = T.repel * rpx + heed * ( T.align * alx / al + T.attract * atx / at );
			let ey = ( T.repel * rpy + heed * ( T.align * aly / al + T.attract * aty / at ) ) * T.flat;
			let ez = T.repel * rpz + heed * ( T.align * alz / al + T.attract * atz / at );
			// the target: no pull inside its radius, then the harder the farther
			const tx = target.x - x, ty = target.y - y, tz = target.z - z;
			const D = Math.sqrt( tx * tx + tz * tz ) || 1e-6;
			const pull = T.target * smooth( 0.3 * R, 1.6 * R, D ) * ( 1 + Math.max( 0, D / R - 1.6 ) );
			ex += tx / D * pull + target.hx * T.follow;
			ez += tz / D * pull + target.hz * T.follow;
			ey += Math.max( - 1, Math.min( 1, ty ) ) * T.depth;
			// the floor under and ahead, the surface over
			const here = water.floor( x, z ) + water.clear;
			if ( y - here < MARGIN ) ey += 2 * ( 1 - Math.max( 0, y - here ) / MARGIN );
			const look = Math.max( 1, s * LOOK );
			const ahead = water.floor( x + dx * look, z + dz * look ) + water.clear + 0.2;
			if ( ahead > y ) {

				const e = 0.5;
				const gx = water.floor( x + e, z ) - water.floor( x - e, z ), gz = water.floor( x, z + e ) - water.floor( x, z - e );
				const gl = Math.sqrt( gx * gx + gz * gz ) || 1;
				const w = 3 * Math.min( 1, ( ahead - y ) / 0.5 );
				ex -= gx / gl * w; ez -= gz / gl * w; ey += 0.5 * w;

			}
			if ( y > water.ceiling - MARGIN ) ey -= 2 * ( 1 - Math.max( 0, water.ceiling - y ) / MARGIN );
			// the threats: away and to the side of the predator's track
			let fear = 0;
			for ( const h of threats ) {

				const px = x - h.x, py = ( y - h.y ) * 0.5, pz = z - h.z, r = Math.sqrt( px * px + py * py + pz * pz );
				if ( r >= h.reach ) continue;
				const c = 1 - r / h.reach, w = T.flee * c * c, rl = r || 1e-6;
				// the side of its track the fish is on: away across it
				const side = px * h.hz - pz * h.hx >= 0 ? 1 : - 1;
				ex += ( px / rl * 0.5 + h.hz * side ) * w;
				ez += ( pz / rl * 0.5 - h.hx * side ) * w;
				ey += py / rl * 0.3 * w;
				fear = Math.max( fear, c );

			}
			// the wander: relaxed toward a fresh random heading
			const wo = i * 3, u = T.renew, wn = this.wander;
			wn[ wo ] += ( hash3i( i, k, this.seed ) * 2 - 1 - wn[ wo ] ) * u;
			wn[ wo + 1 ] += ( hash3i( i, k, this.seed + 1 ) * 2 - 1 - wn[ wo + 1 ] ) * u;
			wn[ wo + 2 ] += ( hash3i( i, k, this.seed + 2 ) * 2 - 1 - wn[ wo + 2 ] ) * u;
			ex += wn[ wo ] * T.wander; ey += wn[ wo + 1 ] * T.wander * T.flat; ez += wn[ wo + 2 ] * T.wander;
			// turn toward the steering, at most the turn rate (harder when afraid)
			const el = Math.sqrt( ex * ex + ey * ey + ez * ez );
			let nx = dx, ny = dy, nz = dz;
			if ( el > 1e-6 ) {

				ex /= el; ey /= el; ez /= el;
				const most = T.turn * ( 1 + 2 * fear ) * dt, cosA = dx * ex + dy * ey + dz * ez;
				if ( cosA >= Math.cos( most ) ) {

					nx = ex; ny = ey; nz = ez;

				} else {

					let qx = ex - dx * cosA, qy = ey - dy * cosA, qz = ez - dz * cosA;
					const ql = Math.sqrt( qx * qx + qy * qy + qz * qz );
					if ( ql > 1e-9 ) {

						qx /= ql; qy /= ql; qz /= ql;

					} else {

						// straight behind: turn about the vertical
						qx = - dz; qy = 0; qz = dx;

					}
					const cm = Math.cos( most ), sm = Math.sin( most );
					nx = dx * cm + qx * sm; ny = dy * cm + qy * sm; nz = dz * cm + qz * sm;

				}

			}
			// the pitch held within its most
			const sp = Math.sin( T.pitch );
			if ( Math.abs( ny ) > sp ) {

				const hl = Math.sqrt( nx * nx + nz * nz ) || 1e-6, ch = Math.cos( T.pitch );
				ny = Math.sign( ny ) * sp; nx = nx / hl * ch; nz = nz / hl * ch;

			}
			// the speed: the cruise, hurried behind the target and slowed ahead of it, faster afraid
			const along = ( tx * nx + tz * nz ) / Math.max( R, 1e-3 );
			const want = F.cruise * Math.max( 0.3, 1 + 0.4 * Math.max( - 0.7, Math.min( 1, along ) ) ) * ( 1 + T.burst * fear );
			const ds = want - s, up = T.accel * ( 1 + 4 * fear ) * dt;
			s += Math.max( - T.accel * dt, Math.min( up, ds ) );
			vx = nx * s; vy = ny * s; vz = nz * s;
			// the turn's curvature (seen from above, as SwimPath's), eased
			const hl0 = Math.sqrt( dx * dx + dz * dz ) || 1e-6, hl1 = Math.sqrt( nx * nx + nz * nz ) || 1e-6;
			const turn = ( dx * nz - dz * nx ) / ( hl0 * hl1 ) / Math.max( s * dt, 1e-4 );
			const curve = cur[ o + 7 ] + ( Math.max( - 2, Math.min( 2, turn ) ) - cur[ o + 7 ] ) * 0.35;
			// the stroke: its frequency follows the speed
			const rate = Math.max( 0.5, Math.min( 2.5, s / Math.max( F.cruise, 1e-3 ) ) );
			nxt[ o + 3 ] = vx; nxt[ o + 4 ] = vy; nxt[ o + 5 ] = vz;
			nxt[ o + 6 ] = cur[ o + 6 ] + TAU * F.freq * rate * dt;
			nxt[ o + 7 ] = curve;
			// the new place, kept in the water: over the floor's gap's half, under the ceiling, and
			// held where the water is too shallow to swim
			let x1 = x + vx * dt, z1 = z + vz * dt;
			let floor = water.floor( x1, z1 ) + 0.5 * water.clear;
			if ( floor > water.ceiling ) {

				x1 = x; z1 = z; floor = water.floor( x, z ) + 0.5 * water.clear;

			}
			nxt[ o ] = x1; nxt[ o + 2 ] = z1;
			nxt[ o + 1 ] = Math.min( water.ceiling, Math.max( floor, y + vy * dt ) );

		}
		const p = this.prev;
		this.prev = cur;
		this.cur = nxt;
		this.next = p;

	}

	// the grid's corner (m) and size (cells)
	private gridX0 = 0;
	private gridZ0 = 0;
	private gridNX = 1;
	private gridNZ = 1;

	// Sorts the fish into a grid of `cell` metres (coarser when the school spreads too wide): each
	// cell's items in `items` from `cellStart[ cell ]`, in index order. Returns the cell used.
	private grid( cell: number ): number {

		const c = this.cur, n = this.n;
		let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
		for ( let i = 0; i < n; i ++ ) {

			const x = c[ i * 8 ], z = c[ i * 8 + 2 ];
			if ( x < x0 ) x0 = x; if ( x > x1 ) x1 = x;
			if ( z < z0 ) z0 = z; if ( z > z1 ) z1 = z;

		}
		while ( ( Math.floor( ( x1 - x0 ) / cell ) + 1 ) * ( Math.floor( ( z1 - z0 ) / cell ) + 1 ) > MOST_CELLS ) cell *= 2;
		const nx = Math.floor( ( x1 - x0 ) / cell ) + 1, nz = Math.floor( ( z1 - z0 ) / cell ) + 1;
		if ( this.cellStart.length < nx * nz + 1 ) this.cellStart = new Int32Array( nx * nz + 1 );
		const start = this.cellStart;
		start.fill( 0, 0, nx * nz + 1 );
		for ( let i = 0; i < n; i ++ ) {

			const cx = Math.floor( ( c[ i * 8 ] - x0 ) / cell ), cz = Math.floor( ( c[ i * 8 + 2 ] - z0 ) / cell );
			const id = cz * nx + cx;
			this.cellOf[ i ] = id;
			start[ id + 1 ] ++;

		}
		for ( let k = 0; k < nx * nz; k ++ ) start[ k + 1 ] += start[ k ];
		// (taken in index order, so each cell's items stay in index order)
		for ( let i = 0; i < n; i ++ ) this.items[ start[ this.cellOf[ i ] ] ++ ] = i;
		// (the counting sort moved each cell's start to its end: shift back)
		for ( let k = nx * nz; k > 0; k -- ) start[ k ] = start[ k - 1 ];
		start[ 0 ] = 0;
		this.gridX0 = x0; this.gridZ0 = z0; this.gridNX = nx; this.gridNZ = nz;
		return cell;

	}

	// The nearest of fish i (at x, y, z heading d) within `reach`, out of the blind cone, at most
	// `neighbours` of them, nearest first (ties by index), into nearI, nearD; returns how many.
	private nearest( i: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, reach: number, cosBlind: number, cell: number ): number {

		const c = this.cur, K = this.nearI.length, I = this.nearI, Dq = this.nearD;
		const nx = this.gridNX, nz = this.gridNZ, start = this.cellStart, items = this.items;
		const cx = Math.floor( ( x - this.gridX0 ) / cell ), cz = Math.floor( ( z - this.gridZ0 ) / cell );
		const reach2 = reach * reach;
		let found = 0;
		const rings = Math.ceil( reach / cell );
		for ( let ring = 0; ring <= rings; ring ++ ) {

			// a ring's cells lie at least ( ring - 1 ) cells away: once the nearest are found closer,
			// no further ring holds a nearer one
			if ( found === K && Dq[ K - 1 ] <= ( ring - 1 ) * cell * ( ( ring - 1 ) * cell ) ) break;
			for ( let gz = cz - ring; gz <= cz + ring; gz ++ ) {

				if ( gz < 0 || gz >= nz ) continue;
				const edge = gz === cz - ring || gz === cz + ring;
				for ( let gx = cx - ring; gx <= cx + ring; gx += edge || ring === 0 ? 1 : 2 * ring ) {

					if ( gx < 0 || gx >= nx ) continue;
					const id = gz * nx + gx;
					for ( let t = start[ id ]; t < start[ id + 1 ]; t ++ ) {

						const j = items[ t ];
						if ( j === i ) continue;
						const ox = c[ j * 8 ] - x, oy = c[ j * 8 + 1 ] - y, oz = c[ j * 8 + 2 ] - z;
						const d2 = ox * ox + oy * oy + oz * oz;
						if ( d2 >= reach2 ) continue;
						if ( found === K && ( d2 > Dq[ K - 1 ] || ( d2 === Dq[ K - 1 ] && j > I[ K - 1 ] ) ) ) continue;
						// behind, in the blind cone
						if ( ox * dx + oy * dy + oz * dz < - cosBlind * Math.sqrt( d2 ) ) continue;
						// insert, nearest first, ties by index
						let q = found < K ? found ++ : K - 1;
						while ( q > 0 && ( Dq[ q - 1 ] > d2 || ( Dq[ q - 1 ] === d2 && I[ q - 1 ] > j ) ) ) {

							Dq[ q ] = Dq[ q - 1 ]; I[ q ] = I[ q - 1 ]; q --;

						}
						Dq[ q ] = d2; I[ q ] = j;

					}

				}

			}

		}
		return found;

	}

}
