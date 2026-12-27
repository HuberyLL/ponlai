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
  keyboard shortcuts and the island camera's controls.
- [URL options](url-options.md): the app's query options.
- [Frame profiler](profile-frame.md): the long part of the profiler's manual.
- [Play tool](play-game.md): the long part of the play tool's manual.
- [Sea-life check](sea-life-check.md): the long part of `verify-sea-life`'s manual.
- The parity method (when a comparison is byte-exact, how a tolerance is set, how the reference
  library is used): `tools/kit/parity/README.md`.

The npm scripts are in `package.json`.

Contents:

- [Kit: generic tools (`tools/kit/`)](#kit-generic-tools-toolskit)
- [Render: the render pipeline's tools
  (`tools/render/`)](#render-the-render-pipelines-tools-toolsrender)
- [Camera: the camera system's tools (`tools/camera/`)](#camera-the-camera-systems-tools-toolscamera)
- [Island: the island's tools (`tools/island/`)](#island-the-islands-tools-toolsisland)
- [Game: the game's tools (`tools/game/`)](#game-the-games-tools-toolsgame)
- [Motion: the library people move by
  (`tools/motion/`)](#motion-the-library-people-move-by-toolsmotion)
- [Terrain: the terrain generator's tools
  (`tools/terrain/`)](#terrain-the-terrain-generators-tools-toolsterrain)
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
| Whether a render pipeline change altered what the small test scenes show (a plain surface, the sky through a day, a plant kind, the open sea), before the island loads | `tools/render/scenes.mjs` |
| The frame time of named scenes, per pass; A/B comparisons; what each kind of content costs; whether a chosen frame rate holds | `tools/render/profile-frame.mjs` |
| What each view draws, by pass and by kind of thing (draws, instances, triangles), what its GPU time and the page's memory go to, before beside after | `tools/render/frame-draws.mjs` |
| Which frames stutter while a player plays (camera, weather, preset, a building), and why | `tools/render/profile-frame.mjs --play` |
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
| Whether the weathers drive the sky, the lighting, the atmosphere and the scene coherently on a page | `tools/render/verify-weather.mjs` |
| Whether the rendered sun disk gives the sun's direct light | `tools/render/verify-radiometry.mjs` |
| The sunlight refracted into the water and its shadows | `tools/render/verify-refracted-sun.mjs` |
| Whether the sun's shadow keeps one penumbra width at a low sun | `tools/render/verify-solar-shadows.mjs` |
| Whether replacing a storage buffer with a larger one builds no new pipeline | `tools/render/verify-storage-realloc.mjs` |
| Whether each graphics option changed on a running page draws what a fresh load with the choice draws | `tools/render/verify-live-options.mjs` |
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

## Camera: the camera system's tools (`tools/camera/`)

| Question | Tool |
| --- | --- |
| Whether the camera shows what its shots ask for, moves evenly at every frame rate, passes from any view to any other without a jump, stays out of walls with its subject in sight, cuts a scene without a jar, and finds its way over any land when it films one | `tools/camera/verify-camera.mjs` |

## Island: the island's tools (`tools/island/`)

| Question | Tool |
| --- | --- |
| What colour a surface shows on screen, by surface kind and by lighting, before and after a change | `tools/island/region-colours.mjs` |
| How bright the meadow's sunlit blades are against bare ground, how many are lit and what colour the lawn shows; the land's ratio of key light to ambient light | `tools/island/meadow-light.mjs` |
| Where the sea's life lies from above, how far out it reaches, the swell at the bed it follows, and each swimmer's water, routes and homes (`--swimmers`); where the fish spend a span of hours over the shallows (`--hours`); the path one group of each kind swims over a span of hours (`--tracks`) | `tools/island/sea-map.mjs` |
| What the sea's life draws at a view: each kind's colonies and triangles by level, largest first | `tools/island/sea-draws.mjs` |
| Whether every kind of the sea's swimmers gets the groups it asks for on worlds of every size | `tools/island/verify-sea-life.mjs` |
| Whether the fish schools and the large swimmers run the same each way and stay in their water, the schools hold together, every route keeps its bends and its clearance, and no swimmer's body shivers or strokes on the spot as the frames draw it | `tools/island/verify-sea-life.mjs --schools` |
| Whether every flight of the seabirds flies on worlds of every size, the same each way, clear of the land, the sea and the plants' crowns, drawn without a stutter, and whether the birds perch, plunge, float and flee from the islanders | `tools/island/verify-sea-life.mjs --birds` |
| Whether the shore's crabs live on every world with a beach or a wooded coast, the same each way, out of the water, hide or stand guard from someone walking up, keep their species' day and night, and are drawn without a stutter | `tools/island/verify-sea-life.mjs --crabs` |
| How dense the sea's life is (groups per area, ranges, prey per predator) and what the game's views of it show by the time of day | `tools/island/verify-sea-life.mjs --ecology` |
| How much CPU time a frame the sea's life takes, and at the game's views where it goes | `tools/island/sea-life-cpu.mjs` (`--views`) |
| Whether every fin, flipper and oral arm of the sea's creatures is a closed solid whose root lies inside the body and never moves | `tools/island/verify-appendages.mjs` |
| Whether a plant built from tidewater's code (the broadleaf tree, its crowns' variants, the shrub, the fern, the banana, the coconut palm, the monstera, elephant ear, heliconia and bird of paradise) keeps tidewater's shape value for value | `tools/island/verify-plant-shapes.mjs` |
| How a beast's bare body comes out of its card or its table of measures | `tools/island/creature/pull.mjs` |
| How a new model's table of joints, lips, lids and ears is made from some twenty places read off one side picture | `tools/island/creature/measure.mjs` |
| How a sculpted or scanned animal, or a statue's head, becomes a shape that cards can name: laid under the skin that all beasts on four legs share | `tools/island/creature/lay.mjs`; one that turns its head or steps is made to stand square first, `tools/island/creature/straight.mjs` |
| How a scanned snake, fish, turtle or bird becomes a map along its line, cleaned of its fins, legs and what it lay on, that cards can name | `tools/island/creature/unroll.mjs` |
| How a scanned animal, a gorilla, a frog, a crab, gets its bones, and keeps its own skin where a card mixes nothing into it | `tools/island/creature/whole.mjs` |
| How a body is put together from any animals of the library by their bones, a head of one on the trunk of another or two of them half and half; beasts on four legs alone are mixed on their one skin | `tools/island/creature/spliced.mjs`; `tools/island/creature/mixed.mjs` |
| A beast's hair, scales and feathers grown, and its bones as it walks, looks round or roars, as arrays for Blender | `tools/island/creature/export.mjs`, `tools/island/creature/move.mjs` |
| The parity views, their groups and their crop anchors | `tools/island/parity/views.mjs` |
| The named clips | `tools/island/parity/clips.mjs` |
| How an islander goes into a way of moving, through it and out of it, frame by frame, as one contact sheet of stills | `tools/island/motion-sheet.mjs` |
| Whether a scene jump draws what a fresh load draws | `tools/island/verify-scene-jump.mjs` |
| The world generator's chunks: determinism, seams, locality | `tools/island/verify-world-chunks.mjs` |
| A world's name: the seed's text, the generator's seed and the generator's pinned version | `tools/island/verify-world-seed.mjs` |
| The chunks' derived products against their builders | `tools/island/verify-chunk-derived.mjs` |
| Whether the ambient probes baked again round what people build are the lattice a load would merge, and come back when it goes | `tools/island/verify-built-probes.mjs` |
| Whether `plants=off` leaves the land without its plants | `tools/island/verify-plants-off.mjs` |
| Whether the land's roster of resources is sound: unique ids, the same on every run and path, on the land, each clump and outcrop whole, the placed plants, every outcrop reachable | `tools/island/verify-resources.mjs` |
| Whether the island's plants hidden or resized on a running page (felled, cut, growing back) draw what a load at those amounts draws, shadows included | `tools/island/verify-plant-amounts.mjs` |
| Whether the islanders can walk the island: the grass and the dry sand walkable but on short steep banks, none of the swash or a cliff's rim, no ledge between neighbours, the walkable ground one piece, every resource and the game's start on it, the start on a beach's sand and its first islanders by it | `tools/island/verify-walkable.mjs` |
| Whether every world holds the least of each resource (palms, pines, shrubs, outcrops with loose pieces near the land's middle, a grove), each where people walk to it, and a beach on the open sea with palms by it that its first islanders wake on; how large each world's beaches are and how far its start lies from the sand and the palms (`--beaches`) | `tools/island/verify-world-minimums.mjs` |
| Whether a save's record of its island builds the island bit for bit, a record unlike today's generator's is what is built, played and placed, and the kept records of older generators still stand on the island built from them (walkable ground, start, resources, culms) | `tools/island/verify-island-record.mjs` |
| What the generated islands look like from above (the terrain's surfaces, relief and coast, with cross-sections), for many seeds and sizes, with the terrain's, the sea floor's and the reef's measures, and how often they pass the playability check, with how many retries and how long each takes; with the land's resources (plants, stone outcrops, the start) drawn over them | `tools/island/top-view.mjs` |
| Real-browser regression checks of the built app on a production preview | `tools/island/verify-scene.mjs` |
| Build the ground's, the moon's and the Milky Way's textures and the star list | `tools/island/build-ground-textures.py`, `tools/island/build-moon-textures.py`, `tools/island/build-milky-way.py`, `tools/island/build-star-catalog.mjs` |
| How a rock face or a loose ground of `packages/island/ground/` comes out on a shape or a whole land: grown there and written as raw arrays, to be looked at in Blender | `tools/island/ground/export.mjs` |
| Grow corals, sponges, anemones and shells one at a time and write them as raw arrays for Blender, a variant of their numbers too (`--variants`), and how much light each small patch gives off by night (`--gives`) | `tools/island/reef/export.mjs` |
| Grow a stretch of sea floor, with everything that stands on it, and write it as raw arrays for Blender; the places it knows are `tools/island/reef/places.mjs` | `tools/island/reef/scene.mjs` |
| How a part of a building, or a piece of a roof or a wall, of `packages/island/building/` comes out: grown there and written as raw arrays, to be looked at in Blender | `tools/island/building/export.mjs` |

## Game: the game's tools (`tools/game/`)

| Question | Tool |
| --- | --- |
| What the islanders do over days of play, how the needs and the stock develop, how an agent plays | `tools/game/play-game.mjs` |
| How an islander's needs, body temperature, health and states run over a game, as a chart; several runs on one | `tools/game/plot-curves.mjs` |
| The game's simulation, session and rules' structure | `tools/game/verify-game.mjs` |
| What an islander's body can choose from now, when it decides and when its mind thinks, a fire running low, what becomes of a late answer, what its mind writes of itself, its dream and its plan | `tools/game/verify-agent.mjs` |
| Speaking: who hears an islander's words and the player's, whom they make decide or think, the islanders' turns to think, what each is told of words, how a name comes to be known | `tools/game/verify-chat.mjs` |
| Talks: who is in one, whose line is said, how it ends, what the body does meanwhile, what each reads in it | `tools/game/verify-talk.mjs` |
| What the islanders' brain gives its models to read, what it makes of their answers, its keys kept out of errors, recordings and the page's server (its origin check and spending limit), a recorded game played again | `tools/game/verify-brain.mjs` |
| Whether the page's islanders think live or with the stand-in, when their minds are down (each model's failures, the server's spending limit) and come back, the player's pause kept apart from the minds' hold | `tools/game/verify-live-minds.mjs` |
| How often small scenes come out as hoped with the islanders' brain | `tools/game/play-cards.mjs` |
| An islander's body: attributes, abilities, states, health and causes of death | `tools/game/verify-islanders.mjs` |
| Who can fall asleep, how much a sleep gives back, and whether one long sleep a day pays best | `tools/game/verify-sleep.mjs` |
| What an islander remembers and what has just happened to it, from one thought to the next, and what its body reads of it | `tools/game/verify-memory.mjs` |
| What an islander knows of the island, how it comes to see more of it, and that nothing it has not seen reaches it | `tools/game/verify-known.mjs` |
| The game's weather as a rule: the render pipeline's chain taken alike, the forecast coming true, the weather and the air the same after a load, the air through a front, the record's skies | `tools/game/verify-weather-rules.mjs` |
| Whether the game's page shows the rules' weather as its clock runs, and holds a weather the address sets | `tools/game/verify-game-sky.mjs` |
| The items' weights: the load limit by strength and states, the walk a load slows, the bag's and the chest's capacity in kilograms, putting down, the piles on the ground, what the dead carried | `tools/game/verify-items.mjs` |
| What holds at every tick of any game: ranges, states and abilities as the body's, the dead and their causes, health lost only to harm, the items adding up and the piles' shape, the land's resources taken only as told, a save's round trip, the same seed's replay | `tools/game/verify-invariants.mjs` |
| Who is quicker at building what by strength and dexterity, a building's two kinds of work kept to their sums, and several building together | `tools/game/verify-building.mjs` |
| Whether the interface's explanations of a need and a length of time say what the rules then do | `tools/game/verify-explanations.mjs` |
| Whether the islanders gather, fill and build sites, take what is marked, keep heavy things in piles and carry light ones in, eat and drink what the land gives, sleep when tired and let go of what is gone, and whether what they take grows back | `tools/game/verify-gathering.mjs` |
| Whether a marked pine or clump is felled by hand, whether a felled pine grows back through its sizes, and whether a bed is built from the wood and slept in | `tools/game/verify-felling.mjs` |
| Whether a building that runs on a supply (the campfire on fuel, and a facility the check registers itself) is fed, burns down, goes out and lights again as its numbers say, warms the air only while lit, draws the islanders in the cold, and whether ten days of a fire kept by the player end with nobody dead and play the same after a load | `tools/game/verify-supply.mjs` |
| The game's save: a round trip of the simulation, the save file and its shape, defaults, the upgrade chain, the slot's writes and backups, the sample saves | `tools/game/verify-save.mjs` |
| Whether the islanders' figures move as bodies do through a day of walking, carrying, working, sitting and sleeping: no joint jumps, planted feet hold, no half step is made over and over, each goes its way without stopping or hurrying on it, arrives, rests where it is to, stands beside what lies there and shows what it does | `tools/game/verify-bodies.mjs` |
| Whether a thing of any shape, size and weight is held as people hold it, by a man, a woman, a left-handed man and a child: the palms on it and turned to it, the fingers closed on it, what is open upright, no jump, no wrung arm, clear of the legs, laid on the ground; and whether each takes a thing up in time from wherever it stands about it | `tools/motion/verify-holds.mjs` |
| Whether any motion the preview shows goes wrong as no person's does, on a man, a woman and a boy, read from the skin that is drawn: a part of the body through another, through what it holds or the ground, a standing foot that hovers or slides, a sudden start or a twitch the captured person did not make, a whole body that is shoved or turned at once, one that goes to and fro between captures, nearly stops on its way, hurries or stoops before the captured person does, a jerk, a wrung arm; and of two who do something together, that they do not begin, are not where they are to be from each other, do not touch what they are to, or go through each other (`--all` every motion on every figure, `--table` each one's worst moment) | `tools/motion/verify-moves.mjs` |
| Whether the page builds and plays a saved game's island from the save's record, not from today's generator | `tools/game/verify-saved-island.mjs` |
| No player-facing word in the code, and each language's drift | `tools/game/verify-i18n.mjs` |
| The settings menu's words, values, keys and stored record | `tools/game/verify-player-settings.mjs` |
| Whether each colour-vision mode keeps the interface's state colours apart | `tools/game/verify-palette.mjs` |
| Where the page opens on a visit and a reload; a reload after a new world is a fresh visit | `tools/game/verify-opening.mjs` |
| The interface's ink effect on strokes drawn the way the app draws them | `tools/game/verify-ink.mjs` |
| Whether every item has a picture drawn from its own model, whole and the same each time | `tools/game/verify-item-pictures.mjs` |

## Motion: the library people move by (`tools/motion/`)

What the manifest says and how motion is added: `tools/motion/README.md`.

| Question | Tool |
| --- | --- |
| Build the library of motion from the takes its manifest names, and how long each set shows each way of moving | `tools/motion/build-library.mjs` (`--report`) |
| Turn motion published as `.fbx` bones or `.c3d` markers into takes the library reads | `tools/motion/convert/` (`tools/motion/README.md`, Takes of another kind) |
| What a person does in a motion-capture take, as a sheet of stick figures | `tools/motion/sticks.mjs` |
| Which stances a take goes through, with their seconds | `tools/motion/stance.mjs` |

## Terrain: the terrain generator's tools (`tools/terrain/`)

The generator, which the open world's ground comes from: `packages/terrain/kernel/types.ts`.

| Question | Tool |
| --- | --- |
| What a recipe of the generator grows, as a grey model seen from given cameras (`--law`: the same recipe where another law holds) | `tools/terrain/grey.mjs` |
| Whether the generator keeps its promises: no landform named in its kernel, no seam between two areas, nothing left hanging, nothing lost of what is laid or blown about, standing water held in, no pit under ice without a bottom, the same ground in any order and on any machine | `tools/terrain/verify-terrain.mjs` |

## Repo: the repository's checks (`tools/repo/`, `tools/`)

| Question | Tool |
| --- | --- |
| Run every check a commit passes (`npm run check`) | `tools/check.mjs` |
| Which file does something: every source file under `packages/`, `app/` and `tools/` with its header's first line | `tools/repo/code-map.mjs` |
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
  `PARKED_WEATHER`) are out of every default set: views.mjs's `parity`, `taa` and `all` groups,
  clips.mjs's `all`, baseline.mjs's plan, verify-scene-jump's views, profile-frame's scene matrix
  and `--accept`, and verify-first-use's steps. The `special` group, or a name, selects a parked
  view, clip or scene. The rain parts of `tools/render/verify-weather.mjs` are parked with them.
- Every tool's default quality tier is ultra, the reference; `?quality=high|medium|low`, `--quality
  high` or `--tiers ultra,high,medium,low` select the other presets. A tool's page loads what its
  address names: the player's stored graphics settings are not read in an automated browser.
