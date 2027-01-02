# URL options

The options in the pages' addresses, by page, with what a tool finds on each page. The open world's
page reads options of its own, which the header of `demos/open/Boot.ts` and its walker
(`demos/open/Walker.ts`) name. For the tools that load the pages, see [Tools](tools.md).

Contents:

- [The parts' pages](#the-parts-pages)
- [The pages on the small land](#the-pages-on-the-small-land)
- [The motion preview](#the-motion-preview)
- [The camera page](#the-camera-page)
- [The page where a person is made](#the-page-where-a-person-is-made)
- [Every option](#every-option): the generated table of every option

An option a page does not know, or a value outside its range, is reported on the console
(`packages/render/Settings.ts`).

## The parts' pages

`scenes.html` shows one part of the render pipeline, or the interface, by itself (`demos/scenes/`,
`demos/ui/`).

- `scene` names the part. A page without it, or with a name no part has, shows a message that lists
  them.
  - `detail`: the detail system's own page (`packages/render/detail/`). It draws built things and
    reads them from the file server that `place` gives the address of. A tool asks it for pictures through `window.__DETAIL__.shoot( job )`.
  - `wood`: a small wood in the light system's light (`packages/render/light/`). `place` is the address of
    the file server it reads the wood from and sends its pictures back to; the wood itself is not in
    the repository. The page waits for a tool to ask for pictures through
    `window.__WOOD__.shoot( job )` (`demos/scenes/wood/WoodPage.ts`).
  - `cove`: the water (`packages/render/sea/`): the open sea in every weather and at every
    hour, and the shores it breaks on. It reads its skies and stones from `place`, as `wood` does,
    and waits for `window.__COVE__.shoot( job )` (`demos/scenes/cove/CovePage.ts`).
  - `glade`: the same water inland, a pool, brooks and falls in a wood. It
    waits for `window.__GLADE__.shoot( job )` (`demos/scenes/glade/GladePage.ts`).
  - `sky`: the sky (`packages/render/clouds/`, `packages/render/heavens/`) over a plain sea. `place`
    is the address of the file server it reads the grown clouds from and sends its pictures back to;
    the grown clouds themselves are not in the repository. The page waits for a tool to ask for
    pictures through `window.__SKY__.shoot( job )` (`demos/scenes/sky/SkyPage.ts`). With `live` it
    shows the sky as it goes on (`packages/render/heavens/LiveSky.ts`): a drag turns the camera, the
    wheel brings things nearer, the space bar stops the time. `seed`, `hour`, `pace` (seconds of the
    clouds' own in one of the scene's), `takes` (s that a weather takes to come over) and `weathers`,
    each from which second on (`fair;12:storm`), say which sky; `wide` and `high` (px), `way`, `up`
    and `fov` (degrees) how it is seen; `timed` tells how long the graphics card works at each pass.
  - `ui`: the game's interface (`game/interface/`) over pictures. `place` names where it begins: `walk`, `gather`, `fight`, `bag`, `map`,
    `settings`, `talk`, `trade` or `build` (`demos/ui/scenes.ts`). Mouse, keys and a pad work. The
    pictures are not in the repository; without them a plain sky lies there. A tool films a scene
    through `window.__UI__.film( n )` on a page opened with `#film` (`demos/ui/UiPage.ts`). Over the
    open world it is `world.html?ui`.

## The pages on the small land

`motions.html`, `cameras.html`, `adept.html`, `create.html` and `beasts.html` stand in the open world's own frame (`packages/world/`) on a small land made
as the page opens (`packages/world/plain/`), without a file of the cooked world; `world.html?world=plain` is that land
by itself. They share their start (`demos/stage/`) and take `hour`, `weather`, `dpr`, `t` and `paused`. The sky has its
grown clouds where these were cooked (`artifacts/world/sky/`), and is clear in every weather where not.
`window.__PONLAI__` holds the `world`, the `look`, the `loop` (`stop()`, `step( { frames, dt, clock } )`) and the page's own
handle; `window.__THREE_GAME_DIAGNOSTICS__` tells `frame` and `settled`. `tools/world/verify-pages.mjs` checks that
they come up.

## What happens in the open world

`world.html?happens=campfire` lets an effect happen a few steps before the eye: a kind by its name
(`packages/render/effects/kinds.ts`), or an element on a shape as `ice@ball` (`trials.ts` there). As JSON, one or
a list, it may also say where, when, how large and more (`packages/world/guests/Happens.ts` `Wanted`):
`world.html?happens={"kind":"campfire","at":[-4012,4390]}`. The key F lets the next of a short list happen before one who walks.

`world.html?flies=flyingShip-1,-4070,4350,220,80,2` lets a ship go round a place: which thing it is, the place's x and z, how high
above 0 it flies and how wide its ring is, metres, and how many times as large as it was made it is (`packages/world/guests/Movers.ts`).

## The liquids of the open world

What a world's waters are is told by its recipe (`liquids`), and what each liquid is like by `packages/world/water/Liquids.ts`.
`world.html?world=pools&land=lava,milk` is a small land with a row of pools, each of one of the named liquids, up to five of
them: standing, running and falling (`demos/open/Pools.ts`). `world.html?world=<name>&sea=stars&land=lava` makes all the seas
of a cooked world the first, and all that stands and runs on its land the second.

## A world that is being shaped

`world.html?world=<name>&watch` begins again, where the eye is, each time `tools/world/shape.mjs` has cooked a change into that
world.

## The hours and the weather of the open world

In `world.html` a day takes forty minutes and one weather follows another by the seed (`packages/render/heavens/Course.ts`);
the line at the foot tells which it is. `hour` is where it begins, `hours` how many go by in a second (`hours` at 0 holds the
sun), and `weather` holds that one weather. The key C changes it by hand.

## What is heard in the open world

`world.html` sounds after the first key or click, for a browser lets no page sound before. `world.html?sound` shows what is heard
over the picture (`demos/open/Meter.ts`): who sounds, from where and how loudly, what the ear is used to, and the volumes;
`world.html?sound=off` leaves all of it out. The keys: G begins a fight to listen to and ends it, V lets somebody call out from
behind, N shows the panel, M silences everything. With `ui` the volumes are those of the game's settings, and the keys are the game's.

The recordings are `public/sounds/<name>-<number>.wav`, the names and how many of each in `game/content/sounds/sounds.ts`. They
are not in the repository; what has none is silent, and the panel names it.

## Twice as many pictures

`world.html?between` shows one more picture between every two that are drawn (`packages/world/picture/Between.ts`): what moves
goes twice as smoothly, and is seen half a picture later. `tools/world/look.mjs` tells how good these pictures are
(`halves`) and how evenly they come on the screen (`paces`).

## Beasts in the open world

`world.html?beasts` lets all the beasts live round the place where the eye first stands, `world.html?beasts=phoenix,baihu` some
(`demos/open/Wild.ts`); `x` and `z` say where that is. Each goes about by itself, round trees, stones and water, and those that
fly over the crowns. `world.html?beasts=animals` has the animals of the Shan Hai Jing instead, in their herds, flocks and shoals, each
kind where such land lies as it is at home in (`game/content/beasts/Creatures.ts`): in a wood, on grass, on a slope, at the shore, over the sea
or in it.

A world with a `haunts.json` (`game/tools/world/sites.mjs`) needs no option: those of its beasts live that are near enough to be seen, each kind at its own haunt, and
`world.html?beasts=off` has none.

## The motion preview

`motions.html` is the motion preview: a figure on level ground, moving in one of the motion library's
ways, for looking at it up close (`demos/motions/`).

- `motion` names the way of moving (`ways` in `tools/motion/library.json`; the default is `free`, on
  the feet with the hands empty). The figure stands, walks a few steps to a place and moves there
  as asked, walks off round a corner and stands: how it goes into the movement and out of it shows
  too. A way of travelling is walked all the way. A time past the end wraps round, so the page plays
  in a loop. The ways nothing asks for yet are here too, from each sex's further set.
- `motion=two <act>` shows what two do together, one of the library's acts (`acts` in
  `tools/motion/library.json`), as `motion=two greet`: the figure and one of the other sex stand some
  steps apart, come to each other, do it and stand again; two who walk go round two corners. What is
  thrown or handed over is drawn as a ball.
- `motionThing` names a thing of a general set (`demos/motions/things.ts`: a nut to a crate) for the
  figure to take up, carry and put down, held as its shape, size and weight say. Of the ways made on
  the spot it shows those that one hand may keep something in (`keeps` in the library's list), as
  `motion=mouth&motionThing=cup`. A way that holds something is shown with a box or a log without it.
- `motionWalking` has the figure walk on as it moves so, over its hips alone:
  `motion=spell&motionWalking`. An act is done again a little after it is over.
- `motionHands` gives its empty hands a shape of `packages/motion/Shapes.ts` whatever its arms do: one
  for both, or the left one's and the right one's, as `motionHands=flat,sword`. Without it they are as
  the captured ones are where fingers were captured, and else at rest.
- `motionWho` names who moves, by their file (`public/people/`): each sex has a library of its own,
  and a child or an old body moves by it in its own measures. `motionWith` names who does with them
  what two do together. The files are in no release yet: whoever has none sees plain grey bodies that move the
  same way, here and on the camera page.
- `t` is the motion's time (s), and `paused` holds the page there: `?paused&motion=sit&t=4.2` is a
  still at 4.2 s (frame 126).
- `motionView` sets the side the camera looks from: `front`, `side` (the figure's left),
  `top` or `three-quarter` (the default). The camera follows the figure and orbits with the mouse.
- `joints` shows the skeleton's joints and bones over the figure.

The page shows the way's name, the time and the frame (30 a second) in its top-left corner, and the
timeline at its bottom, where a click seeks. Its panel chooses the way
and the thing held, plays or pauses it, steps a frame back or forward, and sets the speed from 0.1
to 1, the camera's side, the joints, the walking speed (of a grown one with empty hands: age and
what is carried slow it), which body it is (each goes through a way's captures in its
own order) and how long it stays at what it does. The keys: space plays or pauses, the left and
right arrows step a frame. While the page is paused, the motion stays at its time.
`__PONLAI__.motionPage` holds `state`, `show( motion, time )` and `setView( side )`.
`tools/motion/motion-sheet.mjs` lays a stretch of it out frame by frame as one contact sheet.

## The beasts' page

`beasts.html` shows the beasts of legend as they live, in a field that is level in the middle and hilly round
it (`demos/beasts/`, `packages/beasts/`), first bare and then with what grows on them (`packages/render/coat/`). Each goes about by itself; the camera
follows one, which can be steered: the keys are written on the page. The birds land now and then, stand and
rise again, and one that is steered lands where the ground is clicked. Nothing is played back, so `t` is
no place in a recording: it is how long they have lived when the page opens, and with `paused` the same
address shows the same moment. It stands on the small land, takes what the pages there take, and its own:

- `beast` names the one the camera follows (`BEASTS` in `demos/beasts/Herd.ts`; the default is `baihu`; `qilin-jade` is the qilin in another colour), or an animal of
  `game/content/beasts/Creatures.ts`, which is there without the others. Several names with commas between them put those there and
  nobody else, one of each; the camera follows the first.
- `beastMany` says how many of that animal are there; as many as go together, if it is not given.
- `beastGoes` sends that one straight on, seen from its side, for looking at a gait: `walk`, `trot` or
  `run`; for one that flies, slowly, at its ease or fast. The others are not there then.
- `beastFights` has the first two of several named by `beast` stand off from each other and fight by
  themselves with their spells (`demos/beasts/Bout.ts`); the camera looks between them.
- `beastBeside` puts a person beside it, for nothing else in the field tells how large it is.

Their files (`public/beasts/<name>`: `.beast` the body, `.coat` its fur, `.laid` its scales, `.plume` its feathers) are
not in the assets release yet. One of another colour has its own `.coat` and `.laid`, `<name>-<colour>`, on the same body. A body, its scales and its feathers hold thinner meshes of themselves for afar, each with how far it strays
from the whole one (`packages/render/detail/Levels.ts`); of the fur only as much is loaded as the picture draws (`packages/render/coat/Grown.ts`). Without the bodies the page stops with a message that says so; what else is missing is
left out.

## The camera page

`cameras.html` is the camera page: two people in a yard with everything a camera has trouble with (a
rock with a tunnel, a house, a narrow lane, posts, steps, a grove), for trying the camera system
(`packages/camera/`) by hand (`demos/cameras/`). Its buttons, or the number keys, pass from one view to
the next and show a film's moves over them; the line above the buttons says how the view that is on is
worked, and the panel's sliders set the numbers of its shot. What is not sharp to a shot's lens is blurred
(`packages/world/guests/Lens.ts`). For a still, `paused` holds the page, and:

- `shot` holds one shot, by its name in `packages/camera/shots.ts` (`tactical`, `shoulder`, `eyes`,
  `overShoulder`, `closeUp`, `vertigo` and the others), `t` seconds after it began.
- `shotAt` is where the person stands whom it is on, and the way they face: `x,z,degrees`. The other
  stands before them, at a talk's distance.

`__PONLAI__.cameraPage` holds the `camera`, the `hand`, the page's `shots`, `choose( name )` and
`still( name, [ x, z, degrees ], seconds )`.

## The adepts' page

`adept.html` is where the adepts' motion (`packages/adept/`) is tried by hand (`demos/adept/`): one adept
is steered, another fights back in the air or with a sword on the ground, or walks about and greets once he is told not to fight, over an arena of
hills and stone pillars. The keys are written on the page: Shift is a way out, and a run for as long as it is held; only Space
takes off. The one he fights is kept in the picture, and Tab lets go of them. The panel says whether one is the man or the woman, whether the other one fights, fences or stands about,
whether the two are seen from before, how the hands rest, how fast the mouse turns the view and how slowly time goes. What flies is drawn as plain shapes: the page is about the bodies. Its own options:

- `who` names the man, and after a comma the woman, by their files in `public/people/`: `p10,p03`.
- `adeptPlays` says who moves the nearer one: `hand`, the keys, or `duel`, a mind as the other one's.
  Nothing is played back, so `t` is how long they have been at it when the page opens, and with `paused`
  the same address shows the same moment.

`__PONLAI__.adeptPage` holds the `duel`, the `camera`, the `hand`, the panel's `state`, `press( code )` and
`release( code )` for the keys (a button's code is `Mouse0` or `Mouse2`) and `begin()`.
`tools/camera/film.mjs --handle adeptPage` films it.

## The page where a person is made

`create.html` is where a person is made (`demos/create/`): they stand in the light of an afternoon, and the
pages beside them (`game/interface/create.ts`) set the face, its parts, the body, the skin, the hair and the
clothes. A drag beside the page turns them, the wheel goes from their face to all of them, Q and E turn
the pages. The files it reads are made by `tools/people/creator.py` and are in no release yet. The browser keeps
the last person made. Its own options:

- `person` begins with the person of a code, as the page hands it on.
- `making` is the page that lies open: `face`, `features`, `body`, `skin`, `hair` or `clothes`.
- `round` and `afar` are where the person is seen from: degrees round them, and 0 (their face) to 1 (all of
  them).

`__PONLAI__.making` holds the `bench` (the look and what changes it), the `maker` (what draws it), the
`portrait` (how they are looked at) and the `cover` (the interface).

## Every option

The app reads its options through one entry point, `packages/render/Settings.ts`. Each layer
declares its own options there or beside its code, each with what it takes and its default: the render
pipeline in `packages/render/Settings.ts`, and the app in `demos/AppSettings.ts`, which merges the two.
A project that uses the render pipeline alone reads only the render pipeline's options. The
table's Owner column is the layer whose table declares the option. The entry point parses the
address once. It warns in the console, as `[settings] ?name=value: why`, about each option that no
layer declared and each value outside what its reader distinguishes; the app then goes on as it
would without the warning. This table is written from the declarations
(`node tools/repo/verify-settings.mjs --write`; `npm run check` runs it without `--write` to keep
the two equal).

<!-- every-option:start (written by tools/repo/verify-settings.mjs --write) -->

| Option | Takes | Without it | What it sets |
| --- | --- | --- | --- |
| `paused` | named (its value unread) | running | holds the page still, for a capture |
| `t` | a number from 0 | 0 | the time that is shown (s) |
| `hour` | a number | the page's own | the hour of the day |
| `weather` | `clear`, `fair`, `cloudy`, `mist`, `overcast`, `rain`, `storm` | clear | the weather; clear without the grown clouds |
| `dpr` | a number from 0 | the display's ratio | the finished picture's pixels to each of the page's |
| `scene` | `detail`, `wood`, `cove`, `glade`, `sky`, `ui` | none | the part `scenes.html` shows |
| `place` | text | none | the address the `detail`, `wood`, `cove`, `glade` and `sky` scenes read what they draw from and send their pictures to; for `ui`, the interface it shows, as `town` |
| `motion` | text | free | the way of moving `motions.html` shows, one of the motion library's (`tools/motion/library.json`) |
| `motionThing` | text |  | the thing the figure holds on `motions.html`, one of `demos/motions/things.ts` (none: what the way of moving is shown with) |
| `motionWalking` | named (its value unread) | off | the figure on `motions.html` walks on as it moves as asked, over its hips alone |
| `motionHands` | a comma list | as captured | the shape of its hands while they are empty, or the left one's and the right one's, of `packages/motion/Shapes.ts` |
| `motionWho` | text | p10 | who moves on `motions.html`, by the name of their file |
| `motionWith` | text | p03, or p10 beside a woman | who does with them there what two do together |
| `motionView` | `front`, `side`, `top`, `three-quarter` | three-quarter | the side `motions.html` looks at the figure from |
| `joints` | named (its value unread) | off | shows the figure's joints on `motions.html` |
| `beast` | text | baihu | the beast `beasts.html` follows, or those that are there alone, with commas |
| `beastGoes` | `walk`, `trot`, `run` | none | how the followed beast goes straight on, instead of going about by itself |
| `beastMany` | a number | as many as go together | how many there are of an animal that goes in herds |
| `beastFights` | named (its value unread) | off | has the first two of those that `beast` names fight each other by themselves |
| `beastBeside` | text | none | who stands beside the followed beast, to see how large it is: a person by the name of their file |
| `shot` | text | none | the shot `cameras.html` holds, by its name in packages/camera/shots.ts, `t` seconds after it began |
| `shotAt` | text | 0,2,0 | where the person stands whom that shot is on: x and z (m) and the way they face (degrees) |
| `person` | text | the last one made | the person `create.html` begins with, by the code it hands on |
| `making` | `face`, `features`, `body`, `skin`, `hair`, `clothes` | face | the page of `create.html` that lies open |
| `round` | a number, -180 to 180 | the page's own | from where `create.html` looks at the person, round from straight ahead toward their left (degrees) |
| `afar` | a number, 0 to 1 | the page's own | how much of the person `create.html` shows: 0 their face, 1 all of them |
| `adeptPlays` | `hand`, `duel` | hand | who moves the nearer adept on `adept.html`: the hand at the keys, or a mind as the other one's |

<!-- every-option:end -->
