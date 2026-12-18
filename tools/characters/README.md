# The islanders' clips

The islanders move with clips cut from people's captured motion: takes of the
[CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu/) in its MotionBuilder-friendly
BVH release (terms and credit: `CREDITS.md`). This folder makes them. `motions.json` lists each
clip, the take it comes from and every step that changes it; `build-motions.mjs` rebuilds them all
from it, so a change to a clip is a change to the manifest or to a step, and the build's
comparison shows what it did. The game reads the result, `public/characters/motions/Motions.gltf`
(one animation per clip on the islanders' rig; the clips the game uses:
`packages/island/characters/Villagers.ts`).

## Rebuild the clips

1. Pull the assets (`node tools/repo/assets.mjs pull`): the rig comes from the shipped model,
   `public/characters/hanming-hips/Hanming.gltf`.
2. Point `BLENDER` at Blender's executable (4.4 or later), unless `blender` is on the `PATH`.
3. Run `node tools/characters/build-motions.mjs`. It downloads the takes it lacks into
   `artifacts/motions/takes/` and writes the clips into `public/characters/motions/`.
4. Read `artifacts/motions/report.txt`, the comparison with the takes (below), and the motion
   check's summary the build prints last: it runs `tools/island/verify-motions.mjs` on the new
   clips (its report in `artifacts/motions/verify.json`). The check's flags do not fail the build
   yet.
5. A changed clip is a new asset: cut a release as `tools/repo/assets.mjs` describes.

`--clip <Name>` rebuilds one clip and the clips joined to it on the last build's file; `--out`
writes elsewhere, `--no-export` writes no clip file. The manual: `node
tools/characters/build-motions.mjs --help`.

## The steps

For each clip, in the manifest's order:

1. **Cut** (`cut.py`, plain Python): the take's stretch, resampled to 30 frames a second, with the
   take's T pose first, standing where the take's feet stand flat. A `range` cut takes frames a to
   b as they are, held where they start and turned to face forward; with `loop`, its last 0.35 s
   turn into the frames before a, so it loops. A `cycle` cut searches the take for one stride
   (heel strike to heel strike) at a `speed`, the `pick`-th best, held on the spot and looped the
   same way; the search must land on the manifest's `range`.
2. **Retarget** (`blender/retarget.py`): each bone takes the take's turn since its T pose, the
   body moves as the take's pelvis does scaled by the legs' ratio, and the legs are solved by IK
   onto the take's ankles. The feet are raised out of the ground and, where `floor` is true, the
   body is lifted until its trunk and hips are out of it, both measured on the skinned body
   (`blender/body.py`) and spread over the frames around. The fingers are curled toward the palm,
   `fingers` times `blender/fingers.py`'s angles. The clip's `retarget` options then change it
   (its header lists them and the steps).
3. **Arms out of the body** (`blender/contact.py`, inside the retarget): each arm turned at the
   shoulder by the least that brings its forearm and hand out of the body and the ground, spread
   over the frames around; again after a join.
4. **Export** (`blender/export.py`): every clip into `Motions.gltf`.

`blender/rig.py` loads the rig before the first step; `blender/build.py` runs the Blender steps
from the plan `build-motions.mjs` writes.

## The manifest

`motions.json` holds:

- `source`: the mirror's URL pattern and each take's SHA-256; a download that does not match fails.
- `rig`: the model whose rig and skinned body the clips are built on.
- `clips`: one entry per clip, by name. Its fields:

| Field | Meaning |
| --- | --- |
| `take` | the take, `<subject>_<trial>` |
| `cut` | `range` or `cycle` |
| `range` | the take's frames a and b (120 a second); for a cycle, the stride the search finds |
| `loop` | a range cut that loops |
| `speed`, `pick` | a cycle's speed range (m/s) and its rank among the strides found |
| `retarget` | the retarget's options: `from` and `to` (the cut's frames kept), `reverse`, `start` and `end` (a clip whose last or first frame this one turns from or into over `join` frames), `at` (a clip whose body's end this one starts at), `home`, `alongside`, `armsin`, `armsout`, `armsback` |
| `floor` | lift the body until its trunk and hips are out of the ground (a seat, a lying body) |
| `fingers` | how far the fingers curl (1: the module's angles) |
| `pacing` | the clip's pacing, for the motion check to hold it to; not read by the build |

A clip joined to another (`start`, `end`) comes after it in the manifest: SitDown ends in Sit's
first frame, StandUp starts from it, GetUp starts from LieDown's last frame. `at` may name a clip
listed after it, as Sit names SitDown, which ends in Sit: the build then makes a copy of that clip
without its joins first, only to place this one.

## The comparison

The build compares every clip with the stretch of its take it was cut from, frame by frame
(`blender/compare.py`, whose header gives the measures and tolerances): each bone's turning rate,
the body's speed and the hands' places. Each difference is explained by a step active there (the
cut's loop, a join, `alongside`, `home`, the floor, the feet raised, the arms cleared) or listed
as unexplained. The report names, per clip, the largest difference where no step acts, each
bone's fastest turns beside the take's at that moment, and every flagged stretch; `report.json`
holds the same with each bone's peak.
