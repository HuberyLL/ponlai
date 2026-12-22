# Ponlai

A physically based render pipeline for the browser, on three.js WebGPU, and the game it shows: a
small island in an open sea, calm and painterly, lit by the sun and the sky (`README.md`). `/` is
the game, `?review` the scene for judging the look.

## How a change is made

1. **Try.** Change one thing and look at it from the game's camera with `tools/kit/look.mjs`, before
   beside after. No checks and no timing while trying.
2. **Finish, once.** `npm run check` (types, lint, the rules' tests, under a minute). For a visual
   change, captures from before and after show what was meant and no other visible difference. For a
   change of speed, `tools/render/profile-frame.mjs` before and after.
3. **Merge.** `npm run check -- --full` adds the builds. What takes minutes (`-- --slow`) runs on
   GitHub after the push; a failure there is fixed first thing next, and nothing waits for it.

A mistake that a revert takes back is worth seconds of checking. Only what cannot be undone is worth
more: a save that no longer loads, an unlicensed asset, a secret or a binary in git.

## Rules

- **The same seed grows the same island, and the same calls play the same game.** The world and the
  rules are functions of the seed, the scene clock and the calls, never of the wall clock, the frame
  rate or the path taken: saves and replays rely on it (`docs/reference/architecture-rules.md`,
  rule 4). A picture has no such promise beyond looking the same.
- **Four layers, one direction:** `packages/render/` (the render pipeline, without the island) ←
  `packages/island/` ← `packages/game/` (its rules in `sim/`, headless) ← `app/`. Only `app/`
  touches the browser's globals. A package is imported through its entry points.
- What is placed on the island derives from the land and seeded fields, never from coordinates typed
  by hand.
- The look is judged on ultra at 4K (`--size 1920x1080@2`), in the clear and fair weathers; trials and
  checks run at 1080p, the tools' default. A lower tier may use a cheaper method, never other
  content. There is no frame-rate target, but a stutter is a defect.
- Assets and reference images never go into git: what the app loads ships in a GitHub release pinned
  by `assets.lock.json` (`tools/repo/assets.mjs`). Third-party code opens with its licence notice,
  and what asks for credit gets it in `CREDITS.md`.
- Machine details (hardware, user names, local paths) stay out of the repository; measurements are
  relative.
- Player-facing text is in `packages/game/ui/i18n/`, never in code.
- Code style is three.js's: tabs, spaces inside parentheses and brackets, comments that say why.
- Commits follow Conventional Commits: `type(scope): summary`, then a body saying why.

## Shaders and GPU work

Shaders are TSL. Before you write one, a pass, a GPU buffer or instancing, read the sections of
`docs/reference/three-behaviour.md` that your change touches: most of what it lists fails without an
error. New work in a frame is a pass on the frame graph, never a render call around it.

## Checks run by hand

They render, so they need a machine with WebGPU, and take the GPU lock themselves.

| After changing | Run |
| --- | --- |
| The scene jump, a history, the build order | `tools/island/verify-scene-jump.mjs` |
| A draw, a material, a pass | `tools/render/verify-first-use.mjs`; a pass, `tools/render/verify-frame-graph-gpu.mjs` too |
| A storage buffer that grows | `tools/render/verify-storage-realloc.mjs` |
| A graphics option or what it reaches | `tools/render/verify-live-options.mjs` |
| The sun's shadow | `tools/render/verify-solar-shadows.mjs` |

## Where to look

- The structure: `ARCHITECTURE.md`. Every page: `docs/README.md`. What a file does: its header
  comment, or `node tools/repo/code-map.mjs`.
- Which tool answers a question: `docs/reference/tools.md`; a tool's manual: `--help`, which never
  renders. Look there before you write a script. A command that renders runs under
  `tools/kit/gpu-lock.mjs`, and a long wait through `tools/kit/job.mjs`.
- What the game is: `docs/design/game-design.md`, `docs/design/ui.md`. The look:
  `docs/design/art-direction.md`.
- A method for a kind of work: `skills/`, with this project's facts in `docs/bindings/`.

Write each fact in one place, as it stands now; what was tried and dropped goes in the commit
message. When a mistake comes back, make it impossible in the code or the types before you write a
check, and a check before a rule here. This file stays under 80 lines.
