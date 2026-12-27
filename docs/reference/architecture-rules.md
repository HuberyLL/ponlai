# Architecture rules

The rules that apply across the layers, in full. [ARCHITECTURE.md](../../ARCHITECTURE.md) states
each rule in one sentence under the same number; this page gives the rule, why it holds, what
enforces it and the mistake it came from. Where a module owns the detail, the rule links to the
module's header comment instead of repeating it. Numbers are never reused: 1, 2, 6, 8, 9, 20,
21 and 22 are not in use.

Contents:

- [Rule 3: Outside input is checked once, at the
  entrance](#rule-3-outside-input-is-checked-once-at-the-entrance)
- [Rule 4: Determinism and path independence](#rule-4-determinism-and-path-independence)
- [Rule 5: Generic generation](#rule-5-generic-generation)
- [Rule 7: Content is registered definitions; the core names
  none](#rule-7-content-is-registered-definitions-the-core-names-none)
- [Rule 10: Four layers, one direction](#rule-10-four-layers-one-direction)
- [Rule 11: A package is imported through its entry
  points](#rule-11-a-package-is-imported-through-its-entry-points)
- [Rule 12: One place assembles; each state has one
  owner](#rule-12-one-place-assembles-each-state-has-one-owner)
- [Rule 13: Only the app layer touches browser
  globals](#rule-13-only-the-app-layer-touches-browser-globals)
- [Rule 14: Outside settings are checked once, at one
  entrance](#rule-14-outside-settings-are-checked-once-at-one-entrance)
- [Rule 15: A scene change is announced once, and whatever depends on it
  follows](#rule-15-a-scene-change-is-announced-once-and-whatever-depends-on-it-follows)
- [Rule 16: Materials describe surfaces; lighting is computed in one place; the look is passed
  in](#rule-16-materials-describe-surfaces-lighting-is-computed-in-one-place-the-look-is-passed-in)
- [Rule 17: One convention for distance, light, exposure and
  time](#rule-17-one-convention-for-distance-light-exposure-and-time)
- [Rule 18: One registered definition adds one
  thing](#rule-18-one-registered-definition-adds-one-thing)
- [Rule 19: A source file stays under 1500 lines](#rule-19-a-source-file-stays-under-1500-lines)
- [Rule 23: three.js internals are used in one
  place](#rule-23-threejs-internals-are-used-in-one-place)
- [Rule 24: What lasts is a fact](#rule-24-what-lasts-is-a-fact)

## Rule 3: Outside input is checked once, at the entrance

Each tool an NPC's model can call has a schema for its arguments, checked before anything acts on
them: [schema.ts](../../game/npc/mind/schema.ts) and
[Tool.ts](../../game/npc/mind/Tool.ts). What the world is asked to do is then taken as given, and
the world refuses with a reason what it cannot do now.

**Why:** one check keeps the rest short and the refusals uniform.

**Enforced by:** [verify-npc.mjs](../../game/tools/npc/verify-npc.mjs) and review.

**Came from:** rules that each defended against bad data did it differently and missed cases: a
count that was not a number fell back to 1, and a key named `__proto__` broke a copy.

## Rule 4: Determinism and path independence

The world, the weather, the wind and every state integrated over time (the wind's travel, the
fog's time) are functions of the recipe, the seeds, the scene clock, the weather and the calls made. They never depend on the path taken, the thread count or the frame rate.
After a scene jump (`establishScene` in
[SceneJump.ts](../../packages/render/assemble/SceneJump.ts)), a page holds the scene that a fresh
load of the same URL holds.

Rendering may keep a history-dependent effect (a temporal resolve, exposure adaptation, lighting or
fog accumulated over frames, vegetation that responds to what passes through it, a per-frame physics
simulation) when the effect meets three conditions:

- A scene jump clears its history, as the jump clears every state a scene leaves behind (a cache, a
  history, a size that only grows, a window that follows the camera).
- On a still scene it converges to the same result whatever came before, or the test mode can
  freeze it or turn it off.
- Its frames are compared within a tolerance
  ([tools/kit/parity/README.md](../../tools/kit/parity/README.md), How a tolerance is set).

Its per-frame update reads the scene clock's step, never the wall clock, so a stepped clip is
reproducible (rule 17 names the three cadences that follow the wall clock's step). The test mode is
a paused page without anti-aliasing (`aa=off`), with every history-dependent effect frozen or off,
captured once the page's `settled` signal is true ([Test mode](test-mode.md)). Pictures are compared
for visible differences, in every mode: a change need not keep identical pixels. A new
history-dependent effect follows the [verifying-rendering-changes
binding](../bindings/verifying-rendering-changes.md), History.

What moves on its own in the scene (an animal that steers, avoids and reacts, a body under physics)
may be a stepped simulation instead of a function of the scene clock. Its state is integrated, and
it keeps the rule this way:

- It advances by a fixed step, a whole number of steps for the scene time that has passed, never by
  the frame's length, so the frame rate does not change where it is.
- Its start is a function of the land, the seeds and the scene it starts in. A load and a scene
  jump both make that start and run the same fixed number of steps before the first frame, so a
  jump's frame equals a fresh load's.
- The same start and the same number of steps give the same state on every run: no wall clock, no
  thread count, no order taken from an unordered collection.
- A paused page takes no step, so the test mode's frame stays reproducible.
- It may run in full only near the camera's view and move what lies out of it by a cheaper rule. The camera is then one of
  its inputs: with a still camera, a load and a scene jump both start every part as the camera sees
  it, so a jump's frame still equals a fresh load's with the same camera. Where an unseen part ends
  up depends on where the camera looked; headless, with no camera, every part runs in full.

A stepped simulation gives up one thing: a clock set to an hour no longer draws what a clock run to
that hour draws, because its state depends on how long it has run since its start. So it is for
what no viewer can check against the hour (where an animal is, how a body came to rest), and what
the clock or the weather defines (the sun, the tide, the wind's field, growth, a day's rhythm such
as which animals are out) stays a function of them, read by the simulation as its input.

**Why:** a save or a replay must play on as the original would have, and captures from before and
after a change are comparable only when nothing else moved between them.

**Enforced by:** [scenes.mjs](../../tools/render/scenes.mjs) `--verify`, the parity captures, and the
code lint's `ponlai/scene-clock`, which refuses the wall clock in code that changes the scene.

**Came from:** a cliff wall's exposure kept state across calls, and a history outlived a scene jump
(rule 15).

## Rule 5: Generic generation

A land is worked out from its recipe and seeds. So everything placed on it derives from the land and
from noise fields with fixed seeds: hashes of position, or random streams seeded per world-anchored
cell, never one running stream across many items. Nothing comes from coordinates placed by hand, and
counts follow the measured length or area. Everything fitted to the land follows the same rule: the
views, the camera's ways, the shore. Generation stays deterministic whatever the thread count (rule 4).

**Why:** the land a recipe leaves is never the one anyone tuned by hand.

**Enforced by:** review.

**Came from:** a shore's stones came from one running random stream along the coast, so that one stone
more moved all after it.

## Rule 7: Content is registered definitions; the core names none

A need, an item, a building, what a thing yields and an activity an NPC can choose are each one
definition, which the world registers once ([kinds.ts](../../game/npc/kinds.ts)), with words for
it in each language. The minds read the definitions by id or in the order registered, and never name
one.

**Why:** the minds serve any game's world, and a game's content grows without a change to them.

**Enforced by:** [verify-npc.mjs](../../game/tools/npc/verify-npc.mjs), which plays on kinds registered as
an example ([sample.ts](../../game/npc/sample.ts)).

**Came from:** with content written into the core, each new resource touched the tick, what a
character perceived, the rules of its bag and the interface.

## Rule 10: Four layers, one direction

The code has four layers. The lowest holds the render pipeline
([packages/render/](../../packages/render/)), the motion library
([packages/motion/](../../packages/motion/)), the camera system
([packages/camera/](../../packages/camera/)), the interface system
([packages/ui/](../../packages/ui/)), the terrain generator
([packages/terrain/](../../packages/terrain/)) and the state of a world
([packages/state/](../../packages/state/)). Above it stand the figures
([packages/figure/](../../packages/figure/)) and the open world
([packages/world/](../../packages/world/)); above those the game's content
([game/content/](../../game/content/)), its NPCs' minds ([game/npc/](../../game/npc/)) and its
interface ([game/interface/](../../game/interface/)); on top the app layer ([demos/](../../demos/)). A
file's folder is its layer. A layer imports only from its own layer and the layers below it, and the packages of one
layer do not import each other. Where a lower layer
needs something an upper one has (the ground's albedo for the bounced light, the land's extent for the
sea, a pass of its own in the frame), the lower layer declares the interface and the upper one
fills it when the app assembles the layers.

The rule also holds where no import shows the dependency. A lower layer never tells an upper
layer's objects apart by a name. A key a layer names in an object's `userData` is one that the
render pipeline declares ([UserData.ts](../../packages/render/UserData.ts)), or one that its own
layer declares and keeps to itself.
What a headless entry point loads is free of three.js, whichever layer it is in. The
tools and the checks are white-box: they may import any layer.

The render pipeline's names hold no proper name of a place it draws: what it shares with a scene is
named for what it is (the dusk window of what glows at night, the sky light lent to the land).
Ordinary words for an open-air scene stay the
render pipeline's own: the meadow's screen-space shadows, canopy and depth pass, the blade family's
ambient tint (`swardTint`), the debug view's kinds and the grade's bands. The debug flags are one
open object for every layer.

**Why:** the render pipeline is meant to be usable without what this repository draws with it, and a
test scene builds it alone. A render pipeline that imports its content cannot be built, read or checked
without it, and every change to the content then risks the frame.

**Enforced by:** [verify-layers.mjs](../../tools/repo/verify-layers.mjs). It reads every import
(static, type-only, re-export, dynamic, a worker's URL). It fails on an import that points upward
or to the package beside, on a package import within the reach of a headless entry
point, and on a `userData` key that no list declares. It does not see a key reached through an alias
of the `userData` object or by a computed name.

**Came from:** none on record.

## Rule 11: A package is imported through its entry points

Each package offers entry points, files that hold only re-exports
([tools/repo/layers.json](../../tools/repo/layers.json), `entryPoints`, lists them all): a main one
(`index.ts`), and, where another package or Node.js needs its plain part, a headless one free of
three.js ([render/data.ts](../../packages/render/data.ts),
[ui/sentences.ts](../../packages/ui/sentences.ts)). The terrain generator, the state of a world and the
NPCs' minds are not on the list, since only tools use them yet.

The render pipeline has more, for two reasons. Some hold what a page needs before the rest loads: the
setup entry point ([render/setup.ts](../../packages/render/setup.ts)) the settings, the quality tiers
and the look's types and neutral set, and the browser entry point
([render/browser.ts](../../packages/render/browser.ts), rule 13) the browser host. The others hold a
part that stands on its own: what the numbers of a grown plant, a ground, a sea floor, the pieces
any thing is made of, a building and an animal are read by ([render/plants.ts](../../packages/render/plants.ts),
[render/ground.ts](../../packages/render/ground.ts), [render/reef.ts](../../packages/render/reef.ts),
[render/making.ts](../../packages/render/making.ts),
[render/building.ts](../../packages/render/building.ts),
[render/creatures.ts](../../packages/render/creatures.ts)); and the detail system, the new light, the
effects, the new water and the new sky (`detail/`, `light/`, `effects/`, `sea/`, `clouds/`, `heavens/`,
each its `index.ts`), which only the pages they are built on load.
Each entry point exports only the names another
package takes, and each name comes from one entry point.
Another package, or the app layer, imports a package only through them. The modules the app loads
on demand (the debug probes) are lazy entry points, imported dynamically, so
they stay in chunks of their own.

An entry point loads its whole package, so a module does nothing as it loads but declare and
register: no `await` and no read of browser globals. A module may still hold state at module level
(uniforms, buffers, tables) and compute constants from the settings as it loads, so that state is
one per process. A page holds one render pipeline at a time, and the parts that would clash say so:
a second light table, or a second install of the shared uniforms, throws while a scene holds them.
A module that holds a scene's state registers, as it loads, the release that puts the state back as
it was when the page loaded ([SceneDispose.ts](../../packages/render/SceneDispose.ts)). A running
scene's `dispose()` runs these releases, so a scene started after it on the same page draws as a
fresh load does.

**Why:** what a package offers is a list that can be read and reviewed, and a change inside a
package cannot break another.

**Enforced by:** [verify-layers.mjs](../../tools/repo/verify-layers.mjs) for the imports and the
lazy entry points ([tools/repo/layers.json](../../tools/repo/layers.json));
[verify-entry-points.mjs](../../tools/repo/verify-entry-points.mjs) for what a module does as it
loads, and it loads the headless and setup entry points in Node.js;
[scenes.mjs](../../tools/render/scenes.mjs) `--rebuild` for a scene started after another's
`dispose()`.

**Came from:** a module that did work as it loaded made the order of the imports part of the
program.

## Rule 12: One place assembles; each state has one owner

Only the app layer builds across packages, a page at a time, such as
[demos/scenes/ScenePage.ts](../../demos/scenes/ScenePage.ts) for the test scenes. The render pipeline offers
stages: functions that take their layer's object and what they need as arguments, and put what they
build on that object ([RenderStages.ts](../../packages/render/RenderStages.ts): its header gives the stages and their
order; the frame stages are
[FrameStages.ts](../../packages/render/FrameStages.ts)'s). The pages build through the render
pipeline's assembly (`startScene`, [StartScene.ts](../../packages/render/assemble/StartScene.ts)).
The assembly calls the render pipeline's stages in one fixed order and the app's content in named
slots between them. The order affects
the rendered output (rule 4), because the order in which materials are first built changes their
shader code. A part reaches another through what it was given or through a registry the other owns
(rule 18). A state that changes has one owner, the only code that writes it; the others read it or
call the owner's operation.

The rule is not yet fully met:

- The scene's shared uniforms ([shared.ts](../../packages/render/shared.ts)) are one module-level
  object that every material imports, instead of a parameter.
- The app layer still sets a few fields of the render pipeline's objects directly.

**Why:** a test scene must be able to build the render pipeline alone, which
it cannot while parts find each other through module-level objects; and two writers of one value
hide a dependency that breaks under the next change.

**Enforced by:** [verify-layers.mjs](../../tools/repo/verify-layers.mjs) lists the module-level
objects that another file writes (`STATE`, and `ACROSS` for a writer in another layer); both lists
only shrink. It sees an assignment rooted at the imported object, not a method that mutates it, a
GUI bound to a field or a write to a field of a stage's object.

**Came from:** parts that found each other through module-level objects kept a test scene from
building the render pipeline alone.

## Rule 13: Only the app layer touches browser globals

The packages never reach the URL, the storage, the document
or the window through browser globals. They are given what they need from the browser: the canvas
and the elements they draw into, the settings (rule 14), the storage's values, and the URL that
assets load from. A module that is handed an element reaches that element's document and window
through it, for input, focus and visibility (the frame-rate readout, the interface's keys).

A few needs have one module each, and no other file may use them:

- a running scene's host in a browser page: the window's size and events, the document's
  visibility, the storage, the loading screen and the globals the tools read
  ([BrowserHost.ts](../../packages/render/assemble/BrowserHost.ts)), behind the render pipeline's
  browser entry point (`render/browser.ts`), which only the app layer imports;
- the frame pacing ([FramePacer.ts](../../packages/render/post/FramePacer.ts));
- the asset fetches ([FetchAsset.ts](../../packages/render/FetchAsset.ts));
- the questions to the models, a page's to its own server
  ([Remote.ts](../../game/npc/brain/Remote.ts)) and that server's to the models
  ([Server.ts](../../game/npc/brain/Server.ts));
- a canvas used to draw a texture
  ([LeafTexture.ts](../../packages/render/vegetation/LeafTexture.ts));
- the parsing of the URL's query ([Settings.ts](../../packages/render/Settings.ts));
- starting the workers, in the module that names each worker's script, because the build bundles a
  worker only from a literal URL beside it: the shore's in
  [ShoreWaves.ts](../../packages/render/ocean/ShoreWaves.ts).

Decoding an image through an off-screen canvas (`createImageBitmap`, `OffscreenCanvas`) does not
count as a browser global, because a worker has it too. A constant the build provides (whether this
is a development build, the URL assets are served from) does not count either, and may be read
anywhere except in what a headless entry point loads.

**Why:** the same code runs in a worker, in Node.js under the tools and in a test scene, and none of
them has this page. A module that reads the URL decides its behaviour where nobody can pass it
another.

**Enforced by:** [verify-layers.mjs](../../tools/repo/verify-layers.mjs) fails on a browser global
outside the files listed for it (`PAGE_NEEDS`, each with the names it may use). It does not see browser globals reached through an element's
document or window, through `globalThis`, or by a name off its list (`PAGE`). These routes are in
use: the figures ask for idle time through `globalThis.requestIdleCallback` (their ages), the render
scale reads `devicePixelRatio`, and the frame's passes read a global
that a tool sets on the page (`__PONLAI_CLIP__`, set by
[capture-clip.mjs](../../tools/kit/parity/capture-clip.mjs)) and snap the exposure's adaptation
while it is set.

**Came from:** none on record.

## Rule 14: Outside settings are checked once, at one entrance

This is rule 3 on the rendering side. Each URL option is declared once, with a name, a type, a
range and a default, in the table of the lowest layer that reads it: the render pipeline's in
[Settings.ts](../../packages/render/Settings.ts), and the app's beside
its code ([AppSettings.ts](../../demos/AppSettings.ts)), so a new option in an upper layer leaves the render pipeline unchanged. The entry module
merges the tables (a name that two layers declare throws), parses the URL against them and installs
the settings before any module that reads them loads; no other module parses an option. A layer
reads by its own names and those of the layers below it, so a lower layer cannot read an upper
layer's option. The installed settings never change while a page is loaded. How they are read,
what happens where nothing installed them, and what may change on a running page:
[Settings.ts](../../packages/render/Settings.ts), its header.

The quality tiers are declared the same way. Each layer declares its part of the quality beside its
code: its settings' row per tier, the runtime parts that apply them and its menu options (the
render pipeline's in [Quality.ts](../../packages/render/Quality.ts) and
[GraphicsOptions.ts](../../packages/render/GraphicsOptions.ts)). The app merges the parts it builds
([Graphics.ts](../../demos/Graphics.ts), `createGraphics`, which throws on a field, option or part
that two layers declare), and the entry refuses a `tier.*` option that names no layer's field. A
layer reads its own row, with the `tier.*` options of its own fields over it. The stage that builds
a runtime part registers the function that applies its settings
([QualityParts.ts](../../packages/render/QualityParts.ts)), and a page throws before its first
frame when a part its layers declare has none.

**Why:** one entrance reports a mistyped option, and the docs' list of the options is generated from
the tables instead of being kept by hand.

**Enforced by:** [verify-layers.mjs](../../tools/repo/verify-layers.mjs) fails on a read of the URL
outside the entrance. [verify-settings.mjs](../../tools/repo/verify-settings.mjs) fails when
[url-options.md](url-options.md) and the tables differ, and when an option's layer is above a layer
that reads it. It sees an option read by its name through the settings' entrance, not one read
through a helper that takes the name as an argument.
[verify-graphics-options.mjs](../../tools/render/verify-graphics-options.mjs) fails when two
layers' parts of the quality share a name, and on an option or a tier's row that does not fit the
merged table.

**Came from:** fifteen modules each read the URL their own way, a mistyped option was silently
ignored, and the list of options in the docs was kept by hand.

## Rule 15: A scene change is announced once, and whatever depends on it follows

One change reaches across the layers: the scene is cut or jumps (a seek, a jump of the clock or
the weather, a new scene, the page shown again). Each layer declares its own reasons
([SceneEvents.ts](../../packages/render/post/SceneEvents.ts)). Whatever keeps state from the scene
registers how that state is cleared in the table of histories
([SceneHistory.ts](../../packages/render/post/SceneHistory.ts)). A cut and a jump walk this table in
the order registered, and the table names none of its entries. A jump clears the render pipeline's
entries, then the page's own, then the render pipeline's lighting, because the jump calls the three
registration functions in that order ([SceneJump.ts](../../packages/render/assemble/SceneJump.ts)).

An ordinary event bus would not do: the order in which the entries are cleared affects the rendered
output (rule 4), and a table walked in order keeps it.

**Why:** when the announcer named each dependent, every new one meant a change to the announcer and
to the app layer, and a forgotten one showed only later.

**Enforced by:** [scenes.mjs](../../tools/render/scenes.mjs) `--verify` checks the
result: after a scene jump, the page draws a fresh load's frame.

**Came from:** a history that outlived a scene jump.

## Rule 16: Materials describe surfaces; lighting is computed in one place; the look is passed in

A material states what the surface is (its albedo, roughness, normal, what light passes through it,
where it is wet) and names the lighting model that shades it. The lighting model takes the key
light, the shadows, the ambient light, the bounce light, the local lights and the metering from the
render pipeline. No material reads the sun, the sky or the exposure, and none is tuned to make up
for the lighting.

The values chosen for the look, instead of measured or derived (the ambient balance, the sky's
gains, the haze keyframes, the exposure keyframes, the tone curve and the colour grade, by weather
and hour), are the look: typed tables, one per system
([packages/render/look/](../../packages/render/look/)), which the render pipeline is given and
does not own. The render pipeline carries a neutral set
([NeutralLook.ts](../../packages/render/look/NeutralLook.ts): every gain one, every offset zero, no
grade, one exposure keyframe for the whole day), and its own modules hold only physical constants
and the constants of their methods. Every system takes its tables as an argument
where it is created, from the set the app passes to its stages; no module holds a look. Where each
table is created, and the values that do not pass through the look yet:
[Look.ts](../../packages/render/look/Look.ts), its header.

**Why:** a material tuned to make up for the lighting breaks when the lighting changes. A look spread
over the sky, the haze, the exposure and the grade cannot be read, compared or replaced as one thing,
and a second scene needs its own look without editing the render pipeline.

**Enforced by:** [verify-look-params.mjs](../../tools/render/verify-look-params.mjs) checks that
each system holds its own set's values. Whether a value belongs to the look or to physics is a
judgement, left to review. A new material takes its values as
[Material values](../../skills/fitting-a-look-to-reference-images/SKILL.md#material-values) says and
is lit as [Materials](../bindings/writing-tsl-and-passes.md#materials) says.

**Came from:** none on record.

## Rule 17: One convention for distance, light, exposure and time

- Distance is in metres, y up, and the sea's rest level is the water level every module reads.
  Angles are radians in code and degrees where a person types them.
- Light is scene-linear, in the Rec. 709 primaries
  ([ToneSpace.ts](../../packages/render/post/ToneSpace.ts)), in one relative unit: the sun above the
  atmosphere has the illuminance `SUN_ILLUMINANCE`
  ([Atmosphere.ts](../../packages/render/sky/Atmosphere.ts)), and every radiance and irradiance is
  on the same scale, so the sun, the sky and their reflections keep their true ratios. One factor
  (`SCENE_RADIANCE_SCALE`, [Radiometry.ts](../../packages/render/lighting/Radiometry.ts)) brings
  that unit into a half float's range; it is applied where the light enters and undone where the
  exposure reads.
- Albedo is the linear diffuse reflectance of the real material, within the real range.
- Exposure is in stops: EV is log2 of the factor that brings scene radiance to the exposed image.
  What a render target stores is the scene's value times a whole power of two (the pre-exposure,
  [PreExposure.ts](../../packages/render/post/PreExposure.ts)): every writer multiplies by it and
  every reader in scene units divides it out. The sky's bakes store at a power of two of their own.
- The metering light a material writes is the luminance a white diffuse surface would show there:
  the luminance of the irradiance over pi
  ([MeterLight.ts](../../packages/render/lighting/MeterLight.ts)).
- Time is the scene clock's, in seconds. The hour of the day is derived from it by one function,
  and a per-frame update reads the clock's step, never the wall clock. Three cadences are the
  exception: the sky's cross-fade between two bakes, the interval between periodic sky bakes and the
  interval between redraws of the refracted sun's map follow the wall clock's step. The frame passes
  that step to the render pipeline's frame stages as well (`environmentDt`,
  [SceneFrame.ts](../../packages/render/assemble/SceneFrame.ts)). These cadences decide when a bake
  or a redraw lands, not what it draws. On a paused page, a sky bake is due only when the clock, the
  weather or the hour changed; the refracted sun's map is drawn exactly once the lighting is at
  rest; and the `settled` signal waits until the cross-fade has ended and nothing is due. A stepped
  clip passes the render pipeline its fixed step as that delta and restarts the two intervals with
  each call, so the clip is reproducible. On a running page, the frame a bake lands in depends on
  the frame rate.

**Why:** otherwise only the person who wrote a value knows its unit.

**Enforced by:** [verify-radiometry.mjs](../../tools/render/verify-radiometry.mjs) checks the
light's scale in a loaded page; the code lint's `ponlai/scene-clock` refuses the wall clock in code
that changes the scene; review for the rest.

**Came from:** each of these was once two conventions that met in a factor nobody could name; the
sky's irradiance readback waited on a wall-clock gate.

## Rule 18: One registered definition adds one thing

The render pipeline is extended at named points. Each is a registry that its owner reads in the
order registered and never by name (rule 7, on the rendering side). Each owner's header gives its
registry's terms:

- a plant kind ([vegetation/Registry.ts](../../packages/render/vegetation/Registry.ts));
- a kind of local light ([LocalLights.ts](../../packages/render/lighting/LocalLights.ts));
- an extra pass of the frame ([ExtraPass.ts](../../packages/render/post/ExtraPass.ts));
- a layer's scene events ([SceneEvents.ts](../../packages/render/post/SceneEvents.ts));
- what a cut or a scene jump clears ([SceneHistory.ts](../../packages/render/post/SceneHistory.ts),
  rule 15);
- the kinds of the debug view ([debug/Classes.ts](../../packages/render/debug/Classes.ts)): a
  closed list owned by the render pipeline; a scene registers rules that pick one of them, not new
  kinds.

A plant kind, a kind of local light and an extra pass each declare two things, or the registry
refuses them ([Extensions.ts](../../packages/render/Extensions.ts)): the quality setting that
governs their cost (`cost`) and their test-mode behaviour (`testMode`). The two are declarations
that the registry checks for, not hooks. What each registration takes:
[Extension points](extension-points.md).

These are not registries: the marks the layers leave for each other in three.js's `userData` (a
declared list, rule 10); a weather (a closed set of names with their presets,
[Weather.ts](../../packages/render/sky/Weather.ts)); the quality tables (one per layer, merged by the app as its
URL options are, rule 14, where a new setting is a new field of the table of the layer that reads
it). Work a scene does every frame is not registered either: the app calls it between the render
pipeline's frame stages, where its order belongs.

**Why:** a render pipeline that names one place's plants cannot draw another scene.

**Enforced by:** [verify-extensions.mjs](../../tools/render/verify-extensions.mjs) registers
definitions of its own and searches the registries' owners for the names of a scene's kinds. It
searches the owners only, not the files that read a registry, and matches a name as a whole word,
so not inside a compound identifier (`grassLod`). A registration's `cost` is a string, so the same
tool reads every definition in the code: each name in its `cost` is `'none'` or a field of a layer's
quality table, and a definition in a file that reads a quality setting does not declare a bare
`'none'`. Whether the named setting is the one that governs the cost stays a judgement.

**Came from:** a new effect that forgot one of the declarations showed the fault only later: a
capture that was not reproducible, or a frame time that crept up.

## Rule 19: A source file stays under 1500 lines

A file that passes the limit is split by what its parts are (a table of the look, the kernels of one
effect, the passes of one stage), never by halving.

**Why:** no reader, human or model, can hold a longer file whole.

**Enforced by:** judgement. The limit is a sign that a file holds several things, not a gate.

**Came from:** files had grown past 2000 lines, each holding three or four things that changed for
different reasons.

## Rule 23: three.js internals are used in one place

The render pipeline depends on parts of three.js that are not its public interface: private members
of the renderer and of its helpers, the WebGPU backend and its device, methods it replaces or wraps,
and three.js code it mirrors. Every such use lives in one folder
([packages/render/three/](../../packages/render/three/)), behind functions named for what they do
(`gpuDevice`, `releaseAttribute`, `wrapPipelineCreation`). The rest of the code calls those
functions and never names a private member or the backend. The folder keeps the list of what it
depends on ([three-internals.json](../../packages/render/three/three-internals.json)), and three.js
is pinned to one exact version in [package.json](../../package.json). A dependency that no longer
holds is an error that names the entry, both in the check and when the app starts
([Internals.ts](../../packages/render/three/Internals.ts)), never a fallback to another path.

The extension hooks that three.js provides for materials, lighting models, shadows and inspectors
(the `setup...` methods, the builder's context) are its interface, not its internals. They are used
where they are needed, and the list names them so that an upgrade notices when one goes away. The
tools are white-box, and a few still use three.js internals themselves, on a list of their own. An
upgrade of three.js follows [upgrade-three.md](../../packages/render/three/README.md).

**Why:** these dependencies cannot be removed without changing the rendered output, so they are
kept where an upgrade can find them all. A fallback that draws a few pixels differently, or builds
one pipeline more, is found weeks later in a capture; an error at startup is found at once.

**Enforced by:** [verify-three-internals.mjs](../../tools/repo/verify-three-internals.mjs) checks
the pin, checks the list against the installed three.js, and checks that no file outside the folder
uses three.js internals (`TOOLS_KNOWN`, the tools' list, only shrinks).

**Came from:** none on record.

## Rule 24: What lasts is a fact

What a game cannot work out again is a fact in the state of its world
([packages/state/](../../packages/state/README.md)), and no system saves anything of its own. A fact
changes only through a change of the world, which is made wholly or not at all and has a reason. What
somebody is doing, and what is waited for, are facts too, never a timer, a promise or a reference. What
can be worked out from facts is derived and may be dropped at any time.

A fact keeps its meaning, unit and shape for as long as it has its name. One that is to mean something
else gets a new name, the old name is retired, and a conversion makes the one from the other.

**Why:** a save is then complete by itself, and a save of any age is read rightly by the rules of today,
without a number for its version.

**Enforced by:** [verify-state.mjs](../../tools/state/verify-state.mjs) for the package and its sample
worlds, among them a changed declaration against the words as they are written down (`book`). That a
rule keeps nothing beside the facts, and that a changed meaning gets a new name, is judgement.

**Came from:** none on record.
