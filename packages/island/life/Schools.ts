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
// moves along the group's route, or by night to the group's place for the night, SeaMotion.ts; for a
// kind that strings out, `stretch`, a run of the route about that point, each fish its own place
// along it, so a stream bends with the route), only past the target's radius and the harder the
// farther; leans to the target's heading there (`follow`), the school's common direction; keeps its
// target's depth; keeps clear of the floor under it and round it (pushed away from where the floor
// rises into its way, RING), off the coast (the island's signed distance: the
// stone at the shore is no part of the floor) and under the surface; and flees a threat (`Threat`: a
// passing predator) within its reach: away from it and to the side of its track, faster and turning
// harder, so a school splits round the predator and closes behind it; or, for a kind that hides
// (`hide`), down into its target's refuge (a reef). A fright (`alarm`) lasts a while after the
// threat has passed (`calm`) and passes to a fish's neighbours, weakened (RELAY), so it runs
// through the school ahead of the predator. A slow wander (a relaxed random heading) keeps a still
// school alive. The steering is a weighted sum (`SchoolTuning`, per kind: the kinds differ by their
// values alone), but for the repulsion's part back along the fish's heading, from the fish ahead,
// which slows it instead (BRAKE: Reynolds' vehicle), so a fish crowding the one ahead slows rather
// than turning hard one way and then the other. The fish turns toward the steering with a turn rate
// of its own that eases toward it (TURN_LAG: critically damped, so the heading neither swings with
// each step's change of neighbours and wander nor overshoots), at most its turn rate; a steering
// weaker than one full term asks for a turn as much weaker, so one that nearly cancels out barely
// turns the fish, and one behind it turns it about the way its turn has begun (ABOUT). Its speed
// eases toward a cruise that hurries a fish left behind its target and slows one ahead, times the
// target's pace (slower at rest). A fish that cannot hover (all but a hovering kind's, `School` `hovers`) never
// swims slower than SWIM_LEAST of its cruise, and its turn rate falls with its speed under its
// cruise, so it turns no tighter slow than at its cruise: a fish nearly still whose heading followed
// its steering swung about on the spot, its body bent to the most at every swing. Its body bends to
// its turn (the state's curvature, which SeaLife.ts draws as the bend): its yaw rate through two
// stages of BEND_LAG, over its speed but never over less than its cruise, so the bend follows the
// turns and not each step's small change of them (tools/island/verify-sea-life.mjs counts the
// shivers as the frames draw them).
//
// The step. Every fish reads the state the step starts from and writes the next one apart, so the
// result does not depend on the order the fish are taken in; the neighbours come from a grid of the
// school's own (cells of half the attraction's radius, sorted by cell and then by index), the
// nearest kept by distance, then by index. The wander's randomness is an integer hash of the fish,
// the step's number and the school's seed. Nothing reads a clock: a step is a step.
//
// Where it runs (SeaMotion.ts): at RATE steps a second on a grid of the scene clock (each school's
// offset by its share of a step, so the schools' steps spread over the frames), a frame taking the
// steps it crosses and drawing between the last two. A start
// (`start`) places each fish where its group's formation puts it at the start's time, with that
// motion's velocity, and WARMUP steps run before the first frame drawn: a load and a scene jump
// both start from the same place at the same step, so they draw the same frame. A school out of the
// camera's sight takes its steps as `carry` instead (the whole school moved with its target, its
// fish's places from it held), and steps on from there once back in sight.

/** Steps a second. */
export const RATE = 20;
// a carried school (`carry`): the farthest its fish are held from its target, in its reach (its
// radius times its spread, and the half run of a school that strings out), and the times a fish's
// place is drawn in halfway toward the target where it lies too near the land (never onto it: fish
// heaped on one point burst apart once simulated again)
const HOLD_MOST = 1.5, HOLD_IN = 3;
/** The step (s). */
export const STEP = 1 / RATE;
/** The numbers a fish's state holds (`School.state`): x, y, z, vx, vy, vz, the stroke's phase, the
 * turn's curvature and the fright. */
export const STRIDE = 9;

const TAU = Math.PI * 2;
// the most cells a school's grid takes; a school spread wider than that coarsens it
const MOST_CELLS = 4096;
// how far ahead the floor is felt, in seconds of swimming (at least a metre)
const LOOK = 1.5;
// the directions round a fish the floor is felt in, fixed in the world, not turned with its heading:
// a feeler along the heading swept the reef's bumps with each turn, and its push, fed back into the
// turn, swung a fish hovering over its reef from side to side several times a second
const RING = 6;
const RING_X = Array.from( { length: RING }, ( _, q ) => Math.sin( q * TAU / RING ) );
const RING_Z = Array.from( { length: RING }, ( _, q ) => Math.cos( q * TAU / RING ) );
// the floor's and the surface's soft margins (m): inside them a fish is pushed off, the harder the
// closer
const MARGIN = 0.6;
// the share of a neighbour's fright a fish takes on (a step's hop through the school)
const RELAY = 0.8;
// how far off the coast a fish keeps (m): inside it, and where it will be in LOOK, it turns out to
// sea, the harder the nearer
const SHORE = 1;
// how far toward its refuge's centre a hiding fish goes, as a share of the way (the rest straight
// down)
const HOME = 1 / 3;
// the least speed of a fish that cannot hover, as a share of its cruise (ours: a slow swim, some
// a third of a body length a second for the larger kinds)
export const SWIM_LEAST = 0.4;
// the seconds a fish's turn rate takes to follow its steering (shorter afraid); the steering's
// neighbours, wander and pushes change from step to step, and a heading that followed them at once
// swung from side to side
const TURN_LAG = 0.1;
// the share of its speed a fish gives up under a full repulsion from ahead (ours): a fish crowding the
// one ahead slows, the repulsion's part along its heading changing its speed as its part across the
// heading turns it (Reynolds 1999, Steering Behaviors for Autonomous Characters). One that could only
// turn, its speed the target's alone, had the repulsion back and the target's pull forward nearly
// cancel, the steering about straight back, and turned fully one way and then the other
const BRAKE = 0.5;
// the angle off its heading (rad) past which a steering turns a fish about the way its turn has begun
const ABOUT = 0.75 * Math.PI;
// the seconds of each of the two stages through which a fish's body bends to its turn rate (ours): a
// turn of a second or longer passes, the step's own change (the neighbours, the wander, the pushes,
// 20 a second) does not. The rate's curvature bent the body as it was, and a fish nearly still
// divided its small corrections by its small speed: its body whipped from one bend to the other
// several times a second though its heading barely moved
export const BEND_LAG = 0.15;
// an angle wrapped to -pi .. pi
const angle = ( a: number ) => a - TAU * Math.round( a / TAU );

/** How a kind schools: its values alone distinguish it (SeaKinds.ts). */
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
	/** How far the target's reach is drawn out along the route (1 a point; more, a run of the route
	 * that long, `SchoolTarget.half`: a stream), and how much the fish's cruises differ (the spread
	 * about the group's speed, as a share of it). */
	stretch: number; vary: number;
	/** How fast the target goes along the route, as a share of the group's speed (SeaMotion.ts; under
	 * 1, the school mills about a slow target). */
	roam: number;
	/** The share of a fright spent going into the target's refuge rather than away (0 .. 1). */
	hide: number;
	/** The threat's reach this kind feels (times the threat's own), and how long a fright takes to
	 * fade (s, to 1/e). */
	wary: number; calm: number;
}

/** What the fish of a school have under, over and beside them. */
export interface SchoolWater {
	/** The floor's height (m) at ( x, z ). */
	floor( x: number, z: number ): number;
	/** The signed distance from the coast (m, > 0 at sea) at ( x, z ): the island's outline, whose
	 * stone the floor does not hold. */
	coast( x: number, z: number ): number;
	/** The gap kept over the floor (m) and the highest the fish swim (m). */
	clear: number; ceiling: number;
}

/** The group's target at a step: the point, its heading (unit, level), the radius within which it
 * does not pull (m), how far the school spreads (1 by day), the share of its cruise it swims at (1
 * by day) and the refuge a fright sends a hiding kind to (`refuge` false: none). For a kind that
 * strings out, the target is a run of its route instead of a point: `half` metres of it either way
 * of the point, as LINE points ( `lx`, `lz` ) from the run's tail to its head, the point their
 * middle. */
export interface SchoolTarget {
	x: number; y: number; z: number; hx: number; hz: number;
	radius: number; spread: number; pace: number;
	refuge: boolean; rx: number; ry: number; rz: number;
	half: number; lx: Float64Array; lz: Float64Array;
}

/** The points a target's run of the route holds. */
export const LINE = 7;

/** A predator passing: its place, its heading (unit, level) and its reach (m) inside which prey
 * flee. */
export interface Threat { x: number; y: number; z: number; hx: number; hz: number; reach: number }

/** One fish's fixed values: its length (m), its cruise (m/s), its stroke's frequency at it (Hz) and
 * its place along a run of the route (-1 the tail .. 1 the head; its place in the formation). */
export interface SchoolFish { scale: number; cruise: number; freq: number; slot: number }

/** A fish's state between two steps, interpolated (`sample`); `alarm` its fright (0 .. 1). */
export interface FishState { x: number; y: number; z: number; vx: number; vy: number; vz: number; phase: number; curve: number; alarm: number }

const smooth = ( a: number, b: number, x: number ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};

export class School {

	readonly n: number;
	private readonly fish: readonly SchoolFish[];
	private readonly tuning: SchoolTuning;
	private readonly seed: number;
	// the least share of its cruise a fish swims at (0 for a kind that hovers: SWIM_LEAST otherwise)
	private readonly least: number;
	// the state at the last step (`cur`) and the one before it (`prev`), STRIDE numbers a fish: x, y,
	// z, vx, vy, vz, the stroke's phase (unwrapped), the turn's curvature (1/m, > 0 turning left seen
	// from above) and the fright (0 .. 1)
	private cur: Float64Array;
	private prev: Float64Array;
	private next: Float64Array;
	// the wander's heading (x, y, z per fish)
	private readonly wander: Float64Array;
	// a carried school's fish's places from its target (x, z, above; 3 numbers a fish), and whether they are held (`carry`: the first carry after a start or a
	// `release` holds them where they are)
	private readonly held: Float64Array;
	private holding = false;
	// the target's place at the last carry (its velocity the next carry's)
	private readonly heldAt = new Float64Array( 3 );
	// each fish's turn rate (rad/s, about the vertical, > 0 turning toward +x from +z)
	private readonly spin: Float64Array;
	// each fish's turn rate as its body bends to it: its yaw rate through BEND_LAG's first stage
	private readonly bending: Float64Array;
	// the grid: each cell's first item, the items sorted by cell
	private cellStart = new Int32Array( 1 );
	private readonly items: Int32Array;
	private readonly cellOf: Int32Array;
	// the nearest found for one fish: index and squared distance
	private readonly nearI: Int32Array;
	private readonly nearD: Float64Array;
	/** The step the state is at. */
	stepNumber = 0;

	/** `hovers`: its fish can hold still (a reef fish hanging over its coral), so no least speed. */
	constructor( fish: readonly SchoolFish[], tuning: SchoolTuning, seed: number, hovers = false ) {

		this.n = fish.length;
		this.fish = fish;
		this.tuning = tuning;
		this.seed = seed;
		this.least = hovers ? 0 : SWIM_LEAST;
		this.cur = new Float64Array( this.n * STRIDE );
		this.prev = new Float64Array( this.n * STRIDE );
		this.next = new Float64Array( this.n * STRIDE );
		this.wander = new Float64Array( this.n * 3 );
		this.held = new Float64Array( this.n * 3 );
		this.spin = new Float64Array( this.n );
		this.bending = new Float64Array( this.n );
		this.items = new Int32Array( this.n );
		this.cellOf = new Int32Array( this.n );
		this.nearI = new Int32Array( tuning.neighbours );
		this.nearD = new Float64Array( tuning.neighbours );

	}

	/** Starts the school at step `k`: fish i at `place( i, out )`'s place and velocity, its phase
	 * `phase( i )`; the previous state the same. */
	start( k: number, place: ( i: number, out: FishState ) => void, phase: ( i: number ) => number ): void {

		const s: FishState = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, phase: 0, curve: 0, alarm: 0 };
		for ( let i = 0; i < this.n; i ++ ) {

			place( i, s );
			const o = i * STRIDE, c = this.cur;
			c[ o ] = s.x; c[ o + 1 ] = s.y; c[ o + 2 ] = s.z;
			c[ o + 3 ] = s.vx; c[ o + 4 ] = s.vy; c[ o + 5 ] = s.vz;
			c[ o + 6 ] = phase( i ); c[ o + 7 ] = 0; c[ o + 8 ] = 0;

		}
		this.prev.set( this.cur );
		this.wander.fill( 0 );
		this.spin.fill( 0 );
		this.bending.fill( 0 );
		this.holding = false;
		this.stepNumber = k;

	}

	/** Fish i between the last two steps, at `f` (0 the one before the last .. 1 the last; under 0, the
	 * same line carried back), into `out`. */
	sample( i: number, f: number, out: FishState ): FishState {

		const o = i * STRIDE, a = this.prev, b = this.cur, g = 1 - f;
		out.x = a[ o ] * g + b[ o ] * f; out.y = a[ o + 1 ] * g + b[ o + 1 ] * f; out.z = a[ o + 2 ] * g + b[ o + 2 ] * f;
		out.vx = a[ o + 3 ] * g + b[ o + 3 ] * f; out.vy = a[ o + 4 ] * g + b[ o + 4 ] * f; out.vz = a[ o + 5 ] * g + b[ o + 5 ] * f;
		out.phase = a[ o + 6 ] * g + b[ o + 6 ] * f; out.curve = a[ o + 7 ] * g + b[ o + 7 ] * f;
		out.alarm = a[ o + 8 ] * g + b[ o + 8 ] * f;
		return out;

	}

	/** The last step's state of every fish (STRIDE numbers a fish: x, y, z, vx, vy, vz, phase, curve,
	 * fright). */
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
		const R = target.radius * spread, pace = target.pace, calm = Math.exp( - dt / T.calm );
		const hides = T.hide > 0 && target.refuge;
		for ( let i = 0; i < n; i ++ ) {

			const o = i * STRIDE, F = this.fish[ i ];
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
			let rpx = 0, rpy = 0, rpz = 0, alx = 0, aly = 0, alz = 0, atx = 0, aty = 0, atz = 0, heard = 0;
			for ( let q = 0; q < found; q ++ ) {

				const j = this.nearI[ q ] * STRIDE, r = Math.sqrt( this.nearD[ q ] ) || 1e-6;
				heard = Math.max( heard, cur[ j + 8 ] );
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
			// (the repulsion's part back along the heading, from the fish ahead, slows the fish (BRAKE)
			// rather than turning it)
			const back = Math.min( 0, rpx * dx + rpy * dy + rpz * dz );
			rpx -= back * dx; rpy -= back * dy; rpz -= back * dz;
			const al = Math.sqrt( alx * alx + aly * aly + alz * alz ) || 1, at = Math.sqrt( atx * atx + aty * aty + atz * atz ) || 1;
			let ex = T.repel * rpx + heed * ( T.align * alx / al + T.attract * atx / at );
			let ey = ( T.repel * rpy + heed * ( T.align * aly / al + T.attract * aty / at ) ) * T.flat;
			let ez = T.repel * rpz + heed * ( T.align * alz / al + T.attract * atz / at );
			// the threats: away and to the side of the predator's track (a hiding kind's share of it
			// goes to the refuge instead, below)
			let near = 0;
			for ( const h of threats ) {

				const reach = h.reach * T.wary;
				const px = x - h.x, py = ( y - h.y ) * 0.5, pz = z - h.z, r = Math.sqrt( px * px + py * py + pz * pz );
				if ( r >= reach ) continue;
				const c = 1 - r / reach, w = T.flee * c * c * ( hides ? 1 - T.hide : 1 ), rl = r || 1e-6;
				// the side of its track the fish is on: away across it
				const side = px * h.hz - pz * h.hx >= 0 ? 1 : - 1;
				ex += ( px / rl * 0.5 + h.hz * side ) * w;
				ez += ( pz / rl * 0.5 - h.hx * side ) * w;
				ey += py / rl * 0.3 * w;
				near = Math.max( near, c );

			}
			// the fright: the threat's own, what is left of the last, or a neighbour's passed on
			const fear = Math.max( near, cur[ o + 8 ] * calm, RELAY * heard );
			// into the refuge, the faster the farther from it; the target and the floor let go
			let rush = 1, held = 1;
			if ( hides && fear > 0 ) {

				// (down into the reef under it, drawn a third of the way to the refuge's centre: each
				// fish takes to the colonies nearest it, and the school does not ball up)
				const qx = ( target.rx - x ) * HOME, qy = target.ry - y, qz = ( target.rz - z ) * HOME, dr = Math.sqrt( qx * qx + qy * qy + qz * qz ) || 1e-6;
				const w = T.flee * T.hide * fear * smooth( 0.1, 0.6, dr );
				ex += qx / dr * w; ey += qy / dr * w; ez += qz / dr * w;
				rush = smooth( 0.2, 1, dr );
				held = 1 - T.hide * fear;

			}
			// the target: its point, or the fish's own place on its run of the route (its `slot`, the
			// run's heading there); no pull inside its radius, then the harder the farther
			let cx = target.x, cz = target.z, hx = target.hx, hz = target.hz;
			if ( target.half > 0 ) {

				const u = ( F.slot + 1 ) * 0.5 * ( LINE - 1 ), j = Math.min( LINE - 2, Math.floor( u ) ), f = u - j;
				const lx = target.lx, lz = target.lz, bx = lx[ j + 1 ] - lx[ j ], bz = lz[ j + 1 ] - lz[ j ], bl = Math.sqrt( bx * bx + bz * bz );
				cx = lx[ j ] + bx * f; cz = lz[ j ] + bz * f;
				if ( bl > 1e-6 ) {

					hx = bx / bl; hz = bz / bl;

				}

			}
			const tx = cx - x, ty = target.y - y, tz = cz - z;
			const D = Math.sqrt( tx * tx + tz * tz ) || 1e-6;
			const pull = T.target * smooth( 0.3 * R, 1.6 * R, D ) * ( 1 + Math.max( 0, D / R - 1.6 ) ) * held;
			const follow = T.follow * pace * held;
			ex += tx / D * pull + hx * follow;
			ez += tz / D * pull + hz * follow;
			ey += Math.max( - 1, Math.min( 1, ty ) ) * T.depth * held;
			// the floor under and round, the surface over
			const under = water.floor( x, z ), here = under + water.clear;
			if ( y - here < MARGIN ) ey += 2 * ( 1 - Math.max( 0, y - here ) / MARGIN ) * held;
			const look = Math.max( 1, s * LOOK );
			// (away from where the floor rises over the fish's gap in its look, the harder the higher,
			// and up; a wall across half the ring pushes as hard as one full term would, 3)
			let fx = 0, fz = 0, rise = 0;
			for ( let q = 0; q < RING; q ++ ) {

				const over = water.floor( x + RING_X[ q ] * look, z + RING_Z[ q ] * look ) + water.clear + 0.2 - y;
				if ( over <= 0 ) continue;
				const w = Math.min( 1, over / 0.5 );
				fx -= RING_X[ q ] * w; fz -= RING_Z[ q ] * w; rise = Math.max( rise, w );

			}
			const wall = 3 * Math.PI / RING * held;
			ex += fx * wall; ez += fz * wall; ey += 1.5 * rise * held;
			if ( y > water.ceiling - MARGIN ) ey -= 2 * ( 1 - Math.max( 0, water.ceiling - y ) / MARGIN );
			// the coast, here and ahead: out to sea, down its distance's slope
			const coast = water.coast( x, z ), shore = Math.min( coast, water.coast( x + dx * look, z + dz * look ) );
			if ( shore < SHORE ) {

				const e = 0.5;
				const gx = water.coast( x + e, z ) - water.coast( x - e, z ), gz = water.coast( x, z + e ) - water.coast( x, z - e );
				const gl = Math.sqrt( gx * gx + gz * gz ) || 1;
				const w = 4 * Math.min( 1, ( SHORE - shore ) / SHORE );
				ex += gx / gl * w; ez += gz / gl * w;

			}
			// the wander: relaxed toward a fresh random heading
			const wo = i * 3, u = T.renew, wn = this.wander;
			wn[ wo ] += ( hash3i( i, k, this.seed ) * 2 - 1 - wn[ wo ] ) * u;
			wn[ wo + 1 ] += ( hash3i( i, k, this.seed + 1 ) * 2 - 1 - wn[ wo + 1 ] ) * u;
			wn[ wo + 2 ] += ( hash3i( i, k, this.seed + 2 ) * 2 - 1 - wn[ wo + 2 ] ) * u;
			ex += wn[ wo ] * T.wander; ey += wn[ wo + 1 ] * T.wander * T.flat; ez += wn[ wo + 2 ] * T.wander;
			// turn toward the steering: the turn's rate a state of its own, eased toward the rate that
			// would close the angle in `aim` seconds (critically damped, `aim` four times TURN_LAG), as
			// much weaker as the steering is weaker than one full term, at most the turn rate (both
			// quicker and harder when afraid); the pitch eased toward the steering's, at most the same
			// rate, within its most
			const el = Math.sqrt( ex * ex + ey * ey + ez * ez );
			// (one that cannot hover: the turn rate times its speed's share of its cruise, under it)
			const slow = this.least > 0 ? Math.min( 1, Math.max( s, this.least * F.cruise ) / Math.max( F.cruise, 1e-3 ) ) : 1;
			const most = T.turn * ( 1 + 2 * fear ) * slow, lag = TURN_LAG / ( 1 + fear ), aim = 4 * lag;
			let yaw = Math.atan2( dx, dz ), pitch = Math.asin( Math.max( - 1, Math.min( 1, dy ) ) ), spinTo = 0, pitchTo = pitch;
			if ( el > 1e-6 ) {

				// (a steering behind the fish turns it about the way its turn has begun: one about
				// straight behind flipped from side to side with each step's change)
				let a = ex * ex + ez * ez > 1e-12 ? angle( Math.atan2( ex, ez ) - yaw ) : 0;
				if ( Math.abs( a ) > ABOUT && a * this.spin[ i ] < 0 ) a += TAU * Math.sign( this.spin[ i ] );
				spinTo = Math.max( - most, Math.min( most, a / aim * Math.min( 1, el ) ) );
				pitchTo = Math.asin( Math.max( - 1, Math.min( 1, ey / el ) ) );

			}
			const spin = this.spin[ i ] + ( spinTo - this.spin[ i ] ) * Math.min( 1, dt / lag );
			this.spin[ i ] = Math.max( - most, Math.min( most, spin ) );
			yaw += this.spin[ i ] * dt;
			pitch += Math.max( - most * dt, Math.min( most * dt, ( pitchTo - pitch ) * Math.min( 1, dt / aim ) ) );
			pitch = Math.max( - T.pitch, Math.min( T.pitch, pitch ) );
			const ch = Math.cos( pitch ), nx = Math.sin( yaw ) * ch, ny = Math.sin( pitch ), nz = Math.cos( yaw ) * ch;
			// the speed: the cruise at the target's pace, hurried behind the target and slowed ahead of
			// it, slowed behind a fish too close ahead (BRAKE), faster afraid (until in the refuge)
			const behind = ( tx * nx + tz * nz ) / Math.max( R, 1e-3 );
			const want = F.cruise * pace * Math.max( 0.3, 1 + 0.4 * Math.max( - 0.7, Math.min( 1, behind ) ) ) * ( 1 + BRAKE * Math.max( - 1, back ) ) * ( 1 + T.burst * fear * rush );
			const ds = want - s, up = T.accel * ( 1 + 4 * fear ) * dt;
			s = Math.max( this.least * F.cruise, s + Math.max( - T.accel * dt, Math.min( up, ds ) ) );
			vx = nx * s; vy = ny * s; vz = nz * s;
			// the turn's curvature (seen from above, as SwimPath's), which the body bends to: the yaw rate
			// through two stages of BEND_LAG, over the speed but never over less than the fish's cruise,
			// so a slow fish bends as much as one turning as fast at its cruise
			const hl0 = Math.sqrt( dx * dx + dz * dz ) || 1e-6, hl1 = Math.sqrt( nx * nx + nz * nz ) || 1e-6;
			const yawRate = Math.asin( Math.max( - 1, Math.min( 1, ( dx * nz - dz * nx ) / ( hl0 * hl1 ) ) ) ) / dt;
			const ease = 1 - Math.exp( - dt / BEND_LAG );
			this.bending[ i ] += ( yawRate - this.bending[ i ] ) * ease;
			const turn = Math.max( - 2, Math.min( 2, this.bending[ i ] / Math.max( s, F.cruise, 1e-3 ) ) );
			const curve = cur[ o + 7 ] + ( turn - cur[ o + 7 ] ) * ease;
			// the stroke: its frequency follows the speed
			const rate = Math.max( 0.5, Math.min( 2.5, s / Math.max( F.cruise, 1e-3 ) ) );
			nxt[ o + 3 ] = vx; nxt[ o + 4 ] = vy; nxt[ o + 5 ] = vz;
			nxt[ o + 6 ] = cur[ o + 6 ] + TAU * F.freq * rate * dt;
			nxt[ o + 7 ] = curve;
			nxt[ o + 8 ] = fear;
			// the new place, kept in the water: over the floor's gap's half, under the ceiling, and
			// held where the water is too shallow to swim or the step would take it farther into the
			// coast
			let x1 = x + vx * dt, z1 = z + vz * dt;
			let floor = water.floor( x1, z1 ) + 0.5 * water.clear;
			const inland = water.coast( x1, z1 );
			if ( floor > water.ceiling || ( inland < 0 && inland < coast ) ) {

				x1 = x; z1 = z; floor = under + 0.5 * water.clear;

			}
			nxt[ o ] = x1; nxt[ o + 2 ] = z1;
			nxt[ o + 1 ] = Math.min( water.ceiling, Math.max( floor, y + vy * dt ) );

		}
		const p = this.prev;
		this.prev = cur;
		this.cur = nxt;
		this.next = p;

	}

	/** One step without the simulation, to `stepNumber + 1`: the school carried whole with its
	 * target, each fish at the place it was held at from the target (the first carry after a start or
	 * a `release` holds each where it is, no farther out than HOLD_MOST of the school's reach), moved
	 * with it and never turned (a target about a place circles it: a school turned with its heading
	 * would spin), its velocity the target's, its stroke on at its frequency, unafraid and unturning.
	 * Where the target's move would put a fish within its gap of the land, its place is drawn in
	 * toward the target until it is not (the target's way keeps the school's width clear, but not
	 * the school's shape as it was held), and it keeps between its gap over the floor and its ceiling.
	 * It reads no neighbour or threat, so it costs a small share of a step: a school out of the
	 * camera's sight steps so (SeaMotion.ts `advance`), and runs on from where it was carried to once
	 * in sight again, its fish swimming on together at the target's velocity. */
	carry( target: SchoolTarget, water: SchoolWater ): void {

		const n = this.n, cur = this.cur, nxt = this.next, held = this.held, dt = STEP;
		if ( ! this.holding ) {

			const most = HOLD_MOST * ( target.radius * target.spread + target.half );
			for ( let i = 0; i < n; i ++ ) {

				const o = i * STRIDE, dx = cur[ o ] - target.x, dz = cur[ o + 2 ] - target.z, d = Math.hypot( dx, dz ), f = d > most ? most / d : 1;
				held[ i * 3 ] = dx * f;
				held[ i * 3 + 1 ] = dz * f;
				held[ i * 3 + 2 ] = cur[ o + 1 ] - target.y;

			}
			this.holding = true;
			this.heldAt[ 0 ] = target.x; this.heldAt[ 1 ] = target.y; this.heldAt[ 2 ] = target.z;

		}
		const vx = ( target.x - this.heldAt[ 0 ] ) / dt, vy = ( target.y - this.heldAt[ 1 ] ) / dt, vz = ( target.z - this.heldAt[ 2 ] ) / dt;
		this.heldAt[ 0 ] = target.x; this.heldAt[ 1 ] = target.y; this.heldAt[ 2 ] = target.z;
		for ( let i = 0; i < n; i ++ ) {

			const o = i * STRIDE;
			let dx = held[ i * 3 ], dz = held[ i * 3 + 1 ];
			for ( let k = 0; k < HOLD_IN && water.coast( target.x + dx, target.z + dz ) < water.clear; k ++ ) { dx *= 0.5; dz *= 0.5; }
			held[ i * 3 ] = dx; held[ i * 3 + 1 ] = dz;
			const x = target.x + dx, z = target.z + dz;
			nxt[ o ] = x; nxt[ o + 2 ] = z;
			nxt[ o + 1 ] = Math.min( water.ceiling, Math.max( water.floor( x, z ) + water.clear, target.y + held[ i * 3 + 2 ] ) );
			// (the target's velocity, but never past the fish's cruise: a target that jumps a step, as
			// at a switch from a way to a stay, would hand the school back to its simulation with its
			// fish shooting off at that jump's speed)
			const v = Math.hypot( vx, vy, vz ), f = v > this.fish[ i ].cruise ? this.fish[ i ].cruise / v : 1;
			nxt[ o + 3 ] = vx * f; nxt[ o + 4 ] = vy * f; nxt[ o + 5 ] = vz * f;
			nxt[ o + 6 ] = cur[ o + 6 ] + TAU * this.fish[ i ].freq * dt;
			nxt[ o + 7 ] = 0;
			nxt[ o + 8 ] = 0;
			this.bending[ i ] = 0;

		}
		const p = this.prev;
		this.prev = cur;
		this.cur = nxt;
		this.next = p;
		this.stepNumber ++;

	}

	/** Hands a carried school back to the simulation (`step`); the next `carry` holds its fish again
	 * where they are then. */
	release(): void {

		this.holding = false;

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

			const x = c[ i * STRIDE ], z = c[ i * STRIDE + 2 ];
			if ( x < x0 ) x0 = x; if ( x > x1 ) x1 = x;
			if ( z < z0 ) z0 = z; if ( z > z1 ) z1 = z;

		}
		while ( ( Math.floor( ( x1 - x0 ) / cell ) + 1 ) * ( Math.floor( ( z1 - z0 ) / cell ) + 1 ) > MOST_CELLS ) cell *= 2;
		const nx = Math.floor( ( x1 - x0 ) / cell ) + 1, nz = Math.floor( ( z1 - z0 ) / cell ) + 1;
		if ( this.cellStart.length < nx * nz + 1 ) this.cellStart = new Int32Array( nx * nz + 1 );
		const start = this.cellStart;
		start.fill( 0, 0, nx * nz + 1 );
		for ( let i = 0; i < n; i ++ ) {

			const cx = Math.floor( ( c[ i * STRIDE ] - x0 ) / cell ), cz = Math.floor( ( c[ i * STRIDE + 2 ] - z0 ) / cell );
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
						const ox = c[ j * STRIDE ] - x, oy = c[ j * STRIDE + 1 ] - y, oz = c[ j * STRIDE + 2 ] - z;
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
