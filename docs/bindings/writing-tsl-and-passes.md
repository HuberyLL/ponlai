# Binding: writing TSL and passes

This page holds this project's facts for the skill
[`writing-tsl-and-passes`](../../skills/writing-tsl-and-passes/SKILL.md). Each section is named
after the step of the skill that reads it. For a project of your own, copy the section names and
fill in your own facts.

Shaders here are WGSL files (`AGENTS.md`, Shaders and GPU work). The one part in TSL is the upscaler
(`packages/render/upscale/`), a port that follows its source line by line: change it only to follow a new
version of that. The steps of the skill hold for WGSL as well, with the facts below.

## Read first

The behaviour page is `docs/reference/gpu-behaviour.md`. Read the sections for what the change touches:

| The change touches | Sections of the behaviour page |
| --- | --- |
| A shader | Shaders, all of it |
| What a pass binds, a new step | Bindings and pipelines |
| What is drawn as the eye sees it, what moves | What a pixel says of itself |
| Something kept from picture to picture | What a frame keeps from the last one |
| A new pass | Passes |
| A buffer that grows, a texture read back | Buffers and textures |
| The upscaler | The upscaler's TSL |

## Version

- three.js is pinned exactly in `package.json`; an upgrade follows `docs/reference/gpu-behaviour.md`,
  Upgrade three.js. `tools/repo/verify-three-internals.mjs` (in `npm run check`) fails when what the code
  relies on is gone.

## Write

- Passes are made with the `Kit` (`packages/render/detail/Gpu.ts`): `kit.compute` and `kit.render` give a
  step, which binds by name. A step's label is what a timing calls it.
- A pass of the open world's frame stands where `packages/world/World.ts` puts it in order; its header says
  what comes when. What a page adds is a guest (`packages/world/guests/Guest.ts`).
- What is drawn hands over the same of each pixel as everything else; the light is laid on that and
  is never worked out in the shader that draws the thing (`ARCHITECTURE.md`, rule 16).
- What keeps something from picture to picture: [verifying-rendering-changes](verifying-rendering-changes.md),
  History.
- Code adapted from another project opens with a `/*! ... */` notice carrying its SPDX tags
  (`AGENTS.md`, Rules).

## WGSL build

A `.wgsl` file is what runs, after its pieces are joined, so there is nothing to build ahead. The browser
compiles it on its first use, and `tools/world/look.mjs` prints what it reports.

## Test scenes

A part with a page of its own is tried there first (`docs/reference/url-options.md`, The parts' pages),
then in the open world.

## Checks

- Every commit: `npm run check`.
- WebGPU's validation errors: the page's console, which `tools/world/look.mjs` prints.
- Pictures before and after: [verifying-rendering-changes](verifying-rendering-changes.md).

## Record

- A new behaviour of WebGPU, WGSL or three.js: an entry in `docs/reference/gpu-behaviour.md` (behaviour, what
  the code does, its check, **r187** when it is three.js's own). The mistake it came from goes in the
  commit message.
