# URL options

The pages' URL options, by group, with the debug views and console handles that go with them. For
the tools that load pages with these options, see [Tools](tools.md). Project terms such as test
mode, scene jump and fresh load are defined in the [glossary](glossary.md).

Contents:

- [View and capture](#view-and-capture)
- [Sky and weather](#sky-and-weather)
- [Quality, anti-aliasing and the frame](#quality-anti-aliasing-and-the-frame)
- [Debug flags](#debug-flags)
- [The lighting layer](#the-lighting-layer)
- [Radiance](#radiance)
- [Tunable parameters](#tunable-parameters)
- [The test scenes](#the-test-scenes)
- [The motion preview](#the-motion-preview)
- [The camera page](#the-camera-page)
- [Ambient light, occlusion and other views](#ambient-light-occlusion-and-other-views)
- [Wind and haze](#wind-and-haze)
- [Profiling](#profiling)
- [Every option](#every-option): the generated table of every option

## View and capture

- `paused` pauses the scene, `t` sets the scene time, and `dpr` pins the render pixel ratio.
- A paused page removes its loading screen at once, without the fade, so a capture of a paused
  frame never includes the loading screen.
- `paused` also puts the page in the test mode (`packages/render/debug/TestMode.ts`;
  `docs/reference/test-mode.md`). `testMode=0` keeps a paused page out of the test mode, as the
  clips do.

## Sky and weather

- `hour` sets the hour of the day. `preset` sets the hour at which the sun stands at a given
  elevation, on the 52-degree sun path (`packages/render/sky/DayCycle.ts` DAY_PRESETS): dawn, -8.6
  degrees in the morning; sunrise, 2; noon, 52 at 12; golden-hour, 26.2 in the afternoon (the
  default); sunset, 2; dusk, -8.6; midnight, -52 at 0.
- `dayLength` sets the length of a day in seconds. `moon` sets the moon's phase (0.5, a full moon,
  by default). The phase shapes only the drawn moon, which stays fixed in the sky.
- `clock=paused` freezes only the day clock; `paused` freezes it together with the scene.
- `weather` holds one weather: clear, fair, cloudy, overcast, rain, storm or fog. Rain and storm
  load already established, so the scene is already wet. Without `weather`, `wind` or `windDir`,
  a page keeps the weather its scene names. `clouds` overrides the
  cloud coverage.
- `dayFog` turns on the day's fog layer under a clear or fair sky (off by default). Its fields are tuned as `haze.fog.<field>@<day|golden|mist>`
  (`packages/render/weather/HazeKeys.ts`).
- `seaFog` turns on the deep sea fog, a switch independent of the weather, under any sky and at any
  hour (off by default). Its fields are tuned as
  `haze.fog.<field>@sea` (`packages/render/look/HazeLook.ts` `createHazeTables`).
- `wind` sets the wind's level: light, gentle, fresh or strong, a mean wind 10 m up of 1.5, 3.8, 7
  and 11 m/s. `windDir` sets its heading in degrees: the direction the wind comes from, in the sea
  spectrum's convention, atan2( z, x ) in the world's x-z plane. 40 is the prevailing wind, which
  the landscape and the sea's swell keep; the wind-driven sea turns with it. Each option overrides
  the sky's own wind, which is the gentle wind from 40 for every kept sky, so `weather=fair` alone
  gives the same page as before. Naming either option holds the weather, as `weather` does; both
  are scene options. On a running page, use
  `__PONLAI__.setWind( { level, heading }, seconds )`.
  `weather.windTarget` and the diagnostics' `windTarget`, `windSpeed` and `windHeading` show it
  (`packages/render/sky/Weather.ts`).
- `waves` (debug pages) scales the height of the sea's waves, 0 to 3, and the slope finer than a
  pixel with it. 1 is the wind's own sea, and 0 is a level sea that keeps the water's base
  roughness, so the sun's reflection stays a soft spot. The wind on the land stays as it is.
- Cloudy, overcast, rain, storm and fog are parked (`packages/render/sky/Weather.ts`
  `PARKED_WEATHER`). A production page without `?debug` refuses them with a console warning and
  shows fair. The development server, `?debug` and `?profile` still load them.

## Quality, anti-aliasing and the frame

- `quality` selects the quality tier (low, medium, high or ultra), which sets every quality setting
  in the quality table (`packages/render/Quality.ts`). Without it, the tier is ultra, the reference.
  `tier.<setting>=<value>` overrides one setting of the tier for an A/B (for example
  `tier.post.hazeGrid.width=128`; a JSON value replaces a whole setting:
  `tier.cloudView={"render":0.5}`).

The following rendering and A/B options are read at load. The runtime switches for A/Bs inside one
page are in `packages/render/debug/DebugFlags.ts`.

- `aa` selects the anti-aliasing mode (`packages/render/post/Antialiasing.ts`), over the tier's
  `aa` setting. Every tier's default is `taa`; a paused page loads `off` (the test mode).
  - `off`: one sample, no history (the test mode).
  - `taa`: AMD's FSR 3.1 upscaler specialised for this renderer (below).

  The capture and parity tools apply the temporal tolerances through their own `--aa` option, so a
  set of captures under a temporal mode passes `--aa taa`.
- `aa=taa` runs AMD's FSR 3.1 upscaler (the TSL port in `packages/render/post/fsr3/`,
  integrated by `Fsr3Upscaler.ts`) at the position in the frame that AMD specifies: one sample,
  jittered with FSR's own sequence, with motion vectors. FSR takes the composite's HDR image at the
  render resolution, and the bloom and the colour grade run on its output at the canvas resolution.
  - It skips or shares work the stock upscaler does: the sky passed through, RCAS
    moved into the post chain's first pass, and the reactivity pass's neighbourhoods shared per
    workgroup (`fsr3/Specialised.ts`).
  - Once it has converged, a paused page shows FSR's rest image (`tier.taa.restSequence` frames
    from a reset, then held: `TemporalRest.ts`). Anything that changes the scene raises a scene
    event (`SceneEvents.ts`), which restarts the rest image and may cut the history. See the
    diagnostics' `taa.lastEvent`; `__PONLAI__.taa.restart()` restarts it by hand. The diagnostics'
    `taa` block has an `fsr3` block: the live constants, frame index, phase count, jobs and clears.
    `__PONLAI__.fsr3` is the upscaler.
  - FSR needs the composite pass; `post=inline-composite` and `post=legacy` run off instead.
  - Flags: `flags=fsrMipBias:false` removes the terrain's mip bias (live: `__PONLAI__.flags`).
    `flags=fsrAutoReactive:true` runs the reactive-mask generator (read at load).
    `flags=fsrJitterSign:-1` and `fsrMotionScale:<k>` scale the jitter and the motion vectors that
    FSR is given (live). In the checks of these conventions, FSR's image against the ground truth
    is best at 1.
- `fsrDebug` (debug builds, under `aa=taa`) draws FSR's debug view over its output, a
  3x3 grid: dilated motion, protected areas, dilated depth; disocclusion, shading change, detail
  protection takedown. It is drawn through the post-processing chain, so it is colour graded.
- `aa=gt` (debug builds only; refused with a warning otherwise) renders the ground truth that the
  temporal modes are measured against (`GroundTruth.ts`). It runs the temporal graph at the canvas
  resolution, with no dynamic resolution, and stands where FSR stands: on the composite's HDR image,
  before the bloom and the colour grade. Its rest image averages `tier.taa.gtJitters` jittered
  frames (64 by default, 32 per frame of a motion clip) with a box filter.
  - `loop.step`'s `converge( i )`, where it returns true, holds the scene after frame i's tick and
    renders it until the rest image has converged.
  - `tools/kit/parity/capture-clip.mjs --aa gt [--gt-jitters n]` captures it that way. So does a
    clip of one frame (`--clip rest`) under `aa=taa`, with their own rest sequence.
  - After `loop.step`, `loop.start()` resumes the clock with a first delta of at most one frame.
- `post=legacy` (or a comma list of `inline-composite`, `three-fsr`, `store-scene`) runs the frame
  graph without the changes of the first performance round.
- `gpuTimer=off` runs the dynamic resolution without its timestamp queries. It then
  adjusts the render scale from the frame intervals.
- `drsStore=on|off` sets whether the page starts from the render scale it last held, and saves
  the scale it holds. The scale is kept in localStorage per tier, anti-aliasing mode, frame rate,
  canvas size and GPU. It is on by default, and off in an automated browser, so that a profile or
  capture does not start where the last run ended. In an automated browser, `on` tests a returning
  visitor's load; `off` neither restores nor saves anywhere.
- `frameRate=auto|<fps>` sets the frame rate the loop holds on a faster display.
  - `auto`, the default, holds the tier's rate and never changes it on its own, even when the
    dynamic scale's floor cannot hold that rate (`packages/render/post/FramePacer.ts`).
  - A number is a cap: the fastest whole-divisor rate not above it. `frameRate=0` renders on every
    refresh, as the profiler's uncapped runs do.
  - On a debug page, `__PONLAI__.pacer.choices()` lists the display's whole-divisor rates,
    `setRate( fps | 'auto' )` sets one, `mode` and `rate` read the choice, and `fps` reads the rate
    held now.
  - The diagnostics' `pacing` block shows `mode`, `rate` and `divisor`. For the test
    mode's paused pages, it also shows `queueLimit` (the frames they may keep queued on the GPU),
    `queued` (how many are queued now) and `held` (how many due frames waited for the queue).
- `submits=each` uses three.js's own submit per pass, without the submit batching. At runtime, the
  switch is `flags.batchSubmits`. The batching's tracking wrappers stay installed, so compare
  against `main` to measure their JavaScript cost. `submitBatch=hold,wait,idle` sets the batching
  policy (see `SubmitBatch.ts`).
- `fgOps` sets the frame graph's attachment load and store ops. `derived`, the default, derives
  them each frame from the passes that run. `legacy` discards the scene target in the rain only.
  `store` keeps every store and resolve, which is also what `post=store-scene` and `post=legacy`
  choose. `off` uses three.js's own. `fgPrime=0` turns off the warm-up's render of the passes that
  cannot be precompiled (see `packages/render/post/graph/FrameGraph.ts`).
- `fgview=<resource>[.<output>]` (debug builds) draws one of the frame graph's resources over the
  canvas, in the graph's debug view, shown according to what it holds. Examples are `linearDepth`,
  `surfaceDepth` and `FSR.easu`.
  - Outputs are `r` / `g` / `b` / `a`, `previous`, and a depth's `sample<n>`.
  - Under the temporal modes, there are also `class`, `reactive`, `reproject` and `reproject.diff`,
    views of the motion vectors, and views of the resolve's decisions. `weight` is the history's
    share of the resolved pixel (black: this frame alone, white: all history). `disocclusion` is
    red where the point was hidden in the previous frame, green where it was off screen, and blue
    where the history was reset. `clip` shows how far the history lay outside the neighbourhood's
    clip box, white at twice its width.
  - See `packages/render/post/graph/DebugView.ts`.
    `s.pipeline.graph.describe()` and `dot()` list the graph.

## Debug flags

- `debug` makes a production page a debug page, as the development server and `profile` do. A
  debug page has the handles on `window` (`__PONLAI__`, `__THREE_GAME_DIAGNOSTICS__`), the parked
  weathers, and the options read on debug pages only (the table below marks them).
- `flags=<name>:<value>,...` (debug builds) sets `debugFlags` as the page loads, before anything
  reads them. Values are `true` / `false`, numbers or strings; `mv.<source>` sets a motion vector
  source. For example, use `flags=gtao:false` in a capture's or clip's `--q`. A name alone reads as
  `true` (`flags=lightOnly,ambientOnly`).

## The lighting layer

The lighting layer on its own (`packages/render/debug/LightLayer.ts`, read at load):

- `flags=lightOnly` sets every lit surface's diffuse albedo to 0.5 grey and keeps the specular, so
  the rendered image shows the light a grey card returns at each point. `lightOnly:2` also turns
  the specular off. `grey:<albedo>` sets that grey: `grey:0.18` puts an 18 % grey card everywhere,
  whose display values set the exposure and the tone curve.
- `ambientOnly` removes the key light (the sun or the moon, including its light through the
  vegetation and the feathers) from the lit materials, leaving the sky's light and the ground's
  bounce. It also writes the sea's metering illuminance without its key light term; the sea's
  colour is left as it is. The flags combine: one minus the ratio of the radiance under
  `lightOnly,ambientOnly` to the radiance under `lightOnly` is a point's share of direct light.
- `opaqueVegetation` lights the vegetation as opaque surfaces: no light through a leaf or blade, no
  wrap lighting, and its ambient light not weighted by its translucency. So a plant takes only the
  diffuse light that an opaque card in its place would. It combines with the others.
- `albedoOnly` draws every lit surface unlit in its own diffuse albedo (it overrides the other
  two), so the frame's linear colour at each pixel is the albedo of the surface there.
- `occlusionOnly` (it overrides the other three) draws every lit surface unlit, in grey, in the
  occlusion its ambient diffuse takes: the material's own, the screen-space occlusion where the
  surface receives it, and a plant's root-to-tip occlusion. It shows the open sky the lighting
  uses, where the screen-space occlusion alone misses the turf's roots.
- These flags leave the water, sky, clouds, haze and emission as they are. With them off, the
  shaders and frames are unchanged.
- `classes` draws every lit surface unlit in a colour code for its kind (ground, rock, grass,
  leaves, wood, figure, other: `packages/render/debug/Classes.ts`). `radiance`'s `aov: 'class'`
  decodes it per cell. The sky and the sea are told apart by depth.
  - Emissive surfaces spoil their codes and read as no kind, and so does a
    pixel that blends two kinds. So load the page with `aa=off` (a paused page does): a temporal
    mode blends each pixel's kinds over frames.
  - The codes are stored at the pre-exposure's scale but never above 2^15, so a page pre-exposed
    past the half float's range (a deep overcast night) still decodes. Past 2^15, the haze and
    emission over the codes keep the pre-exposure's scale, 2^( P - 15 ) times larger than the
    codes, so more hazy cells read as no kind.

## Radiance

`__PONLAI__.radiance` returns the scene's linear radiance over boxes, as numbers
(`packages/render/debug/Radiance.ts`):

```js
await __PONLAI__.radiance( { boxes: { lit: [ x, y, w, h ], ... }, image: [ 3456, 2234 ], grid: [ nx, ny ], source: 'opaque' } )
```

- Boxes are fractions of the frame from its top-left corner, or pixels of an image of size `image`
  (a capture's PNG, with the same boxes `img.py stats` takes). No boxes means the whole frame.
- `source` is `opaque` (the default: the resolved opaque colour, before the sea, the haze and the
  post-processing chain), `hdr` (the composite, with the sea and the atmosphere) or `meterLight`
  (the metering illuminance M).
- Per box: `px`, `rgb` (mean linear), `Y`, `Yp` (10th, 50th and 90th percentile of Y), `oklab`
  ( L, a, b, C, h in degrees) and `range`. `range` gives the half float's limits over the stored
  values: the shares `below` 2^-14 and `above` 65504, `min` and `max`; `nonSky: true` leaves the sky
  out.
- The render targets store radiance pre-exposed, multiplied by 2^P
  (`packages/render/post/PreExposure.ts`). Every value but `range` is in scene units, divided by
  2^P, and `preExposure` is the P (in stops) of the frame read.
- `exposure` is the exposure state (`packages/render/post/Exposure.ts`): `ev` and its `target` in
  stops, the factor `exposure` = 2^ev on scene units, ev's `velocity` in stops a second, and
  `moved`, 1 where that frame's ev differed from the previous frame's.
- `grid` adds the mean colour of each cell of an nx by ny grid (`grid.rgb`, three values per cell,
  row by row).
- Measure under `lightOnly` for the lighting alone.
- Call it from a probe (`--eval "await P.radiance( { boxes: ... } )"`, after `--until "D.settled"`
  or `--frames n`), or from a capture's `-- --eval-ready @file`. The latter runs once the page is
  ready (a capture's `--eval` only sets up the view), and its value lands in the capture's JSON
  (`readyEvals[].value`). Make one call per frame read.

For a script that reads cells:

- `cell: n` averages only the n by n texels at each grid cell's centre, and `boxes: {}` skips the
  boxes.
- `source: 'sharp'` reads the composite with the bloom added (before the local tone mapping and the
  tone curve).
- `aov: 'depth' | 'normal' | 'ao' | 'class'` returns per cell, instead of the radiance, the view
  depth with the sky's and the sea's shares, the world normal, the screen-space occlusion or the
  kind (`packages/render/debug/RadianceAov.ts`).
- `rings: { sun, step, count, sky }` returns the luminance in rings of angle around the sun, before
  and after the bloom, and over the sky's band 30 to 60 degrees from it, with each ring's count of
  sky texels (`skyCounts`). Any light's direction serves as `sun` (the moon's at night).
- `sector: [ from, to ]` keeps the texels in a sector around the light, in degrees: 0 straight
  below it, 90 to its right as seen facing it, 180 above. When from is greater than to, the sector
  wraps through 0.
- `elevation: [ lo, hi ]` keeps the texels whose ray's elevation lies in the range.
- `elevationStep: s` adds `table`: the composite's (hdr) luminance summed over the sky's texels of
  each ring and each band of s degrees of elevation (`[ ring, band, sum, count ]`, band b starting
  at b s - 90 degrees). From it, a script takes each ring's excess over a background that varies
  with elevation, texel by texel, without reading the texels.

## Tunable parameters

Tunable parameters (`packages/render/debug/Tune.ts`) are available on debug pages.

- `__PONLAI__.tune.list()` names every registered number, with its value, default, range, scale,
  and whether it is read at load.
- `tune.set( { name: value } )` sets them with no reload and no new pipeline, and reports a
  combination the code cannot use (`invalid`). A load-time parameter needs `tune=<base64 JSON>` in
  the URL, which applies before the materials build; `tune.query( values )` writes that string.
- `tune.reset()` restores the defaults. At the defaults, a paused frame is byte for byte the frame
  without them.
- A value that the sky's bake reads (a sky or haze tunable, or a field of `pipeline.air.settings`
  that the bake lays over its source) rebakes the sky as a load does, whatever set it: `tune`
  or a plain write (`packages/render/sky/SkyRetune.ts`). So the page draws what a fresh load
  with the value draws.

The names, by group. A suffix such as `@high` names a keyframe; the other keyframes follow in
brackets.

- Exposure and local tone mapping:
  - `post.exposure.key@high`: the exposure's key value per sun-height keyframe: `@dusk`,
    `@golden`, `@low`, `@high`, `@cloudy`, `@cloudyGolden`, `@cloudySunset`, `@cloudyDusk`,
    `@cloudyLow`, `@night`, and for the rising sun `@dawn` and `@morningGolden`. `@sunset` shares
    `@golden`'s value.
  - `post.exposure.overcastKey`: overcast's key value over the cloudy one;
    `post.exposure.overcastKeyLow`: the same toward a low sun.
  - `post.exposure.incident`: the meter, 1 for the white card's light and 0 for the frame's
    (the look's by default: `packages/render/post/Exposure.ts`).
  - The local tone mapping's gain: `post.localTone.hinge@high`, `high`, `low` and `width`, keyed
    the same way.
- Tone curve: `post.tone.midGrey`, `post.tone.blackSlope`, `post.tone.white`.
- Desaturation: `post.desaturate.amount@golden` (`cool`; `@dawn`, `@day`, `@cloudy`, `@night`), and
  the edges of its cool share, `post.desaturate.coolFrom` and `coolTo`.
- Contrast in shadowed areas: `post.shadowContrast.pivot@day` and `slope` (`@golden`, `@day`, `@cloudy`,
  `@night`).
- Bloom and glare: the bloom's `post.bloom.strength`, and the sun's glare `post.glare`.
- White balance: `post.white.r@high` (`g`, `b`; `@day`, `@golden`, `@dawn`, `@cloudy`,
  `@overcast`, `@night`).
- Overcast's highlights toward grey: `post.highlight.amount` (`from`, `to`).
- Sky light:
  - The sky's light: `sky.light.r@high` (`g`, `b`; `@low`, `@golden`, `@dusk`, `@morning`, `@dawn`,
    `@cloudyHigh`, `@night`).
  - The clear sky's gain over it: `sky.clear.gain@high` (`@horizon`, `@golden`, `@late`, `@low`,
    and for the rising sun `@dawn`, `@early`, `@morning`).
  - The key light's colour at a low sun: `sky.key.hueDepth` (for the rising sun `dawnHueDepth`),
    `reddens`, `yellows`.
- Atmosphere:
  - The ozone's absorption: `sky.atmosphere.ozone` (its column; per band `ozoneR`, `ozoneG`,
    `ozoneB`).
  - The earth's shadow over the visible sky: `sky.atmosphere.shadowDepth` (the largest share it
    takes) and `shadowSoftness` (the degrees over its edge in which it falls).
  - The floor of the clouds' shadow ratio: `sky.atmosphere.shadowFloor` (the share of the multiple
    scattering that no shadow takes).
  - The distant sea's knee: `sky.sea.knee`. It is the light that reaches the sea, as a share of the
    sun's illuminance, above which the sea's body is lit fully.
- Twilight and night:
  - `sky.twilight.depth.sky`: for each night layer, the stops below its full level from which it
    comes in at -7 degrees after a clear sunset. The layers are `sky` (the night keyframe of the
    sky's light), `ambient`, `stars`, `haze` and `cloudMoon` (the clouds' own moonlight); see
    `packages/render/look/DayLook.ts` `createDayWindows`, `depth`.
  - `sky.twilight.ease`: the degrees at the night end of that window over which the layers ease
    into their full level (its `ease`; 0 brings them in by even stops to the end).
  - Where the moon stands: `sky.moon.elevation` (degrees up, 15 to 40) and `sky.moon.turn` (degrees
    from the noon meridian: 0 on its noon side, 180 on the pole's side, positive toward the west).
  - The stars' sky, as seen from `sky.stars.latitude` degrees south at the sidereal time
    `sky.stars.sidereal` (hours; `packages/render/sky/DayCycle.ts` MOON, STARS).
- A clouded sky's daylight: the level of the whole sky's light by day at a sun 18 degrees up, and
  how it changes with the sun's height, `sky.daySky@overcast` and `sky.daySkyExponent@overcast`
  (`@cloudy`; `packages/render/sky/Weather.ts` `daySkyAt`).
- Lighting:
  - `lighting.keyThroughCloud` (0 to 4): how much of the sunlight that a cloud passes down keeps,
    on the land under it, its direction along the sun, under every sky. Higher values give a
    stronger light from the sun's side and darker cast shadows under cloud
    (`packages/render/look/SkyLook.ts` `keyThroughCloud`).
  - The land's share of the sky's light: `lighting.relight.skyGain@high` (`@low`, `@golden`, and
    for the rising sun `@dawn`, `@sunrise`; `@cloudy`, `@cloudyBlue`, `@night`). The moon's sky has
    its own `lighting.relight.moon.skyGain@low` and `@high`; its golden and cloudy keyframes are the
    day's.
  - `lighting.relight.overcastLand` (1 to 2): the sun's part of the weather's gain under the
    overcast deck, on the land's ambient light, its sky light and the key light's bounce alike. It
    is per unit, not the land's whole light relative to a clear day's. The moon's part is fixed:
    the look's ambient `overcastLand` and `overcastMoonLand` (`packages/render/look/AmbientLook.ts`).
  - A low sun's lift of the sky's light on what it lights: `lighting.relight.lowSun` (stops), with
    its sun heights `lowSunFloor`, `lowSunFloorFull`, `lowSunFrom` and `lowSunTo`
    (`packages/render/lighting/AmbientRelight.ts`).
- Clouds:
  - The cloud model per sky of the weather's blend (`clear`, `fair`, `cloudy`, `overcast`:
    `packages/render/look/SkyLook.ts` `cloudSkies`): the shell's base and top (m), the cloud type
    (0 a stratus, 1 a cumulus), how much it varies from place to place, and how much the clouds
    thin with distance. The names are `sky.clouds.base@<sky>`, `sky.clouds.top@<sky>`,
    `sky.clouds.type@<sky>`, `sky.clouds.spread@<sky>` and `sky.clouds.farFade@<sky>`.
  - The forward lobe of the light under a low cloud layer, in the atmosphere under it (its weight
    and mean cosine): `sky.clouds.forwardWeight`, `sky.clouds.forwardLobe`.
  - How much of that forward light a closed deck spreads by the diffusion law (the weight and mean
    cosine of a lobe whose light on level ground it takes): `sky.clouds.overcastWeight`,
    `sky.clouds.overcastBroad`.
  - The closed deck's glow around the key light, drawn on the sky and its visible panorama: its
    narrow lobe's weight in the deck's mean radiance and its mean cosine, its broad lobe's, and the
    power of the base's own pattern that it follows (`packages/render/sky/SkyDome.ts` `deckGlow`).
    The names are `sky.clouds.deckGlow`, `sky.clouds.deckGlowLobe`, `sky.clouds.deckGlowBroad`,
    `sky.clouds.deckGlowBroadLobe` and `sky.clouds.deckGlowTexture`. They apply by day; the night
    keeps the moon's own form (`packages/render/sky/CloudModel.ts` MOON_DECK_GLOW).
  - The same glow as the lighting's sources take it around the sun, one smooth lobe's mean cosine
    (0.7 to 0.85) and weight (0 to 3): `sky.clouds.bakeGlowLobe`, `sky.clouds.bakeGlowGain`.
  - The closed deck's gradation from the zenith to the horizon by day under overcast, from 0 to 1
    (1 is the diffusion law's 3 : 1, 0 a uniform deck, with level irradiance kept):
    `sky.clouds.deckGradation`.
- Vegetation:
  - The key light that a tree's shaded leaves receive through the leaves above them:
    `lighting.vegetation.leaf.through@high` (`@low`, `@golden`, `@cloudy`, `@night`).
  - How much of the key light on a leaf's far face it transmits:
    `lighting.vegetation.leaf.back@high`, with the same keyframes.
  - The tint under a closed sky of the sward, `lighting.sward.tint.r` (`g`, `b`), and of the tree
    crowns, `lighting.vegetation.leaf.tint.r` (`g`, `b`).
- Sea:
  - The sea's mean reflection over the slopes that no pixel resolves: the spread of those slopes
    `sea.reflection.slopeScale`, and the lift of its sky lobe `sea.reflection.lobeLift`
    (`packages/render/ocean/SlopeLobe.ts` `REFLECTION_LOBE`).
  - `sea.meter.share`: the share of a white card's light that the sea writes into the exposure's
    meter.
  - `sea.slopes.subPixelShare`: the share of the sea's mean square slope held below every pixel
    (the sea look's `subPixelSlope`, `packages/render/ocean/OceanFFT.ts` `slopeBudget`).
- Dusk: `sky.dusk.force.<name>` forces the dusk's shares, to separate the twilight's light from the
  night's. -1, the default, leaves a share as the code computes it; 0 to 1 forces it to that value.
  The twilight's shares are weights on the sun's light. The names and what each one forces are in
  `packages/render/sky/DayCycle.ts` DUSK_FORCES.

The pages of the test scenes, the motion library, the cameras and the making of a person are drawn with the render pipeline's neutral look
(`packages/render/look/NeutralLook.ts`): gains of 1, no colour grade, no vignette, no
bloom, a clear atmosphere, one exposure keyframe all day, and no night-specific adjustment. The
tunables then start from the neutral values. It is not an image to judge the look by.

## The test scenes

`scenes.html` is the page of the small test scenes, most of them built from the render pipeline alone
(`demos/scenes/`). It accepts the render pipeline's options from this page (the sky and weather,
`paused`, `t`, `quality`, `aa`, `flags`, `tune.*`, `debug`, `profile`).

- `scene` names the scene. A page without it, or with a name no scene has, shows a message that
  lists the scenes.
  - `ball`: rows of balls by roughness and by albedo, a grey and a white card, and a post on level
    grey ground. It shows how a surface responds to the key light, the sky light and the ground's
    bounce.
  - `empty`: level grey ground under the sky. It shows what the sky and the key light give through
    a day.
  - `sea`: the open sea far from any shore, over a floor 40 m down, with a floating ball and a
    half-sunk one. It shows the water's colour, the far sea against the sky, the sun's glitter,
    and the wind's four levels.
  - `plants`: a patch of a plant kind registered without art of its own, so drawn with the default
    plant, around a post whose shadow falls across it.
  - `instances`: a stand of plants drawn as instances of two prototypes and culled on the GPU
    (`packages/render/vegetation/PlantInstances.ts`), each at a size of its own.
    `__PONLAI__.scenePage.resize( { <plant>: <size> } )` sets sizes on the running page (0 hides a
    plant), and `__PONLAI__.rebuild()` builds the stand again at the sizes last set, as a load at
    those sizes builds it, so the two compare byte for byte.
  - `campfire`: a campfire in a ring of stones on dark ground, with a post its light reaches. It
    shows the fire's flame, smoke and light by night and against the sun.
  - `detail`: the detail system's own page (`packages/render/detail/`). It draws built things with
    WebGPU alone, without the render pipeline, and reads them from the file server that `place`
    gives the address of. A tool asks it for pictures through `window.__DETAIL__.shoot( job )`.
  - `wood`: a small wood lit by the new light alone (`packages/render/light/`), without the render
    pipeline that runs, so none of the options below or above apply to it. `place` is the address of
    the file server it reads the wood from and sends its pictures back to; the wood itself is not in
    the repository. The page waits for a tool to ask for pictures through
    `window.__WOOD__.shoot( job )` (`demos/scenes/wood/WoodPage.ts`).
  - `cove`: the new water alone (`packages/render/sea/`): the open sea in every weather and at every
    hour, and the shores it breaks on. It reads its skies and stones from `place`, as `wood` does,
    and waits for `window.__COVE__.shoot( job )` (`demos/scenes/cove/CovePage.ts`).
  - `glade`: the same water inland, a pool, brooks and falls in a wood lit by the new light. It
    waits for `window.__GLADE__.shoot( job )` (`demos/scenes/glade/GladePage.ts`).
  - `sky`: the new sky alone (`packages/render/clouds/`, `packages/render/heavens/`) over a plain sea,
    without the render pipeline that runs, so none of the options below or above apply to it. `place`
    is the address of the file server it reads the grown clouds from and sends its pictures back to;
    the grown clouds themselves are not in the repository. The page waits for a tool to ask for
    pictures through `window.__SKY__.shoot( job )` (`demos/scenes/sky/SkyPage.ts`). With `live` it
    shows the sky as it goes on (`packages/render/heavens/LiveSky.ts`): a drag turns the camera, the
    wheel brings things nearer, the space bar stops the time. `seed`, `hour`, `pace` (seconds of the
    clouds' own in one of the scene's), `takes` (s that a weather takes to come over) and `weathers`,
    each from which second on (`fair;12:storm`), say which sky; `wide` and `high` (px), `way`, `up`
    and `fov` (degrees) how it is seen; `timed` tells how long the graphics card works at each pass.
  - `people`: detailed people in a row (`packages/render/people/`), from near enough to count the
    lashes to as far as a camera above them stands: skin, eyes, hair and what they wear, in every
    light. `who=p01,p02:sit` names others by their files, and a posture for one of them (`walk`,
    `sit`, `squat`, `reach`: `packages/render/people/Poses.ts`). The files are not in git and in no
    asset release yet; a person whose file is missing from `public/people/` is left out.
  - `ui`: the game's interface (`game/interface/`) over pictures, without the render pipeline, so none of
    the options below or above apply to it. `place` names where it begins: `walk`, `gather`, `fight`, `bag`, `map`,
    `settings`, `talk`, `trade` or `build` (`demos/ui/scenes.ts`). Mouse, keys and a pad work. The
    pictures are not in the repository; without them a plain sky lies there. A tool films a scene
    through `window.__UI__.film( n )` on a page opened with `#film` (`demos/ui/UiPage.ts`). Over the
    open world it is `world.html?ui`.
- On a debug page it mounts `window.__PONLAI__`
  (the render pipeline's parts, `establishScene( query )`, `loop`, `radiance`, `tune`) and
  `window.__THREE_GAME_DIAGNOSTICS__` with its `settled`. `__PONLAI__.scenePage` holds the scene's
  own handles: its `views`, `times` (each a name and the query that loads it) and `readings`,
  `setView( name )`, and `read()`. `read()` returns every reading the frame holds: the scene's
  linear radiance over its box, the exposure, the key light, and the sky's irradiance.
  `tools/render/scenes.mjs` captures and reads them (see its header).

## The motion preview

`motions.html` is the motion preview: a figure on level grey ground under a clear sky, moving in one of
the motion library's ways, for looking at it up close (`demos/motions/`). It accepts the render
pipeline's options (the sky and weather, `paused`, `t`, `quality`, `aa`, `debug`) and its own:

- `motion` names the way of moving (`ways` in `tools/motion/library.json`; the default is `free`, on
  the feet with the hands empty). The figure stands, walks a few steps to a place and moves there
  as asked, walks off round a corner and stands: how it goes into the movement and out of it shows
  too. A way of travelling is walked all the way. A time past the end wraps round, so the page plays
  in a loop. The ways nothing asks for yet are here too, from each sex's further set.
- `motion=two <act>` shows what two do together, one of the library's acts (`acts` in
  `tools/motion/library.json`), as `motion=two greet`: the figure and one of the other sex stand some
  steps apart, come to each other, do it and stand again; two who walk go round two corners. What is
  thrown or handed over is drawn as a ball.
- `motionThing` names a thing of a general set (`demos/motions/things.ts`: a nut to a crate) for the
  figure to take up, carry and put down, held as its shape, size and weight say. Of the ways made on
  the spot it shows those that one hand may keep something in (`keeps` in the library's list), as
  `motion=mouth&motionThing=cup`. A way that holds something is shown with a box or a log without it.
- `motionWho` names who moves, by their file (`public/people/`): each sex has a library of its own,
  and a child or an old body moves by it in its own measures. `motionWith` names who does with them
  what two do together.
- `t` is the motion's time (s), as it is the scene's: `?paused&motion=sit&t=4.2` is a still at
  4.2 s (frame 126) in the test mode. A scene jump may change `t`, `motion`, `motionThing` and
  `motionView`.
- `motionView` sets the side the camera looks from: `front`, `side` (the figure's left),
  `top` or `three-quarter` (the default). The camera follows the figure and orbits with the mouse.
- `joints` shows the skeleton's joints and bones over the figure.

The page shows the way's name, the time and the frame (30 a second) in its top-left corner, and the
timeline at its bottom, where a click seeks. Its panel (hidden in the test mode) chooses the way
and the thing held, plays or pauses it, steps a frame back or forward, and sets the speed from 0.1
to 1, the camera's side, the joints, the walking speed (of a grown one with empty hands: age and
what is carried slow it), which body it is (each goes through a way's captures in its
own order) and how long it stays at what it does. The keys: space plays or pauses, the left and
right arrows step a frame. While the page is paused, the motion stays at its time.
`__PONLAI__.motionPage` holds `state`, `show( motion, time )` and `setView( side )`.
`tools/motion/motion-sheet.mjs` captures a stretch of it frame by frame as one contact sheet.

## The camera page

`cameras.html` is the camera page: two people in a yard with everything a camera has trouble with (a
rock with a tunnel, a house, a narrow lane, posts, steps, a grove), for trying the camera system
(`packages/camera/`) by hand (`demos/cameras/`). Its buttons, or the number keys, pass from one view to
the next and show a film's moves over them; the line above the buttons says how the view that is on is
worked, and the panel's sliders set the numbers of its shot. It
accepts the render pipeline's options. The lens's depth of field is on, since the shots say what is
sharp (`tier.effects.depthOfField=0` turns it off). For a still:

- `shot` holds one shot, by its name in `packages/camera/shots.ts` (`tactical`, `shoulder`, `eyes`,
  `overShoulder`, `closeUp`, `vertigo` and the others), `t` seconds after it began.
- `shotAt` is where the person stands whom it is on, and the way they face: `x,z,degrees`. The other
  stands before them, at a talk's distance.

`__PONLAI__.cameraPage` holds the `camera`, the `hand`, the page's `shots`, `choose( name )` and
`still( name, [ x, z, degrees ], seconds )`.

## The page where a person is made

`create.html` is where a person is made (`demos/create/`): they stand in the light of an afternoon, and the
pages beside them (`game/interface/create.ts`) set the face, its parts, the body, the skin, the hair and the
clothes. A drag beside the page turns them, the wheel goes from their face to all of them, Q and E turn
the pages. The files it reads are made by `tools/people/creator.py` and are in no release yet. The browser keeps
the last person made. It accepts the render pipeline's options, and:

- `person` begins with the person of a code, as the page hands it on.
- `making` is the page that lies open: `face`, `features`, `body`, `skin`, `hair` or `clothes`.
- `round` and `afar` are where the person is seen from: degrees round them, and 0 (their face) to 1 (all of
  them).

`__PONLAI__.making` holds the `bench` (the look and what changes it), the `maker` (what draws it), the
`portrait` (how they are looked at) and the `cover` (the interface).

## Ambient light, occlusion and other views

- The ambient grade (`packages/render/lighting/AmbientGrade.ts`): `__PONLAI__.ambient.current`
  holds the five parameters that the table gives for the current sun and weather (also
  `D.ambient`), and `table` holds the table's own output. `override = true` with
  `manual.<parameter>` replaces them from the next frame.
  For example, run
  `--eval "P.ambient.override = true; P.ambient.manual.skyBounce = 0.5"` before a radiance read
  under `lightOnly`.
- The plants' lighting switches (`packages/render/debug/DebugFlags.ts` lists them all), for A/Bs
  of the look:
  - `flags=meadowShadows:false` turns off the vegetation's screen-space shadows
    (`packages/render/post/MeadowShadows.ts`) and their depth pass. `fgview=meadowShadows` shows
    their shadow map.
  - `shadowWind:false` makes the plants cast their shadows in their rest pose, and the sun's shadow
    map goes back to its stepped redraws; `shadowWind:true` casts the swayed pose. Either overrides
    the tier's `shadowWind` (low's is off). It is live, so `--toggle "s.flags.shadowWind = on"` times
    the swaying shadows.
- The colour grading and display switches:
  - `localTone:false` builds the display chain without its local tone mapping.
  - `streaks:<n>` scales the amount of cirrus (0 turns it off), and `streakMask:true` paints its
    pixels for `img.py stats --mask` (`packages/render/sky/SkyTrack.ts`, `SkyDome.ts`).
- Exposure: its
  keyframes are the exposure's `keys` (`packages/render/look/ExposureLook.ts` `createExposure`).
  `await __PONLAI__.pipeline.readExposure()` reads its state back from the GPU, with the same fields
  as `radiance`'s `exposure`.
- The colour grade's first lookup table is generated from parameters
  (`packages/render/post/GradeLut.ts`, `s.pipeline.grade`). Set them with
  `__PONLAI__.setGrade( { saturation: 1.1, shadows: { tint: [ 0.95, 1, 1.05 ] } } )` from a
  capture's `::js`. The changes are nested as in the grade's own parameters and
  set over them.
- The tone curve's slope at black, the mid grey it shows and the input that shows as white:
  `s.pipeline.settings.curve`, read every frame
  (`packages/render/look/DisplayLook.ts` `toneCurve`). If the solver cannot meet a set of values,
  it keeps the last good curve and warns; only a failure of the default set throws, on the
  development server.
- The sea's mirror (`packages/render/ocean/SeaMirror.ts`), the water's one source of reflected
  light:
  - `tier.water.mirrorScale=<k>` sets its images' linear size against the render's (0.5 by
    default; it also changes on a running page, through the graphics options' reflections).
  - `tier.water.mirrorContent=scene|sky` sets what it draws: the scene above the sea but its
    plants, or nothing, the water reflecting the sky's panorama alone (low). It also changes on a
    running page, through the same option.
  - `flags=seaMirror:false` skips its passes, at load or at run time, and the water then reflects
    the sky's panorama alone, as under `sky`. So `--toggle "s.flags.seaMirror = on"` times its
    passes.
- The screen-space ambient occlusion (`packages/render/post/GTAO.ts`) is built on every tier, with
  the opaque scene's depth prepass (`packages/render/post/OpaquePrepass.ts`); the tier's `ao`
  setting chooses whether it runs, on a running page too (off in the low tier only).
  - `flags=gtao:false` at load builds without it.
  - `__PONLAI__.gtao` holds its parameters (cutoff, recede, base, maxTexels, fullDistance).
  - At run time, `flags.gtao` (true or false) overrides the tier's setting: off, its passes are
    skipped and the receivers take their own occlusion alone. So `--toggle "s.flags.gtao = on"`
    times its passes; `--compare` against `?flags=gtao:false` also times the depth prepass.
  - `fgview=gtao.r` shows the occlusion the materials read, and `fgview=gtaoRaw.r` the slices'
    occlusion before the blur.
- The local lights (`packages/render/lighting/LocalLights.ts`):
  - `flags=localLights:0` (or `false`) turns them off, at load or at run time. So
    `--toggle "s.flags.localLights = on"` times their clusters' pass and the materials' lookup, on
    a night view; by day neither runs.
  - `await __PONLAI__.localLights.info()` reads the last pass back: `sources` (in the table),
    `inView` (sorted into the clusters this frame), `fullest` (the most sources touching one
    cluster), `listed` (the source indices every cluster's list holds together), `listCapacity`
    (the shared list's indices), `listFull` (the list ran out, so some clusters list fewer sources
    than touch them), `clusterBytes` and `tableBytes`.
  - `__PONLAI__.localLights.sources` lists every source.
  - `node tools/render/verify-local-lights.mjs [seed]` checks the clusters' CPU sort, slices and
    lookup (plain `node`).
- Under the temporal modes, `flags.mv.camera` / `object` = false leaves a source out of the motion
  vectors, and `flags.jitter = false` leaves out the jitter. `s.taaCut( reason )` cuts the history,
  and `s.motionCheck()` lists the materials whose motion vectors are missing or partial.
- `vegPrepass=0` draws the vegetation in a single coverage pass, without its depth prepass.
  `vegPrepass=coverage` keeps the prepass, with coverage kept in the shaded draw.
- `ambientProbes=sky|bounce|irradiance` shows the ambient light's probes (debug pages;
  `packages/render/lighting/AmbientVolume.ts`). It
  draws a small unlit sphere at each probe, where the probe was baked, coloured by its spherical
  harmonics at the sphere's normal. `sky` shows the sky visibility, white where a side sees the
  whole sky. `bounce` shows the bounced sky visibility, x8; red marks a probe that is invalid in
  both. `irradiance` shows the relit irradiance divided by pi, the light a white Lambertian face
  would reflect, in the scene's units. The view is built on first show, so a page without it
  compiles nothing for it.
  - The probe lattice from a script: `__PONLAI__.ambientVolume.info()` (origin, dims, spacing,
    probes, bytes) and `await __PONLAI__.ambientVolume.hash()` (the SHA-256 of its bits).
  - The relit output (`packages/render/lighting/AmbientRelight.ts`):
    `await __PONLAI__.ambientRelight.readback()` (its texels as floats, with the texture's size)
    and `await __PONLAI__.ambientRelight.hash()` (the SHA-256 of them; the first call builds one
    compute pipeline for the copy).
- The materials' ambient diffuse from the volume (`packages/render/lighting/AmbientSample.ts`, on
  unless set off, read at load):
  - `flags=ambientVolume:0` (or `false`) builds every lit material on the environment's irradiance
    with the shaders as they were before the volume. It is the A/B of
    the volume, and the byte check against those shaders. The flag cannot switch at run time,
    because the materials' pipelines differ.
  - `flags=ambientVolumeOff:<kinds>` sends the named receivers back to the environment's
    irradiance and leaves the rest unchanged. Separate the names with `/`; `all` names every one.
    A kind is what the receiver calls itself (`leaves`, `figures`), or else the material's name. It is
    only for timing each receiver's read of the volume.

## Wind and haze

- `windView` makes the vegetation's wind visible (debug pages only; read at load, so without it no
  shader changes; `packages/render/debug/WindView.ts`). `windView=arrows` or `windView=plants`
  shows one half.
  - Flat unlit arrows, just above the plants, point where the local wind blows, and are longer in a
    gust.
  - Every plant that bends from its root is drawn unlit in the colour of its current sway s (tip
    offset over height). The hue is s's angle from the mean wind on a cyclic map: downwind blue,
    upwind orange, left of the wind (counter-clockwise seen from above) magenta, right of it green.
    The brightness is |s| / 0.15.
- The haze (`packages/render/weather/VolumetricHaze.ts`): its parameters are in
  `__PONLAI__.pipeline.air.settings`, read every frame. A change of the slices, the
  jitter or the rest's length also restarts the shadow's rest accumulation.
  - Its `debug: 1` shows the key light's visibility in the froxel at each pixel's depth (a grey card
    in that light: mid grey where lit, black where shadowed). That is the shadow the haze's shafts
    are cut from.
  - Its `readings( height, from?, to? )` gives the medium's numbers without a capture: green's
    extinction at a height, each band's sigma, a horizontal view's RGB transmittance over 1 and
    3 km and the distance over which its luminance halves, and the transmittance between two points
    (example below).

  ```bash
  --eval "const c = P.camera.position; return P.pipeline.air.readings( c.y, c, { x: 0, y: 1, z: 0 } )"
  ```

## Profiling

- `profile` (`?profile`, or `?profile=frames` without GPU timestamps) loads
  `packages/render/debug/FrameProfiler.ts`. It labels every render and compute pass, reads their
  GPU timestamps and exposes `window.__PONLAI_PROFILE__`. Without it, the app builds the same
  pipelines and renders the same image. Its JavaScript times leave out the time blocked in
  `queue.submit`, the queue writes and `getCurrentTexture` (Chrome's backpressure once the GPU
  falls behind), which are reported separately. `?profile=labels` also gives each render and
  compute pass its label as its GPU label, so that an Xcode Instruments trace names the GPU's
  encoders by our passes (`tools/render/profile-frame.mjs --instruments`).

## Every option

The app reads its options through one entry point, `packages/render/Settings.ts`. Each layer
declares its own options there or beside its code, each with what it takes and its default: the render
pipeline in `packages/render/Settings.ts`, and the app in `demos/AppSettings.ts`, which merges the two.
A project that uses the render pipeline alone reads only the render pipeline's options. The
table's Owner column is the layer whose table declares the option. The entry point parses the
address once. It warns in the console, as `[settings] ?name=value: why`, about each option that no
layer declared and each value outside what its reader distinguishes; the app then goes on as it
would without the warning. This table is written from the declarations
(`node tools/repo/verify-settings.mjs --write`; `npm run check` runs it without `--write` to keep
the two equal).

<!-- every-option:start (written by tools/repo/verify-settings.mjs --write) -->

| Option | Takes | Without it | Owner | What it sets |
| --- | --- | --- | --- | --- |
| `paused` | named (its value unread) | running | render | pauses the scene and both clocks; with it the page is in the test mode |
| `t` | a number from 0 | 0 | render | the scene time (s) |
| `dpr` | a number from 0 | the display's ratio, capped | render | pins the canvas's pixel ratio |
| `hour` | a number | 8 (12 on `scenes.html`) | render | the hour of the day |
| `preset` | `dawn`, `sunrise`, `noon`, `golden-hour`, `sunset`, `dusk`, `midnight` | golden-hour | render | the hour by its sun |
| `dayLength` | a number from 30 | 1440 (2880 on `scenes.html`) | render | seconds per day |
| `moon` | a number | 0.5 | render | the moon's phase (0.5 full) |
| `clock` | `paused` | running | render | `paused`: freezes the day clock only |
| `weather` | `clear`, `fair`, `cloudy`, `overcast`, `rain`, `storm`, `fog` | auto, from fair | render | holds this weather (the parked ones on debug pages only) |
| `wind` | `light`, `gentle`, `fresh`, `strong` | the sky's | render | the wind's level; holds the weather |
| `windDir` | a number | the sky's (40) | render | the wind's heading (degrees); holds the weather |
| `waves` | a number, 0 to 3 | 1 | render | the sea's wave height, a factor on the wind's (0: a level sea) (debug pages only) |
| `clouds` | a number, 0 to 1 | the weather's | render | overrides the cloud coverage |
| `dayFog` | named (its value unread) | off | render | the day's fog layer under a clear or fair sky |
| `seaFog` | named (its value unread) | off | render | the deep sea fog |
| `quality` | `low`, `medium`, `high`, `ultra` | ultra | render | the quality tier, the settings menu's preset |
| `aa` | `taa`, `off`, `gt` | the tier's (taa); off in the test mode | render | the anti-aliasing mode (`gt` on debug pages only) |
| `hdr` | `on`, `off` | off; the player's display setting on an HDR display | render | `on`: an HDR canvas, the highlights past SDR white (post/HdrOutput.ts) |
| `fsrDebug` | named (its value unread) | off | render | FSR 3's debug view over its output, under `aa=taa` (debug pages only) |
| `post` | a comma list of `legacy`, `inline-composite`, `three-fsr`, `store-scene` | none | render | the frame graph without the first performance round's changes |
| `gpuTimer` | `off` | on | render | `off`: the dynamic resolution without its timestamp queries |
| `drsStore` | `on`, `off` | on, off in an automated browser | render | whether the dynamic resolution starts from the scale it last held |
| `frameRate` | a number from 0, or `auto` | auto | render | the frame rate the loop holds (0: every refresh) |
| `submits` | `each` | batched | render | `each`: three's own submit per pass |
| `submitBatch` | a comma list | SubmitBatch.ts's | render | the submit batching's policy: `hold,wait,idle` |
| `fgOps` | `derived`, `legacy`, `store`, `off` | derived | render | the frame graph's attachment ops |
| `fgPrime` | `0` | on | render | `0`: the warm-up renders nothing ahead |
| `fgview` | text | off | render | the frame graph's debug view of one resource (debug pages only) |
| `debug` | named (its value unread) | off | render | a debug page: the handles on `window`, the debug options |
| `flags` | a comma list | none | render | sets debug flags as the page loads (`name:value,...`) (debug pages only) |
| `tune` | text | none | render | tunable parameters' values before anything builds (base64 JSON) (debug pages only) |
| `testMode` | `0` | on with `paused` | render | `0`: a paused page outside the test mode |
| `profile` | named bare, `frames`, `labels` | off | render | loads the frame profiler (`frames`: without GPU timestamps; `labels`: each pass given its label as its GPU label, for Instruments) |
| `vegPrepass` | `0`, `coverage` | on | render | the vegetation's depth prepass: off, or with coverage kept |
| `ambientProbes` | `off`, `sky`, `bounce`, `irradiance` | off | render | shows the ambient light's probes (debug pages only) |
| `windView` | named bare, `arrows`, `plants` | off | render | makes the vegetation's wind visible (debug pages only) |
| `scene` | `ball`, `empty`, `sea`, `plants`, `instances`, `campfire`, `detail`, `wood`, `cove`, `glade`, `sky`, `people`, `ui` | none | app | the test scene `scenes.html` shows |
| `place` | text | none | app | the address the `detail`, `wood`, `cove`, `glade` and `sky` scenes read what they draw from and send their pictures to; for `ui`, the interface it shows, as `town` |
| `who` | a comma list | seven of all ages | app | who stands in the test scene `people`, by the names of their files |
| `motion` | text | free | app | the way of moving `motions.html` shows, one of the motion library's (`tools/motion/library.json`) |
| `motionThing` | text |  | app | the thing the figure holds on `motions.html`, one of `demos/motions/things.ts` (none: what the way of moving is shown with) |
| `motionWho` | text | p10 | app | who moves on `motions.html`, by the name of their file |
| `motionWith` | text | p03, or p10 beside a woman | app | who does with them there what two do together |
| `motionView` | `front`, `side`, `top`, `three-quarter` | three-quarter | app | the side `motions.html` looks at the figure from |
| `joints` | named (its value unread) | off | app | shows the figure's joints on `motions.html` |
| `shot` | text | none | app | the shot `cameras.html` holds, by its name in packages/camera/shots.ts, `t` seconds after it began |
| `shotAt` | text | 0,2,0 | app | where the person stands whom that shot is on: x and z (m) and the way they face (degrees) |
| `person` | text | the last one made | app | the person `create.html` begins with, by the code it hands on |
| `making` | `face`, `features`, `body`, `skin`, `hair`, `clothes` | face | app | the page of `create.html` that lies open |
| `round` | a number, -180 to 180 | the page's own | app | from where `create.html` looks at the person, round from straight ahead toward their left (degrees) |
| `afar` | a number, 0 to 1 | the page's own | app | how much of the person `create.html` shows: 0 their face, 1 all of them |
| `tier.<setting>` | text | the tier's | render | overrides one setting of the tier (`tier.post.hazeGrid.width=128`) |

<!-- every-option:end -->
