# Binding: removing motion stutters

This page holds this project's facts for the skill
[`removing-motion-stutters`](../../skills/removing-motion-stutters/SKILL.md). Each section is named
after the step of the skill that reads it. For a project of your own, copy the section names and
fill in your own facts.

The sea's swimmers, the seabirds and the shore's crabs are stepped simulations drawn between their
last two steps (`ARCHITECTURE.md` rule 4); the islanders' figures follow the game's bodies. The
checks run on the CPU, with no GPU lock.

Contents: [Drawn state](#drawn-state), [Thresholds](#thresholds), [Trace](#trace),
[Fixes](#fixes), [Planted faults](#planted-faults), [Frame time](#frame-time).

## Drawn state

- The swimmers: `packages/island/life/SeaMotion.ts` `drawnStates`, each member between its run's
  last two steps as `SeaLife.ts` `writeStepped` draws it: its place, its velocity (its heading),
  and its pitch and bend from the functions the page draws them with (`drawnPitch`, `drawnBend`).
  The schools step 20 times a second (`Schools.ts` `STEP`), the large swimmers with them.
- The birds: `packages/island/life/birds/Birds.ts` `drawn`, a bird's drawn sample (its fields in
  `Flight.ts` `SAMPLE`, its mode in `MODE`). The birds step 60 times a second (`Birds.ts` `RATE`).
- The crabs: `packages/island/life/crabs/Crabs.ts` `CrabsMotion.drawn`, a crab's sample between
  its last two steps (its fields in `ShoreCrabs.ts` `SAMPLE`), and `placeOf`, where the page draws
  it (a coconut crab or a lobster backed into its den). The crabs step 60 times a second (`RATE`).
- The islanders: `packages/game/view/Drawn.ts` (where the figure is drawn, its heading, and how a
  rest holds it), `Gait.ts` (its place, heading and speed as drawn) and `Pose.ts` (each clip's share
  of its pose and its time). `tools/game/verify-gait.mjs` steps them with the simulation at 60
  frames a second; its header holds its limits.
- `tools/island/verify-sea-life.mjs` reads them every frame of its first run at 60 frames a second:
  `--schools` for the swimmers, `--birds` for the birds, `--crabs` for the crabs (their scare tests
  too, where they flee and flick).

## Thresholds

- The two shared rules are the tool's `hitchMeter` (HITCH, HITCH_SLACK, TURN), described once in
  `docs/reference/sea-life-check.md`, Stutters in the drawn motion. TURN is about twice a
  sanderling's jabbing bill (`Sanderlings.ts` JAB), about 0.2 rad a frame per frame.
- The swimmers' own measures (a body's shiver, a heading that swings back, a member held while it
  swims) are in the same page, The stepped runs.
- Run: `node tools/island/verify-sea-life.mjs --schools --birds --crabs --force` on all nine worlds
  (about a quarter of an hour); `--sizes medium --seeds 2` for one world. `npm run check` runs the
  smaller set.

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
  within its turn rate, and its climb falls with the level speed its pitch is drawn over
  (`Pack.ts` PITCH_LEVEL): a turtle that kept its climb as the edge stopped it threw its nose up to
  its most pitch within a step, and one whose climb fell with its speed alone, under the least
  speed its pitch is drawn over, dropped its nose and raised it again.
- A critically damped spring for a motion from rest: a head flick, a sanderling's pivot and its
  peck (`birds/Flight.ts` `spring`).
- A step no coarser than the frame: the birds and the crabs went from 20 to 60 steps a second, well
  under 1 % of a frame's budget (a ghost crab's dash from rest had been drawn as a standstill, then
  10 mm a frame). The schools stay at 20 and filter what reaches the drawn bend instead
  (`Schools.ts` BEND_LAG, two stages over the yaw rate, divided by at least the cruise); the large
  swimmers bend through the same filter and keep their turn rate for their steering apart
  (`Pack.ts`).
- A figure held for a posture (sitting, lying) while its body walked on: once up it follows at a
  capped speed and a capped acceleration (`Gait.ts` `limit`, ACCELERATION), so it catches up over a
  few strides; released only once the clip has stood it up, and with the cap held at the body's
  last walking speed, it had leapt to its body in a frame, then slowed at once as the body stopped.
  Out of a posture or a movement it starts from rest (`Gait.ts` `rise`): its stride's share comes
  in as the posture or the movement goes out, and its speed follows at a person's start
  (START_SLIDE, START_ACCELERATION); at the general cap it had gone from standing to a jog in a
  quarter of a second, its feet sliding some 25 cm.
- A change of clip as a blend whose length fits the two poses (`Blend.ts`): with one fixed lag
  from the stand, a figure getting up turned its head at about twice the rate people turn it, and
  a cut from sitting to standing up, at about nine times.
- No division by a small speed: a stepped member's drawn pitch is its climb over at least a fifth
  of its group's speed (`SeaMotion.ts` `drawnPitch`); a turtle resting or rising for a breath had
  flipped its pitch to its most and back.
- A stop that keeps the target where the animal stands moves nothing, so it stops dead: a ghost
  crab with no burrow to run to tries a few spots away, else brakes on the way it was going
  (`ShoreCrabs.ts` `flee`); a ghost crab freezing brakes at its walk's rate.
- A burst sized to the room it has and shaped to start and end at rest: a lobster's backward flick
  takes sin² over its while, its top speed cut so the stroke ends on ground it can walk
  (`ShoreCrabs.ts` `flickTop`), rather than a sine's steep ends or a stop at the ground's edge.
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
- A crab: set `RATE` in `Crabs.ts` back to 20, run medium 2 (`--sizes medium --seeds 2 --crabs`):
  the ghost crabs' dashes fail about 255 times with "a step of 0 mm, then 10 mm". The flick as a
  plain sine (drop `** 2`), on medium 1: "a step of 11 mm, then 0 mm". `FLEE_TRIES` 1 with the
  brake removed, on large 2: a fleeing ghost crab's "a step of 25 mm, then 0 mm".
- The shared rules on a swimmer: before `drawnPitch`, the turtles on medium 2 failed 14 times with
  "its pitch changed its rate by 0.58 rad in a frame".
- A swimmer at its water's edge: remove the line `ny *= …` in `Pack.ts`, run small 2
  (`--sizes small --seeds 2 --schools`): a turtle fails with "its pitch changed its rate by 0.42
  rad in a frame". With `ny *= got / v` instead, on medium 3, one fails with 0.46.
- An islander: `verify-gait.mjs` plants its own (the body drawn as it is, a pose cut from clip to
  clip, a posture that slides with its body, a figure facing as its body does, blends all of the
  shortest length, a figure setting off at once as it stands up) and must see each. Releasing a
  posture's hold only once its share is gone, with no acceleration cap, failed with "a step of
  0.0 mm, then 32.3 mm".
- A clip of the game page: `capture-clip.mjs --clip shot --view "<name>:game&opening=play&new"
  --setup "s.game.sim.paused = false; ..."` steps the game at a fixed frame, its islanders included.

## Frame time

- Frame times: `tools/render/profile-frame.mjs` (the frame interval's median, p95 and p99) on a
  production build under the GPU lock.
- A clip to judge motion: `tools/kit/parity/capture-clip.mjs`; temporal metrics against a ground
  truth: `tools/kit/clip-metrics.py`.
- Motion vectors: `packages/render/post/Motion.ts` decides which draw's velocity a pixel keeps, so
  it decides how a fish seen through the water is reprojected. Judge a fish's smear on a clip with
  and without temporal anti-aliasing.
