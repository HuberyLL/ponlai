/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 *
 * hash22 is "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW).
 * SPDX-FileCopyrightText: Copyright (c) 2014 David Hoskins
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Fn, If, attribute, texture, textureLoad, textureSize, uniform, varying, varyingProperty, positionGeometry, positionWorld, positionPrevious,
	cameraPosition, cameraViewMatrix, cameraWorldMatrix, cameraProjectionMatrix, modelViewMatrix, modelViewProjection,
	cameraProjectionMatrixInverse, screenUV, float, int, ivec2, vec2, vec3, vec4, mix, smoothstep, clamp, length, normalize, dot,
	max, min, sqrt, exp, log2, abs, fwidth, reflect, refract, select, step, dFdx, dFdy, luminance, property,
} from 'three/tsl';
import type { Sky } from '../sky/Sky.ts';
import { FFT_SIZE, NEAR_RIPPLES, NEAR_RIPPLE_FADE, type OceanFFT } from './OceanFFT.ts';
import { MAX_ANISOTROPY, SLOPE_COLUMNS, slopeReader } from './UnresolvedSlopes.ts';
import { REFLECTION_LOBE, normalCdf, reflectionLobe, smithG1 } from './SlopeLobe.ts';
import { SHORE_FRESH, type ShoreWaves } from './ShoreWaves.ts';
import { flowLace, laceTexture, surfFoamLight, surfFoamShading } from './SurfFoam.ts';
import type { StormSea } from './StormSea.ts';
import type { SeaDetail } from './SeaDetail.ts';
import { waveDamping } from './WaveDamping.ts';
import { breakerBand } from './BreakerBand.ts';
import type { Shared } from '../shared.ts';
import type { SunShadow } from '../lighting/SunShadow.ts';
import { liftKeyWorld } from '../lighting/KeyLift.ts';
import { refractedSunBeamScaleNode } from '../lighting/RefractedSun.ts';
import { rainRippleGradient } from '../weather/Rain.ts';
import type { Bounds } from '../RenderTypes.ts';
import { debugFlags } from '../debug/DebugFlags.ts';
import { AMBIENT_ONLY } from '../debug/LightLayer.ts';
import { tuneUniform } from '../debug/Tune.ts';
import { motionNode, motionState, motionUniforms, outputStruct, reactiveUniforms } from '../post/Motion.ts';
import { sceneUnits } from '../post/PreExposure.ts';
import { TEMPORAL } from '../post/Antialiasing.ts';
import { MIRROR_SCALE, type MirrorRead } from './SeaMirror.ts';

// The sea surface: an FFT-displaced grid with its normal, reflection, refraction and foam.
// Its shading takes tidewater's WaterMaterial (4811ba4, its above-water branch: the normal, the
// Fresnel and the sky's reflection, its gate, the refracted ray to the floor, the foam) with the
// water body and the sun's glint our own (below; the camera never goes under the sea):
//   - the normal from the cascades' slopes over their horizontal stretch (WaterSurface), with
//     near-field capillary ripples (in the reflection and the glint, not the refraction), the rocky
//     shore's reflected wave and the rain's rings
//   - the sea's large-scale detail in world space (SeaDetail): gusts roughen the short waves the
//     pixel cannot resolve and the near ripples, slicks smooth them, gusts and windrows add whitecaps;
//     around the island the gusts are the meadow's, read in the vertex stage
//   - the key reaching the surface: the sun or the moon through the clouds, which every term takes
//     whole (the glint only the direct beam, without the light the cloud scatters on through, which is
//     diffuse and makes no mirror image of the key: Sky.ts `cloudDirectVisibility`), and through the
//     sun shadow's maps, read once, in the vertex stage, over a disc some
//     metres wide (`vKeyShadow`, SunShadow `discVisibility`), which each term takes by what it is
//     (the constants at `SHADOW_SOFT_RADIUS`): the glint, the meter and a storm's foam whole
//     (`sunLight`), the foam raised (`foamLight`), the water body in part (`bodyLight`), and the
//     floor keeps its own sharp shadow; the moon's glint is grey (`keyChroma`), so its path on the
//     sea stays pale rather than a sheet of the moon's saturated blue, which the water body keeps.
//     The sea's key is the land's (Sky.ts `seaKeyVisibility`): the sky's
//     (shared.sunColor) through the clouds' own transmittance over the land's floor, the cumulus'
//     and under a closed deck the deck's floor with its gain, the air's. The sunlight the deck
//     passes down reaches the sea's surface as it reaches the land, so the water body, its
//     foam, the floor seen through it (the light under the water) and the sea the ambient light
//     bounces are lit by one key, and the floor enters ahead of the surface, taking the key's share
//     into the water, its refraction and its path down the column as the key does. The glint keeps
//     the direct beam alone: under a deck that lets almost none of it through, the soft sheen
//     toward the sun is the sky's reflection (the deck's glow about the sun's place is drawn in the
//     sky), not a glitter road. The surface's metering illuminance is a share of what a white card
//     laid level at the point would meter (the sky's upper hemisphere and the key by its shadow and
//     clouds, no reflection, refraction, body nor foam): clear water sends back little diffuse
//     light, and yet it is read as bright water, not a black hole, in the exposure's image. The
//     key's cosine in it is the one level ground takes (the lifted key's: KeyLift.ts), so under one
//     key the sea's sunlit term and the ground's are metered alike, and a low sun's sea is not a
//     dark hole in the meter at dusk and dawn; reflection and refraction enter the colour only. The
//     meter follows the lighting state: the sea's share of a frame moves the exposure the same way
//     under every sky, and by less than when the sea metered as open ground
//   - one distribution of the slopes no pixel resolves, which every term below that depends on them
//     reads: a Gaussian about the pixel's resolved normal, its variance what the cascades' filtered
//     reads leave out at the pixel's footprint (a table built from the spectrum, UnresolvedSlopes.ts),
//     the near ripples' filtered share and the slope of Cox and Munk's no read holds (the share the
//     sea look holds below every pixel and what the spectrum falls short of: OceanFFT.ts
//     `slopeTotals`, `slopeBudget`), scaled by the gusts and slicks; the reflection reads it as the
//     mean surface's, along the view and before the waves' damping, the glints damped as the waves
//     are (`surface`)
//   - exact dielectric Fresnel, its mean over those slopes (a mirror's grazing reflectance is too
//     much for a sheet of small facets turned every way): the facets the eye sees turn toward it,
//     and other waves stop part of their reflected rays (Smith's shadowing), all from the slopes'
//     spread along the view (`REFLECTION_LOBE`); it scales
//     the pixel's own Fresnel, so the waves the pixel does resolve keep their relief; the sky
//     reflected over a lobe as wide as those slopes, lifted by the same facets' tilt toward the
//     higher sky, its share under the horizon darkened toward the horizon's colour, and by the
//     view's elevation (`REFLECTION_BAND`) a low sun's lift of the sky's light (shared.ts
//     `skyLift`), so the far sea keeps the band it mirrors, never brighter than the sky over the
//     horizon (the lobe, the horizon's level and its darkening are means over what no pixel
//     resolves, the slopes and the waves' occlusion, not a grade of the sky's colour); by night the
//     far sea's reflection comes, with the distance, to the night sky as the dome draws it
//     (SEEN_SKY: the dome's night sky stands below the light it sheds, which the bake holds); the
//     Fresnel and the sky's lobe read the distribution before the waves' damping, so a lee stands
//     level with the sea round it in the reflection, never a pale tongue of a mirror's reflectance;
//     the sky and what stands above the sea come from the sea's mirror (SeaMirror.ts), read along
//     the lobe's direction at the level its width gives, the panorama taking the sky where the
//     lobe is too wide for the mirror or leaves its image
//   - the key's specular: the sun's Beckmann lobe of the base roughness and the same distribution,
//     damped as the waves are (in a lee, at the waterline and by the rock the fine waves are damped
//     and the slopes under the pixel with them, so the glints narrow there; its mean square slope
//     over both axes is Beckmann's alpha^2 itself), with Beckmann's Smith
//     shadowing (Walter et al. 2007's rational form), and no ceiling but half float's: a glint is
//     some 1e5 times the sky, and the display chain takes it from there; the moon's, the same
//     Gaussian lobe of twice a smaller share of those slopes, with GGX's visibility, under a fixed
//     ceiling (`MOON_KNEE`), so its field stands broken on the dark sea (values set for the moon)
//   - refraction: the waves' disturbance of what lies straight behind, not the full refraction of a
//     flat sea (WAVE_REFRACTION): the opaque image read where the view ray refracted through the
//     waves (the surface without the near ripples) ends, less where the ray refracted through a
//     level sea ends, both followed down to the depth of water behind the pixel; a level sea reads
//     straight behind. Everything under the sea, the floor and what lies or swims on it, is shown
//     by the one rule
//   - the water body: Lee et al.'s semi-analytic shallow-water model along the refracted view to
//     the point read (`WATER_BODY`), for Case 1 water's absorption and backscattering (shared.ts
//     `sigA`, `bb`): the floor seen through the column, and the deep water's reflectance under the
//     sun (the same sun the floor takes: the share that enters the water and the beam's change of
//     area, so the body dims as the sun sinks) and under the sky (through the surface at the sky's
//     diffuse transmittance, the sky the surface sees and reflects, under a deck too: the light
//     that enters the water agrees with the deck it mirrors), each filling in as the column
//     deepens, the whole leaving the water at 1 / n^2; the floor's image formed of its unscattered
//     light, sharp, and the light the water scatters forward by small angles, blurred over the path
//     (`WATER_BODY`, the floor's image), so the floor's detail softens with the water between and
//     its large shapes stay; whitecaps where the surface is compressed (tidewater's fresh foam, not
//     its persistent foam, which integrates in time), lit as a bright diffuse scatterer
//   - the surf's water (`SURF_WATER`): bubbles and sediment the breakers stir in, added to the
//     water body's coefficients where the shore field's foam marks them; and the light through a
//     thin crest (`CREST_PATH`), where the refracted view leaves the back of a wave for the sky
//   - the shore's foam (ShoreWaves: the white water at the rock and the surf on the beaches) drawn
//     and lit as tidewater's surf foam (SurfFoam.ts): its lace carried by the water, thresholded by
//     the foam's amount from a mat into lace and strands, fresh white water (the band's parcels'
//     on the beaches, the field's above SHORE_FRESH at the rock) as a lumpy, self-shadowed mass,
//     thin foam translucent; it takes the whitecaps' place where it lies
// Drawn after the opaque pass into the same multisampled target, depth-tested per sample against
// the opaque surfaces, reading a copy of that pass's resolved colour, its linear depth and the
// sea's mirror (SeaMirror.ts), drawn ahead of the scene. Those images
// hold radiance pre-exposed, and so does the water's own output (post/PreExposure.ts): it reads
// them back in scene units (`sceneUnits`) and shades in scene units, and its `outputStruct` stores
// the result.
//
// Kept of our own: the grid and its skirt, the waves' damping by the shore (the vertex stage), the
// rocky shore's reflected wave and the foam the waves leave on it (ShoreWaves), the read of the sea's
// mirror, the soft line where the surface cuts the rock, the motion vectors, the
// rain's ripples and the storm's foam (parked weathers), the water body, Lee et al. 1999's
// shallow-water reflectance of the sea's measured optics (WATER_BODY), and the sun's glint,
// Beckmann's lobe of Cox & Munk's slopes (`D_Gaussian`, `smithG1`).
// The sea continues to the horizon: a skirt around the wave grid out to SKIRT_RADIUS, whose outer
// ring stands at the eye's height (`onHorizon`), so from any height the sea's far edge meets the
// sky at the eye's level, where the dome's horizon lies. Left flat, the ring stood a little under
// it (from 190 m some 0.3 degrees, from 12 m a fraction of a pixel), and the dome's panorama under
// the horizon showed between the two as a band with a step at the sea's edge. The camera's far
// plane and the sky-depth thresholds (-9e4; the resolved sky is -1e5) stay beyond the skirt. The
// pixel row the horizon crosses holds samples of both: the haze composite fogs it as the sea
// (post/Pipeline.ts, the surface resolve), else that row kept the far sea unhazed, a dark line.
//
// Where the beaches' waves break, the grid's cells are split into the breaker band
// (BreakerBand.ts), some 0.25 m apart, and its vertices move as the surf's parcels do, shoreward
// as well as up (ShoreWaves.ts `bandAt`, tidewater's water mesh's `shoreEvaluate`), so the water
// itself holds the breaking wave's leaning face. The band's normal takes the place of the surface
// field's slopes there, the waves' and the rain's slopes turned onto it, and the clear face of a
// plunging wave keeps most of the carried foam off it. Its parcels carry the fresh white water of
// the plunge and the roller, and the waves' direction, amplitude and breaking there, to the
// fragment (the foam's flow and lace, the light through a thin crest). Its vertices' previous
// positions under the temporal modes are the parcels' a step of the clock ago.
//
// Limits to keep in mind:
// - WebGPU guarantees 16 sampled textures per stage (a texture past them fails pipeline creation),
//   and the fragment stage samples 15, the most the water may (the vertex stage 9, 11 under the
//   temporal modes): the scene's linear depth and opaque colour, the sea mirror's three targets
//   (its colour, its sky and its distance), the sky's two panoramas and its one-texel irradiance,
//   the cloud shadow, the FFT's derivatives, the sea's detail noise, the foam pattern, the rocky
//   shore's reflected wave, and the surf's bed and lace. The FFT's fields are array textures, a
//   layer per cascade, and the storm foam is a storage buffer. The sun's two shadow steps, one array texture, bind in
//   the vertex stage. The water samples neither the target it draws into nor a history or a
//   reactive input: what the resolve needs from it goes out through its velocity.
//
// Motion vectors (the temporal modes, Motion.ts): the sea writes its velocity with its colour (class
// water). Each vertex is moved back to where it was a step of the scene clock ago (`step`: the
// clock's advance since the previous rendered frame, 0 across a cut, a seek or a pause): its cascades'
// displacement less their rate of change times the step (OceanFFT's orbital velocity, horizontally
// scaled by the choppiness), weighted by the fine cascade's fade and the skirt's flattening as seen
// from the previous camera, plus the rocky shore's reflected wave from its previous bake
// (ShoreWaves). The skirt beyond 1500 m carries no waves: camera motion only there. That previous
// position reaches the fragment through Motion.ts's one varying; the reads are vertex-stage only.
// The storm's foam rides the water's undisplaced grid (StormSea), so it moves as the surface does:
// `flags.mv.sea = false` leaves out the waves' motion, the foam's with it (the sea has no foam
// geometry of its own for `flags.mv.foam`). The reactive weight marks the sun's glints: the glint's
// luminance before its ceiling against a white diffuse surface under the same light, smoothstep( 2,
// 8, ratio ) by default (the resolve's settings, Motion.ts reactiveUniforms), so that a sparkle is
// not smeared into the history.
//
// Screen conventions (WebGPU): uv ( 0, 0 ) is the top-left corner, NDC y points up, depth runs 0..1.
// Texture samples that need screen-space derivatives are taken first, while control flow is still
// uniform; inside branches and loops the shading samples explicit levels or loads texels.

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;
type M4 = THREE.Node<'mat4'>;

const PI = Math.PI;
export const IOR = 1.333;
const sat = ( x: F ) => clamp( x, 0, 1 );
const lum = ( c: V3 ) => dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );

// exact unpolarised dielectric Fresnel, eta = n2 / n1
export const fresnelDielectric = Fn( ( [ cosI, eta ]: [ F, F ] ) => {

	const c = clamp( cosI, 0, 1 ).toVar();
	const g2 = eta.mul( eta ).sub( 1 ).add( c.mul( c ) ).toVar();
	const res = float( 1 ).toVar();
	If( g2.greaterThanEqual( 0 ), () => {

		const g = sqrt( g2 ).toVar();
		const a = g.sub( c ).div( g.add( c ) );
		const b = c.mul( g.add( c ) ).sub( 1 ).div( c.mul( g.sub( c ) ).add( 1 ) );
		res.assign( a.mul( a ).mul( b.mul( b ).add( 1 ) ).mul( 0.5 ) );

	} );
	return res;

} ).setLayout( { name: 'fresnelDielectric', type: 'float', inputs: [ { name: 'cosI', type: 'float' }, { name: 'eta', type: 'float' } ] } );

// the Gaussian (Beckmann) distribution of slopes of mean square alpha^2 over both axes (the glint's,
// the sun's and the moon's)
export const D_Gaussian = Fn( ( [ NdH, a2 ]: [ F, F ] ) => {

	const cos2 = max( NdH.mul( NdH ), 1e-6 ).toVar();
	return exp( float( 1 ).sub( cos2 ).div( cos2.mul( a2 ) ).negate() ).div( a2.mul( cos2 ).mul( cos2 ).mul( PI ) );

} ).setLayout( { name: 'D_Gaussian', type: 'float', inputs: [ { name: 'NdH', type: 'float' }, { name: 'a2', type: 'float' } ] } );

// the height-correlated Smith visibility for GGX, V = G / ( 4 NdL NdV )
const V_SmithGGX = Fn( ( [ NdL, NdV, a2 ]: [ F, F, F ] ) => {

	const gv = NdL.mul( sqrt( NdV.mul( NdV ).mul( float( 1 ).sub( a2 ) ).add( a2 ) ) );
	const gl = NdV.mul( sqrt( NdL.mul( NdL ).mul( float( 1 ).sub( a2 ) ).add( a2 ) ) );
	return float( 0.5 ).div( max( gv.add( gl ), 1e-5 ) );

} ).setLayout( { name: 'V_SmithGGX', type: 'float', inputs: [ { name: 'NdL', type: 'float' }, { name: 'NdV', type: 'float' }, { name: 'a2', type: 'float' } ] } );

// a 2D vector turned by an angle (radians)
const rotate = ( v: V2, angle: number ) => vec2( v.x.mul( Math.cos( angle ) ).sub( v.y.mul( Math.sin( angle ) ) ), v.x.mul( Math.sin( angle ) ).add( v.y.mul( Math.cos( angle ) ) ) );

// The sea continues to this distance (metres), well past the horizon for any review camera.
const SKIRT_RADIUS = 40000;
// 1 on the skirt's outer ring (`xz` undisplaced), which stands at the eye's height (see the header),
// 0 elsewhere. The vertex stage raises the ring in its clip position alone (`vertexNode`), built from
// the grid point (the skirt carries no waves), and leaves the surface's position as it is: any second
// use of the position, even one that left every other vertex's value unchanged, let the compiler
// round the whole sea's positions another way, and the near sea's reflection trace flipped at
// scattered pixels. The ring's fragments shade the level sea under it, a fraction of a degree away
// (the motion vectors take the raised ring). The last row of the skirt, some 34 to 40 km out, rises to
// the eye; its rays reach the sea's far edge through less of the low haze than a level sea's would,
// which from 190 m leaves its top rows a level or two darker than the rows under them.
const onHorizon = ( xz: V2 ) => step( SKIRT_RADIUS * 0.999, max( abs( xz.x ), abs( xz.y ) ) );

// The longest step of the scene clock between two rendered frames that is still motion; a longer
// one (or a step back) is a seek, which has none (as StormSea's live step).
const MAX_MOTION_STEP = 0.25;

// The whitecaps' foam pattern, repeats per metre (tidewater's foamScale).
const FOAM_SCALE = 0.09;

// The share of the key's chroma in the glint: 1 by day, 0 under the moon (RenderStages.ts publishLighting).
// At the handover between them the key has no energy, so the step is not seen.
export const keyChroma = uniform( 1 );

// The moon's glint. The sun's and the moon's glints share Beckmann's lobe (`D_Gaussian`), the shape the
// sea's near-Gaussian slopes give (Cox-Munk); a long-tailed lobe such as GGX's would lay a lit sheet
// between the moon's glints, since a moon at a hundredth of its peak is still brighter than the whole
// moonlit sea and at its height every slope lies within about three alpha of the mirror. The two
// differ only in what the night keeps as it was tuned: under the moon the glint's visibility is
// still GGX's height-correlated Smith term (`V_SmithGGX`) and its alpha and ceiling are the moon's
// own (below), where the sun takes Beckmann's own separable Smith shadowing and no ceiling. The
// glint mixes the two by `keyChroma`, exactly 0 under the moon, so the sun's lobe leaves the moon's
// values as they are.
// MOON_UNRESOLVED scales the slopes no pixel resolves in the moon's alpha alone, which sets the size
// of the field, not the level between its glints: a smaller share draws a smaller, brighter field.
// MOON_KNEE is the moon's soft ceiling: G / ( G MOON_KNEE + 1 ) takes the hard top off the near-white
// core and leaves the broken field as it is. The moon's alpha^2 takes twice the slopes' mean square
// and its lobe GGX's visibility: values set for the moon.
const MOON_UNRESOLVED = 0.7, MOON_KNEE = 1.5;

// The key's shadow on the sea. Deep water has no surface to take a shadow on: a shadow shows there as
// the glitter gone, a mirror's loss at the surface, and a slight, soft dimming, since light that enters
// beside the shadow scatters in under it. The body is more than half of the lit sea, and one sharp
// read of the map took the whole of it with a leaf's edge, as a dark stain on the water. Weakening
// that read still left the leaves' outlines, so the softness comes first: the map is read at the
// undisplaced grid point over a disc of SHADOW_SOFT_RADIUS metres (3 and 6 gave the same levels, and 3
// keeps a shadow by its caster), SHADOW_LIFT metres over the sea (its offset out of the level
// surface), and the varying's interpolation softens it on. Each term then takes the one soft value:
// - the glint, the reactive weight, the meter and a storm's foam: whole;
// - the foam: min( 1, FOAM_SHADOW_GAIN soft ). A tap of the disc that lands on rock or sand reads
//   shadow, and foam stands exactly there, so the soft read alone dims the foam all along the shore;
//   raised, the foam keeps its level there and still goes dark inside a whole shadow;
// - the body: mix( 1, soft, share ). The share is SHADOW_BODY over deep water, where the shadow's
//   drop follows it by about .08 of L per unit by day and .06 at night, and rises to 1 where the floor
//   takes the light (over SHADOW_BODY_DEPTH metres of water): in the shallows the water deep inside
//   a wide shadow stays as dark as the floor under it, which keeps its own sharp shadow.
const SHADOW_SOFT_RADIUS = 3, SHADOW_LIFT = 0.012;
const FOAM_SHADOW_GAIN = 2;
const SHADOW_BODY = 0.5, SHADOW_BODY_DEPTH = [ 2, 8 ] as const;

// The sky panorama's level the horizon's colour is read at (a band some 20 degrees high): a mean over
// the band, as wide as the reflection's lobe stands at the horizon, not a sharp line.
const HORIZON_MIP = 5;

// What a reflection below the horizon keeps of the horizon's colour (it meets other waves). It stands
// for a mean over occlusion finer than the pixel: a ray turned down meets the next wave and takes what
// that wave's face reflects, which no pixel resolves.
const BELOW_HORIZON = 0.6;

// The sea's mirror (SeaMirror.ts): the share of its image's width over which a reflected direction
// leaving the image fades to the panorama; the mip level of its images past which the lobe is too
// wide for them (`far`: the panorama takes over over the level below it); and how far (m) a ray is
// followed where the mirror drew nothing along the flat sea's ray.
const MIRROR_EDGE = 0.04;
const MIRROR_LOD = { far: 7 } as const;
const MIRROR_FAR = 1e4;

// The view's elevation (its sine) over which a low sun's lift of the sky's light (shared.ts `skyLift`)
// comes into the reflection: the far sea mirrors the low band of the sky straight across, which the
// lift does not raise, and stays under the sky over the horizon.
const REFLECTION_BAND = { ramp: 0.18 } as const;

// The distances (m) over which the sky's reflection comes to the night sky as the dome draws it
// (shared.ts `seenNight`): the dome's night sky stands below the light it sheds, which the sea's
// reflection reads from the environment's bake, so the far sea would stand as a bright band under
// a darker sky; the near sea keeps the light the sky sheds, as the land does.
const SEEN_SKY = { near: 200, far: 2000 } as const;

// The water body: Lee, Carder, Mobley, Steward & Patch 1999, "Hyperspectral remote sensing for
// shallow waters: 2. Deriving bottom depths and water properties by optimization" (Appl. Opt.
// 38:3831), the semi-analytic model of the light a shallow column sends up, in its off-nadir form
// (their equation 9). With kappa = a + bb and u = bb / kappa (shared.ts `sigA`, `bb`):
//   rrs_deep = ( 0.084 + 0.170 u ) u, the deep water's below-surface remote-sensing reflectance
//   Du_C = 1.03 sqrt( 1 + 2.4 u ), Du_B = 1.04 sqrt( 1 + 5.4 u ), the column's and the floor's
//     upwelling distribution factors
//   floor  = the floor's radiance x exp( - kappa Du_B L )
//   column = E_d( 0- ) rrs_deep ( 1 - exp( - kappa ( H / mu_d + Du_C L ) ) )
// for each of the sun (mu_d the refracted sun's cosine) and the sky (1 / mu_d = SKY_PATH), L the
// slant path along the refracted view and H = L mu_v the water's depth along it. The floor's radiance
// is the opaque pass's, lit through the column by Underwater.ts at the same kappa, which is the
// model's downward leg. The model was fitted to views within 30 degrees of the nadir under the
// water (its mean error about 6 %, at most about 15 %); most of the sea in the island view is seen
// past that, and takes it with a larger error, though the lower the view the more the reflection
// rules the sea. Their angular correction of bb (equations 10 and 11) is left out, as small within
// that range. Their denominator ( 1 - 1.5 rrs ) is left out too: 1.5 rrs is about 0.1 to 1.6 % over
// deep water (red to blue) and up to about 4 % over shallow sand, under the model's own error. The
// radiance under the surface leaves it at 1 / n^2 (the change of the beam's solid angle); the
// surface's own transmittance 1 - F is the blend with the reflection.
export const WATER_BODY = { rrs: [ 0.084, 0.170 ], column: [ 1.03, 2.4 ], floor: [ 1.04, 5.4 ] } as const;

// The surf's water, as tidewater's surf-zone medium: bubbles the breakers mix down behind the white
// water (none under the clear face of a plunging wave, none on dry sand) and fine sediment the bores
// stir up in a window of depths over the shallows (from about 4.5 m in, gone on the sand). Each is
// marked by the shore field's foam channel (ShoreWaves.ts), which stands for the water the waves
// have worked: where no wave has reached it is 0. The bubbles' share is that foam times `bubbles`,
// the sediment's that foam times `sediment`, each at most 1 (tidewater's gains). They add their
// absorption and backscattering (`SURF_SEDIMENT`, `SURF_BUBBLES`) to the water body's, which the
// model then takes as it takes the sea's: the surf clouds paler and the floor dims under it. The
// bubbles also roughen the surface a little (`roughness` of alpha^2 at full aeration, tidewater's).
const SURF_WATER = { bubbles: 1.2, sediment: 2.5, roughness: 0.03 } as const;

// The surf's water's coefficients (`SURF_WATER`), added to the sea's (SeaOptics.ts) per channel
// (1 / m), taken at 650, 550 and 450 nm for red, green and blue: our simplification of the fit
// SeaOptics.ts makes of the sea's spectra.
//
// Fine mineral sediment the bores lift off the floor: the per-particle absorption and
// backscattering cross sections of the mineral class in Stramski, Bricaud & Morel 2001 (Appl. Opt.
// 40:2929, their Table 1, as the Ocean Optics Web Book's page on non-algal particles quotes it),
// sigma_a = 1.01e-15 exp( -0.00846 lambda ) and sigma_bb = 1.79e-14 lambda^-0.914 (m^2, lambda in
// nm), at our choice of 3.6e14 particles per cubic metre where the surf is thickest: its
// backscattering some seven times the clear water's in green, its absorption a few thousandths
// per metre, most in blue. Minerals backscatter far more than they absorb, so the water clouds
// paler rather than browner.
const SURF_MINERALS = 3.6e14; // per m^3
const perChannel = ( f: ( nm: number ) => number ): [ number, number, number ] => [ f( 650 ), f( 550 ), f( 450 ) ];
const SURF_SEDIMENT = {
	absorption: perChannel( ( l ) => SURF_MINERALS * 1.01e-15 * Math.exp( - 0.00846 * l ) ),
	backscatter: perChannel( ( l ) => SURF_MINERALS * 1.79e-14 * l ** - 0.914 ),
} as const;

// Air bubbles the breakers mix down behind the white water: bb = Q_bb ( 3 / 4 ) f / r for a void
// fraction f of bubbles of radius r (their cross section per volume of water is 3 f / 4 r), with
// the backscattering efficiency of a bubble large against the wavelength, Q_bb = 0.02 (X. Zhang,
// "Air Bubbles", Ocean Optics Web Book), the same in every channel at that size. f = 0.5 % in
// bubbles of r = 1 mm is our choice for the water behind the bore, within the 0.1 to 10 mm the
// page gives for freshly broken water. Bubbles absorb nothing.
const SURF_BUBBLES = 0.02 * 0.75 * 0.005 / 1e-3; // bb, 1 / m

// The light through a thin crest, as tidewater's `shoreCrestPath`: the upper part of a steep wave
// is only a few metres thick, so a view ray refracted into it from the beach side leaves through its
// back and reads the sky behind, through a short path of water whose colour is the water body's.
// As tidewater's, the ray is followed across the wave, seaward along the waves' direction there
// (the band's), in three steps that grow by 2.6 from 1.1 m, rising Tv.y / -tXi per metre across
// (tXi the ray's shoreward share), and leaves where it first stands over the water there (between
// that step and the one before); its path is the distance across over -tXi. The heights are the
// shore field's (the texture the surface already reads, no other). Only on the band's beach water
// under `depth` metres deep, for a ray heading out to sea, where the field stands above `height`
// of the wave's own amplitude and the wave is no further re-formed than b of `b`. tidewater's
// steps stop at the wave's trough; ours do not, which matters only seaward of the crest, where
// the field stands under `height` of the amplitude.
const CREST_PATH = { steps: [ 1.1, 2.86, 7.436 ], depth: 6, height: 0.2, b: - 1.5 } as const;

// the diffuse Fresnel transmittance of a uniform sky from air into water at n = 1.333
export const SKY_INTO_WATER = 0.934;
// the path factor of the sky's light down the column, about 1 / mu_d (Underwater.ts)
const SKY_PATH = 1.2;

// A refracted sample serves when it lies this far behind the water's surface (view depth, m).
const WATER_BEHIND = 0.05;

// The refraction shows the waves' disturbance alone. The view ray is refracted twice at the pixel's
// surface point: through the waves' normal (without the near ripples, `Nrefracted`) and through a
// level sea, each followed down to the same depth of water; the opaque image is read at the pixel
// moved by the difference of their ends' projections. A level sea moves nothing, so the floor is
// shown where the eye sees it straight (a calm sea does not lift the floor as a real one does), and
// the waves sway it as much as they turn the ray. The depth is that of the water straight behind
// the pixel, at most `depth` metres, so the sway falls to nothing at the waterline. Seen from
// above, a point moves by about ( 1 - 1 / IOR ) times the slope times that depth, so where that
// share of the depth times the surface's curvature passes 1, neighbouring pixels read the floor in
// the opposite order and its image folds into crumbs. `depth` keeps that product about 1 at the
// cascades' rms curvature (about 4 per metre in a gentle wind): a depth chosen for a readable
// floor, with every wave kept, where the light through deeper water would sway and break it more. A
// read that meets something in front of the surface or above the water, or falls off the screen,
// takes what lies straight behind. The water body is then taken along the refracted view down to
// the point read. (The offset scaled by the water's depth and the fallback to the pixel's own read
// follow Jasper Flick's "Looking Through Water", Catlike Coding.)
const WAVE_REFRACTION = { depth: 1 }; // m

// view-space direction through a screen point (on the far plane; scaled by the caller)
const viewRay = Fn( ( [ q, projInv ]: [ V2, M4 ] ) => {

	const v = projInv.mul( vec4( q.x.mul( 2 ).sub( 1 ), float( 1 ).sub( q.y ).mul( 2 ).sub( 1 ), 1, 1 ) ).toVar();
	return v.xyz.div( v.w );

} ).setLayout( { name: 'viewRay', type: 'vec3', inputs: [ { name: 'q', type: 'vec2' }, { name: 'projInv', type: 'mat4' } ] } );

const projectView = Fn( ( [ p, proj ]: [ V3, M4 ] ) => {

	const c = proj.mul( vec4( p, 1 ) ).toVar();
	const s = c.xy.div( c.w ).mul( 0.5 ).add( 0.5 );
	return vec2( s.x, float( 1 ).sub( s.y ) );

} ).setLayout( { name: 'projectView', type: 'vec2', inputs: [ { name: 'p', type: 'vec3' }, { name: 'proj', type: 'mat4' } ] } );

export interface WaterInputs {
	fft: OceanFFT;
	sky: Sky;
	shared: Shared;
	shore: THREE.Texture | THREE.TextureNode;
	seabedHeight: THREE.Texture | THREE.TextureNode; // the rendered floor's height over the shoreline field's bounds
	land: Bounds; // the land's box, for the box the gusts take the meadow's within (SeaDetail.ts `setLand`)
	shoreWaves: ShoreWaves;
	sunShadow: SunShadow;
	storm: StormSea;
	detail: SeaDetail; // gusts, slicks and windrows
	sceneColor: THREE.Texture; // the opaque pass's resolved colour
	linearDepth: THREE.Texture; // its view-space z: sample 0 (x) and the farthest sample (y)
	mirror: MirrorRead; // the sea's mirror: the sky and the scene above the sea seen in it (SeaMirror.ts)
	size?: number;
	res?: number;
	quality?: Partial<WaterQuality>; // compile-time: read once, a change needs a new Water (a reload)
}

// The water's quality settings. They are compiled into the shader (a uniform-gated branch keeps its
// registers), so they are fixed for the material's life. High is the reference image; the lower
// tiers trade a little of it for time:
//   mirrorScale: the sea's mirror's images' linear size against the render's (SeaMirror.ts; read
//     by the pipeline, not here): half on every tier, as the lobe of the waves' unresolved slopes
//     blurs the reflection past a pixel of the render anywhere but on a calm sea;
//   stormFoam: 'merged' reads the storm foam's mat and lace from one pattern fetch instead of
//     three: the mat keeps only its first layer, and the lace takes the mat's coordinates, so it
//     is no longer drawn out along the wind. The streaks keep their own fetch (they need
//     coordinates stretched along the wind), so 'merged' saves two of the five fetches;
//   fftAnisotropy: the FFT output targets' anisotropic filtering (read by OceanFFT, not here; its
//     six fetches per pixel). It costs only at grazing angles: the island's views, which look
//     down, take no time for it. 4 on high: against 8 it changed under 2 % of the horizon view's
//     pixels, unseen side by side, for about a twelfth of that view's water pass; 2 dulled the
//     far glitter (a tenth of the pixels). The slope table models this sampler's reads, so the
//     setting is typed to the table's limit (UnresolvedSlopes.ts MAX_ANISOTROPY): another value fails
//     the build until the table's columns follow it.
export interface WaterQuality {
	mirrorScale: number;
	stormFoam: 'full' | 'merged';
	fftAnisotropy: typeof MAX_ANISOTROPY;
}

// High's values; the tiers' values are in Quality.ts.
export const DEFAULT_WATER_QUALITY: Readonly<WaterQuality> = { mirrorScale: MIRROR_SCALE, stormFoam: 'full', fftAnisotropy: MAX_ANISOTROPY };

export class Water {

	mesh: THREE.Mesh;
	material: THREE.NodeMaterial;
	readonly quality: WaterQuality;
	// tidewater's water material's settings
	uniforms = {
		// the alpha of the slopes the cascades do not describe: Beckmann's for the sun's glint, GGX's
		// for the moon's
		roughness: uniform( 0.035 ),
		reflection: uniform( 1 ),
		foamIntensity: uniform( 1 ),
		foamCoverage: uniform( 1 ),
		shoreFoam: uniform( 1 ), // the foam the waves leave at the rock (ShoreWaves)
		// the surf's water's coefficients (SURF_WATER)
		surfSediment: { absorption: uniform( new THREE.Vector3( ...SURF_SEDIMENT.absorption ) ), backscatter: uniform( new THREE.Vector3( ...SURF_SEDIMENT.backscatter ) ) },
		surfBubbles: uniform( SURF_BUBBLES ),
	};

	private inputs: WaterInputs;
	// The temporal modes' motion: the scene clock's step since the previous rendered frame (s), 0
	// across a cut or a seek; and 0 to leave the waves' own motion out (flags.mv.sea = false).
	private step = uniform( 0 );
	private ownMotion = uniform( 1 );
	private shoreHistory = uniform( 0 ); // 1 while the shore's previous bake is a step ago
	private clock = { frame: - 1, time: 0 };

	constructor( inputs: WaterInputs ) {

		const { size = 700, res = 320, quality } = inputs;

		// grid in world xz, warped dense under the island and sparse toward the horizon
		const n = res;
		const pos = new Float32Array( ( n + 1 ) * ( n + 1 ) * 3 );
		const warp = ( u: number ) => Math.sign( u ) * Math.pow( Math.abs( u ), 2.1 );
		const axis = Array.from( { length: n + 1 }, ( _, i ) => warp( i / n * 2 - 1 ) * size / 2 );
		for ( let j = 0; j <= n; j ++ ) for ( let i = 0; i <= n; i ++ ) {

			const k = ( j * ( n + 1 ) + i ) * 3;
			pos[ k ] = axis[ i ];
			pos[ k + 2 ] = axis[ j ];

		}
		// the breaker band's cells, split where the beaches' waves break (BreakerBand.ts)
		const { shoreWaves, shared } = inputs;
		const coast = shoreWaves.coast;
		const band = coast ? breakerBand( axis, { shore: shoreWaves.shoreField, beach: coast.beach, floor: coast.floor, waterLevel: shared.waterLevel.value } ) : null;

		const idx: number[] = [];
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			if ( band && band.cells[ j * n + i ] ) continue;
			const a = j * ( n + 1 ) + i;
			idx.push( a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2 );

		}

		// A skirt continues the grid's outer edge to the horizon in widening rows. Without it the
		// sea stopped a couple of degrees below the horizon and a band of the sky's lower panorama
		// showed between them. Its inner row is the grid's boundary, so the seam is exact; its outer
		// row the vertex stage raises to the eye (`onHorizon`).
		const ring: number[] = [];
		for ( let i = 0; i < n; i ++ ) ring.push( i ); // z = -size / 2
		for ( let j = 0; j < n; j ++ ) ring.push( j * ( n + 1 ) + n ); // x = +size / 2
		for ( let i = n; i > 0; i -- ) ring.push( n * ( n + 1 ) + i ); // z = +size / 2
		for ( let j = n; j > 0; j -- ) ring.push( j * ( n + 1 ) ); // x = -size / 2
		const rows = 28, reach = SKIRT_RADIUS / ( size / 2 );
		const grid = pos.length / 3, skirt: number[] = [];
		for ( let r = 1; r <= rows; r ++ ) {

			const scale = Math.pow( reach, r / rows );
			for ( const v of ring ) skirt.push( pos[ v * 3 ] * scale, 0, pos[ v * 3 + 2 ] * scale );

		}
		const vertex = ( r: number, k: number ) => r === 0 ? ring[ k % ring.length ] : grid + ( r - 1 ) * ring.length + k % ring.length;
		// (the band's new vertices after the skirt's)
		const split = band?.build( ( pos.length + skirt.length ) / 3 );
		const all = new Float32Array( pos.length + skirt.length + ( split ? split.vertices.length : 0 ) );
		all.set( pos );
		all.set( skirt, pos.length );
		if ( split ) all.set( split.vertices, pos.length + skirt.length );
		const inBand = new Float32Array( all.length / 3 );
		if ( band && split ) {

			for ( const v of band.corners ) inBand[ v ] = 1;
			inBand.set( split.inBand, ( pos.length + skirt.length ) / 3 );
			for ( const v of split.index ) idx.push( v );

		}
		for ( let r = 0; r < rows; r ++ ) for ( let k = 0; k < ring.length; k ++ ) {

			const a = vertex( r, k ), b = vertex( r, k + 1 ), c = vertex( r + 1, k ), d = vertex( r + 1, k + 1 );
			for ( const [ p, q, w ] of [ [ a, c, b ], [ b, c, d ] ] ) {

				// Keep every triangle facing up, whichever way the boundary loop runs.
				const ux = all[ q * 3 ] - all[ p * 3 ], uz = all[ q * 3 + 2 ] - all[ p * 3 + 2 ];
				const vx = all[ w * 3 ] - all[ p * 3 ], vz = all[ w * 3 + 2 ] - all[ p * 3 + 2 ];
				if ( uz * vx - ux * vz > 0 ) idx.push( p, q, w ); else idx.push( p, w, q );

			}

		}

		const geo = new THREE.BufferGeometry();
		geo.setAttribute( 'position', new THREE.BufferAttribute( all, 3 ) );
		geo.setAttribute( 'band', new THREE.BufferAttribute( inBand, 1 ) );
		geo.setIndex( new THREE.BufferAttribute( new Uint32Array( idx ), 1 ) );
		geo.boundingSphere = new THREE.Sphere( new THREE.Vector3(), SKIRT_RADIUS * Math.SQRT2 );

		this.inputs = inputs;
		this.quality = { ...DEFAULT_WATER_QUALITY, ...quality };
		inputs.detail.setLand( inputs.land );
		this.material = this.buildMaterial();
		this.mesh = new THREE.Mesh( geo, this.material );
		this.mesh.frustumCulled = false;
		this.mesh.name = 'water';

	}

	// The sea's shading.
	private buildMaterial(): THREE.NodeMaterial {

		const { fft, sky, shared, shore, seabedHeight, shoreWaves, sunShadow, storm, detail, sceneColor, linearDepth, mirror } = this.inputs;
		const quality = this.quality;
		const u = this.uniforms;
		// (REFLECTION_LOBE's spread and lift, and the panorama's texel in radians)
		const lobeSlopeScale = tuneUniform( 'sea.reflection.slopeScale', REFLECTION_LOBE.slopeScale, { min: 0.5, max: 1.5 } );
		const lobeLift = tuneUniform( 'sea.reflection.lobeLift', REFLECTION_LOBE.lift, { min: 0, max: 3 } );
		const panoramaTexel = PI / sky.equirect.height;
		// a clip position in the sea's mirror to its image's uv (SeaMirror.ts), and the share of a uv
		// inside the image, faded over MIRROR_EDGE at its borders
		const mirrorUv = ( clip: V4 ) => {

			const w = max( clip.w, 1e-5 );
			return vec2( clip.x.div( w ).mul( 0.5 ).add( 0.5 ), float( 0.5 ).sub( clip.y.div( w ).mul( 0.5 ) ) );

		};
		const mirrorInside = ( uv: V2 ) => {

			const edge = vec4( uv, float( 1 ).sub( uv.x ), float( 1 ).sub( uv.y ) );
			const fade = smoothstep( vec4( 0 ), vec4( MIRROR_EDGE ), edge );
			return fade.x.mul( fade.y ).mul( fade.z ).mul( fade.w );

		};
		// the sea's metering illuminance: a share of the white card's. A quarter puts the sea two stops
		// under sunlit bare ground in the island views of a clear sky, a closed deck and a cloudy
		// deck, within a fifth of a stop; a fifth leaves three of those four views outside it and
		// three tenths all four (one by a hundredth of a stop), and the views keep their look best at
		// a quarter (three tenths loses the most)
		const meterShare = tuneUniform( 'sea.meter.share', 0.25, { min: 0, max: 1 } );
		// A cascade's layer of an FFT field at an undisplaced xz.
		const cascade = ( field: THREE.Texture, c: number, at: V2 ) => texture( field, at.div( fft.sizes[ c ] ) ).depth( int( c ) );

		// ---- vertex: displace the grid by the four cascades (the finest fades out far away), each
		// damped by the floor's depth, the island's lee and the rock (WaveDamping.ts). The undisplaced
		// grid point comes from the geometry: once positionNode is set, positionLocal reads the
		// displaced position.
		const xz = positionGeometry.xz;
		// ( the fine cascade's level of detail apart, w: its physical damping alone )
		const weights = waveDamping( { fft, shared, shore, seabedHeight, shoreWaves }, xz ).weights.toVar();
		const far = length( xz.sub( cameraPosition.xz ) );
		const fineWeight = float( 1 ).sub( smoothstep( 60, 140, far ) );
		const disps = [ 0, 1, 2, 3 ].map( ( c ) => cascade( fft.displacement, c, xz ).level( float( 0 ) ).xyz );
		const weighted = ( parts: V3[], w: THREE.Node<'vec4'>, fine: F ) => parts[ 0 ].mul( w.x ).add( parts[ 1 ].mul( w.y ) )
			.add( parts[ 2 ].mul( w.z ) ).add( parts[ 3 ].mul( w.w.mul( fine ) ) );
		// The skirt's sparse rows cannot carry waves; there the shading's slopes alone describe them.
		const geometric = float( 1 ).sub( smoothstep( 600, 1500, far ) );
		const d = weighted( disps, weights, fineWeight ).mul( geometric );
		const material = new THREE.NodeMaterial();
		const displaced = vec3( xz.x.add( d.x ), shared.waterLevel.add( d.y )
			.add( shoreWaves.surfaceAt( xz.add( d.xz ), shared.time ).x ), xz.y.add( d.z ) );
		// The breaker band (BreakerBand.ts): its vertices take the surf's parcels' displacement,
		// shoreward as well as up (ShoreWaves.ts `bandAt`), at the point the cascades moved them to,
		// where the surface field's height is read; the band's normal, the share of the clear face,
		// the fresh white water its parcels carry and the wave there go to the fragment (the band's
		// weight in the normal's w, 0 off the band).
		const banded = attribute( 'band', 'float' ).greaterThan( 0.5 );
		const vBand = varyingProperty( 'vec4', 'vBreakerNormal' );
		const vFace = varyingProperty( 'vec2', 'vBreakerFace' );
		const vWave = varyingProperty( 'vec4', 'vBreakerWave' );
		// `before`: under the temporal modes, the band's parcels a step of the clock ago (the step is 0
		// paused and across a cut), resting where the cascades moved them then
		const position = ( before?: { at: V2; move: V3 } ) => {

			const p = vec3( displaced ).toVar();
			const bandNormal = vec4( 0, 1, 0, 0 ).toVar(), bandFace = vec2( 0 ).toVar(), bandWave = vec4( 0 ).toVar();
			If( banded, () => {

				const { shift, rise, normal, face, white, wave, weight } = shoreWaves.bandAt( xz.add( d.xz ), shared.time );
				p.addAssign( vec3( shift.x, rise, shift.y ) );
				bandNormal.assign( vec4( normal, weight ) );
				bandFace.assign( vec2( face, white ) );
				bandWave.assign( wave );
				if ( before ) {

					const then = shoreWaves.bandAt( before.at, shared.time.sub( this.step ) );
					before.move.assign( vec3( then.shift.x, then.rise, then.shift.y ) );

				}

			} );
			vBand.assign( bandNormal );
			vFace.assign( bandFace );
			vWave.assign( bandWave );
			return p;

		};
		material.positionNode = Fn( () => position() )();
		// the skirt's outer ring at the eye's height (`onHorizon`)
		material.vertexNode = Fn( () => {

			const clip = ( modelViewProjection as THREE.Node<'vec4'> ).toVar();
			If( onHorizon( xz ).greaterThan( 0.5 ), () => {

				clip.assign( cameraProjectionMatrix.mul( modelViewMatrix.mul( vec4( xz.x, cameraPosition.y, xz.y, 1 ) ) ) );

			} );
			return clip;

		} )();
		if ( TEMPORAL ) {

			// (motion vectors: the note at the top) the vertex a step of the clock ago, seen from the
			// previous camera's level of detail
			const previousFar = length( xz.sub( motionUniforms.previousCameraPosition.xz ) );
			const previousFine = float( 1 ).sub( smoothstep( 60, 140, previousFar ) );
			const previousGeometric = float( 1 ).sub( smoothstep( 600, 1500, previousFar ) );
			const back = disps.map( ( now, c ) => {

				const v = cascade( fft.velocity, c, xz ).level( float( 0 ) ).xyz; // Ux, Uz, Vy
				return now.sub( vec3( v.x.mul( fft.chop ), v.z, v.y.mul( fft.chop ) ).mul( this.step ) );

			} );
			const dp = weighted( back, weights, previousFine ).mul( previousGeometric ).toVar();
			const shoreAt = xz.add( dp.xz );
			// (paused or across a cut the field baked before is not the previous frame's)
			const shorePrevious = mix( shoreWaves.surfaceAt( shoreAt, shared.time ).x, shoreWaves.previousSurfaceAt( shoreAt ).x, this.shoreHistory );
			const previous = vec3( xz.x.add( dp.x ), shared.waterLevel.add( dp.y ).add( shorePrevious ), xz.y.add( dp.z ) );
			// (the skirt's outer ring at the eye's height then and now, as the clip position has it; the
			// position stays the surface's, see `onHorizon`)
			const raised = ( p: V3, eye: F ) => vec3( p.x, mix( p.y, eye, onHorizon( xz ) ), p.z );
			// Weights of exactly 0 or 1, not select(): TSL turns a select of large operands into
			// branches, and `displaced`, first built inside one, was then declared in it only.
			material.positionNode = Fn( () => {

				const move = vec3( 0 ).toVar();
				const now = position( { at: shoreAt, move } );
				positionPrevious.assign( mix( raised( now, cameraPosition.y ), raised( previous.add( move ), motionUniforms.previousCameraPosition.y ), this.ownMotion ) );
				return now;

			} )();
			material.userData.previousPosition = true;

		}
		const vLag = varying( xz ), vWeights = varying( weights );
		// the meadow's gust at the grid point (SeaDetail.ts: its map read here, in the vertex stage)
		const vLandGust = varying( detail.landGust( xz ) );
		// the key's soft shadow at the grid point (the constants at SHADOW_SOFT_RADIUS): the map's
		// coordinate is an affine function of the world, so the disc's radii are its columns
		const toMap = sunShadow.coordinate;
		const vKeyShadow = varying( sunShadow.discVisibility(
			toMap.mul( vec4( xz.x, shared.waterLevel.add( SHADOW_LIFT ), xz.y, 1 ) ).xyz,
			toMap.mul( vec4( SHADOW_SOFT_RADIUS, 0, 0, 0 ) ).xyz,
			toMap.mul( vec4( 0, 0, SHADOW_SOFT_RADIUS, 0 ) ).xyz ) );
		// the bed under the water (ShoreWaves.ts `floorAt`): the surf's depths and the sheet's thickness,
		// which run out on the sand at the waterline (the rendered floor folds under the island there)
		const floorHeight = shoreWaves.floorAt;
		const FINE = fft.cascades - 1;
		const sum = <T extends F | V2 | V3 | V4>( terms: T[] ) => terms.reduce( ( a, b ) => ( a as V4 ).add( b ) as unknown as T );
		const { lostAt, fineLostAt } = slopeReader( fft.unresolved );

		// ---- fragment
		const tDepth = texture( linearDepth );
		const depthSize = vec2( textureSize( tDepth ) as unknown as THREE.Node<'ivec2'> );
		const pixel = ( q: V2 ) => ivec2( clamp( q.mul( depthSize ), vec2( 0 ), depthSize.sub( 1 ) ) );
		const sceneViewZ = Fn( ( [ q ]: [ V2 ] ) => textureLoad( tDepth, pixel( q ) ).x )
			.setLayout( { name: 'sceneViewZ', type: 'float', inputs: [ { name: 'q', type: 'vec2' } ] } );
		// What lies behind the water at its own pixel: the farthest of the opaque samples. The sea is
		// drawn only into the samples it is in front of, so where a cliff or a figure covers part of
		// the pixel, the sea's samples hold what is behind them, not the figure of sample 0.
		const behindViewZ = textureLoad( tDepth, pixel( screenUV ) ).y;
		// (the scene's images hold radiance pre-exposed: read back in scene units, PreExposure.ts)
		const sceneAt = ( q: V2 ) => sceneUnits( texture( sceneColor, q ).level( float( 0 ) ).rgb );
		// the world point of the opaque image at a screen uv and view z
		const worldAt = ( q: V2, z: F ) => {

			const r = viewRay( q, cameraProjectionMatrixInverse );
			return cameraWorldMatrix.mul( vec4( r.mul( z.div( r.z ) ), 1 ) ).xyz;

		};

		// the surface's metering illuminance, assigned inside the shading (from its sun's shadow and
		// clouds) and read by the outputs after it: a fragment-stage property, no varying
		const meter = property( 'float', 'WaterMeter' ) as unknown as THREE.Node<'float'>;
		// The surface at the fragment: its derivatives first, while control flow is still uniform.
		const surface = () => {

			const time = shared.time;
			const wp = positionWorld;
			const footprint = max( length( fwidth( vLag ) ), 1e-4 ).toVar();
			const lagDx = dFdx( vLag ).toVar(), lagDy = dFdy( vLag ).toVar();
			const shoreWave = shoreWaves.surfaceAt( wp.xz, time ).toVar();
			const rainGradient = rainRippleGradient( wp.xz, time, shared.rain, footprint ).toVar();
			// the cascades' slopes, each damped as its displacement is (the fine one by its physical
			// damping alone: its mips filter it with the distance)
			const ws = [ vWeights.x, vWeights.y, vWeights.z, vWeights.w ];
			const d = sum( [ 0, 1, 2, 3 ].map( ( c ) => cascade( fft.derivatives, c, vLag ).mul( ws[ c ] ) ) ).toVar();
			// the sea's large-scale detail: ( rough, gust, slick, streak ); the near ripples are damped
			// with the finest cascade (WaveDamping.ts LEE)
			const sea = detail.sample( vLag, vLandGust ).toVar();
			const rough = sea.x.mul( vWeights.w );

			// ---- the normal: the cascades' slopes over their horizontal stretch (tidewater's
			// WaterSurface), the rock's reflected wave and the rain's rings in world xz
			// (in the breaker band the band's normal takes the place of the surface field's slopes, below)
			const bandWeight = vBand.w.toVar();
			const shoreSlopes = shoreWave.yz.mul( float( 1 ).sub( bandWeight ) ).toVar();
			const slopes = vec2( d.x.div( max( d.z.add( 1 ), 0.2 ) ), d.y.div( max( d.w.add( 1 ), 0.2 ) ) ).add( shoreSlopes ).add( rainGradient ).toVar();
			// Near-field capillary ripples: within a few metres a pixel covers less than the finest
			// cascade's texel (about 3 cm) and the surface looks glassy; the finest cascade read again
			// at about 1 and 2.3 m tiles (NEAR_RIPPLES), turned so that they never line up with it;
			// damped in slicks with the short waves. They tilt the reflection and the glint only. Read
			// at those scales with the cascade's own slopes, they curve the surface three to seven times
			// as sharply as it does, and the refracted floor, seen through a metre or two of water, broke
			// into crumbs; at 4K every pixel of the island camera's view is under their 4 cm, so that was
			// all the shallows. The floor seen through real ripples that small and that quick is blurred
			// by them, not folded.
			const resolvedSlopes = vec2( slopes ).toVar();
			const near = smoothstep( NEAR_RIPPLE_FADE.from, NEAR_RIPPLE_FADE.to, footprint ).mul( rough ).toVar();
			If( near.greaterThan( 0.002 ), () => {

				const ripple = ( k: number, angle: number ) => {

					const texel = fft.sizes[ FINE ] / k / FFT_SIZE;
					return texture( fft.derivatives, rotate( vLag, angle ).mul( k / fft.sizes[ FINE ] ) ).depth( int( FINE ) )
						.level( max( log2( footprint.div( texel ) ), 0 ) ).xy;

				};
				slopes.addAssign( sum( NEAR_RIPPLES.map( ( r ) => rotate( ripple( r.scale, r.angle ), - r.angle ).mul( r.weight ) ) ).mul( near ) );

			} );
			const toCam = cameraPosition.sub( wp ).toVar();
			const V = toCam.div( length( toCam ) ).toVar();
			// A facet turned away from the eye (a fold of the choppy surface) is bent to just past
			// grazing, not flipped: a flipped normal turns a fold into a white mirror of the sky.
			// The breaker band's normal, interpolated from its vertices, where the surf's face can lean
			// past what slopes describe; the waves' and the rain's slopes ride on it, turned onto it by
			// reoriented normal mapping (Barré-Brisebois and Hill, "Blending in Detail", 2012), as
			// tidewater's water does, so a steep face keeps the sea's texture instead of turning smooth.
			// (kept finite and facing up where the interpolated normal of a folding crest cancels out)
			const bandNormal = vBand.xyz.add( vec3( 0, 1e-3, 0 ) );
			const bandUnit = bandNormal.div( max( length( bandNormal ), 1e-4 ) );
			const base = normalize( mix( vec3( 0, 1, 0 ), normalize( vec3( bandUnit.x, max( bandUnit.y, 0.12 ), bandUnit.z ) ), bandWeight ) ).toVar();
			const onBand = ( n: V3 ) => {

				const t = base.add( vec3( 0, 1, 0 ) ), r = vec3( n.x.negate(), n.y, n.z.negate() );
				return normalize( t.mul( dot( t, r ).div( t.y ) ).sub( r ) );

			};
			// (off the band the base is straight up, and the turn leaves a normal as it is)
			const N0 = onBand( normalize( vec3( slopes.x.negate(), 1, slopes.y.negate() ) ) );
			const unfold = ( n: V3 ) => normalize( n.add( V.mul( max( dot( n, V ).negate().add( 0.03 ), 0 ) ) ) );
			const N = unfold( N0 ).toVar();
			const Nrefracted = unfold( onBand( normalize( vec3( resolvedSlopes.x.negate(), 1, resolvedSlopes.y.negate() ) ) ) ).toVar();
			// the shore's own normal (the surface field's, or the band's), for its foam
			const shoreNormalY = onBand( normalize( vec3( shoreSlopes.x.negate(), 1, shoreSlopes.y.negate() ) ) ).y.toVar();
			const posV = cameraViewMatrix.mul( vec4( wp, 1 ) ).xyz.toVar();
			// The slopes no pixel resolves (UnresolvedSlopes.ts): the slope variance the cascades'
			// filtered reads leave out at this footprint, read from the table by the footprint's axes as
			// the sampler takes them (its level from the short axis or a quarter of the long one, its
			// reads along the long one), along the long axis and across it; the near ripples' share that
			// their explicit level filters out, all of it where they are not added; the slope of Cox and
			// Munk's no read holds (OceanFFT.ts `slopeBudget`); scaled by the gusts and slicks. Two readings of that one distribution:
			// - `viewVar`, the slopes' variance along the view (one axis) of the mean surface, before the
			//   waves' damping: the reflection's lobe, so a lee stands level with the sea
			//   round it. The table's two axes are weighed by the long axis's alignment with the view;
			//   at grazing the footprint's long axis runs along the view, where the reads lose most.
			// - `dampedVar`, the mean square slope over both axes, each cascade's share and the finer
			//   slopes' damped as the waves are (WaveDamping.ts: the depth, the lee and the rock): the
			//   sun's and the moon's glints, whose lobe narrows where the fine waves are damped. An
			//   isotropic lobe, so the two axes are summed.
			const axisX = length( lagDx ), axisY = length( lagDy );
			const major = max( max( axisX, axisY ), 1e-6 ), minor = max( min( axisX, axisY ), 1e-6 );
			const levelFootprint = max( minor, major.div( fft.anisotropy ) ).toVar();
			const ratio = clamp( log2( major.div( levelFootprint ) ), 0, SLOPE_COLUMNS - 1 );
			const lost = lostAt( log2( levelFootprint ), ratio );
			const lostBoth = lost.along.add( lost.across ).toVar();
			const rippleShown = smoothstep( NEAR_RIPPLE_FADE.from, NEAR_RIPPLE_FADE.to, footprint );
			const fineTotal = fft.slopeTotals.x;
			const lostRipples = sum( NEAR_RIPPLES.map( ( r ) => fineTotal.sub( rippleShown.mul( rippleShown ).mul( fineTotal.sub( fineLostAt( log2( footprint.mul( r.scale ) ) ) ) ) ).mul( r.weight ** 2 ) ) ).toVar();
			const sea2 = sea.x.mul( sea.x ).toVar();
			// (the long axis's squared cosine with the view's heading)
			const longAxis = select( axisX.greaterThan( axisY ), lagDx, lagDy );
			const heading = toCam.xz;
			const align = dot( longAxis, heading ).pow( 2 ).div( max( dot( longAxis, longAxis ).mul( dot( heading, heading ) ), 1e-12 ) );
			const viewVar = dot( mix( lost.across, lost.along, align ), vec4( 1 ) ).add( lostRipples.add( fft.slopeTotals.y ).mul( 0.5 ) ).mul( sea2 ).toVar();
			const w2 = vec4( ws[ 0 ], ws[ 1 ], ws[ 2 ], ws[ 3 ] ).pow( 2 ).toVar();
			const dampedVar = dot( lostBoth, w2 ).add( lostRipples.add( fft.slopeTotals.y ).mul( w2.w ) ).mul( sea2 ).toVar();
			const NdV = max( dot( N, V ), 1e-4 ).toVar();
			const Fr = fresnelDielectric( NdV, float( IOR ) ).toVar();
			return { time, wp, footprint, lagDx, lagDy, shoreWave, shoreNormalY, rainGradient, d, sea, rough, slopes, resolvedSlopes, toCam, V, N, Nrefracted, posV, viewVar, dampedVar, NdV, Fr };

		};
		material.fragmentNode = Fn( () => {

			// ---- everything that needs screen-space derivatives, while control flow is still uniform
			// the whitecaps' bubbly mat: two layers of the foam pattern at other scales and angles
			const fuv = vLag.mul( FOAM_SCALE ).toVar();
			const p1 = texture( storm.pattern, fuv ).toVar();
			const p2 = texture( storm.pattern, rotate( fuv, 0.6435 ).mul( 2.37 ).add( vec2( 0.31, 0.77 ) ) ).toVar();
			const { wp, footprint, lagDx, lagDy, shoreWave, shoreNormalY, d, sea, V, N, Nrefracted, posV, toCam, viewVar, dampedVar, NdV, Fr } = surface();
			// the shore foam's pattern lives in world space (SurfFoam.ts): its screen derivatives
			const dPdx = dFdx( wp ).toVar(), dPdy = dFdy( wp ).toVar();
			// The storm foam's texture level: the pixel's area, not its longest side. At grazing angles
			// the longest side is many times the width and would blur the mat into a flat grey film.
			const foamFootprint = max( abs( lagDx.x.mul( lagDy.y ).sub( lagDx.y.mul( lagDy.x ) ) ).sqrt(), 1e-4 ).toVar();
			const jac = d.z.add( 1 ).mul( d.w.add( 1 ) ).toVar();
			const L = shared.sunDir;

			// ---- the key reaching the surface: through the clouds, on every path, and by the shadow's
			// soft read from the vertex stage, whole here (the terms' shares: SHADOW_SOFT_RADIUS)
			const cloudVisibility = sky.cloudVisibility( wp ).toVar();
			// the sea's key: the clouds' own over the land's floor (Sky.ts `seaKeyVisibility`, from the same
			// read); the clouds' own alone is what the deck's gaps let through of the sky (`inAmb`)
			const keyLight = shared.sunColor.mul( mix( sky.seaKeyFloor, float( 1 ), cloudVisibility ) ).toVar();
			const sunLight = keyLight.mul( vKeyShadow ).toVar();
			// the glint's: the key's direct beam alone, the light the cloud scatters on through being
			// diffuse (Sky.ts `cloudDirectVisibility`)
			const glintKey = shared.sunColor.mul( sky.cloudDirectVisibility( wp ) ).mul( vKeyShadow ).toVar();
			// the surface's metering illuminance (lighting/MeterLight.ts): a share of what a white card
			// laid level at the point would meter, the sky's upper hemisphere (its irradiance over pi)
			// and the key by the cosine level ground takes it by (the lifted key's, KeyLift.ts); no
			// reflection, no light from within the water. The key is the colour's (the clouds and the
			// sun's shadow in it). Zero in the ambient-only view, which reads the two terms apart.
			const meterSunTerm = AMBIENT_ONLY ? float( 0 ) : lum( sunLight ).mul( max( liftKeyWorld( L ).y, 0 ) ).mul( 1 / Math.PI );
			meter.assign( meterShare.mul( luminance( shared.skyIrradianceSource ).add( meterSunTerm ) ) );

			// ---- what lies straight behind this pixel (linear depth: view-space z, < -9e4 = sky)
			const z0 = behindViewZ.toVar();
			const skyBehind = z0.lessThan( - 9e4 );
			const ray0 = viewRay( screenUV, cameraProjectionMatrixInverse ).toVar();
			const sv0 = ray0.mul( z0.div( ray0.z ) ).toVar();
			const thick = select( skyBehind, float( 1e4 ), posV.z.sub( sv0.z ) ).toVar(); // view distance from the surface to whatever is behind it

			// ---- whitecaps: where the surface is compressed right now (tidewater's fresh foam), more
			// of them inside gusts, and the windrows' trace of foam; a threshold on the foam pattern so
			// that they grow and tear into lace; far away, the coverage itself. None without a cover:
			// the pattern's peaks reach past the threshold's soft edge, and a faint film of foam, lit as
			// a white scatterer under the full sun, showed as pale blotches a metre across on the calm
			// shallows.
			const fresh = sat( fft.foamBias.sub( 0.15 ).sub( jac ).mul( 2 ) );
			const coverage = sat( fresh.mul( mix( float( 0.5 ), float( 1.5 ), sea.y ) ).add( sea.w.mul( 0.5 ) ).mul( u.foamCoverage ) );
			const threshold = float( 1.05 ).sub( coverage.mul( 1.1 ) );
			const soft = footprint.mul( 0.1 ).add( 0.06 );
			const mat = smoothstep( threshold.sub( soft ), threshold.add( soft ), p1.x.mul( 0.62 ).add( p2.x.mul( 0.38 ) ) ).mul( p1.y.mul( 0.25 ).add( 0.8 ) );
			const foam = mix( mat.mul( smoothstep( 0, 0.05, coverage ) ), coverage.mul( 0.85 ), smoothstep( 0.15, 1.2, footprint ) ).toVar();
			// The shore's foam (ShoreWaves: the white water at the rock, the surf on the beaches) as
			// tidewater's surf foam (SurfFoam.ts), where it lies, in its two quantities: fresh white water
			// (the beaches' bores' and plunges', which the band's parcels carry, and the rock's above
			// SHORE_FRESH) and the foam the water carries (the surface field's); the waves' direction the
			// band's, where it is (the swell's off it), and the water's flow under the foam the
			// shallow-water wave's along it (u = eta sqrt( g / d )); the wave's own normal from the shore
			// field's slopes. (the clear face of a plunging wave keeps most of the foam carried by the
			// water off it, not its own white water; some of the lace of the wave before is drawn up the
			// face: tidewater's share)
			const fieldFoam = sat( shoreWave.w.mul( u.shoreFoam ) ).toVar();
			const whiteWater = max( sat( vFace.y.mul( u.shoreFoam ) ), smoothstep( SHORE_FRESH, 1, fieldFoam ) ).toVar();
			const carried = fieldFoam.mul( float( 1 ).sub( vFace.x.mul( 0.72 ) ) ).toVar();
			const white = max( whiteWater, carried ).toVar();
			const depth = shared.waterLevel.sub( floorHeight( wp.xz ) ).toVar();
			const seaDepth = max( depth, 0.3 );
			const along = vWave.xy.add( shoreWaves.direction.mul( float( 1 ).sub( vBand.w ) ) ).toVar();
			const waveDir = along.div( max( length( along ), 1e-5 ) ).toVar();
			const flow = waveDir.mul( shoreWave.x.mul( sqrt( float( 9.81 ).div( seaDepth ) ) ) );
			const shoreLook = surfFoamShading( {
				lace: flowLace( laceTexture(), shared.time ), P: wp, dPdx, dPdy, coverage: max( foam, white ), foam, footprint, bubbles: p1.y,
				fresh: whiteWater, carried, surf: smoothstep( 0, 0.04, white ),
				normal: N, baseNormalY: shoreNormalY, dir: waveDir, flow, sunDir: L,
			} );
			foam.assign( shoreLook.foam );
			// The surf's water (tidewater's surf-zone medium, `SURF_WATER`): the bubbles the breakers mix
			// down behind the white water, off the clear face, and the sediment the bores stir up over
			// the shallows, both where the shore field's foam marks the water the waves have worked.
			const shoreFoam = sat( max( vFace.y, shoreWave.w ) );
			const aeration = sat( shoreFoam.mul( SURF_WATER.bubbles ) ).mul( float( 1 ).sub( vFace.x ) ).mul( smoothstep( - 0.1, 0.3, depth ) ).toVar();
			const turbidity = float( 1 ).sub( smoothstep( 1.2, 4.5, depth ) ).mul( smoothstep( - 0.2, 0.15, depth ) ).mul( sat( shoreFoam.mul( SURF_WATER.sediment ) ) ).toVar();

			// ---- roughness: the slopes no pixel resolves, damped as the waves are (`surface`'s
			// `dampedVar`), over the base (the mean square slope over both axes is Beckmann's alpha^2
			// itself; the moon's alpha takes twice it, of a smaller share of those slopes: MOON_UNRESOLVED)
			const alpha2 = u.roughness.mul( u.roughness ).add( dampedVar.mul( mix( float( 2 * MOON_UNRESOLVED ), float( 1 ), keyChroma ) ) ).add( foam.mul( 0.2 ) ).add( aeration.mul( SURF_WATER.roughness ) ).toVar();

			// ---- reflection
			const Rraw = reflect( V.negate(), N ).toVar();
			// The mean surface's reflection over the slopes the pixel does not resolve (REFLECTION_LOBE):
			// the slopes' spread along the view, the visible facets' mean cosine, the lobe's lift, width
			// and shadowing (whose mean Fresnel the water's blend takes below).
			const cosMean = max( V.y, 1e-4 ).toVar();
			const { facetFresnel, lift, lobeW, rise, lobeShadow } = reflectionLobe( viewVar, cosMean, lobeSlopeScale, lobeLift, ( c ) => fresnelDielectric( c, float( IOR ) ) );
			// The pixel's own mirror, lifted as the mean surface's lobe is; its share over the horizon
			// reads the sky over the lobe's width, the rest meets other waves and takes the darkened
			// horizon (and a sheet of water thinner than a quarter metre keeps the sky).
			const lobeUp = min( Rraw.y.add( lift ), 1 ).toVar();
			const thickness = wp.y.sub( floorHeight( wp.xz ) ).toVar();
			const skyShare = max( normalCdf( lobeUp.div( rise ) ), smoothstep( 0.25, 0.06, thickness ) ).toVar();
			// The lobe's direction, lifted, and where the sea's mirror (SeaMirror.ts) shows it: a
			// direction projects through the mirror camera as a point at infinity (w = 0). Its level
			// in the mirror's mips: the lobe's width there (no wider than its height over the horizon,
			// as in the panorama) or the pixel's own spread over the image, whichever is wider. The
			// mirror's share fades out where the lobe is too wide for the mirror's levels (MIRROR_LOD)
			// or the direction leaves its image (MIRROR_EDGE), and the panorama takes the rest.
			const skyY = max( lobeUp, 0.004 ).toVar();
			const skyAcross = normalize( Rraw.xz.add( vec2( 1e-5, 0 ) ) ).mul( sqrt( float( 1 ).sub( skyY.mul( skyY ) ) ) );
			const skyDir = vec3( skyAcross.x, skyY, skyAcross.y ).toVar();
			const skyClip = mirror.viewProjection.mul( vec4( skyDir, 0 ) ).toVar();
			const skyUv = mirrorUv( skyClip ).toVar();
			// (the spread taken in uniform control flow, before the branches)
			const spread = length( fwidth( skyUv ).mul( mirror.size ) ).toVar();
			const skyLod = log2( max( max( min( lobeW, skyY ).mul( mirror.focal ), spread ), 1 ) ).toVar();
			const mirrorShare = smoothstep( MIRROR_LOD.far, MIRROR_LOD.far - 1, skyLod ).mul( mirrorInside( skyUv ) )
				.mul( select( skyClip.w.greaterThan( 1e-4 ), mirror.on, float( 0 ) ) ).toVar();
			const skyReflection = vec3( 0 ).toVar();
			// (a share under a thousandth reads no sky)
			If( skyShare.greaterThan( 1e-3 ), () => {

				const panorama = vec3( 0 ).toVar();
				If( mirrorShare.lessThan( 1 ), () => {

					const mip = log2( max( min( lobeW, skyY ).div( panoramaTexel ), 1 ) );
					panorama.assign( sky.sample( skyDir, mip ) );

				} );
				const seen = sceneUnits( ( texture( mirror.sky, skyUv ).level( skyLod ) as unknown as V4 ).rgb );
				skyReflection.assign( mix( panorama, seen, mirrorShare ) );

			} );
			// (the band at the mirror's own elevation, what the flat sea here reflects)
			const horizon = sky.sampleBackground( normalize( vec3( Rraw.x, V.y, Rraw.z ).add( vec3( 1e-5, 0, 0 ) ) ), float( HORIZON_MIP ) );
			const bandRamp = smoothstep( 0, REFLECTION_BAND.ramp, V.y ).toVar();
			// (a low sun's lift of the sky's light, shared.ts `skyLift`, by the band's ramp: the far sea
			// keeps the band it mirrors and stays under the sky over the horizon; written 1 + ( lift - 1 )
			// ramp, exactly 1 where there is no lift)
			// (the night sky as the dome draws it, shared.ts `seenNight`, faded in with the distance:
			// the far sea meets the seen sky at the horizon, the near sea keeps the light the sky
			// sheds; written 1 + ( seen - 1 ) fade, exactly 1 by day)
			const seenSky = shared.seenNight.sub( 1 ).mul( smoothstep( SEEN_SKY.near, SEEN_SKY.far, length( toCam ) ) ).add( 1 );
			const refl = mix( horizon.mul( BELOW_HORIZON ), skyReflection, skyShare )
				.mul( shared.skyLift.sub( 1 ).mul( bandRamp ).add( 1 ) ).mul( seenSky ).toVar();
			// What stands above the sea, from the mirror (SeaMirror.ts), premultiplied by its coverage,
			// over the sky's reflection. The flat sea's mirror at this pixel is the mirror camera's pixel
			// through the surface point brought down to the sea's level (`flat`; the point itself on a
			// level sea). Not the displaced point: in a trough by a cliff, the mirror camera's ray
			// through it meets the cliff under the sea, which the mirror clips. Nor where the view ray
			// meets the level: past a crest by a cliff, that point lies behind the cliff's face. The
			// lobe's direction is followed from the point to what it meets, and the mirror read where it
			// lands. What it meets lies on the mirror's segment from `flatUv` (met at once) to `farUv`
			// (never met): its distance is found in two steps of the distances' mip levels, each the
			// mean over what drew (the sum by the coverage, which the two images' levels average
			// alike). First at the segment's middle, at the level that covers it; then where that
			// lands, at the level of the lobe. One texel's distance in place of them, which hits a
			// culm or the gap beside it, moved the reflection of whole columns at a time: straight
			// bars over the waves. The distance is exact for an upright face (the cliffs', the culms'
			// and the islanders' by the water); a surface of another slope is read a little off.
			// Where the mirror drew nothing near the segment, the ray is followed far out.
			// The colour and the coverage are both the landing point's, at one level: the lobe's width
			// there, seen from the mirror camera. A coverage read finer than the colour flickers from
			// facet to facet, all cover or none. Near the waterline the footprint reaches the mirror's
			// empty side, where it clips what is under the sea, and loses coverage there: that share
			// of it (`cut`, by the landing point's height over the sea in the footprint's widths)
			// takes the flat sea's mirror, or rows of sky would cross the cliffs' feet.
			const flat = wp.mul( vec3( 1, 0, 1 ) ).add( vec3( 0, shared.waterLevel, 0 ) ).toVar();
			const flatUv = mirrorUv( mirror.viewProjection.mul( vec4( flat, 1 ) ) ).toVar();
			const flatSpread = length( fwidth( flatUv.mul( mirror.size ) ) ).toVar();
			If( mirror.on.greaterThan( 0.5 ), () => {

				const image = ( uv: V2, level: F ) => texture( mirror.colour, uv ).level( level ) as unknown as V4;
				const distance = ( uv: V2, level: F, coverage: F ) => ( texture( mirror.distance, uv ).level( level ) as unknown as V4 ).x.div( max( coverage, 1e-4 ) );
				const run = sqrt( max( float( 1 ).sub( V.y.mul( V.y ) ), 0 ) ).div( max( length( skyDir.xz ), 0.05 ) ).toVar();
				const near = length( flat.sub( mirror.position ) ).toVar();
				const reachTo = ( d: F ) => max( d.sub( near ), 0 ).mul( run );
				const at = ( along: F ) => flat.add( skyDir.mul( along ) );
				const uvOf = ( p: V3 ) => mirrorUv( mirror.viewProjection.mul( vec4( p, 1 ) ) );
				// (the footprint of the lobe, in the mirror's pixels, where the ray has gone this far)
				const footprint = ( along: F ) => max( max( along.mul( lobeW ).mul( mirror.focal ).div( max( length( at( along ).sub( mirror.position ) ), 1e-3 ) ), flatSpread ), 1 );
				const farUv = uvOf( at( float( MIRROR_FAR ) ) ).toVar();
				const span = length( farUv.sub( flatUv ).mul( mirror.size ) ).toVar();
				const midUv = mix( flatUv, farUv, 0.5 ).toVar();
				const wideLevel = min( log2( max( span.mul( 0.5 ), 1 ) ), MIRROR_LOD.far ).toVar();
				const wide = image( midUv, wideLevel ).a.toVar();
				const first = mix( float( MIRROR_FAR ), reachTo( distance( midUv, wideLevel, wide ) ), step( 1e-3, wide ) ).toVar();
				const firstUv = uvOf( at( first ) ).toVar();
				const closeLevel = min( log2( footprint( first ) ).add( 1 ), MIRROR_LOD.far ).toVar();
				const close = image( firstUv, closeLevel ).a.toVar();
				const across = mix( first, reachTo( distance( firstUv, closeLevel, close ) ), step( 1e-2, close ) ).toVar();
				const landing = at( across ).toVar();
				const landingUv = uvOf( landing ).toVar();
				const width = footprint( across ).toVar();
				const landingLod = min( log2( width ), MIRROR_LOD.far ).toVar();
				const above = image( landingUv, landingLod ).mul( mirrorInside( landingUv ) ).toVar();
				const height = skyDir.y.mul( across ).mul( mirror.focal ).div( max( length( landing.sub( mirror.position ) ), 1e-3 ) );
				const cut = max( float( 1 ).sub( max( height, 0 ).div( width ) ), 0 ).mul( float( 1 ).sub( above.a ) );
				const under = image( flatUv, landingLod ).mul( mirrorInside( flatUv ).mul( cut ) );
				const objects = above.add( under ).toVar();
				refl.assign( refl.mul( float( 1 ).sub( objects.a ) ).add( sceneUnits( objects.rgb ) ) );

			} );
			refl.mulAssign( u.reflection );

			// ---- the key's specular: Beckmann's (Gaussian) distribution of the slopes' alpha^2 under
			// the sun and the moon; under the sun with Beckmann's own Smith shadowing (smithG1 per axis
			// of spread sqrt( alpha^2 / 2 ), separable), under the moon with GGX's visibility and a soft
			// ceiling, the values set for the moon (MOON_UNRESOLVED, MOON_KNEE); the shadowed light above
			const H = normalize( L.add( V ) );
			const NdL = max( dot( N, L ), 0 ).toVar();
			const NdH = max( dot( N, H ), 0 ).toVar();
			const sBeckmann = sqrt( alpha2.mul( 0.5 ) ).toVar();
			const vBeckmann = smithG1( NdL, sBeckmann ).mul( smithG1( NdV, sBeckmann ) ).div( max( NdL.mul( NdV ).mul( 4 ), 1e-5 ) );
			const spec = D_Gaussian( NdH, alpha2 ).mul( mix( V_SmithGGX( NdL, NdV, alpha2 ), vBeckmann, keyChroma ) )
				.mul( fresnelDielectric( max( dot( V, H ), 0 ), float( IOR ) ) ).mul( NdL );
			// (physically a glint is some 1e5 times the sky; held inside half float's range)
			const glintLight = mix( vec3( luminance( glintKey ) ), glintKey, keyChroma ).toVar();
			const glint = min( spec, 400 ).toVar();
			const knee = mix( float( MOON_KNEE ), float( 0 ), keyChroma );
			const sunSpec = glintLight.mul( glint.div( glint.mul( knee ).add( 1 ) ) ).toVar();

			// ---- refraction: the waves' disturbance of what lies straight behind (WAVE_REFRACTION).
			// The view ray refracted through the waves and through a level sea (Snell; each kept heading
			// down where a coarse crest would turn it up), followed down to one depth of water; the
			// pixel moved by the difference of their ends on the screen.
			const heading = ( T: V3 ) => normalize( vec3( T.x, min( T.y, - 0.08 ), T.z ) );
			const Tv = heading( refract( V.negate(), Nrefracted, 1 / IOR ) ).toVar();
			const Tl = heading( refract( V.negate(), vec3( 0, 1, 0 ), 1 / IOR ) ).toVar();
			const tDown = max( Tv.y.negate(), 0.04 ).toVar(), tDownLevel = max( Tl.y.negate(), 0.04 ).toVar();
			const onScreen = ( q: V2 ) => q.x.greaterThan( 0 ).and( q.x.lessThan( 1 ) ).and( q.y.greaterThan( 0 ) ).and( q.y.lessThan( 1 ) );
			const behind = ( z: F ) => posV.z.sub( z ).greaterThan( WATER_BEHIND );
			const ends = ( depth: F ) => {

				const h = min( max( depth, 0 ), WAVE_REFRACTION.depth );
				const waves = projectView( cameraViewMatrix.mul( vec4( wp.add( Tv.mul( h.div( tDown ) ) ), 1 ) ).xyz, cameraProjectionMatrix );
				const level = projectView( cameraViewMatrix.mul( vec4( wp.add( Tl.mul( h.div( tDownLevel ) ) ), 1 ) ).xyz, cameraProjectionMatrix );
				return vec2( screenUV ).add( waves.sub( level ) );

			};
			// a read at q: its view z, its world point, and whether it serves (on the screen, behind the
			// surface and under the water)
			const read = ( q: V2 ) => {

				const z = sceneViewZ( q ).toVar();
				const at = worldAt( q, z ).toVar();
				return { z, at, serves: onScreen( q ).and( behind( z ) ).and( at.y.lessThan( wp.y ) ) };

			};
			// straight behind: the farthest of the pixel's samples (the sky: deep water)
			const atBehind = worldAt( screenUV, z0 ).toVar();
			const uvMoved = ends( select( skyBehind, float( 1e4 ), wp.y.sub( atBehind.y ) ) ).toVar();
			const found = read( uvMoved );
			const uvF = select( found.serves, uvMoved, screenUV );
			const zF = select( found.serves, found.z, z0 );
			const atF = select( found.serves, found.at, atBehind );
			const sceneCol = sceneAt( uvF ).toVar();
			// the path through the water to the point read: its depth under the surface down the
			// refracted view, the longest where it reads the sky
			const pathLen = select( zF.lessThan( - 9e4 ), float( 400 ), clamp( wp.y.sub( atF.y ).div( tDown ), 0, 400 ) ).toVar();
			// Light through a thin crest (CREST_PATH): where the refracted view leaves the wave through
			// its back before it meets the floor, it reads the sky behind the wave, through that much
			// water. Marched seaward across the wave over the shore field's heights in three growing
			// steps.
			const crestPath = float( 1e4 ).toVar();
			const outward = dot( Tv.xz, waveDir ).negate().toVar();
			If( vBand.w.greaterThan( 0.05 ).and( outward.greaterThan( 0.05 ) ).and( depth.lessThan( CREST_PATH.depth ) )
				.and( shoreWave.x.greaterThan( vWave.z.mul( CREST_PATH.height ) ) ).and( vWave.w.greaterThan( CREST_PATH.b ) ), () => {

				// the ray's height over the water at each step across (> 0: it has left the wave)
				const rise = Tv.y.div( outward ).toVar();
				const [ g0, g1, g2 ] = CREST_PATH.steps.map( ( reach ) =>
					rise.mul( reach ).add( shoreWave.x ).sub( shoreWaves.surfaceAt( wp.xz.sub( waveDir.mul( reach ) ), shared.time ).x ).toVar() );
				const [ r0, r1, r2 ] = CREST_PATH.steps;
				const across = ( before: F, after: F, from: number, to: number ) => mix( float( from ), float( to ), sat( before.negate().div( max( after.sub( before ), 1e-4 ) ) ) );
				crestPath.assign( select( g0.greaterThan( 0 ), float( 0 ), select( g1.greaterThan( 0 ), across( g0, g1, r0, r1 ),
					select( g2.greaterThan( 0 ), across( g1, g2, r1, r2 ), float( 1e4 ).mul( outward ) ) ) ).div( outward ) );

			} );
			If( crestPath.lessThan( pathLen ), () => {

				// (the ray leaves the back of the wave upward, about as it entered the face)
				sceneCol.assign( sky.sampleBackground( normalize( vec3( Tv.x, max( abs( Tv.y ), 0.03 ), Tv.z ) ) ) );
				pathLen.assign( crestPath );

			} );

			// ---- the water body: Lee et al.'s shallow-water model along the refracted view (WATER_BODY)
			// (the body's light: its share of the shadow, SHADOW_BODY)
			const bodyShare = mix( float( 1 ), float( SHADOW_BODY ), smoothstep( ...SHADOW_BODY_DEPTH, thickness ) );
			const bodyLight = keyLight.mul( mix( float( 1 ), vKeyShadow, bodyShare ) ).toVar();
			// (the surf's water adds its sediment's absorption and backscattering and its bubbles'
			// backscattering: SURF_WATER)
			const sigA = shared.sigA.add( u.surfSediment.absorption.mul( turbidity ) );
			const bb = shared.bb.add( u.surfSediment.backscatter.mul( turbidity ) ).add( u.surfBubbles.mul( aeration ) );
			const kappa = sigA.add( bb ).toVar();
			const ub = bb.div( kappa ).toVar();
			const rrsDeep = ub.mul( WATER_BODY.rrs[ 1 ] ).add( WATER_BODY.rrs[ 0 ] ).mul( ub ).toVar();
			const duColumn = sqrt( ub.mul( WATER_BODY.column[ 1 ] ).add( 1 ) ).mul( WATER_BODY.column[ 0 ] ).toVar();
			const duFloor = sqrt( ub.mul( WATER_BODY.floor[ 1 ] ).add( 1 ) ).mul( WATER_BODY.floor[ 0 ] ).toVar();
			const Ls = refract( L.negate(), vec3( 0, 1, 0 ), 1 / IOR ).negate().toVar(); // toward the sun from under the water
			const muS = max( Ls.y, 0.1 ).toVar(), muV = max( Tv.y.negate(), 0.15 ).toVar();
			const depthV = pathLen.mul( muV ).toVar(); // the water's depth under the surface along the view
			// the sun's light into the water: the key's share through a level surface (1 - F times the
			// refracted beam's cosine over its area); times the refracted sun's cosine, the irradiance just
			// under the surface, E_d( 0- )
			const sunIn = bodyLight.mul( float( 1 ).sub( fresnelDielectric( max( L.y, 0.02 ), float( IOR ) ) ) ).mul( refractedSunBeamScaleNode( L ) );
			const edSun = sunIn.mul( muS ).toVar();
			// the sky's, pi times its radiance's mean (`skyIrradianceSource` is E / pi), through the
			// surface at its diffuse transmittance (SKY_INTO_WATER): the sky as the surface sees it and
			// reflects it, under a deck too
			const edSky = shared.skyIrradianceSource.mul( PI * SKY_INTO_WATER ).toVar();
			// the floor through the column: Lee's floor term (WATER_BODY), from its one sharp image
			const floorSeen = sceneCol.mul( exp( kappa.mul( duFloor ).mul( pathLen ).negate() ) ).toVar();
			const bodySun = edSun.mul( rrsDeep ).mul( float( 1 ).sub( exp( kappa.mul( depthV.div( muS ).add( duColumn.mul( pathLen ) ) ).negate() ) ) ).toVar();
			const bodySky = edSky.mul( rrsDeep ).mul( float( 1 ).sub( exp( kappa.mul( depthV.mul( SKY_PATH ).add( duColumn.mul( pathLen ) ) ).negate() ) ) ).toVar();
			// (the radiance under the surface leaves it at 1 / n^2; the surface's 1 - F is the blend's below)
			const transmitted = floorSeen.add( bodySun ).add( bodySky ).mul( 1 / ( IOR * IOR ) ).toVar();

			// ---- foam: a bright diffuse scatterer (albedo 0.85) under the wrapped sun and the sky
			const foamLight = keyLight.mul( min( vKeyShadow.mul( FOAM_SHADOW_GAIN ), 1 ) );
			// (the shore's foam lit as tidewater's surf foam: SurfFoam.ts `surfFoamLight`)
			const foamLit = mix( foamLight.mul( max( dot( N, L ), 0 ).mul( 0.75 ).add( 0.25 ) ).div( PI ).add( shared.skyIrradianceSource.mul( 0.95 ) ).mul( 0.85 ),
				surfFoamLight( shoreLook, N, L, V, foamLight, shared.skyIrradianceSource, wp ), shoreLook.surf ).toVar();
			// (the mean Fresnel over the visible facets, shadowed: REFLECTION_LOBE)
			const meanFresnel = Fr.mul( facetFresnel.div( fresnelDielectric( cosMean, float( IOR ) ) ) ).mul( lobeShadow ).toVar();
			const water = mix( transmitted, refl, meanFresnel ).add( sunSpec );
			const col = mix( water, foamLit.mul( u.foamIntensity ).add( sunSpec.mul( 0.05 ) ), sat( foam ) ).toVar();
			// (temporal modes) the glints' reactive weight: their luminance against a white diffuse
			// surface under the same sun and sky (the note at the top)
			const reactive = TEMPORAL ? smoothstep( reactiveUniforms.glintFrom, reactiveUniforms.glintTo, lum( glintLight.mul( glint ) )
				.div( max( lum( shared.skyIrradianceSource.add( sunLight.mul( max( L.y, 0 ) ).div( PI ) ) ), 1e-6 ) ) ).mul( reactiveUniforms.glintMax ) : null;

			// Whitecaps in a storm (Tessendorf's choppy-wave criterion: the horizontal Jacobian of the
			// summed cascades nears a fold). StormSea integrates where the steepest crests break and
			// the foam that trails behind a breaker and fades over seconds; this pixel's own fold
			// sharpens the crest inside the breaking cells it reports. Two looks, as on a real sea:
			// at the crest a dense bubbly mat (tidewater's WaterSurface thresholds it by the fresh
			// breaking, so it grows and tears with ragged, soft edges), behind it a marbled lace of
			// veins around dark open cells, drawn out along the wind, whose veins thin as the foam
			// decays. Old foam never closes back into a mat, so between the crests the sea stays dark.
			If( shared.storm.greaterThan( 0.001 ), () => {

				const fold = jac;
				const wind = shared.wind.direction;
				const along = dot( vLag, wind ).toVar(), across = dot( vLag, vec2( wind.y.negate(), wind.x ) ).toVar();
				const field = storm.foamAt( vLag, foamFootprint ).toVar(); // persistent, breaking, weight
				const scale = storm.patternScale;
				const patternLevel = log2( max( foamFootprint.mul( scale ).mul( storm.patternSize ), 1e-4 ) ).toVar();
				const streakLevel = log2( max( foamFootprint.mul( 0.11 ).mul( storm.patternSize ), 1e-4 ) ).toVar();
				// Large soft patches (the pattern's mottling, some 250 m across) stand in for the
				// field's wave groups beyond its window, where only this pixel's fold can find a crest.
				const patches = texture( storm.pattern, vLag.mul( 0.004 ).add( 0.37 ) ).level( streakLevel.sub( 4.8 ).max( 0 ) ).z.toVar();
				const farCrest = clamp( float( 0.88 ).sub( fold ).mul( 6 ), 0, 1 ).mul( smoothstep( 0.5, 0.62, patches ) )
					.mul( float( 1 ).sub( field.z ) ).mul( 0.75 );
				const sharpen = smoothstep( 1.0, 0.78, fold );
				const aged = clamp( field.x.mul( field.z ).mul( storm.coverage ), 0, 1 ).toVar();
				// The mat covers the breaking crest and, for a second or so after it has passed, the
				// thick foam it left (the field's foam stays near 1 there) before that tears into lace.
				const crest = clamp( max( max( field.y.mul( field.z ).mul( sharpen.mul( 0.8 ).add( 0.6 ) ), smoothstep( 0.55, 1, aged ).mul( 0.8 ) ),
					farCrest ).mul( storm.coverage ), 0, 1 ).toVar();
				const soft = foamFootprint.mul( 0.1 ).add( 0.07 ).toVar();
				// The mat: two layers of the pattern at different scales and angles (explicit levels
				// from the footprint, since this is a branch). Thin at its torn edges, dense inside.
				const fuv = vLag.mul( scale ).toVar();
				const p1 = texture( storm.pattern, fuv ).level( patternLevel ).toVar();
				const merged = quality.stormFoam === 'merged';
				let matPattern: F = p1.x;
				if ( ! merged ) {

					const r2 = vec2( fuv.x.mul( 0.8 ).sub( fuv.y.mul( 0.6 ) ), fuv.x.mul( 0.6 ).add( fuv.y.mul( 0.8 ) ) );
					const p2 = texture( storm.pattern, r2.mul( 2.37 ).add( vec2( 0.31, 0.77 ) ) ).level( patternLevel.add( Math.log2( 2.37 ) ) ).toVar();
					matPattern = p1.x.mul( 0.62 ).add( p2.x.mul( 0.38 ) );

				}
				const threshold = float( 1.02 ).sub( crest.mul( 0.78 ) );
				const mat = smoothstep( threshold.sub( soft ), threshold.add( soft ), matPattern )
					.mul( smoothstep( threshold, threshold.add( 0.25 ), matPattern ).mul( 0.35 ).add( 0.65 ) ).mul( 0.95 );
				// The lace, stretched 2.4 times along the wind. A vein's width follows the foam left;
				// a thin film of bubbles lets the water show through, so lace is never fully opaque.
				// (Merged, the mat's own fetch carries the lace, unstretched.)
				const lscale = scale * 1.1;
				const lace = merged ? p1.y : texture( storm.pattern, vec2( along.mul( lscale / 2.4 ), across.mul( lscale ) ).add( vec2( 0.13, 0.58 ) ) )
					.level( patternLevel.add( Math.log2( 1.1 ) ) ).y;
				const veinWidth = aged.mul( 0.5 ).toVar();
				const veinOpacity = aged.mul( 0.45 ).add( 0.4 ).mul( smoothstep( 0.02, 0.12, aged ) ).toVar();
				const veins = smoothstep( float( 1 ).sub( veinWidth ).sub( soft ), float( 1 ).sub( veinWidth ).add( soft ), lace ).mul( veinOpacity );
				// At a distance the pattern averages out: the veins become their mean coverage, and the
				// mat the crest itself, sharpened so that a distant whitecap stays a small white fleck
				// on its crest rather than a grey film.
				const laceMean = veinWidth.mul( veinOpacity ).mul( 0.5 );
				const far = smoothstep( 0.15, 1.2, foamFootprint ).toVar();
				const near = max( mix( mat, smoothstep( 0.08, 0.6, crest ).mul( 0.85 ), far ), mix( veins, laceMean, far ) );
				// Fine streaks a few tens of metres long where foam has been, and far out in the rough
				// patches between, where they are what is left of the whitecaps.
				const streak = texture( storm.pattern, vec2( along.mul( 0.012 ), across.mul( 0.11 ) ) ).level( streakLevel ).w;
				const rough = float( 1 ).sub( smoothstep( 0.8, 1.02, fold ) );
				const streaks = smoothstep( 0.6, 0.78, streak )
					.mul( clamp( aged.mul( 1.2 ).add( rough.mul( smoothstep( 0.5, 0.62, patches ) ).mul( 0.3 ) ), 0, 1 ) ).mul( 0.25 );
				const foam = clamp( max( near, streaks ).mul( smoothstep( 0, 0.6, shared.storm ) ), 0, 0.95 );
				// A diffuse off-white lit by the scene's key light (shadowed by the island and the clouds)
				// and by the sky, like the island's surfaces: dark under a storm sky and at night. A
				// lightning flash multiplies the sky fill several times over; on foam alone that turns the
				// sea into white confetti, so the foam follows the flash only by its square root.
				const fill = max( shared.skyFill, 1 );
				const wrap = max( dot( N, L ), 0 ).mul( 0.75 ).add( 0.25 );
				const lit = shared.skyIrradianceSource.div( fill.sqrt() ).add( sunLight.mul( wrap ).div( PI ) ).mul( storm.albedo );
				col.assign( mix( col, lit, foam ) );

			} );

			// soften the line where the surface cuts the rock (no hard seam); behind rock: the rock
			const edge = select( skyBehind, float( 1 ), smoothstep( 0, 0.06, thick ) ).toVar();
			If( edge.lessThan( 1 ), () => {

				col.assign( mix( sceneAt( screenUV ), col, edge ) );

			} );
			return vec4( min( col, vec3( 16000 ) ), reactive ?? 1 );

		} )();
		// the scene target's other outputs (Motion.ts `outputStruct`): under the temporal modes the
		// velocity, the camera's motion and the waves' (their previous position, above), and the
		// glints' reactive weight (the shading's alpha under the temporal modes); the metering
		// illuminance of the surface (above)
		const shade = material.fragmentNode as V4;
		material.fragmentNode = outputStruct( vec4( shade.xyz, 1 ), motionNode( 'water', shade.w ), meter );
		material.userData.motion = 'animated';
		material.side = THREE.DoubleSide;
		return material;

	}

	// per frame, before the water draw
	prepare(): void {

		// the temporal modes' step of the clock, once per rendered frame (after Motion.ts began it)
		if ( TEMPORAL && this.clock.frame !== motionState.frame ) {

			const time = this.inputs.shared.time.value, step = time - this.clock.time;
			const continuous = this.clock.frame === motionState.frame - 1 && ! motionState.cut && step >= 0 && step <= MAX_MOTION_STEP;
			this.step.value = continuous ? step : 0;
			this.shoreHistory.value = this.step.value > 0 ? 1 : 0;
			this.ownMotion.value = debugFlags.mv.sea === false ? 0 : 1;
			this.clock.frame = motionState.frame;
			this.clock.time = time;

		}

	}

}
