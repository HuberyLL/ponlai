# Architecture rules

The rules that apply across the layers, in full. [ARCHITECTURE.md](../../ARCHITECTURE.md) states
each rule in one sentence under the same number; this page gives the rule, why it holds, what
enforces it and the mistake it came from. Where a module owns the detail, the rule links to the
module's header comment instead of repeating it. Numbers are never reused: 1, 2, 6, 8, 9, 18,
20, 21 and 22 are not in use.

Contents:

- [Rule 3: Outside input is checked once, at the
  entrance](#rule-3-outside-input-is-checked-once-at-the-entrance)
- [Rule 4: Determinism and path independence](#rule-4-determinism-and-path-independence)
- [Rule 5: Generic generation](#rule-5-generic-generation)
- [Rule 7: Content is registered definitions; the core names
  none](#rule-7-content-is-registered-definitions-the-core-names-none)
- [Rule 10: Four layers, one direction](#rule-10-four-layers-one-direction)
- [Rule 11: A package is imported through its entry
  points](#rule-11-a-package-is-imported-through-its-entry-points)
- [Rule 12: One place assembles; each state has one
  owner](#rule-12-one-place-assembles-each-state-has-one-owner)
- [Rule 13: Only the app layer touches browser
  globals](#rule-13-only-the-app-layer-touches-browser-globals)
- [Rule 14: Outside settings are checked once, at one
  entrance](#rule-14-outside-settings-are-checked-once-at-one-entrance)
- [Rule 15: A leap is announced once, and whatever depends on it
  follows](#rule-15-a-leap-is-announced-once-and-whatever-depends-on-it-follows)
- [Rule 16: Surfaces say what they are; light is worked out in one
  place](#rule-16-surfaces-say-what-they-are-light-is-worked-out-in-one-place)
- [Rule 17: One convention for distance, light, exposure and
  time](#rule-17-one-convention-for-distance-light-exposure-and-time)
- [Rule 19: A source file stays under 1500 lines](#rule-19-a-source-file-stays-under-1500-lines)
- [Rule 23: three.js internals are used in one
  place](#rule-23-threejs-internals-are-used-in-one-place)
- [Rule 24: What lasts is a fact](#rule-24-what-lasts-is-a-fact)

## Rule 3: Outside input is checked once, at the entrance

Each tool an NPC's model can call has a schema for its arguments, checked before anything acts on
them: [schema.ts](../../game/npc/mind/schema.ts) and
[Tool.ts](../../game/npc/mind/Tool.ts). What the world is asked to do is then taken as given, and
the world refuses with a reason what it cannot do now.

**Why:** one check keeps the rest short and the refusals uniform.

**Enforced by:** [verify-npc.mjs](../../game/tools/npc/verify-npc.mjs) and review.

**Came from:** rules that each defended against bad data did it differently and missed cases: a
count that was not a number fell back to 1, and a key named `__proto__` broke a copy.

## Rule 4: Determinism and path independence

The world, the weather, the wind and every state integrated over time (the wind's travel, the
fog's time) are functions of the recipe, the seeds, the scene clock, the weather and the calls made. They never depend on the path taken, the thread count or the
frame rate.

A picture may be gathered over many (the upscaler, the light that goes from one thing to another round
the eye, the eye's own adaptation), on two conditions: a leap clears what was gathered (rule 15), and
while the eye and the world stand still it comes to rest. Its per-frame update reads the scene clock's
step, never the wall clock, so a film stepped picture by picture is reproducible. Two pictures are
compared for visible differences: the leaves and the water of two runs of one build are never quite in
step, and a change need not keep identical pixels.

What moves on its own in the scene (an animal that steers, avoids and reacts, a body under physics)
may be a stepped simulation instead of a function of the scene clock. Its state is integrated, and
it keeps the rule this way:

- It advances by a fixed step, a whole number of steps for the scene time that has passed, never by
  the frame's length, so the frame rate does not change where it is.
- Its start is a function of the land, the seeds and the scene it starts in.
- The same start and the same number of steps give the same state on every run: no wall clock, no
  thread count, no order taken from an unordered collection.
- A paused page takes no step.
- It may run in full only near the camera's view and move what lies out of it by a cheaper rule. The camera is then one of
  its inputs, and where an unseen part ends up depends on where the camera looked; headless, with no
  camera, every part runs in full.

A stepped simulation gives up one thing: a clock set to an hour no longer draws what a clock run to
that hour draws, because its state depends on how long it has run since its start. So it is for
what no viewer can check against the hour (where an animal is, how a body came to rest), and what
the clock or the weather defines (the sun, the tide, the wind's field, growth, a day's rhythm such
as which animals are out) stays a function of them, read by the simulation as its input.

**Why:** a save or a replay must play on as the original would have, and captures from before and
after a change are comparable only when nothing else moved between them.

**Enforced by:** the code lint's `ponlai/scene-clock`, which refuses the wall clock in code that changes
the scene, and the checks that play the simulations ([tools.md](tools.md)).

**Came from:** a cliff wall's exposure kept state across calls.

## Rule 5: Generic generation

A land is worked out from its recipe and seeds. So everything placed on it derives from the land and
from noise fields with fixed seeds: hashes of position, or random streams seeded per world-anchored
cell, never one running stream across many items. Nothing comes from coordinates placed by hand, and
counts follow the measured length or area. Everything fitted to the land follows the same rule: the
views, the camera's ways, the shore. Generation stays deterministic whatever the thread count (rule 4).

**Why:** the land a recipe leaves is never the one anyone tuned by hand.

**Enforced by:** review.

**Came from:** a shore's stones came from one running random stream along the coast, so that one stone
more moved all after it.

## Rule 7: Content is registered definitions; the core names none

A need, an item, a building, what a thing yields and an activity an NPC can choose are each one
definition, which the world registers once ([kinds.ts](../../game/npc/kinds.ts)), with words for
it in each language. The minds read the definitions by id or in the order registered, and never name
one.

**Why:** the minds serve any game's world, and a game's content grows without a change to them.

**Enforced by:** [verify-npc.mjs](../../game/tools/npc/verify-npc.mjs), which plays on kinds registered as
an example ([sample.ts](../../game/npc/sample.ts)).

**Came from:** with content written into the core, each new resource touched the tick, what a
character perceived, the rules of its bag and the interface.

## Rule 10: Four layers, one direction

The code has four layers. The lowest holds the render pipeline
([packages/render/](../../packages/render/)), the motion library
([packages/motion/](../../packages/motion/)), how beasts move
([packages/beasts/](../../packages/beasts/)), the camera system
([packages/camera/](../../packages/camera/)), the sound system
([packages/sound/](../../packages/sound/)), the interface system
([packages/ui/](../../packages/ui/)), the terrain generator
([packages/terrain/](../../packages/terrain/)) and the state of a world
([packages/state/](../../packages/state/)). Above it stand how adepts
move ([packages/adept/](../../packages/adept/)), the figures
([packages/figure/](../../packages/figure/)) and the open world
([packages/world/](../../packages/world/)); above those the game's content
([game/content/](../../game/content/)), its NPCs' minds ([game/npc/](../../game/npc/)) and its
interface ([game/interface/](../../game/interface/)); on top the app layer ([demos/](../../demos/)). A
file's folder is its layer. A layer imports only from its own layer and the layers below it, and the packages of one
layer do not import each other. Where a lower layer
needs something an upper one has (a thing of a page's own in the open world's frame), the lower layer declares the interface and the upper one
fills it when the app assembles the layers.

The rule also holds where no import shows the dependency: a lower layer never tells an upper
layer's objects apart by a name.
What a headless entry point loads is free of three.js, whichever layer it is in. The
tools and the checks are white-box: they may import any layer.

The render pipeline's names hold no proper name of a place it draws: what it shares with a scene is
named for what it is.

**Why:** the render pipeline is meant to be usable without what this repository draws with it, and a
part's page builds that part alone. A render pipeline that imports its content cannot be built, read or checked
without it, and every change to the content then risks the frame.

**Enforced by:** [verify-layers.mjs](../../tools/repo/verify-layers.mjs). It reads every import
(static, type-only, re-export, dynamic, a worker's URL). It fails on an import that points upward
or to the package beside, and on a package import within the reach of a headless entry point.

**Came from:** none on record.

## Rule 11: A package is imported through its entry points

Each package offers entry points, files that hold only re-exports
([tools/repo/layers.json](../../tools/repo/layers.json), `entryPoints`, lists them all): a main one
(`index.ts`), and, where another package or Node.js needs its plain part, a headless one free of
three.js ([render/data.ts](../../packages/render/data.ts),
[ui/sentences.ts](../../packages/ui/sentences.ts)). The terrain generator, the state of a world and the
NPCs' minds are not on the list, since only tools use them yet.

The render pipeline has more. The setup entry point
([render/setup.ts](../../packages/render/setup.ts)) holds what a page needs before the rest loads: the
settings, the quality tiers and the graphics choices. The others hold a
part that stands on its own: what the numbers of a grown plant, a ground, a sea floor, the pieces
any thing is made of, a building and an animal are read by ([render/plants.ts](../../packages/render/plants.ts),
[render/ground.ts](../../packages/render/ground.ts), [render/reef.ts](../../packages/render/reef.ts),
[render/making.ts](../../packages/render/making.ts),
[render/building.ts](../../packages/render/building.ts),
[render/creatures.ts](../../packages/render/creatures.ts)); and the detail system, the light, the
effects, the water and the sky (`detail/`, `light/`, `effects/`, `sea/`, `clouds/`, `heavens/`,
each its `index.ts`).
Each entry point exports only the names another
package takes, and each name comes from one entry point.
Another package, or the app layer, imports a package only through them. The modules the app loads
on demand (the upscaler, which brings three.js) are lazy entry points, imported dynamically, so
they stay in chunks of their own.

An entry point loads its whole package, so a module does nothing as it loads but declare and
register: no `await` and no read of browser globals. What is made for one GPU
device is held by an object made for it, never at module level.

**Why:** what a package offers is a list that can be read and reviewed, and a change inside a
package cannot break another.

**Enforced by:** [verify-layers.mjs](../../tools/repo/verify-layers.mjs) for the imports and the
lazy entry points ([tools/repo/layers.json](../../tools/repo/layers.json));
[verify-entry-points.mjs](../../tools/repo/verify-entry-points.mjs) for what a module does as it
loads, and it loads the headless and setup entry points in Node.js.

**Came from:** a module that did work as it loaded made the order of the imports part of the
program.

## Rule 12: One place assembles; each state has one owner

Only the app layer builds a page across packages: it makes the parts and hands each what it needs. The
open world's frame is put in order in one place, [World.ts](../../packages/world/World.ts), whose
header gives the order. A part reaches another through what it was given. A state that changes has one
owner, the only code that writes it; the others read it or call the owner's operation.

**Why:** a page must be able to build one part alone, which it cannot while parts find each other
through module-level objects; and two writers of one value hide a dependency that breaks under the next
change.

**Enforced by:** [verify-layers.mjs](../../tools/repo/verify-layers.mjs) fails on a module-level object
that another file writes. It sees an assignment rooted at the imported object, not a method that
mutates it.

**Came from:** parts that found each other through module-level objects kept a page from building the
render pipeline alone.

## Rule 13: Only the app layer touches browser globals

The packages never reach the URL, the storage, the document
or the window through browser globals. They are given what they need from the browser: the canvas
and the elements they draw into, the settings (rule 14), the storage's values, and the URL that
assets load from. A module that is handed an element reaches that element's document and window
through it, for input, focus and visibility (the frame-rate readout, the interface's keys).

A few needs have one module each, and no other file may use them:

- the asset fetches ([FetchAsset.ts](../../packages/render/FetchAsset.ts));
- the questions to the models, a page's to its own server
  ([Remote.ts](../../game/npc/brain/Remote.ts)) and that server's to the models
  ([Server.ts](../../game/npc/brain/Server.ts));
- the parsing of the URL's query ([Settings.ts](../../packages/render/Settings.ts));
- starting the workers, in the module that names each worker's script, because the build bundles a
  worker only from a literal URL beside it: the clouds' in
  [ReadBook.ts](../../packages/render/clouds/ReadBook.ts) and the sky's in
  [Slicer.ts](../../packages/render/heavens/Slicer.ts).

Decoding an image through an off-screen canvas (`createImageBitmap`, `OffscreenCanvas`) does not
count as a browser global, because a worker has it too. A constant the build provides (whether this
is a development build, the URL assets are served from) does not count either, and may be read
anywhere except in what a headless entry point loads.

**Why:** the same code runs in a worker, in Node.js under the tools and on another page, and none of
them has this page. A module that reads the URL decides its behaviour where nobody can pass it
another.

**Enforced by:** [verify-layers.mjs](../../tools/repo/verify-layers.mjs) fails on a browser global
outside the files listed for it (`PAGE_NEEDS`, each with the names it may use). It does not see browser globals reached through an element's
document or window, through `globalThis`, or by a name off its list (`PAGE`). One such route is in
use: the figures ask for idle time through `globalThis.requestIdleCallback` (their ages).

**Came from:** none on record.

## Rule 14: Outside settings are checked once, at one entrance

This is rule 3 for a page's address. Each URL option is declared once, with a name, a type, a range and a
default, in the pages' table ([AppSettings.ts](../../demos/AppSettings.ts)). The entry module parses the
URL against it and installs the settings before any module that reads them loads; no other module
parses an option of the table. The installed settings never change while a page is loaded. How they are
read, and what happens where nothing installed them:
[Settings.ts](../../packages/render/Settings.ts), its header. The open world's page has options of its
own, which it reads itself (`demos/open/`).

What a player may choose of the picture is declared in layers: a layer's row of settings per quality
tier and its menu options ([GraphicsOptions.ts](../../packages/render/GraphicsOptions.ts);
[Picture.ts](../../packages/render/Picture.ts) is the one layer there is). `createGraphics` merges them
and throws on a field or option that two declare.

**Why:** one entrance reports a mistyped option, and the docs' list of the options is generated from
the table instead of being kept by hand.

**Enforced by:** [verify-layers.mjs](../../tools/repo/verify-layers.mjs) fails on a read of the URL
outside the entrance. [verify-settings.mjs](../../tools/repo/verify-settings.mjs) fails when
[url-options.md](url-options.md) and the table differ, and on an option that no file reads. It sees an
option read by its name, not one read through a helper that takes the name as an argument.
[verify-graphics-options.mjs](../../tools/render/verify-graphics-options.mjs) fails when two layers of
the graphics choices share a name, and on an option or a tier's row that does not fit the merged table.

**Came from:** fifteen modules each read the URL their own way, a mistyped option was silently
ignored, and the list of options in the docs was kept by hand.

## Rule 15: A leap is announced once, and whatever depends on it follows

The eye leaps, or the hour, the weather or the scene does: the last picture then says nothing about
this one. Whoever makes it leap says so once (`OpenWorld.jump`,
[World.ts](../../packages/world/World.ts)), and the world clears everything it gathers over many
pictures, in one place. A part that keeps something from picture to picture has a `jump` of its own,
which is called there.

**Why:** when whoever leaps names each dependent, every new one means a change to all who leap, and a
forgotten one shows only later, as a trail.

**Enforced by:** review.

**Came from:** a history that outlived a scene change.

## Rule 16: Surfaces say what they are; light is worked out in one place

Whatever is drawn says of each of its pixels what the surface is (its colour, its roughness, which way
it faces, how much light comes through, how wet it is), in one form that is the same for the ground, a
leaf, a house and a guest of the page. The light is laid on that afterwards, and nothing in it asks what
the pixel was. No surface is tuned to make up for the light. The light, the haze and the exposure
follow from the sky, which follows from the hour and the weather: none of their numbers is set by hour
or weather.

**Why:** a surface tuned to make up for the light breaks when the light changes, and a light set by hand
for each hour is right at none between them.

**Enforced by:** review. A new surface takes its values as
[Material values](../../skills/fitting-a-look-to-reference-images/SKILL.md#material-values) says.

**Came from:** none on record.

## Rule 17: One convention for distance, light, exposure and time

- Distance is in metres, y up, and the sea's rest level is the water level every module reads.
  Angles are radians in code and degrees where a person types them.
- Light is scene-linear, in the Rec. 709 primaries, on one scale for the sun, the sky, the lamps and what
  they light, so that they keep their true ratios.
- Albedo is the linear diffuse reflectance of the real material, within the real range.
- Exposure is in stops: EV is log2 of the factor that brings the scene's light to the exposed picture.
- Time is the scene clock's, in seconds. The hour of the day is derived from it by one function,
  and a per-frame update reads the clock's step, never the wall clock.

**Why:** otherwise only the person who wrote a value knows its unit.

**Enforced by:** the code lint's `ponlai/scene-clock` refuses the wall clock in code
that changes the scene; review for the rest.

**Came from:** each of these was once two conventions that met in a factor nobody could name.

## Rule 19: A source file stays under 1500 lines

A file that passes the limit is split by what its parts are (the kernels of one effect, the passes of one stage), never by halving.

**Why:** no reader, human or model, can hold a longer file whole.

**Enforced by:** judgement. The limit is a sign that a file holds several things, not a gate.

**Came from:** files had grown past 2000 lines, each holding three or four things that changed for
different reasons.

## Rule 23: three.js internals are used in one place

The upscaler runs on three.js's renderer over the GPU device the world draws with, and needs two things of
it that are not three's public interface: that device, and the GPU texture three made for one of its own.
Both are taken in one file ([ThreeDevice.ts](../../packages/render/util/ThreeDevice.ts)), and the rest
of the code calls it. three.js is pinned to one exact version in [package.json](../../package.json); an
upgrade follows [Upgrade three.js](gpu-behaviour.md#upgrade-threejs).

**Why:** what is not public changes without notice, so an upgrade must find every use at once.

**Enforced by:** [verify-three-internals.mjs](../../tools/repo/verify-three-internals.mjs) checks the pin,
that the installed three still holds what the file reads, and that no other file reads it.

**Came from:** none on record.

## Rule 24: What lasts is a fact

What a game cannot work out again is a fact in the state of its world
([packages/state/](../../packages/state/README.md)), and no system saves anything of its own. A fact
changes only through a change of the world, which is made wholly or not at all and has a reason. What
somebody is doing, and what is waited for, are facts too, never a timer, a promise or a reference. What
can be worked out from facts is derived and may be dropped at any time.

A fact keeps its meaning, unit and shape for as long as it has its name. One that is to mean something
else gets a new name, the old name is retired, and a conversion makes the one from the other.

**Why:** a save is then complete by itself, and a save of any age is read rightly by the rules of today,
without a number for its version.

**Enforced by:** [verify-state.mjs](../../tools/state/verify-state.mjs) for the package and its sample
worlds, among them a changed declaration against the words as they are written down (`book`). That a
rule keeps nothing beside the facts, and that a changed meaning gets a new name, is judgement.

**Came from:** none on record.
