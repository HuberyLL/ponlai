# The island's rules

`packages/island/` is the island: its world in chunks, generated once at load, its materials, its
values for the look's tables, its camera, the islanders and the creatures. These rules apply to this
folder alone; the root `AGENTS.md` holds the rules every change follows.

- The world is built in chunks. A chunk's content is a function of its window, data on a border is
  bit-identical in both chunks that share it, and the chunks merge in their own order
  (`packages/island/world/Chunks.ts`, `packages/island/world/ChunkMerge.ts`). This is partly
  checked by `ponlai/chunk-normals` (no `computeVertexNormals` in `packages/island/world/`) and by
  `verify-world-chunks` (determinism, seams and locality), which `npm run check -- --slow` runs.
  After a change to the world's generator, run `node tools/island/verify-world-chunks.mjs` before
  taking captures.
- What stands on the island is a thing: a folder in `packages/island/things/` and its line in the
  two ordered lists there, `Placed.ts` (who takes the ground first) and `Drawn.ts`. Outside its
  folder a thing is not named, but in the arrangements it stands in (`things/arranged/`, several
  things placed mixed): whoever needs something of it asks all of them through `Placed.ts`. Only
  the bamboo's groves are asked for by name (`things/bamboo/Groves.ts`): the soil, the grass, the other
  plants and the outcrops follow them. The outcrops have a folder too, but are no thing: each is
  several stones in one mesh, and whoever needs them asks their folder (`things/outcrop/`).
- The sea floor's large shapes are heights of the terrain (`packages/island/world/Terrain.ts`): the
  platform of reef rock round the island with the sand in its lows
  (`packages/island/world/Reef.ts`), the fall from its edge and a ring island's lagoon. The reef is
  never a mesh of its own, and the platform never reads where the beach is. What is small (a
  stone, a coral, a meadow's shoots) is a mesh on the floor, placed by the terrain's fields.
  `verify-sea-life` (which `npm run check -- --slow` runs) checks that every kind of the sea's
  swimmers still gets its groups on worlds of every size; run it after a change to the sea floor
  or to the sea's life (`packages/island/life/`).
- A world is named by its seed's text and size (`packages/island/world/WorldSeed.ts`), and a save
  keeps a record of its island (`packages/island/world/IslandRecord.ts`), built from it on load. A
  change to the generator's sources records their new hash in `WORLD_GENERATOR.sources`, and raises
  `WORLD_GENERATOR.version` when it changes the world of some name (`verify-world-seed`, which
  `npm run check` runs and which prints the hash). A change must leave every kept record standing on the
  island built from it (`verify-island-record`, run by `npm run check -- --slow`; its folder's
  README says what to do when it fails). After a change to how the page hands a saved record to the
  world and the game (`app/WorldBoot.ts`, `app/main.ts`, `packages/game/Game.ts`), run
  `tools/game/verify-saved-island.mjs`.
- The resources drawn at their amounts (`packages/island/world/ResourceView.ts`, `show`) draw what
  a fresh load given those amounts draws (the `amounts` URL option). After a change to it, to the
  instances' sizes (`packages/render/vegetation/PlantInstances.ts` `resize`) or to what draws the
  pines, the palms, the shrubs or the bamboo, run `tools/island/verify-plant-amounts.mjs`.
