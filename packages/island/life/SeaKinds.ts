import type * as THREE from 'three/webgpu';
import { fbm2, smoothstep, type Rng } from '../../render/data.ts';
import type { SeaHabitat } from './SeaHabitat.ts';
import { SwimPath, type Fits } from './SwimPath.ts';
import type { Ways } from './SeaMind.ts';
import { fishGeometry, type Anatomy } from './FishGeometry.ts';
import { rayGeometry, turtleGeometry, jellyGeometry } from './CreatureGeometry.ts';
import { FLOOR_HEIGHT } from './FloorGeometry.ts';
import type { Motion, Stroke } from './SwimmerMaterial.ts';
import type { SchoolTuning } from './Schools.ts';
import * as SP from './SeaSpecies.ts';

// The kinds of the sea's life, each a table of values (`kinds`).
//
// Each kind's values give its body, its numbers, its homes and routes, its night and its ways.
// A kind is a table of values (`Kind`): what it is and looks like (its species, SeaSpecies.ts; its
// model and skin), how many groups its habitat holds and how many members a group has (`Count`, the
// three layers: SeaLayout.ts), where its homes lie and the route each group swims, how it swims
// (its speed, stroke, formation, a school's tuning, a breath or a forager's stops), what it does by
// night, and its ways (SeaMind.ts `Ways`: its food, its hunger, when it is about, how far it goes)
// and its prey. How the sea's life moves: SeaLife.ts. Every value is the kind's own; the code that
// lays the kinds out and runs them reads them alone, so a kind is added, removed or changed here.
//
// The kinds, a warm coast's fringing reef's animals (SeaSpecies.ts; docs/design/life-and-islanders.md,
// The sea):
//   - grey mullet in loose shoals over the bare sand of the moat behind the reef
//   - hardyhead silversides in dense schools of some three hundred just under the surface over the same
//     sand, their flanks flashing as the school turns
//   - one or two green turtles at home along the seagrass meadows' edges, low over the sand beside
//     them and just over the meadows' shoots, swimming on a little and stopping to crop the grass,
//     rising to breathe every few minutes
//   - ocellated eagle rays, alone or two together, flapping and gliding low over the floor round
//     the sand of the moat and the passes they keep to
//   - blacktip reef sharks, each patrolling alone over the reef's tops and the sand between
//     them, its dorsal fin out of the water where it is shallowest
//   - giant trevally, two to four together, patrolling the moat and the reef's flats fast and wide
//   - one whale shark on a wide loop round the island along the fore reef, just past the reef's
//     crest, near the surface
//   - moon jellies drifting in loose swarms in the upper water of the moat, their bells pulsing,
//     and by night giving a pale light of their own (SeaLife.ts `seaLifeLights`)
//   - round the reefs (the stones that hold life and the reef bodies' tops, the flats): pale shoals
//     of blue-green chromis hovering close over them, knobsnout parrotfish grazing in small groups
//   - schools of double-lined fusiliers picking plankton in mid-water in the passes through the
//     reef
// Their sizes are the island view's (it looks down from tens of metres, and a fish of its common
// size is lost in it): the broad ones (the ray, the turtle, the whale shark) as large as their
// species grow, the slender large ones (the shark, the trevally) about a third longer than that, the
// schooling fish and the jellies one and a half times to two and a half times their species'
// largest. A school's many fish are what makes it read from that height: its members spread with
// their length, so a school covers more water than its species' does.

const TAU = Math.PI * 2;
// where a moon jelly's light ends (m from its bell): by then its light has fallen, by the distance
// alone, to some a tenth of what it gives the floor under it
const JELLY_REACH = 4;
// the moon jellies come in one large bloom round the island rather than many small swarms (as a
// bloom of the real animal gathers where the water holds it, and the water between is empty), of
// one jelly per JELLY_EACH square metres of the island's flat land, give or take JELLY_VARY, so a
// larger island's bloom is larger too.
const JELLY_EACH = 23, JELLY_VARY = 0.2;
// A bloom's shape (`jellyPatch`): a patch longer along the shore than across it (JELLY_LONG,
// JELLY_ACROSS of a disc of JELLY_AREA square metres a jelly), its jellies dense in a few cores and
// thin between them and toward its edge, as a noise field of JELLY_NOISE metres says (each patch
// its own part of the field). Each jelly keeps the others off by its place's spacing, JELLY_GAP in
// a core and wider as the patch thins, to JELLY_THIN at most (a dart throw with a spacing that
// varies, so a core is crowded but never heaped and the thin water stays thin). Each place is in the
// jellies' water JELLY_DRIFT round it, as far as the bloom drifts about its home (its route's radius).
const JELLY_AREA = 9, JELLY_LONG = 1.35, JELLY_ACROSS = 0.75, JELLY_NOISE = 14;
const JELLY_GAP = 1.3, JELLY_THIN = 5, JELLY_DRIFT = 6;
// how sheltered a point of the sea is (0 .. 1): the share of SHELTER_RAYS directions in which land
// lies within SHELTER_REACH metres (a bay's water has land on most sides; a headland's, on few)
const SHELTER_RAYS = 16, SHELTER_REACH = 45;
const shelter = ( H: SeaHabitat ) => ( x: number, z: number ) => {

	let hit = 0;
	for ( let k = 0; k < SHELTER_RAYS; k ++ ) {

		const dx = Math.cos( k * TAU / SHELTER_RAYS ), dz = Math.sin( k * TAU / SHELTER_RAYS );
		for ( let r = 3; r <= SHELTER_REACH; r += 3 ) if ( H.coast( x + dx * r, z + dz * r ) < 0 ) { hit ++; break; }

	}
	return hit / SHELTER_RAYS;

};
// a bloom of n's places about its home (`Kind.patch`), in `water`
function jellyPatch( H: SeaHabitat, home: Home, rng: Rng, n: number, water: Fits ): { a: number; b: number; c: number }[] {

	// the shore's direction at the home (across the coast's distance's gradient) and the patch's half
	// axes along and across it
	const e = 2, gx = H.coast( home.x + e, home.z ) - H.coast( home.x - e, home.z ), gz = H.coast( home.x, home.z + e ) - H.coast( home.x, home.z - e );
	const gl = Math.hypot( gx, gz ) || 1, ux = - gz / gl, uz = gx / gl;
	const R = Math.sqrt( n * JELLY_AREA / Math.PI ), ra = R * JELLY_LONG, rb = R * JELLY_ACROSS;
	const ox = rng() * 512, oz = rng() * 512;
	const out: { a: number; b: number; c: number }[] = [];
	// the places kept with their spacings, by JELLY_GAP cells, for the spacing's test
	const cells = new Map<number, { x: number; z: number; r: number }[]>();
	const key = ( i: number, j: number ) => ( i + 4096 ) * 8192 + ( j + 4096 );
	const reach = Math.ceil( JELLY_THIN / JELLY_GAP );
	const near = ( x: number, z: number, r: number, scale: number ) => {

		const i = Math.floor( x / JELLY_GAP ), j = Math.floor( z / JELLY_GAP );
		for ( let di = - reach; di <= reach; di ++ ) for ( let dj = - reach; dj <= reach; dj ++ ) {

			for ( const p of cells.get( key( i + di, j + dj ) ) ?? [] ) {

				const d = scale * ( r + p.r ) / 2;
				if ( ( p.x - x ) ** 2 + ( p.z - z ) ** 2 < d * d ) return true;

			}

		}
		return false;

	};
	// (a patch whose water cannot take its n at its spacings throws again at closer ones)
	for ( let scale = 1, round = 0; round < 10 && out.length < n; round ++, scale *= 0.85 ) {

		for ( let tries = 0; tries < n * 40 && out.length < n; tries ++ ) {

			const u = rng() * 2 - 1, v = rng() * 2 - 1, r2 = u * u + v * v;
			if ( r2 > 1 ) continue;
			const dense = smoothstep( - 0.2, 0.25, fbm2( ox + u * ra / JELLY_NOISE, oz + v * rb / JELLY_NOISE, 3 ) ) * ( 1 - r2 );
			const r = Math.min( JELLY_THIN, JELLY_GAP / Math.sqrt( Math.max( dense, 1e-3 ) ) );
			const a = ux * u * ra - uz * v * rb, b = uz * u * ra + ux * v * rb;
			if ( near( a, b, r, scale ) || ! water( home.x + a, home.z + b ) ) continue;
			const i = Math.floor( a / JELLY_GAP ), j = Math.floor( b / JELLY_GAP ), list = cells.get( key( i, j ) );
			if ( list ) list.push( { x: a, z: b, r } ); else cells.set( key( i, j ), [ { x: a, z: b, r } ] );
			out.push( { a, b, c: ( rng() - 0.5 ) * 1.8 } );

		}

	}
	return out;

}
const jellyMembers = ( H: SeaHabitat ): Range => { const n = H.flatLand / JELLY_EACH; return [ Math.round( n * ( 1 - JELLY_VARY ) ), Math.round( n * ( 1 + JELLY_VARY ) ) ]; };
// the whale shark's loop (m past the reef's crest, SeaHabitat.ts `crest`): its points between
// WHALE_PAST's distances past WHALE_INNER, the band (WHALE_BAND) holding the loop and its sides
// WHALE_SIDE metres either way (its pectoral fins' span and a margin), over a floor deeper than
// WHALE_FLOOR (m) so it clears the fore reef's slope (some 10 m down where its points lie); its
// points WHALE_POINTS, so its loop follows the crest's scallops
const WHALE_INNER = 18, WHALE_PAST = [ 2, 6 ] as const, WHALE_BAND = [ 3, 45 ] as const, WHALE_SIDE = 3, WHALE_FLOOR = - 5, WHALE_POINTS = 20;

export type Range = readonly [ number, number ];

export interface Member {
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
export interface Home { x: number; z: number; reef?: { top: number; size: number } }

/** The kinds' names (each kind's paint is SeaLife.ts's, by its name: `paints`). */
export type KindName = 'mullet' | 'silversides' | 'green turtles' | 'eagle rays' | 'blacktip sharks' | 'giant trevally' | 'whale shark' |
	'moon jellies' | 'green chromis' | 'parrotfish' | 'fusiliers';

export interface Kind {
	name: KindName;
	motion: Motion; anatomy?: Anatomy; geometry: () => THREE.BufferGeometry;
	// a fish's stroke, where it is not a bony fish's (SwimmerMaterial.ts Stroke)
	stroke?: Stroke;
	// how many groups its habitat holds (`Count`), and how many members a group has
	count: Count;
	members: Range;
	// a kind whose groups grow with the island: its members' range on a habitat, in place of `members`
	membersFor?: ( H: SeaHabitat ) => Range;
	// the instance's scale (the total length; a ray's disc width; a turtle's length over its
	// carapace's share), the cruising speed (m/s), the stroke's frequency (Hz) and amplitude, the
	// paired fins' fold (0 spread .. 1 folded)
	scale: Range; speed: Range; freq: Range; amp: number; fold: number;
	// the gap kept above the floor and the least depth (m), the most pitch (rad), the bank per
	// unit of curvature times speed squared over g (a coordinated turn's), the flanks' rolling wave
	clear: number; ceiling: number; pitch: number; bank: number; flash?: number;
	// the formation of member k of n, and the wander's amplitudes (m) and period (s)
	formation?: ( rng: Rng, k: number, n: number ) => { a: number; b: number; c: number; offset?: number };
	// a kind whose group is a patch instead of a formation: its n members' places together about its
	// home (m: `a` east and `b` south of the route's point, in the world's frame, so the patch drifts
	// with its route without turning; `c` above it), as many as the water round the home takes
	patch?: ( H: SeaHabitat, home: Home, rng: Rng, n: number ) => { a: number; b: number; c: number }[];
	wander: readonly [ number, number, number ]; wanderPeriod: Range;
	// the period of a breath, a glide or a forager's stop and go (s), if the kind has one
	period?: Range;
	// a forager's stop and go: each member swims on for the `move` share of its period (`every`
	// seconds, when the period is the breath's), then stops with its head down `pitch` (rad) to
	// the floor
	probe?: { move: number; pitch: number; every?: number };
	// by night (the twilight's changeover, DUSK): into the reef and out of sight (`shelter`: its home's
	// reef, or for a kind whose home is no reef the foot of the reef nearest it, SeaLayout.ts
	// `refugeOf`), low over the floor about its route's start in a slow, loose swim (`rest`), or the
	// school spread out (`disperse`); none: the same by night as by day
	night?: 'shelter' | 'rest' | 'disperse';
	// the route: the homes' cell (m) and spacing, and the habitats of the homes and the route
	// (a reef kind's homes are the stones that hold life and the points on the reef bodies' tops,
	// or with `foot` at their feet, `reef`, those that `fits` keeps, in a hash's order, kept `apart`)
	// (`rank`: the homes' order on each stretch of the coast, the highest first, in place of the hash's)
	home?: { cell: number; apart: number; fits: ( H: SeaHabitat ) => Fits; rank?: ( H: SeaHabitat ) => ( x: number, z: number ) => number } | { reef: true; apart: number; foot?: boolean; fits?: ( H: SeaHabitat ) => Fits };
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
	// whether its fish can hold still (a reef fish hanging over its coral); a schooling kind's fish
	// that cannot keep a least speed (Schools.ts SWIM_LEAST), so its rest is a slow swim
	hovers?: boolean;
	// a predator the schools flee: how near it passes before they do (m from its centre)
	threat?: number;
	// its layer of the sea's life: the reef's ground (the fish that live on the reefs, their numbers
	// the reefs'), the flow (the schools and swarms of open water, their numbers their water's area)
	// or the leads (the large animals, their numbers the coast's length)
	layer: Layer;
	// the kinds it hunts (their names)
	prey?: readonly string[];
	// a stepped kind's ways (SeaMind.ts: its food, its hunger, when it is about, how far it goes)
	ways?: Ways;
	// how far it lies higher by night (m; under 0, deeper): a kind moved by the clock alone, or a
	// school's target
	nightDepth?: number;
}

/** A kind's layer of the sea's life (the header). */
export type Layer = 'ground' | 'flow' | 'lead';

// How many groups of a kind its habitat holds: one per `each` of its measure (`reefs`: square metres
// of the reef its homes may take, the reef bodies' tops and the stones that hold life, the reef's
// ground, with `every` one group on each reef its homes may take as well; `water`: square metres of
// the water it swims, its course's or `water`, the flow's; `coast`: metres of the coast, the leads';
// `meadow`: square metres of seagrass, what a grazer of it lives on; `island`: the island itself,
// 1 whatever its size), rounded, at least `least` (1
// when none is given) where its measure is not nought, and none where `where` says its habitat does
// not hold the kind at all. Its homes' spacing (`home.apart`) keeps its groups apart, so a kind may
// get fewer than it asks for where its habitat is narrow.
export interface Count { by: 'reefs' | 'water' | 'coast' | 'meadow' | 'island'; each: number; least?: number; every?: boolean; where?: ( H: SeaHabitat ) => boolean; water?: ( H: SeaHabitat ) => Fits }

export const between = ( rng: Rng, r: Range ) => r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * rng();
// where `water` holds at a point and all round it: at eight points `r` metres out and eight half
// way (a home with room for a group that spreads that far)
const roomy = ( water: Fits, r: number ): Fits => ( x, z ) => {

	if ( ! water( x, z ) ) return false;
	for ( let k = 0; k < 8; k ++ ) {

		const c = Math.cos( k * Math.PI / 4 ), s = Math.sin( k * Math.PI / 4 );
		if ( ! water( x + r * c, z + r * s ) || ! water( x + r * c / 2, z + r * s / 2 ) ) return false;

	}
	return true;

};
// the water a kind with a course swims (its `course.water`), never where the coast's field reads
// land: a large swimmer's step (Pack.ts) and the checks hold the coast's field as the land's edge
// too, and a way found over it (some water deep enough for the kind) led a group onto a point it
// could not step from
export const courseWater = ( H: SeaHabitat, K: Kind ): Fits => {

	const own = K.course!.water( H );
	return ( x, z ) => H.coast( x, z ) >= 0 && own( x, z );

};
// a kind's salt: its name's FNV-1a hash (16 bits), so its seeds are its own whatever the list
export const nameSalt = ( name: string ) => {

	let h = 0x811c9dc5;
	for ( let i = 0; i < name.length; i ++ ) h = Math.imul( h ^ name.charCodeAt( i ), 0x01000193 );
	return ( h ^ ( h >>> 16 ) ) & 0xffff;

};
export const clamp = ( x: number, a: number, b: number ) => Math.min( b, Math.max( a, x ) );
export const smooth = ( a: number, b: number, x: number ) => {

	const t = clamp( ( x - a ) / ( b - a ), 0, 1 );
	return t * t * ( 3 - 2 * t );

};
// a point inside the ellipsoid of half-axes ( ra, rb, rc ), denser toward the centre
export const inEllipsoid = ( rng: Rng, ra: number, rb: number, rc: number ) => {

	for ( ;; ) {

		const a = rng() * 2 - 1, b = rng() * 2 - 1, c = rng() * 2 - 1;
		const r = a * a + b * b + c * c;
		if ( r <= 1 && rng() > r * 0.45 ) return { a: a * ra, b: b * rb, c: c * rc };

	}

};
// a periodic rise: 0 most of the period, easing up to 1 over `rise` of the `window` seconds that
// end each period, held, and easing back down
export const breath = ( t: number, period: number, offset: number, window: number, rise: number ) => {

	const tau = ( ( ( t + offset ) % period ) + period ) % period - ( period - window );
	if ( tau <= 0 ) return 0;
	const f = tau / window;
	return smooth( 0, rise, f ) * ( 1 - smooth( 1 - rise, 1, f ) );

};

// ------------------------------------------------------------------ the kinds

// a shark's stroke: a wave a little shorter than its body runs down the whole of it, the head
// swinging a quarter of the tail's beat against it about a still point near the pectorals
const SHARK_STROKE: Stroke = { wave: 6.6, envelope: [ 0.25, - 1.1, 1.85 ] };

export function kinds(): Kind[] {

	// A kind's places are the reef platform's own zones (world/Reef.ts): the sand of the moat behind
	// the reef, the seagrass on it, the reef's flats and the passes through it. Its homes lie anywhere
	// on the shallows behind the reef's crest that its ground allows, near the shore or far out: the
	// island's view shows all of the shallows, and by day the fish spread over the whole of them
	// (docs/design/life-and-islanders.md, How many). The cliffs and what grows on them shade the first
	// metres for much of the day (LIT, m). The bare sand of any width is the ring at the shore's foot,
	// between the land and the meadows, so the kinds of the bare sand (the mullet, the silversides)
	// keep to it and swim along the shore (SwimPath.ts `along`). The reef's flats, most of the
	// shallows and the shallowest of them (most a metre or two deep), are where the grazers and the
	// hunters of the reef go (the parrotfish, the chromis over the flats' corals, the blacktips and the
	// trevally), in water as shallow as their bodies allow. Every kind's water and homes keep behind
	// the reef's crest (SeaHabitat.ts `crest`, `behind`): past it the floor falls down the fore reef
	// to a terrace 6 to 8 m down, which the island's view shows as deep blue, and a fish there is a
	// dim shape over it. The one exception is the whale shark, whose loop runs along the fore reef
	// just past the crest.
	const LIT = 8;
	const behind = ( H: SeaHabitat, x: number, z: number ) => H.crest( x, z ) <= 0;
	// the distance from the coast at least `near` (m), the floor between `shallow` and `deep` (m,
	// negative), behind the crest, and within `far` metres of where the water first grows `shallow`
	// deep off the shore (SeaHabitat.ts `fromShallows`: from the coast less a metre or two where the
	// floor falls fast, from the edge of a wide shelf of shallows where it shelves slowly)
	const shallows = ( H: SeaHabitat, near: number, shallow: number, deep: number, far = Infinity ): Fits => {

		const off = far < Infinity ? H.fromShallows( shallow ) : null;
		return ( x, z ) => {

			const f = H.floor( x, z );
			return f <= shallow && f >= deep && H.coast( x, z ) >= near && behind( H, x, z ) && ( ! off || off( x, z ) <= far );

		};

	};
	// the same over bare sand: no seagrass, off the reef's bodies, the hard ground's share under
	// `hard` (SeaHabitat.ts `hard`)
	const sand = ( H: SeaHabitat, near: number, shallow: number, deep: number, hard = 0.15, far = Infinity ): Fits => {

		const water = shallows( H, near, shallow, deep, far );
		return ( x, z ) => water( x, z ) && H.grass( x, z ) < 0.1 && H.hard( x, z ) < hard;

	};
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
	// the jellies' water: the upper water anywhere over the shallows, the lagoon and the reef's tops
	// deep enough to drift over (`inset` metres farther in from its edges: their homes)
	const jellyWater = ( H: SeaHabitat, inset = 0 ): Fits => shallows( H, 4 + inset, - 1.8 - inset * 0.25, - 12 );
	return [
		{
			name: 'mullet', motion: 'fish', layer: 'flow', casts: true, night: 'rest', anatomy: SP.MULLET, geometry: () => fishGeometry( SP.MULLET, 1 ),
			count: { by: 'water', each: 1500 }, members: [ 25, 60 ],
			// the detritus of the bare sand, grazed off its top by day; by night in loose shoals at rest inshore
			ways: { food: 'detritus', hungry: 400, sate: 80, about: 'day', range: 10, roam: 32, linger: [ 2, 8 ] },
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
			// hardyhead silversides: dense schools of some three hundred just under the surface over the sand
			// and the seagrass of the shallows, their flanks flashing as the school turns. By day the schools lie
			// along the shore, slow and close; at the evening twilight they break up and feed on the
			// plankton through the night, spread out just under the surface (Hobson 1972 and 1973, on
			// the silversides of Kaneohe Bay and Majuro: by day in inactive schools inshore, by night
			// dispersed and feeding near the surface)
			name: 'silversides', motion: 'fish', layer: 'flow', casts: true, night: 'disperse', nightDepth: 0.45, anatomy: SP.SILVERSIDE, geometry: () => fishGeometry( SP.SILVERSIDE, 2 ),
			count: { by: 'water', each: 1250 }, members: [ 250, 450 ],
			ways: { food: 'plankton', hungry: 300, sate: 80, about: 'night', range: 10, roam: 32, linger: [ 2, 10 ] },
			scale: [ 0.25, 0.35 ], speed: [ 0.25, 0.4 ], freq: [ 3.5, 4.8 ], amp: 0.09, fold: 0.75,
			clear: 0.3, ceiling: - 0.18, pitch: 0.3, bank: 0.6, flash: 0.5,
			formation: ( rng, _k, n ) => {

				const s = Math.sqrt( n / 210 );
				return inEllipsoid( rng, 2.8 * s, 1.4 * s, 0.3 );

			},
			wander: [ 0.14, 0.09, 0.05 ], wanderPeriod: [ 3, 6 ],
			// tight and of one heading: a short repulsion, a strong alignment, the school's common
			// heading well kept; quick to turn and to burst away
			school: {
				zones: [ 1, 2.5, 6 ], neighbours: 7, blind: Math.PI / 3,
				repel: 2.5, align: 1.4, attract: 0.7, target: 1.2, follow: 0.35, depth: 0.8, flat: 0.25,
				turn: 3, accel: 0.8, pitch: 0.3, wander: 0.25, renew: 0.08, flee: 5, burst: 2.5,
				stretch: 1, vary: 0.1, roam: 1, hide: 0, wary: 1, calm: 1,
			},
			// (over the bare sand or the seagrass: the water over it is theirs, whatever lies on the floor;
			// not over the reef's hard ground)
			home: { cell: 4, apart: 12, fits: ( H ) => { const water = shallows( H, 3, - 1.5, - 4.5, 12 ); return ( x, z ) => water( x, z ) && H.hard( x, z ) < 0.3; } },
			course: { water: ( H ) => moat( H, 2.5, - 1.2, - 6, - 1.2 ), patrol: { reach: [ 4, 9 ], least: 4, step: 3 }, loop: { points: 5, radius: [ 4, 8 ] }, height: ( H ) => ( x, z ) => Math.max( H.floor( x, z ) * 0.35, - 0.7 ) },
		},
		{
			name: 'green turtles', motion: 'turtle', layer: 'lead', night: 'rest', geometry: () => turtleGeometry( 0 ),
			casts: true,
			// one to some four hundred and fifty square metres of seagrass (ours: what the meadows'
			// edges hold kept apart), the meadows lying on the sheltered shallows' sand
			// (Bathymetry.ts seabedBeds)
			count: { by: 'meadow', each: 450, where: ( H ) => H.meadowArea >= 150 }, members: [ 1, 1 ],
			// (green turtles sleep on the floor by night, coming up to breathe less often)
			ways: { food: 'seagrass', hungry: 480, sate: 120, about: 'day', range: 20, linger: [ 10, 30 ] },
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
			home: { cell: 4, apart: 12, fits: ( H ) => ( x, z ) => meadowEdge( H, 3 )( x, z ) && shallows( H, 5, - 1.2, - 5 )( x, z ) },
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
			name: 'eagle rays', motion: 'eagleRay', layer: 'lead', geometry: () => rayGeometry( 0 ),
			casts: true,
			count: { by: 'coast', each: 120 }, members: [ 1, 2 ],
			// (digging shellfish and crabs out of the sand by day and by night)
			ways: { food: 'shellfish', hungry: 360, sate: 90, about: 'always', range: 12, roam: 28, linger: [ 0, 6 ] },
			// the disc 1.8 to 2.6 m across; the wings' tips swing some 35 degrees either way in a full
			// flap (`amp`, rad)
			scale: [ 1.8, 2.6 ], speed: [ 0.6, 0.85 ], freq: [ 0.32, 0.4 ], amp: 0.6, fold: 0,
			clear: 0.9, ceiling: - 0.9, pitch: 0.25, bank: 0.7,
			// a pair: the second a little behind and to the side, its flaps a beat behind
			formation: ( rng, k ) => ( { a: - k * 3.4 + ( rng() - 0.5 ) * 0.6, b: k * ( rng() < 0.5 ? 1 : - 1 ) * ( 1.2 + rng() * 0.8 ), c: ( rng() - 0.5 ) * 0.3, offset: - k * 0.6 } ),
			wander: [ 0.15, 0.2, 0.1 ], wanderPeriod: [ 9, 14 ],
			// a glide every 8 to 12 s
			period: [ 8, 12 ],
			home: { cell: 6, apart: 30, fits: ( H ) => sand( H, LIT, - 1.8, - 7 ) },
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
			name: 'blacktip sharks', motion: 'fish', layer: 'lead', prey: [ 'mullet', 'silversides', 'parrotfish' ], stroke: SHARK_STROKE, anatomy: SP.BLACKTIP, geometry: () => fishGeometry( SP.BLACKTIP, 0 ),
			casts: true, threat: 3,
			count: { by: 'coast', each: 65 }, members: [ 1, 1 ],
			// (about at all hours, most active from the evening: Papastamatiou et al. 2015, PLoS ONE
			// 10(7) e0127807)
			ways: { food: 'fish', hungry: 1440, sate: 1, about: 'always', range: 30, linger: [ 0, 0 ] },
			// 2.2 to 2.7 m here (SeaSpecies.ts on the sizes drawn); a tail beat of about half a hertz
			// at its cruising speed
			scale: [ 2.2, 2.7 ], speed: [ 0.65, 0.95 ], freq: [ 0.5, 0.65 ], amp: 0.1, fold: 0,
			clear: 0.4, ceiling: - 0.22, pitch: 0.25, bank: 0.5,
			formation: () => ( { a: 0, b: 0, c: 0 } ),
			wander: [ 0, 0.8, 0.12 ], wanderPeriod: [ 10, 16 ],
			home: { cell: 8, apart: 22, fits: ( H ) => shallows( H, LIT, - 0.6, - 3.5 ) },
			// a loop round its home, mid-water where it is deep enough, at the surface in the shallowest
			course: { water: ( H ) => shallows( H, 3, - 0.7, - 5 ), loop: { points: 7, radius: [ 10, 22 ] }, height: ( H ) => ( x, z ) => Math.min( Math.max( H.floor( x, z ) * 0.35, H.floor( x, z ) + 0.5 ), - 0.22 ) },
		},
		{
			// giant trevally: two to four together, patrolling the shallows fast and wide, one
			// behind the other and a little to the side
			name: 'giant trevally', motion: 'fish', layer: 'lead', prey: [ 'silversides', 'mullet', 'fusiliers' ], anatomy: SP.GIANT_TREVALLY, geometry: () => fishGeometry( SP.GIANT_TREVALLY, 0 ),
			casts: true, threat: 2.6,
			count: { by: 'coast', each: 110 }, members: [ 2, 4 ],
			ways: { food: 'fish', hungry: 900, sate: 1, about: 'always', range: 20, roam: 32, linger: [ 0, 3 ] },
			scale: [ 1.6, 2.1 ], speed: [ 0.9, 1.2 ], freq: [ 1.0, 1.3 ], amp: 0.07, fold: 0.8,
			clear: 0.6, ceiling: - 0.6, pitch: 0.25, bank: 0.5,
			formation: ( rng, k ) => ( { a: - k * 2.9 + ( rng() - 0.5 ) * 1.2, b: ( k % 2 ? 1 : - 1 ) * ( 0.8 + rng() * 1.2 ), c: ( rng() - 0.5 ) * 0.3 } ),
			wander: [ 0.5, 0.4, 0.15 ], wanderPeriod: [ 5, 9 ],
			// (at home anywhere on the shallows deep enough for it, the sand or the reef's flats)
			home: { cell: 8, apart: 40, fits: ( H ) => shallows( H, 3, - 1.4, - 5 ) },
			// a patrol along the shore over the moat or the flats, out along one line and back along
			// another, else a loop round its home
			course: { water: ( H ) => moat( H, 2.2, - 1.4, - 7, - 2 ), patrol: { reach: [ 16, 34 ], least: 14, step: 4 }, loop: { points: 6, radius: [ 8, 16 ] }, height: ( H ) => ( x, z ) => Math.min( H.floor( x, z ) * 0.45, - 0.6 ) },
		},
		{
			// 10 to 12 m, a grown one, its tail sweeping slowly; its dorsal fin's tip a little under the
			// surface
			name: 'whale shark', motion: 'fish', layer: 'lead', stroke: SHARK_STROKE, anatomy: SP.WHALE_SHARK, geometry: () => fishGeometry( SP.WHALE_SHARK, 0 ),
			casts: true,
			count: { by: 'coast', each: 400 }, members: [ 1, 1 ],
			// (deeper by night, following the plankton down from the surface)
			nightDepth: - 1.5,
			scale: [ 10, 12 ], speed: [ 0.8, 1.0 ], freq: [ 0.16, 0.22 ], amp: 0.085, fold: 0,
			clear: 2, ceiling: - 2.6, pitch: 0.15, bank: 0.3,
			formation: () => ( { a: 0, b: 0, c: 0 } ),
			wander: [ 0, 0.8, 0.25 ], wanderPeriod: [ 18, 26 ],
			// along the fore reef just past the crest, over its slope and the terrace 6 to 8 m down: as
			// near the shallows as its length lets it come, so the island's view sees it pass at the
			// shallows' edge (WHALE_PAST, WHALE_BAND)
			route: ( H, _home, rng ) => SwimPath.ring( H.centre, ( x, z ) => H.coast( x, z ) < 0 || H.crest( x, z ) < WHALE_INNER, rng, { points: WHALE_POINTS, off: WHALE_PAST, margin: WHALE_SIDE, height: ( _x, _z, r ) => - 2.8 - r() * 0.6 },
				( x, z ) => H.crest( x, z ) >= WHALE_BAND[ 0 ] && H.crest( x, z ) <= WHALE_BAND[ 1 ] && H.floor( x, z ) < WHALE_FLOOR ),
		},
		{
			// drifting in one large bloom in the upper water over the shallows, the lagoon and the
			// reef's tops, each bell pulsing about once a second; drawn as the schooling fish are (the
			// header), the bell's diameter 50 to 70 cm, some 1.6 times its species' largest; the
			// bloom's size follows the island's (JELLY_EACH), a patch with dense cores and thin water
			// between (`jellyPatch`), drifting slowly about its home, which lies where the water of
			// its stretch of the coast is most sheltered (a bay's, `shelter`), as a bloom gathers where
			// the wind and the current leave it
			name: 'moon jellies', motion: 'jelly', layer: 'flow', geometry: jellyGeometry,
			light: { glow: SP.JELLY_SKIN.glow, reach: JELLY_REACH },
			count: { by: 'island', each: 1 }, members: [ 100, 400 ], membersFor: jellyMembers,
			// (rising toward the surface by night, as the plankton they follow do)
			nightDepth: 1.2,
			scale: [ 0.5, 0.7 ], speed: [ 0.03, 0.06 ], freq: [ 0.6, 0.9 ], amp: 1, fold: 0,
			clear: 0.8, ceiling: - 0.5, pitch: 0, bank: 0,
			patch: ( H, home, rng, n ) => jellyPatch( H, home, rng, n, roomy( jellyWater( H ), JELLY_DRIFT ) ),
			wander: [ 0.4, 0.4, 0.35 ], wanderPeriod: [ 10, 20 ],
			home: { cell: 6, apart: 80, fits: ( H ) => roomy( jellyWater( H, 2 ), JELLY_DRIFT ), rank: shelter },
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 5, radius: [ 3, 6 ], margin: 3, height: ( x, z ) => clamp( H.floor( x, z ) * 0.4, - 3, - 1.2 ) }, jellyWater( H ) ),
		},
		// the reef's fish, round the reef stones (SeaHabitat.ts `reefs`) and over the reef bodies' tops
		// (`heads`, the flats): their numbers follow the reef's area; a stone's footprint reaches
		// about 1.2 times its size from its centre
		{
			name: 'green chromis', motion: 'fish', layer: 'ground', night: 'shelter', hovers: true, anatomy: SP.CHROMIS, geometry: () => fishGeometry( SP.CHROMIS, 2 ),
			// (a group on every reef, and one more per 600 m² of reef: the large reefs, the flats above
			// all, hold several, spread over them)
			count: { by: 'reefs', each: 600, every: true }, members: [ 60, 120 ],
			ways: { food: 'plankton', hungry: 240, sate: 60, about: 'day', inPlace: true, hides: true, range: 0, roam: 12, linger: [ 4, 14 ] },
			scale: [ 0.16, 0.2 ], speed: [ 0.1, 0.16 ], freq: [ 3.5, 5 ], amp: 0.08, fold: 0.4,
			// (over the flats' corals out to the crest, in water under a metre deep, a hand's breadth
			// under the surface)
			clear: 0.35, ceiling: - 0.3, pitch: 0.3, bank: 0.4,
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
			// (every reef, near or far: a reef in view is never bare by day)
			home: { reef: true, apart: 4, fits: ( H ) => shallows( H, 2, 0, - 10 ) },
			// a slow loop over its stone
			course: { water: ( H ) => ( x, z ) => H.floor( x, z ) < - 0.65 && behind( H, x, z ), loop: { points: 5, radius: ( home ) => [ home.reef!.size * 0.4, home.reef!.size * 0.4 + 1.2 ] }, height: ( H ) => ( x, z, q ) => Math.min( H.floor( x, z ) + 0.4 + q() * 0.6, - 0.35 ) },
		},
		{
			name: 'parrotfish', motion: 'fish', layer: 'ground', casts: true, night: 'shelter', anatomy: SP.PARROTFISH, geometry: () => fishGeometry( SP.PARROTFISH, 1 ),
			count: { by: 'reefs', each: 500 }, members: [ 2, 6 ],
			// (grazing its way over the flats round its home, then on to the next patch)
			ways: { food: 'algae', hungry: 300, sate: 80, about: 'day', hides: true, range: 10, roam: 32, linger: [ 4, 12 ] },
			scale: [ 0.75, 1.1 ], speed: [ 0.25, 0.4 ], freq: [ 1.3, 1.9 ], amp: 0.06, fold: 0.3,
			// (grazing the flats in water a metre deep, their backs near the surface)
			clear: 0.4, ceiling: - 0.5, pitch: 0.35, bank: 0.45,
			formation: ( rng ) => inEllipsoid( rng, 2.0, 1.3, 0.3 ),
			wander: [ 0.5, 0.4, 0.15 ], wanderPeriod: [ 5, 9 ],
			home: { reef: true, apart: 8, fits: ( H ) => shallows( H, 2, 0, - 10 ) },
			// a loop round its stone, off it, low over the floor
			course: { water: ( H ) => ( x, z ) => H.offStones( x, z, 0.4 ) && H.floor( x, z ) < - 0.95 && behind( H, x, z ), loop: { points: 6, radius: ( home ) => [ home.reef!.size + 1.5, home.reef!.size + 5 ] }, height: ( H ) => ( x, z, q ) => Math.min( H.floor( x, z ) + 0.45 + q() * 0.4, - 0.5 ) },
		},
		{
			// schools of some eighty picking plankton in mid-water where the current runs: in
			// the passes through the reef; into the reef at the pass's side and out of sight by night
			name: 'fusiliers', motion: 'fish', layer: 'flow', casts: true, night: 'shelter', anatomy: SP.FUSILIER, geometry: () => fishGeometry( SP.FUSILIER, 2 ),
			count: { by: 'water', each: 450 }, members: [ 50, 110 ],
			ways: { food: 'plankton', hungry: 300, sate: 80, about: 'day', inPlace: true, range: 0, roam: 28, linger: [ 0, 4 ] },
			scale: [ 0.4, 0.5 ], speed: [ 0.3, 0.45 ], freq: [ 2.6, 3.3 ], amp: 0.08, fold: 0.7,
			clear: 1, ceiling: - 0.8, pitch: 0.3, bank: 0.6, flash: 0.25,
			formation: ( rng, _k, n ) => {

				const s = Math.cbrt( n / 60 );
				return inEllipsoid( rng, 2.6 * s, 1.7 * s, 0.8 * s );

			},
			wander: [ 0.27, 0.22, 0.12 ], wanderPeriod: [ 4, 8 ],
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
			home: { cell: 4, apart: 10, fits: ( H ) => ( x, z ) => H.reefPass( x, z ) >= 0.35 && shallows( H, LIT, - 3, - 9 )( x, z ) },
			course: { water: ( H ) => ( x, z ) => H.reefPass( x, z ) >= 0.2 && H.floor( x, z ) < - 2.4 && behind( H, x, z ), loop: { points: 6, radius: [ 2.5, 7 ] }, height: ( H ) => ( x, z, q ) => Math.min( H.floor( x, z ) * 0.5 + q() * 0.6, - 1.2 ) },
		},
	];

}

