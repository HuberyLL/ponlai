# Binding: writing tools and checks

This project's facts for the skill
[`writing-tools-and-checks`](../../skills/writing-tools-and-checks/SKILL.md). Each section is named
after the step of the skill that reads it. A project of your own copies the section names and fills
in its own facts.

The rules every tool follows are in `AGENTS.md`; this page gives the
facts a tool is built on.

Contents:

- [Index](#index)
- [Manual](#manual)
- [Build](#build)
- [Prove](#prove)
- [Checks](#checks)
- [Register](#register)

## Index

- `docs/reference/tools.md` indexes the tools by question, one table per group. Each tool's manual
  is its header: `node <tool> --help`, `--help --full` for the whole header, and
  `uv run <tool>.py --help` for a Python tool. Never start a GPU tool to see its options.
- `node tools/repo/code-map.mjs` lists every file with its header's first line, the tools included.
- Views by name: `tools/world/views.json`, jobs of `tools/world/look.mjs`.
- A one-off script stays in the task's folder under the git-ignored `artifacts/`; a tool goes in
  `tools/`, in its group: `kit/` (generic, no part of this project named), `render/`, `camera/`, `terrain/`, `world/`, `state/`, `motion/` (the library people move by), `people/` (how the people are made), `repo/` (the repository's own
  checks). The tools of the game's content and minds are in `game/tools/`.

## Manual

- The header comment is the manual, in the skill's order. A section heading is a capitalised phrase
  that ends in a colon at the start of a comment line. A section ends at a blank comment line. The
  sections are `Usage:` with the command written from the repository's root, `Options:` (or
  `Options: none.`), then output, GPU lock and browser, cost and `Exit codes:`.
- The header stays within 120 lines. A
  longer explanation goes to a page under `docs/reference/` that the header links
  (`tools/kit/gpu-lock.mjs` and `docs/reference/gpu-lock.md`).
- An entry tool (a tool you run directly) imports `import '../kit/help.mjs';` first (the path from
  its folder). On `--help`, that module prints the first line, the Usage and the Options and exits
  before any other import runs; `--help --full` prints the whole header. The other imports still
  resolve first, so `--help` needs the dependencies installed (`npm ci`). A Python tool's manual is
  its module docstring, and right after it, before any other import or a re-exec, it calls the same
  helper:

  ```python
  sys.path.insert(0, str(Path(__file__).resolve().parent))  # the path to tools/kit/
  from help import answer_help  # noqa: E402

  answer_help(__file__)
  ```

- A file is an entry tool if its header has a `Usage:` section, it exports nothing, or it runs only
  when called (`resolve( process.argv[ 1 ] ) === fileURLToPath( import.meta.url )`); a Python file,
  if its docstring has `Usage:` or no other tool imports it. Anything else is a module, whose header
  still opens with one sentence.

## Build

Shared modules, used instead of copies:

- `tools/kit/capture-browser.mjs` (the browser, warm profiles, a place among the open pages, readiness,
  pictures of a page), `tools/kit/pixels.py` (image metrics), `tools/kit/gpu-lock.mjs`,
  `tools/kit/job.mjs`, `tools/kit/qos.mjs`, and `tools/kit/gentle-pages.mjs` (`chromium` for a tool
  that launches its own browser).
- CPU-heavy node tools import `qos.mjs` first. Python tools declare their dependencies inline (PEP
  723) and run with `uv run`.

Output and exit codes: files under `artifacts/` (images, JSON) with a short summary on stdout; exit
0 passed, 1 failed, 3 contended (the GPU was busy, nothing measured), 4 the user is playing
(`docs/reference/gpu-lock.md`, While the user plays). A long tool prints progress
lines, so `node tools/kit/job.mjs wait` shows where it is.

The GPU lock (`docs/reference/gpu-lock.md`): a tool that renders takes it, shared for pictures
and films and exclusive for timing. Where it can, the tool holds the lock for one piece of
work at a time (`leaseGpuLock`), so that a long run gives way at its boundaries to a request ranked
before it. It never holds a slot while it does CPU work or waits for something else.

Readiness comes from the browser page, never from a wait of a fixed time. What a page offers a tool:

- The options in its address (`docs/reference/url-options.md`), by which its state is set.
- On the pages of the open world and of the render pipeline's parts, one handle that takes a job and
  answers once the picture is done (`window.__WORLD__` in `demos/open/Boot.ts`, `window.__WOOD__` and
  the others in `demos/scenes/`).
- On the camera and motion pages, the handle and the diagnostics that `tools/project.mjs` names (`page`),
  with `loop.step( ... )`, which goes through the page frame by frame (`tools/camera/film.mjs`). Before the
  first reading, `waitForScene` (`tools/kit/capture-browser.mjs`).

A tool that needs more from a page adds it to that page's handle, never a global of its own.

The one configuration file is `tools/project.mjs`. A kit tool (`tools/kit/`) takes these from it and
never writes them in its code: the names of the app's globals (`page`), its output folders
(`output`), the names it shares on the machine (`machine`: the GPU lock, the jobs' registry, the
temp folders' prefix) and the project's `name`. Outside `tools/kit/`, it imports only this file. A
kit Python tool reads it through `tools/kit/project.py`.
Environment variables keep their `PONLAI_` names. The members that a kit tool uses are names in its
code, and the page implements them: on the handle `renderer.info.frame`, `loop.start()`, `loop.stop()`,
`loop.running` and `loop.step( ... )`; on the diagnostics `frame`.

White-box access: a tool may import any layer's modules and run scripts in the page
(`ARCHITECTURE.md`, rule 10).

## Prove

- Planted faults kept runnable: `node tools/motion/verify-moves.mjs --faults`, through
  `tools/kit/planted-faults.mjs`.
- A lint rule's fixture: `tools/repo/lint/fixtures/<rule>.ts`, linted as if it were a file where
  the rule applies. Its rule must report every line marked `// reported` and nothing else
  (`tools/repo/verify-lint.mjs`). Write the fixture from the file as it was before a real fix.
- Compare a replacement of a tool with the old one on the same views.

## Checks

- The order of remedies: make the mistake impossible in the architecture, then in the types, then a
  lint rule, then a check, and a written rule last. A check says in its failure what to write
  instead. The mistake a rule came from goes in the commit message that adds it. The
  rules' full text: `docs/reference/architecture-rules.md`.
- Lint rules: `tools/repo/lint/plugin.mjs` (its header lists them, how to add one and how an
  exception is written: a disable comment naming the rule and a reason; a comment that no longer
  suppresses anything is an error), scoped in `eslint.config.mjs`, each with a fixture.
- Every commit: `npm run check` (`tools/check.mjs`; its header lists the checks). A check joins
  that list if it needs no GPU, takes a few seconds and the whole list stays under a minute. A
  check's planted faults run by hand
  (`--faults`), when the check is written or changed.
- What renders is compared and timed by `tools/kit/finish.mjs`; what else to look at is in the binding of
  `verifying-rendering-changes` (Kinds).
- Lists of known exceptions only shrink, and an entry that is no longer needed fails the check:
  `KNOWN` in `tools/repo/verify-layers.mjs`.

## Register

- A new entry tool gets a line in `docs/reference/tools.md` under its group, by its question.
- A new check that needs no GPU is added to `tools/check.mjs`'s list and its header.
