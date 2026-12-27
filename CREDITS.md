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
- Cloud shape noise, © 2026 DRG Software Solutions LLC, from
  [tidewater](https://github.com/dgreenheck/tidewater) (`public/clouds/baseShape64.bin` at commit
  `4811ba4`), MIT: tidewater's credits say its cloud noise comes from the same holder's Sky Pro
  WebGPU and is published there under its MIT licence. `public/clouds/baseShape64.bin`.
- The creatures' bodies (`game/content/creatures/`, `game/tools/creatures/`) are measured on, and
  pulled into shape from, models that are not in the repository, all
  [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/). The red fox: the
  bare body *Canine model*, Lova Dahn,
  [Sketchfab](https://sketchfab.com/3d-models/5e9bd77e509c4b58aebab6385feae68c), changed to the
  measures of a fox; the skull *Red Fox (Vulpes vulpes)*, rasmus_allesoee,
  [Sketchfab](https://sketchfab.com/3d-models/3c1916acb5184d9cbebb182ea0b12a4d); and *Test scan of
  taxidermy fox*, Jakob.Normand,
  [Sketchfab](https://sketchfab.com/3d-models/b961f8be18fd4765be1fccfe47ee2512). The other
  creatures: the bare bodies *Goat Model*, *Cat Model*, *Raven Model* and *Equine Model*, Lova Dahn,
  Sketchfab, each changed to the build of its creature. The beasts that are told on cards
  (`game/content/creatures/cards/`) stand on the skins of those and of: *Lioness*, Pedro B.
  Goulart, [Sketchfab](https://sketchfab.com/3d-models/84d56e6cfcf247cb8fe468312f371677); *Bull*,
  ETH Library, Collections,
  [Sketchfab](https://sketchfab.com/3d-models/1a5e6e0b43414222b2721ed5e54d62bd); *Bear*, Pat
  Crandley, [Sketchfab](https://sketchfab.com/3d-models/9501ebf9f3f54176a7d2863b6f912be7); *Pig*,
  Noa Seller, [Sketchfab](https://sketchfab.com/3d-models/3abdf13ff0c341078526d4a4a79560f5); *White
  Tiger (RIGGED ANIMATED)*, MotionStreamStudios (CGJAY1111),
  [Sketchfab](https://sketchfab.com/3d-models/9dd099d283e54f99b7cbd40b531b1a29); *Cheetah*,
  Tomations, [Sketchfab](https://sketchfab.com/3d-models/9f64d0251982404c88d4592f8c31e660); *River
  Otter*, Parker (riptide.xo),
  [Sketchfab](https://sketchfab.com/3d-models/e951d1c795e54f9b968ddd25cbc7a7a8); *Red Panda -
  Scultping Practice*, EonSculpts,
  [Sketchfab](https://sketchfab.com/3d-models/d2565ea5914e411dbfe2141f3fb3ecb8); *House Mouse*,
  Jean-Christophe Sekinger,
  [Sketchfab](https://sketchfab.com/3d-models/b2737ba987794081bfb9cebc6aa6b55e); *Okapi (Okapia
  johnstoni)*, Museo [UV] Historia Natural,
  [Sketchfab](https://sketchfab.com/3d-models/26a3c4a9bfdf4c8ca915d61a7f5a941e); *Animated 3D Grey
  Rhino Running Loop*, LasquetiSpice,
  [Sketchfab](https://sketchfab.com/3d-models/2345603eec5e4e54a293c39833684525); *Hippo
  (downloadable, revised)*, Андрей (andrey.),
  [Sketchfab](https://sketchfab.com/3d-models/f3b84051e0824892ad5d551aa7040cdb); and on the heads of
  *Tomb Guardian*, laurashea,
  [Sketchfab](https://sketchfab.com/3d-models/46a7591d54a443248d95a6fa394ac210);
  *Mausoleum Pi Xiu Sculpture*, CGTOMY,
  [Sketchfab](https://sketchfab.com/3d-models/08b88437e45e4df893dc1ea3ca70792e); *Seated Lion*,
  Rigsters, [Sketchfab](https://sketchfab.com/3d-models/e7e957b26c4b480ab2daf47fe93beede); *Strong
  Bear*, Pedro B. Goulart,
  [Sketchfab](https://sketchfab.com/3d-models/1d1bb459a39a428282ce4cb46bdc3ed5); *Wolf Bust Art
  Reference*, darkspeeds,
  [Sketchfab](https://sketchfab.com/3d-models/7a7b3f77ab8d4c8382523a2f4a754bdf); *Stag Head*,
  fieldworks, [Sketchfab](https://sketchfab.com/3d-models/ddc71660c8bf4194807da2e69868f08d);
  *Tiger head*, Pedro B. Goulart,
  [Sketchfab](https://sketchfab.com/3d-models/5b98e6b4e98e4a2bb27bed44887de723); *Fennec Fox*,
  yanix, [Sketchfab](https://sketchfab.com/3d-models/32bdd73dbf4949c28e56fe350d036033); *Meet
  Leo!*, JackMGlauser,
  [Sketchfab](https://sketchfab.com/3d-models/6cd6d09cc2d447cfa76b7329265a71bd).
  The birds, fishes, turtles, snakes and what else is told as a figure
  (`game/content/creatures/figures/`), and the gorilla, the chimpanzee, the elephant and the
  panda, are unrolled or taken whole from scans: *Black-footed Penguin*
  ([Sketchfab](https://sketchfab.com/3d-models/b10454cd501d4d7187842f471de153b7)), *Tundra Swan*
  ([Sketchfab](https://sketchfab.com/3d-models/648649dd1f6045b09e00153a06cf8826)), *Red-tailed
  Hawk* ([Sketchfab](https://sketchfab.com/3d-models/a0154c1dde464e54a8017998c1afd4f3)), *Great
  Horned Owl* ([Sketchfab](https://sketchfab.com/3d-models/6e64e602bc7447afacdf63669128f367)),
  *Herring Gull* ([Sketchfab](https://sketchfab.com/3d-models/cb1b6006dbb64f5ba321abf27e0f97f9)),
  *American Crow* ([Sketchfab](https://sketchfab.com/3d-models/56e3d41fcab24b6699abf536419b7c47)),
  *Sage Grouse* ([Sketchfab](https://sketchfab.com/3d-models/de11e621287842619196e18ea0a155f8)),
  all Innovation Studio, Carnegie Mellon University; *Cotorra argentina (Myiopsitta monachus)*
  ([Sketchfab](https://sketchfab.com/3d-models/15c2c6510e7a482a98db8bfc0cbf5498)) and *humpbacked
  whale (Megaptera novaeangliae)*
  ([Sketchfab](https://sketchfab.com/3d-models/eba960f61c6949409f9986878ae1e7c6)), Museo [UV]
  Historia Natural; *Snapping Turtle*, RISD Nature Lab,
  [Sketchfab](https://sketchfab.com/3d-models/794f3bd346d04b1ea13ea33ed1a02e16); *Monitor Lizard*,
  Julian Johnson-Mortimer,
  [Sketchfab](https://sketchfab.com/3d-models/a5a85a3f48da456fb61c9a3f432943aa); *Dragon Head
  Print*, Arrietty D Tran,
  [Sketchfab](https://sketchfab.com/3d-models/5213095cbe564517b7c0587b51236a86); *Free Gorilla*,
  Filip, [Sketchfab](https://sketchfab.com/3d-models/ad28003205884841a028e80edb4089ef); *African
  Elephant Bull - Rigged & Animated*
  ([Sketchfab](https://sketchfab.com/3d-models/436483857ce84c77bd0f6c76fb3d4d2d),
  [article](https://animalanimator.com/the-ultimate-african-elephant-for-animal-animators/)),
  *Giant Panda: Rigged, Animated, Realistic Fur*
  ([Sketchfab](https://sketchfab.com/3d-models/6a13eaa35143434392693c7f56fd9c7f),
  [article](https://animalanimator.com/free-3d-animated-giant-panda-reference/)), *Male Chimpanzee
  Hairless: Rigged, Animated*
  ([Sketchfab](https://sketchfab.com/3d-models/c53e8ca04bb54d5e8649d95b437e2ca3),
  [article](https://animalanimator.com/free-3d-animated-male-chimpanzee-reference/)), *Nile
  Crocodile (Crocodylus niloticus) Animated*
  ([Sketchfab](https://sketchfab.com/3d-models/e1c06a4e9d7044a1a72f4e5933b1a5a2),
  [article](http://animalanimator.com/free-3d-adult-male-nile-crocodile/)), *Tyrannosaurus rex –
  Animated* ([Sketchfab](https://sketchfab.com/3d-models/3f39bdd3b5ee4e9494700c6addf51c23),
  [article](https://animalanimator.com/free-3d-animated-t-rex-reference/)), *Female Great White
  Shark - Rigged, 9 Animations*
  ([Sketchfab](https://sketchfab.com/3d-models/9f61db4db17b4d14918d25c404af01fb),
  [article](https://animalanimator.com/the-ultimate-white-shark-anatomy-for-animal-animators/)),
  all Animal Animator, [animalanimator.com](https://animalanimator.com); and, in the public domain
  (CC0 1.0), scans of ffish.asia / floraZia.com and *Golden eagle*, Virtual Museums of Małopolska.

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
