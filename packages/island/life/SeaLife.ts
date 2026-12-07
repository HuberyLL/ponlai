import * as THREE from 'three/webgpu';
import { type Shared, type WaveMaps, type LocalLightKind, type LocalSource, TEMPORAL, runSteps } from '../../render/index.ts';
import { hash3i, mulberry32 } from '../../render/data.ts';
import type { SeaHabitat } from './SeaHabitat.ts';
import { SwimPath, type Fits, type PathPoint } from './SwimPath.ts';
import { Pack, type PackRhythm, type PackLanes } from './Pack.ts';
import { Mind, GroupNav, THINK, ACTIVITIES, restDrive, huntClock, choose, type Activity } from './SeaMind.ts';
import { Swimmers, type Pose } from './Swimmers.ts';
import { makeSwimmerMaterial, swimmerCasterPosition, jellyLightPerGlow, jellyPulse, setSwimmerGlow } from './SwimmerMaterial.ts';
import { School, RATE, STRIDE, LINE, STEP as SIM_STEP, type SchoolTarget, type SchoolWater, type Threat, type FishState } from './Schools.ts';
import { nameSalt, clamp, smooth, breath, kinds, courseWater, type Kind, type Member, type Layer } from './SeaKinds.ts';
import { layout, drift, DISPERSE, SCATTER, PERCEIVE, type Group, type Course } from './SeaLayout.ts';

export type { Layer } from './SeaKinds.ts';
export { reefPatches, coastStations, seaLifeCensus, SWIMMER_BUDGET, PERCEIVE, type ReefPatches, type CoastStation, type Course, type SeaLifeCensus } from './SeaLayout.ts';

// The sea's life round the island, and how it moves.
//
// A warm coast's fringing reef's animals, each where it lives and in the numbers its habitat holds.
// The kinds and their values (body, numbers, homes, routes, night, ways) are SeaKinds.ts's; how many
// groups each kind gets, where their homes lie and each one's route, from the land: SeaLayout.ts.
//
// By night the moon jellies give a pale light of their own (SwimmerMaterial.ts `setSwimmerGlow`),
// which lights what lies round each: a local light per jelly under the water, at its bell, of the
// intensity its glow gives and pulsing with it (`seaLifeLights`, render/lighting/LocalLights.ts),
// its place read at the scene time each lit frame. A light per jelly, not per swarm: they cost the
// same within the measurement's noise, and each jelly's own pool moves and pulses with it.
//
// How they move. The schooling kinds (the mullet, the silversides, the chromis, the fusiliers: a
// kind with `school`) are stepped simulations (Schools.ts): each fish steers itself by its nearest
// neighbours, toward its group's target and away from the predators passing (the sharks, the
// trevally: a kind with `threat`, each a threat whose reach is led ahead of it, THREAT_LEAD), and
// the kinds differ by their tunings' values alone. A group's target is where its mind sends it
// (below, How they decide): along its route at the group's drift, along a way at its speed, or
// milling round a place it stays at, and by night its night's place (below); this class gives it each
// step (`step`). The kinds of large swimmers (the trevally, the eagle rays, the sharks,
// the turtles, the parrotfish: a kind with a course and no school) are stepped simulations too
// (Pack.ts): each group a leader following its route and the others following the leader in their
// places of its formation, each turning, speeding and slowing within its body's limits, with its
// kind's rhythm as what it wants (`rhythm`: a breath's rise, a forager's stops, a rest on the floor
// or a refuge in the reef by night); a school reads a stepped threat's place from its last step,
// carried on to the school's own step's time.
//
// How they decide. Each stepped group has a mind (SeaMind.ts `Mind`: its hunger, its fear, a
// turtle's breath and the day's pull to rest, an activity chosen from them by utility), and the body
// goes where its activity sends it: roaming round its home (cruise, a predator's search; rest,
// slowed, its night's places a refuge's or its route's start), along a way to a place and about it
// (feed, flee), along a hunt's approach and strike, into its reef (hide), up to the surface
// (breathe). Roaming (`roam`) is a way to a place within its roam's reach of its home that its
// lattice draws (SeaMind.ts `GroupNav.roamAt`), a while about it (`Ways.linger`; a pack whose while
// is shorter than a thought goes straight on), then the next: no group swims one loop over and over.
// Its route is where a run starts (below) and where a group goes when it roams nowhere. A way is a
// path through the group's own lattice round its home (SeaMind.ts `GroupNav`, SeaNav.ts: A* on its
// kind's water, keeping its body's clearance), so no trip leaves that lattice's reach. A pack is
// never put on a path far from where it is: it rejoins its route by a way where the route's nearest
// point is more than 3 m off (`rejoin`),
// takes the loop about a place the way round it heads, by a way onto it where the loop lies off
// (`setStay`), and a step that would leave the water slides along the edge (Pack.ts); a member sent
// straight across to a path, or turning back at a forager's pace, left its water where the water
// bends in. The food chain (`Ways.food`, `prey`): the turtles
// crop the seagrass, the parrotfish graze the reef's algae, the mullet sift the bare sand's detritus,
// the eagle rays dig the sand's shellfish, the silversides, the chromis and the fusiliers pick
// plankton (the last two where they are, on their routes), and the whale shark and the jellies drift
// with the plankton as the clock says; the giant trevally hunt the silversides, the fusiliers and the
// mullet, the blacktips the mullet and the reef fish. A hunt: a predator perceives a prey group within
// PERCEIVE metres, approaches it by a way, strikes once a prey fish is within STRIKE_REACH of its
// snout (a burst along a line through where the fish will be) and catches it if a fish comes within
// CATCH of its snout before the strike ends (nearer in the full light of day). A catch sates it (its
// hunger gone), a miss makes it wait MISS_REST, longer in the light that favours it less (SeaMind.ts
// `huntClock`: most at dawn and dusk, less by day, hardly at all by night); most strikes miss. The prey hunted grow afraid as it closes
// in and most at its strike: its fish scatter by their own flight (the striker felt STRIKE_FRIGHT
// times as far), the school flees FLEE metres and gathers again on its route; a reef fish hides. A
// catch takes no fish: a school keeps its members. A mind thinks every THINK steps on its own step
// (its run's index), so the minds' thoughts and the ways they search for spread over the steps by a
// rule of their own, the same whatever the frames; a run's start (a load, a scene jump) sets each
// mind from the clock alone (SeaMind.ts `Mind.start`) and ends any hunt.
//
// The stepped runs, the schools and then the large swimmers' groups, step on a grid of the scene
// clock (RATE steps a second; run j of n takes step k at ( k + j / n ) / RATE s, so the steps
// spread evenly over the frames; `advance`): a frame takes the steps it crosses, none when paused,
// in the order of their times (so a school reads a threat's step from before its own), and draws
// each animal between its run's last two (the motion vectors' previous place a frame's step back
// on that same line). A load, a scene jump (`reset`) and a clock moved on more than CATCHUP steps
// or set back start every run again WARMUP steps before the clock's step, each animal where the
// formation's function below puts it at that step's time, and run the warm-up's steps; so a jump
// draws what a fresh load at its time draws (ARCHITECTURE.md rule 4; tools/island/verify-sea-life.mjs
// `--schools`). The runs step whether in view or not: where a group is depends on every step it
// took. The night's share is read once a frame and held over the steps it takes.
//
// The other kinds (the whale shark, the jellies) move as a function of the scene clock, with
// nothing integrated: their routes turn gently and they drift, so a body's limits change nothing
// there. A group's place on its route is its speed times the time; each member keeps its place in
// the group's formation (along, across and above the route), wandering about it in slow sines, and
// follows the route's bends, so a long group curves with it. The heading and the pitch follow the
// motion's direction a moment before (a finite difference of the same function), the bank and the
// body's bend the route's curvature (the bend is the arc's own: curvature times the length squared,
// over two). The stroke's phase is its frequency times the time. The same function places a
// stepped animal where a run starts. A stepped animal's heading and pitch are its velocity's (a
// forager's head down while it grazes), its bank and bend its own turn's (which builds up and eases
// off), its stroke's frequency follows its speed (`writeStepped`); an eagle ray's glides are a
// periodic easing of its flaps.
//
// By night: the kinds about by day rest, each group from its own moment round the dusk (SeaMind.ts
// `restDrive`): the day's reef fish (the chromis, the parrotfish) take to the reef in the twilight,
// the fusiliers to the reef beside their pass (SeaLayout.ts `refugeOf`), and none of them is drawn
// until dawn; the turtles settle on the floor where they are; the mullet's shoals swim slow, loose
// circles low over the sand. The silversides, at rest by day in slow schools along the shore, break
// up at the dusk and feed through the night, spread out just under the surface. The blacktips and the
// trevally patrol on through the night, hunting hardly at all; the eagle rays dig on; the whale shark
// swims deeper (`nightDepth`); the jellies rise and glow. A rest is never a stop: a fish that cannot
// hover keeps a least speed and turns no tighter for going slow (Schools.ts SWIM_LEAST), and a
// school at rest is a slow, loose swim (REST_PACE, REST_LOOSE), on along its route or in circles
// round its night's place (MILL_LEAST). A school's target eases there by its rest's share (a mullet's
// shoal first goes to its night's place by a way, `goRest`: drawn from far along its route, the place
// outran the fish), or into its refuge by its share in the reef; a large swimmer is drawn there by
// the same share (`rhythm`). A large swimmer that holds still keeps its own heading.
//
// Drawn as one instanced mesh per kind (Swimmers.ts) in the opaque pass, as everything under the
// sea is: the water shows them as it shows the floor (Water.ts, refraction). A stepped animal is
// drawn between its run's last two steps (the motion vectors' previous place a frame's step back on
// that same line). The kinds whose shadow shows on the floor from the island's view (`casts`: the
// large ones, the parrotfish and the schools over the sand and in the passes) draw their own meshes
// into the swimmers' shadow map each frame (render/lighting/SwimmerShadows.ts), so a shadow has its
// animal's shape and a school's its fish's. A group wholly out of the camera's view is skipped:
// neither posed nor drawn, nor casting (its bound reaches 10 m under its route, over the floor its
// shadow falls on).
//
// The moon jellies by night give a pale light of their own (SwimmerMaterial.ts `setSwimmerGlow`),
// which lights what lies round each: a local light per jelly under the water, at its bell, of the
// intensity its glow gives and pulsing with it (`seaLifeLights`, render/lighting/LocalLights.ts),
// its place read at the scene time each lit frame. A light per jelly, not per swarm: they cost the
// same within the measurement's noise, and each jelly's own pool moves and pulses with it.

const TAU = Math.PI * 2;
// the finite difference's step (s) for the heading and the pitch
const STEP = 0.2;

// ------------------------------------------------------------------ the sea's life

const _q = new THREE.Quaternion(), _e = new THREE.Euler( 0, 0, 0, 'YXZ' );
// the twilight's changeover (the sun's elevation, degrees): the reef's day fish take to the reef
// as the sun sets and are in it some 20 minutes later, at about -4 degrees, and leave it in the
// same window at dawn (the changeover in the twilight, Hobson 1972; the window is ours)
const DUSK = [ 1, - 4 ] as const;

/** The night's share at the sun's elevation (degrees): 0 by day .. 1 by night, over DUSK. */
export const nightShare = ( elevation: number ) => smooth( DUSK[ 0 ], DUSK[ 1 ], elevation );

// the steps run before a start's first frame (WARMUP) and the most a frame takes before the schools
// start again where the clock is instead (CATCHUP: a jump of the clock that was no scene jump, a
// clock set back)
const WARMUP = 4 * RATE;
const CATCHUP = 3 * RATE;
// how far ahead of a threat's centre its reach is centred (m per metre of its length): prey flee
// what comes at them
const THREAT_LEAD = 0.3;

// The mind's reach into the body (SeaMind.ts; the header, How they decide):
// how far a predator perceives prey (SeaLayout.ts `PERCEIVE`), and the longest it approaches before
// it gives up (s)
const APPROACH_MOST = 30;
// a strike: begun with a prey within STRIKE_REACH metres of the snout, a burst at STRIKE_PACE times
// the cruise with its speed eased STRIKE_URGE times as fast, for STRIKE_TIME seconds along a line
// STRIKE_PAST metres past the aim; a prey within CATCH metres of the snout in that time is caught
// (less as the light favours the striker less: half of it more times the clock's hunting, SeaMind.ts
// `huntClock`);
// the prey feel the striker STRIKE_FRIGHT times as far
const STRIKE_REACH = 3.5, STRIKE_PACE = 2.4, STRIKE_URGE = 6, STRIKE_TIME = 2, STRIKE_PAST = 5, CATCH = 0.9, STRIKE_FRIGHT = 1.8;
// the seconds a predator waits after a miss (longer as the light favours it less: over the clock's
// hunting, SeaMind.ts `huntClock`), and after a catch, before it hunts again; how fast it approaches
// (times its cruise)
const MISS_REST = 35, SATED_REST = 60, APPROACH_PACE = 1.35;
// a fright: how far a school flees (m) and how fast (times its speed); the fear a hunt puts in its
// prey as it closes in (a strike's is 1); how fast a reef fish's hiding eases in and out (s)
const FLEE = 12, FLEE_PACE = 1.6, HUNTED = 0.4, HIDE_EASE = 4;
// how fast a forager's grazing eases in and out (s)
const GRAZE_EASE = 3;
// a school at rest: its target's pace (a share of its day's), how much looser it lets its fish lie
// (its target's radius, times the day's) and the least radius it circles at about its night's place
// (m); ours, for a slow, loose swim
const REST_PACE = 0.45, REST_LOOSE = 1.3, MILL_LEAST = 2;
// a school at its way's end: as near as it gets once no nearer by GAIN metres for STALL seconds; a
// pack's way given up after PACK_STALL seconds without GAIN along it (some times a turn round takes)
const GAIN = 0.5, STALL = 5, PACK_STALL = 30;
// the tightest bend (m) a way is drawn again with before its corners are left straight
const WAY_TIGHTEST = 0.5;
// the places a roaming group draws before it gives up for this thought
const ROAM_TRIES = 3;

// the hunt a predator is on: the prey group, its phase (the approach, the strike) and when it began
// (the strike's end, for a strike)
interface Hunt { prey: Run; phase: 'approach' | 'strike'; since: number; until: number }

// a stepped group as it runs (a school, or a pack of large swimmers): its group, its simulation, its
// water, a school's target at the last step and the nearest threat to that (m, level), its grid's
// offset (a share of a step) and where the last advance's frame lies between its last two steps
// (0 .. 1); its index among the runs (its thinking's step); its mind, and where the mind sends it
// (`mode`: along its route, along a way, or about a place it stays at; a school's target's place
// along its route or way, `s`; the way and what follows its end; the place; the pace along a way),
// its own lattice (SeaMind.ts `GroupNav`, made when first needed; null where none fits), its route's
// lanes (a pack's), the choices of a place to feed it has made, its hiding's and its grazing's shares,
// its hunt and when it may hunt again; a school's nearest yet to its way's end, and when it was last
// nearer by GAIN
interface Run {
	g: Group; sim: School | Pack; water: SchoolWater; target?: SchoolTarget; rhythm?: PackRhythm; closest: number; offset: number; between: number;
	index: number; mind: Mind;
	mode: 'route' | 'way' | 'stay'; s: number; way: SwimPath | null; after: 'stay' | 'route'; stay: { x: number; z: number } | null; pace: number;
	nav?: GroupNav | null; lanes?: PackLanes; purpose: Activity | null; draws: number; hide: number; graze: number; hunt: Hunt | null; cool: number;
	nearest: number; nearer: number;
	// a pack's loop about the place it stays at, while a way takes it onto the loop (`setStay`)
	loop: SwimPath | null;
	// whether its way and its stay are its roaming's (`roam`), and when it goes on from the place it
	// roamed to (s; Infinity until it is there)
	roaming: boolean; until: number;
}

/** How the sea's creatures move, without anything drawn: the groups laid out on a habitat, the
 * routed kinds' places as functions of the scene time and the schools' stepped simulation
 * (tools/island/verify-sea-life.mjs `--schools` runs it headless). */
export class SeaLifeMotion {

	/** The habitat the groups are laid out on (the diagnostics' map, tools/island/sea-map.mjs). */
	readonly habitat: SeaHabitat;
	protected readonly kinds: Kind[];
	protected groups: Group[] = [];
	// the share of SWIMMER_BUDGET the groups were laid out to (the tier's `seaLife`)
	private share = 1;
	protected readonly at: PathPoint = { x: 0, z: 0, y: 0, hx: 0, hz: 1, curve: 0 };
	// a member's place by night on its route (`rest`)
	private readonly station: PathPoint = { x: 0, z: 0, y: 0, hx: 0, hz: 1, curve: 0 };
	// the night's share (0 by day .. 1 by night: DUSK), set each update
	protected night = 0;
	// the heading the last `where` left: the route's (or by night the station's)
	protected hx = 0;
	protected hz = 1;
	// and how far along its route (m) it put the member
	protected along = 0;
	// the clock's step at the last advance (floor( time RATE )), and whether the next advance starts
	// the stepped groups again
	private stepNumber = 0;
	private restartDue = true;
	// the stepped groups (the schools, then the packs), each on its own grid of steps: run j of n steps
	// at ( k + j / n ) / RATE s, so their steps spread evenly over the frames instead of all falling
	// in one
	private runs: Run[] = [];
	// each stepped group's run
	protected readonly runOf = new Map<Group, Run>();
	private threatGroups: Group[] = [];
	private readonly threats: Threat[] = [];
	private readonly near: Threat[] = [];

	/** `share`: the share of SWIMMER_BUDGET laid out (the tier's `seaLife`, Quality.ts). */
	constructor( habitat: SeaHabitat, share = 1 ) {

		this.habitat = habitat;
		this.kinds = kinds();
		this.lay( share );

	}

	/** Lays the groups out again at `share` of SWIMMER_BUDGET (the tier's `seaLife` on a running page)
	 * and starts them again as a scene jump does; false (nothing done) when the share is the one they
	 * were laid out to. A function of the share alone: a page whose tier changed draws what a fresh
	 * load at that tier draws. */
	setShare( share: number ): boolean {

		if ( share === this.share ) return false;
		this.lay( share );
		this.reset();
		return true;

	}

	// the groups at `share` of the budget, and their stepped runs
	protected lay( share: number ): void {

		const habitat = this.habitat;
		this.share = share;
		this.groups = runSteps( layout( habitat, this.kinds, share ) );
		this.runs = [];
		this.runOf.clear();
		this.threats.length = 0;
		const water = ( K: Kind ): SchoolWater => ( { floor: ( x, z ) => habitat.floor( x, z ), coast: ( x, z ) => habitat.coast( x, z ), clear: K.clear, ceiling: K.ceiling } );
		for ( const g of this.groups ) {

			if ( ! g.school ) continue;
			// (the refuge in the reef of a kind that shelters there: SeaLayout.ts `refugeOf`)
			const refuge = g.refuge;
			const target: SchoolTarget = {
				x: 0, y: 0, z: 0, hx: 0, hz: 1, radius: g.radius, spread: 1, pace: 1,
				refuge: !! refuge, rx: refuge?.x ?? 0, ry: refuge?.y ?? 0, rz: refuge?.z ?? 0,
				half: 0, lx: new Float64Array( LINE ), lz: new Float64Array( LINE ),
			};
			this.runs.push( this.run( g, g.school, water( g.kind ), target ) );

		}
		for ( const g of this.groups ) if ( g.pack ) {

			const S = this.run( g, g.pack, water( g.kind ) );
			S.rhythm = this.rhythm( S );
			S.lanes = g.pack.lanes;
			this.runs.push( S );

		}
		this.runs.forEach( ( S, j ) => {

			S.offset = j / this.runs.length;
			S.index = j;
			this.runOf.set( S.g, S );

		} );
		this.threatGroups = this.groups.filter( ( g ) => g.kind.threat );
		for ( const g of this.threatGroups ) for ( let k = 0; k < g.members.length; k ++ ) this.threats.push( { x: 0, y: 0, z: 0, hx: 0, hz: 1, reach: g.kind.threat! } );

	}

	/** A scene jump: the next advance starts the stepped groups again at its time. */
	reset(): void {

		this.restartDue = true;

	}

	// a stepped group's run, its mind's seed its kind's salt and its home's place
	private run( g: Group, sim: School | Pack, water: SchoolWater, target?: SchoolTarget ): Run {

		const K = g.kind, seed = ( nameSalt( K.name ) * 7919 + Math.round( ( g.home?.x ?? 0 ) * 16 ) * 31 + Math.round( ( g.home?.z ?? 0 ) * 16 ) ) | 0;
		return {
			g, sim, water, target, closest: Infinity, offset: 0, between: 0, index: 0,
			mind: new Mind( K.ways!, !! K.prey, seed ),
			mode: 'route', s: 0, way: null, after: 'route', stay: null, pace: 1, purpose: null, draws: 0, hide: 0, graze: 0, hunt: null, cool: 0, nearest: Infinity, nearer: 0, loop: null,
			roaming: false, until: 0,
		};

	}

	// ------------------------------------------------------------------ the minds

	// the sun's elevation (degrees) at the last advance
	protected elevation = 30;

	// a group's share at rest or hidden in its reef (its night's places' share: SeaLife's header, By
	// night), its mind's; a group moved by the clock alone, the night's
	protected restOf( g: Group ): number {

		const R = this.runOf.get( g );
		return R ? Math.max( R.mind.rest, R.hide ) : this.night;

	}

	// whether a group is drawn: not one in its reef (by night, or hidden there wholly)
	protected drawn( g: Group ): boolean {

		return this.sheltered( g ) < 1;

	}

	// a group's share in its refuge in the reef (by night, or hidden there): 0 for one with none
	protected sheltered( g: Group ): number {

		if ( ! g.refuge ) return 0;
		const R = this.runOf.get( g );
		return g.kind.night === 'shelter' ? this.restOf( g ) : R ? R.hide : 0;

	}

	// a group's centre (its members' mean; a pack's leader) and its velocity (the same), into `out`
	private centre<T extends { x: number; z: number; vx?: number; vz?: number }>( S: Run, out: T ): T {

		const st = S.sim.state, n = S.g.members.length;
		if ( S.g.pack ) {

			out.x = st[ 0 ]; out.z = st[ 2 ]; out.vx = st[ 3 ]; out.vz = st[ 5 ];
			return out;

		}
		let x = 0, z = 0, vx = 0, vz = 0;
		for ( let i = 0; i < n; i ++ ) { const o = i * STRIDE; x += st[ o ]; z += st[ o + 2 ]; vx += st[ o + 3 ]; vz += st[ o + 5 ]; }
		out.x = x / n; out.z = z / n; out.vx = vx / n; out.vz = vz / n;
		return out;

	}

	private readonly c0 = { x: 0, z: 0, vx: 0, vz: 0 };
	private readonly c1 = { x: 0, z: 0, vx: 0, vz: 0 };
	private readonly corners: { x: number; z: number }[] = [];
	private readonly waters = new Map<Kind, Fits>();

	// the group's own lattice and food (made the first time it is needed; none for a kind that never
	// leaves its route)
	private navOf( S: Run ): GroupNav | null {

		if ( S.nav !== undefined ) return S.nav;
		const K = S.g.kind, W = K.ways!, reach = Math.max( W.range, W.roam ?? 0 );
		if ( reach <= 0 || ! K.course || ! S.g.home ) return S.nav = null;
		let water = this.waters.get( K );
		if ( ! water ) this.waters.set( K, water = courseWater( this.habitat, K ) );
		return S.nav = new GroupNav( this.habitat, water, S.g.home, reach, W.range, S.g.need!, W.food );

	}

	// the way through its lattice from the group's centre to ( x, z ) as an open path, or null; with
	// `loose` false, only a way its bodies swim at their least bend (a place it may pass up)
	private wayTo( S: Run, x: number, z: number, loose = true ): SwimPath | null {

		const nav = this.navOf( S );
		if ( ! nav ) return null;
		const c = this.centre( S, this.c0 );
		if ( ! nav.nav.way( c.x, c.z, x, z, this.corners ) || this.corners.length < 2 ) return null;
		const K = S.g.kind, H = this.habitat, height = K.course!.height( H );
		// (a corner's arc cuts inside the corner, toward the edge the taut way bends round: where it
		// leaves the open water, the bends are drawn again tighter, down to a straight corner)
		const open = ( x: number, z: number ) => nav.nav.open( x, z );
		let way: SwimPath | null = null;
		for ( let least = S.g.least!; ! way; least = least > WAY_TIGHTEST ? least / 2 : 0 ) {

			const bend = { least, low: ( x: number, z: number ) => H.floor( x, z ) + K.clear, high: K.ceiling, window: 2 * K.scale[ 1 ] };
			const trip = SwimPath.trip( this.corners, bend, ( x, z ) => height( x, z, () => 0.5 ) );
			if ( least === 0 || trip.within( open ) ) way = trip;
			else if ( ! loose ) return null;

		}
		return way;

	}

	// sends the group along `way`, then to stay at its end or back on its route
	private setWay( S: Run, way: SwimPath, after: 'stay' | 'route', pace: number ): void {

		S.mode = 'way'; S.way = way; S.after = after; S.pace = pace; S.s = 0; S.loop = null;
		S.nearest = Infinity; S.nearer = S.sim.stepNumber; S.roaming = false;
		S.purpose = S.mind.activity;
		if ( after === 'stay' ) { way.at( way.length, this.at ); S.stay = { x: this.at.x, z: this.at.z }; }
		if ( S.g.pack ) {

			const nav = this.navOf( S )!;
			S.g.pack.follow( way, { room: nav.nav.room, need: nav.nav.need } );

		} else {

			// (the target starts from the way's point nearest the school's centre)
			const c = this.centre( S, this.c0 );
			S.s = way.nearest( c.x, c.z );

		}

	}

	// puts the group on its route at its point nearest the group
	private setRoute( S: Run ): void {

		S.mode = 'route'; S.way = null; S.stay = null; S.loop = null; S.roaming = false;
		const c = this.centre( S, this.c0 );
		S.s = S.g.path.nearest( c.x, c.z );
		if ( S.g.pack ) S.g.pack.follow( S.g.path, S.lanes! );

	}

	// the group stays about the place it reached: a school mills round it, a pack swims a loop of its
	// kind's about it in its lattice (or about the way's end, where no loop fits)
	private setStay( S: Run ): void {

		S.mode = 'stay';
		if ( ! S.g.pack || ! S.stay ) return;
		const K = S.g.kind, H = this.habitat, nav = this.navOf( S )!, C = K.course!;
		let loop = S.loop;
		S.loop = null;
		if ( ! loop ) {

			const rng = mulberry32( S.mind.seed ^ ( S.draws * 0x9e37 ) );
			const radius = C.loop ? ( typeof C.loop.radius === 'function' ? C.loop.radius( { x: S.stay.x, z: S.stay.z, reef: { top: 0, size: 1.2 } } ) : C.loop.radius ) : [ 4, 8 ] as const;
			const bend = { least: S.g.least!, low: ( x: number, z: number ) => H.floor( x, z ) + K.clear, high: K.ceiling, window: 2 * K.scale[ 1 ] };
			loop = SwimPath.loop( S.stay, rng, { points: C.loop?.points ?? 5, radius, height: C.height( H ) }, nav.nav.room, nav.nav.need, bend );
			if ( ! loop ) return;
			// (the way round the leader heads, and onto the loop by a way where the leader is off it: a
			// leader turning back at a forager's pace, or going straight across to a loop that lies a
			// radius off round the place, left its water where the water bends in)
			const st = S.g.pack.state, q = this.at;
			loop.at( loop.nearest( st[ 0 ], st[ 2 ] ), q );
			if ( st[ 3 ] * q.hx + st[ 5 ] * q.hz < 0 ) {

				loop = loop.reversed();
				loop.at( loop.nearest( st[ 0 ], st[ 2 ] ), q );

			}
			if ( Math.hypot( q.x - st[ 0 ], q.z - st[ 2 ] ) > nav.nav.need ) {

				const way = this.wayTo( S, q.x, q.z );
				if ( way ) {

					const stay = S.stay, roaming = S.roaming, until = S.until;
					this.setWay( S, way, 'stay', 1 );
					S.stay = stay; S.loop = loop; S.roaming = roaming; S.until = until;
					return;

				}

			}

		}
		S.g.pack.follow( loop, { room: nav.nav.room, need: nav.nav.need } );

	}

	// cruising: roaming (`roam`), on to the next place once it has stayed its while about the last;
	// on its route where it roams nowhere
	private goCruise( S: Run, t: number ): void {

		if ( S.roaming && ( S.mode === 'way' || ( S.mode === 'stay' && t < S.until ) ) ) return;
		if ( ! this.roam( S ) ) this.goRoute( S );

	}

	// to the next place it roams to within its roam's reach of its home (SeaMind.ts `GroupNav.roamAt`),
	// by a way its bodies swim at their least bend (up to ROAM_TRIES places drawn: a way bent tighter
	// slews a pack's followers off their heading), to stay about it a while once there (`reached`);
	// false where it has no lattice, no place or no such way there
	private roam( S: Run ): boolean {

		const nav = this.navOf( S );
		if ( ! nav ) return false;
		// (its heading: its velocity's, a pack's leader's or a school's mean)
		const c = this.centre( S, this.c0 ), hx = c.vx, hz = c.vz;
		let way: SwimPath | null = null;
		for ( let k = 0; k < ROAM_TRIES && ! way; k ++ ) {

			const place = nav.roamAt( c.x, c.z, hx, hz, S.mind.seed, S.draws ++ );
			if ( ! place ) return false;
			way = this.wayTo( S, place.x, place.z, false );

		}
		if ( ! way ) return false;
		this.setWay( S, way, 'stay', 1 );
		S.roaming = true; S.until = Infinity;
		return true;

	}

	// a roaming group at its place at scene time `t`: it stays about it its while (`Ways.linger`, a
	// hash's draw), and a pack whose while is shorter than a thought goes straight on; false where it
	// stays (the caller sets it staying)
	private reached( S: Run, t: number ): boolean {

		const L = S.mind.ways.linger;
		S.until = t + L[ 0 ] + ( L[ 1 ] - L[ 0 ] ) * hash3i( S.mind.seed, S.draws, 0x11ae );
		return !! S.g.pack && S.until - t < THINK * SIM_STEP && this.roam( S );

	}

	// back to its route, by a way where it is off it
	private goRoute( S: Run ): void {

		if ( S.mode === 'route' || ( S.mode === 'way' && S.after === 'route' ) ) return;
		this.rejoin( S );

	}

	// onto its route at its point nearest the group, by a way where that is more than 3 m off (a
	// pack put on it straight from a strike's end cut across to it, out of its water)
	private rejoin( S: Run ): void {

		const c = this.centre( S, this.c0 ), q = this.at;
		S.g.path.at( S.g.path.nearest( c.x, c.z ), q );
		const way = Math.hypot( q.x - c.x, q.z - c.z ) > 3 ? this.wayTo( S, q.x, q.z ) : null;
		if ( way ) this.setWay( S, way, 'route', 1 ); else this.setRoute( S );

	}

	// to rest: a school that rests on the floor or shelters in the reef by a way to its night's place
	// (its route's start, `step`'s draw; its refuge), staying there (where it is, where no way leads
	// there), so the draw that settles it moves it no farther than it mills (drawn straight from far
	// off, its place outran the fish slowed by the rest); a pack that settles or shelters stays where
	// it is once its rest is half in (on its route, where it settles on the floor or is drawn into its
	// refuge, `rhythm`: a way left half swum at a sleeper's pace was never swum); any other group
	// roams on, slowed
	private goRest( S: Run, t: number ): void {

		const K = S.g.kind;
		const night = ! S.g.school ? null : K.night === 'rest' ? S.g.path.at( S.g.s0, this.at ) : K.night === 'shelter' ? S.g.refuge : null;
		if ( night ) {

			if ( S.mode !== 'route' && ! S.roaming && S.purpose === 'rest' ) return;
			const c = this.centre( S, this.c0 );
			const way = Math.hypot( night.x - c.x, night.z - c.z ) > 3 ? this.wayTo( S, night.x, night.z ) : null;
			if ( way ) this.setWay( S, way, 'stay', 1 ); else this.settle( S );
			return;

		}
		if ( S.g.pack && ( K.night === 'shelter' || K.night === 'rest' ) && S.mind.rest > 0.5 ) { this.settle( S ); return; }
		this.goCruise( S, t );

	}

	// a group off its roaming where it is, for its rest or its hiding: a school staying about its
	// centre, a pack on its route (both drawn into a refuge by their share there)
	private settle( S: Run ): void {

		if ( S.g.pack ) { if ( S.mode !== 'route' ) this.setRoute( S ); return; }
		if ( S.mode === 'stay' && ! S.roaming ) return;
		const c = this.centre( S, this.c0 );
		S.mode = 'stay'; S.stay = { x: c.x, z: c.z }; S.roaming = false; S.purpose = S.mind.activity;

	}

	// to a place of its food in its range, and stays there; roaming where it has none (or its food
	// comes to it wherever it is)
	private goFeed( S: Run, t: number ): void {

		if ( S.mind.ways.inPlace ) { this.goCruise( S, t ); return; }
		if ( S.mode !== 'route' && ! S.roaming && S.purpose === 'feed' ) return;
		const nav = this.navOf( S ), c = this.centre( S, this.c0 );
		const place = nav && nav.feedAt( c.x, c.z, S.g.home!, S.mind.ways.range, S.mind.seed, S.draws ++ );
		const way = place && this.wayTo( S, place.x, place.z );
		if ( way ) this.setWay( S, way, 'stay', 1 );
		else this.goCruise( S, t );

	}

	// a school's flight: FLEE metres away from the nearest threat, through its lattice (where it has
	// none, its fish's own flight is all: Schools.ts)
	private goFlee( S: Run ): void {

		if ( S.mode !== 'route' && S.purpose === 'flee' ) return;
		const c = this.centre( S, this.c0 ), nav = this.navOf( S );
		if ( ! nav ) return;
		let tx = 0, tz = 0, best = Infinity;
		for ( const h of this.threats ) {

			const d = Math.hypot( h.x - c.x, h.z - c.z );
			if ( d < best ) { best = d; tx = h.x; tz = h.z; }

		}
		const dx = c.x - tx, dz = c.z - tz, l = Math.hypot( dx, dz ) || 1;
		const to = nav.nav.nearest( c.x + dx / l * FLEE, c.z + dz / l * FLEE );
		const way = to && this.wayTo( S, to.x, to.z );
		if ( way ) this.setWay( S, way, 'stay', FLEE_PACE );

	}

	// a pack at its way's end: its leader along the way to within a length of the end, or within two
	// lengths of the end's point (a lane beside the way, or an end the leader rounds without reaching
	// it along the way)
	private arrived( S: Run ): boolean {

		const st = S.g.pack!.state, L = S.g.members[ 0 ].scale, q = this.at;
		if ( st[ 8 ] >= S.way!.length - L ) return true;
		S.way!.at( S.way!.length, q );
		return Math.hypot( st[ 0 ] - q.x, st[ 2 ] - q.z ) < Math.max( 2, 2 * L );

	}

	// how near a hunt on the group is (0 none .. 1 a strike upon it), for its fear: a predator that
	// hunts it frightens it as it closes in (a predator merely passing is the fish's own flight's,
	// Schools.ts), and its strike most
	private threatTo( S: Run ): number {

		let fear = 0;
		const c = this.centre( S, this.c0 );
		for ( const P of this.runs ) {

			if ( P.hunt?.prey !== S ) continue;
			const p = this.centre( P, this.c1 ), d = Math.hypot( p.x - c.x, p.z - c.z );
			fear = Math.max( fear, ( P.hunt.phase === 'strike' ? 1 : HUNTED ) * ( 1 - smooth( 4, PERCEIVE, d ) ) );

		}
		return fear;

	}

	// the period it is in by the sun's elevation (the census's: the night from the dusk's end, DUSK,
	// the twilight under 12 degrees)
	private period(): 'day' | 'twilight' | 'night' {

		return this.elevation <= DUSK[ 1 ] ? 'night' : this.elevation < 12 ? 'twilight' : 'day';

	}

	/** What each stepped group's mind did since its run started (the census, tools/island/
	 * verify-sea-life.mjs `--ecology`): its kind, its activity, the seconds it spent at each, its
	 * strikes and catches by the time of day, and its longest stretches starving and awake (s). */
	minds(): { name: string; layer: Layer; activity: Activity; spent: Record<Activity, number>; strikes: Record<string, number>; catches: Record<string, number>; mostStarving: number; mostAwake: number; hunger: number }[] {

		return this.runs.map( ( S ) => ( {
			name: S.g.kind.name, layer: S.g.kind.layer, activity: S.mind.activity, spent: { ...S.mind.spent },
			strikes: { ...this.strikesOf( S ).strikes }, catches: { ...this.strikesOf( S ).catches },
			mostStarving: S.mind.mostStarving, mostAwake: S.mind.mostAwake, hunger: S.mind.hunger,
		} ) );

	}

	/** Every stepped group's mind and where it sends the body, as numbers (the headless check's
	 * bitwise comparisons): its activity, needs, rest, hiding and grazing shares, its mode, its place
	 * along its path, its hunt's phase and when it may hunt again. */
	mindState(): Float64Array {

		const out = new Float64Array( this.runs.length * 11 );
		this.runs.forEach( ( S, j ) => {

			const M = S.mind;
			out.set( [ ACTIVITIES.indexOf( M.activity ), M.hunger, M.fear, M.breath, M.rest, S.hide, S.graze, [ 'route', 'way', 'stay' ].indexOf( S.mode ), S.s, S.hunt ? ( S.hunt.phase === 'strike' ? 2 : 1 ) : 0, S.cool ], j * 11 );

		} );
		return out;

	}

	/** Each stepped group's centre ( x, z ), activity and mode (the headless check's sampling). */
	groupStates(): { name: string; x: number; z: number; activity: Activity; mode: 'route' | 'way' | 'stay'; rest: number }[] {

		return this.runs.map( ( S ) => {

			const c = this.centre( S, this.c0 );
			return { name: S.g.kind.name, x: c.x, z: c.z, activity: S.mind.activity, mode: S.mode, rest: this.restOf( S.g ) };

		} );

	}

	// each run's strikes and catches by the time of day
	private readonly tallies = new Map<Run, { strikes: Record<string, number>; catches: Record<string, number> }>();
	private strikesOf( S: Run ): { strikes: Record<string, number>; catches: Record<string, number> } {

		let T = this.tallies.get( S );
		if ( ! T ) this.tallies.set( S, T = { strikes: { day: 0, twilight: 0, night: 0 }, catches: { day: 0, twilight: 0, night: 0 } } );
		return T;

	}

	// a mind's thought, on its step of THINK (the header): its needs carried on, its activity chosen,
	// and its body sent where that activity takes it
	private think( S: Run, t: number ): void {

		const M = S.mind, W = M.ways, g = S.g, dt = THINK * SIM_STEP;
		// (a kind whose food comes to it feeds as it roams)
		const feeding = M.activity === 'feed' && ( S.mode !== 'way' || ( S.roaming && W.inPlace === true ) );
		M.live( dt, feeding, this.threatTo( S ), g.kind.school?.calm ?? 3 );
		// (a breather's breath runs out over its period, three times slower asleep)
		if ( g.kind.breathe && M.activity !== 'breathe' ) M.breath += dt / g.members[ 0 ].period * ( M.activity === 'rest' ? 0.35 : 1 );
		if ( M.activity === 'hunt' && S.hunt?.phase === 'strike' ) return;
		M.think( t, restDrive( W, this.elevation, M.offset ), huntClock( this.elevation ) );
		if ( M.activity !== 'hunt' && S.hunt ) S.hunt = null;
		switch ( M.activity ) {

			case 'feed': this.goFeed( S, t ); break;
			case 'flee': this.goFlee( S ); break;
			case 'hunt': this.huntThink( S, t ); break;
			case 'rest': this.goRest( S, t ); break;
			// (into its reef where it is)
			case 'hide': this.settle( S ); break;
			default: this.goCruise( S, t );

		}

	}

	// a predator's hunt at a thought: searching as it roams for prey it perceives (within PERCEIVE of
	// its leader, drawn and out of its reef), then approaching it by a way found again each thought;
	// a hunt that loses its prey or takes longer than APPROACH_MOST ends, and the search goes on
	private huntThink( S: Run, t: number ): void {

		if ( t < S.cool ) { S.hunt = null; this.goCruise( S, t ); return; }
		const lead = this.centre( S, this.c1 ), K = S.g.kind;
		if ( S.hunt ) {

			const P = S.hunt.prey, c = this.centre( P, this.c0 );
			if ( t - S.hunt.since > APPROACH_MOST || this.sheltered( P.g ) >= 0.5 ||Math.hypot( c.x - lead.x, c.z - lead.z ) > PERCEIVE * 1.5 ) {

				S.hunt = null; S.cool = t + MISS_REST / 3;
				this.goCruise( S, t );
				return;

			}
			const way = this.wayTo( S, c.x, c.z );
			if ( way ) this.setWay( S, way, 'stay', APPROACH_PACE );
			return;

		}
		let prey: Run | null = null, best = PERCEIVE;
		for ( const P of this.runs ) {

			if ( ! K.prey!.includes( P.g.kind.name ) || this.sheltered( P.g ) >= 0.5 ) continue;
			const c = this.centre( P, this.c0 ), d = Math.hypot( c.x - lead.x, c.z - lead.z );
			if ( d < best ) { best = d; prey = P; }

		}
		if ( ! prey ) { this.goCruise( S, t ); return; }
		const c = this.centre( prey, this.c0 ), way = this.wayTo( S, c.x, c.z );
		if ( ! way ) { this.goCruise( S, t ); return; }
		S.hunt = { prey, phase: 'approach', since: t, until: 0 };
		this.setWay( S, way, 'stay', APPROACH_PACE );

	}

	// a predator's step on a hunt: the strike begun once a prey fish is within STRIKE_REACH of its
	// snout, then resolved: a prey within CATCH of the snout is caught (the predator sated: its hunger
	// gone, no hunt for SATED_REST), else at the strike's end a miss (none for MISS_REST)
	private huntStep( S: Run, t: number ): void {

		const H = S.hunt!, P = H.prey, st = S.sim.state, L = S.g.members[ 0 ].scale;
		const vx = st[ 3 ], vz = st[ 5 ], v = Math.hypot( vx, vz ) || 1;
		const sx = st[ 0 ] + vx / v * 0.45 * L, sy = st[ 1 ], sz = st[ 2 ] + vz / v * 0.45 * L;
		const ps = P.sim.state, n = P.g.members.length;
		let near = - 1, nd = Infinity;
		for ( let i = 0; i < n; i ++ ) {

			const o = i * STRIDE, d = Math.hypot( ps[ o ] - sx, ps[ o + 1 ] - sy, ps[ o + 2 ] - sz );
			if ( d < nd ) { nd = d; near = i; }

		}
		const T = this.strikesOf( S ), when = this.period();
		if ( H.phase === 'approach' ) {

			if ( nd > STRIKE_REACH || near < 0 ) return;
			// the strike: straight through where the fish will be in a moment, and on past it
			const o = near * STRIDE, ax = ps[ o ] + ps[ o + 3 ] * 0.3, az = ps[ o + 2 ] + ps[ o + 5 ] * 0.3, ay = ps[ o + 1 ];
			const dx = ax - st[ 0 ], dz = az - st[ 2 ], l = Math.hypot( dx, dz ) || 1, nav = this.navOf( S );
			// (the line kept in its water: cut where it leaves its lattice's open water)
			let len = l + STRIKE_PAST;
			if ( nav ) for ( let d = 0.5; d <= len; d += 0.5 ) if ( ! nav.nav.open( st[ 0 ] + dx / l * d, st[ 2 ] + dz / l * d ) ) { len = Math.max( 1, d - 0.5 ); break; }
			const pts: { x: number; y: number; z: number }[] = [];
			for ( let k = 0; k <= Math.ceil( len / 0.5 ); k ++ ) {

				const f = Math.min( len, k * 0.5 ) / l;
				pts.push( { x: st[ 0 ] + dx * f, y: st[ 1 ] + ( ay - st[ 1 ] ) * Math.min( 1, f ), z: st[ 2 ] + dz * f } );

			}
			const line = new SwimPath( pts, true, false );
			S.g.pack!.follow( line, nav ? { room: nav.nav.room, need: nav.nav.need } : S.lanes! );
			S.mode = 'way'; S.way = line; S.after = 'route'; S.pace = STRIKE_PACE; S.roaming = false;
			H.phase = 'strike'; H.until = t + STRIKE_TIME;
			T.strikes[ when ] ++;
			S.mind.strikes ++;
			return;

		}
		if ( nd <= CATCH * ( 0.5 + 0.5 * huntClock( this.elevation ) ) ) {

			T.catches[ when ] ++;
			S.mind.catches ++;
			S.mind.hunger = 0;
			S.hunt = null; S.cool = t + SATED_REST;
			S.mind.set( 'cruise', t );
			S.mode = 'stay';
			this.goCruise( S, t );
			return;

		}
		if ( t >= H.until ) {

			S.hunt = null; S.cool = t + MISS_REST / huntClock( this.elevation );
			S.mode = 'stay';
			this.goCruise( S, t );

		}

	}

	/** Takes the stepped groups to scene time `time`: the steps it crosses on each one's grid of steps
	 * (none paused), taken in the order of their times on the clock (whatever the frames, a school
	 * stepping at a time reads the large swimmers stepped to it), or a fresh start WARMUP steps back
	 * and the steps from there, after a reset, a clock set back or one moved on more than CATCHUP
	 * steps. `night`, the night's share to read the night's places by (the kinds moved by the clock);
	 * `elevation`, the sun's (degrees), which the minds read the time of day by (none: one that gives
	 * that night's share). */
	advance( time: number, night = this.night, elevation?: number ): void {

		this.night = night;
		this.elevation = elevation ?? ( night >= 1 ? - 10 : night <= 0 ? 30 : DUSK[ 0 ] + ( DUSK[ 1 ] - DUSK[ 0 ] ) * night );
		if ( this.runs.length === 0 ) return;
		const N = Math.floor( time * RATE );
		if ( this.restartDue || N < this.stepNumber || N - this.stepNumber > CATCHUP ) {

			this.restart( time );
			this.restartDue = false;

		}
		this.stepNumber = N;
		const last = this.last;
		this.runs.forEach( ( S, j ) => {

			const u = time * RATE - S.offset, k = Math.floor( u );
			S.between = u - k;
			last[ j ] = k;

		} );
		// the run whose next step comes first, until each has taken its last (the offsets differ, so
		// no two steps fall at one time)
		for ( ;; ) {

			let first = - 1, when = Infinity;
			for ( let j = 0; j < this.runs.length; j ++ ) {

				const S = this.runs[ j ];
				if ( S.sim.stepNumber >= last[ j ] ) continue;
				const at = S.sim.stepNumber + 1 + S.offset;
				if ( at < when ) { when = at; first = j; }

			}
			if ( first < 0 ) break;
			this.step( this.runs[ first ] );

		}

	}

	// each run's last step at the advance's time
	private readonly last: number[] = [];

	// starts every stepped group WARMUP steps before its grid's last step at scene time `time`: each
	// member where its formation puts it at that step's time, with that motion's velocity (a finite
	// difference of the same function) and its stroke's phase (a large swimmer at its place along its
	// route)
	private restart( time: number ): void {

		const p0 = this.p0, p1 = this.p1;
		this.tallies.clear();
		for ( const S of this.runs ) {

			const g = S.g, k = Math.floor( time * RATE - S.offset ) - WARMUP, t = ( k + S.offset ) * SIM_STEP;
			// the mind where the clock puts it, on its route (a breather's breath where its period puts it)
			const M = S.mind;
			M.start( t, this.elevation );
			if ( g.kind.breathe ) {

				const m = g.members[ 0 ], B = g.kind.breathe, tau = ( ( ( t + m.offset ) % m.period ) + m.period ) % m.period - ( m.period - B.window );
				M.breath = tau > 0 ? 0 : ( ( ( t + m.offset ) % m.period ) + m.period ) % m.period / ( m.period - B.window );
				if ( tau > 0 ) M.set( 'breathe', t - tau );

			}
			S.mode = 'route'; S.way = null; S.stay = null; S.hunt = null; S.cool = 0; S.draws = 0; S.loop = null; S.roaming = false; S.until = 0;
			S.hide = 0; S.graze = M.activity === 'feed' ? 1 : 0; S.pace = 1;
			S.s = g.s0 + drift( g ) * t;
			if ( g.pack ) g.pack.follow( g.path, S.lanes! );
			// (a school that strings out starts with each fish at its place along its run of the route,
			// Schools.ts `SchoolFish.slot`)
			const half = g.school ? g.radius * ( g.kind.school!.stretch - 1 ) : 0, most = Math.max( 1e-6, ...g.members.map( ( m ) => Math.abs( m.a ) ) );
			const members = half === 0 ? g.members : g.members.map( ( m ) => ( { ...m, a: m.a + m.a / most * half } ) );
			let along = 0;
			const place = ( i: number, out: FishState ) => {

				this.where( g, members[ i ], t, p0 );
				along = this.along;
				if ( g.pack ) {

					// (a large swimmer: in the lane its water allows, along its route at its cruise; its
					// formation's wander along the route can outrun a slow kind's drift, and would start it
					// facing back)
					const q = this.at, room = Math.max( 0, g.pack.lanes.room.at( q.x, q.z ) - g.pack.lanes.need );
					const across = ( p0.x - q.x ) * - q.hz + ( p0.z - q.z ) * q.hx, held = Math.max( - room, Math.min( room, across ) ) - across;
					const cruise = drift( g ) / ( g.kind.probe?.move ?? 1 );
					out.x = p0.x - q.hz * held; out.y = p0.y; out.z = p0.z + q.hx * held;
					out.vx = q.hx * cruise; out.vy = 0; out.vz = q.hz * cruise;
					return;

				}
				this.where( g, members[ i ], t - STEP, p1 );
				out.x = p0.x; out.y = p0.y; out.z = p0.z;
				out.vx = ( p0.x - p1.x ) / STEP; out.vy = ( p0.y - p1.y ) / STEP; out.vz = ( p0.z - p1.z ) / STEP;

			};
			const phase = ( i: number ) => members[ i ].phase + TAU * members[ i ].freq * t;
			if ( g.school ) g.school.start( k, place, phase );
			else g.pack!.start( k, place, () => along, phase );

		}

	}

	// one step of a stepped group: a pack's at its step's time, a school's toward its target and away
	// from the threats at that time
	private step( S: Run ): void {

		const t = ( S.sim.stepNumber + 1 + S.offset ) * SIM_STEP, M = S.mind;
		// the mind: its thought on its own step of THINK; its rest, hiding and grazing eased each step
		// (the rest taken as it roams or on its route, or at the night's place a way took it to:
		// `goRest`; left wherever it is)
		if ( ( S.sim.stepNumber + 1 ) % THINK === S.index % THINK ) this.think( S, t );
		if ( S.mode === 'route' || S.roaming || ( S.mode === 'stay' && S.purpose === 'rest' ) || M.activity !== 'rest' ) M.ease( SIM_STEP );
		S.hide += Math.max( - SIM_STEP / HIDE_EASE, Math.min( SIM_STEP / HIDE_EASE, ( M.activity === 'hide' ? 1 : 0 ) - S.hide ) );
		S.graze += Math.max( - SIM_STEP / GRAZE_EASE, Math.min( SIM_STEP / GRAZE_EASE, ( M.activity === 'feed' && ( S.mode === 'stay' || S.mode === 'route' || S.roaming ) ? 1 : 0 ) - S.graze ) );
		// a breath taken: back to what its needs choose
		if ( M.activity === 'breathe' && t - M.since >= S.g.kind.breathe!.window ) {

			M.breath = 0;
			M.set( choose( M, restDrive( M.ways, this.elevation, M.offset ), huntClock( this.elevation ), null ), t );

		}
		if ( S.g.pack ) {

			if ( S.hunt ) this.huntStep( S, t );
			// (the way's end reached: it stays there (a roaming pack whose while is short goes straight on),
			// or roams on; a way its leader gains no GAIN along for PACK_STALL seconds is given up, or one
			// pressed to its water's edge stayed there)
			if ( S.mode === 'way' ) {

				const left = S.way!.length - S.g.pack.state[ 8 ]; if ( left < S.nearest - GAIN ) { S.nearest = left; S.nearer = S.sim.stepNumber; }
				if ( this.arrived( S ) ) {

					if ( S.after === 'stay' ) { if ( ! S.roaming || ! this.reached( S, t ) ) this.setStay( S ); } else if ( ! this.roam( S ) ) this.rejoin( S );

				} else if ( ( S.sim.stepNumber - S.nearer ) * SIM_STEP >= PACK_STALL && ! this.roam( S ) ) this.rejoin( S );

			}
			S.g.pack.step( t, S.water, S.rhythm );
			return;

		}
		// the threats: a stepped one where its last step put it, carried on to the time; another
		// where its route puts it
		let next = 0;
		for ( const g of this.threatGroups ) for ( let i = 0; i < g.members.length; i ++ ) {

			const h = this.threats[ next ++ ], m = g.members[ i ], R = g.pack && this.runOf.get( g );
			if ( R ) {

				const s = R.sim.sample( i, 1, this.sample ), ahead = t - ( R.sim.stepNumber + R.offset ) * SIM_STEP;
				const v = Math.hypot( s.vx, s.vz ) || 1;
				this.p0.x = s.x + s.vx * ahead; this.p0.y = s.y + s.vy * ahead; this.p0.z = s.z + s.vz * ahead;
				this.hx = s.vx / v; this.hz = s.vz / v;

			} else this.where( g, m, t, this.p0 );
			const lead = THREAT_LEAD * m.scale;
			h.hx = this.hx; h.hz = this.hz;
			h.x = this.p0.x + h.hx * lead; h.y = this.p0.y; h.z = this.p0.z + h.hz * lead;
			// (a striking predator is felt farther off)
			h.reach = g.kind.threat! * ( R && R.hunt?.phase === 'strike' ? STRIKE_FRIGHT : 1 );

		}
		const g = S.g, target = S.target!, K = g.kind, T = K.school!, H = this.habitat, q = this.at;
		// the target where the mind sends the school: along its route at the group's drift, along a way
		// at its speed times the way's pace (held at its end until the school is there), or milling
		// round the place it stays at
		let path = g.path, pace = 1;
		// (slowed at rest, as its fish are)
		if ( S.mode === 'route' ) S.s += drift( g ) * SIM_STEP * ( 1 - ( 1 - REST_PACE ) * M.rest );
		else if ( S.mode === 'way' ) {

			path = S.way!;
			pace = S.pace;
			S.s = Math.min( path.length, S.s + g.speed * pace * SIM_STEP );
			if ( S.s >= path.length ) {

				// (there once its centre is near the end, or as near as its water lets it: no nearer by
				// GAIN for STALL seconds)
				const c = this.centre( S, this.c1 );
				path.at( path.length, q );
				const d = Math.hypot( c.x - q.x, c.z - q.z );
				if ( d < S.nearest - GAIN ) { S.nearest = d; S.nearer = S.sim.stepNumber; }
				if ( d < g.radius * 2 + 3 || ( S.sim.stepNumber - S.nearer ) * SIM_STEP >= STALL ) {

					if ( S.after === 'stay' ) { S.mode = 'stay'; if ( S.roaming ) this.reached( S, t ); } else this.setRoute( S );
					if ( ( S.mode as string ) === 'route' ) path = g.path;

				}

			}

		}
		if ( S.mode === 'stay' ) {

			const r = Math.max( 1.5, g.radius * 0.8 ), w = 0.5 * g.speed / r, a = w * t + S.index;
			q.x = S.stay!.x + r * Math.cos( a ); q.z = S.stay!.z + r * Math.sin( a );
			q.hx = - Math.sin( a ); q.hz = Math.cos( a ); q.curve = 1 / r;
			q.y = K.course ? K.course.height( H )( q.x, q.z, () => 0.5 ) : H.floor( q.x, q.z ) + 1;
			pace = 0.6;

		} else path.at( S.s, q );
		const floor = H.floor( q.x, q.z ) + K.clear;
		target.x = q.x; target.z = q.z; target.hx = q.hx; target.hz = q.hz;
		target.y = Math.min( K.ceiling, Math.max( floor, q.y ) );
		// (a kind that lies higher by night: its target too)
		if ( K.nightDepth ) target.y = Math.min( K.ceiling, target.y + K.nightDepth * this.night );
		const n = this.restOf( g );
		target.spread = this.spread( K, this.night );
		target.radius = g.radius;
		target.pace = pace;
		// (a kind that strings out: the run of its route or way, the radius times the stretch less one
		// either way of the point; none about a place)
		target.half = S.mode === 'stay' ? 0 : g.radius * ( T.stretch - 1 );
		if ( target.half > 0 ) for ( let j = 0; j < LINE; j ++ ) {

			const p = path.at( S.s + ( 2 * j / ( LINE - 1 ) - 1 ) * target.half, this.station );
			target.lx[ j ] = p.x; target.lz[ j ] = p.z;

		} else for ( let j = 0; j < LINE; j ++ ) { target.lx[ j ] = q.x; target.lz[ j ] = q.z; }
		if ( n > 0 && ( K.night === 'shelter' || S.hide > 0 ) && target.refuge ) {

			// into the reef (its refuge, by night or hidden), drawn in by its share there, slowed once its
			// fish are in (one slowed on its way to a refuge off its route fell behind its target)
			target.x += ( target.rx - target.x ) * n; target.y += ( target.ry - target.y ) * n; target.z += ( target.rz - target.z ) * n;
			target.radius = g.radius * ( 1 - 0.7 * n );
			const c = this.centre( S, this.c1 ), away = Math.hypot( c.x - target.rx, c.z - target.rz );
			target.pace = pace * ( 1 - 0.8 * n * ( 1 - smooth( g.radius, 3 * g.radius + 2, away ) ) );
			// (the run drawn in to the refuge with it)
			for ( let j = 0; j < LINE; j ++ ) {

				target.lx[ j ] += ( target.rx - target.lx[ j ] ) * n; target.lz[ j ] += ( target.rz - target.lz[ j ] ) * n;

			}
			target.half *= 1 - n;

		} else if ( n > 0 ) {

			// at rest: a slow, loose swim, never a stop (its fish keep their least speed: Schools.ts
			// SWIM_LEAST). A kind that rests low over the floor (`rest`; one that shelters, where it
			// has no refuge) circles slowly round its route's start, its target eased there by its rest's
			// share; another goes on along its way, slowed (its target's drift above)
			if ( K.night === 'rest' || K.night === 'shelter' ) {

				const st = g.path.at( g.s0, this.station ), r = Math.max( MILL_LEAST, g.radius );
				const a = REST_PACE * g.speed / r * t + S.index, ca = Math.cos( a ), sa = Math.sin( a );
				const sx = st.x + r * ca, sz = st.z + r * sa, sy = H.floor( sx, sz ) + K.clear;
				target.x += ( sx - target.x ) * n; target.y += ( sy - target.y ) * n; target.z += ( sz - target.z ) * n;
				const hx = target.hx + ( - sa - target.hx ) * n, hz = target.hz + ( ca - target.hz ) * n, hl = Math.hypot( hx, hz ) || 1;
				target.hx = hx / hl; target.hz = hz / hl;
				for ( let j = 0; j < LINE; j ++ ) {

					target.lx[ j ] += ( sx - target.lx[ j ] ) * n; target.lz[ j ] += ( sz - target.lz[ j ] ) * n;

				}
				target.half *= 1 - n;

			}
			target.radius = g.radius * ( 1 + ( REST_LOOSE - 1 ) * n );
			target.pace = pace * ( 1 - ( 1 - REST_PACE ) * n );

		}
		// (only the threats that can reach the school)
		this.near.length = 0;
		const far = ( target.radius * target.spread + target.half ) * 3 + SCATTER;
		S.closest = Infinity;
		for ( const h of this.threats ) {

			const d = Math.hypot( h.x - target.x, h.z - target.z );
			S.closest = Math.min( S.closest, d );
			if ( d < far + h.reach * T.wary ) this.near.push( h );

		}
		g.school!.step( target, this.near, S.water );

	}

	/** Where each kind swims at scene time `time` (the diagnostics' map): every member's ( x, z ); a
	 * school's as its simulation last drew it. */
	places( time: number ): Record<string, number[]> {

		const out: Record<string, number[]> = {};
		const s = this.sample;
		for ( const g of this.groups ) {

			const list = out[ g.kind.name ] ??= [];
			for ( let i = 0; i < g.members.length; i ++ ) {

				const R = this.runOf.get( g );
				if ( R ) {

					R.sim.sample( i, R.between, s );
					list.push( s.x, s.z );

				} else {

					this.where( g, g.members[ i ], time, this.p0 );
					list.push( this.p0.x, this.p0.z );

				}

			}

		}
		return out;

	}

	/** Each group at scene time `time` (the census, tools/island/verify-sea-life.mjs `--ecology`): its
	 * kind's name, layer and prey, whether it is drawn (a group in its reef by night is not) and its
	 * members' ( x, z ), as `places` gives them. */
	groupPlaces( time: number ): { name: string; layer: Layer; prey: readonly string[]; drawn: boolean; xz: number[] }[] {

		const s = this.sample;
		return this.groups.map( ( g ) => {

			const xz: number[] = [], R = this.runOf.get( g );
			for ( let i = 0; i < g.members.length; i ++ ) {

				if ( R ) {

					R.sim.sample( i, R.between, s );
					xz.push( s.x, s.z );

				} else {

					this.where( g, g.members[ i ], time, this.p0 );
					xz.push( this.p0.x, this.p0.z );

				}

			}
			return { name: g.kind.name, layer: g.kind.layer, prey: g.kind.prey ?? [], drawn: this.drawn( g ), xz };

		} );

	}

	/** Each kind's name, layer and water (its course's; none for a kind without one), for the census. */
	kindWaters(): { name: string; layer: Layer; water: Fits | null }[] {

		return this.kinds.map( ( K ) => ( { name: K.name, layer: K.layer, water: K.course ? courseWater( this.habitat, K ) : null } ) );

	}

	/** How many of each kind swim (the diagnostics). */
	counts(): Record<string, number> {

		return this.groups.reduce( ( out, g ) => ( out[ g.kind.name ] = ( out[ g.kind.name ] ?? 0 ) + g.members.length, out ), {} as Record<string, number> );

	}

	/** The schools (the headless check): each its kind's name, its fish's last step (Schools.ts
	 * `state`, STRIDE numbers a fish), its target, its fish's lengths, its kind's gap over the floor,
	 * highest swim, zones' radii (body lengths) and stretch, and the nearest threat to its target (m,
	 * level); with a course (`courseRoute`), its course's (`course`, as `packStates` gives it). */
	schoolStates(): { name: string; state: Float64Array; stride: number; target: SchoolTarget; scales: number[]; clear: number; ceiling: number; zones: readonly number[]; stretch: number; closest: number; course?: Course }[] {

		return this.runs.filter( ( S ) => S.g.school ).map( ( { g, target, closest } ) => ( { name: g.kind.name, state: g.school!.state, stride: STRIDE, target: target!, scales: g.members.map( ( m ) => m.scale ), clear: g.kind.clear, ceiling: g.kind.ceiling, zones: g.kind.school!.zones, stretch: g.kind.school!.stretch, closest, course: this.course( g ) } ) );

	}

	/** The large swimmers' groups (the headless check): each its kind's name, its members' last step
	 * (Pack.ts `state`, STRIDE numbers a member), their lengths, its kind's gap over the floor and
	 * highest swim, whether it shelters in a reef by night (out of its water there) and its course:
	 * its water (`water( x, z )`), the clearance it keeps from the water's edge (m), the least radius
	 * its bends must keep (m) and its route. */
	packStates(): ( { name: string; state: Float64Array; stride: number; scales: number[]; clear: number; ceiling: number; shelters: boolean; hiding: boolean } & Course )[] {

		return this.runs.filter( ( S ) => S.g.pack ).map( ( { g, hide } ) => ( { name: g.kind.name, state: g.pack!.state, stride: STRIDE, scales: g.members.map( ( m ) => m.scale ), clear: g.kind.clear, ceiling: g.kind.ceiling, shelters: g.kind.night === 'shelter', hiding: hide > 0, ...this.course( g )! } ) );

	}

	private course( g: Group ): Course | undefined {

		return g.kind.course && { water: courseWater( this.habitat, g.kind ), need: g.need!, least: g.least!, path: g.path };

	}

	protected readonly p0 = { x: 0, y: 0, z: 0 };
	protected readonly p1 = { x: 0, y: 0, z: 0 };
	protected readonly sample: FishState = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, phase: 0, curve: 0, alarm: 0 };

	// a dispersing school's spread at its rest's share `n` (1 by day)
	protected spread( K: Kind, n: number ): number {

		return K.night === 'disperse' ? 1 + ( DISPERSE - 1 ) * n : 1;

	}

	// the member's place at time t on its route, in its formation, into `out` (a routed kind's place,
	// and a stepped group's start); leaves the route's point in `at` and its heading in `hx`, `hz`
	protected where( g: Group, m: Member, t: number, out: { x: number; y: number; z: number } ): void {

		const K = g.kind, H = this.habitat, q = this.at, n = this.restOf( g ), k = this.spread( K, this.night );
		const w = m.wf * t;
		// how far along its route: the group's speed times the time, or a forager's stops and goes
		// (the same distance each period, covered in its first `move` share)
		let go = drift( g ) * t;
		if ( K.probe ) {

			const period = K.probe.every ?? m.period, f = ( t + m.offset ) / period;
			go = g.speed * period * ( Math.floor( f ) + smooth( 0, K.probe.move, f - Math.floor( f ) ) );

		}
		this.along = g.s0 + go + m.a * k + m.wa * k * Math.sin( w + m.pa );
		g.path.at( this.along, q );
		const b = m.b * k + m.wb * k * Math.sin( w * 0.83 + m.pb );
		let x = q.x - q.hz * b, z = q.z + q.hx * b;
		let y = q.y + m.c * k + m.wc * k * Math.sin( w * 1.27 + m.pc );
		// kept clear of the floor (a soft floor: it eases up over a rise) and under the surface
		const floor = H.floor( x, z ) + K.clear, d = y - floor, soft = 0.3;
		y = floor + ( d > soft * 6 ? d : soft * Math.log1p( Math.exp( d / soft ) ) );
		// (a kind moved by the clock alone lies higher or deeper by night)
		if ( K.nightDepth ) y += K.nightDepth * this.night;
		y = Math.min( y, K.ceiling );
		if ( K.breathe ) y = Math.max( this.breathed( K, m, t, y ), floor );
		this.hx = q.hx; this.hz = q.hz;
		if ( n > 0 && ( K.night === 'shelter' || K.night === 'rest' ) ) {

			// by night: in its refuge in the reef (its place in the formation drawn in), or low over
			// the floor at its place on the route, with that place's heading; eased there by the
			// night's share (a stepped run's start: its run swims on from there)
			let sx: number, sy: number, sz: number;
			const refuge = g.refuge;
			if ( K.night === 'shelter' && refuge ) {

				sx = refuge.x + m.a * 0.2; sz = refuge.z + m.b * 0.2; sy = refuge.y + m.c * 0.2;

			} else {

				const st = g.path.at( g.s0 + m.a, this.station );
				sx = st.x - st.hz * m.b; sz = st.z + st.hx * m.b; sy = H.floor( sx, sz ) + K.clear * 0.5;
				this.hx += ( st.hx - this.hx ) * n; this.hz += ( st.hz - this.hz ) * n;

			}
			x += ( sx - x ) * n; y += ( sy - y ) * n; z += ( sz - z ) * n;
			q.curve *= 1 - n;

		}
		out.x = x; out.y = y; out.z = z;

	}

	// a forager's share of its stop with its head down, at time t (0 while it swims on, and while a
	// breather is rising)
	protected probing( K: Kind, m: Member, t: number ): number {

		if ( ! K.probe ) return 0;
		const f = ( t + m.offset ) / ( K.probe.every ?? m.period ), u = f - Math.floor( f );
		return smooth( K.probe.move, K.probe.move + 0.08, u ) * ( 1 - smooth( 0.92, 1, u ) ) * ( 1 - this.breathing( K, m, t ) );

	}

	// a breather's share of its rise at time t (0 .. 1), and the height it wants for the route's `y`
	protected breathing( K: Kind, m: Member, t: number ): number {

		return K.breathe ? breath( t, m.period, m.offset, K.breathe.window, K.breathe.rise ) : 0;

	}

	protected breathed( K: Kind, m: Member, t: number, y: number ): number {

		return y + ( - K.breathe!.depth * m.scale - y ) * this.breathing( K, m, t );

	}

	// a large swimmer's rhythm (Pack.ts): its breath's height and, by night, a rest's on the floor;
	// its pace, stopped to graze and slowed by night; by night in a reef kind's refuge
	// (its mind's: the rest's share for the night's, a breath when it chooses one, grazing while it
	// feeds, a hunt's pace and a strike's burst)
	private rhythm( S: Run ): PackRhythm {

		const g = S.g, K = g.kind, H = this.habitat, ms = g.members, refuge = g.refuge, M = S.mind;
		return {
			height: ( i, y, t, x, z ) => {

				// (a breath's rise: its share of the window since it began, as the clock's breath eased)
				const f = K.breathe && M.activity === 'breathe' ? ( t - M.since ) / K.breathe.window : - 1;
				const up = f >= 0 ? smooth( 0, K.breathe!.rise, f ) * ( 1 - smooth( 1 - K.breathe!.rise, 1, f ) ) : 0;
				const h = K.breathe ? y + ( - K.breathe.depth * ms[ i ].scale - y ) * up : y;
				return K.night === 'rest' ? h + ( H.floor( x, z ) + 0.5 * K.clear - h ) * M.rest * ( 1 - up ) : h;

			},
			pace: ( i, t ) => {

				const rest = this.restOf( g ), up = K.breathe && M.activity === 'breathe' ? 1 : 0;
				const own = ( 1 - this.probing( K, ms[ i ], t ) * S.graze * ( 1 - up ) ) * ( K.night === 'rest' ? Math.max( up, 1 - rest ) : K.night === 'shelter' ? 1 - 0.8 * rest : 1 );
				return own * ( S.mode === 'way' ? S.pace : 1 );

			},
			place: ( i, _t, out ) => {

				const n = this.restOf( g );
				if ( K.night !== 'shelter' || ! refuge || n <= 0 ) return 0;
				const m = ms[ i ];
				out.x = refuge.x + m.a * 0.2; out.y = refuge.y + m.c * 0.2; out.z = refuge.z + m.b * 0.2;
				return n;

			},
			urge: () => S.hunt?.phase === 'strike' ? STRIKE_URGE : 1,
		};

	}

}

// each kind's paint (SwimmerMaterial.ts), by its name in SeaLifeMotion.ts's kinds
const paints = (): Record<KindName, Painter> => ( {
	'mullet': fishSkin( SP.MULLET_SKIN ),
	'silversides': fishSkin( SP.SILVERSIDE_SKIN ),
	'green turtles': turtleSkin( SP.TURTLE_SKIN ),
	'eagle rays': raySkin( SP.EAGLE_RAY_SKIN ),
	'blacktip sharks': fishSkin( SP.BLACKTIP_SKIN ),
	'giant trevally': fishSkin( SP.GIANT_TREVALLY_SKIN ),
	'whale shark': fishSkin( SP.WHALE_SHARK_SKIN ),
	'moon jellies': jellySkin( SP.JELLY_SKIN ),
	'green chromis': fishSkin( SP.CHROMIS_SKIN ),
	'parrotfish': fishSkin( SP.PARROTFISH_SKIN ),
	'fusiliers': fishSkin( SP.FUSILIER_SKIN ),
} );

/** The sea's creatures drawn: a mesh a kind, posed each frame (`update`), and the moon jellies'
 * lights. */
export class SeaLife extends SeaLifeMotion {

	readonly group = new THREE.Group();
	private readonly meshes: Swimmers[];
	private readonly pose: Pose = { x: 0, y: 0, z: 0, scale: 1, qx: 0, qy: 0, qz: 0, qw: 1, phase: 0, amp: 0, bend: 0, fold: 0, px: 0, py: 0, pz: 0, pphase: 0 };

	private readonly shared: Shared;
	// the lamps' scale: 2 to minus the exposure's night lift (stops), as the island's other lights
	private readonly lamp: number;

	/** `nightMeterLift`: the stops the metered exposure rises by from the twilight to a clear night
	 * (look/ExposureLook.ts), which the moon jellies' light is scaled by, as the yunpeng's is; `share`,
	 * the share of SWIMMER_BUDGET laid out (the tier's `seaLife`). */
	constructor( habitat: SeaHabitat, shared: Shared, waveMaps: WaveMaps, time: number, nightMeterLift: number, share = 1 ) {

		super( habitat, share );
		this.group.name = 'sea life';
		this.shared = shared;
		this.lamp = 2 ** - nightMeterLift;
		// (each kind's mesh holds its groups' most members, whatever the share: a share changed on a
		// running page lays the same groups out with other counts)
		this.meshes = this.kinds.map( ( K ) => {

			const material = makeSwimmerMaterial( { name: K.name, motion: K.motion, paint: K.paint, anatomy: K.anatomy, stroke: K.stroke, shared, waveMaps } );
			const s = new Swimmers( K.name, K.geometry(), material, Math.max( 1, this.groups.reduce( ( n, g ) => n + ( g.kind === K ? Math.max( g.members.length, Math.round( K.members[ 1 ] + 0.49 ) ) : 0 ), 0 ) ) );
			this.group.add( s.mesh );
			if ( K.casts ) shared.swimmerShadows.add( s.mesh.geometry, swimmerCasterPosition( K ), K.name, shared.waterLevel );
			return s;

		} );
		this.light();
		this.update( time, 0 );
		// (the schools start again at the first frame, with its night's share: the sky's elevation is
		// set each frame, so the share given here may not be the scene's; a load then starts them as
		// a scene jump does)
		this.reset();

	}

	protected lay( share: number ): void {

		super.lay( share );
		// (the members that give a light are new with the groups: their swarms are thinned to GLOW_BUDGET)
		if ( this.glowing ) this.light();

	}

	// a local light per member of a kind with a light of its own, in the groups' order: under the
	// water, its intensity at the pulse's share 1 its glow's (SwimmerMaterial.ts `jellyLightPerGlow`)
	// over its diameter squared, scaled as the glow is (`lamp`)
	private light(): void {

		this.glowing.length = 0;
		const perGlow = jellyLightPerGlow();
		for ( const g of this.groups ) {

			const light = g.kind.light;
			if ( ! light ) continue;
			for ( const m of g.members ) {

				const k = light.glow.level * this.lamp * perGlow * m.scale * m.scale;
				const base = new THREE.Vector3( ...light.glow.color ).multiplyScalar( k );
				this.glowing.push( { g, m, base, source: { position: new THREE.Vector3(), intensity: base.clone(), range: light.reach, water: true } } );

			}

		}

	}

	// the members that give a light of their own, each with its source and its intensity at the
	// pulse's share 1
	private readonly glowing: { g: Group; m: Member; base: THREE.Vector3; source: LocalSource }[] = [];
	private readonly sources: LocalSource[] = [];

	/** The lights of the members that give one (the moon jellies), every one wherever the camera
	 * looks, at scene time `time`: each at its bell, as bright as its glow's pulse (`jellyPulse` at
	 * its stroke's phase). A function of the time alone, as their poses are; the same sources each
	 * call, moved. */
	glowSources( time: number ): LocalSource[] {

		this.sources.length = 0;
		for ( const { g, m, base, source } of this.glowing ) {

			this.where( g, m, time, this.p0 );
			source.position.set( this.p0.x, this.p0.y, this.p0.z );
			source.intensity.copy( base ).multiplyScalar( jellyPulse( m.phase + TAU * m.freq * time ) );
			this.sources.push( source );

		}
		return this.sources;

	}

	/** The meshes of the kinds that never reach the sea's surface: the highest a kind's centre
	 * rises (its least depth, `ceiling`, to which a breath rises) plus half its longest body stays
	 * under the sea's level. The sea's mirror leaves them out (render/ocean/SeaMirror.ts `leaveOut`);
	 * the breathers and the whale shark near the surface stay in it. */
	underSea(): THREE.Object3D[] {

		const level = this.shared.waterLevel.value;
		return this.kinds.flatMap( ( K, k ) => K.ceiling + 0.5 * K.scale[ 1 ] < level ? [ this.meshes[ k ].mesh ] : [] );

	}

	/** Takes the schools to scene time `time` (`advance`: every school, in view or not, since where a
	 * school is depends on every step it took) and writes every creature there; `dt` the clock's
	 * step since the last frame (0 paused: no step, and the previous position is the current one);
	 * with `view`, the camera's view-projection, only the groups that can lie in it, or cast a shadow
	 * there (all, without one); `elevation`, the sun's (degrees), which sets the night's share (DUSK;
	 * none: the day's); `glow`, the night's share of the creatures' own light (sky/DayCycle.ts
	 * `nightGlowShare`: the moon jellies'). */
	update( time: number, dt: number, view?: THREE.Matrix4, elevation?: number, glow = 0 ): void {

		setSwimmerGlow( glow * this.lamp );
		this.advance( time, elevation === undefined ? 0 : smooth( DUSK[ 0 ], DUSK[ 1 ], elevation ), elevation );
		for ( const m of this.meshes ) m.begin();
		if ( view ) this.frustum.setFromProjectionMatrix( view );
		for ( const g of this.groups ) {

			// a group in the reef by night, or wholly out of view, is neither drawn nor casts a shadow
			if ( ! this.drawn( g ) ) continue;
			if ( view && ! this.frustum.intersectsSphere( g.bound ) ) continue;
			const mesh = this.meshes[ this.kinds.indexOf( g.kind ) ];
			if ( g.school || g.pack ) for ( let i = 0; i < g.members.length; i ++ ) mesh.push( this.writeStepped( g, i, time, dt ) );
			else for ( const m of g.members ) mesh.push( this.write( g, m, time, dt ) );

		}
		for ( const m of this.meshes ) m.end();

	}

	private readonly frustum = new THREE.Frustum();
	private readonly before: FishState = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, phase: 0, curve: 0, alarm: 0 };

	// a stepped member (a schooling fish, a large swimmer) between its group's last two steps: its
	// heading and pitch its velocity's (a forager's head down while it grazes), its bend and bank its
	// turn's, its stroke's phase the simulation's (whose frequency follows the speed), its stroke's
	// amplitude the kind's at the time (an eagle ray's glides; a forager's and a resting one's
	// sculling); the previous place and phase the frame's step back on the same line between steps
	// it is drawn on (on past the last step's start, the line's own carried back)
	private writeStepped( g: Group, i: number, time: number, dt: number ): Pose {

		const R = this.runOf.get( g )!, K = g.kind, m = g.members[ i ], P = this.pose, s = R.sim.sample( i, R.between, this.sample );
		const vh = Math.sqrt( s.vx * s.vx + s.vz * s.vz ) + 1e-9, speed = Math.sqrt( vh * vh + s.vy * s.vy );
		const yaw = Math.atan2( s.vx, s.vz );
		const probe = this.probing( K, m, time );
		const pitch = clamp( Math.atan2( s.vy, vh ), - K.pitch, K.pitch ) - ( probe > 0 ? K.probe!.pitch * probe : 0 );
		// a coordinated turn's bank (as `write`'s), and for a kind whose flanks flash, a roll with the
		// rate it turns at, so a school that turns together flashes together
		let roll = - Math.atan( speed * speed * s.curve / 9.81 ) * K.bank * 4;
		if ( K.flash ) roll -= K.flash * clamp( s.curve * speed / 1.5, - 1, 1 );
		roll = clamp( roll, - 0.7, 0.7 );
		_e.set( - pitch, yaw, roll );
		_q.setFromEuler( _e );
		P.x = s.x; P.y = s.y; P.z = s.z; P.scale = m.scale;
		P.qx = _q.x; P.qy = _q.y; P.qz = _q.z; P.qw = _q.w;
		P.bend = clamp( - s.curve * m.scale / 2, - 0.3, 0.3 );
		P.amp = K.amp * ( K.ampAt ? K.ampAt( time, m ) : 1 );
		if ( K.night === 'rest' ) P.amp *= 1 - 0.75 * this.restOf( g );
		if ( probe > 0 ) P.amp *= 1 - 0.6 * probe;
		P.fold = K.fold;
		P.phase = s.phase % TAU;
		// (the previous place feeds the temporal modes' motion vectors alone: Swimmers.ts iBefore)
		P.pphase = ( dt > 0 ? R.sim.sample( i, R.between - dt / SIM_STEP, this.before ).phase : s.phase ) % TAU;
		const before = R.sim.sample( i, R.between - ( dt > 0 && TEMPORAL ? dt : 0 ) / SIM_STEP, this.before );
		P.px = before.x; P.py = before.y; P.pz = before.z;
		return P;

	}

	private write( g: Group, m: Member, t: number, dt: number ): Pose {

		const K = g.kind, P = this.pose, p0 = this.p0, p1 = this.p1;
		this.where( g, m, t, p0 );
		// the route's curvature where the member is (the last `where` left it in `at`)
		const curve = this.at.curve;
		this.where( g, m, t - STEP, p1 );
		const vx = p0.x - p1.x, vz = p0.z - p1.z, vy = p0.y - p1.y;
		const vh = Math.sqrt( vx * vx + vz * vz ) + 1e-9;
		const yaw = Math.atan2( vx, vz );
		const pitch = clamp( Math.atan2( vy, vh ), - K.pitch, K.pitch );
		const speed = vh / STEP;
		// a coordinated turn's bank: tan( bank ) = v^2 kappa / g, scaled per kind (left turns bank
		// left, a negative roll about the forward axis)
		let roll = - Math.atan( speed * speed * curve / 9.81 ) * K.bank * 4;
		if ( K.flash ) roll += K.flash * Math.sin( t * 1.6 - m.a * 1.3 + m.b * 0.4 );
		roll = clamp( roll, - 0.7, 0.7 );
		_e.set( - pitch, yaw, roll );
		_q.setFromEuler( _e );
		P.x = p0.x; P.y = p0.y; P.z = p0.z; P.scale = m.scale;
		P.qx = _q.x; P.qy = _q.y; P.qz = _q.z; P.qw = _q.w;
		// the body bends along the arc it swims (model units: the curvature times the length over
		// two, the tail toward the outside of the turn)
		P.bend = clamp( - curve * m.scale / 2, - 0.3, 0.3 );
		P.amp = K.amp * ( K.ampAt ? K.ampAt( t, m ) : 1 );
		P.fold = K.fold;
		P.phase = ( m.phase + TAU * m.freq * t ) % TAU;
		P.pphase = ( m.phase + TAU * m.freq * ( t - dt ) ) % TAU;
		// (the previous place feeds the temporal modes' motion vectors alone: Swimmers.ts iBefore)
		if ( dt > 0 && TEMPORAL ) {

			this.where( g, m, t - dt, p1 );
			P.px = p1.x; P.py = p1.y; P.pz = p1.z;

		} else {

			P.px = p0.x; P.py = p0.y; P.pz = p0.z;

		}
		return P;

	}

}

/** The moon jellies' light by night as a kind of local light (lighting/LocalLights.ts): a source per
 * jelly under the water, moving with it, read at the scene time `time` gives. No tier changes its
 * cost, and it keeps no history: a function of the scene clock. */
export function seaLifeLights( seaLife: SeaLife, time: () => number ): LocalLightKind {

	return { name: 'moon jellies', cost: 'none', testMode: 'stateless', moves: true, sources: () => seaLife.glowSources( time() ) };

}
