import * as THREE from 'three/webgpu';
import { Fn, texture, textureLoad, ivec2, screenCoordinate, uniform, select, vec4 } from 'three/tsl';
import type { TemporalSettings } from '../Quality.ts';
import { jitter } from './Jitter.ts';
import { motionState, setGlintReactive } from './Motion.ts';
import { TemporalRest, restEpoch, restKey, type TemporalFrame } from './TemporalRest.ts';
import { sceneEvents } from './SceneEvents.ts';
import type { FrameGraph, ResourceHandle, SizeClass } from './graph/FrameGraph.ts';

// The ground truth the temporal modes are measured against: a box filter over many jittered frames.
//
// The ground truth (Antialiasing.ts: aa=gt, debug builds) stands where FSR 3 stands under the other
// temporal modes (Pipeline.ts): on the composite's HDR image (`hdr`, scene radiance, pre-exposed),
// before the bloom and the grade, which run on its image. The page renders at the canvas's
// resolution (nothing to upscale), so each pixel's jittered samples are the samples of a box
// filter over that pixel.
//
// At rest (TemporalRest.ts: after `restSettle` frames, `gtJitters` frames from Halton index 1,
// centred on the sequence's mean: Jitter.ts) the image is the running mean of the sequence's frames
// with exact weights, frame i (0-based) taken at 1 / ( i + 1 ), so the sequence's last frame holds
// their average; from then on the image holds while the rest lasts. Outside the rest it is this
// frame's jittered image as it is: the ground truth of a moving scene is a clip of rests (the clip
// tools step it, kit/parity/capture-clip.mjs). The mean is kept in half float, as `hdr` is; a new
// pre-exposure bumps the rest's epoch (PreExposure.ts), so a rest never mixes two.

const RENDER: SizeClass = { of: 'render' };

export class GroundTruth {

	readonly settings: TemporalSettings;
	/** The rest convergence. */
	readonly rest = new TemporalRest();
	// the running mean's weight for this frame's image: 1 outside the rest, 1 / ( i + 1 ) at the
	// rest's frame i, 0 while the rest holds
	private readonly weight = uniform( 1 );
	private readonly graph: FrameGraph<unknown>;
	// the image the post chain reads, and its copy kept for the next frame
	private readonly image: ResourceHandle;
	private readonly previous: ResourceHandle;
	private readonly quad: THREE.QuadMesh;
	private readonly key: number[] = [];

	/** `hdr`: the composite's image it averages (Pipeline.ts). */
	constructor( graph: FrameGraph<unknown>, hdr: ResourceHandle, settings: TemporalSettings ) {

		this.settings = settings;
		const g = this.graph = graph;
		const desc = { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } as const;
		this.image = g.color( 'gtImage', desc );
		this.previous = g.color( 'gtPrevious', desc, true );
		g.renderTarget( [ this.image ] );
		const tHdr = texture( g.texture( hdr ) ), tPrevious = texture( g.texture( this.previous ) );
		const w = this.weight;
		const material = new THREE.NodeMaterial();
		material.name = 'GroundTruth';
		material.fragmentNode = Fn( () => {

			const p = ivec2( screenCoordinate.xy ).toVar();
			const now = ( textureLoad( tHdr, p ) as unknown as THREE.Node<'vec4'> ).rgb.toVar();
			const was = ( textureLoad( tPrevious, p ) as unknown as THREE.Node<'vec4'> ).rgb.toVar();
			// (at a weight of 1 this frame's alone: the history may hold anything, after a resize)
			return vec4( select( w.greaterThanEqual( 1 ), now, was.add( now.sub( was ).mul( w ) ) ), 1 );

		} )() as unknown as THREE.Node<'vec4'>;
		this.quad = new THREE.QuadMesh( material );
		this.quad.name = 'GroundTruth';

	}

	/** A texture node the post chain reads the image through (at `uvNode`). */
	source( uvNode?: THREE.Node<'vec2'> ): THREE.TextureNode {

		return texture( this.graph.texture( this.image ), uvNode );

	}

	/** Declares the accumulation after the composite: the running mean of `hdr` into `gtImage`, kept
	 * for the next frame in `gtPrevious`; returns the image the post chain reads. */
	declare( hdr: ResourceHandle ): ResourceHandle {

		const g = this.graph;
		const previous = this.previous, quad = this.quad;
		let image = this.image;
		g.addPass( 'groundTruth', 'quad', ( b ) => {

			b.read( hdr );
			b.read( previous );
			image = b.write( image );
			return { label: 'ground truth', quad };

		} );
		g.copyToPersistent( image, previous );
		return image;

	}

	/** Before the frame's jitter is chosen (the camera unjittered): the rest test, which sets the
	 * jitter's rest index, and the running mean's weight. */
	beginFrame( camera: THREE.Camera, renderWidth: number, renderHeight: number, outputWidth: number, outputHeight: number, time: number, frame: TemporalFrame = {} ): void {

		const S = this.settings;
		const rest = this.rest;
		rest.settle = Math.max( 0, Math.round( S.restSettle ) );
		rest.sequence = Math.max( 0, Math.round( S.gtJitters ) );
		rest.observe( restKey( this.key, camera, renderWidth, renderHeight, outputWidth, outputHeight, time, [ rest.sequence, ...( frame.signature ?? [] ) ] ), frame.stable !== false );
		// (while converged the jitter stays at the sequence's last index)
		jitter.restIndex = rest.index !== null ? rest.index + 1 : rest.converged ? rest.sequence : null;
		jitter.restLength = rest.sequence;
		this.weight.value = rest.index !== null ? 1 / ( rest.index + 1 ) : rest.converged ? 0 : 1;
		setGlintReactive( S.glintReactive );

	}

	/** Whether the image shown is the rest's. */
	get converged(): boolean {

		return this.rest.converged;

	}

	/** Restarts the rest (the next frame is the first at rest). */
	restartRest(): void {

		this.rest.restart();

	}

	/** The graph's warm-up compiles the pass: nothing more. */
	warm(): Promise<void> {

		return Promise.resolve();

	}

	/** The diagnostics' `taa` block. */
	diagnostics(): Record<string, unknown> {

		return {
			mode: 'gt',
			converged: this.rest.converged,
			restFrames: this.rest.frames,
			restTarget: this.rest.target,
			restIndex: this.rest.index,
			restEpoch: restEpoch.value,
			restReason: restEpoch.reason,
			lastEvent: sceneEvents.last,
			jitterIndex: jitter.k + 1,
			jitterLength: jitter.restIndex !== null ? this.rest.sequence : jitter.length,
			cuts: motionState.historyResets,
		};

	}

}
