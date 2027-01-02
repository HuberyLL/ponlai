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
or a check of its own. `/` is a plain list of the pages:

- `world.html`: the open world;
- `cameras.html`: the camera system, in a yard with two people;
- `create.html`: a person made to one's own choice, from the face to the clothes;
- `adept.html`: an adept to steer, against another who fights back;
- `motions.html`: the motion library, on a figure;
- `beasts.html`: the beasts of legend, live, in a field;
- `scenes.html`: the render pipeline's parts by themselves (`?scene=<name>`): the detail system, a wood,
  a shore, a glade, the sky, and the game's interface.

### The layers

The code has four layers, lowest first. The first two are the technology's packages, each a folder
under `packages/`; the third is the game, in `game/`; the fourth, the app layer, is `demos/`. A file's
folder is its layer. A layer imports only from itself
and the layers below it (rule 10), and imports a package only through that package's entry points
(rule 11). The packages of one layer do not import each other: the lowest holds the render pipeline,
the motion library, the camera system, the sound system, the interface system, the terrain generator and
the state of a world; above them stand the figures and the open world; above those the game's content and its NPCs' minds. The
packages are under the MIT licence and the game is not ([LICENSE](LICENSE)), so no package imports
from `game/`.

- **The render pipeline** (`packages/render/`) holds what any open-air scene is drawn with, and nothing
  specific to one world. Its parts stand each on their own, WGSL on WebGPU, and whoever draws a frame puts
  them in order: the detail system (`detail/`), which picks how fine each thing is drawn and holds the
  few WebGPU helpers everything is built with (`detail/Gpu.ts`); the light (`light/`); the clouds and the rest of
  the sky (`clouds/`, `heavens/`); the water (`sea/`); what happens and is soon over (`effects/`,
  `fire/`); the people (`people/`); what grows on beasts (`coat/`); and the upscaler (`upscale/`), the one part that runs on three.js. Beside them are the
  makers, which grow things from numbers and draw nothing: plants, grounds, sea floors, buildings,
  creatures, and what things are made of. It also owns how a page's options are read, the quality tiers
  and what a player may choose of the picture.
- **The camera system** (`packages/camera/`) works out where the camera stands, for any view: from
  above on a group, over someone's shoulder, through their eyes, across a talk, a film's move. A view
  is data (a shot: what is looked at, what the picture of it is, what the hand may change, how it
  moves), and one code shows them all, passes from one to the next and keeps the camera out of what is
  solid. A list of shots over a scene (a reel) cuts a film of it. A land is filmed from a sentence, in
  cuts or in one take: `land/` finds what the land has to show and the best way to show it from its
  heights alone. For all else the system asks the world one thing, how far the nearest solid is. It
  is plain TypeScript without three.js, and it and the render pipeline do not import each other. Its
  page is `cameras.html`.
- **The sound system** (`packages/sound/`) works out what an ear hears of all that sounds, in real
  decibels: what the air leaves of it on its way, what the ear is used to, who makes way for whom, and
  which of all are played ([README.md](packages/sound/README.md)). It knows no sound: the game gives
  the list (`game/content/sounds/`), and the open world tells what its land does by itself
  (`packages/world/heard/`). It is plain TypeScript; a page hands it the browser's Web Audio. One hears
  it in `world.html`.
- **The terrain generator** (`packages/terrain/`) works out the land that a recipe leaves in an
  area. A recipe is data: the rock, the laws (which way is down, whether what has no hold falls,
  how high the sea stands, where it is dry and where it freezes) and what happened there, from the
  large and slow to the small and quick. One recipe may be a world of many lands, with a map of rough
  outlines that says which rock and which climate lies where (`recipes/realm.ts`). Such a world is cut
  along deep water into lands that are each grown from their own part of the recipe (`kernel/lands.ts`),
  so a change to one place grows and cooks that land alone.
  It is plain TypeScript without three.js, and it and the render pipeline do not import each other.
  Its tools (`tools/terrain/`) and the open world's (`tools/world/`) use it.
- **The state of a world** (`packages/state/`) holds all that is so in a world and cannot be worked out
  again, as facts in one table, changed in one way and written down as saves and a log
  ([README.md](packages/state/README.md)). It knows no game: a game declares its words. It takes old
  saves through changed rules, and people from one world to another. It is plain TypeScript without
  three.js. Its check (`tools/state/`) plays two sample worlds on it, and nothing else in the repository
  uses it yet.
- **The open world** (`packages/world/`) draws a world of many kilometres that was made ahead
  (`tools/world/`): its ground cut into tiles, each size twice as wide as the one before, what grows and lies on it, its rivers
  and how the swell reaches its coast. The page `world.html` (`demos/open/`) walks and flies through
  it. It puts the render pipeline's parts together into a frame
  (`World.ts`): the land's light, its haze, the clouds' shade and the exposure all come from the sky
  (`air/Sky.ts`); the exposure also goes by how much light there is all round the eye
  (`light/meter.wgsl`), as in a wood. Whatever it draws hands over the same of each pixel: its colour, which way it
  faces, how far off it is and how far it has moved. The light is laid on that: within some three
  hundred metres the light system's (`packages/render/light/`), which follows the eye over the land
  (`light/Around.ts`), beyond that a simpler one with the sun's shadows from two maps, in a wide world three
  (`light/Squares.ts`). FSR 3 then gathers the last pictures into one as large as it is shown
  (`picture/Gathers.ts`), and a page may have one more made between that and the one before it
  (`picture/Between.ts`), which `demos/stage/Pairs.ts` brings on the screen in time. Its sea moves by the
  waves of the render pipeline's water (`packages/render/sea/`, `water/Swell.ts`); how it is lit, and the swell
  that breaks at the coast, are its own. How hard it rains and how wet that has left the land follows
  from the sky's weather and its second alone, and each surface takes it for itself
  (`rain/Rainfall.ts`). A sea of clouds lies in the land's hollows (`air/Pools.ts`), and a place may have an
  air of its own, dust, smoke or the glow of its ground (`air/Airs.ts`): it is seen from afar where it lies, and who
  walks into it finds the sky, the light, the lens and what drifts in the wind turning with it over
  kilometres. All land between such places has a normal one.
  (`rain/Rainfall.ts`). A place's waters may be another liquid than water, lava, spirit milk or a sea with stars in it
  (`water/Liquids.ts`): each is a row of numbers for one way of drawing, a world's recipe says which lies where, and what
  shines lights the land and the mist round it (`water/Glare.ts`). Water stays water whatever its colour: what makes a spring
  one of another world is in the air over it, steam (`water/steam.wgsl`) and lights that float in it (`water/Motes.ts`).
  What a page adds to the frame, such as a fire, stands in it as a
  guest (`guests/Guest.ts`): it casts shade, tells of its pixels as everything else does, and is lit with it. It draws nothing further than a pixel from the finest,
  however long a picture takes: only where a list of what is drawn would run over is it coarser
  (`Told.ts` hears how full they were). A cooked world is never in git: `tools/world/` makes it into
  `artifacts/world/`, where the sky's grown clouds lie too.
  A world may say who lives in it (`lived/`): its places, and what houses, ways and fields it has. What grows in such a
  world is written down nowhere: workers sow it round the eye, cell by cell, by the rules of `things/growth.ts` (`things/Sowing.ts`).
- **The interface system** (`packages/ui/`) makes any game's interface out of sentences: what is said
  (an amount, a thing, words, a choice), when and where. A style draws them, in ink; the system lays
  them out, keeps them readable over the picture and answers mouse, keys and pad alike. It draws by
  WebGPU over a finished picture, and imports neither the render pipeline nor the camera system.
- **How adepts move** (`packages/adept/`): someone who walks, takes to the air, rides a sword, sits in
  meditation, lets spells go and is struck, steered by a player's keys or by an NPC's mind through the
  same few wishes ([README.md](packages/adept/README.md)). On the ground it stands, walks and runs as a person was
  captured doing it, borne as an adept is; all else is a few poses and the laws of a body's weight. It is plain TypeScript without three.js; its page is `adept.html`.
- **The motion library** (`packages/motion/`) moves a figure of a person by captured motion
  ([README.md](packages/motion/README.md)). It is plain TypeScript without three.js.
- **How beasts move** (`packages/beasts/`): four-legged ones on any ground (`FourLegs.ts`), long ones
  that wind through the air or swim (`LongBody.ts`) or creep on their bellies (`OnBelly.ts`), and birds, which land, stand and rise again (`Bird.ts`). No clip is played: a body is told
  where it is wished to go and works out every step from how such animals carry themselves, which was
  read off photographs and recordings of living ones (`gaits/`). A body is a file of its own that says what each
  of its bones is to it (`Body.ts`), so a new beast needs no code. How large it is, is told apart from that, and its build follows
  from its size: thicker legs, a broader chest, a smaller head, shorter hair (`Build.ts`), laid on its bones as it is
  read in, so its skin and all that grows on it go along. A build also names a bearing (`Bearing.ts`): that of a god, of one
  that hunts, of one that bodes ill, of a hill that walks; by it a beast carries its head, sets its feet, rests and looks at
  others. Left to itself each goes about as its kind does
  (`Life.ts`), round what stands in its way on the land that it is told of (`Haunt.ts`) and round the others
  that are about, by whether their ways would meet (`Passers.ts`); in the open world the land is
  `packages/world/land/Footing.ts`. How it fights is told as
  rows of numbers too, once for every kind of body (by spells from afar, `Casts.ts`; by its body, `Moves.ts`),
  and laid over whatever it is doing (`Fight.ts`); which spells a beast has, and of what, is
  `game/content/beasts/Fights.ts`. It is plain TypeScript without three.js; its page is `beasts.html`
  (`demos/beasts/`), and
  `world.html?beasts` lets them live in the open world.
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
  Who lives where in a wide world is worked out from its land (`places/`): how much spirit energy there is and which of
  the five phases leads (`energy.ts`), where sects, cities, capitals, countries, villages and hidden places take their ground
  (`sites.ts`), and where the beasts live (`haunts.ts`). `game/tools/world/sites.mjs` writes it into a cooked world.
- **The figures** (`packages/figure/`) join the render pipeline's people (`packages/render/people/`) to the
  motion library: which bone is which joint, which motions are whose, how thick each part of a body is. The
  motion and camera pages move them, and where a person's file is missing a plain body made in code (`StandIn.ts`).
- **The app layer** (`demos/`) is the one place that assembles the packages into pages (rule 12), a folder
  a page. It owns the URL and the browser's storage and installs the settings. The open world's page
  (`demos/open/`), the motion preview (`demos/motions/`), the camera page (`demos/cameras/`), the adepts' page (`demos/adept/`), the beasts' page (`demos/beasts/`)
  and the page where a person is made (`demos/create/`) draw with the open world's frame and share their start (`demos/stage/`); the pages of the render pipeline's parts (`demos/scenes/`) each put together
  what their part needs.

### Why the layers are split this way

The render pipeline is separate from what it draws so that it can be built, read and checked with
nothing of it. A part's page builds that part alone, and content reaches the frame only through what
the render pipeline or the open world declares. The camera, the interface, the motion and the minds
are apart so that any game can take one without the others. One place assembles the packages, so the
build order, which affects the rendered output, is written once. Each package is imported only through
its entry points, so what it offers is a list that can be read and reviewed.

### Main flows

- **A load.** The entry module of a page (`demos/*Boot.ts`) parses the URL once, reports options that are
  not declared and installs the settings before any other module loads (rule 14). The open world's page
  asks for the GPU device, then for the cooked world's list of what it holds (`packages/world/data.ts`),
  and builds the world from it; tiles, things and clouds come in as the eye needs them. The upscaler and
  three.js load in chunks of their own meanwhile.
- **A frame.** `OpenWorld.draw` (`packages/world/World.ts`, whose header gives the order) is told where
  the eye is, the hour, the weather and the picture's size. It chooses what will be seen, lets the light
  and the water round the eye go on, draws all of it as the sun sees it and then as the eye does, lights
  what was drawn, lays the haze and the sky over it, gathers many pictures into one as large as it is
  shown, and brings that to the screen's colours.
- **A leap.** What the last picture does not predict (another place, another hour, a new scene) is said
  by `OpenWorld.jump`, which clears everything that is gathered over many pictures (rule 15).
- **An NPC's turn.** A world steps the minds once a tick and hands over every event. The minds decide
  whom to ask, build the page that NPC reads from what the world lets it perceive and what it remembers,
  and ask its model. The answer is a tool call or a line said; it is checked against the tool's schema
  (rule 3), and the world carries it out or refuses it with a reason the NPC then reads.

## Code map

The folders, with what each holds. For the files in a folder, run
`node tools/repo/code-map.mjs <folder>`.

| Folder | What it holds |
| --- | --- |
| `demos/` | The app layer: each page's entry module and the pages' options. |
| `demos/open/` | The open world's page, `world.html`. |
| `demos/stage/` | What every page of the open world's frame begins with: the device and the canvas, the loop and what a tool finds of it, the start on the small land, and the people of a page. |
| `demos/scenes/` | The pages of the render pipeline's parts, `scenes.html`. |
| `demos/motions/` | The motion preview, `motions.html`: a figure moving in any of the motion library's ways. |
| `packages/motion/` | How a figure of a person moves: the library of captured motion, the choice of the moment to go on from, the inertia between two, and the fit to the figure's own proportions, its feet on the ground and its hands on what they hold ([README.md](packages/motion/README.md)). |
| `packages/adept/` | How an adept moves: its steps and its flight, its stances, what it does on its feet, how it casts, what it does as it is struck ([README.md](packages/adept/README.md)). |
| `demos/adept/` | The adepts' page, `adept.html`: an arena, what flies in a duel, and the simple mind of the one across. |
| `demos/cameras/` | The camera page, `cameras.html`: a yard, two people in it, and every view and move of the camera system. |
| `demos/create/` | The page where a person is made, `create.html`: the person before the camera, and the interface's pages beside them. |
| `demos/ui/` | The game's interface on a page: the stand-in it asks, the devices in the player's hands, and `scenes.html?scene=ui`, a page for each of its parts, played by hand or by a script. |
| `packages/ui/` | The interface system: the sentences, their layout and what they answer, the letters and strokes, the ink style and the shaders. |
| `packages/camera/` | The camera system: the picture and the camera that takes it, the shots, how they move and change, the player's hand, and what the camera does about walls. |
| `packages/render/` | The render pipeline's entry points, how a page's options are read, the quality tiers and what a player may choose of the picture. |
| `packages/render/fire/` | A campfire baked from a fluid simulation: how its flame and smoke are packed and read. |
| `packages/render/making/` | What things are made of and how a piece of one is made, whatever it is a piece of: materials, forms, ropes, cloth, mats, sewn and woven work, what holds pieces together, what use and weather leave; and a thing one holds, put together of those, with its weight, its grips and its moves (`Item.ts`). |
| `packages/render/ground/`, `packages/render/reef/`, `packages/render/building/`, `packages/render/creature/` | How a ground, a sea floor, a building and an animal are made from numbers. |
| `packages/render/people/` | The people, near enough to count their lashes: the one mesh they share, the bones that move it, and their skin, eyes, hair and what they wear, each person a file of numbers; and one who is being made to somebody's choices, added up from what each choice changes (`Shaping.ts`, `Maker.ts`). |
| `packages/render/coat/` | What grows on a beast: fur strand by strand, scales, fins and feathers, each of them drawn, carried by the bones that `packages/beasts/` moves; and where its feathers burn, the lines that a fire runs along. From afar a thinner mesh and less of the fur, by how large a pixel is on it. |
| `packages/render/clouds/` | The clouds: how they are grown from moist air, the book of grown ones, who is up at a time, and their light, worked out by following it through them: anew for every picture (`Clouds.ts`), or a little in each frame of a sky that goes on (`Live.ts`), which is held against the other. Their page is `demos/scenes/sky/`. |
| `packages/render/heavens/` | The rest of the sky: the weathers, which of them comes after which (`Course.ts`), and the hours, the moon, the stars, the Milky Way, shooting stars and coloured light, lightning, rainbows and halos, and the colour step. `LiveSky.ts` is the one place to ask for all of it, frame by frame: the picture, how bright the sky is any way, the lamps, the clouds' shadow, the stroke that burns. A land may have a sky of its own (`Own.ts`): its air is of another make, so all that the sky does follows. |
| `packages/render/light/` | The light: the sun, the sky, the light things pass on to each other, the gloss and the mist, on what is dry, wet or no larger than a mote, worked out and never set by hour or weather. Its page is `demos/scenes/wood/`. |
| `packages/render/sea/` | The water: the waves of a sea or a pool, one foam for all of it, how it runs up a shore, down a brook and over a fall, and the light on it, in it and through it. Its pages are `demos/scenes/cove/` and `demos/scenes/glade/`. |
| `packages/render/effects/` | What happens and is soon over: dust, smoke, sparks, debris, spells. An effect is a set of numbers: what an event lets go and how it stirs the air, or an energy, the shape that holds it, and how it comes and goes; how that flies, flows, lands, cools and is drawn is one law for all of it. What an energy is made of is an element (`elements/`: metal, wood, water, fire, earth, wind, thunder, ice, poison), each drawn in a way of its own and held by any shape there is. Lit by the new light, and like it on the page `demos/scenes/wood/` alone for now. |
| `packages/render/vegetation/grown/` | How a plant is grown from numbers. |
| `packages/render/detail/` | The detail system: any mesh, however fine, built ahead into levels of small blocks, of which the graphics card picks for each view what a pixel can tell apart; and the WebGPU helpers all passes are made with (`Gpu.ts`). Its page is `demos/scenes/detail/`. |
| `packages/render/upscale/` | The FSR 3 upscaler ([Upscaler.ts](packages/render/upscale/Upscaler.ts)), which brings a picture drawn small to its full size; three.js makes its shaders. |
| `packages/render/util/` | Deterministic noise, work split into small steps, and what the upscaler takes of three.js beyond its public interface (rule 23). |
| `packages/terrain/` | The terrain generator's processes, rocks and recipes, and the list of them by name. |
| `packages/terrain/kernel/` | What works out a recipe in an area. It names no landform, no process and no rock. |
| `packages/sound/` | The sound system: what is heard of all that sounds, and how it is played ([README.md](packages/sound/README.md)). |
| `packages/state/` | The state of a world: the table of facts, its changes, its saves and log, the conversions of old saves, and the way from one world to another ([README.md](packages/state/README.md)). |
| `packages/state/sample/` | Two small worlds of different rules, for the check and as examples. |
| `packages/world/` | The open world: its frame, from the choice of its tiles to the finished picture. |
| `packages/world/plain/` | A small land made in a moment, without a cooked file, for a page that shows one thing: its ground and soils, solids for the light, shapes and lines as guests. |
| `packages/world/land/` | The ground: how a cooked world is laid out, its tiles as they come and go, its rivers' beds and its surfaces. |
| `packages/world/things/` | What grows and lies on the ground: the planting rules, what is drawn whole near the eye and the pictures of trees far away. |
| `packages/world/lawn/`, `packages/world/water/`, `packages/world/air/` | The grass; the sea, the swell at the coast and the rivers, the water round the eye that really moves, and its foam; the sky as the world takes it, the haze, and the sea of clouds that lies in the hollows of the land (`air/Pools.ts`). |
| `packages/world/rain/` | The rain: what it meets, how wet it leaves what is seen, puddles and rings, and the drops that fall and splash. |
| `packages/world/heard/` | What sounds in the land by itself: the wind, leaves, rain, rivers, the surf, thunder, what one treads on, and the birds and crickets that live there. |
| `packages/world/light/`, `packages/world/picture/` | The light round the eye and that of what lies far off, and how a picture is steadied and finished. |
| `packages/world/guests/` | What a page adds to the world's frame: how it casts shade, is drawn, is lit and keeps the sky from what is near it; and as such guests people (`People.ts`), beasts (`Beasts.ts`) and ships that fly (`Movers.ts`). |
| `game/content/plants/`, `game/content/ground/`, `game/content/reef/` | The plants, the grounds and rock faces, and the sea floor, each as the numbers it is made from. |
| `game/content/materials/` | What things are made of: every stone, wood, clay, metal, glass, cloth and paint by its one name. |
| `game/content/buildings/` | How houses of any age are put together: walls, roofs, openings, floors, and the builders that lay a whole skeleton by a list of materials (`Carried.ts`, `Coated.ts`, `Massed.ts`, `Storeyed.ts`). |
| `game/content/buildings/<age>/` | The parts, lists, plans and houses of one age. |
| `game/content/items/` | The things people hold and use: each its pieces, how they are joined, where it is held and what use has left on it. |
| `game/content/beasts/` | How large each beast of legend is, what is its own in how it stands and how it bears itself (`Builds.ts`); the animals of the Shan Hai Jing: how large, where at home, and how many keep together (`Creatures.ts`). |
| `game/content/creatures/` | The animals and the beasts of legend: a card each, and how each kind stands and moves. |
| `game/content/sounds/` | What the game sounds like: the list of its sounds, how they make way for one another, who sings where and when, and when there is music. |
| `game/content/people/` | The people: a card each, the library of faces they are mixed from, and what a player's own person can be made of (`create.json`, `Create.ts`). |
| `packages/beasts/` | How beasts move, live: on legs, on wings and as long bodies; what each does left to itself; the bodies they are told of. |
| `packages/beasts/gaits/` | How living animals carry themselves, as rows of numbers over a stride or a beat. |
| `packages/figure/` | The people as bodies that move by the motion library. |
| `game/interface/` | The game's interface: what it says, when and where, its keys, its settings, its words, and what it asks of a game (`Play.ts`). |
| `game/npc/` | The NPCs' minds: what they ask of a world (`World.ts`), what an NPC perceives (`Perception.ts`) and the kinds a world registers (`kinds.ts`). |
| `game/npc/mind/` | Who is asked what and when, what is said and heard, what is remembered. |
| `game/npc/brain/` | The decision model, the language models, and the server's side that holds their keys. |
| `game/npc/page/`, `game/npc/words/` | The page an NPC reads, and the words it is written in, in each language. |
| `tools/` | Checks, pictures, the making of worlds and the GPU lock ([Tools](docs/reference/tools.md)). |
| `tools/kit/` | What the other tools share: servers, the browser, image work, the GPU lock and jobs. |
| `tools/repo/` | The repository's own checks, the code lint, the code map and the assets. |
| `tools/render/`, `tools/camera/`, `tools/sound/`, `tools/terrain/`, `tools/world/`, `tools/state/`, `tools/creatures/`, `game/tools/` | The tools and checks for each package, and for the game's content and minds. |
| `tools/people/` | How people are made: from a card and a face to the file the render pipeline draws. |
| `tools/motion/` | The library of motion, built from motion-capture takes ([README.md](tools/motion/README.md)). |
| `docs/` | The documentation by kind ([docs/README.md](docs/README.md)). |
| `skills/` | Methods as skills, linked from `.claude/skills/`. |
| `public/` | The assets, git-ignored, filled from the release that `assets.lock.json` pins. |
| `LICENSES/` | Each licence's text, by SPDX id; `REUSE.toml` says which part a file belongs to ([LICENSE](LICENSE)) and [CREDITS.md](CREDITS.md) names the third parties. |

## Rules across the layers

Each rule in one sentence. Its full text, why it holds, what enforces it and the mistake it came
from: [Architecture rules](docs/reference/architecture-rules.md), under the same number. Numbers
1, 2, 6, 8, 9, 18 and 20 to 22 are not in use.

- **3. Outside input is checked once, at the entrance:** every tool call an NPC's model makes is checked
  against its schema before the world hears of it.
- **4. Determinism and path independence:** the world, the weather, the wind and
  every integrated state are functions of the recipe, the seeds, the scene clock, the weather
  and the calls made; a leap clears what is gathered over many pictures, and it comes to rest while the
  eye stands still; what moves on its own may be a stepped simulation, on a fixed step
  from a seeded start, and may run in full only near the camera's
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
- **12. One place assembles; each state has one owner:** only the app layer builds a page across packages,
  the open world alone puts its frame in order, and a state that changes has one writer.
- **13. Only the app layer touches browser globals:** the render pipeline and the other packages are
  given what they need from the browser and never read its globals.
- **14. Outside settings are checked once, at one entrance:** every URL option is declared in one
  table of the app layer, which installs the settings once, before any module reads them; what a player
  may choose of the picture is declared in layers and merged.
- **15. A leap is announced once, and whatever depends on it follows:** what the last picture does not
  predict reaches everything that keeps something from picture to picture through one call.
- **16. Surfaces say what they are; light is worked out in one place:** whatever is drawn hands over the
  same of each pixel, and nothing that lights it asks what it was; no surface is tuned to make up for
  the light, and no number of the light is set by hour or weather.
- **17. One convention for distance, light, exposure and time:** metres with y up, one scene-linear
  unit of light, exposure in stops and the scene clock's seconds.
- **19. A source file stays under 1500 lines:** a file over the limit is split by what its parts
  are.
- **23. three.js internals are used in one place:** every use of three.js beyond its public
  interface is in `packages/render/util/ThreeDevice.ts`, and checked.
- **24. What lasts is a fact:** what a game cannot work out again is a fact in the state of its world,
  changed by a change with a reason, and a fact that comes to mean something else gets a new name.
