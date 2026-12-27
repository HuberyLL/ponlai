# Binding: building motion libraries

This page holds this project's facts for the skill
[`building-motion-libraries`](../../skills/building-motion-libraries/SKILL.md). Each section is
named after the step of the skill that reads it. For a project of your own, copy the section names
and fill in your own facts.

Contents: [Ways](#ways), [Takes](#takes), [Build](#build), [Runtime](#runtime), [Check](#check),
[Preview](#preview).

## Ways

- The ways of moving, each with what the body does in it: `ways` in `tools/motion/library.json`.
- The way each job of the rules is made with is its `motion` (`packages/game/sim/registry.ts`,
  `MOTIONS`). What a rest, a load and an act done at once ask for is read in
  `packages/game/view/Drawn.ts`, the one place that turns the rules into an intent.

## Takes

- Four datasets, their terms in [CREDITS.md](../../CREDITS.md): RoboMoCap (optical, 120 frames a
  second, 14 performers; the takes are named `<family>/<primitive>/session_<n>`) for a man's and a
  woman's own sets, the Ohio State University's (optical, 30 frames a second, a man and a woman) for the
  running and more of the turning, the CMU database (optical) for the work with tools and low at the ground,
  and the mastic growers' part of a set of crafts (a suit of inertial sensors) for more of the latter.
- RoboMoCap's performers walk at up to about 1.5 leg lengths a second, and the takes that show a load carried
  that quickly are few; the game's islanders walk at 1.3 m a second on screen, about 1 with a load
  (`packages/game/sim/types.ts`, `WALK_SPEED`).
- It also tracked the things its performers handled, beside some of the takes
  (`tools/motion/things.mjs` reads them): the surest mark of when hands hold something.

## Build

- [The library's manual](../../tools/motion/README.md): the manifest's fields, the build, what is put right
  in a take and how it comes on to the standard body, and how a take is added.
- The files are assets: a new build is a new release (`tools/repo/assets.mjs`).

## Runtime

- [The motion package](../../packages/motion/README.md). Its limits are constants at the head of the file
  they belong to: how a body gathers speed and is drawn to its place in `Performer.ts`, what an arrival
  off its place costs in `Choice.ts`, the features' weights in `Library.ts`, how quickly one capture passes
  into another in `Inertia.ts`, how easily each joint gives way and how far it goes in `Fit.ts`, what counts as
  touching in `Touch.ts`, the feet's in `Feet.ts`, the hands' and the load's in `Hands.ts`, how a thing is held in
  `Load.ts`, how far a finger goes in `Fingers.ts`, over how long the fit's changes are averaged in `Shown.ts`.
- The figures: `packages/island/characters/Motions.ts` (which files, which bone is which joint) and
  `Villagers.ts`; the game's `packages/game/view/VillagerView.ts` draws a load where the body has it.

## Check

- `node tools/motion/verify-moves.mjs` plays every way, every thing carried and all that two do together on the game's own figures and reads
  their skin: what is in what, how the feet stand, what starts too suddenly. `--all --table` prints the worst
  moment of each, for finding what to mend first; `--faults` runs its planted faults. `npm run check` runs it.
- `node tools/game/verify-bodies.mjs` plays a day with each library; `--trace man` prints it, for
  reading where a fault begins, and `--faults` runs its planted faults. `npm run check` runs it.
- `node tools/motion/verify-holds.mjs` has bodies of four kinds carry each thing of `app/motions/things.ts`;
  `--table` prints what it reads of each, `--trace` a play, `--faults` its planted faults. `npm run check` runs
  it too.

## Preview

- `motions.html` on a dev server ([The motion preview](../reference/url-options.md#the-motion-preview)),
  and `tools/island/motion-sheet.mjs` for a sheet of it.
- In the game: `capture-clip.mjs --clip shot --view "<name>:game&opening=play&new" --setup "..."`.
