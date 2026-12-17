# Extension points

The render pipeline's extension points: where a plant kind, a kind of local light, a campfire, an
extra pass of the frame, a scene event or a history is registered, and what each registration
takes. The render pipeline names none of these: each is a definition registered from the layer that
owns it (the island, or a test scene). Why it works this way:
[Architecture rules](architecture-rules.md), rule 18. Before writing a shader or a pass:
[three.js and WebGPU behaviour](three-behaviour.md).

Contents:

- [The two declarations](#the-two-declarations)
- [Plant kinds](#plant-kinds)
- [Kinds of local light](#kinds-of-local-light)
- [Campfires](#campfires)
- [Extra passes](#extra-passes)
- [Scene events](#scene-events)
- [Histories](#histories)
- [Content the profiler measures](#content-the-profiler-measures)
- [What checks a registration](#what-checks-a-registration)

A layer above the render pipeline imports everything it uses from the render pipeline through the
render pipeline's main entry point, `packages/render/index.ts`. When it needs a name that the entry
point does not export, add the name to the entry point.

## The two declarations

Every plant kind, kind of local light and extra pass declares two things, or its registry refuses
it (`packages/render/Extensions.ts`):

| Field | Value | Meaning |
| --- | --- | --- |
| `cost` | a field of a layer's quality table (the render pipeline's `packages/render/Quality.ts`, the island's `packages/island/IslandQuality.ts`), or `'none'` | The quality setting that governs its cost; `'none'` when no tier changes it. The kind has no version per tier: the shared code that draws its kind applies the setting. A new setting is a new field in the table of the layer that reads it; the app merges the layers' tables (`app/Graphics.ts`). |
| `testMode` | `'stateless'`, or `{ held, by, settled }` | Its test-mode behaviour. `'stateless'` when what it draws is a function of the scene alone, with no history. Otherwise: whether the test mode freezes it or turns it off (`held`), the switch or site that does so (`by`), and what the page's `settled` signal waits for (`settled`). |

The declarations are statements that the registry checks for, not hooks. A history-dependent
effect follows [verifying-rendering-changes](../bindings/verifying-rendering-changes.md#history).

## Plant kinds

The type is `VegetationKind` in `packages/render/vegetation/Registry.ts`. Its fields:

| Field | Meaning |
| --- | --- |
| `name` | The kind's name. |
| `root` | The object the scene draws, for a kind with art of its own. |
| `sites` | Where the default plant stands, for a kind without art of its own (in place of `root`). |
| `prepass` | Whether it takes the depth prepass. |
| `shadowFilter` | Its shadow filter; it must match the vegetation tag on its materials. |
| `sunCaster` | Whether it casts into the sun's map. |
| `rainBake` | Whether it is baked into the rain's collision map. |
| `mirrored` | Whether the sea's mirror draws it (`packages/render/ocean/SeaMirror.ts`): false for what its reflection never shows. The tiers below high leave every plant kind out of it (`water.mirrorContent`). |
| `mirrorPrepass` | Optional: whether the mirror draws it behind a depth prepass of its own, for crowns whose leaf cards lie deep over each other in the reflection (the bamboo's leaves, the pines' needles). Each of its draws then costs the main thread a second draw. |
| `cost`, `testMode` | [The two declarations](#the-two-declarations). |

The test scene `app/scenes/plants.ts` registers a kind without art of its own:

```ts
{
    name: 'patch', sites: sites(),
    prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, mirrored: true,
    cost: 'none', testMode: 'stateless',
}
```

The registry:

- Each page makes one registry (`new Vegetation( defaultRoot )`) and adds every kind with `add`, in
  the order the scene draws them. `placeVegetation` (`packages/render/RenderStages.ts`) places the
  kinds and closes the registry; a kind added after it throws.
- On the island the kinds are added in `createVegetation` (`packages/island/IslandStages.ts`). On
  the test scenes' page, a scene returns its kinds from `build()` as `plants`, and
  `app/scenes/ScenePage.ts` adds them.
- A kind drawn with the default plant (`packages/render/vegetation/DefaultPlant.ts`) is a merged
  mesh of leaf cards: it does not move in the wind, read the displacement field or thin with
  distance. A kind with those has a `root` of its own.
- The plant patch scene shows a kind on its own:
  `node tools/render/scenes.mjs <baseUrl> <outDir> --scenes plants`
  ([verifying-rendering-changes](../bindings/verifying-rendering-changes.md#kinds)).
- The plant bed shows a kind on the island, in its light, wind and camera: the island page with
  `plantBed` plants one plant and a patch of each kind in `BED.kinds` (the understory's in
  `BED.understory.kinds`, rows further out; `packages/island/world/PlantSites.ts`) on an open
  stretch of the land, and the parity views `bed-near`, `bed-mid`, `bed-far` and `bed-island`
  frame it. A new kind takes a slot there.

## Kinds of local light

The type is `LocalLightKind` in `packages/render/lighting/LocalLights.ts`. Its fields are `name`,
the two declarations, `sources()`, which returns where its sources stand, and `moves`, true when
its sources move. Each source gives a `position`, and may give an `intensity` (linear RGB, the
illuminance at 1 m) and a `range` (m); without them it is a white point light (`DEFAULT_SOURCE`). A
source under the water sets `water`: it lights only what lies under the water, its light taken
along its distance through the water.

```ts
render.localLights.add( {
    name: 'light test', cost: 'none', testMode: 'stateless',
    sources: () => testLights,
} );
```

- `render.localLights.add` takes a kind at any time after the render pipeline's `createLight` stage
  has made the light table. The table reads the kind's sources when it is added.
- A kind with `moves` is read again every frame the lights are on, and the table is rewritten when
  a source changed; by day nothing is read. Its sources must be a function of the scene clock, so
  that a paused frame and a scene jump read what a fresh load reads. The moon jellies
  (`seaLifeLights` in `packages/island/life/SeaLife.ts`) are such a kind.
- Every kind's light is scaled by the table's single strength, which the app sets each frame through
  the render pipeline's frame stages (`lightNight`), and by the look's art gain, unless the kind sets
  `always`: its sources then shine at their own intensity at every hour, by day too, and the pass
  runs by day while they exist. The campfires' light is such a kind.

## Campfires

`render.campfires` (`packages/render/fire/Campfires.ts`) draws fires baked from a fluid simulation
and lights the scene with them. A layer lights a fire with `add( foot )`, the point on the ground
under the fire's middle, which returns the fire's handle (null while `MAX_FIRES` burn);
`remove( handle )` puts that fire out and `clear()` takes every fire away. `preload()` loads the
asset and puts its textures on the GPU before any fire is lit, for a page that may light one at any
moment. `setScale( s )` draws every fire at `s` times the bake's size, its
clock at one over the square root of `s` (the game's campfires burn at 0.6). At the bake's size each
fire is a box round what its flame and smoke hold, at most about 2.4 x 4.8 x 2.4 m, and its light
reaches 12 m.

```ts
const fire = render.campfires.add( new THREE.Vector3( x, groundHeight, z ) );
render.campfires.remove( fire );
```

- The asset (`public/effects/campfire.bin`) loads at the first `add` or `preload`; until it has,
  nothing draws and the page is not settled. The fire burns in still air: the scene's wind does
  not lean it or its sparks.
- By night the flame and its light follow the lamps' rule; by day the light all but vanishes and
  the flame still shows, brightened for part of the exposure's fall from the night's.
- At most `MAX_FIRES` (64) fires. Each starts at its own phase of the loop, from a hash of where it
  stands, so a fire lit again, or on a fresh load, burns as it would have.
- The fire's flame, smoke and sparks play from the scene clock, so it declares
  `testMode: 'stateless'`; its cost is the march's samples (`campfireSteps` in
  `packages/render/Quality.ts`), and grows with the screen area the fires cover.
- The test scene `campfire` (`app/scenes/campfire.ts`) shows one by night and by day.

## Extra passes

The type is `ExtraPass` in `packages/render/post/ExtraPass.ts`. Its fields are `name`, the two
declarations and `declare( graph )`, which adds the pass to the frame graph with `addPass`,
declaring its size class, when it runs and every texture it reads. `declare` runs when the graph is
built, so it cannot read a frame's data; the pass reads its state when it runs. `leavesPass` in
`packages/island/world/FallingLeaves.ts` is a compute pass written this way.

- The app passes its extra passes to the render pipeline in a list, returned from its content's
  `passes` slot (`startScene`, `packages/render/assemble/StartScene.ts`), which the assembly gives
  to the stage that builds the frame's passes. The list is fixed there:

  ```ts
  passes: () => ( { rainCeiling, extraPasses: [ leavesPass( () => island.fallingLeaves ) ] } ),
  ```

- The passes run in the list's order, after the shadow map of what moves (the frame graph's first
  pass), the haze's, the sky's constants and the displacement field's passes, and before the
  shore's surface field's, the wave maps' and the swimmers' shadows' passes, ahead of the scene's
  passes.
- A draw that shows only at times (a mesh that appears later) has its pipeline precompiled as a
  latent draw of its scene pass: `render.latents.latent( 'opaque', [ mesh ], kernels )`. The pass's
  name is a literal that the latent's signature types, so a name that is not a scene pass does not
  compile.

## Scene events

`declareSceneEvents` (`packages/render/post/SceneEvents.ts`) declares a layer's reasons once, where
it raises them, each with whether it resets the temporal history. It returns the function that
raises them:

```ts
const gameEvent = declareSceneEvents( { 'game begin': true, 'game pause': false } );
```

A reason declared twice throws. A reason is raised at the site that changes the scene in a way that
its earlier frames do not predict.

## Histories

The render pipeline's table of how each history is cleared is `render.history`
(`packages/render/post/SceneHistory.ts`):

- `onCut( name, clear )`, registered where the history's owner is made, clears the history when the
  temporal history is reset.
- `onJump( name, clear )` clears it on a scene jump; `'after bake'` marks an entry that needs the
  lighting that the jump's sky bake publishes.
- The island's jump entries are registered in `registerIslandHistories`
  (`packages/island/IslandStages.ts`), which the scene jump calls in order with the render
  pipeline's (`packages/render/assemble/SceneJump.ts`, through the app's `app/Scene.ts`). Each list
  runs in the order registered.
- `node tools/island/verify-scene-jump.mjs` checks that a page after a scene jump draws what a fresh
  load draws (its header).

## Content the profiler measures

A plant kind joins the scene's content list (`packages/render/ContentList.ts`) when it is placed.
Other content that a layer adds to the scene, such as a new kind of creature or prop, is added by
that layer with `render.content.add( name, objects )`, so that the profiler's `--content` measures
what it costs ([Frame profiler](profile-frame.md#content)). A run warns about named top-level scene
objects that no kind covers.

## What checks a registration

- `npm run check` runs `tools/render/verify-extensions.mjs`. It registers definitions of its own at
  every point, checks that one without its declarations is refused, and searches the registries'
  owners for the names of the island's definitions: a registry that names a kind fails it.
- The same tool reads every definition in `packages/` and `app/`: a `cost` that names no field of a
  layer's quality table fails it, and so does a bare `'none'` in a file that reads a quality setting
  (its header lists the readers it recognises).
- The small scenes and the captures that show a definition:
  [verifying-rendering-changes](../bindings/verifying-rendering-changes.md).
