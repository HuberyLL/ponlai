/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Fn, If, texture, textureLoad, uv, screenCoordinate, ivec2, vec2, vec3, vec4, float, mix,
	smoothstep, clamp, max, min, length, log2, exp2, floor, luminance, sqrt,
	pow, outputStruct, abs, select, step, uniform, screenSize,
} from 'three/tsl';
import { fsr1 } from 'three/addons/tsl/display/FSR1Node.js';
import { FSR } from './FSR.ts';
import { PhysicalBloom } from './PhysicalBloom.ts';
import { Metering } from './Metering.ts';
import { purkinjeScale, purkinjeShift } from './Purkinje.ts';
import { FSR3, GROUND_TRUTH, TEMPORAL } from './Antialiasing.ts';
import { onTaaCut } from './Motion.ts';
import { preExposed, preExposure, sceneUnits } from './PreExposure.ts';
import { onSceneCut } from './SceneEvents.ts';
import { Fsr3Upscaler } from './fsr3/Fsr3Upscaler.ts';
import { GroundTruth } from './GroundTruth.ts';
import { DEFAULT_QUALITY, QUALITY, type TemporalSettings } from '../Quality.ts';
import { FrameGraph } from './graph/FrameGraph.ts';
import { shared } from '../shared.ts';
import { debugFlags } from '../debug/DebugFlags.ts';
import { toneMatrices } from './ToneSpace.ts';
import { BLUE_NOISE, blueNoiseTexture } from './BlueNoise.ts';
import { sampleLut } from './GradeLut.ts';
import { HDR, hdrShoulder, srgbDecode, srgbEncode } from './HdrOutput.ts';
import { LocalTone } from './LocalTone.ts';
import { tuneUniformOf } from '../debug/Tune.ts';
import { settings } from '../Settings.ts';
import { hasGpuFeature } from '../three/Backend.ts';
import type { DisplayTables } from '../look/DisplayLook.ts';
import type { Pipeline, PipelineFrame } from './Pipeline.ts';
type Extent = ReturnType<FrameGraph<PipelineFrame>[ 'extent' ]>;
type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

// The display chain's materials: composite, resolve, bloom, tone mapping, grade and output.
//
// The pipeline's constructor builds them (`buildDisplay`) in their place among its steps;
// Pipeline.ts's header holds the rules of the frame and its passes, and `updateDisplay` there sets
// the uniforms each frame. The cool share's edges and overcast's highlights are uniforms built as
// this module loads, so they keep their place among the nodes, and set from the tables (their
// tunables registered) as the chain builds: the display chains of one page share them.
//
// It began as tidewater's display chain (PostFX.js, 4811ba4). In order: its physical bloom
// (PhysicalBloom.ts) added to the image; its vignette in linear light (its saturation and contrast
// are left to the grade table's hue bands, look/DisplayLook.ts `baseGrade`, and the shade's
// contrast, `shadowContrast`); our tone curve (ToneCurve.ts) on the exposed colour, in the curve
// space of ToneSpace.ts with the white balance folded into its input matrix; the grade's tables;
// overcast's highlights toward grey (`highlightGrey`); the BT.709 OETF shown as sRGB, and a
// blue-noise dither (BlueNoise.ts). tidewater meters its frame's luminance; here the meter reads
// the light on the scene (Exposure.ts).

// The rain veil's reactive weight: its opacity at the pixel times `gain`, at most `max` (a dense veil
// lowers the history's weight there to 40 % of its frames; a single faint streak barely moves it).
const VEIL_REACTIVE = { gain: 1.5, max: 0.6 };

// Each channel goes through one curve in the curve's space: `input` takes the exposed linear
// Rec.709 there (with the white balance), `output` brings it back (ToneSpace.ts). The curve is a
// rational function of the third degree over the third (ToneCurve.ts), its coefficients solved on
// the CPU from `settings.curve`.
export const TONE_SPACE = toneMatrices();
const toneCurve = Fn( ( [ c, input, output, num, den ]: [ V3, THREE.Node<'mat3'>, THREE.Node<'mat3'>, V3, V3 ] ) => {

	const x = max( input.mul( c ) as unknown as V3, vec3( 0 ) ).toVar();
	// ( a x^3 + b x^2 + c x ) / ( d x^3 + e x^2 + f x + 1 ), by Horner
	const n = x.mul( num.x ).add( num.y ).mul( x ).add( num.z ).mul( x );
	const d = x.mul( den.x ).add( den.y ).mul( x ).add( den.z ).mul( x ).add( 1 );
	return clamp( output.mul( clamp( n.div( d ), 0, 1 ) ) as unknown as V3, 0, 1 );

} ).setLayout( { name: 'toneCurve', type: 'vec3', inputs: [ { name: 'c', type: 'vec3' }, { name: 'input', type: 'mat3' }, { name: 'output', type: 'mat3' }, { name: 'num', type: 'vec3' }, { name: 'den', type: 'vec3' } ] } );
// The tone curve of an HDR load (HdrOutput.ts). `knee`: the curve's value and slope at 1, and the
// peak.
const toneCurveHdr = Fn( ( [ c, input, output, num, den, knee ]: [ V3, THREE.Node<'mat3'>, THREE.Node<'mat3'>, V3, V3, V3 ] ) => {

	const x = max( input.mul( c ) as unknown as V3, vec3( 0 ) ).toVar();
	const n = x.mul( num.x ).add( num.y ).mul( x ).add( num.z ).mul( x );
	const d = x.mul( den.x ).add( den.y ).mul( x ).add( den.z ).mul( x ).add( 1 );
	const y = hdrShoulder( x, clamp( n.div( d ), 0, 1 ), knee );
	return clamp( output.mul( y ) as unknown as V3, vec3( 0 ), vec3( knee.z ) );

} ).setLayout( { name: 'toneCurveHdr', type: 'vec3', inputs: [ { name: 'c', type: 'vec3' }, { name: 'input', type: 'mat3' }, { name: 'output', type: 'mat3' }, { name: 'num', type: 'vec3' }, { name: 'den', type: 'vec3' }, { name: 'knee', type: 'vec3' } ] } );
// The brightness calibration's icon (Pipeline.ts `setCalibration`): a sun's mark at the screen's
// centre, a disc in a ring, 8 % of the height across, at the pixel `at` of a target `size`
const calibrationMark = ( at: V2, size: V2 ): F => {

	const r = length( at.sub( size.mul( 0.5 ) ) ).div( size.y.mul( 0.04 ) ).toVar();
	const px = float( 1 ).div( size.y.mul( 0.04 ) );
	const disc = float( 1 ).sub( smoothstep( float( 0.4 ).sub( px ), float( 0.4 ).add( px ), r ) );
	const ring = smoothstep( float( 0.75 ).sub( px ), float( 0.75 ).add( px ), r ).mul( float( 1 ).sub( smoothstep( float( 1 ).sub( px ), float( 1 ).add( px ), r ) ) );
	return max( disc, ring );

};
// the SDR calibration's mark, a display code before the player's brightness bends it: a step above
// black that a display set right just shows
const CALIBRATION_DARK = 0.04;
// the HDR calibration's patch, what the display shows (a multiple of SDR white): over any display's
// peak, so it clips there and the mark at the peak setting vanishes into it. It is a square around
// the mark, 30 % of the height across, on black: a display dims a large bright area of its own accord
// (its power limit), which would move the peak the player reads.
const CALIBRATION_BRIGHT = 64;
const calibrationPatch = ( at: V2, size: V2 ): F => {

	const d = abs( at.sub( size.mul( 0.5 ) ) );
	return step( max( d.x, d.y ), size.y.mul( 0.15 ) );

};
// The BT.709 OETF (ITU-R BT.709): 4.5 l under 0.018, 1.099 l^0.45 - 0.099 over it. Its code shown
// as sRGB is darker in the shadows than the linear value it encodes: the output's contrast.
const bt709 = Fn( ( [ l ]: [ V3 ] ) => {

	// (per channel: a 0/1 weight rather than a select of vectors)
	return mix( l.mul( 4.5 ), pow( max( l, vec3( 0.018 ) ), vec3( 0.45 ) ).mul( 1.099 ).sub( 0.099 ), step( vec3( 0.018 ), l ) );

} ).setLayout( { name: 'bt709', type: 'vec3', inputs: [ { name: 'l', type: 'vec3' } ] } );
const LOCAL_TONE_ON = debugFlags.localTone !== false;
/**
 * Where a colour counts as cool for the desaturation's `cool` share (look/DisplayLook.ts
 * `desaturation`): its blue less its red, as a share of its spread (max less min), from `COOL_FROM`
 * (none of it cool) to `COOL_TO` (all of it), read through the white balance (`balance`).
 */
const COOL_FROM = uniform( 0 );
const COOL_TO = uniform( 0 );
const HIGHLIGHT_GREY = { amount: uniform( 0 ), from: uniform( 0 ), to: uniform( 0 ) };
/**
 * How cool the colour `c` (white balanced) is, 0 to 1. The edges come in as inputs: a laid-out
 * helper that reads uniforms in its body can be emitted with another material's uniform names
 * (r187)(three-behaviour.md, Shader functions).
 */
const coolShare = Fn( ( [ c, coolFrom, coolTo ]: [ V3, F, F ] ) => {

	const spread = max( max( c.r, c.g ), c.b ).sub( min( min( c.r, c.g ), c.b ) );
	return smoothstep( coolFrom, coolTo, c.b.sub( c.r ).div( max( spread, 1e-6 ) ) );

} ).setLayout( { name: 'coolShare', type: 'float', inputs: [ { name: 'c', type: 'vec3' }, { name: 'coolFrom', type: 'float' }, { name: 'coolTo', type: 'float' } ] } );

/** The vignette's factor at screen uv `at`. */
export function vignetteFactor( shape: DisplayTables[ 'vignette' ], at: V2, strength: F ): F {

	const fall = smoothstep( shape.inner, shape.outer, length( at.sub( 0.5 ) ) ).mul( shape.depth );
	return mix( float( 1 ), fall.oneMinus(), strength );

}

/**
 * What the display chain takes from the pipeline's constructor besides the pipeline. `exposureRead`
 * makes a new node at each call; `exposure` is one read of it.
 */
export interface DisplayBuild {
	temporal: TemporalSettings | undefined;
	renderSize: Extent;
	exposureRead: () => F; exposure: F;
	dev: boolean;
}

/**
 * Builds the display chain's materials into `p`: after the scene half's resolves, before the passes
 * are declared.
 */
export function buildDisplay( p: Pipeline, c: DisplayBuild ): void {

	const renderer = p.renderer, sky = p.sky, rain = p.rain, g = p.graph, u = p.u, look = p.look;
	tuneUniformOf( COOL_FROM, 'post.desaturate.coolFrom', look.coolShare.from, { min: - 1, max: 1 } );
	tuneUniformOf( COOL_TO, 'post.desaturate.coolTo', look.coolShare.to, { min: - 1, max: 1 } );
	for ( const k of [ 'amount', 'from', 'to' ] as const ) tuneUniformOf( HIGHLIGHT_GREY[ k ], `post.highlight.${ k }`, look.highlightGrey[ k ], { min: 0, max: 1 } );
	const { sceneColor, surfaceDepth, velocity, veilReactive, opaqueColor, meterLight, exposureStatePrev, hdr, sharp, display, easu } = p.resources;
	const { temporal, renderSize, exposureRead, exposure, dev: DEV } = c;
	// ---- composite: the scene target holds the opaque image, the sea and the rain
	const sceneTex = texture( g.texture( sceneColor ) );
	const tSurfaceDepth = p.textures.surfaceDepth;
	// (the air's alpha: the rain veil's opacity, for the resolve's veilReactive)
	const veil = rain ? ( d: V3, distance: F, background: V3 ) => rain.veil( d, distance, background ) : undefined;
	// What the post passes take that is the same for every pixel of a frame, evaluated once into a
	// texel: the flare's visibility (a: Flare.ts `occlusion`) and the rods' colour's retinal scale
	// (r: Purkinje.ts `purkinjeScale`). Full float, so nothing is rounded.
	const constants = p.constants.output = g.color( 'postConstants', { size: { of: 'fixed', width: 1, height: 1 }, format: THREE.RGBAFormat, type: THREE.FloatType } );
	const constant = textureLoad( texture( g.texture( constants ) ), ivec2( 0 ) ) as unknown as THREE.Node<'vec4'>;
	// (in scene units; the opaque scene's depth tells the land from the sea for the air's light
	// over the land)
	const aired = p.air.apply( sceneUnits( sceneTex.rgb ), tSurfaceDepth, p.textures.linearDepth, sky, g, veil );
	// The mean cloud transmittance over the sun's disc and over the moon's (Sky.ts
	// `discCloudTransmittance`). The dome's discs take the clouds' transmittance per pixel instead.
	p.skyConstants.output = g.color( 'skyConstants', { size: { of: 'fixed', width: 1, height: 1 }, format: THREE.RGBAFormat, type: THREE.FloatType } );
	const skyConstantsMat = new THREE.NodeMaterial();
	skyConstantsMat.name = 'Sky.Constants';
	skyConstantsMat.fragmentNode = sky.discCloudTransmittance();
	p.skyConstants.quad = new THREE.QuadMesh( skyConstantsMat );
	p.skyConstants.quad.name = 'Sky.Constants';
	const constantsMat = new THREE.NodeMaterial();
	constantsMat.name = 'Post.Constants';
	const discCloud = textureLoad( texture( g.texture( p.skyConstants.output ) ), ivec2( 0 ) ) as unknown as THREE.Node<'vec4'>;
	// (the light that falls on open level ground: the key's share at its lifted cosine and the
	// sky's irradiance lent to the land, at its fill)
	const openLight = u.purkinjeKey.add( luminance( sky.landIrradianceNode ).mul( shared.skyFill ) );
	constantsMat.fragmentNode = vec4( purkinjeScale( u.purkinjeRetina, openLight ), 0, 0, p.flare.occlusion( tSurfaceDepth, g.extent( { of: 'render' } ), discCloud.r, discCloud.g ) );
	p.constants.quad = new THREE.QuadMesh( constantsMat );
	p.constants.quad.name = 'Post.Constants';
	// with the rods' colour here, the bloom, the local tone's grid and the grade all read it
	const composited = preExposed( purkinjeShift( aired.rgb, constant.r, u.purkinje ) );
	// Rendered once (the composite pass, into hdr), the composite feeds the sharp image and the
	// bloom; as an expression each of them evaluated it again, the haze's tricubic lookups
	// included.
	let tHdr: THREE.TextureNode | null = null;
	if ( hdr ) {

		const compositeMat = new THREE.NodeMaterial();
		compositeMat.name = 'Post.Composite';
		// (the second target: the veil's reactive weight)
		compositeMat.fragmentNode = veilReactive
			? outputStruct( vec4( composited, 1 ), vec4( min( aired.a.mul( VEIL_REACTIVE.gain ), VEIL_REACTIVE.max ) ) )
			: vec4( composited, 1 );
		p.compositeQuad = new THREE.QuadMesh( compositeMat );
		p.compositeQuad.name = 'Post.Composite';
		// Under the temporal modes what follows the composite reads the resolve's image instead,
		// its passes declared after the composite pass on hdr.
		const settingsOf = temporal ?? { ...QUALITY[ DEFAULT_QUALITY ].taa };
		if ( FSR3 ) ( p as { fsr3: Fsr3Upscaler | null } ).fsr3 = new Fsr3Upscaler( renderer, g as unknown as FrameGraph<unknown>, {
			hdr, surfaceDepth, velocity: velocity!, opaqueVelocity: p.resources.opaqueVelocity, linearDepth: p.resources.linearDepth, veilReactive, sceneColor, opaqueColor,
		}, { settings: settingsOf, exposure: exposureRead, debugView: DEV && settings.has( 'fsrDebug' ) } );
		if ( GROUND_TRUTH ) ( p as { groundTruth: GroundTruth | null } ).groundTruth = new GroundTruth( g as unknown as FrameGraph<unknown>, hdr, settingsOf );
		// (with the uv rtt() gave its texture: a texture() without one transforms it)
		tHdr = p.fsr3 ? p.fsr3.source( uv() ) : p.groundTruth ? p.groundTruth.source( uv() ) : texture( g.texture( hdr ), uv() );

	}
	// (FSR's output is sharpened here, not in a pass of FSR's own: fsr3/Specialised.ts, Sharpening)
	const hdrColor: V3 = p.fsr3 ? p.fsr3.sharpened() as unknown as V3 : tHdr ? tHdr.rgb : composited;
	// without the composite pass the histograms are never taken, and the meter reads none;
	// `shared.skyMeterLog2` must be set before the pipeline is made
	const metering = p.metering = new Metering( g.texture( hdr ?? sceneColor ), g.texture( meterLight ), tSurfaceDepth, renderSize, { projInv: p.u.projInv, cameraWorld: p.u.cameraWorld, atmosphere: p.sky.atmosphere, gains: p.sky.gapGain }, p.sky.exposure.meter );
	metering.buildMeter( shared.skyMeterLog2, g.texture( exposureStatePrev ) );
	// the adaptation starts over at every cut, in every mode (the temporal modes' camera jumps that
	// no event covers come through Motion.ts)
	onSceneCut( ( reason ) => {

		p.exposureReset = true;
		// a scene jump takes a fresh load's pre-exposure; a loop restart or the page shown again
		// keep the scene (SceneEvents.ts `SAME_SCENE`)
		if ( reason !== 'loop start' && reason !== 'visible' ) preExposure.reset();

	} );
	if ( TEMPORAL ) onTaaCut( () => { p.exposureReset = true; } );

	// ---- the bloom: from hdr (under the temporal modes the resolve's image), or the scene's
	// colour where the composite is evaluated inline (`post=inline-composite`)(the sky: its surface
	// past the far plane, view z below -9e4, at the render texel)
	const isSky = ( at: V2 ): F => select( ( textureLoad( tSurfaceDepth, ivec2( clamp( at.mul( renderSize ), vec2( 0 ), renderSize.sub( 1 ) ) ) ) as unknown as F ).lessThan( - 9e4 ), float( 1 ), float( 0 ) );
	// The flare (the sun's, or the moon's while it is the key) joins the first level, divided by
	// the strength the result comes out with.
	const frame = g.extent( { of: 'render' } );
	// (in hdr's units: pre-exposed)
	const flare = ( q: V2, strength: F ) => p.flare.radiance( q, frame.x.div( frame.y ), constant.a, strength.mul( u.bloom ) ).mul( preExposure.scale );
	const bloom = p.bloom = new PhysicalBloom( look, g, tHdr ?? sceneTex, exposure, isSky, flare );
	const withBloom = hdrColor.add( bloom.read( uv() ).mul( u.bloom ) );

	// ---- the sharp image
	const sharpMat = new THREE.NodeMaterial();
	sharpMat.name = 'Post.Sharp';
	sharpMat.fragmentNode = vec4( withBloom, 1 );
	p.sharpQuad = new THREE.QuadMesh( sharpMat );
	p.sharpQuad.name = 'Post.Sharp';
	// (with its uv, no uv transform)
	const tSharp = texture( g.texture( sharp ), uv() );
	const localTone = ( p as { localTone: LocalTone | null } ).localTone = LOCAL_TONE_ON ? new LocalTone( g, tSharp, exposure, renderSize ) : null;

	// ---- the grade, to display values. `at`: the screen uv whose local tone mapping it takes.
	const grade = ( lin: V3, at: V2 ): V3 => {

		const c = lin.mul( exposure ).toVar();
		c.addAssign( vec3( luminance( c ) ).sub( c ).mul( u.desaturate.mul( mix( float( 1 ), coolShare( u.balance.mul( c ), COOL_FROM, COOL_TO ), u.desaturateCool ) ) ) );
		if ( localTone ) c.assign( localTone.apply( c, at ) );
		c.mulAssign( exp2( min( log2( max( luminance( c ), 1e-6 ) ).sub( log2( u.shadePivot ) ), 0 ).mul( u.shadeSlope ) ) );
		// (a desaturation under 0 saturates, which can take a channel under 0)
		c.assign( max( c, vec3( 0 ) ) );
		// (the vignette round in the frame's own uv, the same into an image of any size)
		c.mulAssign( vignetteFactor( look.vignette, uv(), u.vignette ) );
		const t = ( HDR ? toneCurveHdr( c, u.toneIn, u.toneOut, u.toneNum, u.toneDen, u.hdrKnee ) : toneCurve( c, u.toneIn, u.toneOut, u.toneNum, u.toneDen ) ) as V3;
		// (an HDR load's colour over 1 graded at its largest channel's 1, then scaled back:
		// HdrOutput.ts)
		const over = HDR ? max( max( max( t.r, t.g ), t.b ), float( 1 ) ).toVar() : null;
		const tv = ( over ? t.div( over ) : t ).toVar();
		const q = sqrt( max( tv, vec3( 0 ) ) ).toVar();
		const looked = mix( sampleLut( p.luts[ 0 ], q ), sampleLut( p.luts[ 1 ], q ), u.lut ).toVar();
		const graded = ( over ? looked.mul( looked ).mul( over ) : looked.mul( looked ) ).toVar();
		// overcast's highlights toward grey: a weight of 0 adds nothing
		const y = luminance( graded );
		graded.addAssign( vec3( y ).sub( graded ).mul( HIGHLIGHT_GREY.amount.mul( smoothstep( HIGHLIGHT_GREY.from, HIGHLIGHT_GREY.to, y ) ).mul( u.highlightShare ) ) );
		// (an HDR load's codes go on over 1)
		return bt709( ( HDR ? max( graded, vec3( 0 ) ) : clamp( graded, 0, 1 ) ) as V3 ) as V3;

	};
	// the blue-noise dither, after the output transfer, static; once per canvas pixel, in whichever
	// pass draws the canvas (`on` 0 leaves it out: a display pass whose image is upscaled after)
	const noise = blueNoiseTexture();
	const lens = p.lens;
	lens.build( p, { of: TEMPORAL ? 'canvas' : 'render' }, noise );
	const finish = ( s: V3, on: F ) => {

		If( on.greaterThan( 0.5 ), () => {

			// the calibration's dark mark, which the player's brightness then bends
			If( u.calibration.equal( 1 ), () => {

				s.assign( vec3( calibrationMark( screenCoordinate.xy, screenSize ).mul( CALIBRATION_DARK ) ) );

			} );
			if ( HDR ) {

				// (the player's brightness bends the codes under 1 alone: HdrOutput.ts)
				If( u.gamma.notEqual( 1 ), () => {

					s.assign( pow( min( max( s, vec3( 0 ) ), vec3( 1 ) ), vec3( u.gamma ) ).add( max( s.sub( 1 ), vec3( 0 ) ) ) );

				} );
				If( u.paperWhite.notEqual( 1 ), () => {

					s.assign( srgbEncode( srgbDecode( max( s, vec3( 0 ) ) ).mul( u.paperWhite ) ) );

				} );
				// the peak's calibration
				If( u.calibration.equal( 2 ), () => {

					const at = screenCoordinate.xy;
					s.assign( srgbEncode( vec3( mix( float( CALIBRATION_BRIGHT ), u.calibrationLevel, calibrationMark( at, screenSize ) ).mul( calibrationPatch( at, screenSize ) ) ) ) );

				} );
				lens.grain( s, screenCoordinate.xy );

			} else {

				// (the player's brightness, before the grain and the dither; at 1 the values stay as they are)
				If( u.gamma.notEqual( 1 ), () => {

					s.assign( pow( max( s, vec3( 0 ) ), vec3( u.gamma ) ) );

				} );
				lens.grain( s, screenCoordinate.xy );
				const p = ivec2( floor( screenCoordinate.xy ) ).toVar();
				const n = ( textureLoad( noise, ivec2( p.x.bitAnd( BLUE_NOISE - 1 ), p.y.bitAnd( BLUE_NOISE - 1 ) ) ) as unknown as V4 ).r;
				s.addAssign( n.sub( 0.5 ).div( 255 ) );

			}

		} );
		return vec4( s, 1 );

	};

	// The graded image goes into one float target, which the canvas pass copies or upscales: one
	// build of the grade, whatever the output. Float, so the copy below hands the canvas exactly
	// the values a direct draw would.
	const displayMat = new THREE.NodeMaterial();
	displayMat.name = 'Post.Display';
	displayMat.fragmentNode = Fn( () => finish( grade( lens.aberrated( lens.shown(), uv() ), uv() ), u.ditherOn ) )();
	p.displayQuad = new THREE.QuadMesh( displayMat );
	p.displayQuad.name = 'Post.Display';

	const tDisplay = g.texture( display );
	p.output = new THREE.RenderPipeline( renderer, textureLoad( tDisplay, ivec2( screenCoordinate.xy ) ) );
	p.output.outputColorTransform = false;

	// FSR 1 (FSR.ts) upscales the image (it expects display values) before the dither, so the
	// dither stays one display pixel fine and is not sharpened. three's FSR1Node, kept for A/B
	// (post=three-fsr), takes a canvas-sized pass and target more.
	if ( easu ) {

		const fsr = p.fsr = new FSR( tDisplay, g.texture( easu ), hasGpuFeature( renderer, 'float32-filterable' ), g );
		p.upscaledOutput = new THREE.RenderPipeline( renderer, Fn( () => finish( fsr.rcas( p.sharpness, HDR ).toVar(), float( 1 ) ) )() );
		p.upscaledOutput.outputColorTransform = false;

	} else if ( ! TEMPORAL ) {

		const upscaled = fsr1( texture( tDisplay ), p.sharpness );
		p.upscaledOutputThree = new THREE.RenderPipeline( renderer, Fn( () => finish( upscaled.rgb.toVar(), float( 1 ) ) )() );
		p.upscaledOutputThree.outputColorTransform = false;

	}

}
