# The content's rules

`packages/island/` is what stands, lies, grows and lives in a scene, each thing told in numbers: the
plants (`flora/`), the grounds and rock faces (`ground/`), the sea floor (`reef/`), the parts and houses
of many ages (`building/`), the animals (`creature/`), and Ponlai's values for the look's tables
(`look/`). These rules apply to this folder alone; the root `AGENTS.md` holds the rules every change
follows.

- A thing here is data. How a plant, a ground, a coral, a house or an animal is made from its numbers
  is in the render pipeline (`packages/render/vegetation/grown/`, `ground/`, `reef/`, `building/`,
  `creature/`), and reached only through the entry points `packages/render/plants.ts`, `ground.ts`,
  `reef.ts`, `building.ts` and `creatures.ts`. What a new thing needs and the numbers cannot say is
  added there, for every thing of its kind.
- Sizes, counts and colours are those of the real thing, and a file's header names it. A colour is a
  linear reflectance in white light, never one that makes up for the light of a picture.
- What several things share has a name and is told once (`Common.ts`, `Coats.ts`, `Ground.ts`).
- Each folder's `index.ts` lists what it holds by name; `tools/island/<folder>/export.mjs` makes any of
  it into files a modelling program opens, to be looked at.
