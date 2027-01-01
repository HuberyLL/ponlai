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

Ponlai is a physically based render pipeline for the web, built on WebGPU. This
repository holds it together with what a game world is made of: an open world that streams in as you
walk, plants, grounds, buildings, people and animals grown from numbers, captured human motion, a
camera system, an interface system and the minds of NPCs.

The picture above and the film below show the first scene made with it, a small island, which later
versions no longer hold (it is kept under the tag `old-picture`).

<!-- markdownlint-disable-next-line MD034 -->
https://github.com/user-attachments/assets/3d383d7f-1f63-4c0b-93e5-de34c9e9061d

## Features

### Rendering

- **Light**: sun, sky, lamps and the light things pass on to each other, worked out and never set by hour
  or weather; haze, gloss, wet and dry surfaces
- **Sky**: clouds grown from moist air, day and night, a real star catalogue, the moon and the Milky Way,
  lightning, rainbows and halos
- **Water**: waves in every weather, surf, foam, rivers, brooks and falls, wet shores
- **Detail**: any mesh, however fine, cut into small blocks, of which the graphics card picks what a pixel
  can tell apart
- **Effects**: fire, smoke, dust, sparks and spells, all by one law
- **Upscaling**: FSR 3
- **Makers**: plants, grounds, rocks, sea floors, buildings and things people use, grown from numbers

### Built for AI agents to iterate on their own

- **Pictures without a person**: one command takes a picture of the open world from anywhere, at any hour
  and in any weather, or a film of a way through it.
- **Tools**: the agent compares pictures before and after a change, tells how steady a moving picture is,
  and breaks down the GPU's time by pass itself, without a person looking at the screen.
- **Skills**: written workflows for the agent, from matching a look to reference images to verifying,
  profiling and debugging a change.

## Why Ponlai

Ponlai aims to let anyone working with an AI coding agent create game visuals on par with AAA games
and film. The render pipeline gives the agent a physically based foundation, the skills teach it the
craft of making game visuals, from art to engineering, and the tools let it see, compare and measure
its results, so it can check its own work.

## Status

There is no game to play yet: each part has a page of its own, and the page at `/` lists them. The open
world and the pages of the render pipeline's parts draw data that is made on your own machine first and is
not in the assets (`tools/world/`; [the parts' pages](docs/reference/url-options.md#the-parts-pages)).

## Quick start

You need Node.js 26 and a browser with WebGPU support, such as a recent Chrome or Edge.

```bash
git clone https://github.com/HuberyLL/ponlai.git
cd ponlai
npm ci
npm run dev
```

Then open <http://127.0.0.1:5190/>. The first time the dev server starts, it downloads the assets
(sky data, people and their motion) into `public/`, which git ignores.

Pages to try:

| Address | What you see |
| --- | --- |
| <http://127.0.0.1:5190/> | The list of the pages |
| <http://127.0.0.1:5190/world.html?world=plain> | The open world's frame on a small land made as the page opens, without a cooked file |
| <http://127.0.0.1:5190/cameras.html> | The camera system: every view and move, in a yard with two people |
| <http://127.0.0.1:5190/create.html> | Making a person: face, body, skin, hair and clothes, once their files are made |
| <http://127.0.0.1:5190/adept.html> | An adept to steer: flight, a sword to ride, spells, and another who fights back |
| <http://127.0.0.1:5190/motions.html> | People moving in every way of the motion library |
| <http://127.0.0.1:5190/beasts.html> | Beasts of legend walking, running and flying by themselves, once their bodies are made |
| <http://127.0.0.1:5190/world.html> | The open world, to walk through, once its land is made |

See [URL options](docs/reference/url-options.md) for every option.

## Work with it

To start a project of your own, clone this repository: the packages are not on npm. The agent skills work
in any project ([see below](#agent-skills)).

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
and the systems beside it (motion, adepts, cameras, sound, interface, terrain, the state of a world), the open world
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
  engine and terrain, the motion, camera, sound, interface and world-state systems, the pages, the tools, the skills and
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
