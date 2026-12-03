import * as THREE from 'three/webgpu';
import { type Shared, type WaveMaps, type SwimmerCapsule, SWIMMER_SHADOWS, TEMPORAL, runSteps, setSwimmerShadows } from '../../render/index.ts';
import { mulberry32, hash3i, type Rng } from '../../render/data.ts';
import type { SeaEcology } from './SeaEcology.ts';
import { SwimPath, type Fits, type PathPoint } from './SwimPath.ts';
import { Swimmers, type Pose } from './Swimmers.ts';
import { fishGeometry, type Anatomy } from './FishGeometry.ts';
import { rayGeometry, turtleGeometry, jellyGeometry } from './CreatureGeometry.ts';
import { makeSwimmerMaterial, fishSkin, raySkin, turtleSkin, jellySkin, type Motion, type Painter } from './SwimmerMaterial.ts';
import * as SP from './SeaSpecies.ts';

// The sea's life round the island.
//
// The sea's life round the island: a warm coast's fringing reef's animals (SeaSpecies.ts), each at
// its real size, where it lives and in the numbers its habitat holds
// (docs/design/life-and-islanders.md, The sea):
//   - sardines in polarised schools of hundreds in mid-water over the shelf's edge, their flanks
//     flashing in waves as the fish roll
//   - grey mullet in loose shoals over the shallow sand
//   - a hunting group of amberjack, faster, wider-ranging, past the shelf's edge
//   - one or two green turtles in the seagrass (the moat's pools, a bay's sheltered shallows),
//     swimming on a little and stopping to crop the grass, rising to breathe every few minutes
//   - red stingrays gliding over the bare sand a hand's breadth up
//   - ocellated eagle rays, alone or two together, flapping and gliding low over the sand of the
//     channels, the grooves and the sand flats
//   - blacktip reef sharks, each patrolling alone over the reef flat (the moat to the crest) and the
//     sandy shallows, its dorsal fin out of the water where it is shallowest
//   - a pod of bottlenose dolphins round the island offshore, surfacing to breathe in pairs
//   - one whale shark on a wide loop past the shelf, near the surface
//   - moon jellies drifting in loose swarms in the upper water, their bells pulsing
//   - round the reefs (the reef stones and the patch reefs' heads): clouds of pearl-spot chromis
//     hovering over them, schools of sergeants higher in the water, pairs of oriental butterflyfish
//     close along their feet, knobsnout parrotfish grazing in small groups
//   - mottled spinefoot grazing the meadows in schools of tens
//   - schools of hundreds of jack mackerel cruising the reef's edge in mid-water
//   - schools of double-lined fusiliers picking plankton in mid-water off the reefs' edges
//   - a few manybar goatfish together over the sand beside a reef, swimming on a little, then
//     stopping head down to probe the sand
//
// Where: every kind's homes are cells of a world-anchored grid whose jittered point lies in its
// habitat (SeaHabitat.ts candidates), or the reefs, taken in a hash's order and kept apart; its numbers scale
// with the coast's length, the meadows' or the shelf's area. A group swims a closed route through
// its habitat round its home (SwimPath.ts `around`); the offshore kinds, a ring round the island
// past its outline (`ring`). All of it is a function of the land and fixed seeds; each kind's
// seeds are salted by a hash of its name, so adding or removing a kind leaves the others' places.
//
// How they move: as a function of the scene clock, with nothing integrated. A group's place on its
// route is its speed times the time (a forager's, the same distance in stops and goes); each member
// keeps its place in the group's formation (along, across and above the route), wandering about it
// in slow sines, and follows the route's bends, so a long school curves with it. Breathing (the
// dolphins', the turtles') is a periodic rise to the surface; an eagle ray's glides, a periodic
// easing of its flaps. The heading and the pitch follow the motion's direction a moment before (a
// finite difference of the same function), the bank and the body's bend the route's curvature (the
// bend is the arc's own: curvature times the length squared, over two). The stroke's phase is its
// frequency times the time. So a paused frame, a scene jump and a fresh load all draw the same
// thing: nothing has history (the test mode needs nothing of them, docs/reference/test-mode.md).
//
// By night: the day's reef fish (the chromis, the sergeants, the butterflyfish, the parrotfish, the
// fusiliers) take to the reef in the twilight and are not drawn until dawn; the
// grazers and foragers (the rabbitfish, the goatfish) and the turtles settle on the floor, each at
// its place on its route; the open water's schools (the sardines, the jack mackerel) spread out.
// Each eases from its route to its night's place by the night's share, a function of the sun's
// elevation (DUSK), so a clock set to any hour draws what a clock run to it draws. A member that
// holds still (resting, or a forager stopped) keeps its place's heading (HOLD).
//
// Drawn as one instanced mesh per kind (Swimmers.ts) in the opaque pass, as everything under the
// sea is: the water shows them as it shows the floor (Water.ts, refraction). The larger kinds'
// bodies and the schools' outlines cast shadows on the floor (render/lighting/SwimmerShadows.ts):
// each frame the strongest of those that can lie in the camera's view. A group wholly out of the
// camera's view is skipped: neither posed nor drawn.

const TAU = Math.PI * 2;
// the finite difference's step (s) for the heading and the pitch
const STEP = 0.2;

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

// a group's home: a point, and the stone when it is a reef
// a reef kind's home: a reef stone, a patch reef's head (SeaHabitat.ts `reefs`, `heads`) or an
// open floor's outcrop (SeaEcology.ts `outcrops`), its top
// and its half size (m)
interface Home { x: number; z: number; reef?: { top: number; size: number } }

// a school's half-extent along its route and across it (m), its members' places and wander; a
// sphere round everywhere its members can be (`bound`); the home its route runs round, if any
interface Group { kind: Kind; path: SwimPath; speed: number; s0: number; members: Member[]; along: number; across: number; bound: THREE.Sphere; home?: Home }

interface Kind {
	name: string;
	motion: Motion; anatomy?: Anatomy; paint: Painter; geometry: () => THREE.BufferGeometry;
	// the most instances, and how many groups of how many members the habitat holds
	capacity: number;
	groups: ( H: SeaEcology ) => number;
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
	// by night (the twilight's changeover, DUSK): into the reef and out of sight (`shelter`, a reef
	// kind), settled on the floor at its place on the route (`rest`), or the school spread out
	// (`disperse`); none: the same by night as by day
	night?: 'shelter' | 'rest' | 'disperse';
	// the route: the homes' cell (m) and spacing, and the habitats of the homes and the route
	// (a reef kind's homes are the reef stones, `reef`, in a hash's order, kept `apart`)
	home?: { cell: number; apart: number; fits: ( H: SeaEcology ) => Fits } | { reef: true; apart: number };
	// a reef kind's groups on the open floor's outcrops (SeaEcology.ts `outcrops`), besides those
	// on the shelf's reefs: one per `per` outcrops, at most `most`
	offshore?: { per: number; most: number };
	route: ( H: SeaEcology, home: Home, rng: Rng ) => SwimPath | null;
	// the final height (m) at a point of the member's course, from the route's
	height?: ( y: number, t: number, m: Member, x: number, z: number, H: SeaEcology ) => number;
	// the stroke's amplitude at a time (an eagle ray's glides)
	ampAt?: ( t: number, m: Member ) => number;
	// the shadow it casts on the floor (render/lighting/SwimmerShadows.ts): a capsule along the
	// body or across the span (a ray's wings), its half-length and radius in units of the scale
	shadow?: { across: boolean; half: number; radius: number };
	// a school's shadow: the share of the beam its fish stop over its outline from above
	school?: number;
}

const between = ( rng: Rng, r: Range ) => r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * rng();
// a kind's salt: its name's FNV-1a hash (16 bits), so its seeds are its own whatever the list
const nameSalt = ( name: string ) => {

	let h = 0x811c9dc5;
	for ( let i = 0; i < name.length; i ++ ) h = Math.imul( h ^ name.charCodeAt( i ), 0x01000193 );
	return ( h ^ ( h >>> 16 ) ) & 0xffff;

};
const clamp = ( x: number, a: number, b: number ) => Math.min( b, Math.max( a, x ) );
// a reef kind's groups: one per `per` reef stones, at least one where there is a reef, at most `most`
// a reef kind's groups: one per `per` reefs (the stones and the patch reefs' heads), at least one
// where there is a reef, at most `most`
const reefCount = ( H: SeaEcology ) => H.reefs.length + H.heads.length;
const reefGroups = ( H: SeaEcology, per: number, most: number ) => reefCount( H ) ? clamp( Math.round( reefCount( H ) / per ), 1, most ) : 0;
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
interface Route { path: SwimPath; rng: Rng; home?: Home }

// the homes of a kind: cells whose point lies in its habitat, kept `apart`, each with its own
// stream; the route from each until `count` are made (a step a route, for the growth)
function* homeRoutes( H: SeaEcology, K: Kind, salt: number, count: number, offshore = false ): Generator<void, Route[]> {

	const out: Route[] = [];
	if ( count <= 0 || ! K.home ) return out;
	const cands: ( Home & { seed: number } )[] = 'reef' in K.home
		? ( offshore
			// an outcrop's blocks and colonies stand some 0.6 to 1 m over its floor
			? H.outcrops.map( ( o ) => ( { x: o.x, z: o.z, reef: { top: o.floor + 0.3 + 0.2 * o.size, size: o.size / 2 } } ) )
			: [
				...H.reefs.map( ( r ) => ( { x: r.x, z: r.z, reef: { top: r.y + r.sy, size: r.s } } ) ),
				// a patch reef's colonies stand some half a metre over its floor
				...H.heads.map( ( h ) => ( { x: h.x, z: h.z, reef: { top: h.floor + 0.5, size: 1.2 } } ) ),
			] ).map( ( c ) => ( { ...c, seed: Math.floor( hash3i( Math.round( c.x * 16 ), Math.round( c.z * 16 ), salt ) * 4294967296 ) } ) ).sort( ( a, b ) => a.seed - b.seed )
		: H.candidates( K.home.cell, salt, K.home.fits( H ) );
	const taken: { x: number; z: number }[] = [];
	for ( const c of cands ) {

		if ( out.length >= count ) break;
		if ( taken.some( ( o ) => Math.hypot( o.x - c.x, o.z - c.z ) < K.home!.apart ) ) continue;
		const rng = mulberry32( c.seed ^ 0x51ea );
		const path = K.route( H, c, rng );
		yield;
		if ( ! path ) continue;
		taken.push( c );
		out.push( { path, rng, home: { x: c.x, z: c.z, reef: c.reef } } );

	}
	return out;

}

// ------------------------------------------------------------------ the kinds

function kinds(): Kind[] {

	// the distance from the coast between `near` and `far` (m), the floor deeper than `deeper`; the
	// shore's field reads LAND_REACH (24 m) or more past its bounds, so `far` under it keeps a kind
	// over the shelf round the island
	const band = ( H: SeaEcology, near: number, far: number, deeper = 0 ): Fits => ( x, z ) => {

		const d = H.coast( x, z );
		return d >= near && d <= far && H.floor( x, z ) <= deeper;

	};
	// at least `near` from the coast, the floor between `shallow` and `deep` (m, negative)
	const shallows = ( H: SeaEcology, near: number, shallow: number, deep: number ): Fits => ( x, z ) => {

		const f = H.floor( x, z );
		return f <= shallow && f >= deep && H.coast( x, z ) >= near;

	};
	// the same over bare sand: no seagrass, the hard ground's share under `hard` (the channels, the
	// grooves, the moat's sand pools, a beach's sand shallows; SeaHabitat.ts `reefCover`)
	const sand = ( H: SeaEcology, near: number, shallow: number, deep: number, hard = 0.15 ): Fits => ( x, z ) =>
		shallows( H, near, shallow, deep )( x, z ) && H.grass( x, z ) < 0.1 && H.reefCover( x, z ).hard < hard;
	return [
		{
			name: 'sardines', motion: 'fish', school: 0.5, night: 'disperse', anatomy: SP.SARDINE, paint: fishSkin( SP.SARDINE_SKIN ), geometry: () => fishGeometry( SP.SARDINE, 2 ),
			capacity: 3 * 400, groups: ( H ) => clamp( Math.round( H.coastLength / 140 ), 1, 3 ), members: [ 220, 400 ],
			scale: [ 0.15, 0.2 ], speed: [ 0.4, 0.55 ], freq: [ 4, 5.5 ], amp: 0.09, fold: 0.75,
			clear: 0.6, ceiling: - 0.6, pitch: 0.35, bank: 0.6, flash: 0.45,
			formation: ( rng, _k, n ) => {

				const s = Math.cbrt( n / 300 );
				return inEllipsoid( rng, 2.2 * s, 1.1 * s, 0.55 * s );

			},
			wander: [ 0.15, 0.1, 0.06 ], wanderPeriod: [ 4, 8 ],
			home: { cell: 8, apart: 30, fits: ( H ) => band( H, 10, 20, - 5.5 ) },
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 6, radius: [ 8, 16 ], margin: 3.5, height: ( x, z ) => clamp( H.floor( x, z ) * 0.4, - 3.2, - 1.4 ) }, band( H, 6, 23, - 4 ) ),
		},
		{
			name: 'mullet', motion: 'fish', school: 0.35, anatomy: SP.MULLET, paint: fishSkin( SP.MULLET_SKIN ), geometry: () => fishGeometry( SP.MULLET, 1 ),
			capacity: 8 * 80, groups: ( H ) => clamp( Math.round( H.coastLength / 40 ), 3, 8 ), members: [ 30, 80 ],
			scale: [ 0.35, 0.5 ], speed: [ 0.5, 0.7 ], freq: [ 2.6, 3.4 ], amp: 0.085, fold: 0.7,
			clear: 0.35, ceiling: - 0.45, pitch: 0.3, bank: 0.5,
			formation: ( rng, _k, n ) => inEllipsoid( rng, 2.6 * Math.sqrt( n / 30 ), 1.8 * Math.sqrt( n / 30 ), 0.35 ),
			wander: [ 0.6, 0.5, 0.12 ], wanderPeriod: [ 5, 10 ],
			home: { cell: 6, apart: 12, fits: ( H ) => ( x, z ) => band( H, 2, 8, - 1.8 )( x, z ) && H.floor( x, z ) >= - 4.5 && H.grass( x, z ) < 0.3 },
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 5, radius: [ 4, 9 ], margin: 1.5, height: ( x, z ) => H.floor( x, z ) + 0.7 }, ( x, z ) => band( H, 1.2, 14, - 1.6 )( x, z ) && H.floor( x, z ) >= - 6 ),
		},
		{
			name: 'amberjack', motion: 'fish', anatomy: SP.AMBERJACK, paint: fishSkin( SP.AMBERJACK_SKIN ), geometry: () => fishGeometry( SP.AMBERJACK, 0 ),
			shadow: { across: false, half: 0.36, radius: 0.07 },
			capacity: 14, groups: () => 1, members: [ 8, 14 ],
			scale: [ 0.8, 1.1 ], speed: [ 1.0, 1.3 ], freq: [ 2.2, 2.8 ], amp: 0.08, fold: 0.8,
			clear: 0.8, ceiling: - 0.9, pitch: 0.3, bank: 0.5,
			formation: ( rng ) => inEllipsoid( rng, 3, 2.2, 0.8 ),
			wander: [ 0.8, 0.6, 0.2 ], wanderPeriod: [ 4, 7 ],
			home: { cell: 8, apart: 60, fits: ( H ) => band( H, 14, 22, - 7 ) },
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 6, radius: [ 12, 22 ], margin: 3, height: ( x, z ) => clamp( H.floor( x, z ) * 0.5, - 4.5, - 2.2 ) }, band( H, 8, 23.5, - 4.5 ) ),
		},
		{
			name: 'green turtles', motion: 'turtle', night: 'rest', paint: turtleSkin( SP.TURTLE_SKIN ), geometry: () => turtleGeometry( 0 ),
			shadow: { across: false, half: 0.22, radius: 0.3 },
			// one to a few hundred square metres of seagrass: some one or two on an island of the
			// default size, the meadows lying in the moat's pools and the sheltered bays' shallows
			// (Bathymetry.ts seabedBeds)
			capacity: 4, groups: ( H ) => H.meadowArea < 150 ? 0 : clamp( Math.round( H.meadowArea / 400 ), 1, 4 ), members: [ 1, 1 ],
			// the carapace 0.8 to 1.1 m (the model's carapace is 0.72 of its length)
			scale: [ 0.8 / 0.72, 1.1 / 0.72 ], speed: [ 0.2, 0.3 ], freq: [ 0.28, 0.36 ], amp: 1, fold: 0,
			clear: 0.22, ceiling: - 0.12, pitch: 0.6, bank: 0.4,
			formation: () => ( { a: 0, b: 0, c: 0 } ),
			wander: [ 0.2, 0.3, 0.05 ], wanderPeriod: [ 8, 14 ],
			// a breath every 2 to 4 minutes, some 40 s up and back
			period: [ 120, 240 ],
			// grazing: a few strokes on (40 % of every 16 s), then a stop with its head down in the
			// grass, cropping it
			probe: { move: 0.4, pitch: 0.35, every: 16 },
			home: { cell: 4, apart: 12, fits: ( H ) => ( x, z ) => H.grass( x, z ) >= 0.45 && H.floor( x, z ) <= - 0.9 && H.coast( x, z ) >= 2 },
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 5, radius: [ 2.5, 7 ], margin: 0.6, height: ( x, z ) => H.floor( x, z ) + 0.3 }, ( x, z ) => H.grass( x, z ) >= 0.15 && H.floor( x, z ) <= - 0.8 && H.coast( x, z ) >= 1.5 ),
			height: ( y, t, m ) => y + ( - 0.12 * m.scale - y ) * breath( t, m.period, m.offset, 40, 0.38 ),
		},
		{
			name: 'red stingrays', motion: 'stingray', paint: raySkin( SP.STINGRAY_SKIN ), geometry: () => rayGeometry( false, 0 ),
			shadow: { across: false, half: 0.08, radius: 0.45 },
			capacity: 12, groups: ( H ) => clamp( Math.round( H.shelfArea / 200 ), 4, 12 ), members: [ 1, 1 ],
			scale: [ 0.6, 0.9 ], speed: [ 0.2, 0.32 ], freq: [ 0.8, 1.1 ], amp: 0.05, fold: 0,
			clear: 0.12, ceiling: - 0.8, pitch: 0.15, bank: 0.3,
			formation: () => ( { a: 0, b: 0, c: 0 } ),
			wander: [ 0.3, 0.3, 0.03 ], wanderPeriod: [ 8, 14 ],
			home: { cell: 5, apart: 7, fits: ( H ) => ( x, z ) => band( H, 2.5, 14, - 1.8 )( x, z ) && H.floor( x, z ) >= - 7 && H.grass( x, z ) < 0.15 },
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 5, radius: [ 4, 9 ], margin: 1, height: ( x, z ) => H.floor( x, z ) + 0.18 }, ( x, z ) => band( H, 1.5, 16, - 1.5 )( x, z ) && H.floor( x, z ) >= - 7 ),
		},
		{
			// the ocellated eagle ray: alone or two together over the sand (the channels, the grooves,
			// the sand flats and the slope's sand: no seagrass, no hard ground), gliding a metre or
			// so over it; some two or three round an island of the default size
			name: 'eagle rays', motion: 'eagleRay', paint: raySkin( SP.EAGLE_RAY_SKIN ), geometry: () => rayGeometry( true, 0 ),
			shadow: { across: true, half: 0.3, radius: 0.16 },
			capacity: 4 * 2, groups: ( H ) => clamp( Math.round( H.coastLength / 300 ), 1, 4 ), members: [ 1, 2 ],
			// the disc 1.1 to 1.7 m across
			scale: [ 1.1, 1.7 ], speed: [ 0.6, 0.85 ], freq: [ 0.38, 0.45 ], amp: 0.16, fold: 0,
			clear: 0.7, ceiling: - 0.9, pitch: 0.25, bank: 0.7,
			// a pair: the second a little behind and to the side, its flaps a beat behind
			formation: ( rng, k ) => ( { a: - k * 2.2 + ( rng() - 0.5 ) * 0.4, b: k * ( rng() < 0.5 ? 1 : - 1 ) * ( 0.6 + rng() * 0.4 ), c: ( rng() - 0.5 ) * 0.3, offset: - k * 0.6 } ),
			wander: [ 0.15, 0.2, 0.1 ], wanderPeriod: [ 9, 14 ],
			// a glide every 8 to 12 s
			period: [ 8, 12 ],
			home: { cell: 6, apart: 30, fits: ( H ) => sand( H, 3, - 1.8, - 7 ) },
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 6, radius: [ 7, 15 ], margin: 1.2, height: ( x, z, q ) => Math.min( H.floor( x, z ) + 0.9 + q() * 0.6, - 0.9 ) }, sand( H, 2, - 1.4, - 9, 0.3 ) ),
			ampAt: ( t, m ) => 0.3 + 0.7 * ( 1 - breath( t, m.period, m.offset, m.period * 0.45, 0.3 ) ),
		},
		{
			// the blacktip reef shark: each alone, patrolling the reef flat (the moat to the crest)
			// and the sandy shallows in long loops, its dorsal fin out of the water where it is under
			// a metre deep; some three or four round an island of the default size
			name: 'blacktip sharks', motion: 'fish', anatomy: SP.BLACKTIP, paint: fishSkin( SP.BLACKTIP_SKIN ), geometry: () => fishGeometry( SP.BLACKTIP, 0 ),
			shadow: { across: false, half: 0.36, radius: 0.075 },
			capacity: 6, groups: ( H ) => clamp( Math.round( H.coastLength / 160 ), 1, 6 ), members: [ 1, 1 ],
			// 1 to 1.5 m; a tail beat of about a hertz at its cruising speed (a Strouhal number
			// near 0.3 over a beat some a fifth of its length wide)
			scale: [ 1.0, 1.5 ], speed: [ 0.6, 0.9 ], freq: [ 0.8, 1.1 ], amp: 0.09, fold: 0,
			clear: 0.3, ceiling: - 0.16, pitch: 0.25, bank: 0.5,
			formation: () => ( { a: 0, b: 0, c: 0 } ),
			wander: [ 0, 0.8, 0.12 ], wanderPeriod: [ 10, 16 ],
			home: { cell: 8, apart: 22, fits: ( H ) => shallows( H, 4, - 0.6, - 3 ) },
			// mid-water where it is deep enough, at the surface in the shallowest (`shallows`)
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 7, radius: [ 10, 22 ], margin: 1, height: ( x, z ) => Math.min( Math.max( H.floor( x, z ) * 0.35, H.floor( x, z ) + 0.4 ), - 0.16 ) }, shallows( H, 2, - 0.5, - 4 ) ),
		},
		{
			name: 'dolphins', motion: 'cetacean', anatomy: SP.DOLPHIN, paint: fishSkin( SP.DOLPHIN_SKIN ), geometry: () => fishGeometry( SP.DOLPHIN, 0 ),
			shadow: { across: false, half: 0.36, radius: 0.09 },
			capacity: 9, groups: () => 1, members: [ 6, 9 ],
			scale: [ 2.2, 2.6 ], speed: [ 2.2, 2.6 ], freq: [ 1.1, 1.4 ], amp: 0.075, fold: 0,
			clear: 1, ceiling: - 0.05, pitch: 0.45, bank: 0.5,
			// in pairs, each pair breathing together
			formation: ( rng, k ) => {

				const pair = k >> 1, r = mulberry32( 0xd0 + pair );
				const a = ( r() - 0.6 ) * 12, b = ( r() - 0.5 ) * 8;
				return { a: a + ( k & 1 ) * 0.5 + ( rng() - 0.5 ) * 0.2, b: b + ( k & 1 ) * 1.1, c: ( rng() - 0.5 ) * 0.3, offset: r() * 20 };

			},
			wander: [ 0.8, 0.6, 0.15 ], wanderPeriod: [ 6, 11 ],
			// a breath every 8 to 20 s (the pair's), 2.6 s from the dive to the dive
			period: [ 8, 20 ],
			route: ( H, _home, rng ) => SwimPath.ring( H.centre, ( x, z ) => H.coast( x, z ) < 0, rng, { points: 8, off: [ 16, 26 ], margin: 4, height: () => - 1.5 }, band( H, 14, Infinity, - 8 ) ),
			height: ( y, t, m ) => y + ( - 0.05 - y ) * breath( t, m.period, m.offset, 2.6, 0.5 ),
		},
		{
			name: 'whale shark', motion: 'fish', anatomy: SP.WHALE_SHARK, paint: fishSkin( SP.WHALE_SHARK_SKIN ), geometry: () => fishGeometry( SP.WHALE_SHARK, 0 ),
			shadow: { across: false, half: 0.36, radius: 0.085 },
			capacity: 1, groups: () => 1, members: [ 1, 1 ],
			scale: [ 7, 8 ], speed: [ 0.8, 1.0 ], freq: [ 0.25, 0.3 ], amp: 0.06, fold: 0,
			clear: 1.5, ceiling: - 1.2, pitch: 0.15, bank: 0.3,
			formation: () => ( { a: 0, b: 0, c: 0 } ),
			wander: [ 0, 0.8, 0.25 ], wanderPeriod: [ 18, 26 ],
			route: ( H, _home, rng ) => SwimPath.ring( H.centre, ( x, z ) => H.coast( x, z ) < 0, rng, { points: 8, off: [ 28, 42 ], margin: 6, height: ( _x, _z, r ) => - 1.8 - r() * 0.5 }, band( H, 20, Infinity, - 8.8 ) ),
		},
		{
			// drifting in loose swarms in the upper water over the shelf's edge, each bell pulsing
			// about once a second; the bell's diameter 15 to 30 cm
			name: 'moon jellies', motion: 'jelly', paint: jellySkin( SP.JELLY_SKIN ), geometry: jellyGeometry,
			capacity: 4 * 30, groups: ( H ) => clamp( Math.round( H.coastLength / 120 ), 1, 4 ), members: [ 12, 30 ],
			scale: [ 0.15, 0.3 ], speed: [ 0.03, 0.06 ], freq: [ 0.6, 0.9 ], amp: 1, fold: 0,
			clear: 0.8, ceiling: - 0.5, pitch: 0, bank: 0,
			formation: ( rng, _k, n ) => inEllipsoid( rng, 3 * Math.sqrt( n / 20 ), 3 * Math.sqrt( n / 20 ), 0.9 ),
			wander: [ 0.4, 0.4, 0.35 ], wanderPeriod: [ 10, 20 ],
			home: { cell: 10, apart: 25, fits: ( H ) => band( H, 8, 22, - 3 ) },
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 5, radius: [ 3, 6 ], margin: 3, height: ( x, z ) => clamp( H.floor( x, z ) * 0.4, - 3, - 1.2 ) }, band( H, 5, 23.5, - 2.5 ) ),
		},
		// the reef's fish, round the reef stones (SeaHabitat.ts `reefs`): their numbers follow the
		// stones'; a stone's footprint reaches about 1.2 times its size from its centre
		{
			name: 'chromis', motion: 'fish', night: 'shelter', anatomy: SP.CHROMIS, paint: fishSkin( SP.CHROMIS_SKIN ), geometry: () => fishGeometry( SP.CHROMIS, 2 ),
			capacity: 64 * 50, groups: ( H ) => reefGroups( H, 3, 40 ), members: [ 20, 50 ], offshore: { per: 12, most: 24 },
			scale: [ 0.1, 0.15 ], speed: [ 0.1, 0.16 ], freq: [ 4.5, 6.5 ], amp: 0.08, fold: 0.4,
			clear: 0.5, ceiling: - 0.6, pitch: 0.3, bank: 0.4,
			// a loose cloud over the stone, each fish hovering and darting about its place
			formation: ( rng, _k, n ) => {

				const s = Math.sqrt( n / 30 );
				return inEllipsoid( rng, 1.1 * s, 0.9 * s, 0.45 * s );

			},
			wander: [ 0.35, 0.35, 0.2 ], wanderPeriod: [ 3, 6 ],
			home: { reef: true, apart: 4 },
			route: ( H, home, rng ) => {

				const r = home.reef!, top = r.top;
				return SwimPath.around( home, rng, { points: 5, radius: [ r.size * 0.4, r.size * 0.4 + 1.2 ], margin: 0.5, height: ( _x, _z, q ) => Math.min( top + 0.5 + q() * 0.6, - 0.7 ) }, ( x, z ) => H.floor( x, z ) < - 1.2 );

			},
		},
		{
			name: 'butterflyfish', motion: 'fish', night: 'shelter', anatomy: SP.BUTTERFLYFISH, paint: fishSkin( SP.BUTTERFLYFISH_SKIN ), geometry: () => fishGeometry( SP.BUTTERFLYFISH, 1 ),
			capacity: 30 * 2, groups: ( H ) => reefGroups( H, 5, 20 ), members: [ 2, 2 ], offshore: { per: 30, most: 10 },
			scale: [ 0.14, 0.2 ], speed: [ 0.15, 0.25 ], freq: [ 3, 4.5 ], amp: 0.06, fold: 0.3,
			clear: 0.35, ceiling: - 0.6, pitch: 0.4, bank: 0.4,
			// a pair, side by side, one a little behind
			formation: ( rng, k ) => ( { a: - k * 0.3 + ( rng() - 0.5 ) * 0.1, b: k * 0.25, c: ( rng() - 0.5 ) * 0.1 } ),
			wander: [ 0.3, 0.3, 0.15 ], wanderPeriod: [ 4, 8 ],
			home: { reef: true, apart: 6 },
			route: ( H, home, rng ) => {

				const r = home.reef!, foot = r.size * 1.25;
				return SwimPath.around( home, rng, { points: 6, radius: [ foot + 0.4, foot + 2.5 ], margin: 0.4, height: ( x, z, q ) => H.floor( x, z ) + 0.5 + q() * 0.4 }, ( x, z ) => H.offReef( x, z, 0.35 ) && H.floor( x, z ) < - 1 );

			},
		},
		// the shallows' schools and grazers
		{
			name: 'sergeants', motion: 'fish', night: 'shelter', anatomy: SP.SERGEANT, paint: fishSkin( SP.SERGEANT_SKIN ), geometry: () => fishGeometry( SP.SERGEANT, 2 ),
			capacity: 36 * 40, groups: ( H ) => reefGroups( H, 4, 24 ), members: [ 15, 40 ], offshore: { per: 25, most: 12 },
			scale: [ 0.14, 0.2 ], speed: [ 0.15, 0.25 ], freq: [ 3.5, 5 ], amp: 0.07, fold: 0.4,
			clear: 0.8, ceiling: - 0.5, pitch: 0.3, bank: 0.4,
			// a loose school hovering over the reef, higher in the water than the chromis
			formation: ( rng, _k, n ) => {

				const s = Math.sqrt( n / 25 );
				return inEllipsoid( rng, 1.6 * s, 1.2 * s, 0.5 * s );

			},
			wander: [ 0.4, 0.4, 0.25 ], wanderPeriod: [ 4, 8 ],
			home: { reef: true, apart: 5 },
			route: ( H, home, rng ) => {

				const r = home.reef!;
				return SwimPath.around( home, rng, { points: 5, radius: [ r.size * 0.5 + 0.5, r.size * 0.5 + 2.5 ], margin: 0.5, height: ( _x, _z, q ) => Math.min( r.top + 1.2 + q() * 1.2, - 0.6 ) }, ( x, z ) => H.floor( x, z ) < - 1.4 );

			},
		},
		{
			name: 'rabbitfish', motion: 'fish', school: 0.35, night: 'rest', anatomy: SP.RABBITFISH, paint: fishSkin( SP.RABBITFISH_SKIN ), geometry: () => fishGeometry( SP.RABBITFISH, 1 ),
			capacity: 10 * 60, groups: ( H ) => clamp( Math.round( H.meadowArea / 500 ), 1, 10 ), members: [ 20, 60 ],
			scale: [ 0.2, 0.3 ], speed: [ 0.2, 0.35 ], freq: [ 2.8, 3.8 ], amp: 0.07, fold: 0.5,
			clear: 0.45, ceiling: - 0.8, pitch: 0.3, bank: 0.45,
			formation: ( rng, _k, n ) => inEllipsoid( rng, 2.4 * Math.sqrt( n / 30 ), 1.8 * Math.sqrt( n / 30 ), 0.35 ),
			wander: [ 0.5, 0.4, 0.12 ], wanderPeriod: [ 5, 10 ],
			home: { cell: 7, apart: 14, fits: ( H ) => ( x, z ) => H.grass( x, z ) > 0.5 && band( H, 3, 22, - 3.5 )( x, z ) && H.floor( x, z ) > - 9 },
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 5, radius: [ 3, 7 ], margin: 1.2, height: ( x, z ) => H.floor( x, z ) + 0.6 }, ( x, z ) => band( H, 2, 23, - 3 )( x, z ) && H.floor( x, z ) > - 10 ),
		},
		{
			name: 'jack mackerel', motion: 'fish', school: 0.5, night: 'disperse', anatomy: SP.JACK_MACKEREL, paint: fishSkin( SP.JACK_MACKEREL_SKIN ), geometry: () => fishGeometry( SP.JACK_MACKEREL, 2 ),
			capacity: 5 * 450, groups: ( H ) => clamp( Math.round( H.coastLength / 50 ), 2, 5 ), members: [ 250, 450 ],
			scale: [ 0.2, 0.28 ], speed: [ 0.5, 0.75 ], freq: [ 3.5, 4.5 ], amp: 0.085, fold: 0.75,
			clear: 0.8, ceiling: - 0.8, pitch: 0.35, bank: 0.6, flash: 0.4,
			formation: ( rng, _k, n ) => {

				const s = Math.cbrt( n / 250 );
				return inEllipsoid( rng, 2.6 * s, 1.4 * s, 0.7 * s );

			},
			wander: [ 0.2, 0.12, 0.08 ], wanderPeriod: [ 4, 8 ],
			home: { cell: 8, apart: 20, fits: ( H ) => ( x, z ) => band( H, 5, 16, - 3 )( x, z ) && H.floor( x, z ) > - 8 },
			route: ( H, home, rng ) => SwimPath.around( home, rng, { points: 6, radius: [ 5, 10 ], margin: 2.5, height: ( x, z ) => clamp( H.floor( x, z ) * 0.5, - 3, - 1.2 ) }, ( x, z ) => band( H, 3, 20, - 2.5 )( x, z ) && H.floor( x, z ) > - 10 ),
		},
		{
			name: 'parrotfish', motion: 'fish', night: 'shelter', anatomy: SP.PARROTFISH, paint: fishSkin( SP.PARROTFISH_SKIN ), geometry: () => fishGeometry( SP.PARROTFISH, 1 ),
			capacity: 26 * 6, groups: ( H ) => reefGroups( H, 6, 16 ), members: [ 2, 6 ], offshore: { per: 30, most: 10 },
			scale: [ 0.35, 0.55 ], speed: [ 0.25, 0.4 ], freq: [ 1.8, 2.6 ], amp: 0.06, fold: 0.3,
			clear: 0.35, ceiling: - 0.8, pitch: 0.35, bank: 0.45,
			formation: ( rng ) => inEllipsoid( rng, 1.5, 1, 0.3 ),
			wander: [ 0.5, 0.4, 0.15 ], wanderPeriod: [ 5, 9 ],
			home: { reef: true, apart: 8 },
			route: ( H, home, rng ) => {

				const r = home.reef!;
				return SwimPath.around( home, rng, { points: 6, radius: [ r.size + 0.5, r.size + 4 ], margin: 0.5, height: ( x, z, q ) => H.floor( x, z ) + 0.6 + q() * 0.5 }, ( x, z ) => H.offStones( x, z, 0.4 ) && H.floor( x, z ) < - 1.4 );

			},
		},
		{
			// schools of a hundred or more picking plankton in mid-water off the reef's edge, into the
			// reef by night
			name: 'fusiliers', motion: 'fish', school: 0.4, night: 'shelter', anatomy: SP.FUSILIER, paint: fishSkin( SP.FUSILIER_SKIN ), geometry: () => fishGeometry( SP.FUSILIER, 2 ),
			capacity: 9 * 160, groups: ( H ) => reefGroups( H, 12, 6 ), members: [ 60, 160 ], offshore: { per: 40, most: 3 },
			scale: [ 0.18, 0.26 ], speed: [ 0.3, 0.45 ], freq: [ 3.5, 4.5 ], amp: 0.08, fold: 0.7,
			clear: 1, ceiling: - 0.8, pitch: 0.3, bank: 0.6, flash: 0.25,
			formation: ( rng, _k, n ) => {

				const s = Math.cbrt( n / 100 );
				return inEllipsoid( rng, 2.4 * s, 1.6 * s, 0.8 * s );

			},
			wander: [ 0.25, 0.2, 0.12 ], wanderPeriod: [ 4, 8 ],
			home: { reef: true, apart: 12 },
			route: ( H, home, rng ) => {

				const r = home.reef!;
				return SwimPath.around( home, rng, { points: 6, radius: [ r.size + 2, r.size + 7 ], margin: 1.5, height: ( x, z, q ) => Math.min( Math.max( r.top + 1.5 + q() * 1.5, H.floor( x, z ) + 1.5 ), - 1.2 ) }, ( x, z ) => H.floor( x, z ) < - 2.4 );

			},
		},
		{
			// a few together over the sand beside the reef, each swimming on a little, then stopping
			// head down to probe the sand with its barbels; resting on the floor by night
			name: 'goatfish', motion: 'fish', night: 'rest', anatomy: SP.GOATFISH, paint: fishSkin( SP.GOATFISH_SKIN ), geometry: () => fishGeometry( SP.GOATFISH, 1 ),
			capacity: 24 * 8, groups: ( H ) => reefGroups( H, 6, 16 ), members: [ 3, 8 ], offshore: { per: 25, most: 8 },
			scale: [ 0.2, 0.3 ], speed: [ 0.18, 0.28 ], freq: [ 2.6, 3.6 ], amp: 0.07, fold: 0.5,
			clear: 0.13, ceiling: - 0.8, pitch: 0.3, bank: 0.4,
			formation: ( rng, _k, n ) => inEllipsoid( rng, 1.1 * Math.sqrt( n / 5 ), 0.8 * Math.sqrt( n / 5 ), 0.06 ),
			wander: [ 0.12, 0.12, 0.02 ], wanderPeriod: [ 6, 10 ],
			// on for 45 % of every 5 to 9 s, then some 30 degrees head down
			period: [ 5, 9 ], probe: { move: 0.45, pitch: 0.55 },
			home: { reef: true, apart: 7 },
			route: ( H, home, rng ) => {

				const r = home.reef!, foot = r.size * 1.25;
				return SwimPath.around( home, rng, { points: 6, radius: [ foot + 1, foot + 5 ], margin: 0.5, height: ( x, z ) => H.floor( x, z ) + 0.15 }, ( x, z ) => H.offReef( x, z, 0.5 ) && H.floor( x, z ) < - 1.5 && H.grass( x, z ) < 0.3 );

			},
		},
	];

}

// ------------------------------------------------------------------ the sea's life

const _q = new THREE.Quaternion(), _e = new THREE.Euler( 0, 0, 0, 'YXZ' );
// the least darkest share of a shadow worth a caster's place (render/lighting/SwimmerShadows.ts)
const SHADOW_LEAST = 0.15;
// the twilight's changeover (the sun's elevation, degrees): the reef's day fish take to the reef
// as the sun sets and are in it some 20 minutes later, at about -4 degrees, and leave it in the
// same window at dawn (the changeover in the twilight, Hobson 1972; the window is ours)
const DUSK = [ 1, - 4 ] as const;
// how far a dispersed school spreads by night (times its day's formation)
const DISPERSE = 2.5;
// the heading a member keeps while it holds still (resting, sheltering, a forager stopped): a
// drift along its route's heading this far (m) in the heading's finite-difference step, which
// outweighs what is left of its wander
const HOLD = 0.05;

export class SeaLife {

	readonly group = new THREE.Group();
	private readonly kinds: Kind[];
	private readonly meshes: Swimmers[];
	private readonly habitat: SeaEcology;
	private readonly groups: Group[];
	private readonly at: PathPoint = { x: 0, z: 0, y: 0, hx: 0, hz: 1, curve: 0 };
	// a member's place by night on its route (`rest`)
	private readonly station: PathPoint = { x: 0, z: 0, y: 0, hx: 0, hz: 1, curve: 0 };
	// the night's share (0 by day .. 1 by night: DUSK), set each update
	private night = 0;
	// what the last `where` left for the heading: the route's (or the station's) heading and how far
	// to drift along it (HOLD)
	private hx = 0;
	private hz = 1;
	private hold = 0;
	private readonly pose: Pose = { x: 0, y: 0, z: 0, scale: 1, qx: 0, qy: 0, qz: 0, qw: 1, phase: 0, amp: 0, bend: 0, fold: 0, px: 0, py: 0, pz: 0, pphase: 0 };

	private readonly shared: Shared;

	constructor( ecology: SeaEcology, shared: Shared, waveMaps: WaveMaps, time: number ) {

		this.group.name = 'sea life';
		this.shared = shared;
		this.kinds = kinds();
		this.meshes = this.kinds.map( ( K ) => {

			const material = makeSwimmerMaterial( { name: K.name, motion: K.motion, paint: K.paint, anatomy: K.anatomy, shared, waveMaps } );
			const s = new Swimmers( K.name, K.geometry(), material, K.capacity );
			this.group.add( s.mesh );
			return s;

		} );
		this.habitat = ecology;
		this.groups = runSteps( this.layout( ecology ) );
		this.update( time, 0 );

	}

	/** The meshes of the kinds that never reach the sea's surface: the highest a kind's centre
	 * rises (its least depth, `ceiling`, to which a breath rises) plus half its longest body stays
	 * under the sea's level. The sea's mirror leaves them out (render/ocean/SeaMirror.ts `leaveOut`);
	 * the breathers and the whale shark near the surface stay in it. */
	underSea(): THREE.Object3D[] {

		const level = this.shared.waterLevel.value;
		return this.kinds.flatMap( ( K, k ) => K.ceiling + 0.5 * K.scale[ 1 ] < level ? [ this.meshes[ k ].mesh ] : [] );

	}

	/** The ecology the groups are laid out on (the diagnostics' map, tools/island/sea-map.mjs). */
	get ecology(): SeaEcology {

		return this.habitat;

	}

	/** Where each kind swims at scene time `time` (the diagnostics' map): every member's ( x, z ). */
	places( time: number ): Record<string, number[]> {

		const out: Record<string, number[]> = {};
		for ( const g of this.groups ) {

			const list = out[ g.kind.name ] ??= [];
			for ( const m of g.members ) {

				this.where( g, m, time, this.p0 );
				list.push( this.p0.x, this.p0.z );

			}

		}
		return out;

	}

	/** How many of each kind swim (the diagnostics). */
	counts(): Record<string, number> {

		const out: Record<string, number> = {};
		for ( const g of this.groups ) out[ g.kind.name ] = ( out[ g.kind.name ] ?? 0 ) + g.members.length;
		return out;

	}

	/** Writes every creature at scene time `time`; `dt` the clock's step since the last frame (0
	 * paused: the previous position is the current one); with `view`, the camera's view-projection,
	 * only the groups and the shadows that can lie in it (all, without one); `elevation`, the sun's (degrees), which sets the
	 * night's share (DUSK; none: the day's). */
	update( time: number, dt: number, view?: THREE.Matrix4, elevation?: number ): void {

		this.night = elevation === undefined ? 0 : smooth( DUSK[ 0 ], DUSK[ 1 ], elevation );
		for ( const m of this.meshes ) m.begin();
		const casters = this.casters;
		casters.length = 0;
		this.culled = !! view;
		if ( view ) this.frustum.setFromProjectionMatrix( view );
		let n = 0;
		for ( const g of this.groups ) {

			// a group in the reef by night, or wholly out of view, is neither drawn nor casts a shadow
			if ( g.kind.night === 'shelter' && this.night >= 1 ) continue;
			if ( this.culled && ! this.frustum.intersectsSphere( g.bound ) ) continue;
			const mesh = this.meshes[ this.kinds.indexOf( g.kind ) ];
			const S = this.school.set( 0, 0, 0, 0 ), F = this._forward.set( 0, 0, 0 );
			for ( const m of g.members ) {

				const P = this.write( g, m, time, dt );
				mesh.push( P );
				if ( g.kind.shadow ) this.caster( g.kind.shadow, P, n ++, 1 );
				if ( g.kind.school ) {

					S.x += P.x; S.y += P.y; S.z += P.z;
					F.add( this._axis.set( 0, 0, 1 ).applyQuaternion( _q.set( P.qx, P.qy, P.qz, P.qw ) ) );

				}

			}
			if ( g.kind.school && g.members.length ) {

				// the school's outline: a capsule as wide as the school along its mean heading (a school
				// spread out by night stops less of the beam over a wider outline)
				S.multiplyScalar( 1 / g.members.length );
				F.y = 0;
				if ( F.lengthSq() < 1e-6 ) F.set( 0, 0, 1 );
				F.normalize();
				const spread = this.spread( g.kind ), r = g.across * spread, half = Math.max( g.along * spread - r, 0 );
				this.caster( { across: false, half: 1, radius: 1 }, { x: S.x, y: S.y, z: S.z, scale: 1 } as Pose, n ++, g.kind.school / ( spread * spread ), r, F.multiplyScalar( half ) );

			}

		}
		for ( const m of this.meshes ) m.end();
		// the shadows worth drawing: those in view, the strongest first, a body near the floor
		// before one high over it
		casters.sort( ( a, b ) => b.strength - a.strength || a.order - b.order );
		setSwimmerShadows( this.shared.swimmerShadows, casters.slice( 0, SWIMMER_SHADOWS ) );

	}

	private readonly casters: ( SwimmerCapsule & { strength: number; order: number } )[] = [];
	private readonly pool: ( SwimmerCapsule & { strength: number; order: number } )[] = [];
	private readonly _axis = new THREE.Vector3();
	private readonly _forward = new THREE.Vector3();
	private readonly school = new THREE.Vector4();
	private readonly frustum = new THREE.Frustum();
	private readonly _sphere = new THREE.Sphere();
	// whether this frame's casters are culled to the camera's view (none given: all are kept)
	private culled = false;

	// a swimmer's capsule (render/lighting/SwimmerShadows.ts), kept if its shadow's darkest share
	// times the share of the beam it stops (`cover`) reaches SHADOW_LEAST: a band 2r wide blurred over
	// 2 forwardAngle times its height over the floor; and if the shadow can lie in view (a sphere
	// round the body and the floor under it). A school passes its own radius and half-axis.
	private caster( shadow: NonNullable<Kind[ 'shadow' ]>, P: Pose, order: number, cover: number, radius?: number, half?: THREE.Vector3 ): void {

		const r = radius ?? shadow.radius * P.scale;
		const floor = this.habitat.floor( P.x, P.z ), h = Math.max( P.y - floor, 0 );
		const strength = Math.min( 1, 2 * r / Math.max( 2 * this.shared.forwardAngle.value * h, 0.02 ) ) * cover;
		if ( strength < SHADOW_LEAST ) return;
		const axis = half ?? this._axis.set( shadow.across ? 1 : 0, 0, shadow.across ? 0 : 1 ).applyQuaternion( _q.set( P.qx, P.qy, P.qz, P.qw ) ).multiplyScalar( shadow.half * P.scale );
		this._sphere.center.set( P.x, ( P.y + floor ) / 2, P.z );
		this._sphere.radius = axis.length() + r + h / 2 + 1;
		if ( this.culled && ! this.frustum.intersectsSphere( this._sphere ) ) return;
		const c = this.pool[ this.casters.length ] ?? ( this.pool[ this.casters.length ] = { ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, r: 0, cover: 1, strength: 0, order: 0 } );
		c.ax = P.x - axis.x; c.ay = P.y - axis.y; c.az = P.z - axis.z;
		c.bx = P.x + axis.x; c.by = P.y + axis.y; c.bz = P.z + axis.z;
		c.r = r; c.cover = cover; c.strength = strength; c.order = order;
		this.casters.push( c );

	}

	// ------------------------------------------------------------------ the layout

	private * layout( H: SeaEcology ): Generator<void, Group[]> {

		const groups: Group[] = [];
		for ( let i = 0; i < this.kinds.length; i ++ ) {

			const K = this.kinds[ i ], want = K.groups( H ), salt = nameSalt( K.name );
			const routes = K.home ? yield* homeRoutes( H, K, salt, want ) : yield* this.rings( H, K, salt, want );
			if ( K.offshore && H.outcrops.length ) routes.push( ...yield* homeRoutes( H, K, salt + 0x10000, clamp( Math.round( H.outcrops.length / K.offshore.per ), 1, K.offshore.most ), true ) );
			let room = K.capacity;
			for ( const { path, rng, home } of routes ) {

				const n = Math.min( room, Math.round( between( rng, [ K.members[ 0 ], K.members[ 1 ] + 0.49 ] ) ) );
				if ( n <= 0 ) break;
				room -= n;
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
				const along = Math.max( ...members.map( ( m ) => Math.abs( m.a ) + m.wa ) ), across = Math.max( ...members.map( ( m ) => Math.abs( m.b ) + m.wb ) );
				// (a member keeps within its place's reach of the route, and above it no higher than
				// the surface, below no lower than the floor under it, some 10 m)
				// (a school spread by night reaches DISPERSE times as far)
				const up = Math.max( ...members.map( ( m ) => Math.abs( m.c ) + m.wc ) ), b = path.bound;
				const reach = K.night === 'disperse' ? DISPERSE : 1;
				const bound = new THREE.Sphere( new THREE.Vector3( b.x, b.y, b.z ), b.r + Math.hypot( across, up ) * reach + 10 );
				groups.push( { kind: K, path, speed: between( rng, K.speed ), s0: rng() * path.length, members, along, across, bound, home } );
				yield;

			}

		}
		return groups;

	}

	// the offshore kinds' rings round the island, a few tries each
	private * rings( H: SeaEcology, K: Kind, salt: number, count: number ): Generator<void, Route[]> {

		const out: Route[] = [];
		for ( let k = 0; k < count * 4 && out.length < count; k ++ ) {

			const rng = mulberry32( 0x0ff5 + salt * 97 + k );
			const path = K.route( H, H.centre, rng );
			if ( path ) out.push( { path, rng } );
			yield;

		}
		return out;

	}

	// ------------------------------------------------------------------ the motion

	// a dispersing school's spread at the night's share (1 by day)
	private spread( K: Kind ): number {

		return K.night === 'disperse' ? 1 + ( DISPERSE - 1 ) * this.night : 1;

	}

	// the member's place at time t, into `out`; leaves the route's point in `at`, and in `hx`, `hz`
	// and `hold` the heading it keeps while it holds still
	private where( g: Group, m: Member, t: number, out: { x: number; y: number; z: number } ): void {

		const K = g.kind, H = this.habitat, q = this.at, k = this.spread( K );
		const w = m.wf * t;
		// how far along its route: the group's speed times the time, or a forager's stops and goes
		// (the same distance each period, covered in its first `move` share)
		let go = g.speed * t;
		if ( K.probe ) {

			const period = K.probe.every ?? m.period, f = ( t + m.offset ) / period;
			go = g.speed * period * ( Math.floor( f ) + smooth( 0, K.probe.move, f - Math.floor( f ) ) );

		}
		g.path.at( g.s0 + go + m.a * k + m.wa * k * Math.sin( w + m.pa ), q );
		const b = m.b * k + m.wb * k * Math.sin( w * 0.83 + m.pb );
		let x = q.x - q.hz * b, z = q.z + q.hx * b;
		let y = q.y + m.c * k + m.wc * k * Math.sin( w * 1.27 + m.pc );
		// kept clear of the floor (a soft floor: it eases up over a rise) and under the surface
		const floor = H.floor( x, z ) + K.clear, d = y - floor, soft = 0.3;
		y = floor + ( d > soft * 6 ? d : soft * Math.log1p( Math.exp( d / soft ) ) );
		y = Math.min( y, K.ceiling );
		if ( K.height ) y = Math.max( K.height( y, t, m, x, z, H ), floor );
		this.hx = q.hx; this.hz = q.hz;
		this.hold = K.probe ? HOLD : 0;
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
			this.hold += HOLD * n;

		}
		out.x = x; out.y = y; out.z = z;

	}

	// a forager's share of its stop with its head down, at time t (0 while it swims on)
	private probing( K: Kind, m: Member, t: number ): number {

		if ( ! K.probe ) return 0;
		const f = ( t + m.offset ) / ( K.probe.every ?? m.period ), u = f - Math.floor( f );
		return smooth( K.probe.move, K.probe.move + 0.08, u ) * ( 1 - smooth( 0.92, 1, u ) );

	}

	private readonly p0 = { x: 0, y: 0, z: 0 };
	private readonly p1 = { x: 0, y: 0, z: 0 };

	private write( g: Group, m: Member, t: number, dt: number ): Pose {

		const K = g.kind, P = this.pose, p0 = this.p0, p1 = this.p1;
		this.where( g, m, t, p0 );
		// the route's curvature where the member is (the last `where` left it in `at`), and the
		// heading it keeps while it holds still
		const curve = this.at.curve, hx = this.hx, hz = this.hz, hold = this.hold;
		this.where( g, m, t - STEP, p1 );
		let vx = p0.x - p1.x, vz = p0.z - p1.z;
		const vy = p0.y - p1.y;
		if ( hold > 0 ) {

			vx += hx * hold; vz += hz * hold;

		}
		const vh = Math.sqrt( vx * vx + vz * vz ) + 1e-9;
		const yaw = Math.atan2( vx, vz );
		const probe = this.probing( K, m, t );
		const pitch = clamp( Math.atan2( vy, vh ), - K.pitch, K.pitch ) - ( probe > 0 ? K.probe!.pitch * probe : 0 );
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
		// (a fish resting by night, or stopped to probe, only sculls)
		if ( K.night === 'rest' && this.night > 0 ) P.amp *= 1 - 0.75 * this.night;
		if ( probe > 0 ) P.amp *= 1 - 0.6 * probe;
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
