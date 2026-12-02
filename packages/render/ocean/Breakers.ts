/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Fn, If, Loop, float, int, uint, vec3, vec4, instancedArray, instanceIndex, storage, texture, uniform, varying,
	varyingProperty, attribute, abs, dot, floor, length, max, mix, normalize, select, smoothstep, sqrt, step,
	positionGeometry, cameraProjectionMatrix, cameraViewMatrix,
} from 'three/tsl';
import { breaking, phaseAt, profile, waveAmplitude, type SurfClock } from './Surf.ts';
import { SURF_REACH, type ShoreWaves } from './ShoreWaves.ts';
import { breakerStations, type BreakerStations } from './BreakerStations.ts';
import { waveDamping } from './WaveDamping.ts';
import type { OceanFFT } from './OceanFFT.ts';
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
// lie every 0.6 m along every beach (BreakerStations.ts). Each frame a compute pass on the frame
// graph (`breakersPass`) walks every station's transect out to sea and finds the crests of the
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
// of the clock ago (`previous`), from which the lip takes its motion vectors.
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
// it out (it is not in the opaque scene).

/** The crest pass's transect: `step` (m) between samples of the phase, `samples` their count; it
 * reaches past SURF_REACH, where the surf has faded out. `track` the least breaking b, the least
 * share of the surf and the least depth (m) at which a crest is followed (tidewater's). */
const TRANSECT = { step: 2, samples: Math.ceil( SURF_REACH / 2 ) + 2 } as const;
const TRACK = { b: - 0.6, env: 0.3, depth: 0.12 } as const;
/** The lip: `vertices` across each strip (two on the back of the crest, the rest along the curtain),
 * `bore` the breaking b from which a crest no longer throws one (tidewater's). */
export const LIP = { vertices: 20, bore: 1.25 } as const;
// the temporal modes' step of the clock is not taken over a longer pause than this (s), as the water's
const MAX_MOTION_STEP = 0.25;

export interface BreakersInputs {
	fft: OceanFFT;
	shared: Shared;
	shoreWaves: ShoreWaves;
	shore: THREE.Texture | THREE.TextureNode;
	seabedHeight: THREE.Texture | THREE.TextureNode;
}

export class Breakers {

	readonly stations: BreakerStations;
	/** Per station and slot ( the wave's parity ), three vec4: ( root xyz, b ), ( back of the crest
	 * xyz, H ), ( the swell's direction xz, the trough's height, the wave's number mod 1024 + 1, 0 for
	 * none ). `previous`: the same a step of the clock ago (the temporal modes; else `crest`). */
	readonly crest: Buffer;
	readonly previous: Buffer;
	/** The camera position: compute kernels have no camera of their own. */
	readonly eye = uniform( new THREE.Vector3() );
	/** The debug view's points (`flags=breakerDebug`), or null. */
	readonly debug: THREE.Mesh | null = null;
	/** The thrown lips, drawn with the water (see the note at the top), or null without a beach. */
	readonly lips: THREE.Mesh | null = null;
	readonly kernels: THREE.ComputeNode[];

	private readonly inputs: BreakersInputs;
	private readonly step = uniform( 0 );
	private readonly clock = { frame: - 1, time: 0 };

	constructor( inputs: BreakersInputs ) {

		this.inputs = inputs;
		const { shoreWaves } = inputs;
		this.stations = shoreWaves.coast ? breakerStations( shoreWaves.shoreField, shoreWaves.coast ) : { data: new Float32Array( 0 ), count: 0, runs: [], spacing: 0.6, length: 0 };
		const NS = Math.max( this.stations.count, 1 );
		const table = instancedArray( this.stations.count ? this.stations.data : new Float32Array( 4 ), 'vec4' ).setName( 'breakerStations' );
		this.crest = instancedArray( NS * 6, 'vec4' ).setName( 'breakerCrest' );
		this.previous = TEMPORAL ? instancedArray( NS * 6, 'vec4' ).setName( 'breakerCrestPrevious' ) : this.crest;
		this.kernels = [ this.crestKernel( table, this.crest, false ) ];
		if ( TEMPORAL ) this.kernels.push( this.crestKernel( table, this.previous, true ) );
		if ( debugFlags.breakerDebug === true && this.stations.count ) this.debug = this.debugPoints( table );
		if ( this.stations.runs.length ) this.lips = this.lipMesh();

	}

	/** Registers the crest pass's kernels (and the debug view) for the frame graph's warm-up: the
	 * breakers are made with the water, after the warm-up has started. */
	registerLatent( graph: SceneLatents ): Promise<void> {

		return graph.latent( 'water', [ this.lips, this.debug ].filter( ( m ) => m !== null ), this.kernels );

	}

	/** Runs the crest pass (`breakersPass`). */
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
		this.eye.value.setFromMatrixPosition( camera.matrixWorld );
		renderer.compute( this.kernels );

	}

	// The swell's phase and what it is read with at a world xz p (ShoreWaves.ts `surfAt`): the surf
	// field's texel, the nearest shore point q, the shore's distance and the phase s.
	private phase( p: V2, clock: SurfClock ) {

		const { shoreWaves } = this.inputs;
		const uv = shoreWaves.toUV( p );
		const field = shoreWaves.surf.sample( uv ).level( float( 0 ) ).toVar();
		const boundary = shoreWaves.boundary.sample( uv ).level( float( 0 ) );
		const sd = shoreWaves.distanceAt( p ).toVar();
		const q = p.sub( boundary.ba.div( max( length( boundary.ba ), 1e-5 ) ).mul( sd ) ).toVar();
		const { s } = phaseAt( field.x, q, clock );
		return { field, sd, q, s };

	}

	// The cascades' displacement at an undisplaced xz, weighted as the water's vertices weight it
	// (Water.ts), and a step of the clock ago when `back`.
	private waves( p: V2, back: boolean ): V3 {

		const { fft, shared, shore, seabedHeight, shoreWaves } = this.inputs;
		const weights = waveDamping( { fft, shared, shore, seabedHeight, shoreWaves }, p ).weights.toVar();
		const far = length( p.sub( this.eye.xz ) );
		const fine = float( 1 ).sub( smoothstep( 60, 140, far ) );
		const ws = [ weights.x, weights.y, weights.z, weights.w.mul( fine ) ];
		let sum: V3 = vec3( 0 );
		for ( let c = 0; c < 4; c ++ ) {

			let d: V3 = texture( fft.displacement, p.div( fft.sizes[ c ] ) ).depth( int( c ) ).level( float( 0 ) ).xyz;
			if ( back ) {

				const v = texture( fft.velocity, p.div( fft.sizes[ c ] ) ).depth( int( c ) ).level( float( 0 ) ).xyz;
				d = d.sub( vec3( v.x.mul( fft.chop ), v.z, v.y.mul( fft.chop ) ).mul( this.step ) );

			}
			sum = sum.add( d.mul( ws[ c ] ) );

		}
		return sum.mul( float( 1 ).sub( smoothstep( 600, 1500, far ) ) );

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
						// two secant steps on the exact phase
						const lo = dist.sub( spacing ).toVar(), hi = dist.toVar(), sLo = sPrev.toVar(), sHi = s.toVar();
						const x = lo.add( m.sub( sLo ).div( max( sHi.sub( sLo ), 1e-5 ) ).mul( spacing ) ).toVar();
						for ( let it = 0; it < 2; it ++ ) {

							const sx = this.phase( o.add( n.mul( x ) ), clock ).s.toVar();
							If( sx.lessThan( m ), () => {

								lo.assign( x ); sLo.assign( sx );

							} ).Else( () => {

								hi.assign( x ); sHi.assign( sx );

							} );
							x.assign( lo.add( m.sub( sLo ).div( max( sHi.sub( sLo ), 1e-5 ) ).mul( hi.sub( lo ) ) ) );

						}
						this.processCrest( out, i, o.add( n.mul( x ) ), m, clock, back );

					} );
					sPrev.assign( s );

				} );

			} );

		} )().compute( Math.max( NS, 1 ), [ 64 ] ).setName( back ? 'Breakers.CrestPrevious' : 'Breakers.Crest' );

	}

	// One crest of wave m at the point pc (station i): the lip's frame, in the slot of the wave's parity.
	private processCrest( out: Buffer, i: THREE.Node<'uint'>, pc: V2, m: F, clock: SurfClock, back: boolean ): void {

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
		If( P.b.greaterThan( TRACK.b ).and( env.greaterThan( TRACK.env ) ).and( d.greaterThan( TRACK.depth ) ), () => {

			const lam = sqrt( d.clamp( 0.3, 25 ).mul( 9.81 ) ).mul( clock.period ).toVar();
			const s0 = profile( float( 0 ), lam, P ).toVar();
			const s1 = profile( float( 0.4 ).div( lam ), lam, P ).toVar();
			const fd = this.waves( pc, back ).toVar();
			const d3 = vec3( dir.x, 0, dir.y );
			const rest = vec3( pc.x, shoreWaves.waterAt, pc.y ).add( fd );
			const root = rest.add( d3.mul( s0.x.mul( env ) ) ).add( vec3( 0, s0.y.mul( env ), 0 ) );
			const backOf = rest.add( d3.mul( s1.x.mul( env ).sub( 0.4 ) ) ).add( vec3( 0, s1.y.mul( env ), 0 ) );
			const trough = shoreWaves.waterAt.add( P.ytB.mul( env ) ).add( fd.y );
			// the slot by the wave's parity (neighbouring stations agree on it), its number mod 1024, + 1
			const slot = uint( m.sub( floor( m.mul( 0.5 ) ).mul( 2 ) ) );
			const id = m.sub( floor( m.div( 1024 ) ).mul( 1024 ) ).add( 1 );
			const k = i.mul( 6 ).add( slot.mul( 3 ) ).toVar();
			out.element( k ).assign( vec4( root, P.b ) );
			out.element( k.add( 1 ) ).assign( vec4( backOf, P.H.mul( env ) ) );
			out.element( k.add( 2 ) ).assign( vec4( dir, trough, id ) );

		} );

	}

	// The thrown lips (tidewater's lip sheet; see the note at the top), shaded flat for now.
	private lipMesh(): THREE.Mesh {

		const NS = this.stations.count, NV = LIP.vertices;
		// per vertex: ( this end's station, the other end's, the slot, v: the place across the strip,
		// - 1 and - 0.45 on the back of the crest, 0 to 1 along the curtain )
		const sheet: number[] = [], index: number[] = [];
		for ( const [ first, count ] of this.stations.runs ) for ( let seg = first; seg < first + count - 1; seg ++ ) {

			for ( let slot = 0; slot < 2; slot ++ ) {

				const v0 = sheet.length / 4;
				for ( let side = 0; side < 2; side ++ ) for ( let k = 0; k < NV; k ++ ) {

					const v = k === 0 ? - 1 : k === 1 ? - 0.45 : ( k - 2 ) / ( NV - 3 );
					sheet.push( seg + side, seg + 1 - side, slot, v );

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
		const spacing = this.stations.spacing;
		material.positionNode = Fn( () => {

			const id = attribute( 'sheet', 'vec4' );
			const v = id.w;
			const e = uint( id.x ).mul( 6 ).add( uint( id.z ).mul( 3 ) ).toVar();
			const eo = uint( id.y ).mul( 6 ).add( uint( id.z ).mul( 3 ) ).toVar();
			const c0 = crest.element( e ).toVar(), c1 = crest.element( e.add( 1 ) ).toVar(), c2 = crest.element( e.add( 2 ) ).toVar();
			const mOther = crest.element( eo.add( 2 ) ).w, bOther = crest.element( eo ).w;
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
			// the curtain's upper side
			const slope = Yi.mul( 2 ).mul( xl ).div( Xi.mul( Xi ) );
			vNormal.assign( normalize( vec3( 0, 1, 0 ).add( d3.mul( slope ) ) ) );
			vLip.assign( vec4( v, b, id.x.mul( spacing ), Xi.mul( q ).add( Yi.mul( q ).mul( q ) ) ) );
			// the cap fades in over the crest; the whole lip fades in as it is thrown and out once it has
			// landed (the splash and the roller take over)
			vFade.assign( smoothstep( - 1, - 0.1, v ).mul( smoothstep( 0.02, 0.12, q ) ).mul( float( 1 ).sub( smoothstep( 1, 1.2, b ) ) ) );
			const gone = vec3( 0, - 1e5, 0 ).toVar();
			return select( valid, placed, gone );

		} )();
		const { shared } = this.inputs;
		const shaded = Fn( () => {

			// (flat: a diffuse sheet under the sun and the sky, to see the lip's shape)
			const N = normalize( vNormal );
			const light = shared.sunColor.mul( max( dot( N, shared.sunDir ), 0 ) ).add( shared.skyIrradianceSource ).mul( 0.5 / Math.PI );
			const alpha = vFade.toVar();
			return vec4( light.mul( alpha ), alpha );

		} )();
		// the scene target's outputs (Motion.ts): it moves as the camera does, for now
		material.fragmentNode = outputStruct( shaded, motionNode( 'water' ) );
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

