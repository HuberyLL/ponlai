<!-- markdownlint-disable MD033 MD041 -->
<div align="center">

<img src="https://github.com/user-attachments/assets/3e5ff102-f817-4f03-9ffe-b141263a4218"
  alt="An island drawn with Ponlai in the afternoon, at sunset and at midnight" width="100%">

# Ponlai

**A physically based render pipeline for cinematic game visuals in the browser.**

**English** | [简体中文](README.zh-CN.md)

[![Check](https://github.com/HuberyLL/ponlai/actions/workflows/check.yml/badge.svg)](https://github.com/HuberyLL/ponlai/actions/workflows/check.yml)
[![Licence: MIT, content PolyForm Noncommercial](https://img.shields.io/badge/licence-MIT%20%2B%20noncommercial%20content-blue)](LICENSE)
[![three.js r187](https://img.shields.io/badge/three.js-r187-black?logo=threedotjs)](https://threejs.org/)
[![WebGPU](https://img.shields.io/badge/WebGPU-required-005a9c)](https://www.w3.org/TR/webgpu/)
[![Node.js 26](https://img.shields.io/badge/Node.js-26-5fa04e?logo=nodedotjs&logoColor=white)](https://nodejs.org/)

</div>
<!-- markdownlint-enable MD033 -->

Ponlai is a physically based render pipeline for the web, built on three.js and WebGPU. This
repository holds it together with what a game world is made of: an open world that streams in as you
walk, plants, grounds, buildings, people and animals grown from numbers, captured human motion, a
camera system, an interface system and the minds of NPCs.

The picture above and the film below show the first scene made with it, a small island, which later
versions no longer hold (it is kept under the tag `old-picture`).

<!-- markdownlint-disable-next-line MD034 -->
https://github.com/user-attachments/assets/3d383d7f-1f63-4c0b-93e5-de34c9e9061d

## Features

### Rendering

- **Ocean**: FFT waves, shoreline waves, foam, refraction, a planar reflection of the sky and the land
- **Sky**: physically based atmosphere, volumetric clouds and cloud shadows, day-night cycle, a
  night sky with a real star catalogue and the moon
- **Lighting**: soft sun shadows, ambient light probes with bounced light, clustered local
  lights, GTAO, god rays
- **Fog**: volumetric distance and height fog
- **Vegetation**: instanced plants with LOD, animated by the wind
- **Post-processing**: auto exposure with the Purkinje shift, local tone mapping, LUT colour
  grading, physically based bloom, TAA, FSR upscaling, dynamic resolution

### Built for AI agents to iterate on their own

- **Reproducible frames**: a paused page renders the same frame on every load, within a measured
  tolerance, so an agent can prove a change did what it meant, and nothing else, by comparing
  screenshots.
- **Tools**: the agent captures and compares screenshots, measures frame time and breaks down GPU
  time by render pass itself, without a person looking at the screen.
- **Skills**: written workflows for the agent, from matching a look to reference images to verifying,
  profiling and debugging a change.
- **Frame graph**: every render pass declares the render targets it reads and writes, so the agent
  can add or change a pass without breaking the others.

## Why Ponlai

Ponlai aims to let anyone working with an AI coding agent create game visuals on par with AAA games
and film. The render pipeline gives the agent a physically based foundation, the skills teach it the
craft of making game visuals, from art to engineering, and the tools let it see, compare and measure
its results, so it can check its own work.

## Status

Ponlai is tuned and tested on the ultra quality preset at native 4K, in clear and fair weather at
every time of day, from day through sunset to night. The high, medium and low presets (`?quality=`)
upscale from a lower resolution and turn settings down. The other weathers
(`cloudy`, `overcast`, `rain`, `storm`, `fog`) still load, but they have not been tuned recently and
may look worse or run slower. There is no game to play yet: each part has a page of its own, and the
page at `/` lists them. A new light, sky and water, made to the level of film, stand beside the older
ones on pages of their own until they take their place. Those pages, and the open world, draw data that
is made on your own machine first and is not in the assets ([the test
scenes](docs/reference/url-options.md), `tools/world/`).

## Quick start

You need Node.js 26 and a browser with WebGPU support, such as a recent Chrome or Edge.

```bash
git clone https://github.com/HuberyLL/ponlai.git
cd ponlai
npm ci
npm run dev
```

Then open <http://127.0.0.1:5190/>. The first time the dev server starts, it downloads the assets
(textures, sky data, people and their motion) into `public/`, which git ignores.

Pages to try:

| Address | What you see |
| --- | --- |
| <http://127.0.0.1:5190/> | The list of the pages |
| <http://127.0.0.1:5190/scenes.html?scene=sea&weather=fair&preset=sunset> | A test scene of the render pipeline (`ball`, `empty`, `sea` or `plants`) at sunset |
| <http://127.0.0.1:5190/cameras.html> | The camera system: every view and move, in a yard with two people |
| <http://127.0.0.1:5190/create.html> | Making a person: face, body, skin, hair and clothes, once their files are made |
| <http://127.0.0.1:5190/motions.html> | People moving in every way of the motion library |
| <http://127.0.0.1:5190/world.html> | The open world, to walk through, once its land is made |

See [URL options](docs/reference/url-options.md) for every option.

## Use Ponlai in your own project

To start a new project, copy [the blank project](templates/blank/README.md): a minimal scene with
the sky, sea, lighting and post-processing around a single rock for you to replace, with the tools
set up and the assets included. From your clone of this repository:

```bash
node tools/repo/assets.mjs pull
cp -RL templates/blank ~/my-project
cd ~/my-project
npm install
npm run dev
```

`cp -RL` follows the template's symbolic links, so the copy includes the render pipeline, the
tools and the assets, and runs on its own. Its README explains each file, how to choose a look and
how to set up the tools.

To add the tools to an existing project, see [the tools' README](tools/kit/README.md). The agent
skills work in any project ([see below](#agent-skills)).

To work on Ponlai itself, [Joining in](.github/CONTRIBUTING.md) lists the extra programs the checks
and tools need.

### Agent skills

Each skill is a general workflow that works in any project; your project's specifics go in a
separate binding file next to it (this repository's are in `docs/bindings/`). One of them is about
the look: [Fitting a look to reference images](skills/fitting-a-look-to-reference-images/SKILL.md)
tunes exposure, lighting, fog and colour grading until your renders match your own reference images,
while materials keep their real values.

The others cover verifying changes, measuring performance, debugging visual artifacts and frames
that differ between runs, and writing shaders, tools and docs (see Skills in [the docs
index](docs/README.md)).

To install them in Claude Code:

```bash
claude plugin marketplace add HuberyLL/ponlai --sparse .claude-plugin plugins skills
claude plugin install ponlai@ponlai
```

Update them with `claude plugin marketplace update ponlai`. For other agents, copy a skill's folder
into the agent's skills directory. Either way, write your own binding file with the same sections
as this repository's.

## Structure

The code is organised in four layers, from the bottom up: the render pipeline (`packages/render/`)
and the systems beside it (motion, cameras, interface, terrain, the state of a world), the open world
(`packages/world/`, with `packages/figure/`), the game's content and its NPCs' minds (`game/`), and the
pages (`demos/`). Each layer
imports only from the layers below it. [Architecture](ARCHITECTURE.md) describes the layers, how data flows
through them and the rules that span them, and [the docs index](docs/README.md) lists every page.

## Contribute

GitHub is Ponlai's community for now, in English or Chinese. Found a bug or want one concrete thing?
Open an [issue](https://github.com/HuberyLL/ponlai/issues). Questions, ideas, what you made, or just a
chat: [Discussions](https://github.com/HuberyLL/ponlai/discussions). Code is welcome for everything
under the MIT License; [Joining in](.github/CONTRIBUTING.md) is one short page.

## Licence

Ponlai is in two parts, each with a licence of its own ([LICENSE](LICENSE)):

- **The technology is open source, under the MIT License**: the render pipeline, the open world's
  engine and terrain, the motion, camera, interface and world-state systems, the pages, the tools, the skills and
  the documentation. Use it in anything, commercial work included.
- **The game's content is source-available, under the
  [PolyForm Noncommercial License 1.0.0](LICENSES/PolyForm-Noncommercial-1.0.0.txt)**: everything
  in `game/` (the plants, grounds, buildings and animals, the NPCs' minds and their tools), and Ponlai's
  own files in the assets release. You may study it,
  change it, make mods and share them, for any noncommercial purpose. To sell it or use it in
  commercial work, ask first.

This is a summary; the licences' texts decide. What was published under the MIT License before stays
under it.

The licences do not grant the use of the name Ponlai (蓬莱): a modified version is welcome under a
name of its own. Third-party code, fonts and assets keep their own licences; [Credits](CREDITS.md)
lists them.
