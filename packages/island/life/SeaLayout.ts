import * as THREE from 'three/webgpu';
import { mulberry32, hash3i, type Rng } from '../../render/data.ts';
import { HEAD_AREA, type SeaHabitat } from './SeaHabitat.ts';
import { SwimPath, Room, type Fits } from './SwimPath.ts';
import { Pack } from './Pack.ts';
import { School } from './Schools.ts';
import { NAV_MARGIN } from './SeaMind.ts';
import { between, nameSalt, kinds, courseWater, type Kind, type Home, type Member } from './SeaKinds.ts';
import { runSteps } from '../../render/data.ts';
import { waterlines } from '../world/Beach.ts';

// How many of the sea's life there are and where they swim (`layout`).
//
// The layout gives each kind's groups on a habitat, their homes, their routes and their members.
// How many: the kinds fall in three layers (SeaKinds.ts `Layer`), each counted by its own measure
// (`Count`): the reef's ground (the chromis, the parrotfish) by the reef's area (its tops and its
// stones, so the reef's flats hold most; the chromis a group on every reef as well, `reefPatches`,
// each reef taking one before the area's share is laid out), the flow (the schools of open
// water) by the area of the water each kind swims, the leads (the large animals) by the coast's
// length (the turtles by the seagrass's area); the jellies one bloom an island, its size by
// the island's flat land (SeaKinds.ts JELLY_EACH). No budget caps the total: every group
// gets its kind's members, on every tier, so a school of silversides keeps its hundreds and a large
// island has more of them. The counts are set by how the sea looks; what they cost is the groups
// in view (drawn) and the stepped runs (CPU time a frame, tools/island/sea-life-cpu.mjs).
// The values were set against the ecology's census (tools/island/verify-sea-life.mjs `--ecology`;
// docs/design/life-and-islanders.md, How many).
//
// Where: every kind's homes are cells of a world-anchored grid whose jittered point lies in its
// habitat (SeaHabitat.ts candidates), or the reefs. Each kind takes them farthest first
// (`homeRoutes`): every next home the candidate farthest from the homes laid so far, its own kind's
// and its layer's, so a kind's groups lie evenly over the whole of its habitat, near the shore and
// far out alike, staggered with the other kinds of its layer (a kind with a group on every reef
// takes one on each reef first); the prey are laid out before their predators (LAY_ORDER). The
// habitats are the reef platform's zones, and the homes lie anywhere on the shallows their ground
// allows (SeaKinds.ts). A group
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

// the homes of different kinds of one spread (`spreadOf`) keep CROSS_APART metres apart, so the
// kinds lie staggered instead of heaped together; in choosing the farthest candidate, a home of
// another kind of the spread counts as CROSS_NEAR times nearer than it is (its own kind's spacing
// first, the layer's after)
const CROSS_APART = 8, CROSS_NEAR = 0.5;
// a candidate's distance from its habitat's edge counts as a home this many times as far away
const EDGE_MIRROR = 2;

// the distance of each of `of` from the edge of its habitat (m): to the nearest cell of the
// candidates' grid that holds none (its jittered point is outside), searched out to `most` metres
function edgeOf( cands: readonly { x: number; z: number }[], of: readonly { x: number; z: number }[], cell: number, most: number ): Float64Array {

	const key = ( i: number, j: number ) => ( i + 32768 ) * 65536 + ( j + 32768 );
	const held = new Set( cands.map( ( c ) => key( Math.floor( c.x / cell ), Math.floor( c.z / cell ) ) ) );
	const R = Math.ceil( most / cell );
	return Float64Array.from( of, ( c ) => {

		const ci = Math.floor( c.x / cell ), cj = Math.floor( c.z / cell );
		let best = most;
		for ( let dj = - R; dj <= R; dj ++ ) for ( let di = - R; di <= R; di ++ ) {

			if ( held.has( key( ci + di, cj + dj ) ) ) continue;
			best = Math.min( best, Math.hypot( ( ci + di + 0.5 ) * cell - c.x, ( cj + dj + 0.5 ) * cell - c.z ) );

		}
		return best;

	} );

}
// how far a predator perceives prey (m, from its leader to the prey group's centre: SeaMotion.ts, its
// hunts)
export const PERCEIVE = 15;
// a predator's home looks for PREY_LEAST prey groups that come within PERCEIVE metres of its route:
// those it perceives as it patrols (a group's route, or the water it roams round its home)
const PREY_LEAST = 4;

// what a kind's homes are spread with: the kinds of its layer, the glowing ones (the jellies) apart
export const spreadOf = ( K: Kind ) => K.light ? 'glow' : K.layer;

// the homes laid out so far: each its kind's name and spread, its route and how far that strays
// from the home at most, and how far from the home it roams (SeaMind.ts `Ways.roam`, its range
// where it has none)
interface Laid { placed: { name: string; spread: string; x: number; z: number; path: SwimPath; span: number; roam: number }[] }

// how far from its home a predator's route reaches (m): its patrol's or its loop's farthest
function routeReach( K: Kind ): number {

	const C = K.course, loop = C?.loop && typeof C.loop.radius !== 'function' ? C.loop.radius[ 1 ] : 0;
	return Math.max( C?.patrol ? C.patrol.reach[ 1 ] : 0, loop );

}

// The homes of a kind, each with its own stream, and the route from each until `count` are made (a
// step a route, all run at once). The homes are taken farthest first: each next home is the free
// candidate (kept `apart` from its own kind and CROSS_APART from its spread's other kinds) farthest
// from the homes laid so far, its own kind's at their distance and its spread's other kinds' at
// CROSS_NEAR of theirs (`nearest`), the hash's order kept among equals; the first a kind takes is
// its best ranked (`rank`), or the one farthest from its spread's, or the hash's first. For the
// flow's schools the edge of its habitat counts as a home's mirror: a candidate EDGE_MIRROR times its distance from the edge
// (`edgeOf`) from one, so the homes keep in from the edge (the farthest points of a shape alone lie
// on its edge, a pass's fish at the reef's crest) and the homes, the edge's mirrors among them, lie
// some one spacing apart (the leads keep to the edge: their patrols run along the shore, where the
// views stand). So the homes
// lie as evenly over the habitat as its shape allows (farthest-point sampling: Eldar et al., "The
// farthest point strategy for progressive image sampling", IEEE TIP, 1997), wherever the coast is.
// A kind with a group on every reef (`Count.every`) takes the first candidate of each reef first
// (`homeCands`), then the rest farthest first. A candidate whose route does not fit is passed over.
// A predator settles only where its prey suffice: a home is taken only if its route comes within
// PERCEIVE of PREY_LEAST prey groups, of a route or of the water a group roams round its home (most
// of the day a group roams: SeaMotion.ts `roam`); where none does, the coast holds fewer of the kind
// than its count wants (its prey bound its numbers).
function* homeRoutes( H: SeaHabitat, K: Kind, salt: number, count: number, laid: Laid ): Generator<void, Route[]> {

	const out: Route[] = [];
	if ( count <= 0 || ! K.home ) return out;
	const cands = homeCands( H, K, salt ), spread = spreadOf( K );
	const taken: { x: number; z: number }[] = [];
	const prey = K.prey ? laid.placed.filter( ( p ) => K.prey!.includes( p.name ) ) : [], reach = routeReach( K ) + PERCEIVE;
	const place = ( c: Home, r: { path: SwimPath; room?: Room; rng: Rng } ) => {

		const b = r.path.bound;
		taken.push( c );
		laid.placed.push( { name: K.name, spread, x: c.x, z: c.z, path: r.path, span: Math.hypot( b.x - c.x, b.z - c.z ) + b.r, roam: K.ways ? K.ways.roam ?? K.ways.range : 0 } );
		out.push( { path: r.path, rng: r.rng, home: { x: c.x, z: c.z, reef: c.reef }, room: r.room } );

	};
	const tryHome = function* ( c: Home & { seed: number } ): Generator<void, boolean> {

		const rng = mulberry32( c.seed ^ 0x51ea );
		const made = K.course ? courseRoute( H, K, c, rng ) : K.route!( H, c, rng );
		yield;
		if ( ! made ) return false;
		const r = made instanceof SwimPath ? { path: made, rng } : { ...made, rng };
		if ( K.prey && prey.filter( ( p ) => r.path.near( p.x, p.z, PERCEIVE + p.roam ) || r.path.meets( p.path, PERCEIVE ) ).length < PREY_LEAST ) return false;
		place( c, r );
		return true;

	};
	// (a predator's candidates: those whose route could come near PREY_LEAST prey groups, which bounds
	// what one meets)
	const open = cands.filter( ( c ) => ! K.prey || prey.filter( ( p ) => Math.hypot( p.x - c.x, p.z - c.z ) <= reach + Math.max( p.span, p.roam ) ).length >= PREY_LEAST );
	// each candidate's distance to the nearest home laid (its own kind's whole, its spread's other
	// kinds' times CROSS_NEAR), kept up to date as homes are laid; and whether it is out (taken, too
	// near a home, or its route did not fit)
	const nearest = new Float64Array( open.length ).fill( Infinity ), gone = new Uint8Array( open.length );
	const others = laid.placed.filter( ( o ) => o.spread === spread && o.name !== K.name );
	const near = ( k: number, x: number, z: number, own: boolean ) => {

		const d = Math.hypot( open[ k ].x - x, open[ k ].z - z );
		if ( own ? d < K.home!.apart : d < CROSS_APART ) gone[ k ] = 1;
		nearest[ k ] = Math.min( nearest[ k ], own ? d : d / CROSS_NEAR );

	};
	for ( const o of others ) for ( let k = 0; k < open.length; k ++ ) near( k, o.x, o.z, false );
	if ( 'cell' in K.home && spread === 'flow' ) {

		const edge = edgeOf( cands, open, K.home.cell, 64 );
		for ( let k = 0; k < open.length; k ++ ) nearest[ k ] = Math.min( nearest[ k ], EDGE_MIRROR * edge[ k ] );

	}
	const rank = 'rank' in K.home ? K.home.rank?.( H ) : undefined;
	const ranks = rank ? open.map( ( c ) => rank( c.x, c.z ) ) : null;
	// (a kind with a group on every reef: its leading candidates, one a reef, first)
	const leads = 'reef' in K.home && K.count.every ? cands.filter( ( c ) => c.lead ).length : 0;
	let tried = 0;
	while ( out.length < count && tried < open.length ) {

		let best = - 1;
		for ( let k = 0; k < open.length; k ++ ) {

			if ( gone[ k ] ) continue;
			if ( k < leads ) { best = k; break; }
			if ( best < 0 ) { best = k; continue; }
			const better = ranks && out.length === 0 ? ranks[ k ] > ranks[ best ] : nearest[ k ] > nearest[ best ];
			if ( better ) best = k;

		}
		if ( best < 0 ) break;
		gone[ best ] = 1; tried ++;
		if ( yield* tryHome( open[ best ] ) ) for ( let k = 0; k < open.length; k ++ ) near( k, open[ best ].x, open[ best ].z, true );

	}
	return out;

}

// a kind's candidate homes, in a hash's order: a reef kind's the stones that hold life and the reef
// bodies' tops (or their feet) that its `fits` keeps, for a kind with a group on every reef
// (`Count.every`) one on each reef first (`reefPatches`); another's the cells of its grid whose point
// lies in its habitat. Those first ones are marked `lead`; `homeRoutes` takes the rest farthest
// first, so a kind's second group goes to the reef's flats before the many small reefs of stones at
// the cliffs' feet each get theirs.
function homeCands( H: SeaHabitat, K: Kind, salt: number ): ( Home & { seed: number; lead?: boolean } )[] {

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

		if ( K.count.every && c.patch >= 0 && ! first.has( c.patch ) ) {

			first.add( c.patch );
			lead.push( c );

		} else rest.push( c );

	}
	return [ ...lead.map( ( { x, z, reef, seed } ) => ( { x, z, reef, seed, lead: true } ) ), ...rest.map( ( { x, z, reef, seed } ) => ( { x, z, reef, seed, lead: false } ) ) ];

}

// The reefs as one sees them: the stones that hold life and the points on the reef bodies' tops,
// joined into one reef wherever two lie within PATCH_LINK metres (single linkage), so a body's tops
// and the stones heaped together are one reef each. A kind counted with `every` has a group on each
// (`homeCands`, `wanted`).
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

// The coast's stations: points on the shore every `spacing` metres of the coast, each with its
// normal toward the sea (the coast's distance's slope) and its heading about the island's centre.
// The shore is every closed waterline of the coast's distance over the shore's field (world/Beach.ts
// `waterlines`): a ring island's outer coast and its lagoon's shore alike, the longest first; a line
// shorter than `spacing` (a rock awash) has none. Each line takes as many stations as fit, at equal
// lengths along it. The census's views stand on them (tools/island/verify-sea-life.mjs), and the
// coast's stretches (`stretchOf`) are cut at them.
export interface CoastStation { x: number; z: number; nx: number; nz: number; angle: number }
const stationCache = new WeakMap<SeaHabitat, Map<number, CoastStation[]>>();
export function coastStations( H: SeaHabitat, spacing: number ): CoastStation[] {

	let byStep = stationCache.get( H );
	if ( ! byStep ) stationCache.set( H, byStep = new Map() );
	const kept = byStep.get( spacing );
	if ( kept ) return kept;
	const out: CoastStation[] = [], c = H.centre, e = 0.5;
	for ( const line of waterlines( ( x, z ) => H.coast( x, z ), H.bounds ) ) {

		// (the closed line's lengths, and a station each `spacing` along it, spread evenly)
		const n = line.length / 2, lens = [ 0 ];
		for ( let k = 1; k <= n; k ++ ) lens.push( lens[ k - 1 ] + Math.hypot( line[ 2 * ( k % n ) ] - line[ 2 * k - 2 ], line[ 2 * ( k % n ) + 1 ] - line[ 2 * k - 1 ] ) );
		const total = lens[ n ];
		if ( total < spacing ) continue;
		const m = Math.round( total / spacing );
		let k = 0;
		for ( let j = 0; j < m; j ++ ) {

			const s = j * total / m;
			while ( lens[ k + 1 ] < s ) k ++;
			const f = ( s - lens[ k ] ) / Math.max( 1e-9, lens[ k + 1 ] - lens[ k ] ), q = ( k + 1 ) % n;
			const x = line[ 2 * k ] + ( line[ 2 * q ] - line[ 2 * k ] ) * f, z = line[ 2 * k + 1 ] + ( line[ 2 * q + 1 ] - line[ 2 * k + 1 ] ) * f;
			const gx = H.coast( x + e, z ) - H.coast( x - e, z ), gz = H.coast( x, z + e ) - H.coast( x, z - e ), gl = Math.hypot( gx, gz ) || 1;
			out.push( { x, z, nx: gx / gl, nz: gz / gl, angle: ( Math.atan2( x - c.x, z - c.z ) + TAU ) % TAU } );

		}

	}
	byStep.set( spacing, out );
	return out;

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
	else if ( C.by === 'meadow' ) measure = H.meadowArea;
	else if ( C.by === 'island' ) measure = 1;
	else if ( C.by === 'water' ) {

		const water = C.water ? C.water( H ) : K.course ? courseWater( H, K ) : null;
		measure = water ? waterArea( H, water ) : 0;

	} else {

		// (the reef its homes may take: the stones and the tops its `fits` keeps, each stone's
		// footprint, some 1.2 times its size round its centre, and each top's HEAD_AREA; and the reefs
		// they make, for `every`)
		const kept = K.home && 'reef' in K.home && K.home.fits ? K.home.fits( H ) : () => true, P = reefPatches( H );
		const some = new Set<number>();
		let area = 0;
		H.reefs.forEach( ( r, k ) => { if ( kept( r.x, r.z ) ) { some.add( P.ofStone[ k ] ); area += Math.PI * ( 1.2 * r.s ) ** 2; } } );
		H.heads.forEach( ( h, k ) => { if ( kept( h.x, h.z ) ) { some.add( P.ofHead[ k ] ); area += HEAD_AREA; } } );
		measure = area;
		if ( C.every && area > 0 ) return Math.max( C.least ?? 1, some.size + Math.round( area / C.each ) );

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
		for ( let k = 0; k < n; k ++ ) h = Math.max( h, Math.abs( K.formation!( rng, k, n ).b ) );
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
	const room = new Room( courseWater( H, K ), home, reach, Math.min( ROOM_CELL, need / 2 ) );
	// (the room reads the distance to the nearest node out of the water, and the edge lies between it
	// and one in the water: half a cell nearer, as a large swimmer's step reads it, Pack.ts `blocked`;
	// a route kept to its need alone came a little over a cell nearer the edge between the nodes)
	const clear = need + room.cell / 2;
	const path = ( C.patrol && SwimPath.patrol( home, rng, { ...C.patrol, height }, ( x, z ) => H.coast( x, z ), room, clear, bend ) ) ||
		( loop && SwimPath.loop( home, rng, loop, room, clear, bend ) );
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

// the order the layers are laid out in: the prey before their predators (a predator's home looks for
// prey, `homeRoutes`)
const LAY_ORDER = [ 'ground', 'flow', 'glow', 'lead' ];
const layRank = ( K: Kind ) => LAY_ORDER.indexOf( spreadOf( K ) ) * 2 + ( K.prey ? 1 : 0 );

// the groups of `list`'s kinds on a habitat: each kind's count of groups (`wanted`), then each
// kind's routes (the layers in LAY_ORDER, so a predator settles by the prey that are laid) and each
// route's members' count, then each route's members
export function* layout( H: SeaHabitat, list: readonly Kind[] ): Generator<void, Group[]> {

	const groups: Group[] = [];
	const laid: { K: Kind; route: Route; n: number }[] = [];
	const homes: Laid = { placed: [] };
	for ( const K of [ ...list ].sort( ( a, b ) => layRank( a ) - layRank( b ) ) ) {

		const salt = nameSalt( K.name ), count = wanted( H, K );
		const routes = K.home ? yield* homeRoutes( H, K, salt, count, homes ) : yield* rings( H, K, salt, count );
		const range = K.membersFor ? K.membersFor( H ) : K.members;
		for ( const route of routes ) laid.push( { K, route, n: Math.round( between( route.rng, [ range[ 0 ], range[ 1 ] + 0.49 ] ) ) } );

	}
	for ( const { K, route, n } of laid ) {

		const salt = nameSalt( K.name ), { path, rng, home, room: lanes } = route;
		{

			const members: Member[] = [];
			// (members given an offset share their group's period, each that offset behind: a pair glides
			// together, the second a beat behind; a period seeded by each one's own offset drifted the
			// pair apart, one gliding as the other flapped)
			let shared: number | undefined;
			// (a patch's members as many as its water took)
			const patch = K.patch?.( H, home!, rng, n );
			for ( let k = 0; k < ( patch ? patch.length : n ); k ++ ) {

				const f: { a: number; b: number; c: number; offset?: number } = patch ? patch[ k ] : K.formation!( rng, k, n );
				const wf = TAU / between( rng, K.wanderPeriod );
				const period = ! K.period ? 1 : f.offset === undefined ? between( rng, K.period ) : ( shared ??= between( rng, K.period ) );
				members.push( {
					a: f.a, b: f.b, c: f.c,
					wa: K.wander[ 0 ] * ( 0.5 + rng() ), wb: K.wander[ 1 ] * ( 0.5 + rng() ), wc: K.wander[ 2 ] * ( 0.5 + rng() ),
					wf, pa: rng() * TAU, pb: rng() * TAU, pc: rng() * TAU,
					scale: between( rng, K.scale ), freq: between( rng, K.freq ), phase: rng() * TAU,
					period, offset: f.offset ?? rng() * period,
				} );

			}
			const across = Math.max( ...members.map( ( m ) => ( K.patch ? Math.hypot( m.a, m.b ) + m.wa : Math.abs( m.b ) ) + m.wb ) );
			// (a member keeps within its place's reach of the route, and above it no higher than
			// the surface, below no lower than the floor under it, some 10 m)
			// (a school spread by night reaches DISPERSE times as far)
			const up = Math.max( ...members.map( ( m ) => Math.abs( m.c ) + m.wc ) ), b = path.bound;
			const reach = K.night === 'disperse' ? DISPERSE : 1;
			// a school's target pulls nothing within its radius: the formation's root-mean-square
			// reach, a little widened (a fish steering itself strays past its place, and a threat
			// scatters it: SCATTER more)
			const radius = 1.3 * Math.sqrt( members.reduce( ( r, m ) => r + m.a * m.a + m.b * m.b, 0 ) / members.length );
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
			const pack = stepped ? new Pack( members.map( ( m ) => ( { scale: m.scale, cruise, freq: m.freq, a: m.a, b: m.b, c: m.c, wa: m.wa, wb: m.wb, wc: m.wc, wf: m.wf, pa: m.pa, pb: m.pb, pc: m.pc } ) ), path, K.pitch, speed, { room: lanes!, need: need! } ) : undefined;
			// (its bound reaches as far round its home as its lattice, where it roams and trips, SeaMotion.ts
			// `roam`: its range or its roam's reach, the lattice's margin and its clearance; with the same
			// reach past that as past its route)
			if ( home && K.ways && need !== undefined ) {

				const far = Math.max( K.ways.range, K.ways.roam ?? 0 ) + NAV_MARGIN + need + bound.radius - b.r;
				bound.radius = Math.max( bound.radius, bound.center.distanceTo( new THREE.Vector3( home.x, b.y, home.z ) ) + far );

			}
			// (its bound reaches its refuge, which a pass's fish find off their route)
			const refuge = refugeOf( H, K, home );
			if ( refuge ) bound.radius = Math.max( bound.radius, bound.center.distanceTo( new THREE.Vector3( refuge.x, refuge.y, refuge.z ) ) + radius + 4 );
			groups.push( { kind: K, path, speed, s0, members, bound, home, school: school || undefined, radius, pack, need, least, refuge } );
			yield;

		}

	}
	return groups;

}

// the kinds' rings round the island, RING_TRIES tries each (a ring along the fore reef fits some
// one draw in three at the worst of the worlds tried)
const RING_TRIES = 12;
function* rings( H: SeaHabitat, K: Kind, salt: number, count: number ): Generator<void, Route[]> {

	const out: Route[] = [];
	for ( let k = 0; k < count * RING_TRIES && out.length < count; k ++ ) {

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

