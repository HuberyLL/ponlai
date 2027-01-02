# Tools

This page indexes the tools under `tools/` by the question each one answers. Each tool's manual is
its header comment, beside its code. To read it, ask the tool:

```bash
node tools/kit/finish.mjs --help           # the purpose, the usage and the options
node tools/kit/finish.mjs --help --full    # the whole manual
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
- [URL options](url-options.md): the pages' options, and what a tool finds on each page.

The npm scripts are in `package.json`.

Contents:

- [Kit: generic tools (`tools/kit/`)](#kit-generic-tools-toolskit)
- [Render: the render pipeline's tools
  (`tools/render/`)](#render-the-render-pipelines-tools-toolsrender)
- [World: the open world's tools (`tools/world/`)](#world-the-open-worlds-tools-toolsworld)
- [Camera: the camera system's tools (`tools/camera/`)](#camera-the-camera-systems-tools-toolscamera)
- [Sound: the sound system's tools (`tools/sound/`)](#sound-the-sound-systems-tools-toolssound)
- [Creatures: the beasts' tools (`tools/creatures/`)](#creatures-the-beasts-tools-toolscreatures)
- [Content: the game's content's tools (`game/tools/`)](#content-the-games-contents-tools-gametools)
- [NPC: the minds' check (`game/tools/npc/`)](#npc-the-minds-check-gametoolsnpc)
- [People: how the people are made (`tools/people/`)](#people-how-the-people-are-made-toolspeople)
- [Motion: the library people move by
  (`tools/motion/`)](#motion-the-library-people-move-by-toolsmotion)
- [Adept: how adepts move, checked, and the strides they go by
  (`tools/adept/`)](#adept-how-adepts-move-checked-and-the-strides-they-go-by-toolsadept)
- [Terrain: the terrain generator's tools
  (`tools/terrain/`)](#terrain-the-terrain-generators-tools-toolsterrain)
- [State: the check of a world's state (`tools/state/`)](#state-the-check-of-a-worlds-state-toolsstate)
- [Repo: the repository's checks (`tools/repo/`,
  `tools/`)](#repo-the-repositorys-checks-toolsrepo-tools)

## Kit: generic tools (`tools/kit/`)

| Question | Tool |
| --- | --- |
| Serve this worktree's app, or another commit's, without a port clash | `tools/kit/serve.mjs` |
| Prove a finished branch against `main`: the checks, the views, the frame's time, on one sheet and one page | `tools/kit/finish.mjs` |
| Diff, crop, lay out, average or measure pictures, or measure the flicker of a film's frames, or find what changes at once in a flight | `tools/kit/img.py` |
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
| The detail system's builder: levels that fit, no gap, no thinning from afar | `tools/render/verify-detail.mjs` |
| The graphics menu's options against the quality tiers, the merge of the layers and the stored record, on the CPU | `tools/render/verify-graphics-options.mjs` |
| The WGSL shaders as they are put together: a binding number used twice, a name declared twice or nowhere, on the CPU; with `--compiler` types and grammar too, in seconds and without a place at the card: before any trial that renders | `tools/render/verify-shaders.mjs` |
| What goes to the graphics card keeps its order while some of it waits for its shaders, on the CPU | `tools/render/verify-order.mjs` |
| Bake the rainbow's colours by angle | `tools/render/bake-rainbow-table.mjs` |
| Bake the campfire's flame and smoke from threejs-fire-pro's simulation, and its own renders to compare | `tools/render/bake-campfire.mjs` (`record`, `pack`, `--shots`) |
| Build the list of the stars | `tools/render/build-star-catalog.mjs` |

To find why a frame was late or a hitch happened, use the existing profilers, not new metrics. A
Chrome trace (the DevTools Performance panel, or a trace file opened in Perfetto) shows what the
main thread, the GPU process and the compositor did in each frame. Xcode Instruments' Metal System
Trace, Game Performance and Animation Hitches templates show when frames reached the display and
what the GPU ran. How long the graphics card takes for each of our passes: `tools/world/look.mjs` with
`"clock": true`.

## World: the open world's tools (`tools/world/`)

They need no GPU but where a line says so, and write into `artifacts/world/`.

| Question | Tool |
| --- | --- |
| A picture of the open world from anywhere, at any hour and in any weather; a film of a way through it; how steady the picture is on that way; how good a picture made between two is; how evenly they come on the screen; how long the graphics card takes for each pass (renders) | `tools/world/look.mjs` |
| The views `tools/kit/finish.mjs` compares and times | `tools/world/views.json` |
| A page keeps the best even rate the graphics card can and finds back to it, on the CPU | `tools/world/verify-beat.mjs` |
| Whether every shader and pipeline of the frame can be made, on the pages themselves and without drawing (no turn on the card) | `tools/world/verify-compiles.mjs` |
| Whether the pages on the small land (`cameras.html`, `motions.html`, `adept.html`, `create.html`) come up, without an error and with a picture (renders) | `tools/world/verify-pages.mjs` |
| Cook a world: grow all of a recipe's ground and cut it into tiles of every fineness | `tools/world/cook.mjs` |
| Shape a world while looking at it: each saved change of its recipe is cooked into it, that alone | `tools/world/shape.mjs` |
| Work out of a cooked world where what grows, where buildings stand and what water does | `tools/world/plant.mjs` |
| What a world's small plants look like from where they are no longer drawn | `tools/world/cover.mjs` |
| How the swell reaches a world's coast | `tools/world/tides.mjs` |
| Say anew where the places of a world lie that have an air of their own | `tools/world/airs.mjs` |
| Say anew which liquids the waters of a world are, and where | `tools/world/waters.mjs` |
| Make a cooked world small enough for a page to fetch it over a network as one goes; whether it is still the same (`--check`) | `tools/world/squeeze.mjs` |
| Bake the surfaces of the ground | `tools/world/surfaces.mjs` |
| Build what stands in the world, plants, stones, buildings and items, for the detail system | `tools/world/things.mjs` |
| The ground's colour by place (renders), and points over what stands on it, for the light between things | `tools/world/soil.mjs`, `tools/world/strew.mjs` |

## Camera: the camera system's tools (`tools/camera/`)

| Question | Tool |
| --- | --- |
| Whether the camera shows what its shots ask for, moves evenly at every frame rate, passes from any view to any other without a jump, stays out of walls with its subject in sight, cuts a scene without a jar, and finds its way over any land when it films one | `tools/camera/verify-camera.mjs` |
| How a view, a change of views or a film's move looks, as a clip and a sheet of the camera page | `tools/camera/film.mjs` |

## Sound: the sound system's tools (`tools/sound/`)

How sounds are described, heard and played: `packages/sound/README.md`.

| Question | Tool |
| --- | --- |
| Whether what is heard holds: far off softer and later, from where it is, loud over soft, room for a voice, the seats, music by its bars, what the land sounds like, who sings | `tools/sound/verify-sound.mjs` |
| Whether a browser plays just that: both ears, loudness, delay, no crack and no seam, no peak too high, layers in step | `tools/sound/verify-playing.mjs` |
| What is heard at a place of the open world and how loudly, and why something is not | `tools/sound/listen.mjs` |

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
| Who lives where in a cooked world: its spirit energy, the places of sects, cities, countries and villages, and the beasts' haunts, written into the world and drawn as a map | `game/tools/world/sites.mjs` |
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
| Whether a body's parts can be at things of their own: its legs walk on whatever is done over its hips, that is done as it was captured, nothing jumps as it begins or ends, and the fingers have the shape that was captured or is asked for | `tools/motion/verify-parts.mjs` (`--table`, `--faults`) |
| How a figure goes into a way of moving, through it and out of it, frame by frame, as one contact sheet of stills | `tools/motion/motion-sheet.mjs` |
| What a person does in a motion-capture take, as a sheet of stick figures | `tools/motion/sticks.mjs` |
| Which stances a take goes through, with their seconds | `tools/motion/stance.mjs` |

## Adept: how adepts move, checked, and the strides they go by (`tools/adept/`)

| Question | Tool |
| --- | --- |
| Whether a body that flies, rides a sword, sits, lets spells go and is struck moves as one body does, whatever it is told and whenever: no jump, no part through another, no wrung hand, no head carried past where he turns or bent aside, no jolt and no sway in a steady walk, the spell on time and at its aim, the keys answered at once, the same calls the same movement | `tools/adept/verify-adept.mjs` (`--table`, `--faults`) |
| How an adept stands, walks and runs: a captured person's strides at an adept's pace and under an adept's bearing | `tools/adept/make-strides.mjs` |
| What an adept does with his whole body (cuts, great spells, falls), and how his hips drive a spell: captured fighters' moves, named in `tools/adept/moves.json` | `tools/adept/make-moves.mjs`, `tools/adept/make-drives.mjs` |

## Terrain: the terrain generator's tools (`tools/terrain/`)

The generator, which the open world's ground comes from: `packages/terrain/kernel/types.ts`.

| Question | Tool |
| --- | --- |
| What a recipe of the generator grows, as a grey model seen from given cameras (`--law`: the same recipe where another law holds) | `tools/terrain/grey.mjs` |
| How a whole world of a recipe is laid out and how large it reads: a map, and views of tens of kilometres | `tools/terrain/far.mjs` |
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
| The pages' options against their docs and the tools' addresses | `tools/repo/verify-settings.mjs` |
| What the upscaler takes of three.js beyond its public interface, against the installed three | `tools/repo/verify-three-internals.mjs` |
| The code lint's own rules (the rules themselves: `tools/repo/lint/plugin.mjs`) | `tools/repo/verify-lint.mjs` |
| Each translated page (`*.zh-CN.md`) against its English page: headings, code, links and tables | `tools/repo/verify-translations.mjs` |
