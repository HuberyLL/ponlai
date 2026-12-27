# Joining in

GitHub is where Ponlai's community lives for now. English and Chinese are both fine, and there is no
form to fill in.

- **[Issues](https://github.com/HuberyLL/ponlai/issues)** are for what can be done and closed: a bug, or
  one concrete thing you would like. For a bug, a screenshot and your browser and GPU help a lot.
- **[Discussions](https://github.com/HuberyLL/ponlai/discussions)** are for everything else: questions,
  ideas, what you made with it, or a chat.

Something that could harm people if it were public goes to **Report a vulnerability** on the
repository's Security tab, which only the maintainer reads.

## Sending code

Pull requests are welcome for everything under the MIT License: the render pipeline, the open world's
engine, the terrain, motion, camera and interface systems, the pages, the tools, the skills and the docs.
The game's content takes no outside changes: `packages/island/` (but its `look/`), `packages/npc/`,
`tools/island/`, `tools/npc/` and the assets. Bugs and ideas about it are welcome all the same.

- For anything big, say so in an issue or a discussion first, so that no work is wasted.
- Say what the change does and why; if it shows on screen, add a picture from before and after.
- Run `npm run check`. [AGENTS.md](../AGENTS.md) holds the project's rules; if you work with a coding
  agent, have it read them.
- Third-party code needs a permissive licence (MIT, BSD, zlib, Apache-2.0) and keeps its notice. Assets
  stay out of git: say where yours is from and under which licence.

What you send is released under the MIT License ([LICENSE](../LICENSE)), and you keep its copyright.

## Extra programs

The README's [Quick start](../README.md#quick-start) is enough to run the pages. Some checks and tools
also need [lychee](https://lychee.cli.rs/) (the docs' links), [uv](https://docs.astral.sh/uv/) (the
Python tools and the licence check) and Playwright's Chromium (captures):

```bash
npx playwright install chromium
```
