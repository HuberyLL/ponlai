# Binding: removing motion stutters

This page holds this project's facts for the skill
[`removing-motion-stutters`](../../skills/removing-motion-stutters/SKILL.md). Each section is named
after the step of the skill that reads it. For a project of your own, copy the section names and
fill in your own facts.

What moves here is people, by the motion library. Its checks run on the CPU, with no GPU lock.

Contents: [Drawn state](#drawn-state), [Thresholds](#thresholds), [Trace](#trace),
[Fixes](#fixes), [Planted faults](#planted-faults), [Frame time](#frame-time).

## Drawn state

- A figure is a `Performer` (`packages/motion/Performer.ts`), whose `shown` (`Shown.ts`) is what the
  page draws. How such a figure is built is [another skill's](building-motion-libraries.md).
- `tools/motion/verify-moves.mjs` steps figures through every way of moving at 60 frames a second and
  reads their joints and their skin; `tools/motion/verify-holds.mjs` does so for what is carried.

## Thresholds

- They are constants at the head of the two tools, each with what it was set against. A joint that
  starts too suddenly is judged by how much its rate changes from one frame to the next.
- Run: `node tools/motion/verify-moves.mjs --all --table` for the worst moment of each way.
  `npm run check` runs both tools on a smaller set.

## Trace

- `node tools/motion/verify-holds.mjs --trace` prints a play frame by frame, and
  `node tools/motion/motion-sheet.mjs <way> <from> <to>` lays its frames out as pictures.
- Switch one term of the fit off at a time behind an environment variable read once at load, and play
  one way. Such a variable is temporary.

## Fixes

- The limits of a figure's motion are constants at the head of the file they belong to; the list is
  in [Runtime](building-motion-libraries.md#runtime) of the motion library's binding.
- A step of the simulation no coarser than the frame: a stepped motion drawn between its last two
  steps still shows a start from rest as a standstill and then a jump.
- A critically damped spring, or a share of the way that starts and ends at rest, for a motion from
  rest; never a plain sine, whose ends are steep.
- No division by a small speed: an angle worked out from a velocity takes at least a share of the
  cruising speed as its divisor.

## Planted faults

- `node tools/motion/verify-moves.mjs --faults` and `node tools/motion/verify-holds.mjs --faults` plant
  their own, and each must be seen.

## Frame time

- Frame times: `tools/render/profile-frame.mjs` (the frame interval's median, p95 and p99) on a
  production build under the GPU lock.
- A clip to judge motion: `tools/kit/parity/capture-clip.mjs`; temporal metrics against a ground
  truth: `tools/kit/clip-metrics.py`.
- Motion vectors: `packages/render/post/Motion.ts` decides which draw's velocity a pixel keeps, so
  it decides how a thing seen through the water is reprojected. Judge its smear on a clip with
  and without temporal anti-aliasing.
