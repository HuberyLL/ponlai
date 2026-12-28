# Binding: measuring performance changes

This page holds this project's facts for the skill
[`measuring-performance-changes`](../../skills/measuring-performance-changes/SKILL.md). Each section is named
after the step of the skill that reads it. For a project of your own, copy the section names and
fill in your own facts.

Pictures of the open world come from `tools/world/look.mjs` (its header lists what a job may ask for),
which starts its own server, waits for its turn on the GPU and takes the lock itself. It needs a cooked
world in `artifacts/world/` (`tools/world/`). Every other wait goes through `tools/kit/job.mjs`.

## What decides it

- There is no frame-rate target (`AGENTS.md`, Rules): one machine is the yardstick, and a change reports
  the time the graphics card takes for a picture, by pass, and its stutters.
- The views are those of `tools/world/views.json`; a change that costs somewhere else is measured there
  too.

## Build and lock

- Another commit is another checkout: `node tools/kit/serve.mjs dev --sha <rev>` makes one, and its own
  `tools/world/look.mjs` times it.
- Where every job of a call is a timing (`"clock": true`), the tool takes the lock alone. Before a run,
  check `node tools/kit/gpu-lock.mjs gpu`. While the user plays, it exits with 4: report the timing as
  pending.
- `scale` is the drawn size as a part of the shown one; hold it, the size and the view the same on both
  sides.

## Profiler

- `"clock": true` in a job tells how long the graphics card takes for each pass, by its own clock, and for
  all of them `together`.
- `"without": [ "<label>", ... ]` leaves passes out of every other picture and tells what each adds: the
  upper bound of what can be saved there.
- `"speed"` walks on while it is timed: what is reused from picture to picture costs more then.
- A/A and A/B: the two checkouts in turn and back again (before, after, after, before);
  `tools/kit/finish.mjs` does this for the first views and says `cannot tell` when a build differed from
  itself by more than `finish.tell`.
- What the main thread and the browser do: a Chrome trace.

## Rendered output

- The same views before and after, compared by `uv run tools/kit/img.py diff`, or by
  `tools/kit/finish.mjs` for the whole list. A change that shows only while one moves is judged on a film
  (`"keep"`) and by how steady it is (`"stops"`).

## Record

- Results go in the commit body as relative numbers (`AGENTS.md`, Rules).
