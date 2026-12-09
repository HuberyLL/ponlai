import * as THREE from 'three/webgpu';
import { type Shared, type WaveMaps, type LocalLightKind, type LocalSource, TEMPORAL } from '../../render/index.ts';
import type { SeaHabitat } from './SeaHabitat.ts';
import { Swimmers, type Pose } from './Swimmers.ts';
import { makeSwimmerMaterial, swimmerCasterPosition, fishSkin, raySkin, turtleSkin, jellySkin, jellyLightPerGlow, jellyPulse, setSwimmerGlow, type Painter } from './SwimmerMaterial.ts';
import { STEP as SIM_STEP, type FishState } from './Schools.ts';
import { clamp, type KindName, type Member } from './SeaKinds.ts';
import * as SP from './SeaSpecies.ts';
import type { Group } from './SeaLayout.ts';
import { SeaLifeMotion, nightShare, STEP, drawnPitch, drawnBend } from './SeaMotion.ts';

export type { Layer } from './SeaKinds.ts';
export { SeaLifeMotion, nightShare } from './SeaMotion.ts';
export { reefPatches, coastStations, seaLifeCensus, PERCEIVE, type ReefPatches, type CoastStation, type Course, type SeaLifeCensus } from './SeaLayout.ts';

// The sea's life round the island, drawn.
//
// A warm coast's fringing reef's animals, each where it lives and in the numbers its habitat holds.
// The kinds and their values (body, numbers, homes, routes, night, ways) are SeaKinds.ts's; how many
// groups each kind gets, where their homes lie and each one's route, from the land: SeaLayout.ts.
// How they move and decide, the stepped runs and the night: SeaMotion.ts. Those modules draw
// nothing and import nothing that draws (each kind's paint is here, by its name: `paints`), so the
// node tools load them alone (tools/island/verify-sea-life.mjs).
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
// what the view shows of a group by its fish's length on the screen, as a share of the screen's
// height (the nearest of its bound to the camera; in pixels of a 1080 px high screen): a school
// whose fish are under SIM_LEAST is carried, not simulated (too small for its swimming to show),
// and a group whose fish are under DRAW_LEAST is not drawn (under a pixel, lost in the water)
const SIM_LEAST = 3 / 1080, DRAW_LEAST = 1 / 1080;

const _q = new THREE.Quaternion(), _e = new THREE.Euler( 0, 0, 0, 'YXZ' );

// each kind's paint (SwimmerMaterial.ts), by its name in SeaKinds.ts's kinds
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
	 * (look/ExposureLook.ts), which the moon jellies' light is scaled by, as the yunpeng's is. */
	constructor( habitat: SeaHabitat, shared: Shared, waveMaps: WaveMaps, time: number, nightMeterLift: number ) {

		super( habitat );
		this.group.name = 'sea life';
		this.shared = shared;
		this.lamp = 2 ** - nightMeterLift;
		const paint = paints();
		this.meshes = this.kinds.map( ( K ) => {

			const material = makeSwimmerMaterial( { name: K.name, motion: K.motion, paint: paint[ K.name ], anatomy: K.anatomy, stroke: K.stroke, shared, waveMaps } );
			const s = new Swimmers( K.name, K.geometry(), material, Math.max( 1, this.groups.reduce( ( n, g ) => n + ( g.kind === K ? g.members.length : 0 ), 0 ) ) );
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

	/** Takes the schools to scene time `time` (`advance`: a school near the view runs its
	 * simulation, one out of it is carried with its target, SeaMotion.ts `sees`) and writes every
	 * creature there; `dt` the clock's step since the last frame (0 paused: no step, and the previous
	 * position is the current one);
	 * with `view`, the camera's view-projection, only the groups that can lie in it, or cast a shadow
	 * there (all, without one); `elevation`, the sun's (degrees), which sets the night's share (DUSK;
	 * none: the day's); `glow`, the night's share of the creatures' own light (sky/DayCycle.ts
	 * `nightGlowShare`: the moon jellies'). */
	update( time: number, dt: number, view?: THREE.Matrix4, elevation?: number, glow = 0 ): void {

		setSwimmerGlow( glow * this.lamp );
		if ( view ) { this.frustum.setFromProjectionMatrix( view ); this.vp = view.elements; }
		this.sees = view ? this.inView : null;
		this.advance( time, elevation === undefined ? 0 : nightShare( elevation ), elevation );
		for ( const m of this.meshes ) m.begin();
		for ( const g of this.groups ) {

			// a group in the reef by night, wholly out of view or under a pixel there, is neither drawn
			// nor casts a shadow
			if ( ! this.drawn( g ) ) continue;
			if ( view && ( ! this.frustum.intersectsSphere( g.bound ) || this.onScreen( this.lengths.get( g )!, g.bound.center.x, g.bound.center.y, g.bound.center.z, g.bound.radius ) < DRAW_LEAST ) ) continue;
			const mesh = this.meshes[ this.kinds.indexOf( g.kind ) ];
			if ( g.school || g.pack ) for ( let i = 0; i < g.members.length; i ++ ) mesh.push( this.writeStepped( g, i, time, dt ) );
			else for ( const m of g.members ) mesh.push( this.write( g, m, time, dt ) );

		}
		for ( const m of this.meshes ) m.end();

	}

	private readonly frustum = new THREE.Frustum();
	private readonly sphere = new THREE.Sphere();
	// the view-projection's elements (column-major), and each group's fish's mean length (m)
	private vp: ArrayLike<number> = [];
	private readonly lengths = new Map( this.groups.map( ( g ) => [ g, g.members.reduce( ( n, m ) => n + m.scale, 0 ) / g.members.length ] ) );
	// (the schools run their simulation only near the view, where their fish show: SeaMotion.ts `sees`)
	private readonly inView = ( x: number, y: number, z: number, r: number, length: number ) => {

		this.sphere.center.set( x, y, z );
		this.sphere.radius = r;
		return this.frustum.intersectsSphere( this.sphere ) && this.onScreen( length, x, y, z, r ) >= SIM_LEAST;

	};

	// the share of the screen's height a length `length` (m) takes at the nearest of a sphere at
	// ( x, y, z ) of radius `r` to the camera: the length times the projection's vertical scale (the
	// length of the view-projection's y row) over twice the depth there (its w row); any share with
	// the camera inside the sphere
	private onScreen( length: number, x: number, y: number, z: number, r: number ): number {

		const e = this.vp, w = e[ 3 ] * x + e[ 7 ] * y + e[ 11 ] * z + e[ 15 ] - r;
		return w <= 0.1 ? Infinity : length * Math.hypot( e[ 1 ], e[ 5 ], e[ 9 ] ) / ( 2 * w );

	}
	private readonly before: FishState = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, phase: 0, curve: 0, alarm: 0 };

	// a stepped member (a schooling fish, a large swimmer) between its group's last two steps: its
	// heading and pitch its velocity's (the pitch over at least a share of its group's speed,
	// SeaMotion.ts `drawnPitch`; a forager's head down while it grazes), its bend and bank its
	// turn's, its stroke's phase the simulation's (whose frequency follows the speed), its stroke's
	// amplitude the kind's at the time (an eagle ray's glides; a forager's and a resting one's
	// sculling); the previous place and phase the frame's step back on the same line between steps
	// it is drawn on (on past the last step's start, the line's own carried back)
	private writeStepped( g: Group, i: number, time: number, dt: number ): Pose {

		const R = this.runOf.get( g )!, K = g.kind, m = g.members[ i ], P = this.pose, s = R.sim.sample( i, R.between, this.sample );
		const vh = Math.sqrt( s.vx * s.vx + s.vz * s.vz ) + 1e-9, speed = Math.sqrt( vh * vh + s.vy * s.vy );
		const yaw = Math.atan2( s.vx, s.vz );
		const probe = this.probing( K, m, time );
		const pitch = drawnPitch( s.vx, s.vy, s.vz, g.speed, K.pitch ) - ( probe > 0 ? K.probe!.pitch * probe : 0 );
		// a coordinated turn's bank (as `write`'s), and for a kind whose flanks flash, a roll with the
		// rate it turns at, so a school that turns together flashes together
		let roll = - Math.atan( speed * speed * s.curve / 9.81 ) * K.bank * 4;
		if ( K.flash ) roll -= K.flash * clamp( s.curve * speed / 1.5, - 1, 1 );
		roll = clamp( roll, - 0.7, 0.7 );
		_e.set( - pitch, yaw, roll );
		_q.setFromEuler( _e );
		P.x = s.x; P.y = s.y; P.z = s.z; P.scale = m.scale;
		P.qx = _q.x; P.qy = _q.y; P.qz = _q.z; P.qw = _q.w;
		P.bend = drawnBend( s.curve, m.scale );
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
