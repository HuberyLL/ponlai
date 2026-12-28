# Architecture

How Ponlai is put together: its layers, what each layer owns, how the main flows run through them,
where the code lives by folder, and the rules that apply across the layers. Read this page before a
change that adds a layer, moves what a layer owns or changes a flow, and update it in the same
change. Everything below that level is written where it is owned:

- What a module does and why: its header comment. `node tools/repo/code-map.mjs [folder]` prints
  each file with the first line of its header, one level below this page's map of the folders.
- The rules across the layers in full: [Architecture rules](docs/reference/architecture-rules.md).

## Overview

### What there is

Ponlai is a way of drawing open-air places in the browser at the level of a film, and the parts a game
is made of. There is no game in the repository now: there is an open world to walk through, the systems
a game stands on (the camera, the interface, how people move, the minds of its NPCs), each with a page
or a check of its own, and the render pipeline with its test scenes. `/` is a plain list of the pages:

- `world.html`: the open world;
- `cameras.html`: the camera system, in a yard with two people;
- `create.html`: a person made to one's own choice, from the face to the clothes;
- `motions.html`: the motion library, on a figure;
- `scenes.html`: one part of the frame by itself (`?scene=<name>`): the wood, the sea, the sky, the detail
  and the interface.

### The layers

The code has four layers, lowest first. The first two are the technology's packages, each a folder
under `packages/`; the third is the game, in `game/`; the fourth, the app layer, is `demos/`. A file's
folder is its layer. A layer imports only from itself
and the layers below it (rule 10), and imports a package only through that package's entry points
(rule 11). The packages of one layer do not import each other: the lowest holds the render pipeline,
the motion library, the camera system, the interface system, the terrain generator and the state of a
world; above them stand the figures and the open world; above those the game's content and its NPCs' minds. The
packages are under the MIT licence and the game is not ([LICENSE](LICENSE)), so no package imports
from `game/`.

- **The render pipeline** (`packages/render/`) holds what any open-air scene needs, and nothing
  specific to one world. It owns the environment (the sky, the day cycle, the weather and the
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
  is plain TypeScript without three.js, and it and the render pipeline do not import each other. Its
  page is `cameras.html`.
- **The terrain generator** (`packages/terrain/`) works out the land that a recipe leaves in an
  area. A recipe is data: the rock, the laws (which way is down, whether what has no hold falls,
  how high the sea stands) and what happened there, from the large and slow to the small and quick.
  It is plain TypeScript without three.js, and it and the render pipeline do not import each other.
  Its tools (`tools/terrain/`) and the open world's (`tools/world/`) use it.
- **The state of a world** (`packages/state/`) holds all that is so in a world and cannot be worked out
  again, as facts in one table, changed in one way and written down as saves and a log
  ([README.md](packages/state/README.md)). It knows no game: a game declares its words. It takes old
  saves through changed rules, and people from one world to another. It is plain TypeScript without
  three.js. Its check (`tools/state/`) plays two sample worlds on it, and nothing else in the repository
  uses it yet.
- **The open world** (`packages/world/`) draws a world of many kilometres that was made ahead
  (`tools/world/`): its ground cut into tiles of six sizes, what grows and lies on it, its rivers
  and how the swell reaches its coast. The page `world.html` (`demos/open/`) walks and flies through
  it. It has a frame of its own on WebGPU, without three.js but for the upscaler, and takes the
  detail system, the sky that runs (`packages/render/heavens/`) and FSR 3 from the render pipeline:
  the land's light, its haze, the clouds' shade and the exposure all come from that sky
  (`air/Sky.ts`). Whatever it draws hands over the same of each pixel: its colour, which way it
  faces, how far off it is and how far it has moved. The light is laid on that: within some three
  hundred metres the light system's (`packages/render/light/`), which follows the eye over the land
  (`light/Around.ts`), beyond that a simpler one with the sun's shadows from two maps
  (`light/Squares.ts`). FSR 3 then gathers the last pictures into one as large as it is shown
  (`picture/Gathers.ts`). Its sea moves by the
  waves of the new water (`packages/render/sea/`, `water/Swell.ts`); how it is lit, and the swell
  that breaks at the coast, are its own. It draws nothing further than a pixel from the finest,
  however long a picture takes: only where a list of what is drawn would run over is it coarser
  (`Told.ts` hears how full they were). A cooked world is never in git: `tools/world/` makes it into
  `artifacts/world/`, where the sky's grown clouds lie too.
- **The interface system** (`packages/ui/`) makes any game's interface out of sentences: what is said
  (an amount, a thing, words, a choice), when and where. A style draws them, in ink; the system lays
  them out, keeps them readable over the picture and answers mouse, keys and pad alike. It draws by
  WebGPU over a finished picture, and imports neither the render pipeline nor the camera system.
- **The motion library** (`packages/motion/`) moves a figure of a person by captured motion
  ([README.md](packages/motion/README.md)). It is plain TypeScript without three.js.
- **The NPCs' minds** (`game/npc/`) let language models decide for a game's characters: who is asked
  what and when (`mind/`), which model answers (`brain/`), what an NPC reads (`page/`) and in which
  words (`words/`). They know no world. A world gives them an object of the shape in `World.ts`, tells
  them every event as it happens, registers the kinds of things it has (`kinds.ts`) and carries out what
  they decide; `sample.ts` registers a few kinds as an example, which the package's check plays. The
  models' keys stay on a server's side (`brain/Server.ts`, `server.ts`): a page's client
  (`brain/Remote.ts`) posts each question there, so no key reaches the page. It is plain TypeScript
  without three.js, and nothing in the repository gives it a world yet.
- **The game's interface** (`game/interface/`) is written in the interface system's sentences: what stands
  in the picture while one walks and fights (`hud.ts`), the pages (`pages.ts`, `settingsPages.ts`), the keys
  (`keys.ts`), the settings (`Settings.ts`) and every word of it (`words.json`). It asks the game through
  one shape (`Play.ts`) and knows none of its rules. Until there is a game, a stand-in answers it
  (`demos/ui/StandIn.ts`), on `scenes.html?scene=ui` over pictures and on `world.html?ui` over the open world.
- **The game's content** (`game/content/`) is what a world is made of, as numbers for the render
  pipeline's makers: the plants (`plants/`), the ground (`ground/`), the sea floor (`reef/`), the
  materials things are made of (`materials/`), the buildings of many ages (`buildings/`), the things
  people hold and use (`items/`), the creatures (`creatures/`) and the people (`people/`: a card and a face
  each, of which `tools/people/` makes the files that `packages/render/people/` draws).
- **The figures** (`packages/figure/`) join the render pipeline's people (`packages/render/people/`) to the
  motion library: which bone is which joint, which motions are whose, how thick each part of a body is. The
  motion and camera pages move them.
- **The app layer** (`demos/`) is the one place that assembles the packages into pages (rule 12), a folder
  a page. It owns the URL and the browser's storage, installs the settings and picks the look. Its
  pages on the render pipeline build through the pipeline's assembly: the test scenes (`demos/scenes/`)
  on neutral data and the neutral look, the motion preview (`demos/motions/`) and the camera page
  (`demos/cameras/`) on the same with figures in them, and the page where a person is made
  (`demos/create/`) with that person. The open world's page (`demos/open/`) has a frame of
  its own.

### Why the layers are split this way

The render pipeline is separate from what it draws so that it can be built, read and checked with
nothing of it. A test scene builds the render pipeline alone, and content can reach the frame only
through an interface the render pipeline declares. The camera, the interface, the motion and the minds
are apart so that any game can take one without the others. One place assembles the packages, so the
build order, which affects the rendered output, is written once. Each package is imported only through
its entry points, so what it offers is a list that can be read and reviewed.

### Main flows

- **A load.** A page's entry module (`demos/*Boot.ts`) parses the URL once, reports options that no layer
  declared, chooses the quality tier and installs the settings before any other module loads (rule 14).
  The page then picks the look and passes its content to the render pipeline's assembly. The assembly
  calls the render pipeline's stages in one fixed order, and the page's own in the slots between them.
  This order affects the rendered output, because the order in which materials are first built decides
  their shader code. The water, as it is made, starts a worker that bakes its foam's lace while the
  assembly goes on (`packages/render/ocean/LaceBake.ts`).
- **A frame.** The assembly's tick calls the render pipeline's frame stages
  (`packages/render/FrameStages.ts`) in a fixed order, and the page's content in the slots between
  them. The assembly's own work is the timer, the render scale and the frame pacer. One weather state
  drives the sky, the single wind that every plant and wave reads, the sea state and the haze; the day
  cycle sets the sun. The frame graph's first pass draws the shadow map of what moves, which every
  shadow receiver reads. Then it runs the passes that bake what the scene reads of the sea near the
  camera and the coast, in this order: the shore's surface field, the wave maps, the swimmers' shadows.
  It then renders the scene's passes, then resolves, upscales, tone-maps and grades the result for the
  display.
- **A scene jump.** A scene event resets the temporal history when the scene changes in a way that
  its earlier frames do not predict. A scene jump (`establishScene`) clears what earlier scenes left
  behind, through the table of histories, so that the page then holds what a fresh load of the same
  URL holds (rules 4 and 15).
- **An NPC's turn.** A world steps the minds once a tick and hands over every event. The minds decide
  whom to ask, build the page that NPC reads from what the world lets it perceive and what it remembers,
  and ask its model. The answer is a tool call or a line said; it is checked against the tool's schema
  (rule 3), and the world carries it out or refuses it with a reason the NPC then reads.

## Code map

The folders, with what each holds. For the files in a folder, run
`node tools/repo/code-map.mjs <folder>`.

| Folder | What it holds |
| --- | --- |
| `demos/` | The app layer: each page's entry module, and the layers' quality merged with the graphics menu's records. |
| `demos/open/` | The open world's page, `world.html`. |
| `demos/stage/` | What every page of the open world's frame begins with: the device and the canvas, the loop and what a tool finds of it, the start on the small land, and the people of a page. |
| `demos/scenes/` | The parts' own pages, `scenes.html`. |
| `demos/motions/` | The motion preview, `motions.html`: a figure moving in any of the motion library's ways. |
| `packages/motion/` | How a figure of a person moves: the library of captured motion, the choice of the moment to go on from, the inertia between two, and the fit to the figure's own proportions, its feet on the ground and its hands on what they hold ([README.md](packages/motion/README.md)). |
| `demos/cameras/` | The camera page, `cameras.html`: a yard, two people in it, and every view and move of the camera system. |
| `demos/create/` | The page where a person is made, `create.html`: the person before the camera, and the interface's pages beside them. |
| `demos/ui/` | The game's interface on a page: the stand-in it asks, the devices in the player's hands, and `scenes.html?scene=ui`, a scene for each of its parts, played by hand or by a script. |
| `packages/ui/` | The interface system: the sentences, their layout and what they answer, the letters and strokes, the ink style and the shaders. |
| `packages/camera/` | The camera system: the picture and the camera that takes it, the shots, how they move and change, the player's hand, and what the camera does about walls. |
| `packages/render/` | The render pipeline's stages, entry points, settings, quality tiers (its own table and options, and the merge every layer's go through), extension declarations and neutral inputs. |
| `packages/render/assemble/` | The assembly: a running scene built from the render pipeline's stages and the caller's content, with its frame loop, scene jump, debug handles and browser host. |
| `packages/render/sky/` | The atmosphere, the clouds, the day cycle, the weathers and the night sky. |
| `packages/render/weather/` | The wind, the haze, the rain, the puddles and the lightning. |
| `packages/render/fire/` | The campfires: a baked flame and smoke played back over the scene, and their light. |
| `packages/render/making/` | What things are made of and how a piece of one is made, whatever it is a piece of: materials, forms, ropes, cloth, mats, sewn and woven work, what holds pieces together, what use and weather leave; and a thing one holds, put together of those, with its weight, its grips and its moves (`Item.ts`). |
| `packages/render/ground/`, `packages/render/reef/`, `packages/render/building/`, `packages/render/creature/` | How a ground, a sea floor, a building and an animal are made from numbers. |
| `packages/render/ocean/` | The FFT sea, the shore's waves and the water's optics. |
| `packages/render/people/` | The people, near enough to count their lashes: the one mesh they share, the bones that move it, and their skin, eyes, hair and what they wear, each person a file of numbers; and one who is being made to somebody's choices, added up from what each choice changes (`Shaping.ts`, `Maker.ts`). |
| `packages/render/lighting/` | The shared lighting every material receives, and the lighting models that use it. |
| `packages/render/clouds/` | The new clouds: how they are grown from moist air, the book of grown ones, who is up at a time, and their light, worked out by following it through them: anew for every picture (`Clouds.ts`), or a little in each frame of a sky that goes on (`Live.ts`), which is held against the other. They stand on their own, on a page of their own (`demos/scenes/sky/`), until they take the place of the clouds in `sky/`. |
| `packages/render/heavens/` | The rest of the new sky, beside them until then: the weathers and the hours, the moon, the stars, the Milky Way, shooting stars and coloured light, lightning, rainbows and halos, and the colour step. `LiveSky.ts` is the one place to ask for all of it, frame by frame: the picture, how bright the sky is any way, the lamps, the clouds' shadow, the stroke that burns. |
| `packages/render/light/` | The new light: the sun, the sky, the light things pass on to each other, the gloss and the mist, on what is dry, wet or no larger than a mote, worked out and never set by hour or weather. It stands on its own, on a page of its own (`demos/scenes/wood/`), until it takes the place of `lighting/`. |
| `packages/render/sea/` | The new water: the waves of a sea or a pool, one foam for all of it, how it runs up a shore, down a brook and over a fall, and the light on it, in it and through it. It stands on its own, on pages of its own (`demos/scenes/cove/`, `demos/scenes/glade/`), until it takes the place of `ocean/`. |
| `packages/render/effects/` | What happens and is soon over: dust, smoke, sparks, debris, spells. An effect is a set of numbers: what an event lets go and how it stirs the air, or an energy, the shape that holds it, and how it comes and goes; how that flies, flows, lands, cools and is drawn is one law for all of it. Lit by the new light, and like it on the page `demos/scenes/wood/` alone for now. |
| `packages/render/materials/` | The generic materials, procedural textures and wet surfaces. |
| `packages/render/vegetation/` | What every plant kind shares: the registry, the default plant, the instances, the culling, the levels of detail and the wind's motion, and how a plant is grown from numbers (`grown/`). |
| `packages/render/detail/` | The detail system: any mesh, however fine, built ahead into levels of small blocks, of which the graphics card picks for each view what a pixel can tell apart. It stands on its own, on a page of its own (`demos/scenes/detail/`). |
| `packages/render/post/` | The frame's passes: the scene's passes, anti-aliasing, upscaling, exposure, bloom, the lens's optional effects and the display chain. |
| `packages/render/post/graph/` | The frame graph, which declares every pass and its targets and precompiles their pipelines. |
| `packages/render/post/fsr3/` | The FSR 3 upscaler, and its specialisation for this renderer: its TAA. |
| `packages/render/look/` | The look's table types, their readers and the neutral set. |
| `packages/render/three/` | Every use of three.js internals beyond its public interface (rule 23). |
| `packages/render/debug/` | Debug flags, the test mode's switch, the profiler, tunable parameters and debug views. |
| `packages/render/util/` | Deterministic noise, and work split into small steps. |
| `packages/terrain/` | The terrain generator's processes, rocks and recipes, and the list of them by name. |
| `packages/terrain/kernel/` | What works out a recipe in an area. It names no landform, no process and no rock. |
| `packages/state/` | The state of a world: the table of facts, its changes, its saves and log, the conversions of old saves, and the way from one world to another ([README.md](packages/state/README.md)). |
| `packages/state/sample/` | Two small worlds of different rules, for the check and as examples. |
| `packages/world/` | The open world: its frame, from the choice of its tiles to the finished picture. |
| `packages/world/plain/` | A small land made in a moment, without a cooked file, for a page that shows one thing: its ground and soils, solids for the light, shapes and lines as guests. |
| `packages/world/land/` | The ground: how a cooked world is laid out, its tiles as they come and go, its rivers' beds and its surfaces. |
| `packages/world/things/` | What grows and lies on the ground: the planting rules, what is drawn whole near the eye and the pictures of trees far away. |
| `packages/world/lawn/`, `packages/world/water/`, `packages/world/air/` | The grass; the sea, the swell at the coast and the rivers, the water round the eye that really moves, and its foam; the sky as the world takes it, and the haze. |
| `packages/world/light/`, `packages/world/picture/` | The light round the eye and that of what lies far off, and how a picture is steadied and finished. |
| `game/content/plants/`, `game/content/ground/`, `game/content/reef/` | The plants, the grounds and rock faces, and the sea floor, each as the numbers it is made from. |
| `game/content/materials/` | What things are made of: every stone, wood, clay, metal, glass, cloth and paint by its one name. |
| `game/content/buildings/` | How houses of any age are put together: walls, roofs, openings, floors, and the builders that lay a whole skeleton by a list of materials (`Carried.ts`, `Coated.ts`, `Massed.ts`, `Storeyed.ts`). |
| `game/content/buildings/<age>/` | The parts, lists, plans and houses of one age. |
| `game/content/items/` | The things people hold and use: each its pieces, how they are joined, where it is held and what use has left on it. |
| `game/content/creatures/` | The animals and the beasts of legend: a card each, and how each kind stands and moves. |
| `game/content/people/` | The people: a card each, the library of faces they are mixed from, and what a player's own person can be made of (`create.json`, `Create.ts`). |
| `packages/figure/` | The people as bodies that move by the motion library. |
| `game/interface/` | The game's interface: what it says, when and where, its keys, its settings, its words, and what it asks of a game (`Play.ts`). |
| `game/npc/` | The NPCs' minds: what they ask of a world (`World.ts`), what an NPC perceives (`Perception.ts`) and the kinds a world registers (`kinds.ts`). |
| `game/npc/mind/` | Who is asked what and when, what is said and heard, what is remembered. |
| `game/npc/brain/` | The decision model, the language models, and the server's side that holds their keys. |
| `game/npc/page/`, `game/npc/words/` | The page an NPC reads, and the words it is written in, in each language. |
| `tools/` | Checks, captures, probes, profiling and the GPU lock ([Tools](docs/reference/tools.md)). |
| `tools/kit/` | What the other tools share: servers, captures, image work, the GPU lock and jobs. |
| `tools/repo/` | The repository's own checks, the code lint, the code map and the assets. |
| `tools/render/`, `tools/camera/`, `tools/terrain/`, `tools/world/`, `tools/state/`, `tools/creatures/`, `game/tools/` | The tools and checks for each package, and for the game's content and minds. |
| `tools/people/` | How people are made: from a card and a face to the file the render pipeline draws. |
| `tools/motion/` | The library of motion, built from motion-capture takes ([README.md](tools/motion/README.md)). |
| `docs/` | The documentation by kind ([docs/README.md](docs/README.md)). |
| `skills/` | Methods as skills, linked from `.claude/skills/`. |
| `public/` | The assets, git-ignored, filled from the release that `assets.lock.json` pins. |
| `LICENSES/` | Each licence's text, by SPDX id; `REUSE.toml` says which part a file belongs to ([LICENSE](LICENSE)) and [CREDITS.md](CREDITS.md) names the third parties. |

## Rules across the layers

Each rule in one sentence. Its full text, why it holds, what enforces it and the mistake it came
from: [Architecture rules](docs/reference/architecture-rules.md), under the same number. Numbers
1, 2, 6, 8, 9 and 20 to 22 are not in use.

- **3. Outside input is checked once, at the entrance:** every tool call an NPC's model makes is checked
  against its schema before the world hears of it.
- **4. Determinism and path independence:** the world, the weather, the wind and
  every integrated state are functions of the recipe, the seeds, the scene clock, the weather
  and the calls made; a scene jump clears a history-dependent effect, and the effect converges or
  the test mode freezes it; what moves on its own may be a stepped simulation, on a fixed step
  from a seeded start that a load and a jump both make, and may run in full only near the camera's
  view (what lies out of it moved by a cheaper rule), so long as a still camera draws what a fresh
  load with that camera draws.
- **5. Generic generation:** everything placed on or fitted to a land derives from the land and
  fixed-seed fields, never from coordinates placed by hand.
- **7. Content is registered definitions; the core names none:** a need, an item, a building or an
  activity an NPC knows is one registered definition, read by id or in order.
- **10. Four layers, one direction:** a layer imports only from itself and the layers below, and a
  lower layer declares the interface an upper one fills.
- **11. A package is imported through its entry points:** another package takes a package's names
  only from its entry points, and a module does nothing as it loads but declare and register.
- **12. One place assembles; each state has one owner:** only the app layer builds across packages,
  through the render pipeline's assembly, by stages in one fixed order, and a state that changes has
  one writer.
- **13. Only the app layer touches browser globals:** the render pipeline and the other packages are
  given what they need from the browser and never read its globals; a running scene is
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
- **24. What lasts is a fact:** what a game cannot work out again is a fact in the state of its world,
  changed by a change with a reason, and a fact that comes to mean something else gets a new name.
