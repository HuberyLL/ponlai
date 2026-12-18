# Binding: making motion clips

This page holds this project's facts for the skill
[`making-motion-clips`](../../skills/making-motion-clips/SKILL.md). Each section is named after
the step of the skill that reads it. For a project of your own, copy the section names and fill in
your own facts.

The islanders play one file of clips on the character kit's rig, every one cut from people's
captured motion. The build and the checks run on the CPU, with no GPU lock; the contact sheets
render the page, under the lock.

Contents: [Clips](#clips), [Pacing](#pacing), [Takes](#takes), [Cuts](#cuts), [Steps](#steps),
[Check](#check), [Comparison](#comparison), [Runtime](#runtime), [Preview](#preview),
[Planted faults](#planted-faults).

## Clips

- The clips a figure keeps are `CLIPS` in `packages/island/characters/Villagers.ts`, whose header
  describes them; they load from `public/characters/motions/Motions.gltf`, an asset
  (`tools/repo/assets.mjs`).
- What each is for, and how they follow one another, is in `packages/game/view/Pose.ts`: the
  stand and the two gaits; `MOVEMENTS`, a clip for each class of work, with `MOVEMENT_WAYS` for one
  that has a way in and a way out; `POSTURES`, each a way down, a way of being there and a way up.
  A job names its class of work (`packages/game/sim/registry.ts`, `Motion`), so new work needs no
  new clip.

## Pacing

- Each clip's pace is `clips.<Name>.pacing` in `tools/characters/motions.json`: its length, the
  share of it in which almost nothing moves, the body's speed at its ends. The table of ranges
  with their sources is in [the clips' manual](../../tools/characters/README.md#pacing).
- A gait's ground speed on our figure is printed by the check. The walk is cut from a take at the
  game's walking speed (`packages/game/sim/types.ts`, `WALK_SPEED`).

## Takes

- The takes are CMU's motion capture database (`CREDITS.md`), downloaded by the build from the
  manifest's `source` and checked by SHA-256; they are cached under `artifacts/motions/takes/`
  and never enter git. The database's index describes each take in a line.
- A new take is named in the manifest with its hash, and in `CREDITS.md` once a clip uses it.

## Cuts

- `node tools/characters/build-motions.mjs --search` runs each clip's `search` and writes the
  frames it finds into the clip's `range`; the measure is `tools/characters/poses.mjs` ([the
  manual](../../tools/characters/README.md#the-cuts)). A loop's `calm` and `work` set which
  gestures may stand out.
- `tools/characters/cut.py` levels the take's neck and head (the fit's offset taken out, over
  the whole take or with `neutral: "stretch"` over the clip's own frames) and low-passes the take
  before it resamples it, at the clip's `smooth`
  (6 Hz unless the manifest says otherwise); each clip's cut-off and its reason are in [the
  manual](../../tools/characters/README.md#the-low-pass).

## Steps

- The build is `node tools/characters/build-motions.mjs`, with Blender named by the `BLENDER`
  environment variable; its steps and each clip's options are in [the
  manual](../../tools/characters/README.md#the-steps). The scripts are
  `tools/characters/blender/`: `retarget.py` (the legs' soft reach, the feet, the floor),
  `contact.py` (the legs and the arms cleared of the body), `body.py`, `fingers.py`.
- The build exits with an error when the check flags a clip, and still writes the file.

## Check

- `node tools/island/verify-motions.mjs` reads the built file; `--clip` for one clip, `--report`
  for the JSON the preview draws. Its header gives every rule, where each limit comes from and
  which takes were measured.
- Its `sequence` rule reads the joins from `Pose.ts` and their limits from
  `packages/game/view/Blend.ts`, so a change to how the game plays the clips changes what is
  checked.
- `node tools/game/verify-gait.mjs` plays a figure through its day on stand-in clips and reads
  what is drawn: starts, stops, turns, the shares of the pose, the feet.

## Comparison

- The build writes `artifacts/motions/report.txt` and `report.json`: each clip against its take,
  each difference with the step that explains it or listed as unexplained ([the
  manual](../../tools/characters/README.md#the-comparison)). A gait's seam is judged here.

## Runtime

- `packages/game/view/Blend.ts`: `blendTime`, a blend as long as its two poses are apart, from
  how quickly people turn each group of bones (`TURNING`) and move (`DRIFT`).
- `packages/game/view/Pose.ts` plays the clips; `Gait.ts` and `Drawn.ts` start, stop and turn the
  figure. Their rules for the player are in
  [Life and islanders](../design/life-and-islanders.md).

## Preview

- `motions.html` on a dev server plays one clip or a sequence (`sit`, `lie`, `kneel`, `wake`,
  `walk`) with a timeline of the check's flags; its options are in [URL
  options](../reference/url-options.md#the-motion-preview).
- `node tools/island/motion-sheet.mjs <motion> <from> <to> --side <view> --url <server>` makes a
  contact sheet of every frame, under the GPU lock.

## Planted faults

- `node tools/island/verify-motions.mjs --self-test` plants one fault for each rule and reports
  which it found. `tools/game/verify-gait.mjs` plays its planted figures on every run.
