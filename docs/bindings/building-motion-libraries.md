# Binding: building motion libraries

This page holds this project's facts for the skill
[`building-motion-libraries`](../../skills/building-motion-libraries/SKILL.md). Each section is
named after the step of the skill that reads it. For a project of your own, copy the section names
and fill in your own facts.

Contents: [Ways](#ways), [Takes](#takes), [Build](#build), [Runtime](#runtime), [Check](#check),
[Preview](#preview).

## Ways

- The ways of moving, each with what the body does in it: `ways` in `tools/motion/library.json`.
- Who moves a figure gives its `Performer` an intent (`packages/motion/Performer.ts`): the way, the
  place, the pace and what is carried. The motion page does so in `demos/motions/MotionPlay.ts`.

## Takes

- Four datasets, their terms in [CREDITS.md](../../CREDITS.md): RoboMoCap (optical, 120 frames a
  second, 14 performers; the takes are named `<family>/<primitive>/session_<n>`) for a man's and a
  woman's own sets, the Ohio State University's (optical, 30 frames a second, a man and a woman) for the
  running and more of the turning, the CMU database (optical) for the work with tools and low at the ground,
  and the mastic growers' part of a set of crafts (a suit of inertial sensors) for more of the latter.
- RoboMoCap's performers walk at up to about 1.5 leg lengths a second, and the takes that show a load carried
  that quickly are few: keep a walk near 1.3 m a second, about 1 with a load.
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
  `Load.ts`, how far a finger goes in `Fingers.ts`, how far the chest and the head may be turned for what is done over the hips in `Above.ts`, over how long the fit's changes are averaged in `Shown.ts`.
- The figures: `packages/figure/` (`Motions.ts`: which files; `Body.ts`: which bone of the people of
  `packages/render/people/` is which joint, and their skin; `Figure.ts`: those that are drawn).

## Check

- `node tools/motion/verify-moves.mjs` plays every way, every thing carried and all that two do together on the project's own figures and reads
  their skin: what is in what, how the feet stand, what starts too suddenly. `--all --table` prints the worst
  moment of each, for finding what to mend first; `--faults` runs its planted faults. `npm run check` runs it.
- `node tools/motion/verify-holds.mjs` has bodies of four kinds carry each thing of `demos/motions/things.ts`;
  `--table` prints what it reads of each, `--trace` a play, `--faults` its planted faults. `npm run check` runs
  it too.
- `node tools/motion/verify-parts.mjs` has bodies walk with something else done over their hips, and gives their hands each
  named shape; `--table` and `--faults` as above. `npm run check` runs it too.

## Preview

- `motions.html` on a dev server ([The motion preview](../reference/url-options.md#the-motion-preview)),
  and `tools/motion/motion-sheet.mjs` for a sheet of it.
