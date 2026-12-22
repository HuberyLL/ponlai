// Runtime switches for timing a change inside one page, exposed in debug builds.
//
// Debug builds expose them as window.__PONLAI__.flags. An optimisation under development keeps its
// old path and reads a flag where it chooses between the two, every frame:
//
//   import { debugFlags } from './DebugFlags.ts';
//   const mesh = debugFlags.lowPolyGrass ? newGrass : oldGrass;   // or skip a pass, pick a material
//
// and tools/render/profile-frame.mjs flips it every few frames with --toggle "s.flags.lowPolyGrass = on",
// after warming both paths, to A/B it in seconds without a reload. A shader change keeps both
// materials (or both nodes) built and swaps them on the flag, rather than branching inside one
// shader, so each side runs its own pipeline. A missing flag reads as undefined: the old path
// while a change is under development. Once an optimisation ships, a missing flag must mean the
// shipped path, so its flag either selects the old path only on an explicit `false`
// (`flags.seaMirror = false`) or is named for the old path (`flags.skyWholeBake = true`); the code
// that reads the flag says which. --toggle sets the flag explicitly on both sides either way.
//
// docs/reference/url-options.md explains the flags for a page's address: the lighting layer's
// views, the ambient volume's, the local lights', the ambient occlusion's, the meadow's and the
// display's. The others, each unless said otherwise read every frame and on unless false, so
// --toggle "s.flags.<name> = on" times what it switches:
// - `mv` holds the temporal modes' motion vector sources (packages/render/post/Motion.ts):
//   `flags.mv.camera = false` leaves the camera's motion out of every surface's velocity, as
//   MV-UNIT compares a source on against off. `camera` and `object` (an object's world matrix) are
//   read by Motion.ts; `skin`, `wind`, `sea` and `foam` by the movers that write those motions
//   (`wind`: the vegetation's materials, through WindMotion.ts, rebuild without the previous sway,
//   so a --toggle of it also times that sway).
// - Under aa=taa: `fsrMipBias = false` holds the terrain's mip bias at none (post/fsr3/MipBias.ts);
//   `fsrAutoReactive = true` builds and runs FSR's reactive-mask generator
//   (post/fsr3/Fsr3Upscaler.ts, read at load; off unless true); `fsrJitterSign` and
//   `fsrMotionScale` (numbers, 1 unless set) multiply the jitter offset and the motion vector scale
//   FSR is given (the conventions' checks: -1 tells FSR the wrong jitter sign). `fsrSkip<Pass> =
//   true` (the pass's graph name less `fsr3`, as `fsrSkipLumaInstability`) skips that FSR pass: at
//   load its outputs keep their cleared 0s (an ablation's clip).
// - `scaleByCompletion = false` steers the dynamic scale by the GPU's busy time alone, not by when
//   each frame's work completed (post/DynamicResolution.ts, Completion).
// - `drawCull = false` lists every draw that a test of its own would leave out of a view (the
//   plants' empty levels, three/DrawingPipeline.ts). `plantCullPass = false` culls each plant kind
//   in a compute pass of its own instead of every kind a render draws in one
//   (vegetation/PlantInstances.ts `cullListed`).
// - `windFreeze = true` holds the vegetation's wind while the scene clock runs (Wind.ts): the
//   plants stand in one pose with no motion, for clips where only the shadows or the jitter should
//   move.
// - `trample = false` leaves the islanders' trail through the meadow (world/Trample.ts) out when
//   set at load (no displacement field, no sprites, the blades read none), and empties its walkers
//   when set at run time.
// - Read whenever the sky tracks the clock: `skyGain = false` leaves the sun's in-scattered sky
//   light as the atmosphere gives it (sky/Sky.ts `look.skyLight`; it shows an environment bake
//   later, `refreshEnvironment()` while paused), `lowKey = false` the low sun's key as its
//   transmittance gives it (look/SkyLook.ts `lowKey`), `clearSky = false` the clear day's sky light
//   without its gain against the key (sky/Sky.ts `look.clearSky`; an environment bake later).
//   `keyLift = false` keeps the direct light and the sun's shadows on the low key's own direction
//   (lighting/KeyLift.ts), read at each publish of the lighting.
// - `grassSunMap = false` (at load) keeps the sun's shadow map off the blades, their own shades
//   kept (world/Grass.ts). `grassMask = 'lean'` is `'exact'` with each leaf's lean in green and
//   blue (tools/island/meadow-light.mjs).
// - `ambientRelight = false` (or 0) skips the ambient light's relight (lighting/AmbientRelight.ts):
//   the output keeps the last frame's; the first relight runs whatever the flag, so off at load
//   keeps the first relight's.
// - `ssShadow = false` (at load) builds the meadow's screen-space shadows over the vegetation's
//   depth alone (post/MeadowShadows.ts `SS_SHADOW`); at run time `ssShadow` (true or false)
//   overrides the tier's `contactShadows`: off, the opaque scene's depth stays out of the shadows,
//   its prepass skipped unless the occlusion runs, and the receivers other than the meadow read 1.
//   `meadowShadows` at run time overrides the tier's setting the same way (`meadowShadowsOn`).
// - `hazeKernels = false` skips the volumetric haze's two kernels (weather/VolumetricHaze.ts): the
//   composite then reads the volumes as they last were. `fallingLeaves = false` skips the falling
//   leaves' pass and hides them (world/FallingLeaves.ts). `cloudHazeEnd = false` marches the low
//   deck's view through its whole shell instead of ending where the haze closes
//   (sky/CloudKernels.ts `makeMarch`; the haze's copy of its medium, weather/VolumetricHaze.ts
//   `prepareMedium`).

import { settings } from '../Settings.ts';

export interface MotionSourceFlags { camera?: boolean; object?: boolean; skin?: boolean; wind?: boolean; sea?: boolean; foam?: boolean }
export const debugFlags: Record<string, boolean | number | string | MotionSourceFlags | undefined> & { mv: MotionSourceFlags } = { mv: {} };

/**
 * Sets a flag from code of another layer (the island's wind probe, a URL option that stands for a
 * flag).
 */
export function setDebugFlag( name: string, value: boolean | number | string | MotionSourceFlags | undefined ): void {

	debugFlags[ name ] = value;

}

// `flags=<name>:<value>,...` in the URL (docs/reference/url-options.md, Debug flags) sets flags as
// this module loads, before any module reads them. Under node, as the plain verify tools run
// modules, no settings are installed: no flags.
const query = settings;
if ( query.has( 'flags' ) && ( import.meta.env?.DEV || query.has( 'debug' ) || query.has( 'profile' ) ) ) {

	for ( const entry of ( query.get( 'flags' ) ?? '' ).split( ',' ) ) {

		const at = entry.indexOf( ':' );
		if ( at === 0 || entry === '' ) continue;
		const name = at < 0 ? entry : entry.slice( 0, at ), text = at < 0 ? 'true' : entry.slice( at + 1 );
		const value = text === 'true' ? true : text === 'false' ? false : text !== '' && Number.isFinite( Number( text ) ) ? Number( text ) : text;
		if ( name.startsWith( 'mv.' ) ) ( debugFlags.mv as Record<string, unknown> )[ name.slice( 3 ) ] = value;
		else debugFlags[ name ] = value;

	}

}
