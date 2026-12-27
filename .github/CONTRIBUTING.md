# Contributing to Ponlai

Thank you for your interest in Ponlai. This page says how to ask a question, report a bug and send
a change. Everyone who takes part follows the [Code of Conduct](CODE_OF_CONDUCT.md) (also in
[Chinese](https://www.contributor-covenant.org/zh-cn/version/2/1/code_of_conduct/)).

Write issues, discussions and pull requests in English or Chinese.

## Ask a question or share an idea

Ask questions, show what you made with the render pipeline or the tools, and float ideas in
[Discussions](https://github.com/HuberyLL/ponlai/discussions). Issues are for bugs and for concrete
requests.

## Report a bug

Open an issue with the bug form. Say what you saw and what you expected, the page's URL with its
options, your browser, its version, your GPU and your operating system. A screenshot helps for
anything on screen.

Report a security issue privately, as [Security](SECURITY.md) says, never in a public issue.

## What can be contributed

Changes are welcome to everything under the MIT License: the render pipeline, the open world's engine,
the terrain, motion, camera and interface systems, the pages, the tools, the skills and the docs.

The game's content is not open to outside changes: `packages/island/` (but its `look/`),
`packages/npc/`, `tools/island/`, `tools/npc/` and the assets. A pull request that changes them is
closed. Bug reports and ideas about them are welcome all the same.

## Before you start a change

For anything larger than a small fix, open an issue or a discussion first, so that we can agree on
the approach before you spend time on it.

## Set up

Follow the README's [Quick start](../README.md#quick-start). The checks and tools need a few more
programs: [lychee](https://lychee.cli.rs/) for the docs lint, [uv](https://docs.astral.sh/uv/) for
the Python tools, and Playwright's Chromium for captures:

```bash
npx playwright install chromium
curl -LsSf https://astral.sh/uv/install.sh | sh
```

Install lychee as its page says for your system.

## Make a change

1. Fork the repository and create a branch from `main`.
2. Follow the project's rules: [AGENTS.md](../AGENTS.md) lists them. It is written for AI coding
   agents, and every change follows it. Read the module's header comment before you change the
   module: it holds the module's rules and their reasons. Update it with the module's behaviour.
3. Follow the code style of three.js: tabs, spaces inside parentheses and brackets, and English
   comments that explain why.
4. Run the commit-time checks. They take seconds and need no GPU:

   ```bash
   npm run check
   ```

   The pull request's CI runs `npm run check -- --full`, which adds the docs lint
   (`npm run lint:docs`, which needs [lychee](https://lychee.cli.rs/)) and the production build.
5. If your change affects rendering, run `node tools/kit/finish.mjs` on a machine with WebGPU: it runs the
   checks for it ([AGENTS.md](../AGENTS.md#checks-that-render)) and compares captures from before
   and after your change ([Verifying rendering changes](../skills/verifying-rendering-changes/SKILL.md)). If
   you cannot run them, say so in the pull request.

If you work with an AI coding agent, have it read `AGENTS.md` first. You remain responsible for
every line you send.

### Commits

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/):
`type(scope): summary`, in lower case, in the imperative, with no full stop, then a body that says
why. The types are `feat`, `fix`, `perf`, `refactor`, `style`, `test`, `docs`, `build`, `ci`,
`chore` and `revert`.

### Assets and third-party code

- Assets never go into git. If your change needs a new texture, model or other file to test or show the
  technology, describe it in the pull request with its source and licence; the maintainer publishes it
  in a new asset release.
- Third-party code opens with a `/*! ... */` notice that names its source and carries its SPDX
  copyright and licence tags. Its licence must let it ship in an MIT project and in
  commercial work: a permissive licence
  such as MIT, BSD, zlib or Apache-2.0, never a copyleft one such as the GPL. The licence texts are
  in `LICENSES/`, and [Credits](../CREDITS.md) lists the sources that ask for a credit.

## Send a pull request

- Keep a pull request to one change, and say what it changes and why.
- For a change that is visible on screen, include before and after screenshots of the same view.
- Fill in the pull request's checklist.
- The CI must pass. A first-time contributor's CI starts once the maintainer approves it.

The maintainer reviews the pull request and merges it.

## Licence

Your contribution is released under the MIT License ([LICENSE](../LICENSE)), as the part of Ponlai it
belongs to is. You keep its copyright.
