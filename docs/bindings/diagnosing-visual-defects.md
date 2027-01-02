# Binding: diagnosing visual defects

This page holds this project's facts for the skill
[`diagnosing-visual-defects`](../../skills/diagnosing-visual-defects/SKILL.md). Each section is named
after the step of the skill that reads it. For a project of your own, copy the section names and
fill in your own facts.

Pictures of the open world come from `tools/world/look.mjs` (its header lists what a job may ask for),
which starts its own server, waits for its turn on the GPU and takes the lock itself. It needs a cooked
world in `artifacts/world/` (`tools/world/`). Every other wait goes through `tools/kit/job.mjs`.

## Reproduce

- One job of `tools/world/look.mjs` at the place, hour and weather where the defect shows, as small as it
  still shows. A part that has a page of its own (`docs/reference/url-options.md`, The parts' pages) is
  looked at there.
- Another commit is another checkout: `node tools/kit/serve.mjs dev --sha <rev>` makes and serves one, and
  its own `tools/world/look.mjs` takes its pictures.

## Earlier defects

Check a fingerprint against these first (the commits give the measurements):

- A trail behind something that moves: it does not say how far its pixels moved
  (`docs/reference/gpu-behaviour.md`, What a pixel says of itself).
- A trail or a slow fade after a change of place or hour: something that is gathered was not cleared
  (`docs/reference/gpu-behaviour.md`, What a frame keeps from the last one).
- Black or missing pixels in the brightest light: a `tanh` of a large number.
- A coarse patch far off, or something that comes and goes: a list of what is drawn ran over
  (`packages/world/Told.ts`).
- White spikes on a river, in a net of lines and only near the eye: every other cell of the moving water leaps up. A step
  carries a wave too far for the depth there (`packages/world/water/Shallows.ts`, `stepsOf`).
- Hard-edged blocks that the land is seen through as through water, only after a leap from a place by water: a field that is
  worked on by a list of wet tiles still held the last place (`packages/render/sea/Shore.ts`, `level`).
- A square of a river near the eye that is brighter against the sun than the rest, with straight edges: the ripples too small
  to be seen were told by one rule in the windows of moving water and by another past them, and the sun's light spreads by
  how steep they are. Read the roughness in the target `faces`; both sides ask `rippleSteep` (`packages/world/water/surface.wgsl`).
- A solid white sheet on deep, calm water below a bend, gone after some seconds: foam from water that is told to be stirred
  more than it is. Turn off `airy` in `packages/world/water/stirs.wgsl`, then look at what the water begins with
  (`packages/world/water/bed.wgsl`, `still`): two speeds side by side tear it up.
- Soft bright blocks in the haze under a closed sky, in another place in every picture: a few light paths tell each grain of
  the clear air, and one that had the luck to find the sun was told as if it were sure (`packages/render/clouds/trail.wgsl`,
  `retell` and `LUCKY`).
- Pixels that differ between two runs of one build belong to another skill: see the binding of
  `diagnosing-nondeterministic-frames`.

## Switches

- `js` in a job runs in the page before it: `window.__WORLD__.world` reaches every part of the world, to
  turn one off or move a value for a sweep.
- `--far` leaves out the light round the eye, `--with=<part of the address>` puts there what the page can
  put there (`demos/open/Boot.ts`).
- `"peek"` prints one of the world's textures, and its lowest and highest value.
- A box of a picture: `uv run tools/kit/img.py stats --box x,y,w,h`, in image pixels.
- The exposure follows the picture, so a part turned off changes the whole: a job answers with what the
  exposure was (`exposed`).

## Compare

- Stills: `uv run tools/kit/img.py diff|crop|sheet|stats`.
- What moves: a film by a job with `"keep"`, its flicker by `uv run tools/kit/img.py flicker`, how steady
  it is by `"stops"`, and the way it is shown beside the plain mean of many pictures by
  `"by": [ "upscaler", "truth" ]`.
- Then [verifying-rendering-changes](verifying-rendering-changes.md), Kinds.

## Record

- A behaviour of WebGPU, WGSL or three.js: `docs/reference/gpu-behaviour.md`, with its check.
- A module's rule and its reason: the module's header comment. The measurements before and after:
  the commit body, in relative terms.
