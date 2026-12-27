# Architecture

How Ponlai is put together: its layers, what each layer owns, how the main flows run through them,
where the code lives by folder, and the rules that apply across the layers. Read this page before a
change that adds a layer, moves what a layer owns or changes a flow, and update it in the same
change. Everything below that level is written where it is owned:

- What a module does and why: its header comment. `node tools/repo/code-map.mjs [folder]` prints
  each file with the first line of its header, one level below this page's map of the folders.
- The rules across the layers in full: [Architecture rules](docs/reference/architecture-rules.md).
- What the game is: [Game design](docs/design/game-design.md). What the island is made of:
  [The island](docs/design/island.md).

## Overview

### Two halves

Ponlai is a rendered island and a game played on it. The rendering side draws a physically lit
island in an open sea in the browser, with WebGPU. It works on its own: under `?review`, the app
shows the island and nothing else (the art-review scene the tools render). The game side runs the
islanders' world as headless rules. The page at `/` is the game: the app hosts it and draws it on
the island, behind its front end (the loading screen, the title, the menus); a tool hosts the same
game in Node.js.

The two halves meet in five places only:

- the land: the game's ground is the world generator's land;
- the land's resources, both ways: the world generator lists what the land holds that people may
  take (the resource plants and the stone outcrops), each with an id, an amount and the units of
  its parts (`packages/island/world/Resources.ts`). The game's rules read that list, take from it
  and let it grow back, keep how much of each is left as the game's state, and block the ground
  under what stands (`packages/game/sim/resources.ts`). The island draws each resource at the
  amount the rules leave of it (`packages/island/world/ResourceView.ts`, `show`, handed the
  amounts by the game's host whenever they change);
- the clock: the sky follows the game's time of day;
- the weather: the game's rules run the sky and the wind (`packages/game/sim/weather.ts`, on the
  weather chain the render pipeline's own pages run, `packages/render/sky/WeatherChain.ts`), and
  the sky shows them;
- the game's view: the islanders and their buildings are drawn into the scene.

### The layers

The code has four layers, lowest first. The first three are packages, each a folder under
`packages/`; the fourth, the app layer, is `app/`. A file's folder is its layer. A layer imports
only from itself and the layers below it (rule 10), and imports a package only through that
package's entry points (rule 11). Four packages stand beside these: the camera system, the interface
system and the terrain generator in the lowest layer beside the render pipeline, and the open world
beside the island, which it knows nothing of.

- **The render pipeline** (`packages/render/`) holds what any open-air scene needs, and nothing
  specific to this island. It owns the environment (the sky, the day cycle, the weather and the
  wind, the sea, the shared lighting that every material receives, the generic materials, and what
  every plant kind shares). It owns the frame (a frame graph of passes, from the scene's passes to
  the display), the look's parameter tables, the settings schema, the quality tiers and every use of
  three.js internals. It offers its assembly (`startScene`, which builds a running scene from the
  pipeline's stages and the caller's content, with the frame loop, the scene jump and the debug
  handles that tools use), its registries (rule 18), and the data formats a scene supplies. For a
  scene that supplies no data, it has neutral defaults in those formats.
- **The camera system** (`packages/camera/`) works out where the camera stands, for any view: from
  above on a group, over someone's shoulder, through their eyes, across a talk, a film's move. A view
  is data (a shot: what is looked at, what the picture of it is, what the hand may change, how it
  moves), and one code shows them all, passes from one to the next and keeps the camera out of what is
  solid. A list of shots over a scene (a reel) cuts a film of it. A land is filmed from a sentence, in
  cuts or in one take: `land/` finds what the land has to show and the best way to show it from its
  heights alone. For all else the system asks the world one thing, how far the nearest solid is. It
  is plain TypeScript without three.js, and it and the render pipeline do not import each other. Only
  its page (`cameras.html`) uses it yet; the game still has the island's camera.
- **The terrain generator** (`packages/terrain/`) works out the land that a recipe leaves in an
  area. A recipe is data: the rock, the laws (which way is down, whether what has no hold falls,
  how high the sea stands) and what happened there, from the large and slow to the small and quick.
  It is plain TypeScript without three.js, and it and the render pipeline do not import each other.
  Its tools (`tools/terrain/`) and the open world's (`tools/world/`) use it.
- **The open world** (`packages/world/`) draws a world of many kilometres that was made ahead
  (`tools/world/`): its ground cut into tiles of six sizes, what grows and lies on it, its rivers
  and how the swell reaches its coast. The page `world.html` (`app/open/`) walks and flies through
  it. It has a frame of its own on WebGPU, without three.js, and takes the detail system and the
  sky that runs (`packages/render/heavens/`) from the render pipeline: the land's light, its haze,
  the clouds' shade and the exposure all come from that sky (`air/Sky.ts`). Its sea moves by the
  waves of the new water (`packages/render/sea/`, `water/Swell.ts`); how it is lit, and the swell
  that breaks at the coast, are its own. It draws nothing
  further than a pixel from the finest, however long a picture takes: only where a list of what is
  drawn would run over is it coarser (`Told.ts` hears how full they were). A cooked world is never
  in git: `tools/world/` makes it into `artifacts/world/`, where the sky's grown clouds lie too.
- **The interface system** (`packages/ui/`) makes any game's interface out of sentences: what is said
  (an amount, a thing, words, a choice), when and where. A style draws them, in ink; the system lays
  them out, keeps them readable over the picture and answers mouse, keys and pad alike. It draws by
  WebGPU over a finished picture, and imports neither the render pipeline nor the camera system. Only
  its page (`scenes.html?scene=ui`) uses it yet; the game still has its own interface
  (`packages/game/ui/`).
- **The island** (`packages/island/`) is this island, drawn by the render pipeline. Its land is
  generated from the world's seed and size, and one height map gives the land's top and the sea
  floor, drawn as one ground with the cliffs' rock set into it; its world is generated from the land
  in chunks, once, at load. What people build later is a solid the ambient light's probes see: the
  chunks round it bake their probes again on workers and replace them in the merged lattice
  (`packages/island/world/BuiltProbes.ts`), a function of the land and what stands, the light
  fading to them over a second; the lamps among it bake their light's bounce with them, which the
  relight adds. Beside the world, the island holds its materials, its camera, the islanders, the
  creatures and its values for the look's tables. Its stages fill the render pipeline's
  interfaces: they register its plant kinds, its local lights, its scene events and its histories,
  and they pass the land's data to the render pipeline.
- **The game** (`packages/game/`) is the game at `/`, in four parts:
  - The rules (`sim/`): the simulation in plain TypeScript, with no three.js or DOM. One tick is one
    game second, the state is saved whole, and every random choice comes from the game's seed: its
    seeded generator, or a draw of the seed and a key (an islander's id, a day) that leaves the
    generator's draws as they were. The rules own the current state and decide what happened (the
    events). The core is generic: the content is registered definitions (rule 7).
  - The session (`Session.ts`): the rules run as a game, without a browser page. The session owns
    the order in which listeners hear what happened, and what is saved. Everything it does is a
    function of the calls made to it.
  - The brain (`brain/`): the models that decide for the islanders. It reads what the rules let an
    islander perceive and answers through the same entrance as any agent. Its keys and
    its network are handed to it. The play tool runs it with the keys; the app's game runs it with
    a client that posts each question to the server the page came from (`brain/Remote.ts`), whose
    side (`brain/Server.ts`, mounted by the Vite plugin `tools/repo/vite-minds.mjs`) holds the keys
    and asks the models, so no key reaches the page; it answers the page it serves alone, within a
    spending limit. The test mode and an automated browser, as the app layer tells, play with the
    stand-in (`LiveMinds.ts`).
  - The hosts, which own only the presentation: the app's game (`Game.ts`, with its view and the
    player's interface), the play tool that plays the same session headless, and the checks.
- **The app layer** (`app/`) is the one place that assembles the render pipeline, the island and the
  game (rule 12). It owns the URL, the reloads and the browser's storage. It chooses the quality
  tier, installs the settings, picks the look, and builds the layers through the render pipeline's
  assembly, with the island's stages in the assembly's slots. Its own parts are the camera views,
  the GUI and its share of the per-frame work, the scene jump and the debug handles that the tools
  drive. A second browser page (`app/scenes/`, loaded from `scenes.html`) assembles the render
  pipeline alone into small test scenes, on the render pipeline's neutral data and look. A third
  (`app/motions/`, loaded from `motions.html`) assembles the render pipeline on the same neutral
  data with one of the island's islanders, moved by the motion package, to preview how it moves. A fourth
  (`app/cameras/`, loaded from `cameras.html`) has two of them walk about a yard full of obstacles,
  to try the camera system by hand.

### Why the layers are split this way

The render pipeline is separate from the island so that it can be built, read and checked without
the island. A test scene builds the render pipeline alone, and a change to the island can reach the
frame only through an interface the render pipeline declares. The game is separate from the app so
that the same game runs in the app, in the play tool and in the checks, and an agent can be
evaluated offline against what the app would have played. One place assembles the layers, so the
build order, which affects the rendered output, is written once. Each package is imported only
through its entry points, so what it offers is a list that can be read and reviewed.

### Main flows

- **A load.** The entry module parses the URL once, reports options that no layer declared, chooses
  the quality tier and installs the settings before any other module loads (rule 14). It also picks
  the look, which the app passes to the stages (rule 16). It then chooses where the page opens: a
  player's plain visit opens on the title alone, which assembles the render pipeline's open sea
  with no island and no world (the title's backdrop) under the game's front end without a game;
  the title's 继续 and a new world reload the page into the world's page. The world's page (a
  reload from the title, or an address that names a world or is a tool's) names the world (the
  URL's seed and size, else the saved game's, else the default; a new world from the create page
  reloads the page naming it), and the world's generation starts at once, on a pool of workers:
  one worker generates the land of that seed and size (the island's shape, its beach and
  its terrain, checked for play) and places on it, from the land alone, the plants, the stone
  outcrops and the list of the resources among them; then the pool builds the chunks from it. A
  saved game's island is built from the record its save keeps (its land, the terrain's draw,
  its walkable ground, start, resources and the larger plants), not from the seed, so a later
  generator never changes it (`packages/island/world/IslandRecord.ts`). With the pool starts one
  more worker, which bakes the ground's maps that are functions of position alone (the soil's and
  the meadow's, `packages/island/materials/GroundBake.ts`) while the chunks come.
  The main thread reads the land's heights from the merged chunks. The app then passes its content
  to the render pipeline's assembly. The assembly calls the render pipeline's stages in one fixed
  order, and the island's and the app's stages in the slots between them. This order affects the
  rendered output, because the order in which materials are first built decides their shader code.
  The water, as it is made, starts a worker that bakes its foam's lace while the assembly goes on
  (`packages/render/ocean/LaceBake.ts`). The game starts from what those stages built. The loading
  screen hears the world's chunks and the assembly's stages and compiles as they complete, and
  draws the world's map from the chunks.
- **A frame.** The assembly's tick calls the render pipeline's frame stages
  (`packages/render/FrameStages.ts`) in a fixed order, and the app's content in the slots between
  them (the island's frame stages, the game's update and draw). The assembly's own work is the
  timer, the render scale and the frame pacer. One weather state drives the sky, the single wind
  that every plant and wave reads, the sea state and the haze; the day cycle sets the sun. The frame
  graph's first pass draws the render pipeline's shadow map of what moves (the islanders, the birds
  and the crabs on the island's page), which every shadow receiver reads. Then it runs the passes
  that bake what the scene reads of the sea near the camera and the coast, in this order: the
  shore's surface field, the wave maps, the swimmers' shadows. It then
  renders the scene's passes, then resolves, upscales, tone-maps and grades the result for the
  display. In the game, a frame advances the session by the day clock's seconds: the needs fall, and
  the walks and actions under way continue (rule 1). What happened is emitted once, as events, which
  the session passes to the record, the interface and the play tool (rule 2).
- **A scene jump.** A scene event resets the temporal history when the scene changes in a way that
  its earlier frames do not predict. A scene jump (`establishScene`) clears what earlier scenes left
  behind, through the table of histories, so that the page then holds what a fresh load of the same
  URL holds (rules 4 and 15). A stepped simulation (the fish schools,
  `packages/island/life/Schools.ts`, and the large swimmers, `packages/island/life/Pack.ts`) starts
  again there from its seeded start and runs the same warm-up a load runs; a school out of the
  camera's sight is carried with its target rather than simulated, so the jump matches a fresh load
  with the same camera. The minds that steer the
  sea's groups (`packages/island/life/SeaMind.ts`) start there too, from the clock alone, and think
  on the simulation's own steps, so their choices and the ways they find are the same whatever the
  frames.

## Code map

The folders, with what each holds. For the files in a folder, run
`node tools/repo/code-map.mjs <folder>`.

| Folder | What it holds |
| --- | --- |
| `app/` | The app layer: its entry module, its content for the render pipeline's assembly (the island's stages, its per-frame work, the scene jump and the debug handles), the layers' quality merged with the graphics menu's records, the title's page before any world with its backdrop, and the GUI. |
| `app/scenes/` | The render pipeline's test scenes, a second browser page loaded from `scenes.html`. |
| `app/motions/` | The motion preview, a third browser page loaded from `motions.html`: an islander moving in any of the motion library's ways. |
| `packages/motion/` | How a figure of a person moves: the library of captured motion, the choice of the moment to go on from, the inertia between two, and the fit to the figure's own proportions, its feet on the ground and its hands on what they hold ([README.md](packages/motion/README.md)). |
| `app/cameras/` | The camera page, a fourth browser page loaded from `cameras.html`: a yard, two people in it, and every view and move of the camera system. |
| `app/ui/` | The interface system's page, `scenes.html?scene=ui`: ten interfaces of different games, played by hand or by a script. |
| `packages/ui/` | The interface system: the sentences, their layout and what they answer, the letters and strokes, the ink style and the shaders. |
| `packages/camera/` | The camera system: the picture and the camera that takes it, the shots, how they move and change, the player's hand, and what the camera does about walls. |
| `packages/render/` | The render pipeline's stages, entry points, settings, quality tiers (its own table and options, and the merge every layer's go through), extension declarations and neutral inputs. |
| `packages/render/assemble/` | The assembly: a running scene built from the render pipeline's stages and the caller's content, with its frame loop, scene jump, debug handles and browser host. |
| `packages/render/sky/` | The atmosphere, the clouds, the day cycle, the weathers and the night sky. |
| `packages/render/weather/` | The wind, the haze, the rain, the puddles and the lightning. |
| `packages/render/fire/` | The campfires: a baked flame and smoke played back over the scene, and their light. |
| `packages/render/ocean/` | The FFT sea, the shore's waves and the water's optics. |
| `packages/render/people/` | The people, near enough to count their lashes: the one mesh they share, and their skin, eyes, hair and what they wear, each person a file of numbers. |
| `packages/render/lighting/` | The shared lighting every material receives, and the lighting models that use it. |
| `packages/render/clouds/` | The new clouds: how they are grown from moist air, the book of grown ones, who is up at a time, and their light, worked out by following it through them: anew for every picture (`Clouds.ts`), or a little in each frame of a sky that goes on (`Live.ts`), which is held against the other. They stand on their own, on a page of their own (`app/scenes/sky/`), until they take the place of the clouds in `sky/`. |
| `packages/render/heavens/` | The rest of the new sky, beside them until then: the weathers and the hours, the moon, the stars, the Milky Way, shooting stars and coloured light, lightning, rainbows and halos, and the colour step. `LiveSky.ts` is the one place to ask for all of it, frame by frame: the picture, how bright the sky is any way, the lamps, the clouds' shadow, the stroke that burns. |
| `packages/render/light/` | The new light: the sun, the sky, the light things pass on to each other, the gloss and the mist, on what is dry, wet or no larger than a mote, worked out and never set by hour or weather. It stands on its own, on a page of its own (`app/scenes/wood/`), until it takes the place of `lighting/`. |
| `packages/render/sea/` | The new water: the waves of a sea or a pool, one foam for all of it, how it runs up a shore, down a brook and over a fall, and the light on it, in it and through it. It stands on its own, on pages of its own (`app/scenes/cove/`, `app/scenes/glade/`), until it takes the place of `ocean/`. |
| `packages/render/effects/` | What happens and is soon over: dust, smoke, sparks, debris, spells. An effect is a set of numbers: what an event lets go and how it stirs the air, or an energy, the shape that holds it, and how it comes and goes; how that flies, flows, lands, cools and is drawn is one law for all of it. Lit by the new light, and like it on the page `app/scenes/wood/` alone for now. |
| `packages/render/materials/` | The generic materials, procedural textures and wet surfaces. |
| `packages/render/vegetation/` | What every plant kind shares: the registry, the default plant, the instances, the culling, the levels of detail and the wind's motion. |
| `packages/render/detail/` | The detail system: any mesh, however fine, built ahead into levels of small blocks, of which the graphics card picks for each view what a pixel can tell apart. It stands on its own, on a page of its own (`app/scenes/detail/`), and draws nothing of the island. |
| `packages/render/post/` | The frame's passes: the scene's passes, anti-aliasing, upscaling, exposure, bloom, the lens's optional effects and the display chain. |
| `packages/render/post/graph/` | The frame graph, which declares every pass and its targets and precompiles their pipelines. |
| `packages/render/post/fsr3/` | The FSR 3 upscaler, and its specialisation for this renderer: the game's TAA. |
| `packages/render/look/` | The look's table types, their readers and the neutral set. |
| `packages/render/three/` | Every use of three.js internals beyond its public interface (rule 23). |
| `packages/render/debug/` | Debug flags, the test mode's switch, the profiler, tunable parameters and debug views. |
| `packages/render/util/` | Deterministic noise, and work split into small steps. |
| `packages/terrain/` | The terrain generator's processes, rocks and recipes, and the list of them by name. |
| `packages/terrain/kernel/` | What works out a recipe in an area. It names no landform, no process and no rock. |
| `packages/world/` | The open world: its frame, from the choice of its tiles to the finished picture. |
| `packages/world/land/` | The ground: how a cooked world is laid out, its tiles as they come and go, its rivers' beds and its surfaces. |
| `packages/world/things/` | What grows and lies on the ground: the planting rules, what is drawn whole near the eye and the pictures of trees far away. |
| `packages/world/lawn/`, `packages/world/water/`, `packages/world/air/` | The grass; the sea, the swell at the coast and the rivers; the sky as the world takes it, and the haze. |
| `packages/world/light/`, `packages/world/picture/` | How the light is put together, and how a picture is steadied and finished. |
| `packages/island/` | The island's stages, entry points and its part of the quality tiers. |
| `packages/island/world/` | The land's generator (shape, coast, height map, playability checks), what stands on the land and the list of its resources, the world generated from the land in chunks, and its kinds. |
| `packages/island/things/` | The things that stand on the island and the stone outcrops, a folder each, the arrangements of several things, and the lists that place and draw them in order. |
| `packages/island/materials/` | The island's terrain, sea floor and meadow materials. |
| `packages/island/camera/` | The island camera and the free camera. |
| `packages/island/characters/` | The islanders' figures, appearance and ages. |
| `packages/island/life/` | The island's creatures. |
| `packages/island/look/` | The island's values for the look's tables. |
| `packages/island/debug/` | The wind's arrows and probe, and the chunks' borders. |
| `packages/game/` | The game's session, record, save, browser host and placement. |
| `packages/game/sim/` | The headless rules: the islanders and their bodies (attributes, needs, states, health, warmth), their actions and places, the items they carry, store and put down, the land's resources they take, the player's marks, the buildings that run on a supply, the events, the actions each islander's body can choose from, what reaches them and when they decide, and what they say, mean to do and write of themselves. |
| `packages/game/sim/content/` | The game's content as registered definitions. |
| `packages/game/brain/` | The islanders' brain: the decision model, the language models and the words they read. |
| `packages/game/view/` | The game drawn into the scene. |
| `packages/game/ui/` | The player's interface, with its text in `i18n/`. |
| `packages/game/front/` | The screens around play: loading, the title, the pause and the settings. |
| `packages/game/settings/` | The player's settings besides the graphics: their table, values and keys. |
| `tools/` | Checks, captures, probes, profiling and the GPU lock ([Tools](docs/reference/tools.md)). |
| `tools/kit/` | What the other tools share: servers, captures, image work, the GPU lock and jobs. |
| `tools/repo/` | The repository's own checks, the code lint, the code map and the assets. |
| `tools/render/`, `tools/camera/`, `tools/terrain/`, `tools/world/`, `tools/island/`, `tools/game/` | The tools and checks for each package. |
| `tools/motion/` | The library of motion, built from motion-capture takes ([README.md](tools/motion/README.md)). |
| `docs/` | The documentation by kind ([docs/README.md](docs/README.md)). |
| `skills/` | Methods as skills, linked from `.claude/skills/`. |
| `public/` | The assets, git-ignored, filled from the release that `assets.lock.json` pins. |
| `LICENSES/` | Each licence's text, by SPDX id; `REUSE.toml` licenses the files without tags ([CREDITS.md](CREDITS.md)). |

## Rules across the layers

Each rule in one sentence. Its full text, why it holds, what enforces it and the mistake it came
from: [Architecture rules](docs/reference/architecture-rules.md), under the same number. Numbers 20
to 22 are not in use.

- **1. An action's condition holds every tick:** each timed action declares what it needs to
  continue, and the simulation checks it in one place before the action advances.
- **2. What happened is told once, as events:** the rule that makes a change emits it at its tick,
  and whatever shows or keeps it listens.
- **3. Outside input is checked once, at the entrance:** every agent's tool call and every player
  command is checked against its schema before any rule runs.
- **4. Determinism and path independence:** the world, the simulation, the weather, the wind and
  every integrated state are functions of the land, the seeds, the scene clock, the weather
  and the calls made; a scene jump clears a history-dependent effect, and the effect converges or
  the test mode freezes it; what moves on its own may be a stepped simulation, on a fixed step
  from a seeded start that a load and a jump both make, and may run in full only near the camera's
  view (what lies out of it moved by a cheaper rule), so long as a still camera draws what a fresh
  load with that camera draws.
- **5. Generic generation:** everything placed on or fitted to the island derives from the land and
  fixed-seed fields, never from coordinates placed by hand.
- **6. The game stays headless:** the game's rules and session use neither three.js nor the DOM.
- **7. Content is registered definitions; the core names none:** a need, an item, a place, an option
  or a building is one registered definition, read by id or in order.
- **8. Systems talk through events and the state they own:** each system of the game writes only its
  own part of the state, and the others call its operations or emit events.
- **9. Presentation by outcome and event category, with a default:** what happened is shown by its
  category, so new content shows with defaults until art gives it its own.
- **10. Four layers, one direction:** a layer imports only from itself and the layers below, and a
  lower layer declares the interface an upper one fills.
- **11. A package is imported through its entry points:** another package takes a package's names
  only from its entry points, and a module does nothing as it loads but declare and register.
- **12. One place assembles; each state has one owner:** only the app layer builds across packages,
  through the render pipeline's assembly, by stages in one fixed order, and a state that changes has
  one writer.
- **13. Only the app layer touches browser globals:** the render pipeline, the island and the game's
  rules are given what they need from the browser and never read its globals; a running scene is
  given a host, which the app layer takes from the render pipeline's browser entry point.
- **14. Outside settings are checked once, at one entrance:** every URL option is declared in the
  table of the lowest layer that reads it, and the app layer installs the merged tables' settings
  once, before any module reads them; each layer's quality settings are declared and merged the
  same way.
- **15. A scene change is announced once, and whatever depends on it follows:** a cut or a jump
  reaches the code that depends on it through a table or interface walked in order.
- **16. Materials describe surfaces; lighting is computed in one place; the look is passed in:** no
  material reads the sun, the sky or the exposure, and the look's values are tables the render
  pipeline is given.
- **17. One convention for distance, light, exposure and time:** metres with y up, one scene-linear
  unit of light, exposure in stops and the scene clock's seconds.
- **18. One registered definition adds one thing:** the render pipeline is extended at named
  registries, each read in order and never by name, and each definition declares its cost setting
  and its test-mode behaviour.
- **19. A source file stays under 1500 lines:** a file over the limit is split by what its parts
  are.
- **23. three.js internals are used in one place:** every use of three.js beyond its public
  interface is in `packages/render/three/`, on a checked list.
