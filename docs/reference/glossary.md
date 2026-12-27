# Glossary

The project's own terms, and standard terms with a meaning specific to this project, as the docs and
the code use them. Each entry names the file or page that explains the term in full.

Ambient volume
: A grid of ambient light probes that a scene supplies, relit every frame from the sky's spherical
  harmonics and the key light (`packages/render/lighting/AmbientRelight.ts`). It supplies the fill
  light in shadowed areas: every lit material reads it for its ambient diffuse lighting
  (`packages/render/lighting/AmbientSample.ts`).

Baking lighting into albedo
: Tuning a material's colour to make up for an error in the lighting.

Binding
: The page of this project's facts that goes with a skill: a skill in `skills/<name>/SKILL.md`
  states a general method, and its binding in `docs/bindings/<name>.md` gives the files, tools,
  values and checks that the method uses here.

Cloud deck
: A closed, continuous layer of cloud covering the sky, as under the overcast weather.

Fresh load
: A browser page loaded from scratch with a given URL, with no earlier scene or history. A scene
  jump must leave the page in the same state as a fresh load
  ([Architecture rules](architecture-rules.md#rule-4-determinism-and-path-independence)).

GPU lock
: The lock that every tool rendering the scene in a browser takes (`tools/kit/gpu-lock.mjs`).
  Timing runs hold it alone; paused captures and probes share it ([GPU lock](gpu-lock.md)).

History-dependent effect
: A rendering effect whose output depends on earlier frames: a temporal resolve, exposure
  adaptation, lighting or fog accumulated over frames, vegetation that responds to what passes
  through it, a per-frame physics simulation. A scene jump clears its history, and on a still scene
  it converges or the test mode freezes it or turns it off
  ([Architecture rules](architecture-rules.md#rule-4-determinism-and-path-independence)).

Kept weathers
: Clear and fair: the weathers in which every change must work. The other weathers are parked.

Key light
: The one dominant light in the scene: the sun by day, the moon by night.

Keyframe
: A set of look values given at one sun elevation (`packages/render/post/DayKeys.ts`). A value
  rests at each keyframe and is blended smoothly between neighbouring keyframes. The code calls a
  keyframe a key, as an animation curve does (`DayKeys`, `HazeKey`, `ExposureKey`).

Lighting
: The stage of the look that sets the lighting and post-processing for the whole scene, by weather
  and hour, after lookdev has made each material right on its own.

`Look`
: The type of a complete set of look values (`packages/render/look/Look.ts`): the values chosen for
  the rendered image rather than measured or derived, one table per system (ambient balance, sky,
  haze, exposure, tone curve and colour grade, and others). The app picks one set and passes it to
  the render pipeline's stages; the render pipeline also carries a neutral set
  (`packages/render/look/NeutralLook.ts`).

Lookdev
: Look development: making each material right on its own. Its values are checked against the
  real range ([Material values](../../skills/fitting-a-look-to-reference-images/SKILL.md#material-values)).

NPC
: A character of a game that the player does not play. What decides for one is its mind
  (`packages/npc/`), a language model that reads a page and answers with an act or a line said.

Parked
: Kept compiling and loadable by name, but out of the default checks until revived as its own
  milestone: the weathers cloudy, overcast, rain, storm and fog (`PARKED_WEATHER` in
  `packages/render/sky/Weather.ts`). New work need not support them.

Pre-exposure
: The scale that every writer of the scene's colour and metering light multiplies by, and every
  reader in scene units divides out (`packages/render/post/PreExposure.ts`).

Quality tier
: A named set of the settings that a frame's cost depends on, one row in each layer's quality
  table (`packages/render/Quality.ts`), merged by the app
  (`app/Graphics.ts`): ultra (the reference), high, medium and low. A
  lower tier may draw with a cheaper method.

Scene jump
: A move of a loaded page to another scene (`establishScene` in
  `packages/render/assemble/SceneJump.ts`). It clears every state the earlier scene left behind, so
  the page then holds what a fresh load of the same URL holds.

Settled
: The page's signal that a paused frame is final (`settled`, `packages/render/post/Settled.ts`).
  Captures are taken once it is true.

Sward
: The meadow's grass as one even cover, about 0.5 m tall.

Temporal modes
: The anti-aliasing modes that resolve over frames: `taa` and `gt` (the ground truth,
  debug builds only), as opposed to `off` (`packages/render/post/Antialiasing.ts`).

Test mode
: A paused page rendered without anti-aliasing (`aa=off`), with every history-dependent effect
  frozen or off, and captured once `settled` is true. In the test mode, a paused frame is
  reproducible between runs and equals a fresh load's frame ([Test mode](test-mode.md)).
