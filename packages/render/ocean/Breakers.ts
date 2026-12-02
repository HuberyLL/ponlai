/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Fn, If, Loop, float, int, uint, vec2, vec3, vec4, instancedArray, instanceIndex, storage, texture, uniform, varying,
	varyingProperty, attribute, abs, cross, dFdx, dFdy, dot, exp, floor, length, max, min, mix, normalize, reflect,
	select, sign, sin, smoothstep, sqrt, step, positionGeometry, positionWorld, cameraPosition, cameraProjectionMatrix,
	cameraViewMatrix, faceDirection, property, positionPrevious,
} from 'three/tsl';
import { breaking, phaseAt, profile, waveAmplitude, type SurfClock } from './Surf.ts';
import { SURF_REACH, type ShoreWaves } from './ShoreWaves.ts';
import { breakerStations, type BreakerStations } from './BreakerStations.ts';
import { waveDamping } from './WaveDamping.ts';
import { D_Gaussian, IOR, SKY_INTO_WATER, WATER_BODY, fresnelDielectric, type Water } from './Water.ts';
import { LACE_TILE, laceTexture, phaseHG, surfFoamLight } from './SurfFoam.ts';
import { smithG1 } from './SlopeLobe.ts';
import type { Sky } from '../sky/Sky.ts';
import type { SunShadow } from '../lighting/SunShadow.ts';
import type { OceanFFT } from './OceanFFT.ts';
import type { SprayLight } from './Spray.ts';
import { BreakerSpray } from './BreakerSpray.ts';
import type { Shared } from '../shared.ts';
import { motionNode, motionState, outputStruct } from '../post/Motion.ts';
import { TEMPORAL } from '../post/Antialiasing.ts';
import { debugFlags } from '../debug/DebugFlags.ts';
import type { FrameGraph } from '../post/graph/FrameGraph.ts';
import type { SceneLatents } from '../post/ExtraPass.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type Buffer = THREE.StorageBufferNode<'vec4'>;

// The beaches' plunging breakers: the crests along every beach, the lip each throws, its spray.
//
// tidewater's Breakers (its Breakers.js), rewritten in TSL on the beaches' surf (Surf.ts). Stations
// lie every 0.6 m along every beach (BreakerStations.ts). A compute pass on the frame graph
// (`breakersPass`) walks every station's transect out to sea and finds the crests of the
// breaking waves where the swell's phase s = ( t - T ) / period + wobble passes a whole number: the
// same closed form the water's surf is drawn from (ShoreWaves.ts bakes it, the breaker band of the
// water mesh displaces by it), so the crest found here is the rendered crest. For every crest it
// stores the lip's root, how far the wave is through breaking, its height, its trough and the
// wave's number (`crest`, per station two slots, one for the even waves and one for the odd: two
// waves at most break at a station at once). Everything else the breakers draw reads that table.
//
// The crest pass is a function of the land, the swell and the scene clock alone: no history, so a
// paused frame holds the same breakers however it was reached, a scene jump leaves nothing behind
// and the test mode needs no switch. Under the temporal modes it runs twice, the second time a step
// of the clock ago (`previous`), from which the lip takes its motion vectors. Since the table
// follows from its inputs alone, the pass runs only when the scene clock, its step or the swell's
// spectrum changes (`update`): once their pipelines exist, a paused frame dispatches none of the
// breakers' kernels.
//
// The thrown lip (`lips`) is a ribbon mesh along the crests, after tidewater's (and Thuerey et al.,
// "Real-time Breaking Waves for Shallow Water Simulations", 2007): between each two neighbouring
// stations of a stretch, one strip per slot, its LIP.vertices across the wave: two on the back of
// the crest (a cap that fades in over it), the rest along a ballistic curtain that leaves the crest
// horizontally and falls in front of the face, x = Xi q v, y = - Yi ( x / Xi )^2, with q the
// breaking's progress (b / 0.9, up to 1.35), Xi the throw (0.8 H) and Yi the drop to the trough.
// The geometry is static; the vertex stage places it from the crest table. A strip whose two ends
// do not hold the same wave, or whose wave has broken into a bore (b of 1.25 or more), collapses far
// below the sea and draws nothing. The lip fades in as it is thrown and out once it has landed, and
// its root lies on the crest of the water (the breaker band, Water.ts), so it meets the water there.
// It draws with the water's pass, after the water, blended over it with premultiplied alpha, both
// sides, testing the water's depth and writing none; it casts no shadow and the sea's mirror leaves
// it out (it is not in the opaque scene). Under the temporal modes its vertices move back to where
// the crest table a step of the clock ago placed them, so its motion vectors are its wave's.
//
// The lip is shaded as tidewater's is built: clear water stretched along the flow (the lace pattern
// drawn out down the curtain, in its relief and its thickness), a ragged aerated rim at the leading
// edge, filaments toward the tip, and once the lip lands white fingers running up from the tip and a
// blotchy dissolve. Its light is the sea's: the sun through the clouds and the sun's shadow as the
// water takes them, the sky's reflection from the environment, the sea's glint lobe and Fresnel
// (Water.ts), the light from within the sheet from the sea's optics (`SHEET`), and the white water
// lit as the surf's (SurfFoam.ts `surfFoamLight`).

/** The crest pass's transect: `step` (m) between samples of the phase, `samples` their count; it
 * reaches past SURF_REACH, where the surf has faded out. `track` the least breaking b, the least
 * share of the surf and the least depth (m) at which a crest is followed (tidewater's). */
export const TRANSECT = { step: 2, samples: Math.ceil( SURF_REACH / 2 ) + 2 } as const;
export const TRACK = { b: - 0.6, env: 0.3, depth: 0.12 } as const;
/** The lip: `vertices` across each strip (two on the back of the crest, the rest along the curtain),
 * `bore` the breaking b from which a crest no longer throws one (tidewater's). */
export const LIP = { vertices: 20, bore: 1.25 } as const;
// The lip's water (our values and the sources of the optics'): `thickness` (m) of the curtain at its
// middle, thicker at the root and thinner at the tip as tidewater's is drawn; `bbRatio` the share of
// the particles' scattering that goes backwards, b_b / b, of Petzold's average particle phase function
// (Mobley, "Light and Water", 1994, 0.0183), from which the scattering coefficient b is taken off the
// sea's backscattering; `g` the asymmetry of the Henyey-Greenstein phase function that fits it
// (Mobley 1994, 0.924).
const SHEET = { thickness: 0.1, bbRatio: 0.0183, g: 0.924 } as const;
// the temporal modes' step of the clock is not taken over a longer pause than this (s), as the water's
const MAX_MOTION_STEP = 0.25;

export interface BreakersInputs {
	fft: OceanFFT;
	shared: Shared;
	shoreWaves: ShoreWaves;
	shore: THREE.Texture | THREE.TextureNode;
	seabedHeight: THREE.Texture | THREE.TextureNode;
	/** the lip's light: the sky, the sun's shadow and the water whose surface settings it shares */
	sky: Sky;
	sunShadow: SunShadow;
	water: Water;
	/** the light the spray is drawn in (Spray.ts), or none for no spray */
	sprayLight?: SprayLight;
}

export class Breakers {

	readonly stations: BreakerStations;
	/** Per station and slot ( the wave's parity ), three vec4: ( root xyz, b ), ( back of the crest
	 * xyz, H ), ( the swell's direction xz, the trough's height, the wave's number mod 1024 + 1, 0 for
	 * none ). `previous`: the same a step of the clock ago (the temporal modes; else `crest`). */
	readonly crest: Buffer;
	readonly previous: Buffer;
	/** The debug view's points (`flags=breakerDebug`), or null. */
	readonly debug: THREE.Mesh | null = null;
	/** The thrown lips, drawn with the water (see the note at the top), or null without a beach. */
	readonly lips: THREE.Mesh | null = null;
	/** The spray the breakers throw (BreakerSpray.ts), or null without a beach or a light for it. */
	readonly spray: BreakerSpray | null = null;
	/** `sheet` the lips' opacity (tidewater's lip opacity multiplier, 1). */
	readonly params = { sheet: uniform( 1 ) };
	readonly kernels: THREE.ComputeNode[];
	/** The stations (BreakerStations.ts `data`), on the GPU. */
	readonly table: Buffer;

	readonly inputs: BreakersInputs;
	private readonly step = uniform( 0 );
	private readonly clock = { frame: - 1, time: 0 };
	private readonly crestKernels: THREE.ComputeNode[];
	// the inputs the crest table was last found from (`update`), and whether the kernels' pipelines
	// exist (a kernel dispatched while its pipeline compiles may be skipped: until then every
	// kernel runs every frame)
	private crestKey = '';
	private ready = false;

	constructor( inputs: BreakersInputs ) {

		this.inputs = inputs;
		const { shoreWaves } = inputs;
		this.stations = shoreWaves.coast ? breakerStations( shoreWaves.shoreField, shoreWaves.coast ) : { data: new Float32Array( 0 ), count: 0, runs: [], spacing: 0.6, length: 0 };
		const NS = Math.max( this.stations.count, 1 );
		const table = this.table = instancedArray( this.stations.count ? this.stations.data : new Float32Array( 4 ), 'vec4' ).setName( 'breakerStations' );
		this.crest = instancedArray( NS * 6, 'vec4' ).setName( 'breakerCrest' );
		this.previous = TEMPORAL ? instancedArray( NS * 6, 'vec4' ).setName( 'breakerCrestPrevious' ) : this.crest;
		this.crestKernels = [ this.crestKernel( table, this.crest, false ) ];
		if ( TEMPORAL ) this.crestKernels.push( this.crestKernel( table, this.previous, true ) );
		this.kernels = [ ...this.crestKernels ];
		if ( debugFlags.breakerDebug === true && this.stations.count ) this.debug = this.debugPoints( table );
		if ( this.stations.runs.length ) this.lips = this.lipMesh();
		if ( this.stations.count && inputs.sprayLight ) {

			this.spray = new BreakerSpray( this, inputs.sprayLight );
			this.kernels.push( ...this.spray.kernels );

		}

	}

	/** Registers the breakers' pass's kernels, the lips and the debug view (the water's pass), and
	 * the spray (the pass that draws the spray, `spray`: Spray.ts) for the frame graph's warm-up: the
	 * breakers are made with the water, after the warm-up has started. */
	registerLatent( graph: SceneLatents, spray: SceneLatents ): Promise<unknown> {

		return Promise.all( [
			graph.latent( 'water', [ this.lips, this.debug ].filter( ( m ) => m !== null ), this.kernels ),
			this.spray ? spray.latent( 'water', [ this.spray.mesh ] ) : undefined,
		] ).then( () => {

			this.ready = true;

		} );

	}

	/** Finds which beaches' spray is in reach of the eye (BreakerSpray.ts `reach`): in the frame's
	 * tick, so that the frame's draw reads this frame's visibility of the spray's mesh. */
	reach( camera: THREE.Camera ): void {

		if ( this.stations.count ) this.spray?.reach( camera );

	}

	/** Runs the crest pass (`breakersPass`): the crest table when the scene clock, the temporal
	 * modes' step or the swell changed, then the spray's (BreakerSpray.ts `update`). */
	update( renderer: THREE.WebGPURenderer, camera: THREE.Camera ): void {

		if ( ! this.stations.count ) return;
		// the temporal modes' step of the clock, once per rendered frame (after Motion.ts began it)
		if ( TEMPORAL && this.clock.frame !== motionState.frame ) {

			const time = this.inputs.shared.time.value, dt = time - this.clock.time;
			const continuous = this.clock.frame === motionState.frame - 1 && ! motionState.cut && dt >= 0 && dt <= MAX_MOTION_STEP;
			this.step.value = continuous ? dt : 0;
			this.clock.frame = motionState.frame;
			this.clock.time = time;

		}
		// (a paused frame holds the table the last frame found)
		const { shared, fft } = this.inputs;
		const key = `${ shared.time.value } ${ this.step.value } ${ fft.spectrumRevision }`;
		if ( ! this.ready || key !== this.crestKey ) {

			renderer.compute( this.crestKernels );
			this.crestKey = this.ready ? key : '';

		}
		this.spray?.update( renderer, camera, this.ready );

	}

	/** The swell's phase and what it is read with at a world xz p (ShoreWaves.ts `surfAt`): the
	 * surf field's texel, the nearest shore point q, the shore's distance and the phase s. */
	phase( p: V2, clock: SurfClock ) {

		const { shoreWaves } = this.inputs;
		const uv = shoreWaves.toUV( p );
		const field = shoreWaves.surf.sample( uv ).level( float( 0 ) ).toVar();
		const boundary = shoreWaves.boundary.sample( uv ).level( float( 0 ) );
		const sd = shoreWaves.distanceAt( p ).toVar();
		const q = p.sub( boundary.ba.div( max( length( boundary.ba ), 1e-5 ) ).mul( sd ) ).toVar();
		const { s } = phaseAt( field.x, q, clock );
		return { field, sd, q, s };

	}

	/** The cascades' displacement at an undisplaced xz, damped as the water's vertices damp it
	 * (Water.ts), and a step of the clock ago when `back`. For the crests and the spray's landings
	 * (BreakerSpray.ts). */
	// Not the water's level of detail: its vertices let the finest cascade go from 60 m off the eye
	// and every wave from 600 m, and a crest read so moved with the camera, the spray's landings and
	// the foam they leave with it (rule 4: a paused page turned to another view kept the old view's
	// foam). Beyond 60 m the lip's root so stands off the water by the finest cascade's
	// displacement, a few centimetres, about a pixel there.
	waves( p: V2, back: boolean ): V3 {

		const { fft, shared, shore, seabedHeight, shoreWaves } = this.inputs;
		const weights = waveDamping( { fft, shared, shore, seabedHeight, shoreWaves }, p ).weights.toVar();
		const ws = [ weights.x, weights.y, weights.z, weights.w ];
		let sum: V3 = vec3( 0 );
		for ( let c = 0; c < 4; c ++ ) {

			let d: V3 = texture( fft.displacement, p.div( fft.sizes[ c ] ) ).depth( int( c ) ).level( float( 0 ) ).xyz;
			if ( back ) {

				const v = texture( fft.velocity, p.div( fft.sizes[ c ] ) ).depth( int( c ) ).level( float( 0 ) ).xyz;
				d = d.sub( vec3( v.x.mul( fft.chop ), v.z, v.y.mul( fft.chop ) ).mul( this.step ) );

			}
			sum = sum.add( d.mul( ws[ c ] ) );

		}
		return sum;

	}

	// The crest pass (tidewater's `main` and `breakersProcessCrest`): one thread per station.
	private crestKernel( table: Buffer, out: Buffer, back: boolean ): THREE.ComputeNode {

		const { shared, shoreWaves } = this.inputs;
		const NS = this.stations.count;
		const time = back ? shared.time.sub( this.step ) : shared.time;
		const clock: SurfClock = { amplitude: shoreWaves.surfAmplitude, period: shoreWaves.surfPeriod, time };
		const { step: spacing, samples } = TRANSECT;
		return Fn( () => {

			const i = instanceIndex;
			If( i.lessThan( uint( NS ) ), () => {

				const station = table.element( i ).toVar();
				const o = station.xy, n = station.zw;
				const base = i.mul( 6 );
				out.element( base.add( 2 ) ).assign( vec4( 0 ) );
				out.element( base.add( 5 ) ).assign( vec4( 0 ) );
				const sPrev = float( 0 ).toVar();
				Loop( samples, ( { i: k } ) => {

					const dist = float( k ).mul( spacing ).toVar();
					const s = this.phase( o.add( n.mul( dist ) ), clock ).s.toVar();
					// the phase grows out to sea: a crest (a whole phase) lies between this sample and the last
					If( int( k ).greaterThan( 0 ).and( floor( s ).greaterThan( floor( sPrev ) ) ), () => {

						const m = floor( s ).toVar();
						const x = this.refine( o, n, m, dist.sub( spacing ), dist, sPrev, s, clock );
						this.processCrest( out, i, o.add( n.mul( x ) ), m, clock, back );

					} );
					sPrev.assign( s );

				} );

			} );

		} )().compute( Math.max( NS, 1 ), [ 64 ] ).setName( back ? 'Breakers.CrestPrevious' : 'Breakers.Crest' );

	}

	/** The distance (m) out along a station's transect ( o, n ) at which the phase is the whole
	 * number m, between two samples lo and hi (m) whose phases sLo and sHi bracket it: two secant
	 * steps on the exact phase. For the crest pass and the spray (BreakerSpray.ts). */
	refine( o: V2, n: V2, m: F, lo0: F, hi0: F, sLo0: F, sHi0: F, clock: SurfClock ): F {

		const lo = lo0.toVar(), hi = hi0.toVar(), sLo = sLo0.toVar(), sHi = sHi0.toVar();
		const x = lo.add( m.sub( sLo ).div( max( sHi.sub( sLo ), 1e-5 ) ).mul( hi.sub( lo ) ) ).toVar();
		for ( let it = 0; it < 2; it ++ ) {

			const sx = this.phase( o.add( n.mul( x ) ), clock ).s.toVar();
			If( sx.lessThan( m ), () => {

				lo.assign( x ); sLo.assign( sx );

			} ).Else( () => {

				hi.assign( x ); sHi.assign( sx );

			} );
			x.assign( lo.add( m.sub( sLo ).div( max( sHi.sub( sLo ), 1e-5 ) ).mul( hi.sub( lo ) ) ) );

		}
		return x;

	}

	/**
	 * The crest of wave m at the point pc (tidewater's `breakersProcessCrest`): `P` its breaking
	 * (Surf.ts `breaking`), `env` the surf's share there, `d` the depth (m), `dir` the swell's
	 * direction, `tracked` whether the crest is followed (TRACK), and `frame()` the lip's frame:
	 * its root, the back of the crest and the trough's height (build it where it is used: it reads
	 * the cascades). For the crest pass and the spray (BreakerSpray.ts).
	 */
	crestAt( pc: V2, m: F, clock: SurfClock, back: boolean ) {

		const { shoreWaves } = this.inputs;
		const { field, sd, q } = this.phase( pc, clock );
		const arriving = length( field.yz ).toVar();
		const dir = field.yz.div( max( arriving, 1e-4 ) ).toVar();
		const d = shoreWaves.waterAt.sub( shoreWaves.floorAt( pc ) ).toVar();
		const A = waveAmplitude( m, q, clock.amplitude ).mul( arriving ).toVar();
		const P = breaking( A, d );
		// the surf's share at the crest, as the water's (ShoreWaves.ts: its growth in from the open
		// sea's waves, its end at the shore and the beach's share of the coast)
		const beach = field.w.mul( smoothstep( SURF_REACH, SURF_REACH * 0.75, sd ) );
		const env = smoothstep( P.db.mul( 3 ), P.db.mul( 1.5 ), d ).mul( smoothstep( 0.02, 0.15, d ) ).mul( beach ).mul( smoothstep( 0.01, 0.06, arriving ) ).toVar();
		const tracked = P.b.greaterThan( TRACK.b ).and( env.greaterThan( TRACK.env ) ).and( d.greaterThan( TRACK.depth ) );
		const frame = () => {

			const lam = sqrt( d.clamp( 0.3, 25 ).mul( 9.81 ) ).mul( clock.period ).toVar();
			const s0 = profile( float( 0 ), lam, P ).toVar();
			const s1 = profile( float( 0.4 ).div( lam ), lam, P ).toVar();
			const fd = this.waves( pc, back ).toVar();
			const d3 = vec3( dir.x, 0, dir.y );
			const rest = vec3( pc.x, shoreWaves.waterAt, pc.y ).add( fd );
			const root = rest.add( d3.mul( s0.x.mul( env ) ) ).add( vec3( 0, s0.y.mul( env ), 0 ) );
			const backOf = rest.add( d3.mul( s1.x.mul( env ).sub( 0.4 ) ) ).add( vec3( 0, s1.y.mul( env ), 0 ) );
			const trough = shoreWaves.waterAt.add( P.ytB.mul( env ) ).add( fd.y );
			return { root, backOf, trough };

		};
		return { P, env, d, dir, tracked, frame };

	}

	// One crest of wave m at the point pc (station i): the lip's frame, in the slot of the wave's parity.
	private processCrest( out: Buffer, i: THREE.Node<'uint'>, pc: V2, m: F, clock: SurfClock, back: boolean ): void {

		const { P, env, dir, tracked, frame } = this.crestAt( pc, m, clock, back );
		If( tracked, () => {

			const { root, backOf, trough } = frame();
			// the slot by the wave's parity (neighbouring stations agree on it), its number mod 1024, + 1
			const slot = uint( m.sub( floor( m.mul( 0.5 ) ).mul( 2 ) ) );
			const id = m.sub( floor( m.div( 1024 ) ).mul( 1024 ) ).add( 1 );
			const k = i.mul( 6 ).add( slot.mul( 3 ) ).toVar();
			out.element( k ).assign( vec4( root, P.b ) );
			out.element( k.add( 1 ) ).assign( vec4( backOf, P.H.mul( env ) ) );
			out.element( k.add( 2 ) ).assign( vec4( dir, trough, id ) );

		} );

	}

	// The thrown lips (tidewater's lip sheet; see the note at the top).
	private lipMesh(): THREE.Mesh {

		const NS = this.stations.count, NV = LIP.vertices;
		// per vertex: ( this end's station, the other end's, the slot + 2 x the stations its place
		// along the crest lies past its own, v: the place across the strip, - 1 and - 0.45 on the
		// back of the crest, 0 to 1 along the curtain )
		const sheet: number[] = [], index: number[] = [];
		// (a closed stretch's last segment joins its last station to its first, whose place there
		// lies a stretch's count past its own, so that the place runs on across it)
		const segments = this.stations.runs.flatMap( ( [ first, count, closed ] ) => Array.from( { length: closed ? count : count - 1 },
			( _, k ) => k === count - 1 ? [ first + k, first, count ] : [ first + k, first + k + 1, 0 ] ) );
		for ( const [ seg, next, past ] of segments ) {

			for ( let slot = 0; slot < 2; slot ++ ) {

				const v0 = sheet.length / 4;
				for ( let side = 0; side < 2; side ++ ) for ( let k = 0; k < NV; k ++ ) {

					const v = k === 0 ? - 1 : k === 1 ? - 0.45 : ( k - 2 ) / ( NV - 3 );
					sheet.push( side ? next : seg, side ? seg : next, slot + ( side ? 2 * past : 0 ), v );

				}
				for ( let k = 0; k < NV - 1; k ++ ) {

					const a = v0 + k, b = v0 + k + 1, c = v0 + NV + k, d = v0 + NV + k + 1;
					index.push( a, c, b, b, c, d );

				}

			}

		}
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( sheet.length / 4 * 3 ), 3 ) );
		geometry.setAttribute( 'sheet', new THREE.BufferAttribute( new Float32Array( sheet ), 4 ) );
		geometry.setIndex( new THREE.BufferAttribute( new Uint32Array( index ), 1 ) );
		geometry.boundingSphere = new THREE.Sphere( new THREE.Vector3(), 1e7 );

		const crest = storage( this.crest.value, 'vec4', NS * 6 ).toReadOnly();
		const material = new THREE.NodeMaterial();
		material.name = 'BreakerLip';
		material.transparent = true;
		material.depthWrite = false;
		material.side = THREE.DoubleSide;
		material.forceSinglePass = true;
		// premultiplied radiance over the water
		material.blending = THREE.CustomBlending;
		material.blendEquation = THREE.AddEquation;
		material.blendSrc = THREE.OneFactor;
		material.blendDst = THREE.OneMinusSrcAlphaFactor;
		material.blendSrcAlpha = THREE.OneFactor;
		material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;

		const vNormal = varyingProperty( 'vec3', 'vLipNormal' );
		// v, b, the place along the crest (m), the curtain's length (m)
		const vLip = varyingProperty( 'vec4', 'vLip' );
		const vFade = varyingProperty( 'float', 'vLipFade' );
		// the sun's shadow at the vertex (a point in the air: the volume's read, which takes no derivatives)
		const vShadow = varyingProperty( 'float', 'vLipShadow' );
		const { shared, sky, sunShadow, water } = this.inputs;
		const spacing = this.stations.spacing;
		// The curtain at this vertex from a crest table: where it lies, whether it is drawn, and what
		// the shading reads of it.
		const id = attribute( 'sheet', 'vec4' );
		const v = id.w, slot = id.z.mod( 2 ), past = floor( id.z.mul( 0.5 ) );
		const curtain = ( table: typeof crest ) => {

			const e = uint( id.x ).mul( 6 ).add( uint( slot ).mul( 3 ) ).toVar();
			const eo = uint( id.y ).mul( 6 ).add( uint( slot ).mul( 3 ) ).toVar();
			const c0 = table.element( e ).toVar(), c1 = table.element( e.add( 1 ) ).toVar(), c2 = table.element( e.add( 2 ) ).toVar();
			const mOther = table.element( eo.add( 2 ) ).w, bOther = table.element( eo ).w;
			// both ends hold the same wave, and it has not yet broken into a bore
			const valid = c2.w.greaterThan( 0.5 ).and( abs( mOther.sub( c2.w ) ).lessThan( 0.5 ) )
				.and( c0.w.lessThan( LIP.bore ) ).and( bOther.lessThan( LIP.bore ) );
			const root = c0.xyz, b = c0.w, H = c1.w;
			const d3 = vec3( c2.x, 0, c2.y ).toVar();
			const q = b.div( 0.9 ).clamp( 0, 1.35 ).toVar();
			const Xi = max( H.mul( 0.8 ), 0.05 ).toVar();
			const Yi = max( root.y.sub( c2.z ), 0.05 ).toVar();
			// the ballistic curtain, leaving the crest horizontally
			const xl = Xi.mul( q ).mul( max( v, 0 ) ).toVar();
			const fl = xl.div( Xi );
			const onLip = root.add( d3.mul( xl ) ).add( vec3( 0, Yi.mul( fl ).mul( fl ).negate(), 0 ) ).toVar();
			const onCap = mix( root, c1.xyz, max( v.negate(), 0 ) ).add( vec3( 0, 0.012, 0 ) ).toVar();
			const placed = mix( onCap, onLip, step( 0, v ) ).toVar();
			return { valid, placed, wave: c2.w, b, d3, q, Xi, Yi, xl };

		};
		const lipAt = Fn( () => {

			const { valid, placed, wave, b, d3, q, Xi, Yi, xl } = curtain( crest );
			// the curtain's upper side
			const slope = Yi.mul( 2 ).mul( xl ).div( Xi.mul( Xi ) );
			vNormal.assign( normalize( vec3( 0, 1, 0 ).add( d3.mul( slope ) ) ) );
			vLip.assign( vec4( v, b, id.x.add( past ).mul( spacing ), Xi.mul( q ).add( Yi.mul( q ).mul( q ) ) ) );
			// the cap fades in over the crest; the whole lip fades in as it is thrown and out once it has
			// landed (the splash and the roller take over)
			vFade.assign( smoothstep( - 1, - 0.1, v ).mul( smoothstep( 0.02, 0.12, q ) ).mul( float( 1 ).sub( smoothstep( 1, 1.2, b ) ) ) );
			vShadow.assign( sunShadow.volumeVisibility( sunShadow.coordinate.mul( vec4( placed, 1 ) ).xyz ) );
			const gone = vec3( 0, - 1e5, 0 ).toVar();
			const now = select( valid, placed, gone ).toVar();
			if ( TEMPORAL ) {

				// Under the temporal modes the lip moves with its wave: where the vertex lay a step of the
				// clock ago, from the crest table then (`previous`); where the slot then held no curtain or
				// another wave, the vertex has no motion of its own.
				const then = curtain( storage( this.previous.value, 'vec4', NS * 6 ).toReadOnly() );
				const same = then.valid.and( abs( then.wave.sub( wave ) ).lessThan( 0.5 ) );
				const before = then.placed.toVar();
				positionPrevious.assign( select( same, before, now ) );

			}
			return now;

		} );
		material.positionNode = lipAt();
		if ( TEMPORAL ) material.userData.previousPosition = true;
		material.userData.motion = 'animated';
		const lace = laceTexture();
		const sheetOpacity = this.params.sheet;
		const reactive = property( 'float', 'LipReactive' ) as unknown as F;
		const shaded = Fn( () => {

			// ---- the curtain's water, stretched along the flow (tidewater's): streaks and ripples
			// running down the curtain (the lace stretched along the jet and moving with it) in its
			// surface and its thickness. Everything that takes screen derivatives comes first.
			const P = positionWorld.toVar();
			const v = vLip.x, b = vLip.y, a = vLip.z, len = vLip.w;
			const V = normalize( cameraPosition.sub( P ) ).toVar();
			const N0 = normalize( vNormal ).mul( faceDirection ).toVar();
			const t = shared.time;
			// metres down the curtain, moving with the jet
			const flow = v.mul( len ).sub( t.mul( 1.1 ) ).toVar();
			// the place along the crest, warped by low frequencies (three incommensurate scales, its
			// slope under 1 so it never folds): the streaks' spacing drifts along the crest and the
			// patterns' tiles never line up into a comb
			const aw = a.add( sin( a.mul( 0.23 ).add( 1.7 ) ).mul( 1.6 ) ).add( sin( a.mul( 0.61 ).add( 4.2 ) ).mul( 0.4 ) ).add( sin( a.mul( 1.37 ).add( 0.4 ) ).mul( 0.12 ) ).toVar();
			const sv = texture( lace, vec2( aw.div( 0.83 ), flow.div( 3 ) ) ).toVar();
			// broad bands: sections of the lip thicker or thinner than others, seen from afar
			const sbv = texture( lace, vec2( aw.div( 2.9 ), flow.div( 9 ) ).add( vec2( 0.37, 0.61 ) ) ).toVar();
			const sb = sbv.z;
			// the small relief's normal, from the screen gradient of its height (the surface gradient)
			const hS = sv.x.mul( 0.02 ).add( sv.z.mul( 0.012 ) );
			const dpx = dFdx( P ), dpy = dFdy( P );
			const r1 = cross( dpy, N0 ), r2 = cross( N0, dpx );
			const det = dot( dpx, r1 );
			const grad = r1.mul( dFdx( hS ) ).add( r2.mul( dFdy( hS ) ) ).mul( sign( det ) );
			const N = normalize( N0.mul( abs( det ) ).sub( grad ).add( N0.mul( 1e-9 ) ) ).toVar();
			// the leading edge tears into aerated fingers (filaments of the lace stretched along the
			// flow, merging into a ragged white rim); sections of the lip differ a little
			const fl = texture( lace, vec2( aw.div( 1.9 ).add( 0.53 ), flow.div( 1.8 ) ) ).toVar();
			const lc = texture( lace, vec2( aw.mul( 0.83 ).add( 1.9 ), v.mul( len ).sub( t.mul( 1.3 ) ) ).div( LACE_TILE * 0.8 ) ).toVar();

			// ---- the light: the sun through the clouds and the sun's shadow, as the sea takes it
			// (Water.ts: the clouds' own over the land's floor; the glint the direct beam alone)
			const L = shared.sunDir;
			const keyLight = shared.sunColor.mul( mix( sky.seaKeyFloor, float( 1 ), sky.cloudVisibility( P ) ) ).mul( vShadow ).toVar();
			const glintKey = shared.sunColor.mul( sky.cloudDirectVisibility( P ) ).mul( vShadow ).toVar();
			const NdV = max( dot( N, V ), 1e-3 ).toVar();
			const F = fresnelDielectric( NdV, float( IOR ) ).toVar();
			// the sky's reflection, from the environment as the sea reads it
			const Rr = reflect( V.negate(), N );
			const R = normalize( vec3( Rr.x, max( Rr.y, 0.004 ), Rr.z ) );
			const refl = sky.sample( R, float( 0 ) ).mul( water.uniforms.reflection ).toVar();
			// the sun's glint: the sea's Beckmann lobe of its unresolved slopes, with its Smith shadowing
			const a2 = water.uniforms.roughness.mul( water.uniforms.roughness ).toVar();
			const H = normalize( L.add( V ) );
			const NdL = max( dot( N, L ), 0 ).toVar();
			const sB = sqrt( a2.mul( 0.5 ) );
			const vB = smithG1( NdL, sB ).mul( smithG1( NdV, sB ) ).div( max( NdL.mul( NdV ).mul( 4 ), 1e-5 ) );
			const spec = min( D_Gaussian( max( dot( N, H ), 0 ), a2 ).mul( vB ).mul( fresnelDielectric( max( dot( V, H ), 0 ), float( IOR ) ) ).mul( NdL ), 400 );
			const sunSpec = glintKey.mul( spec ).toVar();
			// The light from within the sheet. Thick and deep at the root, thin toward the tip and
			// uneven along the streaks (tidewater's), its colour the sea's own optics (shared.ts): the
			// water body's reflectance under the sun and the sky (Water.ts's deep water, WATER_BODY),
			// and the sun scattered forward through the sheet once, by the particles' phase function,
			// when it shines from behind (SHEET).
			const thin = mix( float( 1.5 ), float( 0.7 ), v ).mul( sv.z.mul( 0.3 ).add( 0.8 ) ).mul( sb.mul( 0.8 ).add( 0.6 ) );
			const path = thin.mul( SHEET.thickness ).div( max( abs( dot( N0, V ) ), 0.2 ) ).toVar();
			const kappa = shared.sigA.add( shared.bb ).toVar();
			const ub = shared.bb.div( kappa );
			const rrs = ub.mul( WATER_BODY.rrs[ 1 ] ).add( WATER_BODY.rrs[ 0 ] ).mul( ub );
			const sunIn = keyLight.mul( float( 1 ).sub( fresnelDielectric( max( abs( dot( N, L ) ), 0.02 ), float( IOR ) ) ) ).toVar();
			const body = sunIn.mul( max( L.y, 0.1 ) ).add( shared.skyIrradianceSource.mul( Math.PI * SKY_INTO_WATER ) ).mul( rrs ).mul( 1 / ( IOR * IOR ) );
			const scatter = shared.bb.div( SHEET.bbRatio ).toVar();
			const extinction = shared.sigA.add( scatter );
			const forward = sunIn.mul( scatter ).mul( phaseHG( dot( V.negate(), L ), SHEET.g ) )
				.mul( float( 1 ).sub( exp( extinction.mul( path ).negate() ) ) ).div( extinction ).mul( 1 / ( IOR * IOR ) );
			// the share of what lies behind that the sheet's water stands in front of (tidewater's)
			const cover = min( float( 1 ).sub( F ).mul( mix( float( 0.42 ), float( 0.16 ), v ) ).mul( sv.x.mul( 0.5 ).add( 0.75 ) ).mul( sb.mul( 0.7 ).add( 0.65 ) ), 0.85 ).toVar();
			const aW = F.add( cover );
			const cW = refl.mul( F ).add( sunSpec ).add( body.mul( cover ) ).add( forward.mul( float( 1 ).sub( F ) ) );

			// ---- the white water (tidewater's): the rim of the leading edge, the filaments, the
			// fingers running up from the tip once it has landed, and its blotchy dissolving
			const sect = fl.z;
			const vary = sect.sub( 0.5 ).add( sin( aw.mul( 0.29 ).add( b.mul( 2.1 ) ) ).mul( 0.15 ) );
			// a slightly irregular leading edge: sections of the lip reach a little further than others
			const tipN = sin( aw.mul( 1.3 ).add( t.mul( 0.3 ) ) ).mul( 0.6 ).add( sin( aw.mul( 4.7 ).add( 1.3 ) ).mul( 0.4 ) );
			const edge = v.add( tipN.mul( 0.03 ) ).add( vary.mul( 0.04 ) ).toVar();
			const thrown = smoothstep( 0.35, 0.8, b ).toVar();
			// a thin, translucent aerated rim along the leading edge
			const rim = smoothstep( 0.9, 0.96, edge ).mul( fl.z.mul( 0.2 ).add( 0.2 ) ).mul( thrown );
			// once the lip has landed the curtain is a falling mass of white water that dissolves into
			// the splash and the roller: in fingers running down ahead of the rest, each its own length,
			// grouped by the broad pattern so that they cluster, merge and leave gaps
			const fing = sv.w.mul( 0.55 ).add( sv.z.mul( 0.2 ) ).mul( smoothstep( 0.25, 0.75, sbv.w.mul( 0.6 ).add( sb.mul( 0.4 ) ) ).mul( 0.8 ).add( 0.2 ) ).mul( 0.34 );
			const from = float( 1 ).sub( v ).mul( 0.18 );
			const wh = smoothstep( from.add( 0.9 ).sub( fing ), from.add( 1 ).sub( fing ), b ).toVar();
			const blot = lc.z.mul( 0.7 ).add( lc.y.mul( 0.3 ) ).toVar();
			const gone = smoothstep( 1, 1.25, b );
			const clumpW = smoothstep( gone.sub( 0.12 ), gone.add( 0.12 ), blot );
			// thicker inside the blotches
			const clumps = blot.sub( gone ).mul( 2.5 ).clamp( 0, 1 );
			// thin aerated filaments stretched down the curtain (the foam of the wave before, drawn up
			// the face and thrown out with the lip), more of them toward the tip
			const fil = float( 1 ).sub( smoothstep( 0.02, 0.12, sv.x ) ).mul( smoothstep( 0.15, 0.8, v ) ).mul( sv.w.mul( 0.5 ).add( 0.25 ) ).mul( sb.mul( 0.9 ).add( 0.3 ) ).mul( thrown );
			const aer = mix( max( rim, fil ), float( 0.95 ), wh ).toVar();
			// aerated water lit as the surf's white water (SurfFoam.ts), whose relief it leaves to the
			// lace's streaks above: a dense scatterer, glowing when backlit
			const foamLit = surfFoamLight( {
				foam: float( 1 ), density: mix( float( 0.4 ), float( 0.85 ), wh ), height: float( 0.5 ), surf: float( 1 ), ww: wh,
				relief: float( 0 ), selfShadow: float( 1 ), cavity: clumps.mul( 0.3 ).add( 0.7 ),
				reliefPat: float( 0 ), reliefK: float( 0 ), thinPat: float( 0 ), thinK: float( 0 ), bubPat: float( 0 ), bubK: float( 0 ),
			}, N, L, V, keyLight, shared.skyIrradianceSource, P ).toVar();

			const tip = float( 1 ).sub( smoothstep( 0.93, 1, edge ) );
			const alpha = vFade.mul( tip ).mul( sheetOpacity ).mul( mix( float( 1 ), clumpW, wh ) ).toVar();
			const aF = aer.mul( 0.92 ).toVar();
			const colour = foamLit.mul( mix( float( 1 ), clumps.mul( 0.4 ).add( 0.75 ), wh ) ).mul( aF ).add( cW.mul( float( 1 ).sub( aF ) ) );
			const coverage = aF.add( aW.mul( float( 1 ).sub( aF ) ) ).mul( alpha );
			// the resolve trusts its history less where white water covers the pixel
			reactive.assign( aF.mul( alpha ) );
			return vec4( colour.mul( alpha ), coverage );

		} )();
		// the scene target's outputs (Motion.ts): the velocity with the lip's own motion (above) and
		// the white water's reactive weight
		material.fragmentNode = outputStruct( shaded, motionNode( 'water', reactive ) );
		const mesh = new THREE.Mesh( geometry, material );
		mesh.frustumCulled = false;
		mesh.castShadow = mesh.receiveShadow = false;
		mesh.matrixAutoUpdate = false;
		mesh.renderOrder = 10;
		mesh.name = 'breakerLips';
		return mesh;

	}

	// The debug view (`flags=breakerDebug`): each station (blue) and the roots (red) and backs (green)
	// of its crests, as small squares facing the camera.
	private debugPoints( table: Buffer ): THREE.Mesh {

		const NS = this.stations.count;
		const stations = storage( table.value, 'vec4', NS ).toReadOnly();
		const crest = storage( this.crest.value, 'vec4', NS * 6 ).toReadOnly();
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( [ - 1, - 1, 0, 1, - 1, 0, 1, 1, 0, - 1, 1, 0 ] ), 3 ) );
		geometry.setIndex( [ 0, 1, 2, 0, 2, 3 ] );
		const material = new THREE.MeshBasicNodeMaterial();
		material.depthTest = false;
		material.transparent = true;
		const colour = vec3( 0 ).toVar( 'breakerDebugColour' );
		material.vertexNode = Fn( () => {

			// per station five squares: the station, then each slot's root and back
			const i = instanceIndex.div( 5 ), part = instanceIndex.mod( 5 );
			const station = stations.element( i );
			const at = vec3( station.x, this.inputs.shoreWaves.waterAt.add( 0.3 ), station.y ).toVar();
			const show = float( 1 ).toVar();
			colour.assign( vec3( 0.1, 0.3, 1 ) );
			If( part.greaterThan( 0 ), () => {

				const slot = part.sub( 1 ).div( 2 ), which = part.sub( 1 ).mod( 2 );
				const k = i.mul( 6 ).add( slot.mul( 3 ) ).toVar();
				at.assign( crest.element( k.add( which ) ).xyz );
				show.assign( step( 0.5, crest.element( k.add( 2 ) ).w ) );
				colour.assign( mix( vec3( 1, 0.1, 0.1 ), vec3( 0.1, 1, 0.1 ), float( which ) ) );

			} );
			const view = cameraViewMatrix.mul( vec4( at, 1 ) ).toVar();
			const size = length( view.xyz ).mul( 0.004 ).mul( show );
			return cameraProjectionMatrix.mul( view.add( vec4( positionGeometry.xy.mul( size ), 0, 0 ) ) );

		} )();
		material.colorNode = varying( colour );
		const mesh = new THREE.Mesh( geometry, material );
		( mesh as unknown as { count: number } ).count = NS * 5;
		mesh.frustumCulled = false;
		mesh.renderOrder = 100;
		mesh.name = 'breakerDebug';
		return mesh;

	}

}

/** The breakers' crest pass on the frame graph, ahead of the water's pass, which draws what it
 * finds (the storage buffers it writes are ordered by the pass's declaration, as the local lights'
 * are; never culled). */
export function breakersPass<Frame extends { camera: THREE.Camera }>( g: FrameGraph<Frame>, breakers: () => Breakers | null ): void {

	g.addPass( 'breakers', 'compute', () => ( {
		label: 'breakers', size: { of: 'fixed', width: 1, height: 1 }, neverCull: true,
		when: () => ( breakers()?.stations.count ?? 0 ) > 0, whenLabel: 'breakers',
		compute: () => breakers()?.kernels ?? null,
		run: ( f, graph ) => breakers()?.update( graph.renderer, f.camera ),
	} ) );

}

