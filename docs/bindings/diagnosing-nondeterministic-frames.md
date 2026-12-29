# Binding: diagnosing nondeterministic frames

This page holds this project's facts for the skill
[`diagnosing-nondeterministic-frames`](../../skills/diagnosing-nondeterministic-frames/SKILL.md). Each section is named
after the step of the skill that reads it. For a project of your own, copy the section names and
fill in your own facts.

Pictures of the open world come from `tools/world/look.mjs` (its header lists what a job may ask for),
which starts its own server, waits for its turn on the GPU and takes the lock itself. It needs a cooked
world in `artifacts/world/` (`tools/world/`). Every other wait goes through `tools/kit/job.mjs`.

## Earlier causes

Check a fingerprint against these first.

- Two runs of one build are never quite the same picture: leaves, grass and water stand at slightly
  different moments of their motion, and tiles come in at another time. Such a difference is spread over
  what moves, a few levels at most in most pixels. `finish.off` in `tools/project.mjs` holds how much of
  it counts as none.
- A result drawn once and kept, from derivatives taken on a busy GPU: `docs/reference/gpu-behaviour.md`,
  Derivatives.
- A picture taken before everything was there: a job answers with what was still missing (`quads`,
  `things`); compare those first.

## Reproduce

- The cheapest still is one job of `tools/world/look.mjs` at a small size, given twice in one call and
  once more in a second call: the first pair shares a page, the second does not.

  ```sh
  node tools/world/look.mjs --out=<out>/1 '{ "name": "a", "x": -60, "z": 560, "hour": 10, "width": 1280, "height": 720, "scale": 0.625 }'
  ```

- The time of the scene is the job's `time`; within one call the world's own motion goes on from one job
  to the next, so compare the same place in the list of two calls.
- `js` turns a part off before a job; `node tools/world/look.mjs --far` leaves out the light round the eye.

## Hash

A job with `"peek": "<label>"` prints a texture of the world by the label it was made with
(`demos/open/Boot.ts` `peek`), with its lowest and highest value. The page's handle is
`window.__WORLD__`, whose `world` reaches every part; the skill's
`scripts/hash-targets.js` is for a three.js renderer and does not apply here.

## Fix

- A fact about WebGPU goes into `docs/reference/gpu-behaviour.md`, a module's rule into its header.

## Prove

- Run the loop of Reproduce, with N chosen as the skill says, then `node tools/kit/finish.mjs`.
