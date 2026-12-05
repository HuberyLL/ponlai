# The island's rules

`packages/island/` is the island: its world in chunks, generated once at load, its materials, its
values for the look's tables, its camera, the islanders and the creatures. These rules apply to this
folder alone; the root `AGENTS.md` holds the rules every change follows.

- The world is built in chunks. A chunk's content is a function of its window, data on a border is
  bit-identical in both chunks that share it, and the chunks merge in their own order
  (`packages/island/world/Chunks.ts`, `packages/island/world/ChunkMerge.ts`). This is partly
  checked by `ponlai/chunk-normals` (no `computeVertexNormals` in `packages/island/world/`) and by
  `verify-world-chunks` (determinism, seams and locality), which `npm run check -- --full` runs.
  After a change to the world's generator, run `node tools/island/verify-world-chunks.mjs` before
  taking captures.
- The sea floor's bed is sand that only deepens out from the coast, and a lagoon's from its own
  shore inward (`packages/island/world/Terrain.ts`). What stands up from it (a stone, a reef, a
  meadow) is a mesh on the bed, placed by the terrain's fields, never a rise of the bed or a colour
  on its ground.
  `verify-seabed`, which `npm run check -- --full` runs, bounds the closed hollows near the coast.
- A world is named by its seed's text and size (`packages/island/world/WorldSeed.ts`), and a save
  records the generator's version. A change to the generator's sources records their new hash in
  `WORLD_GENERATOR.sources`, and raises `WORLD_GENERATOR.version` when it changes the world of
  some name (`verify-world-seed`, which `npm run check` runs and which prints the hash).
