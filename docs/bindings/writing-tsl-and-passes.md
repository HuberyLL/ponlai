# Binding: writing TSL and passes

This project's facts for the skill
[`writing-tsl-and-passes`](../../skills/writing-tsl-and-passes/SKILL.md). Each section is named
after the step of the skill that reads it. A project of your own copies the section names and
fills in its own facts.

Every command that renders in a browser runs under the GPU lock, and every wait goes through
`tools/kit/job.mjs` (`AGENTS.md`). `tools/render/wgsl-build.mjs` needs neither: it renders nothing.

Contents:

- [Read first](#read-first)
- [Version](#version)
- [Write](#write)
  - [Materials](#materials)
- [WGSL build](#wgsl-build)
- [Test scenes](#test-scenes)
- [Checks](#checks)
- [Record](#record)

## Read first

The behaviour page is `docs/reference/three-behaviour.md`; the shader and GPU rules of `AGENTS.md`
(Shaders and GPU work) and `packages/render/AGENTS.md` name its sections in brackets. Read the
sections for what the change touches:

| The change touches | Sections of the behaviour page |
| --- | --- |
| TSL in a material | The displaced position; Method forms of mix, step and smoothstep; select() of large operands; Uniform control flow; Nested loops |
| A helper used in several places, a varying | Shader functions; Inline functions and varyings |
| Multiple render targets, velocity, the temporal modes | Multiple render targets; Temporal modes |
| A full-screen pass, a new pass of the frame graph | Screen conventions; A full-screen pass's camera; Frame work on the graph; Multisampled depth; Sample counts |
| A render target, a depth texture | Depth textures; Multisampled depth; Sample counts |
| What reads previous-frame data | Previous-frame data; Temporal modes |
| A compute kernel | Compute kernels; Shader functions |
| Vegetation, shadows, equal-depth passes | Shadow passes; Vegetation's cut-outs; Bit-identical depth |
| A mesh under the sea, or a tall or offshore mesh | The water's textures |
| Draws that appear only some of the time, bakes, warm-up | Pipeline precompilation; Build order; Draws skipped while compiling |
| Storage, instance, index or attribute buffers | Storage buffers; Instance matrices; Index buffers; Attribute usage |
| Raw WebGPU, the queue, timestamps | Submits and encoders; Timestamps |
| Splitting or merging draws | Split draws |

For a new pass, plant kind or kind of local light, read `docs/reference/extension-points.md` (the
two declarations each must make). For a new material, read [Materials](#materials). Shaders are TSL
only, never WGSL or GLSL strings (lint rule `ponlai/tsl-only`). Code that differs by anti-aliasing
mode reads `post/Antialiasing.ts`'s exports, never the quality tier.

## Version

- three.js is pinned exactly in `package.json` (`three` 0.187.0, `@types/three` 0.187.0); the
  behaviour page marks three.js's own behaviour at that version **r187**.
- After an upgrade, follow `packages/render/three/README.md`: its step 11 rechecks every r187 entry
  with its check. `tools/repo/verify-three-internals.mjs` (in `npm run check`) fails on each
  three.js internal that the render pipeline uses and whose code changed.

## Write

- A history-dependent effect (a temporal resolve, adaptation, accumulation, a bake kept between
  frames) follows [verifying-rendering-changes](verifying-rendering-changes.md), History (clearing
  it on a scene jump, `settled`'s pending list, the test mode's switch). A pass declares its
  test-mode behaviour with its `testMode` (`docs/reference/extension-points.md`, The two
  declarations).
- New per-frame GPU work is a pass on the frame graph (`packages/render/post/Pipeline.ts`,
  `packages/render/post/ExtraPass.ts`). A draw that appears only some of the time is registered as
  a latent draw of its scene pass. The lint rules `ponlai/pass-on-graph` and
  `ponlai/history-on-graph` refuse `rtt()`, `convertToTexture()`, a draw into a render target
  outside the graph and a history copied outside it (`docs/reference/three-behaviour.md`, Frame
  work on the graph).
- Code adapted from another project opens with a `/*! ... */` notice carrying its SPDX tags
  (`AGENTS.md`, Rules).

### Materials

A material's values (albedo, roughness, what light passes through) come from the real thing:
[fitting-a-look-to-reference-images](fitting-a-look-to-reference-images.md#material-values).

- Choose the material's layer (`ARCHITECTURE.md`, rules 10 and 11). A material any scene could use
  (a generic ground, the rain's wet film) belongs to the render pipeline, in
  `packages/render/materials/`, and imports the lighting modules directly. A material of this
  island (its terrain, a plant kind, an islander's fabric) belongs to the island, in
  `packages/island/materials/` or beside the kind it draws. It reaches the lighting model only
  through the render pipeline's entry point, `packages/render/index.ts`; if it needs a name that the
  entry point does not export, add the name there. Either way, the values chosen for the look come
  from the code that reads the look (`packages/render/look/`) and are never written into the
  material (`ARCHITECTURE.md`, rule 16).
- Light the material as every other surface is lit. The modules named here are in
  `packages/render/lighting/`, `packages/render/ocean/` and `packages/render/post/`; each header
  comment says more.
  1. Build the material on `SurfaceLightingModel`, or read its uniforms (`AmbientGrade.ts`).
  2. Take the ambient diffuse light through the lighting model's `ambient` (`AmbientSample.ts`),
     never from the environment's irradiance alone. `flags=ambientVolume:0` builds the lit
     materials without it.
     It carries the light that the ground bounces up (`AmbientRelight.ts`): never add a bounce of
     the material's own.
  3. A material with its own lit shading model adds `shadeLocalLights` (`LocalLights.ts`) and takes
     its key light's cosine from `SurfaceLightingModel`'s `shadeDirection` (`KeyLift.ts`). A
     new light source is a kind of local light registered on the render pipeline's `localLights`
     (`add`), never a three.js light.
  4. Write the metering illuminance beside the colour with `writeMeter` (`MeterLight.ts`), and draw
     only in passes with multiple render targets (MRT).
  5. A material under water is lit with `Underwater.ts`, as the terrain is.
  6. In the temporal modes (temporal anti-aliasing and upsampling), write the velocity beside the
     colour (`Motion.ts`). A material with a fragmentNode writes both outputs. A material whose
     positionNode animates supplies `positionPrevious` and sets `userData.previousPosition`.
- A mesh under the sea needs no registration: it is drawn in the opaque pass, and the water shows
  everything under it by one rule (`Water.ts`, refraction).
- A mesh above the sea needs no registration either: the sea's mirror draws every opaque mesh of
  the scene whose box reaches above the sea, but the plants (`packages/render/ocean/SeaMirror.ts`).
- The lighting alone, without the albedos and post-processing: `flags=lightOnly` (and
  `ambientOnly`) with `__PONLAI__.radiance` (`docs/reference/url-options.md`, The lighting layer
  and Radiance).

## WGSL build

```sh
node tools/render/wgsl-build.mjs <entry> [--out <dir>] [--q "<query>"] [--features <a,b>]
```

- The entries are in `tools/render/wgsl-build/`, one per area (the tool's header lists them). For a
  module without an entry, add one there that builds its shaders in the same order as the page (the
  entry's contract is in the tool's header). `<entry>` can also be a path, for a one-off entry such
  as the same shaders built in another order.
- A material is drawn on a full-screen quad unless the entry gives it an `object`; the quad has
  no normals, so a material that reads the surface normal gets a mesh with normals.
- A new file that a doc names fails `npm run lint:docs` (its path check reads tracked files only)
  until it is added to git.
- Output: `artifacts/wgsl/<entry>/` (`*.wgsl`, `bindings.txt`, `report.json`); exit 1 when a
  shader fails to build or exceeds a default limit. `--q` sets the page's options (`aa=`,
  `flags=`), and `--features` sets the device features that three.js sees (`float32-filterable`,
  `texture-formats-tier1` change the WGSL).
- For a refactor, build the same entry on the commit the change starts from (a temporary
  `git worktree add` of it, removed afterwards) and diff the two folders.

## Test scenes

- Serve the checkout with `node tools/kit/serve.mjs dev` (`--sha <rev>` serves the starting
  commit), then capture with `tools/render/scenes.mjs` (see its header):

  ```sh
  node tools/kit/job.mjs start --wait -- node tools/kit/gpu-lock.mjs run --shared -- \
    node tools/render/scenes.mjs <url> <out>/before --verify --write-ref
  node tools/kit/job.mjs start --wait -- node tools/kit/gpu-lock.mjs run --shared -- \
    node tools/render/scenes.mjs <url> <out>/after --verify --check --ref <out>/before/neutral
  ```

- The scenes are `ball`, `empty`, `plants`, `instances` (compared to the pixel) and `sea` (named
  only, read by its `readings.tsv`). Which changes they cover:
  [verifying-rendering-changes](verifying-rendering-changes.md), Kinds.
- To read one value from the page without a capture, run `tools/kit/probe.mjs` on
  `<url>scenes.html`.

## Checks

- Every commit: `npm run check` (types, the code lint with the `ponlai/…` rules, the CPU checks
  including `tools/render/verify-framegraph.mjs` and `tools/render/verify-extensions.mjs`).
- By what was touched, under the GPU lock (each tool's header gives its use):
  - pipelines after the warm-up: `tools/render/verify-first-use.mjs`;
  - the frame graph's compile path, MRT layouts and warm-up:
    `tools/render/verify-frame-graph-gpu.mjs`;
  - storage buffers that grow: `tools/render/verify-storage-realloc.mjs`;
  - a history and scene jumps: `tools/island/verify-scene-jump.mjs`;
  - the island's still frames against references: `tools/island/parity/` and
    `tools/kit/parity/capture-set.mjs` with `--check`.
- WebGPU validation errors: the page's console (`tools/kit/probe.mjs --console`).

## Record

- A new behaviour of three.js or WebGPU: add an entry in `docs/reference/three-behaviour.md`
  (behaviour, what the code does, where, its check, **r187** when it is three.js's own). The mistake
  it came from goes in the commit message. A finding that adds to an existing entry goes into that
  entry, under its existing line.
- A rule that can be checked: a lint rule in `tools/repo/lint/` or a `verify-*` tool, in the same
  change (`docs/bindings/writing-tools-and-checks.md`, Checks).
