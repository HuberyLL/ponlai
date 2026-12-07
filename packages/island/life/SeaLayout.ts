import * as THREE from 'three/webgpu';
import { mulberry32, hash3i, type Rng } from '../../render/data.ts';
import type { SeaHabitat } from './SeaHabitat.ts';
import { SwimPath, Room, type Fits } from './SwimPath.ts';
import { Pack } from './Pack.ts';
import { School } from './Schools.ts';
import { between, nameSalt, kinds, type Kind, type Home, type Member } from './SeaKinds.ts';
import { runSteps } from '../../render/index.ts';

// How many of the sea's life there are and where they swim (`layout`).
//
// The layout gives each kind's groups on a habitat, their homes, their routes and their members.
// How many: the kinds fall in three layers (SeaKinds.ts `Layer`), each counted by its own measure
// (`Count`): the reef's ground (the chromis, the parrotfish) by the reefs (`reefPatches`: one group
// of chromis on every reef, a group of parrotfish on every third), the flow (the schools of open
// water and the jellies) by the area of the water each kind swims, the leads (the large animals) by
// the coast's length. Each kind's homes are kept apart, so its groups are too. Over the swimmers'
// budget (SWIMMER_BUDGET, the share the tier's `seaLife` takes), each school keeps its place and
// takes fewer fish; the leads are never thinned. The values were set against the ecology's census
// (tools/island/verify-sea-life.mjs `--ecology`; docs/design/life-and-islanders.md, How many).
//
// Where: every kind's homes are cells of a world-anchored grid whose jittered point lies in its
// habitat (SeaHabitat.ts candidates), or the reefs, taken in a hash's order and kept apart. The
// habitats are the reef platform's zones, and the homes keep to the part of them the island's view
// shows, out of the shore's shade where their ground allows (SeaKinds.ts, LIT and SEEN). A group
// swims a closed route round its home: a course (a kind with `course`: the schools and the large
// swimmers), made from the kind's body, a school's width and its water alone (`courseRoute`,
// below), along the shore from the home or round it; the jellies' drift, a loop through its habitat
// round its home (SwimPath.ts `around`); the whale shark, a ring round the island past its outline
// (`ring`). All of it is a function of the land and fixed seeds; each kind's seeds are salted by a
// hash of its name, so adding or removing a kind leaves the others' places.

const TAU = Math.PI * 2;

// a group's route, its speed and start along it, its members' places and wander; a sphere round
// everywhere its members can be (`bound`); the home its route runs round, if any
// a schooling kind's group also steers each member in a stepped simulation (Schools.ts), toward its
// target (`target`) within the target's radius (`radius`, m)
// a kind of large swimmers' group steps them instead (Pack.ts); a course is made keeping `need`
// metres of its water clear, its bends `least` metres round or wider (`courseRoute`)
// a kind that shelters in the reef by night has its refuge there (`refugeOf`)
export interface Group { kind: Kind; path: SwimPath; speed: number; s0: number; members: Member[]; bound: THREE.Sphere; home?: Home; school?: School; radius: number; pack?: Pack; need?: number; least?: number; refuge?: { x: number; y: number; z: number } }

// how far from its home a kind that shelters by night and has no reef for a home finds its refuge (m)
const REFUGE_REACH = 20;

// the refuge of a kind that shelters in the reef by night: its home's reef, among its colonies; for a
// home that is no reef (a pass's fish), the nearest of the reef's places (SeaHabitat.ts: a body's
// foot, its crevices at the floor; a stone that holds life or a point on a body's top, among the
// colonies); none within REFUGE_REACH, none
function refugeOf( H: SeaHabitat, K: Kind, home: Home | undefined ): Group[ 'refuge' ] {

	if ( K.night !== 'shelter' || ! home ) return undefined;
	if ( home.reef ) return { x: home.x, y: home.reef.top - 0.3, z: home.z };
	let best: Group[ 'refuge' ], bd = REFUGE_REACH;
	const consider = ( x: number, z: number, y: () => number ) => {

		const d = Math.hypot( x - home.x, z - home.z );
		if ( d < bd ) { bd = d; best = { x, y: y(), z }; }

	};
	for ( const f of H.feet ) consider( f.x, f.z, () => H.bed( f.x, f.z ) + 0.2 );
	for ( const r of H.reefs ) consider( r.x, r.z, () => r.y + r.sy - 0.3 );
	for ( const h of H.heads ) consider( h.x, h.z, () => h.top - 0.3 );
	return best;

}

// a group's route, the stream its members are drawn from, and the home it runs round
export interface Route { path: SwimPath; rng: Rng; home?: Home; room?: Room }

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
export function wanted( H: SeaHabitat, K: Kind ): number {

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
export const ROOM_CELL = 0.5;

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
export const courseNeed = ( K: Kind ) => halfWidth( K ) + ( K.school ? schoolHalf( K ) : 0 ) + ROUTE_MARGIN;
export const courseLeast = ( K: Kind ) => Math.max( ROUTE_TURN * K.scale[ 1 ], K.school ? schoolHalf( K ) : 0 );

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
export const drift = ( g: Group ) => g.speed * ( g.kind.school?.roam ?? 1 );

// how far a dispersed school spreads by night (times its day's formation)
export const DISPERSE = 2.5;
// how far past its target's radius a school's fish may scatter from a threat (m), for its bound
export const SCATTER = 6;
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
export function* layout( H: SeaHabitat, list: readonly Kind[], share = 1 ): Generator<void, Group[]> {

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
			const school = K.school && new School( members.map( ( m, k ) => ( { scale: m.scale, freq: m.freq, cruise: speed * ( 1 + K.school!.vary * ( hash3i( k, 7, salt ) - 0.5 ) ), slot: m.a / most } ) ), K.school, ( salt * 131 + Math.round( path.length * 16 ) ) | 0, !! K.hovers );
			// a kind of large swimmers: each member stepped, all at the group's cruise (a forager's, the
			// speed that covers its period's way in its share of it swimming on), the first leading
			const cruise = speed / ( K.probe?.move ?? 1 );
			const pack = stepped ? new Pack( members.map( ( m ) => ( { scale: m.scale, cruise, freq: m.freq, a: m.a, b: m.b, c: m.c, wa: m.wa, wb: m.wb, wc: m.wc, wf: m.wf, pa: m.pa, pb: m.pb, pc: m.pc } ) ), path, K.pitch, { room: lanes!, need: need! } ) : undefined;
			// (its bound reaches its refuge, which a pass's fish find off their route)
			const refuge = refugeOf( H, K, home );
			if ( refuge ) bound.radius = Math.max( bound.radius, bound.center.distanceTo( new THREE.Vector3( refuge.x, refuge.y, refuge.z ) ) + radius + 4 );
			groups.push( { kind: K, path, speed, s0, members, bound, home, school: school || undefined, radius, pack, need, least, refuge } );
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

