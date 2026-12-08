import type * as THREE from 'three/webgpu';
import { Fn, float, max, fwidth, fract, diffuseColor, screenCoordinate, ivec2, int, vec2, dot } from 'three/tsl';
import { TEMPORAL } from '../post/Antialiasing.ts';
import { jitter } from '../post/Jitter.ts';
import { LEAF_ALPHA_TEST } from './LeafTexture.ts';

// How vegetation's cut-outs and blades cover a pixel, and its tag.
//
// The scene has one sample (post/Antialiasing.ts), so the vegetation's cut-outs and thin blades
// cover a pixel by a dithered alpha test, and the tag finds vegetation materials:
// - Grass blades test their coverage against an ordered 4x4 dither (`coverageDither`); leaves test
//   a coverage band centred on the cutoff against the same threshold (`coverageAlphaTest`,
//   `useLeafCoverage`). Under the temporal modes the threshold steps from frame to frame, so the
//   resolve averages the coverage; under `aa=off` it is fixed per pixel.
// - To find vegetation materials read `userData.vegetation` (`markVegetation`), never a material
//   flag. The terrain's meadow detail is flagged `userData.meadowDetail` instead, so it never takes
//   the vegetation's shadow filter.
// - A plant's two levels cross-fade by a stipple (`stippleThreshold`, PlantInstances.ts): each
//   pixel of a plant in the switch's band is drawn by one level or the other, never both and never
//   neither.

type F = THREE.Node<'float'>;

// Tags a material as vegetation (leaves and grass blades) for passes that treat it apart, such
// as a lighter shadow filter and the depth prepass (VegetationPrepass.ts).
// The tag lives in userData, so a cloned material keeps it.
export function markVegetation( material: THREE.Material ): void {

	material.userData.vegetation = true;

}

// The single-sample stand-in for alpha to coverage: a 4x4 Bayer threshold (16 levels, as many as
// a 4x multisample pattern gives). Like that pattern it is the same for every blade and leaf over a
// pixel, so overlapping blades share their covered pixels rather than adding up: the soil and
// the flowers keep showing through a stack of widened blades. A hash per blade
// (alphaHash) drew independent pixels for each and closed the meadow over them.
// Under the temporal modes the threshold steps through the pattern from frame to frame, the
// pixel's Bayer value plus 5 times the jitter's dither index (Jitter.ts), mod 16: over 16 frames
// every pixel takes every threshold once (5 is coprime to 16), so the resolve sees each blade's
// coverage rather than a fixed pattern of its pixels, while the blades over a pixel still share
// one threshold in each frame. A scene at rest takes the rest sequence's indices, so a paused
// frame does not depend on the frames before it.
export const coverageDither = Fn( () => {

	const p = ivec2( screenCoordinate.xy );
	const x = p.x.bitAnd( 3 ), y = p.y.bitAnd( 3 );
	const d = x.bitXor( y );
	const bayer = d.bitAnd( 1 ).shiftLeft( 3 ).bitOr( y.bitAnd( 1 ).shiftLeft( 2 ) ).bitOr( d.bitAnd( 2 ) ).bitOr( y.shiftRight( 1 ) );
	const index = TEMPORAL ? bayer.add( int( jitter.uniforms.ditherIndex ).mul( 5 ) ).bitAnd( 15 ) : bayer;
	return float( index ).add( 0.5 ).div( 16 );

} );

/** The leaf cut-out: a pixel keeps a share of an alpha-tested edge, as alpha to coverage would
 * with 4 samples. The leaf's alpha crosses its cutoff over about one pixel (`fwidth`); the
 * share kept is ( alpha - cutoff ) / fwidth + 0.5, a band centred on the cutoff, as alpha to
 * coverage with sharpened alpha takes it (Ben Golus, "Anti-aliased Alpha Test: The Esoteric Alpha
 * To Coverage", 2017), and a pixel keeps the leaf in a frame when the share reaches the frame's
 * dither threshold (`coverageDither`), so the resolve averages the edge's coverage instead of a
 * hard step that crawls as the leaf moves across pixels (a plain test at one sample a pixel).
 * Centred, the band adds outside the cutoff what it takes inside, so a leaf covers the area of
 * its plain cut-out at any distance. A band from the cutoff inward (three's alpha to coverage
 * smoothstep) shaved about half a pixel off every edge, a share that grows as the leaves shrink on
 * screen: a broadleaf crown kept about two thirds of its leaves at 200 m, a bamboo grove about half.
 * Returns the threshold for three's alpha test, which discards alpha at or below it: alpha <=
 * cutoff + ( threshold - 0.5 ) fwidth. fwidth is taken at the top of the alpha test, before any
 * branch of three's (derivatives need uniform control flow). */
export function coverageAlphaTest( alpha: F, cutoff: F ): F {

	const width = max( fwidth( alpha ), 1e-4 );
	return cutoff.add( coverageDither().sub( 0.5 ).mul( width ) );

}

/** The leaf material's alpha test is the coverage band (`coverageAlphaTest`), as its
 * `alphaTestNode`: the depth prepass's copy takes it (VegetationPrepass.ts) and the shaded draw
 * leaves it out of its shader there, while the shadow passes copy only the numeric `alphaTest` and
 * keep their plain cut-out. Set explicitly on every leaf material: a leaf without a numeric
 * `alphaTest` (`alphaTest: 'alphaOnly'` in Material.ts) would otherwise have no cut-out at all in
 * its depth copy. */
export function useLeafCoverage( material: THREE.NodeMaterial, cutoff = LEAF_ALPHA_TEST ): void {

	material.alphaTestNode = coverageAlphaTest( diffuseColor.a, float( cutoff ) );

}

/** The plants' level stipple (PlantInstances.ts): a threshold per pixel, 0..1, that the near level
 * keeps at or above the far level's share and the far level below it, so the two levels split each
 * pixel between them and their sum covers it once. Interleaved gradient noise (Jimenez, "Next
 * Generation Post Processing in Call of Duty: Advanced Warfare", SIGGRAPH 2014): its thresholds
 * spread evenly over every few pixels, so a half-faded plant reads as a fine grain rather than the
 * Bayer pattern's grid. Fixed per pixel under `aa=off` (the test mode's image a function of the
 * view alone); under the temporal modes the pattern moves 5.588 pixels a frame by the
 * jitter's dither index, as Jimenez's does, so the resolve averages the fade (the rest sequence's
 * indices while the scene rests, as `coverageDither`). */
export const stippleThreshold = Fn( () => {

	const p = TEMPORAL ? screenCoordinate.xy.add( float( jitter.uniforms.ditherIndex ).mul( 5.588238 ) ) : screenCoordinate.xy;
	return fract( float( 52.9829189 ).mul( fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ) );

} );
