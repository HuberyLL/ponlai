# The content's rules

`game/content/` is what stands, lies, grows and lives in a world, each thing told in numbers: the
plants (`plants/`), the grounds and rock faces (`ground/`), the sea floor (`reef/`), what things are
made of (`materials/`), the parts and houses of many ages (`buildings/`), the things people hold and
use (`items/`), the animals (`creatures/`) and the people (`people/`). These rules apply to this folder alone; the root `AGENTS.md` holds the rules every change
follows.

- A thing here is data. How a plant, a ground, a coral, a house or an animal is made from its numbers
  is in the render pipeline (`packages/render/vegetation/grown/`, `ground/`, `reef/`, `making/`,
  `building/`, `creature/`), and reached only through the entry points `packages/render/plants.ts`, `ground.ts`,
  `reef.ts`, `making.ts`, `building.ts` and `creatures.ts`. What a new thing needs and the numbers cannot say is
  added there, for every thing of its kind.
- Sizes, counts and colours are those of the real thing, and a file's header names it. A colour is a
  linear reflectance in white light, never one that makes up for the light of a picture.
- What this world is told beyond the real one is told once, and what things are made of stays real. How far
  its greens and stones stand from nature's is `ColourLaw.ts`, through which the catalogues pass every plant
  and ground: no list presses a colour itself. How high its eaves sweep is `SOARING` in
  `buildings/cultivation/Planning.ts`; the buildings of real ages keep their own rules.
- What several things share has a name and is told once (`Common.ts`, `Coats.ts`, `Ground.ts`).
- A way of building stands at the root of `buildings/`, whatever age it was first made for, and imports nothing
  from an age's folder. An age's folder holds its numbers, its lists of materials, its plans and its samples.
- A piece that is made once and used in many buildings is kept by `buildings/Kept.ts`, so that a house does not
  hang on the houses grown before it.
- An item (`items/`) is pieces, each one material formed one way, what joins them, and what use has left on it. It
  gives its grips and its real size; its weight comes of its materials. There are few, each for something none before
  it could do. What one needs and the numbers cannot say becomes an ability in `packages/render/making/`, for every
  item, and never a case of its own.
- What people make names its materials from the catalogue (`materials/`) and brings none of its own. One
  name is one material: a substance in another state (`oak`, `roofOak`, `oakVarnished`) has another name.
  What is borrowed from another age comes in that age's materials; `madeOf` gives it others.
- A person (`people/`) is a card, `cards/<name>.json`, and either a face of the library, `faces/<name>.json`, or
  two parents whose faces it is mixed from. They are JSON because the tools that make people of them are Python
  (`tools/people/make.py`); `game/tools/people/deal.py` deals new ones. A person is never mended by hand: what is
  wrong with one is wrong with a rule of the making or a range of the dice. Whoever is under 18 wears a dress.
  What a player's own person can be made of (hair, clothes, tattoos, colours) is `create.json`; what is added
  there `tools/people/creator.py` makes, and the interface needs its word (`game/interface/words.json`).
- Each folder's `index.ts` lists what it holds by name; `game/tools/<folder>/export.mjs` makes any of
  it into files a modelling program opens, to be looked at.
