# Tools

This page indexes the tools under `tools/` by the question each one answers. Each tool's manual is
its header comment, beside its code. To read it, ask the tool:

```bash
node tools/kit/probe.mjs --help            # the purpose, the usage and the options
node tools/kit/probe.mjs --help --full     # the whole manual
uv run tools/kit/img.py --help             # a Python tool, the same way
```

`--help` answers at once: it takes no GPU lock, opens no browser and starts no server, so it is safe
to run on every tool, including the GPU tools. It needs the dependencies installed (`npm ci`),
because a tool's imports resolve before its help prints, and a missing package stops it. A manual
says what question the tool answers, how to call it, what it prints and writes, whether it takes the
GPU lock or opens a browser, its rough cost and what each exit code means.
To add a tool, follow the skill
[writing-tools-and-checks](../../skills/writing-tools-and-checks/SKILL.md) and its
[binding](../bindings/writing-tools-and-checks.md).

Concepts that several tools share have reference pages of their own:

- [GPU lock](gpu-lock.md): the lock every tool that renders takes, long jobs and waiting, process
  priority and headed runs.
- [Test mode](test-mode.md): how a page is loaded so that its frames are reproducible, and
  `settled`.
- [Debug handles and keys](debug-handles-and-keys.md): the debug handles the tools drive, the
  keyboard shortcuts.
- [URL options](url-options.md): the app's query options.
- [Frame profiler](profile-frame.md): the long part of the profiler's manual.
- The parity method (when a comparison is byte-exact, how a tolerance is set, how the reference
  library is used): `tools/kit/parity/README.md`.

The npm scripts are in `package.json`.

Contents:

- [Kit: generic tools (`tools/kit/`)](#kit-generic-tools-toolskit)
- [Render: the render pipeline's tools
  (`tools/render/`)](#render-the-render-pipelines-tools-toolsrender)
- [Camera: the camera system's tools (`tools/camera/`)](#camera-the-camera-systems-tools-toolscamera)
- [Creatures: the beasts' tools (`tools/creatures/`)](#creatures-the-beasts-tools-toolscreatures)
- [Content: the game's content's tools (`game/tools/`)](#content-the-games-contents-tools-gametools)
- [NPC: the minds' check (`game/tools/npc/`)](#npc-the-minds-check-gametoolsnpc)
- [People: how the people are made (`tools/people/`)](#people-how-the-people-are-made-toolspeople)
- [Motion: the library people move by
  (`tools/motion/`)](#motion-the-library-people-move-by-toolsmotion)
- [Terrain: the terrain generator's tools
  (`tools/terrain/`)](#terrain-the-terrain-generators-tools-toolsterrain)
- [State: the check of a world's state (`tools/state/`)](#state-the-check-of-a-worlds-state-toolsstate)
- [Repo: the repository's checks (`tools/repo/`,
  `tools/`)](#repo-the-repositorys-checks-toolsrepo-tools)
- [Parked weathers and quality tiers](#parked-weathers-and-quality-tiers)

## Kit: generic tools (`tools/kit/`)

| Question | Tool |
| --- | --- |
| Serve this worktree's app, or another commit's, without a port clash | `tools/kit/serve.mjs` |
| Capture one screenshot of the app, with its diagnostics (`--headed`: on the real display, for what follows its refresh) | `tools/kit/capture.mjs` |
| What a change does to the look: before beside after on one sheet, on a page kept open (a number set live, a material edited, variants side by side) | `tools/kit/look.mjs` |
| Prove a finished branch against `main`: the checks, the views, the frame's time, on one sheet and one page | `tools/kit/finish.mjs` |
| Read a value from the running page (a diagnostic, a uniform, a timing, the pipelines an action builds) | `tools/kit/probe.mjs` |
| What a page's load spends its main thread on, function by function (a stage of the start, the first frame) | `tools/kit/probe.mjs --cpu-profile` |
| Play the page as a player does, with the browser's own mouse and keyboard (a click on a thing or a button, a key) | `tools/kit/probe.mjs --click`, `--press` |
| Where a function's time in a recorded CPU profile goes, and who calls it | `tools/kit/read-cpuprofile.mjs` |
| Diff, crop, lay out, average or measure captures, or check two captures for flicker | `tools/kit/img.py` |
| Capture a set of paused views and check it against a commit's references | `tools/kit/parity/capture-set.mjs` |
| Compare a capture set with a reference set, exactly or within a tolerance | `tools/kit/diff-set.py` |
| Keep a commit's reference captures once, for every process that checks against them | `tools/kit/reference.mjs` |
| Capture a clip frame by frame, to judge motion | `tools/kit/parity/capture-clip.mjs` |
| Render footage of a camera move as whole frames (`--clip shot --full all`) | `tools/kit/parity/capture-clip.mjs` |
| Measure a clip's image-quality and temporal metrics against a ground truth | `tools/kit/clip-metrics.py` |
| Capture a commit's anti-aliasing ground truth and measure a mode against it | `tools/kit/parity/baseline.mjs` |
| Whether a commit can take over an earlier commit's ground truth without a recapture | `tools/kit/parity/carry.mjs` |
| The anti-aliasing gates' verdicts of one label, per gate | `tools/kit/gates.py` |
| Several labels' metrics side by side, with ratios to a base column | `tools/kit/table.py` |
| Run a command under the GPU lock; who holds the lock, the queue, a start estimate, the scheduling table, the lock's log | `tools/kit/gpu-lock.mjs` |
| Run this copy of the lock directly (testing a change to the lock) | `tools/kit/gpu-lock-impl.mjs` |
| Run a long command as a job; wait on jobs or a condition; stop jobs | `tools/kit/job.mjs` |
| Run a command with the application scheduling policy on macOS | `tools/kit/qos.mjs` |
| Whether a headed browser run may take the screen now | `tools/kit/display-gate.mjs` |
| Whether the user is playing a game, so that the tools render gently beside it; switching that by hand | `tools/kit/playing.mjs` |
| What the tools leave on disk, and removing it | `tools/kit/storage.mjs` |

## Render: the render pipeline's tools (`tools/render/`)

| Question | Tool |
| --- | --- |
| Whether a render pipeline change altered what the small test scenes show (a plain surface, the sky through a day, a plant kind, the open sea) | `tools/render/scenes.mjs` |
| The frame time of named scenes, per pass; A/B comparisons; what each kind of content costs; whether a chosen frame rate holds | `tools/render/profile-frame.mjs` |
| What each view draws, by pass and by kind of thing (draws, instances, triangles), what its GPU time and the page's memory go to, before beside after | `tools/render/frame-draws.mjs` |
| An Xcode Instruments trace of a scene, its GPU work named by our passes | `tools/render/profile-frame.mjs --instruments` |
| What WGSL a TSL kernel, pass or material compiles to, its bindings, and whether it exceeds WebGPU's default limits, without a GPU | `tools/render/wgsl-build.mjs` |
| Which pipelines a loaded page still creates in each step a player may take | `tools/render/verify-first-use.mjs` |
| The frame graph's compiler and runtime, on the CPU | `tools/render/verify-framegraph.mjs` |
| The detail system's builder: levels that fit, no gap, no thinning from afar | `tools/render/verify-detail.mjs` |
| Whether three.js draws the frame graph's passes into their MRT layouts as the graph expects | `tools/render/verify-frame-graph-gpu.mjs` |
| Whether your own definition registers at each of the render pipeline's extension points, and each definition's declared cost names a field of a layer's quality table | `tools/render/verify-extensions.mjs` |
| Whether each system reads its own look tables and changes no other system's | `tools/render/verify-look-params.mjs` |
| The day cycle's clock, sun, moon, stars and exposure, on the CPU | `tools/render/verify-day-cycle.mjs` |
| The graphics menu's options against the layers' quality tables, the merge, the runtime parts' registry, the stored settings and their precedence, on the CPU | `tools/render/verify-graphics-options.mjs` |
| The frame pacer's divisors on simulated 60 to 165 Hz displays (auto, the menu's choices, fixed divisors and rates), on the CPU | `tools/render/verify-frame-pacer.mjs` |
| The weather's state, transitions, wind and auto chain, on the CPU | `tools/render/verify-weather-state.mjs` |
| The wind's state and clocks and the plants' and sea's readings of it, on the CPU | `tools/render/verify-wind.mjs` |
| The local lights' clusters against a replica of the kernel, on the CPU | `tools/render/verify-local-lights.mjs` |
| The sea's unresolved slopes: the table of what the cascades' reads lose, and the water's means over that distribution, on the CPU | `tools/render/verify-slope-variance.mjs` |
| Whether the rendered sun disk gives the sun's direct light | `tools/render/verify-radiometry.mjs` |
| The sunlight refracted into the water and its shadows | `tools/render/verify-refracted-sun.mjs` |
| Whether the sun's shadow keeps one penumbra width at a low sun | `tools/render/verify-solar-shadows.mjs` |
| Whether replacing a storage buffer with a larger one builds no new pipeline | `tools/render/verify-storage-realloc.mjs` |
| Bake the rainbow's colours by angle | `tools/render/bake-rainbow-table.mjs` |
| Bake the campfire's flame and smoke from threejs-fire-pro's simulation, and its own renders to compare | `tools/render/bake-campfire.mjs` (`record`, `pack`, `--shots`) |

To read how much light reaches a surface, its colour and how much of it comes from the sun, apart
from the albedos and the display chain, use `flags=lightOnly` (or `ambientOnly`) and
`__PONLAI__.radiance` through `tools/kit/probe.mjs` ([URL options](url-options.md), The lighting
layer and Radiance). Do not read it from a PNG's pixels, which have been through exposure, the tone
curve, the colour grade and bloom.

To find why a frame was late or a hitch happened, use the existing profilers, not new metrics. A
Chrome trace (the DevTools Performance panel, or a trace file opened in Perfetto) shows what the
main thread, the GPU process and the compositor did in each frame. Xcode Instruments' Metal System
Trace, Game Performance and Animation Hitches templates show when frames reached the display and
what the GPU ran: `tools/render/profile-frame.mjs --instruments metal` records one of a scene with
the GPU's encoders named by our passes ([Frame profiler](profile-frame.md#instruments)). Extend our
tools only for what these profilers do not give: automation, A/B statistics and our own pass names.
| Build the moon's and the Milky Way's textures and the star list | `tools/render/build-moon-textures.py`, `tools/render/build-milky-way.py`, `tools/render/build-star-catalog.mjs` |

## Camera: the camera system's tools (`tools/camera/`)

| Question | Tool |
| --- | --- |
| Whether the camera shows what its shots ask for, moves evenly at every frame rate, passes from any view to any other without a jump, stays out of walls with its subject in sight, cuts a scene without a jar, and finds its way over any land when it films one | `tools/camera/verify-camera.mjs` |

## Creatures: the beasts' tools (`tools/creatures/`)

| Question | Tool |
| --- | --- |
| A beast's hair, scales and feathers grown, and its bones as it walks, looks round or roars, as arrays for Blender | `tools/creatures/export.mjs`, `tools/creatures/move.mjs` |

## Content: the game's content's tools (`game/tools/`)

| Question | Tool |
| --- | --- |
| How a rock face or a loose ground of `game/content/ground/` comes out on a shape or a whole land: grown there and written as raw arrays, to be looked at in Blender | `game/tools/ground/export.mjs` |
| Grow corals, sponges, anemones and shells one at a time and write them as raw arrays for Blender, a variant of their numbers too (`--variants`), and how much light each small patch gives off by night (`--gives`) | `game/tools/reef/export.mjs` |
| Grow a stretch of sea floor, with everything that stands on it, and write it as raw arrays for Blender; the places it knows are `game/tools/reef/places.mjs` | `game/tools/reef/scene.mjs` |
| How a part of a building, or a piece of a roof or a wall, of `game/content/buildings/` comes out: grown there and written as raw arrays, to be looked at in Blender | `game/tools/buildings/export.mjs` |
| How a thing people hold, of `game/content/items/`, comes out, in any of its poses (a box half open, a bow drawn): grown and written as raw arrays, to be looked at in Blender | `game/tools/items/export.mjs` |
| Whether the things people hold weigh what such things weigh, hang together, can be held where they say and have no face turned inside out | `game/tools/items/verify-items.mjs` |
| Whether a player's own person can be handed on by its code, and everything the pages that make one offer has a word | `game/tools/people/verify-create.mjs` |
| Deal new NPCs, strangers or the children of two, as cards with everything thrown by dice; the same names always give the same people | `game/tools/people/deal.py` |

## NPC: the minds' check (`game/tools/npc/`)

| Question | Tool |
| --- | --- |
| Whether the NPCs' minds ask the right one at the right time, give their models what they should read, make the right thing of every answer, remember, talk and forget as they should, and keep the keys out of errors, records and the page | `game/tools/npc/verify-npc.mjs` (`--faults`: each part catches the fault planted for it) |

## People: how the people are made (`tools/people/`)

A person is a card of a few dozen numbers and a face of 934 (`game/content/people/`); these tools make of
them the files `packages/render/people/` draws. They are Python and need no GPU. What each module does is in
its header; `looks.py` is where a card's numbers get their meaning.

| Question | Tool |
| --- | --- |
| Make people out of their cards: what everybody is made from, once, then a file for each and the one they share | `tools/people/make.py` |
| Make what a player shapes a person from: one plain man and woman, and what each face, slider, hair and cloth changes of them | `tools/people/creator.py` |
| Pack the scanned head and the two sculpted bodies everybody comes from, once, out of their own files | `tools/people/ictpack.py`, `tools/people/basepack.py` (inside Blender) |

## Motion: the library people move by (`tools/motion/`)

What the manifest says and how motion is added: `tools/motion/README.md`.

| Question | Tool |
| --- | --- |
| Build the library of motion from the takes its manifest names, and how long each set shows each way of moving | `tools/motion/build-library.mjs` (`--report`) |
| Turn motion published as `.fbx` bones or `.c3d` markers into takes the library reads | `tools/motion/convert/` (`tools/motion/README.md`, Takes of another kind) |
| Whether a thing of any shape, size and weight is held as people hold it, by a man, a woman, a left-handed man and a child: the palms on it and turned to it, the fingers closed on it, what is open upright, no jump, no wrung arm, clear of the legs, laid on the ground; and whether each takes a thing up in time from wherever it stands about it | `tools/motion/verify-holds.mjs` |
| Whether any motion the preview shows goes wrong as no person's does, on a man, a woman and a boy, read from the skin that is drawn: a part of the body through another, through what it holds or the ground, a standing foot that hovers or slides, a sudden start or a twitch the captured person did not make, a whole body that is shoved or turned at once, one that goes to and fro between captures, nearly stops on its way, hurries or stoops before the captured person does, a jerk, a wrung arm; and of two who do something together, that they do not begin, are not where they are to be from each other, do not touch what they are to, or go through each other (`--all` every motion on every figure, `--table` each one's worst moment) | `tools/motion/verify-moves.mjs` |
| How a figure goes into a way of moving, through it and out of it, frame by frame, as one contact sheet of stills | `tools/motion/motion-sheet.mjs` |
| What a person does in a motion-capture take, as a sheet of stick figures | `tools/motion/sticks.mjs` |
| Which stances a take goes through, with their seconds | `tools/motion/stance.mjs` |

## Terrain: the terrain generator's tools (`tools/terrain/`)

The generator, which the open world's ground comes from: `packages/terrain/kernel/types.ts`.

| Question | Tool |
| --- | --- |
| What a recipe of the generator grows, as a grey model seen from given cameras (`--law`: the same recipe where another law holds) | `tools/terrain/grey.mjs` |
| Whether the generator keeps its promises: no landform named in its kernel, no seam between two areas, nothing left hanging, nothing lost of what is laid or blown about, standing water held in, no pit under ice without a bottom, the same ground in any order and on any machine | `tools/terrain/verify-terrain.mjs` |

## State: the check of a world's state (`tools/state/`)

What the state of a world is and how a game uses it: `packages/state/README.md`.

| Question | Tool |
| --- | --- |
| Whether a world goes on from a save as if it had never stopped: after stops, power cuts, a full disk or a kill, under changed rules, with people who go to another world and come back, far out, on land opened later, forked, tidied, or with somebody erased | `tools/state/verify-state.mjs` (`--faults`: each part catches the faults planted for it) |
| Write down the sample worlds' words after some were added | `tools/state/verify-state.mjs --books` |

## Repo: the repository's checks (`tools/repo/`, `tools/`)

| Question | Tool |
| --- | --- |
| Run every check a commit passes (`npm run check`) | `tools/check.mjs` |
| Which file does something: every source file under `packages/`, `game/`, `demos/` and `tools/` with its header's first line | `tools/repo/code-map.mjs` |
| Which assets a commit runs with, whether `public/` matches them, and how to publish a change | `tools/repo/assets.mjs` |
| Which assets this machine holds, where each comes from, whether it may be published, and what can be cleared | `tools/repo/library.mjs` |
| No asset and no binary file in git | `tools/verify-no-binaries.mjs` |
| Every file's copyright and licence (REUSE), and the SPDX tags in each third-party notice | `tools/repo/verify-licences.mjs` |
| That nothing held is published and nothing needed is cleared | `tools/repo/verify-library.mjs` |
| The direction of imports between the layers | `tools/repo/verify-layers.mjs` |
| The packages' entry points load without doing work or reading browser globals | `tools/repo/verify-entry-points.mjs` |
| The app's settings against their docs and the tools' addresses | `tools/repo/verify-settings.mjs` |
| The three.js internals the code depends on, against the installed three | `tools/repo/verify-three-internals.mjs` |
| The code lint's own rules (the rules themselves: `tools/repo/lint/plugin.mjs`) | `tools/repo/verify-lint.mjs` |
| Each translated page (`*.zh-CN.md`) against its English page: headings, code, links and tables | `tools/repo/verify-translations.mjs` |

## Parked weathers and quality tiers

Every default check covers the kept weathers (clear, fair) and the ultra tier, at 1080p; timing runs
at native 4K output. The parked weathers and tiers keep compiling and loading by name, and a tool uses
them only when asked to:

- Parked weathers (cloudy, overcast, rain, storm and fog; `packages/render/sky/Weather.ts`
  `PARKED_WEATHER`) are out of every default set but the one rainy view of `tools/render/views.mjs`:
  profile-frame's scene matrix and `--accept`, and verify-first-use's steps. A name selects a parked
  view or scene.
- Every tool's default quality tier is ultra, the reference; `?quality=high|medium|low`, `--quality
  high` or `--tiers ultra,high,medium,low` select the other presets. A tool's page loads what its
  address names.
