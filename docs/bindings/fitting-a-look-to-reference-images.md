# Binding: fitting a look to reference images

This page holds this project's facts for the skill
[`fitting-a-look-to-reference-images`](../../skills/fitting-a-look-to-reference-images/SKILL.md). Each section is named
after the step of the skill that reads it. For a project of your own, copy the section names and
fill in your own facts.

Pictures of the open world come from `tools/world/look.mjs` (its header lists what a job may ask for),
which starts its own server, waits for its turn on the GPU and takes the lock itself. It needs a cooked
world in `artifacts/world/` (`tools/world/`). Every other wait goes through `tools/kit/job.mjs`.
Reference images stay out of the repository (`AGENTS.md`, Rules): keep them and the run's notes in the
task's artifacts folder.

## Views

- A job names the place (`x`, `z`, `over`), the way it looks (`turn`, `lift`, `angle`), the hour, the
  weather and the haze (`mist`). The sun's height at an hour is worked out in
  `packages/render/heavens/`.

## Measure

- `uv run tools/kit/img.py stats` with `--oklab`, `--split` or `--linear` measures boxes on a reference
  image and on a picture alike.
- What the exposure was is in a job's answer (`exposed`); any of the world's textures is printed by a job
  with `"peek"`.

## Parameters

- No number of the light is set by hour or weather (`ARCHITECTURE.md`, rule 16): the light follows from
  the sky, so a gap is closed where its cause is. The hours and weathers are in
  `packages/render/heavens/Weathers.ts`, the step to the screen's colours in
  `packages/render/heavens/Grading.ts`, the haze in `packages/world/air/`, the light in
  `packages/render/light/`, a surface's own colour with the maker that grows it or in `game/content/`.

## Judge

- This project has no single written acceptance threshold. Unless the task sets one, use about
  the smallest differences a viewer sees in a whole frame: a third of a stop in luminance, and 0.03
  in the Oklab (a, b) plane for colour, lightness aside.
- To compare side by side, use `uv run tools/kit/img.py sheet` with the reference and the picture
  as columns.

## Record

- Write a value where it is used, with the reason in the module's header comment, in the project's own
  terms.
- Never write in the repository which images a value was fitted to.

## Material values

- The numbers of what grows, stands and lies in a world are in `game/content/`, each file's header with
  their source; a departure from real values is written there with its reason.
