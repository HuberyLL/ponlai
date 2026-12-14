# Sample saves

A save of each public version of the game, which every later build must still read and play on.
`tools/game/verify-save.mjs` checks each `.json` file here with `checkSample` on every commit: the
save reads through the upgrade chain (`packages/game/migrations.ts`), it is named after the version
that wrote it, it loads on its own world losing nothing it held and saves back the same, and it
plays on for three game days twice alike.

There are no samples before the game's first public version, from which the upgrade chain carries
every older save ([migrations.ts](../../../packages/game/migrations.ts) says when).

## Add the sample of a version

When a public version is tagged:

1. Play a game of a few days in that version, with a building placed, in a browser that keeps the
   save (not an automated one).
2. In the page's console, copy the save's text: `copy( localStorage.getItem( 'ponlai.game' ) )`.
3. Save it here as `v<version>.json`, the `game` the save records (`v0.3.0.json`), and commit it
   with the tag.

## When a sample fails

A sample is never changed or replaced once committed. When `verify-save` fails on one, the build
cannot carry that version's saves: write the step of the chain the sample lacks
(`packages/game/migrations.ts`), or fix the rule that broke it.
