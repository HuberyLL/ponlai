# Island records

Records a save keeps of its island ([IslandRecord.ts](../../../packages/island/world/IslandRecord.ts)),
each made by the world generator of its time. `tools/island/verify-island-record.mjs` checks on every
commit that each one still stands on the island built from it today: its walkable ground, its start
and its resources on the land drawn, and the culms the chunks derive its own. A change to the
generator that moves an older save's rules away from the island drawn fails there.

Each file is `<seed>-<size>-v<version>.json`, the version of the generator that made it
(`WORLD_GENERATOR.version`, `packages/island/world/WorldSeed.ts`), holding the world's name, that
version (`land`) and the record (`island`), as a save holds them.

The kept islands are of different kinds, so a change that touches one kind shows: a round island
with its beach (seed 1, small), a ring island with its lagoon (seed 2, medium) and an island with
no beach (seed 3, medium).

## Add a record

When `WORLD_GENERATOR.version` is raised, so that its islands are kept too, write the records of
the new version's islands of each kind:

```sh
node tools/island/verify-island-record.mjs --add 1:small
```

and commit them with the change that raised the version.

## When a record fails

A record is never changed or replaced once committed: an older save in a player's browser holds
the same island. When `verify-island-record` fails on one, the change leaves that island's rules
standing apart from what is drawn: build that part as before for the islands of that record's
version, or keep the change from what the rules read.
