# Ponlai

A physically based render pipeline for the browser, on three.js WebGPU, and the game it shows: a
small island in an open sea, lit by the sun and the sky (`README.md`). `/` is the game, `?review` the
scene for judging the look.

## How a change is made

1. **Try.** Change one thing and look at it from the game's camera with `tools/kit/look.mjs`, before
   beside after. No checks and no timing while trying.
2. **Finish, once.** Commit, then `node tools/kit/finish.mjs` in the branch's worktree: it runs the
   checks, compares the views with `main`, and leaves one sheet and one page. A visual change shows
   what was meant and no other visible difference.
3. **Merge** from that page. What takes minutes goes on by itself and nothing waits for it: the checks
   that render and the frame's time in the same run, `npm run check -- --slow` on GitHub after the
   push. A failure there is fixed first thing next.

A mistake that a revert takes back is worth seconds of checking. Only what cannot be undone is worth
more: a save that no longer loads, an unlicensed asset, a secret or a binary in git.

## Rules

- **The same seed grows the same island, and the same calls play the same game.** The world and the
  rules are functions of the seed, the scene clock and the calls, never of the wall clock, the frame
  rate or the path taken: saves and replays rely on it (`docs/reference/architecture-rules.md`,
  rule 4). A picture has no such promise beyond looking the same.
- **Four layers, one direction:** `packages/render/` (the render pipeline, without the island) ←
  `packages/island/` ← `packages/game/` (its rules in `sim/`, headless) ← `app/`. Beside
  `packages/render/` stand `packages/motion/` (how people move), `packages/camera/`, the camera system,
  `packages/ui/`, the interface system, and `packages/terrain/`, a terrain generator; beside the island
  `packages/world/`, an open world with a page of its own (`world.html`). Only `app/` touches the
  browser's globals. A package is imported through its entry points.
- What is placed on the island derives from the land and seeded fields, never from coordinates typed
  by hand.
- The look is judged by three things: the reference images, the owner's word, and whether it is good
  from the game's camera, in every weather and at every hour. No value in the code or a page holds it.
- Final pictures are ultra at 4K (`--size 1920x1080@2`); trials and checks run at 1080p, the tools'
  default. A lower tier may use a cheaper method, never other content. There is no frame-rate target,
  but a stutter is a defect.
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

## Checks that render

They need a machine with WebGPU, and take the GPU lock themselves. `tools/kit/finish.mjs` runs those
that the branch's changes ask for; which goes with which change (a scene jump, a history, a draw, a
material, a pass, a storage buffer, a graphics option, a shadow) is the table `finish.checks` in
`tools/project.mjs`. A new one gets its entry there.

## Where to look

- The structure: `ARCHITECTURE.md`. Every page: `docs/README.md`. What a file does: its header
  comment, or `node tools/repo/code-map.mjs`.
- Which tool answers a question: `docs/reference/tools.md`; a tool's manual: `--help`, which never
  renders. Look there before you write a script. A command that renders runs under
  `tools/kit/gpu-lock.mjs`, and a long wait through `tools/kit/job.mjs`.
- What the game is: `docs/design/game-design.md`, `docs/design/ui.md`. What the island is made of:
  `docs/design/island.md`, `docs/design/life-and-islanders.md`.
- A method for a kind of work: `skills/`, with this project's facts in `docs/bindings/`.

Write each fact in one place, as it stands now; what was tried and dropped goes in the commit
message. When a mistake comes back, make it impossible in the code or the types before you write a
check, and a check before a rule here. This file stays under 80 lines.
