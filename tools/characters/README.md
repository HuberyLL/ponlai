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
3. After a change to a clip's take or its `search`, run
   `node tools/characters/build-motions.mjs --search`: it searches the takes (The cuts, below) and
   writes the frames found into the manifest's `range`s, without Blender. A build whose searches
   find other frames than the manifest's fails, so the manifest always holds the frames built.
4. Run `node tools/characters/build-motions.mjs`. It downloads the takes it lacks into
   `artifacts/motions/takes/` and writes the clips into `public/characters/motions/`.
5. Read `artifacts/motions/report.txt`, the comparison with the takes (below), and the motion
   check's summary the build prints last: it runs `tools/island/verify-motions.mjs` on the new
   clips (its report in `artifacts/motions/verify.json`). A flag fails the build (exit 3), the
   clips written all the same, so they can be looked at.
6. A changed clip is a new asset: cut a release as `tools/repo/assets.mjs` describes.

`--clip <Name>` rebuilds one clip and the clips placed by it or placing it (`at`, `origin`) on the
last build's file; `--out` writes elsewhere, `--no-export` writes no clip file. The manual:
`node tools/characters/build-motions.mjs --help`.

## The steps

For each clip, in the manifest's order:

1. **Level** (`cut.py --level`): the fit of a skeleton to its actor can leave the head's own
   frame turned, so that a head held straight reads as turned and tilted through every take of
   that actor. The mean turn to a side and tilt of the neck, and of the head, against the chest
   over the whole take are taken out of every frame (`cut.py`'s header gives the reading). With
   `neutral: "stretch"` the mean is the clip's own frames': a posture whose actor looks to one
   side throughout. The searches and the cuts read the levelled takes.
2. **Cut** (`cut.py`, plain Python): the take's stretch, low-passed at the clip's `smooth` (The
   low-pass) and resampled to 30 frames a second, with the take's T pose first, standing where
   the take's feet stand flat. A `range` cut takes frames a to b as they are (at `rate` times
   their pace), held where the `origin` clip's first frame stands and turned to face forward
   there, or where the `at` clip ends; with `loop`, its last 0.35 s turn into the frames before
   a, so it loops. A `cycle` cut searches the take for one stride
   (heel strike to heel strike) at a `speed`, the `pick`-th best, held on the spot and looped the
   same way; the search must land on the manifest's `range`.
3. **Retarget** (`blender/retarget.py`): each bone takes the take's turn since its T pose, the
   body moves as the take's pelvis does scaled by the legs' ratio, and the legs are solved by IK
   onto the take's ankles. The feet are raised out of the ground and, where `floor` is true, the
   body is lifted until its trunk and hips are out of it, both measured on the skinned body
   (`blender/body.py`) and spread over the frames around. The fingers are curled toward the palm,
   `fingers` times `blender/fingers.py`'s angles. The clip's `retarget` options then change it
   (its header lists them and the steps).
4. **Legs and arms out of the body** (`blender/contact.py`, inside the retarget): an actor's
   thigh folded against the chest presses into soft flesh; the same angles on our figure put the
   knee inside the chest. So each leg is turned about the line from its hip to its ankle (the
   foot and the hip stay where they are, the knee moves aside) by the least that brings its
   thigh and shin out of the trunk and the other leg; then each arm is turned at the shoulder by
   the least that brings its forearm and hand out of the body and the ground, and its upper arm
   off the legs. Both are spread over the frames around.
5. **Export** (`blender/export.py`): every clip into `Motions.gltf`.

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
| `range` | the take's frames a and b (120 a second): a range's, as `--search` wrote them; a cycle's, the stride the cut's search finds |
| `search` | how a range's frames are found (The cuts): `loop` (`first`, `last`: the windows its ends lie in; `shortest`, seconds; `calm`, the share of a standing-out gesture allowed, 1; `work`, the arms' gestures are its work) or `first` and `last` (`in`: the window; `near`: the moment, `<Clip> first` or `<Clip> last`, it is nearest; a `last` may instead go `into` a clip, whose `first` is found with it) |
| `origin` | a clip of the same take whose first frame this one stands at, so their ground is one |
| `rate` | a range played this many times as fast as it was captured, at most 1.1 (Pacing) |
| `loop` | a range cut that loops: `true`, its last 0.35 s turning into the frames before its start; `"even"`, what its end lacks of its start spread evenly over the whole loop (a posture held nearly still, whose slow drift a short blend would give back at once, as a nod each time round) |
| `neutral` | `stretch`: the neck and head are levelled over the clip's own frames, not the whole take (The steps, 1) |
| `speed`, `pick` | a cycle's speed range (m/s) and its rank among the strides found |
| `retarget` | the retarget's options: `at` (a clip whose body's end this one starts at, facing as it does), `home`, `alongside`, `armsin`, `armsout`, `armsback`, `stance` (the feet's distance from the middle, times: the jog's 1.1 keeps our thighs, thicker than the runner's, from pressing into each other as they pass) |
| `floor` | lift the body until its trunk and hips are out of the ground (a seat, a lying body) |
| `fingers` | how far the fingers curl (1: the module's angles) |
| `smooth` | the low-pass's cut-off before the take is resampled, in Hz (6; The low-pass) |
| `pacing` | the clip's pacing, for the motion check to hold it to (Pacing); the search keeps its ends' speeds under `ends` |

A clip named by `origin`, `at` or a search comes before the clip that names it.

## The cuts

No clip is joined to another by the build: the game blends from one clip into the next
(`packages/game/view/Blend.ts`), and the cuts are chosen so those blends are short. `--search`
reads each levelled take's poses (`poses.mjs`, whose header gives the measure) and picks, in each
window:

- a loop's ends where the moment after its last frame runs most nearly into its first, among the
  stretches at least `shortest` long in which no 0.5 s turns a bone faster than the rest of the
  loop by more than the check's seam allowance (`calm` of it; the arms not counted in `work`), so
  the loop holds no gesture that would stand out each time it comes round;
- a clip's first frame nearest the moment it follows (the stand's first frame, a loop's first
  frame), and its last frame nearest the moment it goes into, among frames where the body moves
  no faster than its pacing's `ends` and the clip's first and last 0.5 s turn no bone faster than
  the rest of it by more than the check allows;
- with `into`, the last frame of one clip and the first of the next together, as the pair nearest
  each other.

Where no frame of a window meets those, the frames missing the fewest are taken and the search's
line says so. The build prints each search's frames and the blend it leaves, in seconds, and the
report lists them as the clip's steps. The measure is read from the take, not from our figure: the
motion check judges the built clips.

Clips of one posture are cut from one take where it holds them all, so the figure sits or lies
down and rises in one person's way and ends near where it started: SitDown, StandUp, LieDown and
GetUp from one take, standing at one `origin`; the sitting loop, from another take, starts `at`
SitDown's end. That take's actor looks about and shifts a hand every few seconds, and a loop
holding one such gesture repeats it as a tic, so the sitting loop is the take's calmest stretch,
under 2 s.

## The low-pass

A take holds the capture's measurement noise: a floor of turning spread up to 60 Hz, a few tenths
of a degree in every joint, that the eye sees as trembling in a figure that stands still. The cut
takes it out before resampling (which would otherwise fold its 15-60 Hz part into the clip): a
Butterworth low-pass run forward and backward, as biomechanics filters captured motion (Winter,
Biomechanics and Motor Control of Human Movement), each joint's turn as a quaternion and the root's
place by coordinate, over the whole take so a cut has no edge. The searches read the take
unfiltered, so the manifest's frames do not depend on the filter. The motion check's `tremor` rule
judges what is left on the built clips.

The cut-off is 6 Hz, the usual one for walking (Winter), unless a clip's `smooth` says otherwise.
Each clip's is read from its stretch's spectrum: the joints' turning as velocity per band, against
the floor the noise leaves in 10-20 Hz, where a person's movement has almost nothing. The cut-off
lies above the bands that stand clear of the floor and below those that hold only the floor or a
bump of noise on it:

| Clip | Cut-off | Why |
| --- | --- | --- |
| Idle | 3 Hz | a quiet stand: above 2 Hz its turning is the floor's |
| Sit | 3 Hz | a quiet sit, the same reading as the stand's |
| Reach | 4 Hz | its work's rhythm, at about 3.5 Hz, stands clear and keeps four fifths of itself; a bump at 6-8 Hz, as large in the upper arm as in the forearm, is the arm's twist shared noisily between them; at 5 Hz the cut alone keeps nine tenths of the shake the motion check allows on the right hand |
| Jog | 10 Hz | each foot strike has real content to about 12 Hz in the shins and feet; 10 Hz keeps most of it and takes two thirds out of what would fold back from above 15 Hz |
| the rest | 6 Hz | their turning reaches the floor at 6 to 9 Hz, a few tenths of a degree above 6 Hz; Kneel's work rhythm, at about 3 and 6 Hz, keeps seven tenths of its 6 Hz part |

## Pacing

A clip's `pacing` holds its length (`seconds`), the share of it in which almost nothing moves
(`still`) and the body's speed at its ends (`ends`, m/s), for the motion check. A clip outside its
length is cut, in this order, from a take at an ordinary pace, then with its idle stretches
trimmed, then played faster by `rate`, at most 1.1 (10 % quicker), and never where the body falls:
a quicker controlled lowering is still a lowering, a quicker fall is not a fall.

The lengths and speeds, and where they come from (the check reads each gait's speed on our
figure; the lengths are from the first move to the last):

| Clip | Range | Source |
| --- | --- | --- |
| Walk | 1.2 to 1.4 m/s, played at the captured rate | comfortable gait speed of adults, group means 1.27 to 1.46 m/s (Bohannon, "Comfortable and maximum walking speed of adults aged 20-79 years", Age and Ageing 26(1), 1997) |
| Jog | above the walk, about 2.5 to 2.9 m/s | preferred running speed of recreational runners (Malisoux et al., 2023) |
| GetUp | 2.6 to 4.2 s | rising from lying on the back, young adults: a mean of 2.6 s (Ulbrich, Raheja and Alexander, J Am Geriatr Soc 48(12), 2000) to a median of 4.2 s (Schwickert et al., "Inertial sensor based analysis of lie-to-stand transfers in younger and older adults", Sensors 16(8):1277, 2016) |
| SitDown, StandUp | 2.2 to 3 s | no published figure found for the ground; what the ordinary-pace CMU takes of two people (subjects 113 and 140) take |
| LieDown | 2.6 to 4.2 s | no published figure found; taken as getting up's, the same change of posture the other way: one CMU take at an ordinary pace (subject 113) takes about 3.7 s |

`still` (0.15, the share of a clip in which almost nothing moves) and `ends` (0.1 m/s) hold every
transition: a way down or up that pauses is cut tighter, and one that ends moving hands its motion
to the blend. SitDown's `ends` is 0.15: its actor goes on to lie back and is never still seated,
so the clip is cut before the lean, still moving at 0.1 m/s (its `search` window ends there), and
no take found sits down on the ground at an ordinary pace and stays.

## The comparison

The build compares every clip with the stretch of its take it was cut from, frame by frame
(`blender/compare.py`, whose header gives the measures and tolerances): each bone's turning rate,
the body's speed and the hands' places. Each difference is explained by a step active there (the
cut's loop, `alongside`, `home`, the floor, the feet raised, the legs and arms cleared) or listed as
unexplained. A range played at a `rate` is compared with its cut, which already plays at it. The
report names, per clip, the largest difference where no step acts, each bone's fastest turns
beside the take's at that moment, and every flagged stretch; `report.json` holds the same with
each bone's peak.
