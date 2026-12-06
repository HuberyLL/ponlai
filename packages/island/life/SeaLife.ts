import * as THREE from 'three/webgpu';
import { type Shared, type WaveMaps, type LocalLightKind, type LocalSource, TEMPORAL } from '../../render/index.ts';
import type { SeaHabitat } from './SeaHabitat.ts';
import { Swimmers, type Pose } from './Swimmers.ts';
import { makeSwimmerMaterial, swimmerCasterPosition, fishSkin, raySkin, turtleSkin, jellySkin, jellyLightPerGlow, jellyPulse, setSwimmerGlow, type Painter } from './SwimmerMaterial.ts';
import { STEP as SIM_STEP, type FishState } from './Schools.ts';
import { SeaLifeMotion, STEP, nightShare, type Group, type KindName, type Member } from './SeaLifeMotion.ts';
import * as SP from './SeaSpecies.ts';

// The sea's life round the island, drawn: its creatures posed each frame, their paint and their light.
//
// The sea's life round the island: a warm coast's fringing reef's animals (SeaSpecies.ts), where
// each lives and in the numbers its habitat holds. Their sizes are the island view's (it looks
// down from tens of metres, and a fish of its common size is lost in it): the broad ones (the
// ray, the turtle, the whale shark) as large as their species grow, the slender large ones (the
// shark, the trevally) about a third longer than that, the schooling fish and the jellies one and
// a half times to twice their species' largest, in schools and swarms of fewer over the same water
// (docs/design/life-and-islanders.md, The sea):
//   - grey mullet in loose shoals over the bare sand of the moat behind the reef
//   - hardyhead silversides in dense schools of some two hundred just under the surface over the same
//     sand, their flanks flashing as the school turns
//   - one or two green turtles at home along the seagrass meadows' edges, low over the sand beside
//     them and just over the meadows' shoots, swimming on a little and stopping to crop the grass,
//     rising to breathe every few minutes
//   - ocellated eagle rays, alone or two together, flapping and gliding low over the floor round
//     the sand of the moat and the passes they keep to
//   - blacktip reef sharks, each patrolling alone over the reef's tops and the sand between
//     them, its dorsal fin out of the water where it is shallowest
//   - giant trevally, two to four together, patrolling the moat's sand fast and wide
//   - one whale shark on a wide loop in the open sea, well off the reef's fall, near the surface
//   - moon jellies drifting in loose swarms in the upper water of the moat, their bells pulsing,
//     and by night giving a pale light of their own (SwimmerMaterial.ts `setSwimmerGlow`), which
//     lights what lies round each: a local light per jelly under the water, at its bell, of the
//     intensity its glow gives and pulsing with it (`seaLifeLights`, render/lighting/LocalLights.ts),
//     its place read at the scene time each lit frame. A light per jelly, not per swarm: they cost
//     the same within the measurement's noise, and each jelly's own pool moves and pulses with it
//   - round the reefs (the stones that hold life and the reef bodies' tops): pale shoals of
//     blue-green chromis hovering close over them, knobsnout parrotfish grazing in small groups
//   - schools of double-lined fusiliers picking plankton in mid-water in the passes through the
//     reef
//
// How many: the kinds fall in three layers (`Layer`), each counted by its own measure (`Count`): the
// reef's ground (the chromis, the parrotfish) by the reefs (`reefPatches`: one group of chromis on
// every reef, a group of parrotfish on every third), the flow (the schools of open water and the
// jellies) by the area of the water each kind swims, the leads (the large animals) by the coast's
// length. Each kind's homes are kept apart, so its groups are too. Over the swimmers' budget
// (SWIMMER_BUDGET, the share the tier's `seaLife` takes), each school keeps its place and takes
// fewer fish; the leads are never thinned. The values were set against the ecology's census
// (tools/island/verify-sea-life.mjs `--ecology`; docs/design/life-and-islanders.md, The sea).
//
// Where: every kind's homes are cells of a world-anchored grid whose jittered point lies in its
// habitat (SeaHabitat.ts candidates), or the reefs, taken in a hash's order and kept apart. The habitats are
// the reef platform's zones, and the homes keep to the part of them the island's view shows, out
// of the shore's shade where their ground allows (`kinds`, LIT and SEEN). A group swims a closed
// route round its home: a course (a kind with `course`: the schools and the large swimmers), made
// from the kind's body, a school's width and its water alone (`courseRoute`, below), along the
// shore from the home or round it; the jellies' drift, a loop through its habitat round its home
// (SwimPath.ts `around`); the whale shark, a ring round the island past its outline (`ring`). All
// of it is a function of the land and fixed seeds; each kind's seeds are salted by a hash of its
// name, so adding or removing a kind leaves the others' places.
//
// How they move. The schooling kinds (the mullet, the silversides, the chromis, the fusiliers: a
// kind with `school`) are stepped simulations (Schools.ts): each fish steers itself by its nearest
// neighbours, toward its group's target and away from the predators passing (the sharks, the
// trevally: a kind with `threat`, each a threat whose reach is led ahead of it, THREAT_LEAD), and
// the kinds differ by their tunings' values alone. A group's target is a function of the scene
// clock: its place on its route, the group's speed times the time (times the kind's `roam`), and by
// night its night's place (below); this class gives it each step (`step`), so another source of
// targets swaps in there. The kinds of large swimmers (the trevally, the eagle rays, the sharks,
// the turtles, the parrotfish: a kind with a course and no school) are stepped simulations too
// (Pack.ts): each group a leader following its route and the others following the leader in their
// places of its formation, each turning, speeding and slowing within its body's limits, with its
// kind's rhythm as what it wants (`rhythm`: a breath's rise, a forager's stops, a rest on the floor
// or a refuge in the reef by night); a school reads a stepped threat's place from its last step,
// carried on to the school's own step's time.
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
// By night: the day's reef fish (the chromis, the parrotfish) take to the reef in the twilight,
// the fusiliers go down to their pass's floor, and none of them is drawn until dawn; the turtles
// settle on the floor where they are; the silversides' schools spread out. A school's target eases
// from its route to its night's place by the night's share, a function of the sun's elevation
// (DUSK), drawn in and slowed, and its fish swim there; a large swimmer is drawn there by the same
// share (`rhythm`). A large swimmer that holds still keeps its own heading.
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
// where a moon jelly's light ends (m from its bell): by then its light has fallen, by the distance
// alone, to some a tenth of what it gives the floor under it
const JELLY_REACH = 4;

type Range = readonly [ number, number ];

interface Member {
	// the place in the formation (m: along the route, across it to the right, above it)
	a: number; b: number; c: number;
	// the wander's amplitudes (m), its angular frequency (rad/s) and phases
	wa: number; wb: number; wc: number; wf: number; pa: number; pb: number; pc: number;
	scale: number; freq: number; phase: number;
	// the period (s) and offset (s) of the breath, the glide or the forager's stop and go
	period: number; offset: number;
}

// a group's home: a point; a reef kind's is a stone that holds life or a point on a reef body's top
// (SeaHabitat.ts `reefs`, `heads`), with its top and its half size (m); a kind that keeps beside
// the reef takes a point on the sand at a body's foot instead (`feet`, of no size)
interface Home { x: number; z: number; reef?: { top: number; size: number } }

// a group's route, its speed and start along it, its members' places and wander; a sphere round
// everywhere its members can be (`bound`); the home its route runs round, if any
// a schooling kind's group also steers each member in a stepped simulation (Schools.ts), toward its
// target (`target`) within the target's radius (`radius`, m)
// a kind of large swimmers' group steps them instead (Pack.ts); a course is made keeping `need`
// metres of its water clear, its bends `least` metres round or wider (`courseRoute`)
interface Group { kind: Kind; path: SwimPath; speed: number; s0: number; members: Member[]; bound: THREE.Sphere; home?: Home; school?: School; radius: number; pack?: Pack; need?: number; least?: number }

interface Kind {
	name: string;
	motion: Motion; anatomy?: Anatomy; paint: Painter; geometry: () => THREE.BufferGeometry;
	// a fish's stroke, where it is not a bony fish's (SwimmerMaterial.ts Stroke)
	stroke?: Stroke;
	// how many groups its habitat holds (`Count`), and how many members a group has
	count: Count;
	members: Range;
	// the instance's scale (the total length; a ray's disc width; a turtle's length over its
	// carapace's share), the cruising speed (m/s), the stroke's frequency (Hz) and amplitude, the
	// paired fins' fold (0 spread .. 1 folded)
	scale: Range; speed: Range; freq: Range; amp: number; fold: number;
	// the gap kept above the floor and the least depth (m), the most pitch (rad), the bank per
	// unit of curvature times speed squared over g (a coordinated turn's), the flanks' rolling wave
	clear: number; ceiling: number; pitch: number; bank: number; flash?: number;
	// the formation of member k of n, and the wander's amplitudes (m) and period (s)
	formation: ( rng: Rng, k: number, n: number ) => { a: number; b: number; c: number; offset?: number };
	wander: readonly [ number, number, number ]; wanderPeriod: Range;
	// the period of a breath, a glide or a forager's stop and go (s), if the kind has one
	period?: Range;
	// a forager's stop and go: each member swims on for the `move` share of its period (`every`
	// seconds, when the period is the breath's), then stops with its head down `pitch` (rad) to
	// the floor
	probe?: { move: number; pitch: number; every?: number };
	// by night (the twilight's changeover, DUSK): into the reef and out of sight (`shelter`; a kind
	// whose home is no reef goes down to the floor at its place on the route instead), settled on the floor at its place on the route (`rest`), or the school spread out
	// (`disperse`); none: the same by night as by day
	night?: 'shelter' | 'rest' | 'disperse';
	// the route: the homes' cell (m) and spacing, and the habitats of the homes and the route
	// (a reef kind's homes are the stones that hold life and the points on the reef bodies' tops,
	// or with `foot` at their feet, `reef`, those that `fits` keeps, in a hash's order, kept `apart`)
	home?: { cell: number; apart: number; fits: ( H: SeaHabitat ) => Fits } | { reef: true; apart: number; foot?: boolean; fits?: ( H: SeaHabitat ) => Fits };
	route?: ( H: SeaHabitat, home: Home, rng: Rng ) => SwimPath | null;
	// a course instead of a route (`courseRoute`): the water the kind can swim in, and the route's
	// shapes it takes in that order (a patrol along the shore, a loop round its home: their sizes,
	// the loop's by its home) and the route's height at a corner; its bends and its clearance follow
	// from its body and a school's width. A kind with a course and no school is a kind of large
	// swimmers, each stepped (Pack.ts)
	course?: {
		water: ( H: SeaHabitat ) => Fits;
		patrol?: { reach: Range; least: number; step: number };
		loop?: { points: number; radius: Range | ( ( home: Home ) => Range ) };
		height: ( H: SeaHabitat ) => ( x: number, z: number, rng: Rng ) => number;
	};
	// a breather's rise: to `depth` lengths under the surface, over the last `window` seconds of
	// each period, easing up and down over its `rise` share (`breathing`); none grazes on the way
	breathe?: { window: number; rise: number; depth: number };
	// the stroke's amplitude at a time (an eagle ray's glides)
	ampAt?: ( t: number, m: Member ) => number;
	// whether it casts a shadow on what lies under it (render/lighting/SwimmerShadows.ts)
	casts?: boolean;
	// its own light by night (a moon jelly's): its glow (the colour, linear, and the strength) and
	// where each member's local light ends (m)
	light?: { glow: { color: readonly [ number, number, number ]; level: number }; reach: number };
	// a schooling kind: each member steers itself in a stepped simulation, toward the group's target
	// on its route (Schools.ts)
	school?: SchoolTuning;
	// a predator the schools flee: how near it passes before they do (m from its centre)
	threat?: number;
	// its layer of the sea's life: the reef's ground (the fish that live on the reefs, their numbers
	// the reefs'), the flow (the schools and swarms of open water, their numbers their water's area)
	// or the leads (the large animals, their numbers the coast's length)
	layer: Layer;
	// the kinds it hunts (their names)
	prey?: readonly string[];
}

/** A kind's layer of the sea's life (the header). */
export type Layer = 'ground' | 'flow' | 'lead';

// How many groups of a kind its habitat holds: one per `each` of its measure (`reefs`: the reefs its
// homes may take, the reef's ground; `water`: square metres of the water it swims, the flow's;
// `coast`: metres of the coast, the leads'), rounded, at least `least` (1 when none is given) where
// its measure is not nought, and none where `where` says its habitat does not hold the kind at all.
// Its homes' spacing (`home.apart`) keeps its groups apart, so a kind may get fewer than it asks for
// where its habitat is narrow.
interface Count { by: 'reefs' | 'water' | 'coast'; each: number; least?: number; where?: ( H: SeaHabitat ) => boolean }

const between = ( rng: Rng, r: Range ) => r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * rng();
// a kind's salt: its name's FNV-1a hash (16 bits), so its seeds are its own whatever the list
const nameSalt = ( name: string ) => {

	let h = 0x811c9dc5;
	for ( let i = 0; i < name.length; i ++ ) h = Math.imul( h ^ name.charCodeAt( i ), 0x01000193 );
	return ( h ^ ( h >>> 16 ) ) & 0xffff;

};
const clamp = ( x: number, a: number, b: number ) => Math.min( b, Math.max( a, x ) );
const smooth = ( a: number, b: number, x: number ) => {

	const t = clamp( ( x - a ) / ( b - a ), 0, 1 );
	return t * t * ( 3 - 2 * t );

};
// a point inside the ellipsoid of half-axes ( ra, rb, rc ), denser toward the centre
const inEllipsoid = ( rng: Rng, ra: number, rb: number, rc: number ) => {

	for ( ;; ) {

		const a = rng() * 2 - 1, b = rng() * 2 - 1, c = rng() * 2 - 1;
		const r = a * a + b * b + c * c;
		if ( r <= 1 && rng() > r * 0.45 ) return { a: a * ra, b: b * rb, c: c * rc };

	}

};
// a periodic rise: 0 most of the period, easing up to 1 over `rise` of the `window` seconds that
// end each period, held, and easing back down
const breath = ( t: number, period: number, offset: number, window: number, rise: number ) => {

	const tau = ( ( ( t + offset ) % period ) + period ) % period - ( period - window );
	if ( tau <= 0 ) return 0;
	const f = tau / window;
	return smooth( 0, rise, f ) * ( 1 - smooth( 1 - rise, 1, f ) );

};

// a group's route, the stream its members are drawn from, and the home it runs round
interface Route { path: SwimPath; rng: Rng; home?: Home; room?: Room }

// the homes of a kind: cells whose point lies in its habitat, kept `apart`, each with its own
// stream; the route from each until `count` are made (a step a route, for the growth)
function* homeRoutes( H: SeaHabitat, K: Kind, salt: number, count: number ): Generator<void, Route[]> {

	const out: Route[] = [];
	if ( count <= 0 || ! K.home ) return out;
	const cands = homeCands( H, K, salt );
	const taken: { x: number; z: number }[] = [];
	for ( const c of cands ) {

		if ( out.length >= count ) break;
		if ( taken.some( ( o ) => Math.hypot( o.x - c.x, o.z - c.z ) < K.home!.apart ) ) continue;
		const rng = mulberry32( c.seed ^ 0x51ea );
		const made = K.course ? courseRoute( H, K, c, rng ) : K.route!( H, c, rng );
		yield;
		if ( ! made ) continue;
		taken.push( c );
		const { path, room } = made instanceof SwimPath ? { path: made, room: undefined } : made;
		out.push( { path, rng, home: { x: c.x, z: c.z, reef: c.reef }, room } );

	}
	return out;

}

// a kind's candidate homes, in a hash's order: a reef kind's the stones that hold life and the reef
// bodies' tops (or their feet) that its `fits` keeps, one on each reef first (`reefPatches`: so each
// reef gets a group before any gets a second); another's the cells of its grid whose point lies in
// its habitat
function homeCands( H: SeaHabitat, K: Kind, salt: number ): ( Home & { seed: number } )[] {

	if ( ! K.home ) return [];
	if ( ! ( 'reef' in K.home ) ) return H.candidates( K.home.cell, salt, K.home.fits( H ) );
	const kept = K.home.fits ? K.home.fits( H ) : () => true, P = reefPatches( H );
	const all = [
		...H.reefs.map( ( r, k ) => ( { x: r.x, z: r.z, reef: { top: r.y + r.sy, size: r.s }, patch: P.ofStone[ k ] } ) ),
		// a top's corals stand some 0.4 m over it; a foot's home lies on the sand
		...( K.home.foot
			? H.feet.map( ( f ) => ( { x: f.x, z: f.z, reef: { top: H.bed( f.x, f.z ) + 0.4, size: 0 }, patch: P.of( f.x, f.z ) } ) )
			: H.heads.map( ( h, k ) => ( { x: h.x, z: h.z, reef: { top: h.top + 0.4, size: 1.2 }, patch: P.ofHead[ k ] } ) ) ),
	].filter( ( c ) => kept( c.x, c.z ) ).map( ( c ) => ( { ...c, seed: Math.floor( hash3i( Math.round( c.x * 16 ), Math.round( c.z * 16 ), salt ) * 4294967296 ) } ) ).sort( ( a, b ) => a.seed - b.seed );
	const first = new Set<number>(), lead: typeof all = [], rest: typeof all = [];
	for ( const c of all ) {

		if ( c.patch >= 0 && ! first.has( c.patch ) ) {

			first.add( c.patch );
			lead.push( c );

		} else rest.push( c );

	}
	return [ ...lead, ...rest ].map( ( { x, z, reef, seed } ) => ( { x, z, reef, seed } ) );

}

// The reefs as one sees them: the stones that hold life and the points on the reef bodies' tops,
// joined into one reef wherever two lie within PATCH_LINK metres (single linkage), so a body's tops
// and the stones heaped together are one reef each. Their count is the reef's ground's measure
// (`Count` by reefs), and each gets a group of a reef kind before any gets two (`homeCands`).
const PATCH_LINK = 7;
export interface ReefPatches {
	// each reef's centre and its reach (m: its farthest point from the centre)
	patches: { x: number; z: number; reach: number }[];
	// the reef of each stone and each top (indices into `patches`)
	ofStone: Int32Array; ofHead: Int32Array;
	// the reef nearest ( x, z ) within PATCH_LINK of one of its points, or -1
	of( x: number, z: number ): number;
}
const patchCache = new WeakMap<SeaHabitat, ReefPatches>();
export function reefPatches( H: SeaHabitat ): ReefPatches {

	let P = patchCache.get( H );
	if ( P ) return P;
	const pts = [ ...H.reefs.map( ( r ) => ( { x: r.x, z: r.z } ) ), ...H.heads.map( ( h ) => ( { x: h.x, z: h.z } ) ) ];
	const n = pts.length, parent = new Int32Array( n ).map( ( _, k ) => k );
	const root = ( k: number ): number => {

		while ( parent[ k ] !== k ) { parent[ k ] = parent[ parent[ k ] ]; k = parent[ k ]; }
		return k;

	};
	// (a hash of PATCH_LINK cells: each point meets those in its cell and the eight round it)
	const cellOf = ( x: number, z: number ) => `${ Math.floor( x / PATCH_LINK ) },${ Math.floor( z / PATCH_LINK ) }`;
	const cells = new Map<string, number[]>();
	pts.forEach( ( p, k ) => { const c = cellOf( p.x, p.z ); ( cells.get( c ) ?? cells.set( c, [] ).get( c )! ).push( k ); } );
	pts.forEach( ( p, k ) => {

		const ci = Math.floor( p.x / PATCH_LINK ), cj = Math.floor( p.z / PATCH_LINK );
		for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) for ( const q of cells.get( `${ ci + di },${ cj + dj }` ) ?? [] ) {

			if ( q <= k || Math.hypot( pts[ q ].x - p.x, pts[ q ].z - p.z ) > PATCH_LINK ) continue;
			const a = root( k ), b = root( q );
			if ( a !== b ) parent[ Math.max( a, b ) ] = Math.min( a, b );

		}

	} );
	// (the reefs numbered in the order of their first point)
	const index = new Map<number, number>(), of = new Int32Array( n );
	const sums: { x: number; z: number; n: number }[] = [];
	for ( let k = 0; k < n; k ++ ) {

		const r = root( k );
		let j = index.get( r );
		if ( j === undefined ) { j = sums.length; index.set( r, j ); sums.push( { x: 0, z: 0, n: 0 } ); }
		of[ k ] = j; sums[ j ].x += pts[ k ].x; sums[ j ].z += pts[ k ].z; sums[ j ].n ++;

	}
	const patches = sums.map( ( s ) => ( { x: s.x / s.n, z: s.z / s.n, reach: 0 } ) );
	for ( let k = 0; k < n; k ++ ) {

		const p = patches[ of[ k ] ];
		p.reach = Math.max( p.reach, Math.hypot( pts[ k ].x - p.x, pts[ k ].z - p.z ) );

	}
	const ns = H.reefs.length;
	P = {
		patches, ofStone: of.slice( 0, ns ), ofHead: of.slice( ns ),
		of: ( x, z ) => {

			let best = - 1, bd = PATCH_LINK;
			for ( let k = 0; k < n; k ++ ) {

				const d = Math.hypot( pts[ k ].x - x, pts[ k ].z - z );
				if ( d < bd ) { bd = d; best = of[ k ]; }

			}
			return best;

		},
	};
	patchCache.set( H, P );
	return P;

}

// the reef's water: the sea within WATER_MARGIN metres of the reef's box, sampled every WATER_CELL
// metres, where a kind's water's area is measured (its `count` by water)
const WATER_CELL = 2, WATER_MARGIN = 20;
function waterArea( H: SeaHabitat, fits: Fits ): number {

	const b = H.reefBox;
	let n = 0;
	for ( let z = b.z0 - WATER_MARGIN; z < b.z1 + WATER_MARGIN; z += WATER_CELL ) for ( let x = b.x0 - WATER_MARGIN; x < b.x1 + WATER_MARGIN; x += WATER_CELL ) {

		const cx = x + WATER_CELL / 2, cz = z + WATER_CELL / 2;
		if ( H.coast( cx, cz ) > 0 && fits( cx, cz ) ) n ++;

	}
	return n * WATER_CELL * WATER_CELL;

}

// the groups a kind asks for on a habitat (its `count`)
function wanted( H: SeaHabitat, K: Kind ): number {

	const C = K.count;
	if ( C.where && ! C.where( H ) ) return 0;
	let measure: number;
	if ( C.by === 'coast' ) measure = H.coastLength;
	else if ( C.by === 'water' ) measure = K.course ? waterArea( H, K.course.water( H ) ) : 0;
	else {

		// (the reefs its homes may take: those with a stone or a top its `fits` keeps)
		const kept = K.home && 'reef' in K.home && K.home.fits ? K.home.fits( H ) : () => true, P = reefPatches( H );
		const some = new Set<number>();
		H.reefs.forEach( ( r, k ) => { if ( kept( r.x, r.z ) ) some.add( P.ofStone[ k ] ); } );
		H.heads.forEach( ( h, k ) => { if ( kept( h.x, h.z ) ) some.add( P.ofHead[ k ] ); } );
		measure = some.size;

	}
	return measure > 0 ? Math.max( C.least ?? 1, Math.round( measure / C.each ) ) : 0;

}

// ------------------------------------------------------------------ the kinds

// a shark's stroke: a wave a little shorter than its body runs down the whole of it, the head
// swinging a quarter of the tail's beat against it about a still point near the pectorals
const SHARK_STROKE: Stroke = { wave: 6.6, envelope: [ 0.25, - 1.1, 1.85 ] };

function kinds(): Kind[] {

	// A kind's places are the reef platform's own zones (world/Reef.ts): the sand of the moat behind
	// the reef, the seagrass on it, the reef's tops and the passes through it. Its homes keep to the
	// part of them the island's view shows: that view looks down at 45 degrees from tens of metres
	// with its pivot near the land (camera/IslandFraming.ts), so it shows the sea out to some 40 m
	// from the coast (SEEN, m), and the cliffs and what grows on them shade the first metres for
	// much of the day (LIT, m). A route may run on past both. The bare sand of any width is the ring
	// at the shore's foot, between the land and the meadows, so the kinds of the sand (the mullet,
	// the silversides, the trevally) keep to it, inside LIT, and swim along the shore
	// (SwimPath.ts `along`).
	const LIT = 8, SEEN = 36;
	// the distance from the coast between `near` and `far` (m), the floor between `shallow` and
	// `deep` (m, negative)
	const shallows = ( H: SeaHabitat, near: number, shallow: number, deep: number, far = Infinity ): Fits => ( x, z ) => {

		const f = H.floor( x, z ), d = H.coast( x, z );
		return f <= shallow && f >= deep && d >= near && d <= far;

	};
	// the same over bare sand: no seagrass, off the reef's bodies, the hard ground's share under
	// `hard` (SeaHabitat.ts `hard`)
	const sand = ( H: SeaHabitat, near: number, shallow: number, deep: number, hard = 0.15, far = Infinity ): Fits => ( x, z ) =>
		shallows( H, near, shallow, deep, far )( x, z ) && H.grass( x, z ) < 0.1 && H.hard( x, z ) < hard;
	// the moat's open water, whatever lies on its floor (a patch reef's top where it is as deep),
	// clear of the stones that stand higher than `over` (m): most of those at a cliff's foot lie
	// low on a floor some 3 m down, and what swims above them passes over
	const moat = ( H: SeaHabitat, near: number, shallow: number, deep: number, over: number ): Fits => ( x, z ) =>
		shallows( H, near, shallow, deep )( x, z ) && H.offStones( x, z, 0.3, over );
	// bare sand beside a meadow: seagrass within `by` metres, none to speak of at the point
	const meadowEdge = ( H: SeaHabitat, by: number ): Fits => ( x, z ) => {

		if ( H.grass( x, z ) >= 0.12 || H.hard( x, z ) >= 0.15 ) return false;
		for ( let k = 0; k < 8; k ++ ) if ( H.grass( x + by * Math.cos( k * TAU / 8 ), z + by * Math.sin( k * TAU / 8 ) ) >= 0.45 ) return true;
		return false;

	};
	// the open sea: the floor under `deep` (m, negative) and nothing shallower than `over` within
	// `clear` metres, so what swims there keeps that far off the reef's fall
	const openSea = ( H: SeaHabitat, deep: number, over: number, clear: number ): Fits => ( x, z ) => {

		if ( H.floor( x, z ) > deep ) return false;
		for ( let k = 0; k < 8; k ++ ) if ( H.floor( x + clear * Math.cos( k * TAU / 8 ), z + clear * Math.sin( k * TAU / 8 ) ) > over ) return false;
		return true;

	};
	return [
		{
			name: 'mullet', motion: 'fish', layer: 'flow', casts: true, anatomy: SP.MULLET, paint: fishSkin( SP.MULLET_SKIN ), geometry: () => fishGeometry( SP.MULLET, 1 ),
			count: { by: 'water', each: 1200 }, members: [ 18, 48 ],
			scale: [ 0.7, 0.95 ], speed: [ 0.5, 0.7 ], freq: [ 1.8, 2.4 ], amp: 0.085, fold: 0.7,
			clear: 0.45, ceiling: - 0.5, pitch: 0.3, bank: 0.5,
			// (longer than wide: the school strings out along the shore)
			formation: ( rng, _k, n ) => inEllipsoid( rng, 3.4 * Math.sqrt( n / 18 ), 1.0 * Math.sqrt( n / 18 ), 0.35 ),
			wander: [ 0.6, 0.5, 0.12 ], wanderPeriod: [ 5, 10 ],
			// a loose sheet: a wide repulsion, a weak alignment and pull, much wander; drawn out along
			// the shore; slow to turn
			school: {
				zones: [ 1.6, 3, 7 ], neighbours: 7, blind: Math.PI / 3,
				repel: 2, align: 0.6, attract: 0.5, target: 0.8, follow: 0.3, depth: 0.6, flat: 0.15,
				turn: 1.6, accel: 0.5, pitch: 0.25, wander: 0.45, renew: 0.05, flee: 4, burst: 1.8,
				stretch: 1.6, vary: 0.15, roam: 1, hide: 0, wary: 1, calm: 2,
			},
			// its homes on the sand at the shore's foot, the bare ring between the land and the
			// meadows; its route runs along the shore from there, over what the moat's floor holds
			home: { cell: 6, apart: 14, fits: ( H ) => sand( H, 2.5, - 1.4, - 4.5, 0.3, 9 ) },
			course: { water: ( H ) => moat( H, 1.8, - 1.6, - 6, - 2 ), patrol: { reach: [ 8, 18 ], least: 6, step: 3 }, loop: { points: 5, radius: [ 4, 9 ] }, height: ( H ) => ( x, z ) => Math.min( H.floor( x, z ) + 1.5, - 0.8 ) },
		},
		{
			// hardyhead silversides: dense schools of some two hundred just under the surface over the bare
			// sand of the shallows, their flanks flashing as the school turns; spread out by night
			name: 'silversides', motion: 'fish', layer: 'flow', casts: true, night: 'disperse', anatomy: SP.SILVERSIDE, paint: fishSkin( SP.SILVERSIDE_SKIN ), geometry: () => fishGeometry( SP.SILVERSIDE, 2 ),
			count: { by: 'water', each: 2500 }, members: [ 160, 280 ],
			scale: [ 0.22, 0.3 ], speed: [ 0.25, 0.4 ], freq: [ 4, 5.5 ], amp: 0.09, fold: 0.75,
			clear: 0.3, ceiling: - 0.18, pitch: 0.3, bank: 0.6, flash: 0.5,
			formation: ( rng, _k, n ) => {

				const s = Math.sqrt( n / 210 );
				return inEllipsoid( rng, 2.4 * s, 1.2 * s, 0.25 );

			},
			wander: [ 0.12, 0.08, 0.05 ], wanderPeriod: [ 3, 6 ],
			// tight and of one heading: a short repulsion, a strong alignment, the school's common
			// heading well kept; quick to turn and to burst away
			school: {
				zones: [ 1, 2.5, 6 ], neighbours: 7, blind: Math.PI / 3,
				repel: 2.5, align: 1.4, attract: 0.7, target: 1.2, follow: 0.35, depth: 0.8, flat: 0.25,
				turn: 3, accel: 0.8, pitch: 0.3, wander: 0.25, renew: 0.08, flee: 5, burst: 2.5,
				stretch: 1, vary: 0.1, roam: 1, hide: 0, wary: 1, calm: 1,
			},
			home: { cell: 6, apart: 20, fits: ( H ) => sand( H, 3, - 1.5, - 4.5, 0.3, 10 ) },
			course: { water: ( H ) => moat( H, 2.5, - 1.2, - 6, - 1.2 ), patrol: { reach: [ 6, 14 ], least: 6, step: 3 }, loop: { points: 5, radius: [ 4, 8 ] }, height: ( H ) => ( x, z ) => Math.max( H.floor( x, z ) * 0.35, - 0.7 ) },
		},
		{
			name: 'green turtles', motion: 'turtle', layer: 'lead', night: 'rest', paint: turtleSkin( SP.TURTLE_SKIN ), geometry: () => turtleGeometry( 0 ),
			casts: true,
			// one to a few hundred square metres of seagrass: some one or two on an island of the
			// default size, the meadows lying on the sheltered shallows' sand
			// (Bathymetry.ts seabedBeds)
			count: { by: 'coast', each: 70, where: ( H ) => H.meadowArea >= 150 }, members: [ 1, 1 ],
			// the carapace 1 to 1.3 m (the model's carapace is 0.72 of its length)
			scale: [ 1.0 / 0.72, 1.3 / 0.72 ], speed: [ 0.2, 0.3 ], freq: [ 0.26, 0.33 ], amp: 1, fold: 0,
			clear: 0.3, ceiling: - 0.12, pitch: 0.6, bank: 0.4,
			formation: () => ( { a: 0, b: 0, c: 0 } ),
			wander: [ 0.2, 0.3, 0.05 ], wanderPeriod: [ 8, 14 ],
			// a breath every 2 to 4 minutes, some 40 s up and back
			period: [ 120, 240 ],
			// grazing: a few strokes on (40 % of every 16 s), then a stop with its head down in the
			// grass, cropping it
			probe: { move: 0.4, pitch: 0.35, every: 16 },
			// at home along a meadow's edge and over the sand beside it, where the shoots thin out: the
			// standing grass is taller than the turtle and would close over it there
			home: { cell: 4, apart: 12, fits: ( H ) => ( x, z ) => meadowEdge( H, 3 )( x, z ) && shallows( H, 5, - 1.2, - 5, SEEN - 4 )( x, z ) },
			// a loop round its home, low over the sand and just over the meadow's shoots (the tape
			// seagrass's height times its cover), where the water is deep enough for that, off hard ground
			course: {
				water: ( H ) => {

					const open = shallows( H, 3, - 1, - 6 );
					return ( x, z ) => open( x, z ) && H.hard( x, z ) < 0.3 && H.floor( x, z ) + 0.3 + FLOOR_HEIGHT.enhalus * H.grass( x, z ) <= - 0.4;

				},
				loop: { points: 5, radius: [ 5, 10 ] },
				height: ( H ) => ( x, z ) => H.floor( x, z ) + 0.3 + FLOOR_HEIGHT.enhalus * H.grass( x, z ),
			},
			breathe: { window: 40, rise: 0.38, depth: 0.12 },
		},
		{
			// the ocellated eagle ray: alone or two together, at home over the sand (the channels, the
			// grooves, the sand flats and the slope's sand: no seagrass, no hard ground) and gliding a
			// metre or so over it and what lies round it; some two or three round an island of the
			// default size
			name: 'eagle rays', motion: 'eagleRay', layer: 'lead', paint: raySkin( SP.EAGLE_RAY_SKIN ), geometry: () => rayGeometry( 0 ),
			casts: true,
			count: { by: 'coast', each: 120 }, members: [ 1, 2 ],
			// the disc 1.8 to 2.6 m across; the wings' tips swing some 35 degrees either way in a full
			// flap (`amp`, rad)
			scale: [ 1.8, 2.6 ], speed: [ 0.6, 0.85 ], freq: [ 0.32, 0.4 ], amp: 0.6, fold: 0,
			clear: 0.9, ceiling: - 0.9, pitch: 0.25, bank: 0.7,
			// a pair: the second a little behind and to the side, its flaps a beat behind
			formation: ( rng, k ) => ( { a: - k * 3.4 + ( rng() - 0.5 ) * 0.6, b: k * ( rng() < 0.5 ? 1 : - 1 ) * ( 1.2 + rng() * 0.8 ), c: ( rng() - 0.5 ) * 0.3, offset: - k * 0.6 } ),
			wander: [ 0.15, 0.2, 0.1 ], wanderPeriod: [ 9, 14 ],
			// a glide every 8 to 12 s
			period: [ 8, 12 ],
			home: { cell: 6, apart: 30, fits: ( H ) => sand( H, LIT, - 1.8, - 7, 0.15, SEEN ) },
			// a loop round its home a metre or so over the floor, whatever lies on it (the sand, the
			// seagrass, a patch reef's top: the floor reads it), where the water holds its gap under
			// the ceiling and off the stones that stand up into its glide
			course: { water: ( H ) => { const open = shallows( H, 4, - 1.8, - 9 ); return ( x, z ) => open( x, z ) && H.offStones( x, z, 0.3, H.floor( x, z ) + 0.9 ); }, loop: { points: 6, radius: [ 7, 15 ] }, height: ( H ) => ( x, z, q ) => Math.min( H.floor( x, z ) + 1.0 + q() * 0.6, - 0.9 ) },
			ampAt: ( t, m ) => 0.3 + 0.7 * ( 1 - breath( t, m.period, m.offset, m.period * 0.45, 0.3 ) ),
		},
		{
			// the blacktip reef shark: each alone, patrolling the reef flat
			// and the sandy shallows in long loops, its dorsal fin out of the water where it is under
			// a metre deep; some three or four round an island of the default size
			name: 'blacktip sharks', motion: 'fish', layer: 'lead', prey: [ 'mullet', 'silversides', 'parrotfish' ], stroke: SHARK_STROKE, anatomy: SP.BLACKTIP, paint: fishSkin( SP.BLACKTIP_SKIN ), geometry: () => fishGeometry( SP.BLACKTIP, 0 ),
			casts: true, threat: 3,
			count: { by: 'coast', each: 80 }, members: [ 1, 1 ],
			// 2.2 to 2.7 m here (SeaSpecies.ts on the sizes drawn); a tail beat of about half a hertz
			// at its cruising speed
			scale: [ 2.2, 2.7 ], speed: [ 0.65, 0.95 ], freq: [ 0.5, 0.65 ], amp: 0.1, fold: 0,
			clear: 0.4, ceiling: - 0.22, pitch: 0.25, bank: 0.5,
			formation: () => ( { a: 0, b: 0, c: 0 } ),
			wander: [ 0, 0.8, 0.12 ], wanderPeriod: [ 10, 16 ],
			home: { cell: 8, apart: 22, fits: ( H ) => shallows( H, LIT, - 0.6, - 3.5, SEEN - 4 ) },
			// a loop round its home, mid-water where it is deep enough, at the surface in the shallowest
			course: { water: ( H ) => shallows( H, 3, - 0.7, - 5, SEEN + 20 ), loop: { points: 7, radius: [ 10, 22 ] }, height: ( H ) => ( x, z ) => Math.min( Math.max( H.floor( x, z ) * 0.35, H.floor( x, z ) + 0.5 ), - 0.22 ) },
		},
		{
			// giant trevally: two to four together, patrolling the shallows' sand fast and wide, one
			// behind the other and a little to the side
			name: 'giant trevally', motion: 'fish', layer: 'lead', prey: [ 'silversides', 'mullet', 'fusiliers' ], anatomy: SP.GIANT_TREVALLY, paint: fishSkin( SP.GIANT_TREVALLY_SKIN ), geometry: () => fishGeometry( SP.GIANT_TREVALLY, 0 ),
			casts: true, threat: 2.6,
			count: { by: 'coast', each: 110 }, members: [ 2, 4 ],
			scale: [ 1.6, 2.1 ], speed: [ 0.9, 1.2 ], freq: [ 1.0, 1.3 ], amp: 0.07, fold: 0.8,
			clear: 0.6, ceiling: - 0.6, pitch: 0.25, bank: 0.5,
			formation: ( rng, k ) => ( { a: - k * 2.9 + ( rng() - 0.5 ) * 1.2, b: ( k % 2 ? 1 : - 1 ) * ( 0.8 + rng() * 1.2 ), c: ( rng() - 0.5 ) * 0.3 } ),
			wander: [ 0.5, 0.4, 0.15 ], wanderPeriod: [ 5, 9 ],
			home: { cell: 8, apart: 40, fits: ( H ) => sand( H, 3, - 1.8, - 5, 0.3, 10 ) },
			// a patrol along the shore over the moat, out along one line and back along another, else
			// a loop round its home
			course: { water: ( H ) => moat( H, 2.2, - 1.5, - 7, - 2 ), patrol: { reach: [ 16, 34 ], least: 14, step: 4 }, loop: { points: 6, radius: [ 8, 16 ] }, height: ( H ) => ( x, z ) => Math.min( H.floor( x, z ) * 0.45, - 0.6 ) },
		},
		{
			// 10 to 12 m, a grown one, its tail sweeping slowly; its dorsal fin's tip a little under the
			// surface
			name: 'whale shark', motion: 'fish', layer: 'lead', stroke: SHARK_STROKE, anatomy: SP.WHALE_SHARK, paint: fishSkin( SP.WHALE_SHARK_SKIN ), geometry: () => fishGeometry( SP.WHALE_SHARK, 0 ),
			casts: true,
			count: { by: 'coast', each: 400 }, members: [ 1, 1 ],
			scale: [ 10, 12 ], speed: [ 0.8, 1.0 ], freq: [ 0.16, 0.22 ], amp: 0.085, fold: 0,
			clear: 2, ceiling: - 2.6, pitch: 0.15, bank: 0.3,
			formation: () => ( { a: 0, b: 0, c: 0 } ),
			wander: [ 0, 0.8, 0.25 ], wanderPeriod: [ 18, 26 ],
			// in the open sea, 15 m or more off the reef's fall (the terrace at its foot lies 6 to 8 m
			// down), so its length never hangs over the reef
			route: ( H, _home, rng ) => SwimPath.ring( H.centre, ( x, z ) => H.coast( x, z ) < 0, rng, { points: 8, off: [ 28, 42 ], margin: 6, height: ( _x, _z, r ) => - 2.8 - r() * 0.6 }, openSea( H, - 10, - 8.5, 15 ) ),
		},
		{
			// drifting in loose swarms in the upper water over the shelf's edge, each bell pulsing
			// about once a second; drawn as the schooling fish are (the header), the bell's diameter
			// 50 to 70 cm, some 1.6 times its species' largest, in swarms of fewer over the same
			// water (the swarm's spread set for 14, the members' mean)
			name: 'moon jellies', motion: 'jelly', layer: 'flow', paint: jellySkin( SP.JELLY_SKIN ), geometry: jellyGeometry,
			light: { glow: SP.JELLY_SKIN.glow, reach: JELLY_REACH },
			count: { by: 'coast', each: 100 }, members: [ 8, 20 ],
			scale: [ 0.5, 0.7 ], speed: [ 0.03, 0.06 ], freq: [ 0.6, 0.9 ], amp: 1, fold: 0,
			clear: 0.8, ceiling: - 0.5, pitch: 0, bank: 0,
			formation: ( rng, _k, n ) => inEllipsoid( rng, 3 * Math.sqrt( n / 14 ), 3 * Math.sqrt( n / 14 ), 0.9 ),
			wander: [ 0.4, 0.4, 0.35 ], wanderPeriod: [ 10, 20 ],
			home: { cell: 10, apart: 25, fits: ( H ) => shallows( H, LIT, - 2.2, - 6, SEEN - 4 ) },
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 5, radius: [ 3, 6 ], margin: 3, height: ( x, z ) => clamp( H.floor( x, z ) * 0.4, - 3, - 1.2 ) }, shallows( H, 5, - 1.8, - 8 ) ),
		},
		// the reef's fish, round the reef stones (SeaHabitat.ts `reefs`): their numbers follow the
		// stones'; a stone's footprint reaches about 1.2 times its size from its centre
		{
			name: 'green chromis', motion: 'fish', layer: 'ground', night: 'shelter', anatomy: SP.CHROMIS, paint: fishSkin( SP.CHROMIS_SKIN ), geometry: () => fishGeometry( SP.CHROMIS, 2 ),
			count: { by: 'reefs', each: 1 }, members: [ 40, 80 ],
			scale: [ 0.16, 0.2 ], speed: [ 0.1, 0.16 ], freq: [ 3.5, 5 ], amp: 0.08, fold: 0.4,
			clear: 0.5, ceiling: - 0.6, pitch: 0.3, bank: 0.4,
			// a loose cloud over the stone, each fish hovering and darting about its place
			formation: ( rng, _k, n ) => {

				const s = Math.sqrt( n / 60 );
				return inEllipsoid( rng, 1.1 * s, 0.9 * s, 0.45 * s );

			},
			wander: [ 0.35, 0.35, 0.2 ], wanderPeriod: [ 3, 6 ],
			// a hovering cloud over its stone: a slow target, a weak alignment, much quick wander, not
			// flattened; wary, and into the reef when frightened, out again some seconds after
			school: {
				zones: [ 1.5, 2.5, 8 ], neighbours: 7, blind: Math.PI / 3,
				repel: 2, align: 0.15, attract: 0.4, target: 1, follow: 0.05, depth: 1, flat: 0.6,
				turn: 4, accel: 0.6, pitch: 0.5, wander: 1, renew: 0.12, flee: 4, burst: 2,
				stretch: 1, vary: 0.1, roam: 0.3, hide: 1, wary: 1.8, calm: 5,
			},
			home: { reef: true, apart: 4, fits: ( H ) => shallows( H, LIT, 0, - 8, SEEN ) },
			// a slow loop over its stone
			course: { water: ( H ) => ( x, z ) => H.floor( x, z ) < - 1.2, loop: { points: 5, radius: ( home ) => [ home.reef!.size * 0.4, home.reef!.size * 0.4 + 1.2 ] }, height: ( H ) => ( x, z, q ) => Math.min( H.floor( x, z ) + 0.5 + q() * 0.6, - 0.7 ) },
		},
		{
			name: 'parrotfish', motion: 'fish', layer: 'ground', casts: true, night: 'shelter', anatomy: SP.PARROTFISH, paint: fishSkin( SP.PARROTFISH_SKIN ), geometry: () => fishGeometry( SP.PARROTFISH, 1 ),
			count: { by: 'reefs', each: 3 }, members: [ 2, 6 ],
			scale: [ 0.75, 1.1 ], speed: [ 0.25, 0.4 ], freq: [ 1.3, 1.9 ], amp: 0.06, fold: 0.3,
			clear: 0.6, ceiling: - 0.9, pitch: 0.35, bank: 0.45,
			formation: ( rng ) => inEllipsoid( rng, 2.0, 1.3, 0.3 ),
			wander: [ 0.5, 0.4, 0.15 ], wanderPeriod: [ 5, 9 ],
			home: { reef: true, apart: 8, fits: ( H ) => shallows( H, LIT, 0, - 8, SEEN ) },
			// a loop round its stone, off it, low over the floor
			course: { water: ( H ) => ( x, z ) => H.offStones( x, z, 0.4 ) && H.floor( x, z ) < - 1.4, loop: { points: 6, radius: ( home ) => [ home.reef!.size + 1.5, home.reef!.size + 5 ] }, height: ( H ) => ( x, z, q ) => H.floor( x, z ) + 0.6 + q() * 0.5 },
		},
		{
			// schools of some sixty picking plankton in mid-water where the current runs: in
			// the passes through the reef; down to the pass's floor and out of sight by night
			name: 'fusiliers', motion: 'fish', layer: 'flow', casts: true, night: 'shelter', anatomy: SP.FUSILIER, paint: fishSkin( SP.FUSILIER_SKIN ), geometry: () => fishGeometry( SP.FUSILIER, 2 ),
			count: { by: 'water', each: 450 }, members: [ 36, 96 ],
			scale: [ 0.35, 0.48 ], speed: [ 0.3, 0.45 ], freq: [ 2.8, 3.6 ], amp: 0.08, fold: 0.7,
			clear: 1, ceiling: - 0.8, pitch: 0.3, bank: 0.6, flash: 0.25,
			formation: ( rng, _k, n ) => {

				const s = Math.cbrt( n / 60 );
				return inEllipsoid( rng, 2.4 * s, 1.6 * s, 0.8 * s );

			},
			wander: [ 0.25, 0.2, 0.12 ], wanderPeriod: [ 4, 8 ],
			// a stream: each fish sees only the water ahead and its sides (the blind cone two hundred
			// degrees), so it follows those ahead and none pulls it back; a strong alignment and
			// following, a weak attraction, cruises that differ, and the reach drawn out far along the
			// route
			school: {
				zones: [ 1, 3, 7 ], neighbours: 7, blind: 3.5,
				repel: 2.5, align: 2, attract: 0.15, target: 1, follow: 0.8, depth: 0.8, flat: 0.35,
				turn: 2.2, accel: 0.6, pitch: 0.3, wander: 0.2, renew: 0.06, flee: 4, burst: 2,
				stretch: 4, vary: 0.3, roam: 1, hide: 0, wary: 1, calm: 1.5,
			},
			home: { cell: 4, apart: 10, fits: ( H ) => ( x, z ) => H.reefPass( x, z ) >= 0.35 && shallows( H, LIT, - 3, - 9, SEEN + 8 )( x, z ) },
			course: { water: ( H ) => ( x, z ) => H.reefPass( x, z ) >= 0.2 && H.floor( x, z ) < - 2.4, loop: { points: 6, radius: [ 2.5, 7 ] }, height: ( H ) => ( x, z, q ) => Math.min( H.floor( x, z ) * 0.5 + q() * 0.6, - 1.2 ) },
		},
	];

}

// ------------------------------------------------------------------ a course

// A course (the route of a kind with `course`: a large swimmer's, or a school's target's) follows
// from the kind's body and its water alone: its bends are at least ROUTE_TURN of its lengths (a
// ray's span: its scale) round, and its whole line keeps its body's half width and ROUTE_MARGIN
// metres clear of its water's edge. A school's course keeps the school's half width clear as well,
// and bends no tighter than that half width, so the school turns round its course instead of
// folding over it. The water is first shrunk by that clearance (SwimPath.ts `Room`) and the route
// made only inside what is left, its bends rounded to the least radius or wider by construction
// (`SwimPath.rounded`); a shape that does not fit gives way to the next (`patrol`, then `loop`,
// which tries round the home, round the widest water near it, then a round there), and a home that
// fits none to the next home. Its heights keep the kind's gap over the floor
// everywhere along it, eased over two lengths. A large swimmer's group's members beside the route
// swim in lanes narrowed to what the water allows there (the room kept with the group, Pack.ts
// `PackLanes`): in a narrow stretch they string out one behind the other.
const ROUTE_TURN = 2, ROUTE_MARGIN = 0.5;
// the room's lattice (m): at most half the clearance, so what lies outside the water between its
// nodes is narrower than the clearance's half
const ROOM_CELL = 0.5;

// a kind's body's half width at its largest (m): its model's widest reach across (its fins as it
// holds them) times its largest scale
const halfWidths = new Map<string, number>();
function halfWidth( K: Kind ): number {

	let h = halfWidths.get( K.name );
	if ( h === undefined ) {

		const geometry = K.geometry();
		geometry.computeBoundingBox();
		const b = geometry.boundingBox!;
		h = Math.max( - b.min.x, b.max.x ) * K.scale[ 1 ];
		geometry.dispose();
		halfWidths.set( K.name, h );

	}
	return h;

}

// a school's half width at its largest (m): its formation's widest reach across, over its largest
// school's members
const schoolHalves = new Map<string, number>();
function schoolHalf( K: Kind ): number {

	let h = schoolHalves.get( K.name );
	if ( h === undefined ) {

		const rng = mulberry32( nameSalt( K.name ) ^ 0xacc0 ), n = K.members[ 1 ];
		h = 0;
		for ( let k = 0; k < n; k ++ ) h = Math.max( h, Math.abs( K.formation( rng, k, n ).b ) );
		schoolHalves.set( K.name, h );

	}
	return h;

}

// the clearance (m) a kind's course keeps from its water's edge (its body's half width, a school's
// too, and the margin) and the least radius of its bends (m)
const courseNeed = ( K: Kind ) => halfWidth( K ) + ( K.school ? schoolHalf( K ) : 0 ) + ROUTE_MARGIN;
const courseLeast = ( K: Kind ) => Math.max( ROUTE_TURN * K.scale[ 1 ], K.school ? schoolHalf( K ) : 0 );

// a kind's course round a home: its shapes in turn, in its water shrunk by its clearance; with the
// room it was made in
function courseRoute( H: SeaHabitat, K: Kind, home: Home, rng: Rng ): { path: SwimPath; room: Room } | null {

	const C = K.course!, need = courseNeed( K ), least = courseLeast( K );
	const bend = { least, low: ( x: number, z: number ) => H.floor( x, z ) + K.clear, high: K.ceiling, window: 2 * K.scale[ 1 ] };
	const height = C.height( H );
	const loop = C.loop && { ...C.loop, radius: typeof C.loop.radius === 'function' ? C.loop.radius( home ) : C.loop.radius, height };
	const reach = Math.max( C.patrol ? C.patrol.reach[ 1 ] + 4 * least : 0, loop ? SwimPath.loopReach( loop.radius, least ) + least : 0 ) + need + 2;
	const room = new Room( C.water( H ), home, reach, Math.min( ROOM_CELL, need / 2 ) );
	const path = ( C.patrol && SwimPath.patrol( home, rng, { ...C.patrol, height }, ( x, z ) => H.coast( x, z ), room, need, bend ) ) ||
		( loop && SwimPath.loop( home, rng, loop, room, need, bend ) );
	return path ? { path, room } : null;

}

// ------------------------------------------------------------------ the layout

// how fast a group goes along its route (m/s): its speed, times a school's roam
const drift = ( g: Group ) => g.speed * ( g.kind.school?.roam ?? 1 );

// how far a dispersed school spreads by night (times its day's formation)
const DISPERSE = 2.5;
// how far past its target's radius a school's fish may scatter from a threat (m), for its bound
const SCATTER = 6;
// how far a large swimmer may lag or swing wide of its place (m), for its bound
const PACK_SLACK = 3;

// The most swimmers the sea's life lays out on the high tier (its cost: the stepped runs' CPU time
// a frame, tools/island/sea-life-cpu.mjs); a tier's `seaLife` share (Quality.ts) takes that share of
// it. Over it, every school of the reef's ground and the flow keeps its groups and takes fewer
// fish, by one share, down to SCHOOL_LEAST of its kind's least; the leads are never thinned.
export const SWIMMER_BUDGET = 4200;
const SCHOOL_LEAST = 0.5;

// the groups of `list`'s kinds on a habitat: each kind's routes and each route's members' count,
// then the counts thinned to the budget (`share` of SWIMMER_BUDGET), then each route's members
function* layout( H: SeaHabitat, list: readonly Kind[], share = 1 ): Generator<void, Group[]> {

	const groups: Group[] = [];
	const laid: { K: Kind; route: Route; n: number }[] = [];
	for ( const K of list ) {

		const want = wanted( H, K ), salt = nameSalt( K.name );
		const routes = K.home ? yield* homeRoutes( H, K, salt, want ) : yield* rings( H, K, salt, want );
		for ( const route of routes ) laid.push( { K, route, n: Math.round( between( route.rng, [ K.members[ 0 ], K.members[ 1 ] + 0.49 ] ) ) } );

	}
	// (over the budget: the schools' share that brings the total to it, each school no fewer than
	// its floor)
	const budget = SWIMMER_BUDGET * share, total = laid.reduce( ( a, l ) => a + l.n, 0 );
	const thin = ( l: { K: Kind } ) => !! l.K.school;
	const fixed = laid.reduce( ( a, l ) => a + ( thin( l ) ? 0 : l.n ), 0 );
	if ( total > budget ) {

		// the share by bisection: the thinned schools' total is monotone in it
		const at = ( s: number ) => laid.reduce( ( a, l ) => a + ( thin( l ) ? Math.max( Math.ceil( SCHOOL_LEAST * l.K.members[ 0 ] ), Math.round( l.n * s ) ) : 0 ), 0 );
		let lo = 0, hi = 1;
		for ( let k = 0; k < 30; k ++ ) {

			const mid = ( lo + hi ) / 2;
			if ( fixed + at( mid ) > budget ) hi = mid; else lo = mid;

		}
		for ( const l of laid ) if ( thin( l ) ) l.n = Math.max( Math.ceil( SCHOOL_LEAST * l.K.members[ 0 ] ), Math.round( l.n * lo ) );

	}
	for ( const { K, route, n } of laid ) {

		const salt = nameSalt( K.name ), { path, rng, home, room: lanes } = route;
		{

			const members: Member[] = [];
			for ( let k = 0; k < n; k ++ ) {

				const f = K.formation( rng, k, n );
				const wf = TAU / between( rng, K.wanderPeriod );
				// (members given an offset share it, and their period with it: a pair breathes together)
				const period = ! K.period ? 1 : f.offset === undefined ? between( rng, K.period ) : between( mulberry32( Math.round( f.offset * 1e3 ) + salt ), K.period );
				members.push( {
					a: f.a, b: f.b, c: f.c,
					wa: K.wander[ 0 ] * ( 0.5 + rng() ), wb: K.wander[ 1 ] * ( 0.5 + rng() ), wc: K.wander[ 2 ] * ( 0.5 + rng() ),
					wf, pa: rng() * TAU, pb: rng() * TAU, pc: rng() * TAU,
					scale: between( rng, K.scale ), freq: between( rng, K.freq ), phase: rng() * TAU,
					period, offset: f.offset ?? rng() * period,
				} );

			}
			const across = Math.max( ...members.map( ( m ) => Math.abs( m.b ) + m.wb ) );
			// (a member keeps within its place's reach of the route, and above it no higher than
			// the surface, below no lower than the floor under it, some 10 m)
			// (a school spread by night reaches DISPERSE times as far)
			const up = Math.max( ...members.map( ( m ) => Math.abs( m.c ) + m.wc ) ), b = path.bound;
			const reach = K.night === 'disperse' ? DISPERSE : 1;
			// a school's target pulls nothing within its radius: the formation's root-mean-square
			// reach, a little widened (a fish steering itself strays past its place, and a threat
			// scatters it: SCATTER more)
			const radius = 1.3 * Math.sqrt( members.reduce( ( r, m ) => r + m.a * m.a + m.b * m.b, 0 ) / n );
			// (a large swimmer strays from its place by its following's lag: PACK_SLACK more)
			const stepped = !! K.course && ! K.school;
			const need = K.course ? courseNeed( K ) : undefined, least = K.course ? courseLeast( K ) : undefined;
			const bound = new THREE.Sphere( new THREE.Vector3( b.x, b.y, b.z ), b.r + Math.hypot( across, up ) * reach + 10 + ( K.school ? radius * reach * K.school.stretch + SCATTER : 0 ) + ( stepped ? PACK_SLACK : 0 ) );
			const speed = between( rng, K.speed ), s0 = rng() * path.length;
			// each fish cruises near the group's speed (hashes, not the group's stream, so the kinds'
			// draws stay as they were); the school's seed is its kind's and its route's
			// (a fish's place along a run of the route, for a kind that strings out: its place along
			// the formation)
			const most = Math.max( 1e-6, ...members.map( ( m ) => Math.abs( m.a ) ) );
			const school = K.school && new School( members.map( ( m, k ) => ( { scale: m.scale, freq: m.freq, cruise: speed * ( 1 + K.school!.vary * ( hash3i( k, 7, salt ) - 0.5 ) ), slot: m.a / most } ) ), K.school, ( salt * 131 + Math.round( path.length * 16 ) ) | 0 );
			// a kind of large swimmers: each member stepped, all at the group's cruise (a forager's, the
			// speed that covers its period's way in its share of it swimming on), the first leading
			const cruise = speed / ( K.probe?.move ?? 1 );
			const pack = stepped ? new Pack( members.map( ( m ) => ( { scale: m.scale, cruise, freq: m.freq, a: m.a, b: m.b, c: m.c, wa: m.wa, wb: m.wb, wc: m.wc, wf: m.wf, pa: m.pa, pb: m.pb, pc: m.pc } ) ), path, K.pitch, { room: lanes!, need: need! } ) : undefined;
			groups.push( { kind: K, path, speed, s0, members, bound, home, school: school || undefined, radius, pack, need, least } );
			yield;

		}

	}
	return groups;

}

// the offshore kinds' rings round the island, a few tries each
function* rings( H: SeaHabitat, K: Kind, salt: number, count: number ): Generator<void, Route[]> {

	const out: Route[] = [];
	for ( let k = 0; k < count * 4 && out.length < count; k ++ ) {

		const rng = mulberry32( 0x0ff5 + salt * 97 + k );
		const path = K.route!( H, H.centre, rng );
		if ( path ) out.push( { path, rng } );
		yield;

	}
	return out;

}

/** A group's course as the headless check reads it: its kind's water, the clearance (m) and least
 * bend (m) it was made to, and its route. */
export interface Course { water: Fits; need: number; least: number; path: SwimPath }

/** What the layout gives each kind on a habitat: the groups it asks for, the groups it gets and
 * their members (tools/island/verify-sea-life.mjs). */
export interface SeaLifeCensus { name: string; wanted: number; groups: number; members: number }

/** The layout's census on a habitat, without anything drawn. */
export function seaLifeCensus( H: SeaHabitat ): SeaLifeCensus[] {

	const list = kinds(), groups = runSteps( layout( H, list ) );
	return list.map( ( K ) => {

		const own = groups.filter( ( g ) => g.kind === K );
		return { name: K.name, wanted: wanted( H, K ), groups: own.length, members: own.reduce( ( n, g ) => n + g.members.length, 0 ) };

	} );

}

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

// a stepped group as it runs (a school, or a pack of large swimmers): its group, its simulation, its
// water, a school's target at the last step and the nearest threat to that (m, level), its grid's
// offset (a share of a step) and where the last advance's frame lies between its last two steps
// (0 .. 1)
interface Run { g: Group; sim: School | Pack; water: SchoolWater; target?: SchoolTarget; rhythm?: PackRhythm; closest: number; offset: number; between: number }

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
			// (a reef kind's refuge: among its stone's colonies, as its night's place)
			const reef = g.home?.reef;
			const target: SchoolTarget = {
				x: 0, y: 0, z: 0, hx: 0, hz: 1, radius: g.radius, spread: 1, pace: 1,
				refuge: !! reef, rx: g.home?.x ?? 0, ry: reef ? reef.top - 0.3 : 0, rz: g.home?.z ?? 0,
				half: 0, lx: new Float64Array( LINE ), lz: new Float64Array( LINE ),
			};
			this.runs.push( { g, sim: g.school, water: water( g.kind ), target, closest: Infinity, offset: 0, between: 0 } );

		}
		for ( const g of this.groups ) if ( g.pack ) this.runs.push( { g, sim: g.pack, water: water( g.kind ), rhythm: this.rhythm( g ), closest: Infinity, offset: 0, between: 0 } );
		this.runs.forEach( ( S, j ) => {

			S.offset = j / this.runs.length;
			this.runOf.set( S.g, S );

		} );
		this.threatGroups = this.groups.filter( ( g ) => g.kind.threat );
		for ( const g of this.threatGroups ) for ( let k = 0; k < g.members.length; k ++ ) this.threats.push( { x: 0, y: 0, z: 0, hx: 0, hz: 1, reach: g.kind.threat! } );

	}

	/** A scene jump: the next advance starts the stepped groups again at its time. */
	reset(): void {

		this.restartDue = true;

	}

	/** Takes the stepped groups to scene time `time`: the steps it crosses on each one's grid of steps
	 * (none paused), taken in the order of their times on the clock (whatever the frames, a school
	 * stepping at a time reads the large swimmers stepped to it), or a fresh start WARMUP steps back
	 * and the steps from there, after a reset, a clock set back or one moved on more than CATCHUP
	 * steps. `night`, the night's share to read the night's places by. */
	advance( time: number, night = this.night ): void {

		this.night = night;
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
		for ( const S of this.runs ) {

			const g = S.g, k = Math.floor( time * RATE - S.offset ) - WARMUP, t = ( k + S.offset ) * SIM_STEP;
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

		const t = ( S.sim.stepNumber + 1 + S.offset ) * SIM_STEP;
		if ( S.g.pack ) {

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

		}
		const g = S.g, target = S.target!, K = g.kind, T = K.school!, H = this.habitat, q = this.at;
		const s = g.s0 + drift( g ) * t;
		g.path.at( s, q );
		const floor = H.floor( q.x, q.z ) + K.clear;
		target.x = q.x; target.z = q.z; target.hx = q.hx; target.hz = q.hz;
		target.y = Math.min( K.ceiling, Math.max( floor, q.y ) );
		target.spread = this.spread( K );
		target.radius = g.radius;
		target.pace = 1;
		// (a kind that strings out: the run of its route, the radius times the stretch less one
		// either way of the point)
		target.half = g.radius * ( T.stretch - 1 );
		if ( target.half > 0 ) for ( let j = 0; j < LINE; j ++ ) {

			const p = g.path.at( s + ( 2 * j / ( LINE - 1 ) - 1 ) * target.half, this.station );
			target.lx[ j ] = p.x; target.lz[ j ] = p.z;

		}
		const n = this.night;
		if ( n > 0 && ( K.night === 'shelter' || K.night === 'rest' ) ) {

			// by night: into the reef (its refuge), or down to the floor at the route's start, drawn
			// in and slowed, by the night's share (as `where` takes a routed kind there)
			let sx: number, sy: number, sz: number;
			if ( K.night === 'shelter' && target.refuge ) {

				sx = target.rx; sy = target.ry; sz = target.rz;

			} else {

				const st = g.path.at( g.s0, this.station );
				sx = st.x; sz = st.z; sy = H.floor( sx, sz ) + K.clear * 0.5;
				const hx = target.hx + ( st.hx - target.hx ) * n, hz = target.hz + ( st.hz - target.hz ) * n, hl = Math.hypot( hx, hz ) || 1;
				target.hx = hx / hl; target.hz = hz / hl;

			}
			target.x += ( sx - target.x ) * n; target.y += ( sy - target.y ) * n; target.z += ( sz - target.z ) * n;
			target.radius = g.radius * ( 1 - 0.7 * n );
			target.pace = 1 - 0.8 * n;
			// (the run drawn in to the night's place with it)
			for ( let j = 0; j < LINE; j ++ ) {

				target.lx[ j ] += ( sx - target.lx[ j ] ) * n; target.lz[ j ] += ( sz - target.lz[ j ] ) * n;

			}
			target.half *= 1 - n;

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
			return { name: g.kind.name, layer: g.kind.layer, prey: g.kind.prey ?? [], drawn: ! ( g.kind.night === 'shelter' && this.night >= 1 ), xz };

		} );

	}

	/** Each kind's name, layer and water (its course's; none for a kind without one), for the census. */
	kindWaters(): { name: string; layer: Layer; water: Fits | null }[] {

		return this.kinds.map( ( K ) => ( { name: K.name, layer: K.layer, water: K.course ? K.course.water( this.habitat ) : null } ) );

	}

	/** How many of each kind swim (the diagnostics). */
	counts(): Record<string, number> {

		const out: Record<string, number> = {};
		for ( const g of this.groups ) out[ g.kind.name ] = ( out[ g.kind.name ] ?? 0 ) + g.members.length;
		return out;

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
	packStates(): ( { name: string; state: Float64Array; stride: number; scales: number[]; clear: number; ceiling: number; shelters: boolean } & Course )[] {

		return this.runs.filter( ( S ) => S.g.pack ).map( ( { g } ) => ( { name: g.kind.name, state: g.pack!.state, stride: STRIDE, scales: g.members.map( ( m ) => m.scale ), clear: g.kind.clear, ceiling: g.kind.ceiling, shelters: g.kind.night === 'shelter', ...this.course( g )! } ) );

	}

	private course( g: Group ): Course | undefined {

		return g.kind.course && { water: g.kind.course.water( this.habitat ), need: g.need!, least: g.least!, path: g.path };

	}

	protected readonly p0 = { x: 0, y: 0, z: 0 };
	protected readonly p1 = { x: 0, y: 0, z: 0 };
	protected readonly sample: FishState = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, phase: 0, curve: 0, alarm: 0 };

	// a dispersing school's spread at the night's share (1 by day)
	protected spread( K: Kind ): number {

		return K.night === 'disperse' ? 1 + ( DISPERSE - 1 ) * this.night : 1;

	}

	// the member's place at time t on its route, in its formation, into `out` (a routed kind's place,
	// and a stepped group's start); leaves the route's point in `at` and its heading in `hx`, `hz`
	protected where( g: Group, m: Member, t: number, out: { x: number; y: number; z: number } ): void {

		const K = g.kind, H = this.habitat, q = this.at, k = this.spread( K );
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
		y = Math.min( y, K.ceiling );
		if ( K.breathe ) y = Math.max( this.breathed( K, m, t, y ), floor );
		this.hx = q.hx; this.hz = q.hz;
		const n = this.night;
		if ( n > 0 && ( K.night === 'shelter' || K.night === 'rest' ) ) {

			// by night: in the reef among its colonies (its place in the formation drawn in), or
			// settled on the floor at its place on the route, with that place's heading; eased
			// there by the night's share
			let sx: number, sy: number, sz: number;
			const reef = g.home?.reef;
			if ( K.night === 'shelter' && reef ) {

				sx = g.home!.x + m.a * 0.2; sz = g.home!.z + m.b * 0.2; sy = reef.top - 0.3 + m.c * 0.2;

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
	private rhythm( g: Group ): PackRhythm {

		const K = g.kind, H = this.habitat, ms = g.members, home = g.home, reef = home?.reef;
		return {
			height: ( i, y, t, x, z ) => {

				const h = K.breathe ? this.breathed( K, ms[ i ], t, y ) : y;
				return K.night === 'rest' ? h + ( H.floor( x, z ) + 0.5 * K.clear - h ) * this.night : h;

			},
			pace: ( i, t ) => ( 1 - this.probing( K, ms[ i ], t ) ) * ( K.night === 'rest' ? 1 - this.night : K.night === 'shelter' ? 1 - 0.8 * this.night : 1 ),
			place: ( i, _t, out ) => {

				if ( K.night !== 'shelter' || ! reef || this.night <= 0 ) return 0;
				const m = ms[ i ];
				out.x = home!.x + m.a * 0.2; out.y = reef.top - 0.3 + m.c * 0.2; out.z = home!.z + m.b * 0.2;
				return this.night;

			},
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
		// (the members that give a light are a kind's that is never thinned, but their groups are new)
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
		this.advance( time, elevation === undefined ? 0 : nightShare( elevation ) );
		for ( const m of this.meshes ) m.begin();
		if ( view ) this.frustum.setFromProjectionMatrix( view );
		for ( const g of this.groups ) {

			// a group in the reef by night, or wholly out of view, is neither drawn nor casts a shadow
			if ( g.kind.night === 'shelter' && this.night >= 1 ) continue;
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
		if ( K.night === 'rest' && this.night > 0 ) P.amp *= 1 - 0.75 * this.night;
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
