# Binding: verifying rendering changes

This page holds this project's facts for the skill
[`verifying-rendering-changes`](../../skills/verifying-rendering-changes/SKILL.md). Each section is named
after the step of the skill that reads it. For a project of your own, copy the section names and
fill in your own facts.

Pictures of the open world come from `tools/world/look.mjs` (its header lists what a job may ask for),
which starts its own server, waits for its turn on the GPU and takes the lock itself. It needs a cooked
world in `artifacts/world/` (`tools/world/`). Every other wait goes through `tools/kit/job.mjs`.

Contents:

- [Kinds](#kinds)
- [Views](#views)
- [Capture](#capture)
- [Compare](#compare)
- [References](#references)
- [History](#history)
- [Checks](#checks)

## Kinds

`tools/kit/finish.mjs` runs the merge's checks, compares the views and times them, once the change is done
and committed. What to run before that, or beyond it:

| Change | Run |
| --- | --- |
| Every commit | `npm run check`: types, the code lint and every check that needs no GPU (the list is in `tools/check.mjs`'s header). |
| Before a merge | `npm run check -- --full`: adds the docs' lint and the build. |
| What the open world draws with | Pictures of it where the change shows (Views). |
| A part with a page of its own (the detail system, the light, the water, the sky, the interface, the people's motion, the cameras) | That page too (`docs/reference/url-options.md`). |
| What keeps something from picture to picture | A picture after a leap beside one of a fresh page (History). |
| A change for speed | `measuring-performance-changes` and its binding; the image check is this skill's. |

Splitting or merging draws alters pixels and is no fault (`docs/reference/gpu-behaviour.md`,
Derivatives).

## Views

- The named views are in `tools/world/views.json`, jobs of `tools/world/look.mjs`: a meadow, the beach by
  day and night, a river, the meadow from above.
- To get a view that can see the change, switch the changed part off (`js` in a job) and check that the
  view changes.

## Capture

- The state before the change is a commit: `node tools/kit/serve.mjs dev --sha <rev>` makes its checkout,
  and its own `tools/world/look.mjs` takes its pictures. `tools/kit/finish.mjs` does this by itself.
- While trying, 1280x720 at `scale` 0.625 is enough; the last look is at 4K output.
- The world's motion goes on from one job of a call to the next: compare the same place of the list.

## Compare

- `uv run tools/kit/img.py diff|crop|sheet|stats` (counts over thresholds, a heat map, region statistics
  with `--box`).
- Two runs of one build differ. Take the state before twice and read the difference of the change beside
  that; `finish.off` in `tools/project.mjs` holds what `tools/kit/finish.mjs` counts as none.
- A disagreement of one build with itself beyond that: `diagnosing-nondeterministic-frames`.

## References

- No picture is kept as a reference: the state before is taken anew from its commit.
- What moves: a film (`"keep"`), how steady it is (`"stops"`), and the way it is shown beside the plain mean
  of many pictures (`"by"`).

## History

What keeps something from picture to picture (the gathered picture, the light round the eye, the water that
really moves, the exposure) has a `jump` that forgets it, called by `OpenWorld.jump`
(`packages/world/World.ts`). A new one:

1. gets its `jump` and its call there;
2. comes to rest while the eye and the world stand still;
3. reads the scene's time, never the wall clock.

Compare a picture after a leap with one of a fresh page at the same place.

## Checks

- Run `npm run check` before every commit, and `npm run lint:docs` when Markdown changed.
- The rule for every visual change is in `AGENTS.md`, How a change is made; the measured differences go in
  the commit body as relative numbers.
