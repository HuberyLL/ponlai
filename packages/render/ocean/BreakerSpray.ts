/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Fn, If, Loop, float, uint, vec3, vec4, instancedArray, instanceIndex, storage, uniform, clamp, cos, dot, exp,
	floor, length, max, min, mix, normalize, pow, select, sin, smoothstep, sqrt,
} from 'three/tsl';
import { breaking, waveAmplitude, wobble, type SurfClock } from './Surf.ts';
import { SPRAY_DEPOSIT, SURF_REACH } from './ShoreWaves.ts';
import { KIND, SPRAY_KIND, hashU, sprayMesh, type SprayLight, type SprayShadow } from './Spray.ts';
import { TRACK, TRANSECT, type Breakers } from './Breakers.ts';

type F = THREE.Node<'float'>;
type U = THREE.Node<'uint'>;
type B = THREE.Node<'bool'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;

// The breakers' spray: what a plunging breaker throws, as particles that are a function of the scene clock.
//
// After tidewater's breakers' emitters (its `breakersEmit`).
//
// tidewater emits each frame a Poisson count of particles per crest and integrates them over the
// frame's step in a ring buffer: what a frame shows depends on the frames before it. Here every
// particle is a closed form of the land, the swell, its own indices and the scene clock, so a paused
// frame holds the same spray however it was reached, a scene jump leaves nothing behind and the
// test mode keeps the spray (no history: `settled` is not held back by it).
//
// A breaker is a wave m passing a station's transect (Breakers.ts): its crest reaches the point x
// out along it at the time t = period ( m - sigma( x ) ), where sigma is the phase's part that the
// clock does not move (the swell's phase s = t / period + sigma). The `transect` pass samples sigma
// and what the breaking reads (depth, the nearest shore point, the swell's share) along each
// transect; the `waves` pass picks for each station and slot (the wave's parity, as the crest
// table's) the latest wave of that parity that has begun to plunge (b of SPRAY_STAGE.begin), walks
// its crest in from the sea while its breaking b grows (its first rise: a wave that breaks on a bar
// and re-forms over the trough throws spray there only) and turns each stage of the breaker
// (`STAGES`, tidewater's emission weights: the lip shedding, the splash-up of the impact, the haze,
// the barrel's spit, the roller and the spindrift) into the window of time over which the crest
// lies in the stage's range of b. The `spray` pass then gives each group of particles (`GROUPS`)
// fixed slots per station and slot, stratified over its stage's window: slot j is born at a hashed
// time within the j-th part of the window, and exists with the probability that tidewater's rate,
// the breaker's energy and the stage's weight give for that part (more than one is capped: the
// groups' slot counts are the spray's capacity). Its crest at its birth is found again on the
// transect (sigma's samples, then two secant steps on the phase at that time) and its start is
// tidewater's, from the breaker's state there (Surf.ts `breaking`). The cascades hold no past: the
// crest's short waves are the frame's, so an airborne particle sways a little with them.
//
// The groups are tidewater's three families: drops and ligaments (ballistic), dense spray (torn
// sheets of drops, the white of the splash-up) and mist. A drop's, ligament's or sheet's path is
// the exact solution of tidewater's motion (Spray.ts `KIND`: drag toward the air with a time
// constant, gravity, and for the sheets a turbulent wander in sines of the age), with the gust taken
// where and when it is born rather than along the way. Mist's drag slackens with its age (it first
// keeps moving with the air the wave pushes ahead of it), which has no closed form with its
// gravity and wander: its path takes MIST_STEPS equal steps over its age, each exact for the time
// constant at its middle, so it is still a smooth function of the age and nothing else. Drops,
// ligaments and sheets die where they first fall into the water or onto the sand, tested at fixed
// ages (`LAND`) against the water and the floor: the surf as it stood then (ShoreWaves.ts
// `surfHeightAt`). A fixed set of ages, so whether a particle has landed does not depend on the
// frames drawn. tidewater tests its particles against the sea's full height: the cascades' short
// waves are added only to a test at the particle's current age (the frame's waves, as the
// crest's), which hides it below them; at the earlier ages they would be this frame's waves, not
// those of the age tested, and a landing would come and go as they move. Mist
// skims over the surface as it stands now. Sheets and mist grow as they dilute, e^( grow age ),
// the limit of tidewater's step-by-step growth.
//
// Where a drop, ligament or sheet falls into the water (not onto the sand) it leaves foam, as in
// tidewater's shore simulation: its drops' worth by kind (Spray.ts `KIND.deposit`), fading with the
// time since it landed (`SPRAY_DEPOSIT.life`). tidewater adds each landing once to a foam state that
// it decays frame by frame; here the spray's kernels, whenever they run (`update`), clear a grid and
// add into it again (ShoreWaves.ts `depositAt`) every landing of the last `SPRAY_DEPOSIT.window`
// seconds at its faded worth: the same decay with no history, so a paused frame holds the same foam
// however it was reached. The counts
// are integers in fixed point added atomically, so their sum does not depend on the threads' order.
// A particle is followed past its life for that window, for its landing only.
//
// The spray is drawn as the storm's is (Spray.ts `sprayMesh`), with every shape of its own on
// (`SprayShape`: dense spray growing out of the splash, mist streaked along its motion, small dense
// spray thinned), fading out with the camera's distance (`look.maxDistance`).
//
// What runs (`update`): the transects once per swell (they do not move with the clock); the waves,
// the particles and the deposit when the scene clock, the swell, the wind, the emission's factor or
// the beaches in reach changed, so a paused frame dispatches nothing. A beach is in reach when the
// bounds of its stations and their transects lie within `look.maxDistance` plus CULL.margin of the
// eye, horizontally, and the emission's factor is above 0: the waves pass finds no wave at a
// station out of reach, so its particles are none and leave no foam, and with no beach in reach
// the spray's kernels do not run and its mesh is hidden (so the passes that draw over the spray
// do not run for it). Which beaches are in reach is found in the frame's tick (`reach`), before
// the frame's draw reads whether the mesh is shown. A beach's foam fades out over that margin (its
// weight in the stations' flags scales its deposit), so a moving eye never sees a beach's foam
// appear or vanish at once. The particles and their foam so depend on the eye's place by beach,
// never on the path to it: whenever they are found again the shore's bake reads them again. Its
// sun is shaded by the wave that threw it (`waveShadow`, tidewater's: a beach view into the sun
// sees the spray below the crest line in the wave's shadow), the crest named by the particle's seed.
// SPRAY_CAPACITY scales every group's slots: the load-time cost of the spray (a quality setting's
// handle), which caps a large breaker's count lower and leaves a small one's alone.
//
// A wave's slot passes to the next wave of its parity when that one begins to plunge (two periods
// on; the `waves` pass finds when). So that its spray does not vanish there at once, none of its
// particles is born in the last SPRAY_STAGE.handover seconds before it, none lives past it (a
// particle's life is shortened to end there, and it fades out over that shorter life as over its
// own) and the foam its spray left fades out over that last second.

/** The stages of a breaker (tidewater's), as ranges of its breaking b (Surf.ts `breaking`): each
 * group of particles is born over its stage's window. `begin` the b at which a wave takes its slot,
 * `fall` the drop in b that ends its first rise, `handover` (s) how long before the next wave of its
 * parity takes the slot its spray stops being born and its foam fades out. */
const STAGES = [
	{ name: 'lipShed', b: [ 0.5, 0.93 ] },
	{ name: 'impact', b: [ 0.87, 1.14 ] },
	{ name: 'haze', b: [ 0.9, 1.5 ] },
	{ name: 'spit', b: [ 0.98, 1.3 ] },
	{ name: 'roller', b: [ 1.05, 1e9 ] },
	{ name: 'drift', b: [ - 0.4, 0.9 ] },
] as const;
const STAGE = Object.fromEntries( STAGES.map( ( s, k ) => [ s.name, k ] ) ) as Record<typeof STAGES[ number ][ 'name' ], number>;
export const SPRAY_STAGE = { begin: 0.5, fall: 0.02, handover: 1 } as const;

/** The groups of particles (tidewater's emitters): the stage they are born over, the weight of the
 * stage that thins them (`weight`, below), tidewater's rate per second per station (m of crest
 * 0.6) at an energy of 1, the energy it scales with (E = Hc^1.7 of the crest's height, Eb of the
 * bore's, or Hc itself), `slots` per station and slot (the capacity), and `life` (s). */
const GROUPS = [
	// drops and ligaments, ballistic (the groups before DENSE)
	{ name: 'lip drops', stage: STAGE.lipShed, weight: 'lipShed', rate: 9, energy: 'E', slots: 6, life: 2.5 },
	{ name: 'lip ligaments', stage: STAGE.lipShed, weight: 'lipShed', rate: 5, energy: 'E', slots: 4, life: 2.5 },
	{ name: 'splash-up drops', stage: STAGE.impact, weight: 'impact', rate: 240, energy: 'E', slots: 32, life: 2.5 },
	{ name: 'splash-up ligaments', stage: STAGE.impact, weight: 'impact', rate: 90, energy: 'E', slots: 12, life: 2.5 },
	{ name: 'roller drops', stage: STAGE.roller, weight: 'roller', rate: 45, energy: 'Eb', slots: 16, life: 2.5 },
	{ name: 'clash drops', stage: STAGE.roller, weight: 'clash', rate: 40, energy: 'Eb', slots: 8, life: 2.5 },
	{ name: 'spindrift', stage: STAGE.drift, weight: 'drift', rate: 24, energy: 'Hc', slots: 8, life: 2.5 },
	// dense spray, torn sheets of drops: the white of the splash-up (from DENSE)
	{ name: 'splash-up sheets', stage: STAGE.impact, weight: 'impact', rate: 110, energy: 'E', slots: 16, life: 1.5 },
	{ name: 'barrel spit', stage: STAGE.spit, weight: 'spit', rate: 10, energy: 'E', slots: 4, life: 0.9 },
	{ name: 'roller sheets', stage: STAGE.roller, weight: 'roller', rate: 0.6, energy: 'Eb', slots: 2, life: 0.8 },
	{ name: 'clash sheets', stage: STAGE.roller, weight: 'clash', rate: 2, energy: 'Eb', slots: 2, life: 0.8 },
	// mist, fine spray that drifts off with the air (from MIST)
	{ name: 'lip mist', stage: STAGE.lipShed, weight: 'lipShed', rate: 1.6, energy: 'E', slots: 2, life: 1.5 },
	{ name: 'splash-up mist', stage: STAGE.haze, weight: 'hazeSpit', rate: 1, energy: 'E', slots: 4, life: 4 },
	{ name: 'roller mist', stage: STAGE.roller, weight: 'roller', rate: 4.5, energy: 'Eb', slots: 4, life: 4.2 },
] as const;
const DENSE = 7, MIST = 11;
/** The spray's capacity, as a factor of each group's slots (at least one each): fewer slots cap the
 * count of a breaker's particles lower, never the rate of the small ones. */
export const SPRAY_CAPACITY = 1;
const SLOTS = GROUPS.map( ( g ) => Math.max( 1, Math.round( g.slots * SPRAY_CAPACITY ) ) );
const PER = SLOTS.reduce( ( sum, n ) => sum + n, 0 );
const FIRST = SLOTS.map( ( _, k ) => SLOTS.slice( 0, k ).reduce( ( sum, n ) => sum + n, 0 ) );
/** The landing test's ages (s): the first, the step between them and their count (to the longest life
 * of the kinds that die in the water: drops, ligaments and dense spray). */
const LAND = { first: 0.05, step: 0.1, count: Math.ceil( ( Math.max( ...GROUPS.slice( 0, MIST ).map( ( g ) => g.life ) ) - 0.05 ) / 0.1 ) + 1 } as const;
/** Mist's path: the steps over its age (each exact for the drag over it). */
const MIST_STEPS = 8;
const GRAVITY = 9.81;
/** How far (m) past `look.maxDistance` a beach's bounds may lie from the eye and its spray still be
 * found: the furthest a particle drifts from them, mist's longest life in a strong breeze. Its foam
 * fades out over this margin. */
const CULL = { margin: 30 } as const;

// a per-group constant, by the group's index g
const pick = ( g: U, values: readonly ( number | F )[] ): F => {

	const node = ( v: number | F ): F => typeof v === 'number' ? float( v ) : v;
	let out: F = node( values[ values.length - 1 ] );
	for ( let k = values.length - 2; k >= 0; k -- ) out = select( g.equal( uint( k ) ), node( values[ k ] ), out );
	return out;

};

export class BreakerSpray {

	/** `spray` the emission's factor (tidewater's, 1). */
	readonly params = { spray: uniform( 1 ) };
	/** How the spray is drawn (Spray.ts `sprayMesh`): it fades out by `maxDistance` (m) from the eye,
	 * tidewater's emission range. */
	readonly look = { intensity: uniform( 1 ), gate: uniform( 1 ), maxDistance: uniform( 240 ) };
	readonly mesh: THREE.Mesh;
	/** Every kernel `update` may dispatch, for the warm-up. */
	readonly kernels: THREE.ComputeNode[];
	readonly count: number;

	private readonly breakers: Breakers;
	// per station and sample: ( sigma, the depth (m), the nearest shore point ), ( the swell's share,
	// the beach's share )
	private readonly transect;
	// per station and slot: ( the wave, 1 if any, the time (s) the next wave of its parity takes the
	// slot ), then the stages' windows ( start, end ) in pairs
	private readonly waves;
	private readonly pos;
	private readonly vel;
	private readonly info;
	// per station: its beach's weight, above 0 when it is in reach (`reach`), set on the CPU
	private readonly active;
	// per beach (BreakerStations.ts `runs`): its stations' and transects' bounds ( x0, z0, x1, z1 )
	// and its weight (`reach`)
	private readonly beaches: { first: number; count: number; bounds: [ number, number, number, number ]; weight: number }[];
	private readonly transectPass: THREE.ComputeNode;
	private readonly clear: THREE.ComputeNode | null;
	private readonly sprayPasses: THREE.ComputeNode[];
	// what the transects and the particles were last found from (`update`)
	private transectRevision = - 1;
	private sprayKey = '';
	private activeRevision = 0;
	// whether any beach is in reach, as `reach` last found (null before it first runs)
	private inReach: boolean | null = null;
	private readonly eye = new THREE.Vector3();

	constructor( breakers: Breakers, light: SprayLight ) {

		this.breakers = breakers;
		const NS = breakers.stations.count, S = TRANSECT.samples;
		this.transect = instancedArray( NS * S * 2, 'vec4' ).setName( 'breakerTransect' );
		this.waves = instancedArray( NS * 2 * 4, 'vec4' ).setName( 'breakerWaves' );
		const N = this.count = NS * 2 * PER;
		this.pos = instancedArray( N, 'vec4' ).setName( 'breakerSprayPos' );
		this.vel = instancedArray( N, 'vec4' ).setName( 'breakerSprayVel' );
		this.info = instancedArray( N, 'vec4' ).setName( 'breakerSprayInfo' );
		this.active = instancedArray( new Float32Array( Math.max( NS, 1 ) ), 'float' ).setName( 'breakerStationActive' );
		const reach = ( TRANSECT.samples - 1 ) * TRANSECT.step, data = breakers.stations.data;
		this.beaches = breakers.stations.runs.map( ( [ first, count ] ) => {

			const bounds: [ number, number, number, number ] = [ Infinity, Infinity, - Infinity, - Infinity ];
			for ( let k = first; k < first + count; k ++ ) for ( const t of [ 0, reach ] ) {

				const x = data[ k * 4 ] + data[ k * 4 + 2 ] * t, z = data[ k * 4 + 1 ] + data[ k * 4 + 3 ] * t;
				bounds[ 0 ] = Math.min( bounds[ 0 ], x ); bounds[ 1 ] = Math.min( bounds[ 1 ], z );
				bounds[ 2 ] = Math.max( bounds[ 2 ], x ); bounds[ 3 ] = Math.max( bounds[ 3 ], z );

			}
			return { first, count, bounds, weight: 0 };

		} );
		// (the spray's deposit is cleared first: the spray adds this frame's to it, which the shore's
		// surface bake reads after the breakers' pass)
		this.clear = breakers.inputs.shoreWaves.deposit?.clear ?? null;
		this.transectPass = this.transectKernel();
		this.sprayPasses = [ ...( this.clear ? [ this.clear ] : [] ), this.wavesKernel(), this.sprayKernel() ];
		this.kernels = [ this.transectPass, ...this.sprayPasses ];
		this.mesh = sprayMesh( { pos: this.pos, vel: this.vel, info: this.info, count: N }, this.look, light, 'breakerSpray', { shadow: this.waveShadow( light.sunDir ), grow: true, streak: true, thin: true } );

	}

	/** Runs the spray's kernels (see the note at the top), after the crest table's; `ready` once
	 * their pipelines exist (until then every kernel runs every frame). Reads the beaches in reach
	 * that `reach` found this frame (found here if it has not run yet). */
	update( renderer: THREE.WebGPURenderer, camera: THREE.Camera, ready: boolean ): void {

		const { shoreWaves, shared, fft } = this.breakers.inputs;
		const on = this.inReach ?? this.reach( camera );
		if ( ! ready || fft.spectrumRevision !== this.transectRevision ) {

			renderer.compute( this.transectPass );
			this.transectRevision = ready ? fft.spectrumRevision : - 1;
			this.sprayKey = '';

		}
		const wind = shared.wind.velocity.value;
		const key = on ? `${ shared.time.value } ${ fft.spectrumRevision } ${ wind.x } ${ wind.y } ${ this.params.spray.value } ${ this.activeRevision }` : 'none';
		if ( ready && key === this.sprayKey ) return;
		// (with no beach in reach the deposit is only cleared; either way the shore bakes again)
		renderer.compute( on ? this.sprayPasses : this.clear ? [ this.clear ] : [] );
		shoreWaves.bakeDue();
		this.sprayKey = ready ? key : '';

	}

	/** Which beaches are in reach of the eye (see the note at the top), and the weight of each one's
	 * foam, into the stations' flags; the mesh is shown when any is in reach. Whether any is. Called
	 * in the frame's tick, before the frame's draw reads whether the mesh is visible (the passes
	 * drawn over the spray depend on it). */
	reach( camera: THREE.Camera ): boolean {

		// (the eye where this frame draws it: the tick runs before the render updates the matrices)
		const eye = camera.getWorldPosition( this.eye ), ex = eye.x, ez = eye.z;
		const near = this.look.maxDistance.value, range = near + CULL.margin;
		const emits = this.params.spray.value > 0;
		const flags = this.active.value.array as Float32Array;
		let any = false, changed = false;
		for ( const beach of this.beaches ) {

			const [ x0, z0, x1, z1 ] = beach.bounds;
			const dx = Math.max( x0 - ex, 0, ex - x1 ), dz = Math.max( z0 - ez, 0, ez - z1 );
			const t = Math.min( Math.max( ( Math.hypot( dx, dz ) - near ) / ( range - near ), 0 ), 1 );
			const weight = emits ? 1 - t * t * ( 3 - 2 * t ) : 0;
			if ( weight !== beach.weight ) {

				flags.fill( weight, beach.first, beach.first + beach.count );
				beach.weight = weight;
				changed = true;

			}
			any ||= weight > 0;

		}
		if ( changed ) {

			this.active.value.needsUpdate = true;
			this.activeRevision ++;

		}
		this.mesh.visible = any;
		this.inReach = any;
		return any;

	}

	private get clock(): SurfClock {

		const { shoreWaves, shared } = this.breakers.inputs;
		return { amplitude: shoreWaves.surfAmplitude, period: shoreWaves.surfPeriod, time: shared.time };

	}

	// The transects' samples: one thread per station and sample.
	private transectKernel(): THREE.ComputeNode {

		const { shoreWaves } = this.breakers.inputs;
		const NS = this.breakers.stations.count, S = TRANSECT.samples;
		const table = this.breakers.table, clock = this.clock;
		return Fn( () => {

			const t = instanceIndex;
			If( t.lessThan( uint( NS * S ) ), () => {

				const i = t.div( uint( S ) ), k = t.sub( i.mul( uint( S ) ) );
				const station = table.element( i ).toVar();
				const p = station.xy.add( station.zw.mul( float( k ).mul( TRANSECT.step ) ) ).toVar();
				const { field, sd, q } = this.breakers.phase( p, clock );
				const sigma = wobble( q ).sub( field.x.div( clock.period ) );
				const d = shoreWaves.waterAt.sub( shoreWaves.floorAt( p ) );
				const beach = field.w.mul( smoothstep( SURF_REACH, SURF_REACH * 0.75, sd ) );
				this.transect.element( t.mul( 2 ) ).assign( vec4( sigma, d, q ) );
				this.transect.element( t.mul( 2 ).add( 1 ) ).assign( vec4( length( field.yz ), beach, 0, 0 ) );

			} );

		} )().compute( Math.max( NS * S, 1 ), [ 64 ] ).setName( 'Breakers.Transect' );

	}

	// Wave m at a transect's sample (`at`, its two vec4): its breaking b, and whether its crest is
	// followed there (Breakers.ts `crestAt`, from the samples).
	private breakerAt( at: { a: THREE.Node<'vec4'>; b: THREE.Node<'vec4'> }, m: F ): { b: F; tracked: B } {

		const d = at.a.y, arriving = at.b.x;
		const A = waveAmplitude( m, at.a.zw, this.clock.amplitude ).mul( arriving );
		const P = breaking( A, d );
		const env = smoothstep( P.db.mul( 3 ), P.db.mul( 1.5 ), d ).mul( smoothstep( 0.02, 0.15, d ) ).mul( at.b.y ).mul( smoothstep( 0.01, 0.06, arriving ) );
		return { b: P.b, tracked: P.b.greaterThan( TRACK.b ).and( env.greaterThan( TRACK.env ) ).and( d.greaterThan( TRACK.depth ) ) };

	}

	// The waves and their stages' windows: one thread per station and slot.
	private wavesKernel(): THREE.ComputeNode {

		const NS = this.breakers.stations.count, S = TRANSECT.samples, CANDIDATES = 3;
		const clock = this.clock;
		return Fn( () => {

			const t = instanceIndex;
			If( t.lessThan( uint( NS * 2 ) ), () => {

				const i = t.div( 2 ), slot = float( t.sub( i.mul( 2 ) ) );
				const sample = ( k: U ) => {

					const e = i.mul( uint( S ) ).add( k ).mul( 2 );
					return { a: this.transect.element( e ).toVar(), b: this.transect.element( e.add( 1 ) ).toVar() };

				};
				const tP = clock.time.div( clock.period ).toVar();
				// the latest wave of this parity whose crest has entered the transect
				const M = floor( tP.add( sample( uint( S - 1 ) ).a.x ) ).toVar();
				const m0 = M.sub( M.sub( slot ).sub( floor( M.sub( slot ).mul( 0.5 ) ).mul( 2 ) ) ).toVar();
				// the latest of them whose crest has passed a sample where it plunges
				// (none at a station whose beach is out of reach)
				const wave = float( 0 ).toVar(), found = select( this.active.element( i ).greaterThan( 0 ), float( 0 ), float( - 1 ) ).toVar();
				Loop( CANDIDATES * S, ( { i: n } ) => {

					const c = uint( n ).div( uint( S ) ), k = uint( S - 1 ).sub( uint( n ).sub( c.mul( uint( S ) ) ) );
					const m = m0.sub( float( c ).mul( 2 ) ).toVar();
					If( found.equal( 0 ), () => {

						const at = sample( k );
						const passed = at.a.x.greaterThanEqual( m.sub( tP ) );
						const { b, tracked } = this.breakerAt( at, m );
						If( passed.and( tracked ).and( b.greaterThanEqual( SPRAY_STAGE.begin ) ), () => {

							wave.assign( m );
							found.assign( 1 );

						} );

					} );

				} );
				// its first rise, from the sea in: each stage's window, where b passes its range
				const NW = STAGES.length;
				const start = Array.from( { length: NW }, () => float( 0 ).toVar() );
				const end = Array.from( { length: NW }, () => float( 0 ).toVar() );
				const state = Array.from( { length: NW }, () => float( 0 ).toVar() ); // 0 before, 1 open, 2 done
				const begun = float( 0 ).toVar(), ended = float( 0 ).toVar(), bPrev = float( 0 ).toVar(), tPrev = float( 0 ).toVar();
				If( found.greaterThan( 0 ), () => {

					Loop( S, ( { i: n } ) => {

						const k = uint( S - 1 ).sub( uint( n ) );
						const at = sample( k );
						const { b: b0, tracked } = this.breakerAt( at, wave );
						const b = b0.toVar();
						const tk = wave.sub( at.a.x ).mul( clock.period ).toVar();
						If( ended.equal( 0 ), () => {

							If( begun.equal( 0 ), () => {

								If( tracked, () => {

									begun.assign( 1 );
									STAGES.forEach( ( s, w ) => {

										If( b.greaterThanEqual( s.b[ 0 ] ), () => {

											start[ w ].assign( tk );
											end[ w ].assign( tk );
											state[ w ].assign( select( b.lessThan( s.b[ 1 ] ), float( 1 ), float( 2 ) ) );

										} );

									} );
									bPrev.assign( b );
									tPrev.assign( tk );

								} );

							} ).ElseIf( tracked.not().or( b.lessThan( bPrev.sub( SPRAY_STAGE.fall ) ) ), () => {

								ended.assign( 1 );

							} ).Else( () => {

								const crossing = ( x: number ) => tPrev.add( float( x ).sub( bPrev ).div( max( b.sub( bPrev ), 1e-5 ) ).mul( tk.sub( tPrev ) ) );
								STAGES.forEach( ( s, w ) => {

									If( state[ w ].equal( 0 ).and( b.greaterThanEqual( s.b[ 0 ] ) ), () => {

										start[ w ].assign( crossing( s.b[ 0 ] ) );
										state[ w ].assign( 1 );

									} );
									If( state[ w ].equal( 1 ).and( b.greaterThanEqual( s.b[ 1 ] ) ), () => {

										end[ w ].assign( crossing( s.b[ 1 ] ) );
										state[ w ].assign( 2 );

									} );

								} );
								bPrev.assign( max( b, bPrev ) );
								tPrev.assign( tk );

							} );

						} );

					} );
					// a window still open closes where the rise ends
					STAGES.forEach( ( _, w ) => {

						If( state[ w ].equal( 1 ), () => {

							end[ w ].assign( tPrev );

						} );

					} );

				} );
				// when the next wave of this parity takes the slot: the first time its crest passes a sample
				// where it plunges (the search above, for that wave)
				const next = float( 1e9 ).toVar();
				If( found.greaterThan( 0 ), () => {

					const m = wave.add( 2 ).toVar();
					Loop( S, ( { i: k } ) => {

						const at = sample( uint( k ) );
						const { b, tracked } = this.breakerAt( at, m );
						If( tracked.and( b.greaterThanEqual( SPRAY_STAGE.begin ) ), () => {

							next.assign( min( next, m.sub( at.a.x ).mul( clock.period ) ) );

						} );

					} );

				} );
				const e = t.mul( 4 );
				this.waves.element( e ).assign( vec4( wave, found, next, 0 ) );
				for ( let w = 0; w < NW; w += 2 ) this.waves.element( e.add( 1 + w / 2 ) ).assign( vec4( start[ w ], end[ w ], start[ w + 1 ], end[ w + 1 ] ) );

			} );

		} )().compute( Math.max( NS * 2, 1 ), [ 64 ] ).setName( 'Breakers.Waves' );

	}

	// The particles: one thread per slot.
	private sprayKernel(): THREE.ComputeNode {

		const { shoreWaves, shared } = this.breakers.inputs;
		const S = TRANSECT.samples, N = this.count;
		const table = this.breakers.table, clock = this.clock, spacing = this.breakers.stations.spacing;
		const up = vec3( 0, 1, 0 );
		return Fn( () => {

			const slotIndex = instanceIndex;
			If( slotIndex.lessThan( uint( N ) ), () => {

				const pair = slotIndex.div( uint( PER ) ), local = slotIndex.sub( pair.mul( uint( PER ) ) );
				const i = pair.div( 2 );
				let g: U = uint( 0 );
				for ( let k = 1; k < GROUPS.length; k ++ ) g = g.add( select( local.greaterThanEqual( uint( FIRST[ k ] ) ), uint( 1 ), uint( 0 ) ) );
				g = g.toVar();
				const j = float( local ).sub( pick( g, FIRST ) );
				const slots = pick( g, SLOTS );
				const life = pick( g, GROUPS.map( ( x ) => x.life ) ).toVar();
				const w0 = this.waves.element( pair.mul( 4 ) ).toVar();
				const wave = w0.x, found = w0.y, next = w0.z;
				// the group's window
				const windows = [ 1, 2, 3 ].map( ( k ) => this.waves.element( pair.mul( 4 ).add( k ) ).toVar() );
				const stage = pick( g, GROUPS.map( ( x ) => x.stage ) );
				const pairOf = ( w: number ) => w % 2 ? windows[ ( w - 1 ) / 2 ].zw : windows[ w / 2 ].xy;
				let window: V2 = pairOf( STAGES.length - 1 );
				for ( let w = STAGES.length - 2; w >= 0; w -- ) window = select( stage.equal( w ), pairOf( w ), window );
				const win = window.toVar();
				// the slot's hashed draws: its index and the wave's
				const seed = slotIndex.mul( uint( 7919 ) ).add( uint( wave.sub( floor( wave.div( 4096 ) ).mul( 4096 ) ) ).mul( uint( 2654435761 ) ) ).toVar();
				const r = ( salt: number ) => hashU( seed.add( uint( salt * 1664525 ) ) );
				const step = win.y.sub( win.x ).div( slots ).toVar();
				const born = win.x.add( j.add( r( 1 ) ).mul( step ) ).toVar();
				const age = clock.time.sub( born ).toVar();
				const pos = vec4( 0 ).toVar(), vel = vec4( 0 ).toVar(), info = vec4( 0 ).toVar();
				// (a drop, ligament or sheet is followed past its life for the foam it left: SPRAY_DEPOSIT)
				const reach = select( g.lessThan( uint( MIST ) ), life.add( SPRAY_DEPOSIT.window ), life );
				If( found.greaterThan( 0 ).and( step.greaterThan( 0 ) ).and( age.greaterThanEqual( 0 ) ).and( age.lessThan( reach ) ), () => {

					// the crest at its birth: sigma's samples (rising out to sea), then the exact phase
					const target = wave.sub( born.div( clock.period ) ).toVar();
					const lo = uint( 0 ).toVar(), hi = uint( S - 1 ).toVar();
					const sigmaAt = ( k: U ) => this.transect.element( i.mul( uint( S ) ).add( k ).mul( 2 ) ).x;
					Loop( Math.ceil( Math.log2( S ) ), () => {

						const mid = lo.add( hi ).div( 2 ).toVar();
						If( sigmaAt( mid ).lessThanEqual( target ), () => {

							lo.assign( mid );

						} ).Else( () => {

							hi.assign( mid );

						} );

					} );
					const station = table.element( i ).toVar();
					const then: SurfClock = { ...clock, time: born };
					const bornP = born.div( clock.period );
					const x = this.breakers.refine( station.xy, station.zw, wave, float( lo ).mul( TRANSECT.step ), float( hi ).mul( TRANSECT.step ),
						bornP.add( sigmaAt( lo ) ), bornP.add( sigmaAt( hi ) ), then ).toVar();
					const pc = station.xy.add( station.zw.mul( x ) ).toVar();
					const crest = this.breakers.crestAt( pc, wave, then, false );
					If( crest.tracked, () => {

						const { root: root0, trough: trough0 } = crest.frame();
						const root = root0.toVar(), trough = trough0.toVar();
						const P = crest.P, d = crest.d, dir = crest.dir;
						const b = P.b.toVar();
						const H = P.H.mul( crest.env ).toVar();
						const Hb = max( P.Hb, 0 ).toVar(), Wt = P.Wt.toVar(), wB = P.wBore.toVar();
						const c = sqrt( clamp( d, 0.3, 25 ).mul( GRAVITY ) ).toVar();
						const d3 = vec3( dir.x, 0, dir.y ).toVar(), tg = vec3( dir.y.negate(), 0, dir.x ).toVar();
						const q = clamp( b.div( 0.9 ), 0, 1 ).toVar();
						const Xi = H.mul( 0.8 ).toVar();
						const Yi = max( root.y.sub( trough ), 0.05 ).toVar();
						const xr = Xi.sub( P.Xc ).toVar();
						const Hc = clamp( H, 0.15, 3 ).toVar();
						const wind = shared.wind.velocity;
						const offshore = max( dot( wind, dir ).negate(), 0 ).toVar();
						// the stages' weights (tidewater's)
						const lipShed = smoothstep( 0.5, 0.75, b ).mul( float( 1 ).sub( smoothstep( 0.86, 0.93, b ) ) );
						const impact = smoothstep( 0.87, 0.92, b ).mul( float( 1 ).sub( smoothstep( 1, 1.14, b ) ) );
						const roller = smoothstep( 1.05, 1.3, b ).mul( smoothstep( 0.06, 0.25, Hb ) ).toVar();
						const clash = roller.mul( smoothstep( 0.1, 0.2, d ) ).mul( smoothstep( 0.7, 0.35, d ) );
						const drift = smoothstep( 9, 15, offshore ).mul( smoothstep( - 0.4, 0.1, b ) ).mul( float( 1 ).sub( smoothstep( 0.75, 0.9, b ) ) );
						const haze = smoothstep( 0.9, 1, b ).mul( float( 1 ).sub( smoothstep( 1.2, 1.5, b ) ) );
						const spit = smoothstep( 0.98, 1.08, b ).mul( float( 1 ).sub( smoothstep( 1.15, 1.3, b ) ) );
						const weights: Record<string, F> = { lipShed, impact, spit, roller, clash, drift, hazeSpit: haze.mul( 5 ).add( spit.mul( 3 ) ) };
						// (what reads on screen saturates: bigger breakers make bigger structures, not ever more)
						const energies: Record<string, F> = { E: pow( Hc, 1.7 ), Eb: pow( min( Hb, 2 ).div( 0.6 ), 1.7 ), Hc };
						const rate = pick( g, GROUPS.map( ( x ) => float( x.rate ).mul( energies[ x.energy ] ).mul( weights[ x.weight ] ) ) );
						If( r( 2 ).lessThan( rate.mul( step ).mul( this.params.spray ) ).and( born.lessThan( next.sub( SPRAY_STAGE.handover ) ) ), () => {

							// where and how it starts, by its family
							const C: Context = { root, d3, tg, up, Yi, Wt, wB, trough, xr, Xi, q, c, Hc, Hb, offshore, spacing };
							const p0 = vec3( 0 ).toVar(), v0 = vec3( 0 ).toVar(), radius = float( 0 ).toVar(), kind = float( 0 ).toVar(), lived = float( 0 ).toVar();
							const set = ( x: Start ) => {

								p0.assign( x.p );
								v0.assign( x.v );
								radius.assign( x.radius );
								kind.assign( x.kind );
								lived.assign( x.life );

							};
							If( g.lessThan( DENSE ), () => set( this.dropStart( g, C, r ) ) )
								.ElseIf( g.lessThan( MIST ), () => set( this.denseStart( g, C, r ) ) )
								.Else( () => set( this.mistStart( g, C, r ) ) );
							// (drawn no later than the next wave of its parity takes the slot)
							const shown = min( lived, next.sub( born ) ).toVar();
							const alive = age.lessThan( shown ).toVar();
							If( age.lessThan( lived.add( select( kind.equal( SPRAY_KIND.MIST ), float( 0 ), float( SPRAY_DEPOSIT.window ) ) ) ), () => {

								// the air: the wind near the surface, gusty, as it blows where and when the particle is born
								const gust = sin( born.mul( 0.7 ).add( p0.x.mul( 0.05 ) ) ).mul( 0.25 ).add( 0.85 );
								const air = vec3( wind.x, 0, wind.y ).mul( gust.mul( 0.7 ) ).toVar();
								const draw = r( 11 ).mul( 0.999 ).toVar();
								const p = vec3( 0 ).toVar(), v = vec3( 0 ).toVar(), grown = radius.toVar(), landed = float( 0 ).toVar();
								If( kind.equal( SPRAY_KIND.MIST ), () => {

									// mist skims over the water and the sand
									const at = this.mistPath( p0, v0, air, draw, age );
									const top = max( shoreWaves.waterAt.add( shoreWaves.surfHeightAt( at.p.xz, clock.time ) ), shoreWaves.floorAt( at.p.xz ) ).add( 0.02 ).toVar();
									p.assign( vec3( at.p.x, max( at.p.y, top ), at.p.z ) );
									v.assign( vec3( at.v.x, select( at.p.y.lessThan( top ), max( at.v.y, 0 ), at.v.y ), at.v.z ) );
									grown.assign( radius.mul( exp( age.mul( KIND.grow[ SPRAY_KIND.MIST ] ) ) ) );

								} ).Else( () => {

									// drops, ligaments and dense spray: drag toward the air, gravity and (dense spray) a
									// turbulent wander, in closed form; dead once fallen into the water or onto the sand
									const dense = kind.equal( SPRAY_KIND.SPRAY ).toVar();
									const tau = select( dense, float( KIND.tau[ SPRAY_KIND.SPRAY ] ), select( kind.equal( SPRAY_KIND.LIGAMENT ), float( KIND.tau[ SPRAY_KIND.LIGAMENT ] ), float( KIND.tau[ SPRAY_KIND.DROPLET ] ) ) ).toVar();
									const gravity = select( dense, float( KIND.grav[ SPRAY_KIND.SPRAY ] ), float( GRAVITY ) ).toVar();
									const wander = select( dense, float( KIND.turb[ SPRAY_KIND.SPRAY ] ), float( 0 ) ).toVar();
									const path = this.path( p0, v0, air, tau, gravity, wander, draw );
									const bound = max( root.y, shoreWaves.waterAt ).add( 0.3 );
									// where and when it landed, and whether into the water (not onto the sand)
									const landP = vec3( 0 ).toVar(), landAge = float( 0 ).toVar(), wet = float( 0 ).toVar();
									Loop( LAND.count, ( { i: n } ) => {

										const a = float( n ).mul( LAND.step ).add( LAND.first ).toVar();
										If( landed.equal( 0 ).and( a.lessThanEqual( min( age, lived ) ) ), () => {

											const at = path( a );
											If( at.p.y.lessThan( bound ).and( at.v.y.lessThan( 0 ) ), () => {

												const water = shoreWaves.waterAt.add( shoreWaves.surfHeightAt( at.p.xz, born.add( a ) ) ).toVar();
												const ground = shoreWaves.floorAt( at.p.xz ).toVar();
												If( at.p.y.lessThan( max( water, ground ) ), () => {

													landed.assign( 1 );
													landP.assign( at.p );
													landAge.assign( a );
													wet.assign( select( water.greaterThan( ground.add( 0.02 ) ), float( 1 ), float( 0 ) ) );

												} );

											} );

										} );

									} );
									// At its current age it is tested against the cascades' short waves too (the frame's, as
									// the crest's): only there, since they are this frame's and an earlier age tested against
									// them would land or not as the waves move now. Below them it is not drawn; its foam is
									// left where a fixed age finds it landed.
									If( alive.and( landed.equal( 0 ) ), () => {

										const at = path( age );
										const water = shoreWaves.waterAt.add( shoreWaves.surfHeightAt( at.p.xz, clock.time ) ).add( this.breakers.waves( at.p.xz, false ).y );
										alive.assign( at.p.y.greaterThanEqual( bound ).or( at.v.y.greaterThanEqual( 0 ) ).or( at.p.y.greaterThanEqual( water ) ) );

									} );
									If( alive, () => {

										const at = path( age );
										p.assign( at.p );
										v.assign( at.v );
										grown.assign( select( dense, radius.mul( exp( age.mul( KIND.grow[ SPRAY_KIND.SPRAY ] ) ) ), radius ) );

									} );
									// the foam it left where it fell into the water, faded by the time since (tidewater's
									// deposit: its drops' worth by kind; SPRAY_DEPOSIT)
									const since = age.sub( landAge );
									If( landed.greaterThan( 0 ).and( wet.greaterThan( 0 ) ).and( since.lessThan( SPRAY_DEPOSIT.window ) ), () => {

										const drops = select( dense, float( KIND.deposit[ SPRAY_KIND.SPRAY ] ), select( kind.equal( SPRAY_KIND.LIGAMENT ), float( KIND.deposit[ SPRAY_KIND.LIGAMENT ] ), float( KIND.deposit[ SPRAY_KIND.DROPLET ] ) ) );
										const handover = clamp( next.sub( clock.time ).div( SPRAY_STAGE.handover ), 0, 1 );
										const amount = drops.mul( exp( since.div( - SPRAY_DEPOSIT.life ) ) ).mul( handover ).mul( this.active.element( i ) ).mul( SPRAY_DEPOSIT.scale ).add( 0.5 );
										shoreWaves.depositAt( landP.xz, uint( amount ) );

									} );

								} );
								If( alive.and( landed.equal( 0 ) ), () => {

									// ( the crest that made it, for the wave's shadow: its station and slot, + 1 ) + a draw
									const tag = float( pair.add( 1 ) ).add( draw );
									pos.assign( vec4( p, age ) );
									vel.assign( vec4( v, grown ) );
									info.assign( vec4( kind, shown, shoreWaves.waterAt.add( shoreWaves.surfHeightAt( p.xz, clock.time ) ), tag ) );

								} );

							} );

						} );

					} );

				} );
				this.pos.element( slotIndex ).assign( pos );
				this.vel.element( slotIndex ).assign( vel );
				this.info.element( slotIndex ).assign( info );

			} );

		} )().compute( Math.max( N, 1 ), [ 64 ] ).setName( 'Breakers.Spray' );

	}

	// A particle's path at age a (s) from p0, v0: the exact solution of
	// v' = ( air - v ) / tau + turbulence - g up, the turbulence a zero-mean wander of `wander` (m/s^2)
	// in sines of the age, phased by the particle's draw (Spray.ts `KIND.turb`).
	private path( p0: V3, v0: V3, air: V3, tau: F, gravity: F, wander: F, draw: F ) {

		const w = vec3( TURB.rate[ 0 ], TURB.rate[ 1 ], TURB.rate[ 2 ] );
		const phi = vec3( draw.mul( TURB.phase[ 0 ] ), draw.mul( TURB.phase[ 1 ] ), draw.mul( TURB.phase[ 2 ] ).add( Math.PI / 2 ) ).toVar();
		const wt = w.mul( tau ).toVar();
		// the wander's own response: velocity and position of the forced, damped motion
		const gain = vec3( 1, TURB.vertical, 1 ).mul( wander.mul( tau ) ).div( wt.mul( wt ).add( 1 ) ).toVar();
		const vp = ( a: F ) => gain.mul( sin( w.mul( a ).add( phi ) ).sub( wt.mul( cos( w.mul( a ).add( phi ) ) ) ) );
		const xp = ( a: F ) => gain.mul( cos( w.mul( a ).add( phi ) ).div( w ).negate().sub( sin( w.mul( a ).add( phi ) ).mul( tau ) ) );
		const terminal = air.sub( vec3( 0, gravity.mul( tau ), 0 ) ).toVar();
		const dv = v0.sub( terminal ).sub( vp( float( 0 ) ) ).toVar();
		const x0 = xp( float( 0 ) ).toVar();
		return ( a: F ) => {

			const k = exp( a.negate().div( tau ) ).toVar();
			return {
				p: p0.add( terminal.mul( a ) ).add( xp( a ).sub( x0 ) ).add( dv.mul( tau.mul( float( 1 ).sub( k ) ) ) ),
				v: terminal.add( vp( a ) ).add( dv.mul( k ) ),
			};

		};

	}

	// Mist's path at age a (s) from p0, v0 (tidewater's: it first keeps moving with the air the wave
	// pushes ahead of it, its drag's time constant tau0 ( 4 e^( -1.2 age ) + 1 ), then joins the
	// wind; it barely settles and wanders). MIST_STEPS equal steps over its age, each the exact
	// solution for the time constant and the forces at its middle: a smooth function of the age.
	private mistPath( p0: V3, v0: V3, air: V3, draw: F, age: F ) {

		const h = age.div( MIST_STEPS ).toVar();
		const p = p0.toVar(), v = v0.toVar();
		Loop( MIST_STEPS, ( { i: n } ) => {

			const a = float( n ).add( 0.5 ).mul( h ).toVar();
			const tau = exp( a.mul( - 1.2 ) ).mul( 4 ).add( 1 ).mul( KIND.tau[ SPRAY_KIND.MIST ] ).toVar();
			const wander = vec3(
				sin( a.mul( TURB.rate[ 0 ] ).add( draw.mul( TURB.phase[ 0 ] ) ) ),
				sin( a.mul( TURB.rate[ 1 ] ).add( draw.mul( TURB.phase[ 1 ] ) ) ).mul( TURB.vertical ),
				cos( a.mul( TURB.rate[ 2 ] ).add( draw.mul( TURB.phase[ 2 ] ) ) ) ).mul( KIND.turb[ SPRAY_KIND.MIST ] );
			const terminal = air.add( wander.sub( vec3( 0, KIND.grav[ SPRAY_KIND.MIST ], 0 ) ).mul( tau ) ).toVar();
			const k = exp( h.negate().div( tau ) ).toVar();
			p.addAssign( terminal.mul( h ).add( v.sub( terminal ).mul( tau.mul( float( 1 ).sub( k ) ) ) ) );
			v.assign( terminal.add( v.sub( terminal ).mul( k ) ) );

		} );
		return { p, v };

	}

	// The share of the sun a particle sees past the wave that threw it (tidewater's
	// `breakersSprayShadow`): with the sun on the sea's side of the crest (a view from the beach into
	// the sun), the particles below the line from the crest toward the sun lie in the wave's shadow
	// (and the overhanging lip's while it plunges). Its seed's integer part names the crest (station
	// and slot, + 1); the crest is the one the crest pass found this frame.
	private waveShadow( L: V3 ): SprayShadow {

		const NS = this.breakers.stations.count;
		const crest = storage( this.breakers.crest.value, 'vec4', NS * 6 ).toReadOnly();
		return ( p: V3, seed: F ): F => {

			const idx = floor( seed ).sub( 1 ).toVar();
			const k = uint( clamp( idx, 0, NS * 2 - 1 ) ).mul( 3 ).toVar();
			const c0 = crest.element( k ).toVar(), c1 = crest.element( k.add( 1 ) ).toVar(), c2 = crest.element( k.add( 2 ) ).toVar();
			const d2 = c2.xy, b = c0.w, H = c1.w;
			const Ld = dot( L.xz, d2 ).toVar(); // < 0: the sun on the sea's side of the wave
			const q = clamp( b.div( 0.9 ), 0, 1 ).mul( float( 1 ).sub( smoothstep( 1, 1.3, b ) ) );
			// the vertical plane through the crest (moved forward under the overhanging lip)
			const plane = c0.xz.add( d2.mul( H.mul( 0.8 ).mul( q ).mul( 0.6 ) ) );
			const s = dot( p.xz.sub( plane ), d2 ).toVar(); // > 0: in front of it
			// the height of the ray toward the sun where it crosses the plane
			const yRay = p.y.add( L.y.mul( s.div( max( Ld.negate(), 0.02 ) ) ) );
			const top = c0.y.add( 0.05 ).toVar();
			const shade = smoothstep( top, top.sub( 0.4 ), yRay ).mul( smoothstep( - 0.1, 0.1, s ) ).mul( smoothstep( 14, 6, s ) );
			const lit = idx.greaterThanEqual( 0 ).and( idx.lessThan( NS * 2 ) ).and( c2.w.greaterThan( 0.5 ) ).and( Ld.lessThan( - 0.02 ) );
			return float( 1 ).sub( shade.mul( select( lit, float( 0.55 ), float( 0 ) ) ) );

		};

	}

	// Where and how a drop or ligament starts (tidewater's `breakersEmit`, its ballistic group): off
	// the lip's leading edge, out of the splash-up at the plunge, off the roller's tumbling top, up
	// from the bore's clash with the backwash, or blown back over the crest.
	private dropStart( g: U, C: Context, r: ( salt: number ) => F ): Start {

		const { root, d3, tg, up, Yi, Hc, Hb, c, q, offshore } = C;
		const r0 = r( 3 ), r1 = r( 4 ), r2 = r( 5 ), r3 = r( 6 ), r4 = r( 7 );
		const isLip = g.lessThan( 2 ), isImp = g.lessThan( 4 ), isRol = g.lessThan( 5 ), isCl = g.lessThan( 6 );
		const lig = g.equal( 1 ).or( g.equal( 3 ) );
		const pl = plunge( C, r1, r2 );
		const fr = face( C, r1.mul( r1 ).mul( 0.7 ) ), fc = face( C, r1.mul( 0.5 ).add( 0.3 ) );
		// lip: moving with the jet (thrown forward a little faster than the wave, falling)
		const vLip = d3.mul( c.mul( r2.mul( 0.2 ).add( 1.05 ) ) ).sub( up.mul( q.mul( sqrt( Yi.mul( 2 * GRAVITY ) ) ).mul( r3.mul( 0.3 ).add( 0.7 ) ) ) ).add( tg.mul( r4.sub( 0.5 ).mul( 0.6 ) ) );
		// splash-up: most drops stay low, some reach about 1.3 H; thrown up and forward, out of the surface
		const vUp = sqrt( Hc.mul( r3.mul( r3 ).add( 0.3 ) ).mul( 2 * GRAVITY ) );
		const vImp = up.mul( vUp ).add( pl.n.mul( r4.mul( 1.5 ) ) ).add( d3.mul( c.mul( r2.mul( 0.6 ).add( 0.15 ) ).sub( 0.3 ) ) ).add( tg.mul( r4.sub( 0.5 ).mul( 2 ) ) );
		// roller: tossed forward and up by the tumbling front (from its upper part)
		const vRol = d3.mul( c.mul( r2.mul( 0.3 ).add( 0.95 ) ) ).add( up.mul( r3.mul( 1.6 ).add( 0.6 ).mul( sqrt( Hb.div( 0.5 ) ) ) ) ).add( fr.n.mul( 0.5 ) ).add( tg.mul( r4.sub( 0.5 ).mul( 1.2 ) ) );
		// the bore running into the backwash: thrown straight up from its front
		const vCl = up.mul( r3.mul( 1.6 ).add( 0.8 ).mul( sqrt( Hb.div( 0.4 ) ) ) ).add( d3.mul( r2.mul( 2 ).sub( 0.6 ) ) ).add( tg.mul( r4.sub( 0.5 ).mul( 1.5 ) ) );
		// spindrift: fine drops blown back over the crest
		const vDr = d3.mul( offshore.mul( r2.mul( 0.3 ).add( 0.35 ) ).negate() ).add( up.mul( r3.mul( 1.5 ).add( 0.8 ) ) ).add( tg.mul( r4.sub( 0.5 ).mul( 0.5 ) ) );
		const p = select( isLip, tipAt( C, r1 ), select( isImp, pl.p, select( isRol, fr.p.add( fr.n.mul( 0.03 ) ), select( isCl, fc.p.add( fc.n.mul( 0.03 ) ), root.add( up.mul( 0.04 ) ) ) ) ) ).add( along( C, r0 ) ).toVar();
		const v = select( isLip, vLip, select( isImp, vImp, select( isRol, vRol, select( isCl, vCl, vDr ) ) ) ).toVar();
		// radius (m): drops of a few mm with a heavy tail (many fine, a few big; finest in the
		// spindrift), ligaments of 1 to 2 cm
		const tail = pow( float( 1 ).sub( r4.mul( 0.98 ) ), - 0.7 );
		const rDrop = min( select( isCl, float( 0.001 ), float( 0.0005 ) ).mul( tail ), 0.012 );
		const rLig = r4.mul( r4 ).mul( select( isImp, float( 0.016 ), float( 0.008 ) ) ).add( 0.005 );
		return { p, v, radius: select( lig, rLig, rDrop ), kind: select( lig, float( SPRAY_KIND.LIGAMENT ), float( SPRAY_KIND.DROPLET ) ), life: float( GROUPS[ 0 ].life ) };

	}

	// Where and how a sheet of dense spray starts (tidewater's): torn sheets thrown up and forward out
	// of the plunge, rising to about 1.3 H and falling back as curtains; the puff blown out of the
	// collapsing barrel along the crest; the roller's tumbling top; the bore's clash with the backwash.
	// Heavy-tailed sizes: many small torn sheets, a few big ones, never a row of equal puffs.
	private denseStart( g: U, C: Context, r: ( salt: number ) => F ): Start {

		const { d3, tg, up, Hc, Hb, c } = C;
		const r0 = r( 3 ), r1 = r( 4 ), r2 = r( 5 ), r3 = r( 6 );
		const isImp = g.equal( DENSE ), isSpit = g.lessThanEqual( DENSE + 1 ), isRol = g.lessThanEqual( DENSE + 2 );
		const sHc = sqrt( Hc ).toVar(), sHb = sqrt( Hb.div( 0.5 ) ).toVar();
		const sz = select( isImp, sHc.mul( r2.mul( r2 ).mul( r2 ).mul( 0.18 ).add( 0.05 ) ),
			select( isSpit, sHc.mul( r2.mul( r2 ).mul( 0.14 ).add( 0.05 ) ),
				select( isRol, sHb.mul( r2.mul( r2 ).mul( 0.06 ).add( 0.03 ) ), r2.mul( r2 ).mul( 0.08 ).add( 0.05 ) ) ) ).toVar();
		const pl = plunge( C, r1, r3 );
		const pImp = pl.p.add( pl.n.mul( sz.mul( 0.4 ) ) ).add( up.mul( r2.mul( Hc ).mul( 0.1 ) ) );
		const vImp = up.mul( sqrt( Hc.mul( r3.mul( r3 ).mul( 0.95 ).add( 0.35 ) ).mul( 2 * GRAVITY ) ) ).add( pl.n.mul( 0.8 ) ).add( d3.mul( c.mul( r2.mul( 0.5 ).add( 0.2 ) ) ) ).add( tg.mul( r1.sub( 0.5 ).mul( 1.2 ) ) );
		const fs = face( C, r1.mul( 0.3 ).add( 0.35 ) );
		const pSpit = fs.p.add( fs.n.mul( sz.mul( 0.5 ) ) );
		const vSpit = d3.mul( c.mul( 0.7 ) ).add( fs.n.mul( 1.2 ) ).add( tg.mul( r1.sub( 0.5 ).mul( 4 ) ) );
		const fr = face( C, r1.mul( 0.4 ) );
		const pRol = fr.p.add( fr.n.mul( sz.mul( 0.4 ) ) );
		const vRol = d3.mul( c.mul( 0.85 ) ).add( up.mul( r3.mul( 0.5 ).add( 0.3 ) ) );
		const fc = face( C, r1.mul( 0.5 ).add( 0.3 ) );
		const pCl = fc.p.add( fc.n.mul( sz.mul( 0.5 ) ) );
		const vCl = up.mul( r3.mul( 1.2 ).add( 0.8 ).mul( sqrt( Hb.div( 0.4 ) ) ) ).add( d3.mul( r2.sub( 0.3 ) ) );
		const p = select( isImp, pImp, select( isSpit, pSpit, select( isRol, pRol, pCl ) ) ).add( along( C, r0 ) ).toVar();
		const v = select( isImp, vImp, select( isSpit, vSpit, select( isRol, vRol, vCl ) ) ).toVar();
		const life = select( isImp, r3.mul( 0.5 ).add( 1 ), select( isSpit, float( 0.9 ), r3.mul( 0.3 ).add( 0.5 ) ) );
		return { p, v, radius: sz, kind: float( SPRAY_KIND.SPRAY ), life };

	}

	// Where and how a wisp of mist starts (tidewater's): the lip feathering as it throws, a thin wisp
	// torn off the crest; the haze of the splash-up and the barrel's spit; the churning top of the
	// bore smoking, which softens its front.
	private mistStart( g: U, C: Context, r: ( salt: number ) => F ): Start {

		const { d3, up, Hc, Hb, c } = C;
		const r0 = r( 3 ), r1 = r( 4 ), r2 = r( 5 ), r3 = r( 6 );
		const isLip = g.equal( MIST ), isImp = g.equal( MIST + 1 );
		const pl = plunge( C, r1, r3 );
		const ft = face( C, r1.mul( 0.3 ) );
		const pLip = tipAt( C, r1.mul( 0.4 ) ).add( up.mul( r2.mul( 0.1 ) ) );
		const vLip = d3.mul( c.mul( r1.mul( 0.2 ).add( 0.85 ) ) ).add( up.mul( r2.mul( 0.8 ).add( 0.3 ) ) );
		const pImp = pl.p.add( pl.n.mul( 0.2 ) ).add( up.mul( r2.mul( Hc ).mul( 0.4 ) ) );
		const vImp = d3.mul( c.mul( r1.mul( 0.3 ).add( 0.4 ) ) ).add( up.mul( r3.mul( 0.9 ).add( 0.4 ) ) );
		const pRol = ft.p.add( ft.n.mul( 0.15 ) ).add( up.mul( r2.mul( r2 ).mul( Hb ).mul( 0.35 ) ) );
		const vRol = d3.mul( c.mul( r1.mul( 0.3 ).add( 0.65 ) ) ).add( up.mul( r2.mul( 0.4 ).add( 0.15 ) ) );
		const p = select( isLip, pLip, select( isImp, pImp, pRol ) ).add( along( C, r0 ) ).toVar();
		const v = select( isLip, vLip, select( isImp, vImp, vRol ) ).toVar();
		const size = select( isLip, r2.mul( r2 ).mul( 0.2 ).add( 0.1 ).mul( sqrt( Hc ) ),
			select( isImp, sqrt( Hc ).mul( r3.mul( 0.3 ).add( 0.45 ) ), r3.mul( r3 ).mul( 0.35 ).add( 0.18 ).mul( sqrt( max( Hb, 0.2 ).div( 0.6 ) ) ) ) );
		const life = select( isLip, r1.mul( 0.8 ).add( 0.7 ), select( isImp, r3.mul( 1.5 ).add( 2.5 ), r3.mul( r3 ).mul( 3 ).add( 1.2 ) ) );
		return { p, v, radius: size, kind: float( SPRAY_KIND.MIST ), life };

	}

}

/** What a breaker's particle starts from: the crest at its birth (Breakers.ts `crestAt`): the lip's
 * root, the wave's direction (`d3`), along the crest (`tg`), the curtain's drop (`Yi`) and reach
 * (`Xi`), the bore's front (`Wt`, `wB`), the trough, the lip's distance from the crest top (`xr`),
 * its throw (`q`), the wave's speed (`c`), the crest's and the bore's heights, the offshore wind and
 * the stations' spacing. */
interface Context { root: V3; d3: V3; tg: V3; up: V3; Yi: F; Wt: F; wB: F; trough: F; xr: F; Xi: F; q: F; c: F; Hc: F; Hb: F; offshore: F; spacing: number }
/** A particle's start: position, velocity, radius (m), kind (SPRAY_KIND) and life (s). */
interface Start { p: V3; v: V3; radius: F; kind: F; life: F }

/** The turbulent wander's rates (1/s), its phases per unit of the particle's draw, and its vertical
 * share (tidewater's). */
const TURB = { rate: [ 2.1, 1.7, 1.9 ], phase: [ 40, 17, 29 ], vertical: 0.5 } as const;

// A point on the front of the wave, on the water's surface (the profile's curve: the tube's concave
// face while it plunges, the bore's convex front after), and its outward normal; sp 0 is the crest's
// top, 1 its foot. Everything the breaker throws starts just outside it.
function face( C: Context, sp: F ): { p: V3; n: V3 } {

	const { root, d3, up, Yi, Wt, wB, trough } = C;
	const th = sp.mul( Math.PI / 2 );
	const ct = cos( th ), st = sin( th );
	const fx = mix( float( 1 ).sub( ct ), st, wB ), fy = mix( float( 1 ).sub( st ), ct, wB );
	const n = normalize( d3.mul( Yi.mul( mix( ct, st, wB ) ) ).add( up.mul( Wt.mul( mix( st, ct, wB ) ).add( 0.02 ) ) ) );
	const p = root.add( d3.mul( Wt.mul( fx ) ) );
	return { p: vec3( p.x, trough.add( Yi.mul( fy ) ), p.z ), n };

}

// The plunge: in the trough ahead of the face while the tube is open, else on the lower part of the
// bore's front that has formed over it.
function plunge( C: Context, ra: F, rb: F ): { p: V3; n: V3 } {

	const { root, d3, up, trough, xr, Wt } = C;
	const f = face( C, rb.mul( 0.45 ).add( 0.55 ) );
	const open = xr.greaterThan( Wt.add( 0.1 ) );
	const t = root.add( d3.mul( xr.add( ra.sub( 0.5 ).mul( 0.5 ) ) ) );
	return { p: select( open, vec3( t.x, trough.add( 0.03 ), t.z ), f.p.add( f.n.mul( 0.04 ) ) ).toVar(), n: select( open, up, f.n ).toVar() };

}

// The leading edge of the falling lip.
function tipAt( C: Context, r: F ): V3 {

	const { root, d3, up, Xi, Yi, q } = C;
	return root.add( d3.mul( Xi.mul( q ).mul( r.mul( 0.12 ).add( 0.88 ) ) ) ).sub( up.mul( Yi.mul( q ).mul( q ) ) );

}

// A place along the crest, over the station's share of it.
function along( C: Context, r: F ): V3 {

	return C.tg.mul( r.sub( 0.5 ).mul( C.spacing * 1.15 ) );

}
