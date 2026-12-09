# Binding: removing motion stutters

This page holds this project's facts for the skill
[`removing-motion-stutters`](../../skills/removing-motion-stutters/SKILL.md). Each section is named
after the step of the skill that reads it. For a project of your own, copy the section names and
fill in your own facts.

The sea's swimmers and the seabirds are stepped simulations drawn between their last two steps
(`ARCHITECTURE.md` rule 4). The check runs on the CPU, with no GPU lock.

## Drawn state

- The swimmers: `packages/island/life/SeaMotion.ts` `drawnStates`, each member between its run's
  last two steps as `SeaLife.ts` `writeStepped` draws it: its place, its velocity (its heading),
  and its pitch and bend from the functions the page draws them with (`drawnPitch`, `drawnBend`).
  The schools step 20 times a second (`Schools.ts` `STEP`), the large swimmers with them.
- The birds: `packages/island/life/birds/Birds.ts` `drawn`, a bird's drawn sample (its fields in
  `Flight.ts` `SAMPLE`, its mode in `MODE`). The birds step 60 times a second (`Birds.ts` `RATE`).
- `tools/island/verify-sea-life.mjs` reads both every frame of its first run at 60 frames a second:
  `--schools` for the swimmers, `--birds` for the birds.

## Thresholds

- The two shared rules are the tool's `hitchMeter` (HITCH, HITCH_SLACK, TURN), described once in
  `docs/reference/sea-life-check.md`, Stutters in the drawn motion. TURN is about twice a
  sanderling's jabbing bill (`Sanderlings.ts` JAB), about 0.2 rad a frame per frame.
- The swimmers' own measures (a body's shiver, a heading that swings back, a member held while it
  swims) are in the same page, The stepped runs.
- Run: `node tools/island/verify-sea-life.mjs --schools --birds --force` on all nine worlds (about a
  quarter of an hour); `--sizes medium --seeds 2` for one world. `npm run check` runs the smaller
  set.

## Trace

- Print one member's drawn sample from the tool's meter, keyed by its run and member index, for a
  few seconds around its last event; print the simulation's terms (steering, feeler, slide) from
  the module behind an environment variable read once at load. Both are temporary.
- Switch one term off at a time behind such a variable and run one world: a school fish's
  shivering chromis came from its floor feeler this way, not from its wander or its turn filter.

## Fixes

The fixes made here, by the skill's list:

- The step that starts a state also moves: a gull or pelican starting to land, a tern starting to
  dive or leaving its hover (`birds/Perching.ts`, `birds/Terns.ts`).
- Velocity, not place: a flight below its clearance pulls up by its climb rate (`birds/Aloft.ts`);
  a large swimmer blocked at its water's edge takes the slide's speed and turns along the edge
  within its turn rate (`Pack.ts`).
- A critically damped spring for a motion from rest: a head flick, a sanderling's pivot and its
  peck (`birds/Flight.ts` `spring`).
- A step no coarser than the frame: the birds went from 20 to 60 steps a second, well under 1 % of
  a frame's budget. The schools stay at 20 and filter what reaches the drawn bend instead
  (`Schools.ts` BEND_LAG, two stages over the yaw rate, divided by at least the cruise).
- No division by a small speed: a stepped member's drawn pitch is its climb over at least a fifth
  of its group's speed (`SeaMotion.ts` `drawnPitch`); a turtle resting or rising for a breath had
  flipped its pitch to its most and back.
- A feeler finer than the obstacles and not fed back into the heading: a bird's look-ahead samples
  every quarter second and along the way it is turning onto (`birds/Aloft.ts`); a school fish feels
  the floor in RING directions fixed in the world (`Schools.ts`).

## Planted faults

- A bird: remove `stepLanding( a, dt )` after `beginLanding( a )` in `birds/Perching.ts`, run one
  world (`--sizes medium --seeds 2 --birds`): every landing fails with "a step of 166 mm, then
  0 mm".
- A swimmer: in `Schools.ts`, set the curvature to the step's turn over the speed again
  (`( dx * nz - dz * nx ) / ( hl0 * hl1 ) / Math.max( s * dt, 1e-4 )`, eased by 0.35 a step), run
  one world with `--schools`: every small schooling kind fails, shivering about 3 to 37 times a
  member a minute against SHIVER_MOST's 2.
- The shared rules on a swimmer: before `drawnPitch`, the turtles on medium 2 failed 14 times with
  "its pitch changed its rate by 0.58 rad in a frame".

## Frame time

- Frame times: `tools/render/profile-frame.mjs` (the frame interval's median, p95 and p99) on a
  production build under the GPU lock.
- A clip to judge motion: `tools/kit/parity/capture-clip.mjs`; temporal metrics against a ground
  truth: `tools/kit/clip-metrics.py`.
- Motion vectors: `packages/render/post/Motion.ts` decides which draw's velocity a pixel keeps, so
  it decides how a fish seen through the water is reprojected. Judge a fish's smear on a clip with
  and without temporal anti-aliasing.
