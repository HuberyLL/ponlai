# Documentation

Every page of the documentation, the skills and the rules files. The project's structure is in
[ARCHITECTURE.md](../ARCHITECTURE.md); the third-party sources whose licences ask for a credit are
in [CREDITS.md](../CREDITS.md).

Contents: [Rules files](#rules-files), [Skills](#skills), [Reference](#reference).

## Rules files

The rules an agent or a contributor follows, loaded as the work reaches their folder.

- [AGENTS.md](../AGENTS.md): the index and the rules every change follows.
- [The render pipeline's rules](../packages/render/AGENTS.md): the shader and pass rules of
  `packages/render/` and `packages/world/`.
- [The content's rules](../game/content/AGENTS.md): content told in numbers.
- [The tools' rules](../tools/AGENTS.md): what a new tool in `tools/` does first.
- [Joining in](../.github/CONTRIBUTING.md): where to report, ask and chat, and how to send a change.

## Skills

Methods for one kind of task, each with this project's facts in its binding (`docs/bindings/`).

- [Building motion libraries](../skills/building-motion-libraries/SKILL.md)
  ([binding](bindings/building-motion-libraries.md)): characters that move as people do, from
  captured motion chosen moment by moment.
- [Diagnosing nondeterministic frames](../skills/diagnosing-nondeterministic-frames/SKILL.md)
  ([binding](bindings/diagnosing-nondeterministic-frames.md)): a frame that differs between runs of
  the same build.
- [Diagnosing visual defects](../skills/diagnosing-visual-defects/SKILL.md)
  ([binding](bindings/diagnosing-visual-defects.md)): the cause of something wrong on screen.
- [Fitting a look to reference images](../skills/fitting-a-look-to-reference-images/SKILL.md)
  ([binding](bindings/fitting-a-look-to-reference-images.md)): the lighting, atmosphere and
  post-processing values that bring a frame close to the reader's own reference images, what to
  check first when a frame looks wrong, and a material's real values.
- [Measuring performance changes](../skills/measuring-performance-changes/SKILL.md)
  ([binding](bindings/measuring-performance-changes.md)): whether a change is faster, and where a
  frame's time goes.
- [Verifying rendering changes](../skills/verifying-rendering-changes/SKILL.md)
  ([binding](bindings/verifying-rendering-changes.md)): proving a change did what was meant and
  nothing else.
- [Writing docs and skills](../skills/writing-docs-and-skills/SKILL.md)
  ([binding](bindings/writing-docs-and-skills.md)): where each text lives and how it is kept true.
- [Writing tools and checks](../skills/writing-tools-and-checks/SKILL.md)
  ([binding](bindings/writing-tools-and-checks.md)): a tool, its manual, and a check proved by its
  planted fault.
- [Writing TSL and passes](../skills/writing-tsl-and-passes/SKILL.md)
  ([binding](bindings/writing-tsl-and-passes.md)): shaders, compute kernels, passes and GPU buffers
  on three.js without the failures that give no error; the binding says what of it holds here, where the
  shaders are WGSL.

## Reference

Facts to look up.

- [URL options](reference/url-options.md): the pages' URL options and what a tool finds on each page.
- [Tools](reference/tools.md): the index of the tools in `tools/`, by the question each answers;
  each tool's manual is its header (`node <tool> --help`).
- [GPU lock](reference/gpu-lock.md): the lock every tool that renders takes, long jobs and waiting,
  process priority and headed runs.
- [Architecture rules](reference/architecture-rules.md): the rules across the layers in full, each
  with why it holds, what enforces it and the mistake it came from.
- [GPU behaviour](reference/gpu-behaviour.md): what WebGPU, WGSL and three.js do that the code is
  written around, and how to upgrade three.js; read it before writing a shader or a pass.
- [Glossary](reference/glossary.md): the project's own terms.
- [The sound system](../packages/sound/README.md): how a game says what sounds, and what is made of it on
  the way to the ear.
- [The state of a world](../packages/state/README.md): how a game keeps what is so in its world,
  changes its rules under old saves and sends people to another world.
