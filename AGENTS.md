# Ponlai

A physically based render pipeline for the browser, on WebGPU, and what a game is made of
with it: an open world, its plants, grounds, buildings, people and animals, their motion, the cameras,
the interface and the minds of its NPCs (`README.md`). There is no game yet: `/` lists the pages that
show the parts.

## How a change is made

1. **Try.** Change one thing and look at it on the page that shows it, before beside after: a small
   picture of the open world by `tools/world/look.mjs`. No checks and no timing while trying.
2. **Finish, once.** Commit, then `node tools/kit/finish.mjs` in the branch's worktree: it runs the
   checks, compares the views with `main`, and leaves one sheet and one page. A visual change shows
   what was meant and no other visible difference.
3. **Merge** from that page. What takes minutes goes on by itself and nothing waits for it: the
   frame's time in the same run, `npm run check -- --full` on GitHub after the
   push. A failure there is fixed first thing next.

A mistake that a revert takes back is worth seconds of checking. Only what cannot be undone is worth
more: an unlicensed asset, a secret or a binary in git.

## Rules

- **The same seed grows the same world.** What is generated and what is simulated are functions of the
  seed, the scene clock and the calls, never of the wall clock, the frame rate or the path taken
  (`docs/reference/architecture-rules.md`, rule 4). A picture has no such promise beyond looking the
  same.
- **Four layers, one direction.** At the bottom `packages/render/` (the render pipeline) and, beside
  it, `motion/` (how people move), `beasts/` (how beasts do), `camera/`, `sound/` (what is heard), `ui/` (the interface system),
  `terrain/` (the terrain generator) and `state/` (what is so in a world, and its saves); on them
  `adept/` (how adepts fly, fight and cast), `figure/` and `world/` (the open world). On those `game/`:
  `content/` (what grows, stands and lives in a world, as numbers), `npc/` (the NPCs' minds, headless)
  and `interface/` (what the player reads and presses). On top `demos/`, the pages, which alone touch
  the browser's globals. A package is imported through its entry points.
- **The folder says the licence.** `game/` is the game's own, for no commercial use; everything else is
  technology, MIT. What a completely different game would still use is technology, and no package
  imports from `game/`.
- What is placed in a world derives from the land and seeded fields, never from coordinates typed by
  hand.
- A character the game plays is an NPC, in code, docs and the words its mind reads about.
- The look is judged by three things: the reference images, the owner's word, and whether it is good
  from a game's camera, in every weather and at every hour. No value in the code or a page holds it.
- Final pictures are ultra at 4K (`--size 1920x1080@2`); trials and checks run at 1080p, the tools'
  default. A lower tier may use a cheaper method, never other content. There is no frame-rate target,
  but a stutter is a defect.
- Assets and reference images never go into git: what the app loads ships in a GitHub release pinned
  by `assets.lock.json` (`tools/repo/assets.mjs`). Third-party code opens with its licence notice,
  and what asks for credit gets it in `CREDITS.md`.
- Machine details (hardware, user names, local paths) stay out of the repository; measurements are
  relative.
- Code style is three.js's: tabs, spaces inside parentheses and brackets, comments that say why.
- Commits follow Conventional Commits: `type(scope): summary`, then a body saying why.

## Shaders and GPU work

Shaders are WGSL files, run through the `Kit` of `packages/render/detail/Gpu.ts`; only the upscaler is TSL
on three.js. Before you write one, a pass, a GPU buffer or a draw of many, read the sections of
`docs/reference/gpu-behaviour.md` that your change touches: most of what it lists fails without an
error. New work in the open world's frame is a pass in the order `packages/world/World.ts` holds, or a guest
(`packages/world/guests/Guest.ts`).

After a change to a shader or a pass, `tools/world/verify-compiles.mjs` has the pages compile all of them
and takes no turn on the card. Whatever renders needs a machine with WebGPU and takes the GPU lock itself.

## Where to look

- The structure: `ARCHITECTURE.md`. Every page: `docs/README.md`. What a file does: its header
  comment, or `node tools/repo/code-map.mjs`.
- Which tool answers a question: `docs/reference/tools.md`; a tool's manual: `--help`, which never
  renders. Look there before you write a script. A command that renders runs under
  `tools/kit/gpu-lock.mjs`, and a long wait through `tools/kit/job.mjs`.
- A method for a kind of work: `skills/`, with this project's facts in `docs/bindings/`.

Write each fact in one place, as it stands now; what was tried and dropped goes in the commit
message. When a mistake comes back, make it impossible in the code or the types before you write a
check, and a check before a rule here. This file stays under 80 lines.
