/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { mrt } from 'three/tsl';
import { TEMPORAL } from './Antialiasing.ts';
import { overlayMRT, sceneMRT } from './Motion.ts';
import { SS_SHADOW, contactShadowsOn, meadowShadowsOn, screenShadowView } from './MeadowShadows.ts';
import { gtaoOn, gtaoView } from './GTAO.ts';
import { highlight } from './Highlight.ts';
import { FrameGraph, type ResourceHandle } from './graph/FrameGraph.ts';
import { displacementField } from '../vegetation/Displacement.ts';
import { declareExtraPasses } from './ExtraPass.ts';
import { waveMapsPass } from '../ocean/WaveMaps.ts';
import { shoreSurfacePass } from '../ocean/ShoreWaves.ts';
import { localLightsPass } from '../lighting/LocalLights.ts';
import { swimmerShadowsPass } from '../lighting/SwimmerShadows.ts';
import { movingShadowsPass } from '../lighting/MovingShadows.ts';
import { shared } from '../shared.ts';
import type { PassBuilder, Pipeline, PipelineFrame } from './Pipeline.ts';

// The frame's passes on the frame graph, declared in order.
//
// What each pass does is in Pipeline.ts's header, with the rules. The pipeline's constructor
// declares them once its materials are built.

// what the water pass draws in a frame without water: nothing
const NO_WATER = new THREE.Scene();
const waterBefore = ( f: PipelineFrame ) => f.water?.prepare( f.sun );

// The blades read the displacement field in every pass that draws the meadow, and under the
// temporal modes the previous frame's for their previous position.
function readDisplacement( p: Pipeline, b: PassBuilder ): void {

	if ( ! p.displacement ) return;
	b.read( p.displacement.field );
	if ( p.displacement.previous ) b.read( p.displacement.previous );

}

// The frame's passes, in order. The water draws into the same target as the opaque scene,
// depth-tested against it, so each pixel keeps the opaque surface or the sea, whichever is nearer,
// and the anti-aliasing treats silhouettes against the sea like the rest of the image. Rain does
// not write depth, so surface focus and overlapping translucent streaks are preserved; its splashes
// compare the resolved depths themselves.
export function declarePasses( p: Pipeline ): void {

	const g = p.graph;
	// the shadow map of what moves first: ahead of every pass, it draws with the renderer as the
	// frame left it and the view's camera unjittered
	movingShadowsPass( g, p.renderer, p.movingShadows );
	// then the haze, ahead of the scene, whose sky dome reads its light volume (Sky.ts `fogDome`);
	// it reads the sun's maps, the clouds' shadow and the camera, never the scene's depth
	const hazeReads = p.air.passes( g );
	let skyConstants = p.skyConstants.output;
	const skyConstantsQuad = p.skyConstants.quad;
	g.addPass( 'skyConstants', 'quad', ( b ) => {

		skyConstants = b.write( skyConstants );
		return { label: 'sky constants', quad: skyConstantsQuad };

	} );
	p.displacement = displacementField ? displacementField.declare( g ) : null;
	declareExtraPasses( g, p.extraPasses );
	shoreSurfacePass( g, () => p.shoreWaves );
	waveMapsPass( g, () => p.waveMaps );
	swimmerShadowsPass( g, p.renderer, () => shared.swimmerShadows, () => p.waveMaps );
	localLightsPass( g );
	// the sea's mirror, drawn with the scene's materials, which read the haze and the displacement
	// field
	const mirror = p.seaMirror.passes( g, ( b ) => {

		for ( const h of hazeReads ) b.read( h );
		readDisplacement( p, b );

	} );
	const readMirror = ( b: PassBuilder ) => {

		for ( const h of [ mirror.colour, mirror.sky, mirror.distance ] ) b.readOptional( h );

	};
	let { sceneColor, sceneDepth, linearDepth, opaqueColor, surfaceDepth, velocity, meterLight } = p.resources;
	let opaqueVelocity = p.resources.opaqueVelocity;
	if ( TEMPORAL ) [ sceneColor, surfaceDepth, velocity, opaqueColor, meterLight, linearDepth, opaqueVelocity ] = declareTemporalScene( p, hazeReads, readMirror );
	else {

		const before = declareScreenShade( p );
		sceneDepth = before.sceneDepth;
		g.addPass( 'opaque', 'scene', ( b ) => {

			before.reads( b );
			for ( const h of hazeReads ) b.read( h );
			readDisplacement( p, b );
			sceneColor = b.write( sceneColor, { clear: true } );
			meterLight = b.write( meterLight, { clear: true } );
			sceneDepth = b.depth( sceneDepth, { write: true, clear: ! before.drawn } );
			return { label: 'opaque scene', mrt: sceneMRT, scene: ( f ) => f.scene, camera: ( f ) => f.camera, before: before.run };

		} );
		// linear depth, and a copy of the opaque colour for the water (a pass cannot sample the
		// target it draws into)
		g.addPass( 'depthResolve', 'quad', ( b ) => {

			b.read( sceneDepth, 'samples' );
			linearDepth = b.write( linearDepth );
			return { label: 'depth & copy resolves', quad: p.depthQuad };

		} );
		const copyQuad = p.copyQuad!;
		g.addPass( 'opaqueCopy', 'quad', ( b ) => {

			b.read( sceneColor );
			opaqueColor = b.write( opaqueColor );
			return { label: 'depth & copy resolves', quad: copyQuad };

		} );
		g.addPass( 'water', 'scene', ( b ) => {

			b.read( opaqueColor );
			b.read( linearDepth );
				readMirror( b );
			sceneColor = b.write( sceneColor );
			meterLight = b.write( meterLight );
			sceneDepth = b.depth( sceneDepth, { write: true } );
			return {
				label: 'water', mrt: sceneMRT, before: waterBefore,
				scene: ( f ) => f.water ? f.waterScene : NO_WATER, camera: ( f ) => f.camera,
			};

		} );
		g.addPass( 'surfaceResolve', 'quad', ( b ) => {

			b.read( sceneDepth, 'samples' );
			surfaceDepth = b.write( surfaceDepth );
			return { label: 'depth & copy resolves', quad: p.surfaceQuad };

		} );
		// (the last pass into the scene target: never read after it)
		g.addPass( 'rain', 'scene', ( b ) => {

			b.read( linearDepth );
			b.read( surfaceDepth );
			sceneColor = b.write( sceneColor );
			meterLight = b.write( meterLight, { blend: 'keep' } );
			b.depth( sceneDepth, { write: false } );
			return {
				label: 'rain draw', mrt: overlayMRT, when: ( f ) => f.rainScene !== undefined, whenLabel: 'rainVisible',
				scene: ( f ) => f.rainScene!, camera: ( f ) => f.camera,
			};

		} );

	}
	let { hdr, sharp, display, easu, canvas, veilReactive } = p.resources;
	let constants = p.constants.output;
	const constantsQuad = p.constants.quad;
	g.addPass( 'postConstants', 'quad', ( b ) => {

		b.read( surfaceDepth );
		b.read( skyConstants );
		constants = b.write( constants );
		return { label: 'post constants (flare visibility, rods\' scale)', quad: constantsQuad };

	} );
	// the rain, the scene's last writer, may be skipped; the opaque scene's depth tells the land
	// from the sea for the haze's light over the land
	const compositeReads = ( b: PassBuilder ) => {

		b.readOptional( sceneColor );
		b.read( surfaceDepth );
		b.read( linearDepth );
		for ( const h of hazeReads ) b.read( h );
		b.read( constants );

	};
	const metering = p.metering;
	const { exposureStatePrev } = p.resources;
	if ( hdr ) metering.clearPass( g );
	const compositeQuad = p.compositeQuad;
	if ( hdr && compositeQuad ) g.addPass( 'composite', 'quad', ( b ) => {

		compositeReads( b );
		hdr = b.write( hdr! );
		// (the attachments in this order: the struct's; the MRT only declares both to the graph,
		// unblended, as the resolve's does)
		if ( veilReactive ) veilReactive = b.write( veilReactive );
		return { label: 'composite (air, fog, veil)', quad: compositeQuad, mrt: veilReactive ? mrt( {} ) : null };

	} );
	// after the composite and before the bloom, which reads this frame's exposure
	if ( hdr ) metering.histogramPass( g, hdr, meterLight, surfaceDepth );
	const exposureState = metering.meterPass( g, p.resources.exposureState, exposureStatePrev );
	g.copyToPersistent( exposureState, exposureStatePrev );
	const readExposure = ( b: PassBuilder ) => b.read( exposureState );
	// The temporal resolve on hdr, whose image the passes below read in place of hdr. While the
	// rest's sequence runs that is the held copy of FSR 3's last running frame.
	const fsr3 = p.fsr3 ? p.fsr3.declare( g as unknown as FrameGraph<unknown>, { hdr: hdr!, surfaceDepth, velocity: velocity!, opaqueVelocity, linearDepth, veilReactive, sceneColor, opaqueColor, exposure: exposureState } ) : null;
	const groundTruth = p.groundTruth ? p.groundTruth.declare( hdr! ) : null;
	const readHdr = ( b: PassBuilder ) => {

		if ( fsr3 ) {

			b.readOptional( fsr3.output );
			b.readOptional( fsr3.held );

		} else b.read( groundTruth ?? hdr! );

	};
	const bloomResult = p.bloom.passes( g, 'bloom', ( b ) => {

		if ( hdr ) readHdr( b );
		else b.readOptional( sceneColor );
		readExposure( b );

	}, ( b ) => b.read( surfaceDepth ), ( b ) => b.read( constants ) );
	// without the composite pass the composite is evaluated here, inline
	const sharpQuad = p.sharpQuad;
	g.addPass( 'sharp', 'quad', ( b ) => {

		if ( hdr ) readHdr( b );
		else compositeReads( b );
		// (FSR's RCAS in this pass works on exposed colour)
		if ( p.fsr3 ) readExposure( b );
		b.readOptional( bloomResult );
		sharp = b.write( sharp );
		return { label: hdr ? 'sharp (composite + blooms)' : 'composite (air, fog, veil)', quad: sharpQuad };

	} );
	const readLens = p.lens.passes( p, ( b ) => b.read( sharp ), surfaceDepth, velocity );
	const toneGrid = p.localTone ? p.localTone.passes( g, ( b ) => {

		b.read( sharp );
		readExposure( b );

	} ) : null;
	const displayQuad = p.displayQuad;
	g.addPass( 'display', 'quad', ( b ) => {

		b.read( sharp );
		readLens( b );
		if ( toneGrid ) b.read( toneGrid );
		readExposure( b );
		display = b.write( display );
		return { label: 'grade', quad: displayQuad };

	} );
	g.addPass( 'output', 'chain', ( b ) => {

		b.read( display );
		canvas = b.write( canvas );
		return { label: 'output', when: () => ! p.upscaling, whenLabel: '!upscaling', pipeline: p.output! };

	} );
	const fsr = p.fsr, upscaledOutput = p.upscaledOutput, upscaledOutputThree = p.upscaledOutputThree;
	if ( easu && fsr && upscaledOutput ) {

		g.addPass( 'easu', 'quad', ( b ) => {

			b.read( display );
			easu = b.write( easu! );
			return { label: 'output & FSR', when: () => p.upscaling, whenLabel: 'upscaling', quad: fsr.quad };

		} );
		g.addPass( 'upscaledOutput', 'chain', ( b ) => {

			b.readOptional( easu! );
			canvas = b.write( canvas );
			return { label: 'output & FSR', when: () => p.upscaling, whenLabel: 'upscaling', pipeline: upscaledOutput };

		} );

	} else if ( upscaledOutputThree ) {

		// three's FSR1Node: its passes run inside the chain, at the canvas's size
		g.addPass( 'upscaledOutputThree', 'chain', ( b ) => {

			b.read( display );
			canvas = b.write( canvas );
			return { label: 'output & FSR', when: () => p.upscaling, whenLabel: 'upscaling', pipeline: upscaledOutputThree };

		} );

	}
	highlight.declare( g, canvas, surfaceDepth );

}

// What the opaque scene's receivers load, declared before it in every anti-aliasing mode (under the
// temporal modes inside the jittered span). `drawn`: the opaque pass loads the depth they drew;
// `reads` and `run`: the opaque pass's own.
function declareScreenShade( p: Pipeline ): { sceneDepth: ResourceHandle; drawn: boolean; reads( b: PassBuilder ): void; run: ( () => void ) | undefined } {

	const g = p.graph;
	let { sceneDepth, meadowCoverage, meadowDepth, meadowShadows: shade } = p.resources;
	let { gtaoOpaque, gtaoOpaqueDepth, gtaoDepth, gtaoRaw, gtaoBlur, gtao } = p.resources;
	const depthQuad = p.meadowDepthQuad, shadeQuad = p.meadowShadowQuad;
	// (the vegetation's depth runs whatever the running page chooses, as the opaque pass loads it)
	const ssOn = contactShadowsOn;
	if ( meadowCoverage && meadowDepth && shade && depthQuad && shadeQuad ) {

		g.addPass( 'meadowDepth', 'scene', ( b ) => {

			readDisplacement( p, b );
			meadowCoverage = b.write( meadowCoverage!, { clear: true } );
			sceneDepth = b.depth( sceneDepth, { write: true, clear: true } );
			return { label: 'vegetation depth', jittered: TEMPORAL, scene: ( f ) => f.prepassScene!, camera: ( f ) => f.camera };

		} );
		if ( gtaoOpaque && gtaoOpaqueDepth ) g.addPass( 'opaqueDepth', 'scene', ( b ) => {

			gtaoOpaque = b.write( gtaoOpaque!, { clear: true } );
			gtaoOpaqueDepth = b.depth( gtaoOpaqueDepth!, { write: true, clear: true } );
			return { label: 'opaque depth', jittered: TEMPORAL, when: () => gtaoOn() || ssOn(), whenLabel: 'gtao|ssShadow', scene: ( f ) => f.opaquePrepassScene!, camera: ( f ) => f.camera };

		} );
		g.addPass( 'meadowDepthResolve', 'quad', ( b ) => {

			b.read( sceneDepth, 'samples' );
			if ( SS_SHADOW && gtaoOpaque ) b.readOptional( gtaoOpaque );
			meadowDepth = b.write( meadowDepth! );
			return { label: 'meadow shadows', jittered: TEMPORAL, when: meadowShadowsOn, whenLabel: 'meadowShadows', quad: depthQuad };

		} );
		g.addPass( 'meadowShadows', 'quad', ( b ) => {

			b.readOptional( meadowDepth! );
			shade = b.write( shade! );
			return { label: 'meadow shadows', jittered: TEMPORAL, when: meadowShadowsOn, whenLabel: 'meadowShadows', quad: shadeQuad };

		} );

	}
	const quads = p.gtaoQuads;
	if ( meadowCoverage && gtaoOpaque && gtaoDepth && gtaoRaw && gtaoBlur && gtao && quads ) {

		g.addPass( 'gtaoDepth', 'quad', ( b ) => {

			b.readOptional( sceneDepth, 'samples' );
			b.readOptional( gtaoOpaque! );
			gtaoDepth = b.write( gtaoDepth! );
			return { label: 'gtao', jittered: TEMPORAL, when: gtaoOn, whenLabel: 'gtao', quad: quads.depth };

		} );
		g.addPass( 'gtao', 'quad', ( b ) => {

			b.readOptional( gtaoDepth! );
			gtaoRaw = b.write( gtaoRaw! );
			return { label: 'gtao', jittered: TEMPORAL, when: gtaoOn, whenLabel: 'gtao', quad: quads.slices };

		} );
		// the view z is for the blur's edges' planes
		g.addPass( 'gtaoBlurX', 'quad', ( b ) => {

			b.readOptional( gtaoRaw! );
			b.readOptional( gtaoDepth! );
			gtaoBlur = b.write( gtaoBlur! );
			return { label: 'gtao', jittered: TEMPORAL, when: gtaoOn, whenLabel: 'gtao', quad: quads.blurX };

		} );
		g.addPass( 'gtaoBlurY', 'quad', ( b ) => {

			b.readOptional( gtaoBlur! );
			b.readOptional( gtaoDepth! );
			gtao = b.write( gtao! );
			return { label: 'gtao', jittered: TEMPORAL, when: gtaoOn, whenLabel: 'gtao', quad: quads.blurY };

		} );
	}
	// the receivers read the occlusion and the whole scene's shadows in the opaque pass alone
	if ( gtao || SS_SHADOW ) {

		const end = g.hooks.onPassEnd;
		g.hooks.onPassEnd = ( pass, f ) => {

			if ( pass.name === 'opaque' ) gtaoView.on.value = screenShadowView.on.value = 0;
			end?.( pass, f );

		};

	}
	const occlusion = gtao;
	const reads = ( b: PassBuilder ) => {

		if ( shade ) b.readOptional( shade );
		if ( meadowDepth && ! SS_SHADOW ) b.readOptional( meadowDepth );
		if ( occlusion ) b.readOptional( occlusion );

	};
	const run = occlusion || SS_SHADOW ? () => {

		gtaoView.on.value = gtaoOn() ? 1 : 0;
		screenShadowView.on.value = ssOn() ? 1 : 0;

	} : undefined;
	return { sceneDepth, drawn: shade !== null, reads, run };

}

// The scene half under the temporal modes: one sample, jittered (the passes from the opaque scene
// to the overlay are the graph's jittered span), the motion vectors written beside the colour
// (Motion.ts). Returns the scene colour's, the nearest surface's, the velocity's, the opaque
// copy's, the metering illuminance's, the opaque depth's and the velocity copy's last versions.
function declareTemporalScene( p: Pipeline, hazeReads: ResourceHandle[], readMirror: ( b: PassBuilder ) => void ): [ ResourceHandle, ResourceHandle, ResourceHandle, ResourceHandle, ResourceHandle, ResourceHandle, ResourceHandle | null ] {

	const g = p.graph;
	let { sceneColor, sceneDepth, linearDepth, opaqueColor, surfaceDepth, meterLight, opaqueVelocity } = p.resources;
	let velocity = p.resources.velocity!;
	const before = declareScreenShade( p );
	sceneDepth = before.sceneDepth;
	g.addPass( 'opaque', 'scene', ( b ) => {

		// (the sky dome reads the haze's light volume)
		for ( const h of hazeReads ) b.read( h );
		readDisplacement( p, b );
		sceneColor = b.write( sceneColor, { clear: true } );
		velocity = b.write( velocity, { clear: true } );
		meterLight = b.write( meterLight, { clear: true } );
		before.reads( b );
		sceneDepth = b.depth( sceneDepth, { write: true, clear: ! before.drawn } );
		return { label: 'opaque scene', mrt: sceneMRT, jittered: true, scene: ( f ) => f.scene, camera: ( f ) => f.camera, before: before.run };

	} );
	g.addPass( 'depthResolve', 'quad', ( b ) => {

		b.read( sceneDepth, 'samples' );
		linearDepth = b.write( linearDepth );
		return { label: 'depth & copy resolves', jittered: true, quad: p.depthQuad };

	} );
	// single-sampled, the opaque colour is copied as a texture (no draw: it replaces every texel)
	const from = g.texture( sceneColor ), to = g.texture( opaqueColor );
	g.addPass( 'opaqueCopy', 'callback', ( b ) => {

		b.read( sceneColor );
		opaqueColor = b.write( opaqueColor, { clear: true } );
		return { label: 'depth & copy resolves', jittered: true, copy: true, run: () => p.renderer.copyTextureToTexture( from, to ) };

	} );
	if ( opaqueVelocity ) {

		const vFrom = g.texture( velocity ), vTo = g.texture( opaqueVelocity );
		g.addPass( 'velocityCopy', 'callback', ( b ) => {

			b.read( velocity );
			opaqueVelocity = b.write( opaqueVelocity!, { clear: true } );
			return { label: 'depth & copy resolves', jittered: true, copy: true, run: () => p.renderer.copyTextureToTexture( vFrom, vTo ) };

		} );

	}
	g.addPass( 'water', 'scene', ( b ) => {

		b.read( opaqueColor );
		b.read( linearDepth );
		readMirror( b );
		sceneColor = b.write( sceneColor );
		velocity = b.write( velocity );
		meterLight = b.write( meterLight );
		sceneDepth = b.depth( sceneDepth, { write: true } );
		return {
			label: 'water', mrt: sceneMRT, jittered: true, before: waterBefore,
			scene: ( f ) => f.water ? f.waterScene : NO_WATER, camera: ( f ) => f.camera,
		};

	} );
	g.addPass( 'surfaceResolve', 'quad', ( b ) => {

		b.read( sceneDepth, 'samples' );
		surfaceDepth = b.write( surfaceDepth );
		return { label: 'depth & copy resolves', jittered: true, quad: p.surfaceQuad };

	} );
	// One scene draws both, sorted by renderOrder: the spray (20) over the rain, where aa=off draws
	// the spray in the water's pass and the rain over it, so where both show the image differs a
	// little.
	g.addPass( 'overlay', 'scene', ( b ) => {

		b.read( linearDepth );
		b.read( surfaceDepth );
		sceneColor = b.write( sceneColor, { blend: 'material' } );
		velocity = b.write( velocity, { blend: 'keep-max' } );
		meterLight = b.write( meterLight, { blend: 'keep' } );
		b.depth( sceneDepth, { write: false } );
		return {
			label: 'overlay', mrt: overlayMRT, jittered: true, when: ( f ) => f.overlay === true && f.rainScene !== undefined, whenLabel: 'rain || spray',
			scene: ( f ) => f.rainScene!, camera: ( f ) => f.camera,
		};

	} );
	return [ sceneColor, surfaceDepth, velocity, opaqueColor, meterLight, linearDepth, opaqueVelocity ];

}
