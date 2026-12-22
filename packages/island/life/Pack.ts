import { BEND_LAG, STEP, STRIDE, type FishState, type SchoolWater } from './Schools.ts';
import type { PathPoint, Room, SwimPath } from './SwimPath.ts';

// A few large swimmers that keep together along a route, as a stepped simulation.
// A leader follows the route and the others follow it.
//
// The steering is Reynolds' for autonomous characters (Reynolds 1999, "Steering Behaviors For
// Autonomous Characters", Game Developers Conference): the leader's is path following, toward a
// point a little ahead on its route; each other member's is leader following, as an offset pursuit
// of its own lane of the route (the route moved to its side by its place in the formation) with its
// speed holding its place behind the leader (arrival), and every member keeps apart from the others
// (separation). No flocking: a member heeds the route, the leader's progress along it and the
// members too close.
//
// Each member's motion is limited by its body, from its length and its cruise alone (no tuning per
// kind): it turns at most at the rate that takes it round a circle of BODY_TURN lengths at its
// cruise, and that turn builds up over ONSET seconds (a turn starts and ends gradually); it eases its
// speed at most ACCEL (BRAKE slowing) times its cruise a second; and it takes a bend at most at the
// speed whose lateral acceleration is that of a circle of COMFORT lengths at its cruise, slowing
// before it: the speed allowed at each point of the route ahead is the bend's speed plus what
// braking from there allows, the least of them over the distance it takes to stop. The steering
// toward a point is pure pursuit's (the arc through the point tangent to the heading: Coulter 1992,
// "Implementation of the Pure Pursuit Path Tracking Algorithm", Carnegie Mellon Robotics Institute
// CMU-RI-TR-92-01), the lookahead LEAD seconds of swimming and at least LEAD_LENGTHS lengths.
//
// A member's lane keeps in the water its route was made in (`PackLanes`): its side is narrowed to
// what the water allows beside the route over the stretch ahead (to NARROW lengths past where it
// steers, so it is in the narrower lane before the water narrows), and a follower narrowed drops
// back along the route by what it lost across, so in a narrow stretch the members string out one
// behind the other and spread again past it. A follower behind its place steers for a point the
// lookahead ahead of itself, not of its place, and makes the gap up by its speed: a point farther
// on would weaken its steering back into its lane. A step that would leave the water (too shallow
// for the kind from its kind's water, farther into the coast, or out of its kind's water but toward
// a refuge) slides along the edge instead (collide and slide: the step less its part into its kind's
// water's edge, the edge's normal where it is or else where the step meets the edge, else its part
// along one axis), and is held only where none is open. Its body then turns toward where the slide
// let it go (held: away from the edge, or downhill out of the shallows) at most its turn rate, and
// its speed is what the slide let through, so it turns along the edge and never strokes on the spot
// against it.
//
// Its height has one rule: the height it wants, the route's (its own clearance over the floor, as
// the route keeps) kept as high over the floor under it and a length ahead, then its rhythm's (a
// breath, a rest on the floor), reached within RISE seconds at most its climb; and its climb, as its
// turn, builds up over ONSET (a body's rise starts and ends gradually), so its pitch, its climb's
// over its speed, turns smoothly. (A push off the floor within a margin over the route's own
// clearance had a member low over a shallow floor dip and level again every other step.) A member
// the water's edge slows has its climb cut with the level speed its pitch is drawn over (PITCH_LEVEL),
// so its drawn pitch holds.
//
// The kind's rhythms are its inputs: the height it wants at a time (a breath's rise, a rest on the
// floor), the share of its cruise it wants (a forager's stop and go) and a place it is drawn to off
// its route (a refuge by night), and how much more readily it changes its speed (`urge`: a strike's
// burst), all given per member per step (`PackRhythm`). A member turns only as it swims (its turn's
// rate is its speed over a radius), so a forager stopped keeps its heading and turns again as it
// sets off. Its body bends to its turn rate through two stages of Schools.ts BEND_LAG, over its
// speed but never over less than its cruise, as a school fish's does: the bend follows its turns,
// not each step's change of its pursuit (tools/island/verify-sea-life.mjs counts the shivers).
//
// The route it follows can change (`follow`: a way to a place, a loop about it, a strike's line,
// its home route again; SeaMotion.ts, How they decide): each member then takes its place along the
// new path at the point nearest it. Along a way, an open path, a member's place holds at its ends.
//
// The step is the schools' (Schools.ts): every member reads the state the step starts from and
// writes the next one apart; nothing reads a clock. Where it runs, how it starts and is drawn between
// steps: SeaMotion.ts, as the schools.

const TAU = Math.PI * 2;
// the tightest circle a member turns round at its cruise, in its lengths
const BODY_TURN = 1;
// the circle (lengths) whose lateral acceleration at the cruise a member takes a bend at
const COMFORT = 3;
// the seconds a turn takes to build up to the most
const ONSET = 0.6;
// the speed's easing up and down, as shares of the cruise a second
const ACCEL = 0.3, BRAKE = 0.5;
// the least speed a bend slows a member to (a share of its cruise), and the most a follower hurries
const SLOWEST = 0.45, FASTEST = 1.4;
// the lookahead: seconds of swimming, and at least this many lengths
const LEAD = 1.2, LEAD_LENGTHS = 1.5;
// the gap (lengths) kept from the others
const APART = 1.1;
// how far past its aim (lengths) a member looks for the water narrowing: about what an S-turn takes
// to cross a metre at the comfortable bend (twice the square root of a metre times COMFORT lengths)
const NARROW = 3;
// the seconds a member takes to reach the height it wants
const RISE = 1.5;
// the least speed a member keeps (a share of its cruise): a stopped one's velocity still holds its
// heading
const STILL = 1e-3;
// how much nearer its kind's water's edge (m) a step along that edge may come: a step round a bend
// of the edge loses its square over the bend's diameter, far under this
const SLIDE_SLACK = 1e-4;
/** The least level speed a member's pitch is drawn over, a share of its group's speed (SeaMotion.ts
 * `drawnPitch`): one nearly still, resting or rising for a breath, drew its velocity's pitch,
 * flipping to its kind's most and back as its climb changed sign. */
export const PITCH_LEVEL = 0.2;

/** One member's fixed values: its length (m), its cruise (m/s), its stroke's frequency at it (Hz),
 * its place in the formation (m: `a` along the route, ahead of the leader > 0; `b` across it to the
 * right; `c` above it) and its wander about that place (the amplitudes, m; the angular frequency,
 * rad/s; the phases). The first member leads. */
export interface PackMember {
	scale: number; cruise: number; freq: number;
	a: number; b: number; c: number;
	wa: number; wb: number; wc: number; wf: number; pa: number; pb: number; pc: number;
}

/** The kind's rhythm at a step: the height member i wants given the route's `y` there (a breath),
 * the share of its cruise it wants (a forager's stop: 0) and, with `place`, a point it is drawn to
 * instead of its lane (written into `out`) by the share returned (0: none). */
export interface PackRhythm {
	height( i: number, y: number, t: number, x: number, z: number ): number;
	pace( i: number, t: number ): number;
	place?( i: number, t: number, out: { x: number; y: number; z: number } ): number;
	/** How many times its usual easing up and down its speed takes (a strike's burst: 1 otherwise). */
	urge?( i: number ): number;
}

/** The water the route was made in: its distance from the edge (`room`) and the clearance (m) a body
 * keeps from that edge (`need`). */
export interface PackLanes { room: Room; need: number }

const steady: PackRhythm = { height: ( _i, y ) => y, pace: () => 1 };

// whether the water at ( x, z ) is too shallow for a member's gap over the floor under its ceiling
const shallow = ( water: SchoolWater, x: number, z: number ): boolean => water.floor( x, z ) + 0.5 * water.clear > water.ceiling;

// whether a member may not step to ( x, z ): the water too shallow there for its gap over the floor
// from water deep enough for it (`inWater`), and while not drawn to its refuge in its lattice's water
// too (one over the shallows, or off its lattice's water where its refuge drew it or a load put it,
// swims where it steers until it is back; one held in a pocket of a reef's top deep enough for it,
// its rim a centimetre too shallow, or over the shallows where the lattice's room reads a sliver
// above none, stayed there; one drawn to its refuge stops at the shallows' edge), the coast farther
// in than where it is (`coastHere`), or, with `room`, nearer its kind's water's edge than half the
// lattice's cell and nearer than where it is (`roomHere`): the edge lies between a node in the water
// and one out of it, so half a cell is about where it crosses
function blocked( water: SchoolWater, inWater: boolean, coastHere: number, x: number, z: number, room: Room | null, roomHere: number ): boolean {

	const inland = water.coast( x, z );
	if ( ( inWater && shallow( water, x, z ) ) || ( inland < 0 && inland < coastHere ) ) return true;
	if ( ! room ) return false;
	const r = room.at( x, z );
	return r < 0.5 * room.cell && r < roomHere - SLIDE_SLACK;

}

// The step from ( x, z ) to ( x1, z1 ) less its part into the water's edge, the edge's normal the
// room's gradient at ( px, pz ), and a tenth of that part turned back out (a step along the normal
// alone can still lose a little room between the nodes), into `out` with the gradient; the step
// unchanged where it does not run into the edge.
const _slide = { x: 0, z: 0, gx: 0, gz: 0 };
function slideOff( room: Room, px: number, pz: number, x: number, z: number, x1: number, z1: number, out: typeof _slide ): void {

	const h = 0.02 * room.cell;
	const gx = room.at( px + h, pz ) - room.at( px - h, pz ), gz = room.at( px, pz + h ) - room.at( px, pz - h );
	const gl = Math.sqrt( gx * gx + gz * gz ), into = gl > 0 ? ( ( x1 - x ) * gx + ( z1 - z ) * gz ) / gl : 0;
	out.x = x1; out.z = z1; out.gx = gx; out.gz = gz;
	if ( into < 0 ) { out.x = x1 - 1.1 * into * gx / gl; out.z = z1 - 1.1 * into * gz / gl; }

}

export class Pack {

	readonly n: number;
	private readonly members: readonly PackMember[];
	private path: SwimPath;
	private readonly pitch: number;
	private readonly level: number;
	/** The water its route was made in (or the way it follows, `follow`). */
	lanes: PackLanes;
	// the state at the last step and the one before it, STRIDE numbers a member: x, y, z, vx, vy, vz,
	// the stroke's phase (unwrapped), the curvature its body bends to (1/m, > 0 turning left seen
	// from above) and its place along the route (m, unwrapped: the arc length it has come to)
	private cur: Float64Array;
	private prev: Float64Array;
	private next: Float64Array;
	// each member's turn rate at the last step (rad/s), which its next turn builds on, and that rate
	// through the first of the bend's two stages of Schools.ts BEND_LAG
	private readonly turning: Float64Array;
	private readonly bending: Float64Array;
	private readonly q: PathPoint = { x: 0, z: 0, y: 0, hx: 0, hz: 1, curve: 0 };
	private readonly spot = { x: 0, y: 0, z: 0 };
	/** The step the state is at. */
	stepNumber = 0;

	/** `pitch`: the most pitch (rad); `speed`: the group's (m/s), which its pitch is drawn over a
	 * share of at least (PITCH_LEVEL). */
	constructor( members: readonly PackMember[], path: SwimPath, pitch: number, speed: number, lanes: PackLanes ) {

		this.n = members.length;
		this.members = members;
		this.path = path;
		this.pitch = pitch;
		this.level = PITCH_LEVEL * speed;
		this.lanes = lanes;
		this.cur = new Float64Array( this.n * STRIDE );
		this.prev = new Float64Array( this.n * STRIDE );
		this.next = new Float64Array( this.n * STRIDE );
		this.turning = new Float64Array( this.n );
		this.bending = new Float64Array( this.n );

	}

	/** Starts the pack at step `k`: member i at `place( i, out )`'s place and velocity, at `along( i )`
	 * on the route, its phase `phase( i )`; the previous state the same. */
	start( k: number, place: ( i: number, out: FishState ) => void, along: ( i: number ) => number, phase: ( i: number ) => number ): void {

		const s: FishState = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, phase: 0, curve: 0, alarm: 0 };
		for ( let i = 0; i < this.n; i ++ ) {

			place( i, s );
			const o = i * STRIDE, c = this.cur;
			c[ o ] = s.x; c[ o + 1 ] = s.y; c[ o + 2 ] = s.z;
			c[ o + 3 ] = s.vx; c[ o + 4 ] = s.vy; c[ o + 5 ] = s.vz;
			c[ o + 6 ] = phase( i ); c[ o + 7 ] = 0; c[ o + 8 ] = along( i );

		}
		this.prev.set( this.cur );
		this.turning.fill( 0 );
		this.bending.fill( 0 );
		this.stepNumber = k;

	}

	/** Follows `path` from now (a way the group's mind gives it, a route), in the water `lanes`: each
	 * member's place along it the nearest point to where it is (both steps', so the line it is drawn
	 * on is unbroken). */
	follow( path: SwimPath, lanes: PackLanes ): void {

		this.path = path;
		this.lanes = lanes;
		for ( let i = 0; i < this.n; i ++ ) {

			const o = i * STRIDE;
			this.cur[ o + 8 ] = path.nearest( this.cur[ o ], this.cur[ o + 2 ] );
			this.prev[ o + 8 ] = this.cur[ o + 8 ];

		}

	}

	/** The path it follows. */
	get route(): SwimPath {

		return this.path;

	}

	/** Member i between the last two steps, at `f` (0 the one before the last .. 1 the last; under 0,
	 * the same line carried back), into `out` (no fright: `alarm` 0). */
	sample( i: number, f: number, out: FishState ): FishState {

		const o = i * STRIDE, a = this.prev, b = this.cur, g = 1 - f;
		out.x = a[ o ] * g + b[ o ] * f; out.y = a[ o + 1 ] * g + b[ o + 1 ] * f; out.z = a[ o + 2 ] * g + b[ o + 2 ] * f;
		out.vx = a[ o + 3 ] * g + b[ o + 3 ] * f; out.vy = a[ o + 4 ] * g + b[ o + 4 ] * f; out.vz = a[ o + 5 ] * g + b[ o + 5 ] * f;
		out.phase = a[ o + 6 ] * g + b[ o + 6 ] * f; out.curve = a[ o + 7 ] * g + b[ o + 7 ] * f;
		out.alarm = 0;
		return out;

	}

	/** The last step's state of every member (STRIDE numbers a member: x, y, z, vx, vy, vz, phase,
	 * curve, its place along the route). */
	get state(): Float64Array {

		return this.cur;

	}

	/** One step, to `stepNumber + 1`, whose time is `t` (s): the wander's and the rhythm's time. */
	step( t: number, water: SchoolWater, rhythm: PackRhythm = steady ): void {

		const cur = this.cur, nxt = this.next, dt = STEP, P = this.path, q = this.q, n = this.n, lanes = this.lanes;
		this.stepNumber ++;
		const lead = cur[ 8 ], leadA = this.members[ 0 ].a;
		for ( let i = 0; i < n; i ++ ) {

			const o = i * STRIDE, M = this.members[ i ], L = M.scale, cruise = M.cruise;
			const x = cur[ o ], y = cur[ o + 1 ], z = cur[ o + 2 ];
			const vx = cur[ o + 3 ], vz = cur[ o + 5 ];
			let v = Math.sqrt( vx * vx + vz * vz );
			let hx: number, hz: number;
			if ( v > 1e-6 ) {

				hx = vx / v; hz = vz / v;

			} else {

				P.at( cur[ o + 8 ], q ); hx = q.hx; hz = q.hz; v = 0;

			}
			// its place along the route: carried on by its speed along the route's heading there, then
			// the nearest point of the route about that
			P.at( cur[ o + 8 ], q );
			let u = cur[ o + 8 ] + Math.max( 0, vx * q.hx + vz * q.hz ) * dt, best = Infinity, bu = u;
			for ( let d = - 0.5; d <= 0.5; d += 0.1 ) {

				P.at( u + d, q );
				const e = ( q.x - x ) * ( q.x - x ) + ( q.z - z ) * ( q.z - z );
				if ( e < best ) { best = e; bu = u + d; }

			}
			// (an open path's ends hold: past them every point is the end's, and the search would drift)
			u = P.closed ? bu : Math.min( P.length, Math.max( 0, bu ) );
			// its place in the formation, wandering; where it wants to be along the route: the leader
			// its own place, a follower its place behind the leader's (its gap ahead of where it is,
			// along the route)
			const w = M.wf * t;
			const wide = M.b + M.wb * Math.sin( w * 0.83 + M.pb ), up = M.c + M.wc * Math.sin( w * 1.27 + M.pc );
			const place = i === 0 ? 0 : lead + ( M.a - leadA ) + M.wa * Math.sin( w + M.pa ) - u;
			// the point it steers for: a lookahead ahead of where it is on its lane (a follower behind
			// its place makes it up by its speed alone: a point farther on would weaken its steering
			// back into its lane), its side narrowed to the water beside the route from here to NARROW
			// lengths past that point, so it is in the narrowed lane before the water narrows (the
			// route's point keeps `need` or more from the edge, a lane |side| less); a follower
			// narrowed drops back by what its side lost
			const ahead = Math.max( LEAD_LENGTHS * L, LEAD * v ), to = u + ahead;
			let room = Infinity;
			for ( let d = 0, end = to - u + NARROW * L; d <= end; d += 1 ) {

				P.at( u + d, q );
				room = Math.min( room, lanes.room.at( q.x, q.z ) );

			}
			room = Math.max( 0, room - lanes.need );
			const side = Math.max( - room, Math.min( room, wide ) );
			const gap = i === 0 ? 0 : place - Math.abs( wide - side );
			P.at( to, q );
			let ax = q.x - q.hz * side, az = q.z + q.hx * side;
			// apart from the others: the point moved aside, across its heading, away from each too close,
			// and its speed eased behind one ahead (a push along its heading would put the point behind a
			// member crowded from in front, and turn it round); then held across the route to what the
			// water allows (a member pressed toward the edge yields along the route instead)
			let crowd = 1;
			for ( let j = 0; j < n; j ++ ) {

				if ( j === i ) continue;
				const p = j * STRIDE, ox = x - cur[ p ], oz = z - cur[ p + 2 ], d = Math.sqrt( ox * ox + oz * oz ) || 1e-6;
				const keep = APART * Math.max( L, this.members[ j ].scale );
				if ( d >= keep ) continue;
				const aside = ( ox * - hz + oz * hx ) / d * ( keep - d ) * 2;
				ax -= hz * aside; az += hx * aside;
				if ( - ( ox * hx + oz * hz ) > 0.5 * d ) crowd = Math.min( crowd, Math.max( 0.5, d / keep ) );

			}
			const across = ( ax - q.x ) * - q.hz + ( az - q.z ) * q.hx, held = Math.max( - room, Math.min( room, across ) ) - across;
			ax -= q.hz * held; az += q.hx * held;
			// (its height, kept its clearance over the floor under it and a length ahead, then its rhythm's)
			const low = Math.max( water.floor( x, z ), water.floor( x + hx * L, z + hz * L ) ) + water.clear;
			let ay = rhythm.height( i, Math.max( q.y + up, low ), t, ax, az );
			// (drawn off its lane to a place of its own: a refuge by night)
			const off = rhythm.place ? rhythm.place( i, t, this.spot ) : 0;
			if ( off > 0 ) {

				ax += ( this.spot.x - ax ) * off; ay += ( this.spot.y - ay ) * off; az += ( this.spot.z - az ) * off;

			}
			const pace = rhythm.pace( i, t ), urge = rhythm.urge ? rhythm.urge( i ) : 1;
			// the turn: pure pursuit's curvature toward the point at its speed (or at a share of its
			// cruise as it sets off), at most the body's rate, built up over ONSET; a point behind it
			// (the arc through it would run away first and come round late: none as it lies straight
			// behind) is turned to round the body's tightest circle at that speed, the nearer way
			const tx = ax - x, tz = az - z, tl = Math.sqrt( tx * tx + tz * tz ) || 1e-6;
			const sinA = ( hx * tz - hz * tx ) / tl, most = cruise / ( BODY_TURN * L ), going = Math.max( v, 0.3 * cruise * pace );
			const behind = hx * tx + hz * tz < 0;
			const want = Math.max( - most, Math.min( most, behind ? ( sinA < 0 ? - 1 : 1 ) * going / ( BODY_TURN * L ) : going * 2 * sinA / tl ) );
			// (the arc to the point, or round to one behind: a member slows to turn tighter where that is
			// tighter than its body turns at its speed, so it never circles a point inside its turn)
			const needed = behind ? 2 / tl : 2 * Math.abs( sinA ) / tl;
			const had = this.turning[ i ], ease = most / ONSET * dt;
			const rate = had + Math.max( - ease, Math.min( ease, want - had ) );
			// the speed: its cruise times its rhythm's share, a follower hurried or held to its place,
			// and no faster than the bends ahead allow (each reached braking from here)
			let speed = cruise * pace * crowd;
			if ( i > 0 ) speed *= Math.max( 0.6, Math.min( FASTEST, 1 + 0.5 * gap / L ) );
			if ( needed * speed > most ) speed = Math.min( speed, Math.max( SLOWEST * cruise * pace, most / needed ) );
			const comfort = cruise * cruise / ( COMFORT * L ), brake = BRAKE * cruise * urge;
			const reach = v * v / ( 2 * brake ) + L;
			for ( let d = 0; d <= reach; d += 0.5 ) {

				P.at( u + d, q );
				// (its lane's bend: the route's, moved to its side; a lane toward the bend's centre is
				// tighter, and one past the centre as tight as the step allows)
				const inward = 1 - side * q.curve;
				const k = Math.abs( q.curve ) / Math.max( inward, 0.05 );
				if ( k < 1e-6 ) continue;
				const bend = Math.max( SLOWEST * cruise, Math.sqrt( comfort / k ) );
				speed = Math.min( speed, Math.sqrt( bend * bend + 2 * brake * d ) );

			}
			v += Math.max( - brake * dt, Math.min( ACCEL * cruise * urge * dt, speed - v ) );
			v = Math.max( STILL * cruise, v );
			// the new heading, turned by the rate; the rise toward the height it wants
			const turn = rate * dt, c = Math.cos( turn ), s = Math.sin( turn );
			const nx = hx * c - hz * s, nz = hx * s + hz * c;
			// (its climb toward the height, at most its pitch at its speed, eased as its turn is)
			const climb = Math.sin( this.pitch ) * Math.max( v, 0.2 * cruise ), lift = Math.sin( this.pitch ) * cruise / ONSET * dt;
			let ny = cur[ o + 4 ] + Math.max( - lift, Math.min( lift, Math.max( - climb, Math.min( climb, ( ay - y ) / RISE ) ) - cur[ o + 4 ] ) );
			const nvx = nx * v, nvz = nz * v;
			nxt[ o + 3 ] = nvx; nxt[ o + 4 ] = ny; nxt[ o + 5 ] = nvz;
			nxt[ o + 6 ] = cur[ o + 6 ] + TAU * M.freq * Math.max( 0.5, Math.min( 2.5, v / Math.max( cruise, 1e-3 ) ) ) * dt;
			nxt[ o + 8 ] = u;
			let turned = v > 1e-3 ? rate : 0, swum = v;
			// the new place, kept in the water: over the floor's gap's half, under the ceiling; a step
			// that would take it farther into the coast, where the water is too shallow or out of its
			// kind's water (but toward a place it is drawn to: a refuge may lie past that water's edge)
			// slides along the edge (collide and slide: the step less its part into its kind's water's
			// edge, across the room's gradient where it is or else where the step meets the edge; else its
			// part along one axis, the larger first), else is
			// held (a member only held, pressing on toward a point past the edge, stayed there for good).
			// A pack turning back where its water is narrower than its turning circle swam out of that
			// water before its kind's edge held it, and one held by an edge across both axes stayed.
			const inWater = ! shallow( water, x, z ) && ( off > 0 || lanes.room.at( x, z ) > 0 ), coastHere = water.coast( x, z ), edge = off > 0 ? null : lanes.room, roomHere = edge ? edge.at( x, z ) : 0;
			let x1 = x + nvx * dt, z1 = z + nvz * dt;
			if ( blocked( water, inWater, coastHere, x1, z1, edge, roomHere ) ) {

				const alongX = Math.abs( nvx ) >= Math.abs( nvz );
				let sx = x1, sz = z1, ex = x1, ez = z1, gx = 0, gz = 0;
				if ( edge ) {

					// (the edge's normal where it is, else where the step meets the edge: the room is
					// bilinear between the nodes, so its gradient turns where the step crosses a node's line,
					// and a step along the normal where it is may run into the room's fall past that line)
					slideOff( edge, x, z, x, z, x1, z1, _slide );
					sx = _slide.x; sz = _slide.z; gx = _slide.gx; gz = _slide.gz;
					slideOff( edge, x1, z1, x, z, x1, z1, _slide );
					ex = _slide.x; ez = _slide.z;

				} else {

					// (downhill, the way out of the shallows)
					const h = 0.5;
					gx = water.floor( x - h, z ) - water.floor( x + h, z ); gz = water.floor( x, z - h ) - water.floor( x, z + h );

				}
				if ( ( sx !== x1 || sz !== z1 ) && ! blocked( water, inWater, coastHere, sx, sz, edge, roomHere ) ) { x1 = sx; z1 = sz; }
				else if ( ( ex !== x1 || ez !== z1 ) && ! blocked( water, inWater, coastHere, ex, ez, edge, roomHere ) ) { x1 = ex; z1 = ez; }
				else if ( alongX && ! blocked( water, inWater, coastHere, x1, z, edge, roomHere ) ) z1 = z;
				else if ( ! blocked( water, inWater, coastHere, x, z1, edge, roomHere ) ) x1 = x;
				else if ( ! alongX && ! blocked( water, inWater, coastHere, x1, z, edge, roomHere ) ) z1 = z;
				else { x1 = x; z1 = z; }
				// (its body turned toward the way the slide let it go, or held, away from the edge, at
				// most its turn rate, the turn kept within that rate, and its speed what the slide let
				// through: it turns along the edge and its stroke and drawn speed follow what it swims.
				// One that kept its heading and its speed against the edge stroked at its cruise on the
				// spot; one that kept its heading alone stayed pressed there; one whose turn added up
				// past its rate spun on the spot)
				const mx = x1 - x, mz = z1 - z, ml = Math.sqrt( mx * mx + mz * mz );
				const wx = ml > 1e-9 ? mx : gx, wz = ml > 1e-9 ? mz : gz;
				let bx = nx, bz = nz, rate1 = rate;
				if ( wx * wx + wz * wz > 1e-18 ) {

					const toward = Math.atan2( nx * wz - nz * wx, nx * wx + nz * wz ), turn1 = Math.max( - most * dt, Math.min( most * dt, toward ) );
					const c1 = Math.cos( turn1 ), s1 = Math.sin( turn1 );
					bx = nx * c1 - nz * s1; bz = nx * s1 + nz * c1;
					rate1 = Math.max( - most, Math.min( most, rate + turn1 / dt ) );

				}
				const got = Math.min( v, Math.max( STILL * cruise, ml / dt ) );
				// (its climb cut as the level speed its pitch is drawn over, so that pitch holds as the edge
				// stops it: one that kept its climb while its speed fell to the slide's within a step threw
				// its nose up to its kind's most pitch, and one whose climb fell with its speed, past the
				// least its pitch is drawn over, dropped its nose and raised it again the next step)
				ny *= Math.max( got, this.level ) / Math.max( v, this.level );
				nxt[ o + 3 ] = bx * got; nxt[ o + 4 ] = ny; nxt[ o + 5 ] = bz * got;
				nxt[ o + 6 ] = cur[ o + 6 ] + TAU * M.freq * Math.max( 0.5, Math.min( 2.5, got / Math.max( cruise, 1e-3 ) ) ) * dt;
				turned = rate1; swum = got;

			}
			// the curvature its body bends to: its turn rate through two stages of BEND_LAG, over its
			// speed but never over less than its cruise, as a school fish's (Schools.ts): the rate
			// over the speed bent it as each step changed its pursuit, the slowest the most
			this.turning[ i ] = turned;
			const lag = 1 - Math.exp( - dt / BEND_LAG );
			this.bending[ i ] += ( turned - this.bending[ i ] ) * lag;
			const bent = Math.max( - 2, Math.min( 2, this.bending[ i ] / Math.max( swum, cruise, 1e-3 ) ) );
			nxt[ o + 7 ] = cur[ o + 7 ] + ( bent - cur[ o + 7 ] ) * lag;
			const floor = water.floor( x1, z1 ) + 0.5 * water.clear;
			nxt[ o ] = x1; nxt[ o + 2 ] = z1;
			nxt[ o + 1 ] = Math.min( water.ceiling, Math.max( floor, y + ny * dt ) );

		}
		const p = this.prev;
		this.prev = cur;
		this.cur = nxt;
		this.next = p;

	}

}
