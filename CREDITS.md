# Credits

Ponlai's own technology is MIT and its game content PolyForm Noncommercial (`LICENSE`). This page lists the third-party
sources whose licences ask for a notice or a credit. The repository follows the
[REUSE specification](https://reuse.software/spec-3.3/): a file holding third-party code carries
that code's SPDX copyright and licence tags in its `/*! */` notice, `REUSE.toml` covers the files
that carry none, and `LICENSES/` holds the text of every licence used, named by its SPDX id. A
production build keeps the notices in the bundle and copies this page, `LICENSE`, `LICENSES/`, the
fonts' licences and those of the bundled npm packages (`dependencies.md`) into `dist/licenses/`.
Papers, talks and techniques are credited in a comment where they are used.

<!-- REUSE-IgnoreStart -->

## Adapted code

All MIT ([`LICENSES/MIT.txt`](LICENSES/MIT.txt)) but for the last; each adapted file names its source
and carries the notice.

- [tidewater](https://github.com/dgreenheck/tidewater), by Daniel Greenheck: © 2026 DRG Software
  Solutions LLC. The ocean, the water, the sky, the clouds, the haze and the post-processing, in
  `packages/render/`, the shore's waves (`packages/render/ocean/ShoreWaves.ts`,
  `ShoreWaveField.ts`), the beaches' surf (`packages/render/ocean/Surf.ts`) and its foam
  (`packages/render/ocean/SurfFoam.ts`).
- [squirrel-view](https://github.com/Zambrini/squirrel-view-opus-5-6), by Zambrini: © 2026 Zambrini.
  The bending of a leaf's sheet and its veins (`packages/render/vegetation/grown/Blade.ts`,
  `Paint.ts`).
- [threejs-fire-pro](https://github.com/dgreenheck/threejs-fire-pro), by Daniel Greenheck: © 2026
  Daniel Greenheck. The campfire's flame and smoke (`packages/render/fire/`), and the simulation they
  are baked from (`tools/render/bake-campfire.mjs`).
- [three-geospatial](https://github.com/takram-design-engineering/three-geospatial), by Shota
  Matsuda: © 2024 Shota Matsuda. The lunar disk (`packages/render/sky/NightSky.ts`).
- [a-starry-sky](https://github.com/Dante83/a-starry-sky), by David Evans: © 2018-2026 David Evans.
  Earthshine (`packages/render/sky/NightSky.ts`).
- [Hash without Sine](https://www.shadertoy.com/view/4djSRW), by David Hoskins: © 2014 David
  Hoskins. Hashes in `packages/render/materials/CloudNoise.ts` and `packages/render/ocean/Water.ts`.
- `LightningStrike.js`, by yomboprime, from the three.js examples as kept in
  [three-stdlib](https://github.com/pmndrs/three-stdlib): © 2010-2023 three.js authors,
  © 2021-2023 Poimandres. The lightning channel (`packages/render/weather/LightningStrike.ts`).
- [VolumetricCloudsCS1](https://github.com/anthonytoumaibrahim/VolumetricCloudsCS1), by Anthony
  Ibrahim: © 2026 Anthony Ibrahim. Lightning, rain curtains and the rainbow's bake, in
  `packages/render/sky/`, `packages/render/weather/Lightning.ts` and
  `tools/render/bake-rainbow-table.mjs`. Its licence's exception covers light halo shaders, which
  Ponlai does not use.
- [threejs-conference](https://github.com/ektogamat/threejs-conference), by Anderson Mancini and
  Sunag: © 2026 Anderson Mancini and Sunag; the same pattern in the three.js example
  `webgpu_compute_particles_rain.html`, © 2010-2026 three.js authors. Collision rain
  (`packages/render/weather/RainCollision.ts`, `RainDrops.ts`).
- AMD FidelityFX Super Resolution 1, through three.js's `FSR1Node`: © 2021 Advanced Micro Devices,
  Inc., © 2010-2026 three.js authors. `packages/render/post/FSR.ts`.
- three.js's `PMREMGenerator` and `PMREMUtils`: © 2010-2026 three.js authors. The environment's GGX
  prefilter (`packages/render/sky/Prefilter.ts`).
- [AMD FidelityFX SDK](https://github.com/GPUOpen-LibrariesAndSDKs/FidelityFX-SDK) 2.3.0, FSR 3
  upscaler: © 2026 Advanced Micro Devices, Inc. (the MIT section of the SDK's licence).
  `packages/render/post/fsr3/`.
- [meshoptimizer](https://github.com/zeux/meshoptimizer), by Arseny Kapoulkine, bundled from three's
  `examples/jsm/libs/meshopt_simplifier.module.js`: © 2016-2026 Arseny Kapoulkine. The detail
  system (`packages/render/detail/`) uses it, with `meshopt_clusterizer.module.js` beside it.
- [Precomputed Atmospheric Scattering](https://github.com/ebruneton/precomputed_atmospheric_scattering),
  by Eric Bruneton: © 2017 Eric Bruneton, BSD-3-Clause
  ([`LICENSES/BSD-3-Clause.txt`](LICENSES/BSD-3-Clause.txt)). The tables of the sun's spectrum and of
  what ozone takes of it (`packages/render/clouds/ClearSky.ts`).

## Assets

Not in the repository: they ship in the assets release that `assets.lock.json` names, at the paths
given in `public/` (`tools/repo/assets.mjs`). A file made by a tool says how in the tool's header.
Ponlai's own work in them is game content; in the releases up to `assets-2026.12.18.8` it is MIT.

- *CGI Moon Kit*, Ernie Wright, NASA's Scientific Visualization Studio,
  [SVS 4720](https://svs.gsfc.nasa.gov/4720/), public domain; credit: NASA's Scientific
  Visualization Studio. `public/sky/moon/`.
- *Deep Star Maps 2020*, [SVS 4851](https://svs.gsfc.nasa.gov/4851), with the credit line it asks
  for: NASA/Goddard Space Flight Center Scientific Visualization Studio. Gaia DR2: ESA/Gaia/DPAC.
  `public/sky/milkyway.png`.
- *The Bright Star Catalogue*, 5th Revised Ed., D. Hoffleit and W. H. Warren Jr. (1991),
  Astronomical Data Center, NASA Goddard Space Flight Center, from the CDS catalogue
  [V/50](https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50), no licence stated; the CDS asks for an
  acknowledgement, which this is. `public/sky/stars.bin`.
- *RoboMoCap*, BitRobot, [huggingface.co/datasets/BitRobot/robomocap](https://huggingface.co/datasets/BitRobot/robomocap)
  ([arXiv 2611.10994](https://arxiv.org/abs/2611.10994)), [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/):
  `public/characters/motions/man.motion`, `woman.motion`, `man.more.motion` and `woman.more.motion`
  are built from its takes, and part of `work.motion` (the lifting of logs, and work at the ground),
  which `tools/motion/library.json` names; changed: cut, low-passed, the hands, the feet and the
  floor put right, and fitted to one skeleton.
- *Open Motion Project* by ACCAD/The Ohio State University,
  [accad.osu.edu](https://accad.osu.edu/research/motion-lab/system-data), licensed under a
  [Creative Commons Attribution 3.0 Unported License](https://creativecommons.org/licenses/by/3.0/): the
  running and some of the walking and turning of `public/characters/motions/man.motion`,
  `woman.motion`, `man.more.motion` and `woman.more.motion`, and the fighting of `feats.motion`, whose
  takes `tools/motion/library.json` names; changed: cut, low-passed, the hands, the feet and the floor put right, fitted to one skeleton,
  and a run gone on with by its last stride.
- *Microsoft Rocketbox Avatar Library*, Copyright (c) Microsoft Corporation,
  [github.com/microsoft/Microsoft-Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT
  ([`LICENSES/MIT.txt`](LICENSES/MIT.txt)): the talking, listening, idling, sitting at a table and most of the
  moods of `man.more.motion` and `woman.more.motion`, and some leaning in `feats.motion`; changed: the joints' axes found,
  low-passed, fitted to one skeleton, a round of walking gone on with, and those who sit put together from its pieces.
- *The 100STYLE Dataset*, Ian Mason, Sebastian Starke and Taku Komura ("Real-Time Style Modelling of Human Locomotion via
  Feature-Wise Transformations and Local Motion Phases", 2022), [doi.org/10.5281/zenodo.8127870](https://doi.org/10.5281/zenodo.8127870),
  CC-BY-4.0: `public/characters/motions/manners.motion`, whose takes `tools/motion/library.json` names; changed: cut, low-passed,
  fitted to one skeleton.
- *Full Body Motion Capture of Single Individuals Following External Perturbations from Different Directions*, Thomas Chatagnon,
  [doi.org/10.5281/zenodo.10512652](https://doi.org/10.5281/zenodo.10512652), CC-BY-4.0: those who are pushed and catch
  themselves in `feats.motion`; changed: joints found from the markers, cut, low-passed, fitted to one skeleton.
- *Motion Capture Benchmark of Industrial Tasks for Ergonomic Assessment and European Historic
  Crafts*, Olivas-Padilla, Manitsaris, Glushkova and Menychtas,
  [doi.org/10.5281/zenodo.6472155](https://doi.org/10.5281/zenodo.6472155), CC-BY-4.0: part of
  `public/characters/motions/work.motion` (the work at the ground of the mastic growers), whose takes
  `tools/motion/library.json` names; changed: cut, low-passed, the hands, the feet and the floor put
  right, and fitted to one skeleton.
- *Motion Capture footage by Haley Tuffles*, [haleytuffles.com](https://haleytuffles.com/motioncapture), free to use,
  personally or commercially: `public/characters/motions/blows.motion`, whose takes `tools/motion/library.json` names;
  changed: cut, low-passed, the feet and the floor put right, fitted to one skeleton.
- *Mixamo*, Adobe, [mixamo.com](https://www.mixamo.com), under Adobe's terms, which let its animations be used in a game but not be handed on
  as files of their own, nor be used to train a model: `public/characters/motions/weapons.motion`, whose takes `tools/motion/library.json` names;
  changed: parts of one movement joined, cut, low-passed, fitted to one skeleton. The file keeps these terms rather than Ponlai's.
- Some of the spells of `public/characters/motions/blows.motion`: the mage samples of Rapa Motion,
  [rapamotion.itch.io](https://rapamotion.itch.io/magesamples), royalty free; changed likewise.
- Those who fight in `public/characters/motions/bouts.motion`, whose takes `tools/motion/library.json` names; changed: read as one
  skeleton's joints, cut, low-passed, the feet and the floor put right, fitted to one skeleton. *Optical motion capture dataset of
  selected techniques in beginner and advanced Kyokushin karate athletes*, Agnieszka Szczęsna, Monika Błaszczyszyn and Magdalena
  Pawlyta (2021), [doi.org/10.1038/s41597-021-00801-5](https://doi.org/10.1038/s41597-021-00801-5), CC0-1.0; and *KickCap*, Joël Singer,
  [osf.io/pqnw5](https://osf.io/pqnw5), CC-BY-4.0.
- Those who dance in `public/characters/motions/dances.motion`, changed likewise: *A Multimodal Dataset of Traditional Lanna Dance*,
  Kitti Puritat, [doi.org/10.5281/zenodo.24150940](https://doi.org/10.5281/zenodo.24150940), CC-BY-4.0; and *EMOKINE*, Julia F.
  Christensen et al., [doi.org/10.5281/zenodo.7821844](https://doi.org/10.5281/zenodo.7821844), CC-BY-4.0.
- Some of `public/characters/motions/feats.motion`, changed likewise: *Environment-aware Motion Matching*, Jose Luis Ponton et al.,
  [doi.org/10.5281/zenodo.17220516](https://doi.org/10.5281/zenodo.17220516), CC-BY-4.0, one who carries a box, ducks,
  jumps, walks as between others and with something held to the shoulder; *FreeMotionPack1*, JBear Animation, [github.com/J-Beardmore/FreeMotionPack1](https://github.com/J-Beardmore/FreeMotionPack1),
  CC0-1.0, beckoning, halting and cheering; the mudra samples of Rapa Motion, [rapamotion.itch.io](https://rapamotion.itch.io/mudra-samples),
  free for personal and commercial work; and an axe swung, of the *Woodcutter Starter Kit*, Back Alley Technology,
  [backalleytechnology.itch.io](https://backalleytechnology.itch.io/woodcutter-starter-kit), free inside games and films; its own files
  may not be sold or shared again, so they are not here.
- *CMU Graphics Lab Motion Capture Database*, Carnegie Mellon University,
  [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu/), through Bruce Hahne's MotionBuilder-friendly BVH
  release: free for all uses, and it may be included in products but not resold directly, even
  converted. With the acknowledgement it asks for: the data used in this project was obtained from
  mocap.cs.cmu.edu; the database was created with funding from NSF EIA-0196217.
  The rest of `public/characters/motions/work.motion` and of `feats.motion` is built from its takes,
  which `tools/motion/library.json` names, and keeps these terms rather than Ponlai's.
- [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit), © 2020 USC Institute for Creative
  Technologies, MIT ([`LICENSES/MIT.txt`](LICENSES/MIT.txt)): the head of the mesh all people share
  and the ways faces differ, in `public/people/`.
- *Human Base Meshes* 1.4.1, Blender Studio,
  [blender.org](https://www.blender.org/download/demo-files/#assets), CC0-1.0: the body of that mesh,
  in `public/people/`.
- [SFHQ-T2I](https://github.com/SelfishGene/SFHQ-T2I-dataset), synthetic portraits of people who do not exist,
  MIT: the faces of `game/content/people/faces/` were fitted to some of them, as numbers.
- Cloud shape noise, © 2026 DRG Software Solutions LLC, from
  [tidewater](https://github.com/dgreenheck/tidewater) (`public/clouds/baseShape64.bin` at commit
  `4811ba4`), MIT: tidewater's credits say its cloud noise comes from the same holder's Sky Pro
  WebGPU and is published there under its MIT licence. `public/clouds/baseShape64.bin`.
- The bodies of the qilin, the dragon and the jingwei (`game/content/creatures/`) are changed from
  *Goat Model*, *Cat Model* and *Raven Model*, Lova Dahn, Sketchfab,
  [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/). Neither these models nor the bodies are
  in the repository.

## Fonts

From npm, shipped with their licence texts.

- *LXGW WenKai GB*, LXGW, from Fontworks' Klee One
  ([LxgwWenKaiGB](https://github.com/lxgw/LxgwWenKaiGB), npm `lxgw-wenkai-gb-web`), OFL-1.1:
  [`packages/ui/fonts/LXGWWenKaiGB.OFL.txt`](packages/ui/fonts/LXGWWenKaiGB.OFL.txt).
- *Ma Shan Zheng*, The MaShanZheng Project Authors
  ([googlefonts/mashanzheng](https://github.com/googlefonts/mashanzheng), npm
  `@fontsource/ma-shan-zheng`), OFL-1.1:
  [`packages/ui/fonts/MaShanZheng.OFL.txt`](packages/ui/fonts/MaShanZheng.OFL.txt).

<!-- REUSE-IgnoreEnd -->
