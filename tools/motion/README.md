# The library of motion

People's captured motion, cut, cleaned and marked for [the motion package](../../packages/motion/README.md):
`library.json` says which stretches of which takes, `build-library.mjs` writes
`public/characters/motions/<set>.motion`, assets of the release (`tools/repo/assets.mjs`).

```sh
node tools/motion/build-library.mjs --report             # every set
node tools/motion/build-library.mjs --set man --report   # one
```

It runs in Node.js alone, some minutes for the largest set, and downloads the takes it lacks from
their publishers; where one refuses a script, it says where the file goes once it is downloaded by hand.
The same manifest and code give the same files. The code is also the motion package's that fits a pose to a
body (`packages/motion/Fit.ts`, `Touch.ts`, `Volume.ts`, `Limb.ts`) and that weighs one moment against another
(`Choice.ts`): a change of what either does asks for a new build. The takes' terms and credits are in
[CREDITS.md](../../CREDITS.md).

## The sets

A set is one performer's, so that all of a figure's motion has one body's weight and pace: `man`, `woman`,
and `work`, the work with tools, most of the low work and a log's lifting, which both share, by other
performers. A figure is given its own set and `work` together (`packages/figure/Motions.ts`).

`man.more` and `woman.more` hold the ways nothing asks for yet (running, pushing, a load shared by
two, dancing, fighting, balancing). `feats` holds what neither performer did and both share: a fighter's blows and
wards, falls, climbing, swimming, tumbling and pushes. `manners` holds the manners of walking of one actor. `blows` holds what one more
performer did for fights: being hit, a blade in one hand, spells, blows and kicks. `weapons` holds fights with weapons: on guard, going and
striking with a sword and a shield, a great sword, an axe, a point, a bow and a gun, magic, being hit, struck down and wounded. It is of Mixamo alone, whose terms
let a game use it but no one hand it on, so nothing else goes in it, and it in no pack that is given away. `bouts` holds karate, alone and against
another who was captured at once, and kickboxers who spar; `dances` holds dancers. The motion preview shows them. A
job that comes to need one moves its stretches to a set that is loaded from the start.

## The manifest

- `sources`: where a take is downloaded from (`url`, or the one `archive` that holds every take), or what made it from
  files of another kind (`made`, see [Takes of another kind](#takes-of-another-kind)), what was
  tracked beside it (`things`), and the low-pass its motion is given (Hz). How a source writes its
  takes, its joints' names, its T pose and which way is up, is `take.mjs` `SOURCES`.
- `ways`: the ways of moving, each with what the body does in it. A way says how a body moves, never
  what for: the test of a new one is that two unlike jobs could use it. `free` is with the hands down: whoever has one
  up before the body is at something, and a frame of that is between two ways unless the stretch says what it is.
- `resting`: the ways a body stays in as long as asked, to and fro through the capture. In any other
  made on the spot it does something, and goes on to another stretch of it.
- `through`: the ways that are one act, as a fall or a somersault: begun at the beginning and gone through to the end; so are a kick and a form of fighting. In any
  other a body may pass to another moment at any time. One that leaves the body lying may end there: it goes on to the
  nearest of all the captured rests by itself, so a fall needs no rest of its own.
- `handed`: the ways one hand, or one shoulder, leads in, or in which one lies over the other (arms that are folded,
  hands that are clasped), mirrored for the left-handed alone; any other is mirrored freely. The build finds which one
  led, and mirrors a stretch that the left one led in.
- `holds`: the ways in which something is held, and by what: both `hands`, a `shoulder` (and the other hand,
  where the build finds it raised to that), one `hand` that goes down to it.
- `keeps`: the ways in which one hand may keep what it holds.
- `arms`: how the right arm is held by one that carries something in that hand, as the mean of a captured
  moment (`source`, `take`, `cut`): `level`, before the body, and `hang`, down at the side. It is laid over
  whatever the body does.
- `sets`: each with its `source`, the `skeleton` (the take whose fitted skeleton its takes are read
  with: the same performer's fits differ by a few millimetres) and its `stretches`.

- `acts` (of a set): what two do together, see [What two do together](#what-two-do-together).

A stretch:

| Field | What it says |
| --- | --- |
| `take` | The take, by its publisher's name. |
| `cut` | From and to (s). |
| `as` | The way of moving: one for the whole stretch, or one for each stance the body is in (`stance.mjs` `STANCES`; `upright` stands for all those on the feet that are not named). A list for `upright` is taken in turn, passing on each time the body has been down: hands empty, then loaded, then empty. `held` is the way of a body on its feet whose hands hold what was tracked. A stance not named, or `null`, lies between two ways and is played only on the way from one to another. `touch` is the way of the moment the field below names. |
| `things` | The hands hold what was tracked beside the performer, from when it first stirs in them until it lies again. Without it, a load is taken and let go of where the hands are lowest between a way that holds one and one that does not. |
| `touch` | About when (s) one hand goes down to something low and touches it. The build finds the hand and the moment, and mirrors the stretch where it is the left one. |
| `uneven` | The ground it was captured on rises and falls (a slope, steps): its height under each foot is read from where that one stands. Any other is a level floor. |
| `source` | Another source than the set's, for a take lent to it. |
| `within` | With one way: the seconds that show it; what is round them is on the feet with the hands empty. |
| `close` | The longest gap in a way that is still part of it (s; 0.4). |
| `cutoff` | A low-pass of its own (Hz), for a blow or a throw. |
| `rough` | It is a fall, a leap or a blow: its joints may stop harder, its head be tucked further and its feet be off the ground for longer than in a body that goes about its day (`sound.mjs`). |
| `wrapped` | The fingers of the one hand lie round those of the other: they are left out, for on hands that are thicker than the performer's the one would be in the other. |
| `skeleton` | Another performer's skeleton, for a take lent to a set. |
| `on` | The seconds it goes on for past its end, by its last stride gone through again and again, or by its last step and that one's mirror image where the performer goes straight on (`stride.mjs`): a room lets a person run for a second or two. The build fails where none ends as it began. |

Standing still for long is cut out of a stretch by itself, but for a take of nothing else. A stretch that is cut off
while the performer is still at something ends where he last was at nothing, for a body that follows it leaves it there.
A body runs where both its feet are off the ground for some frames at each stride, however quick it goes.

What is captured of carrying in both hands or on a shoulder is for how it is taken up and laid down, and for how
those who carry so hold their arms and their back (`packages/motion/Library.ts` `bearings`). The steps of a body with a load are
those of whoever walks so with empty hands: a capture's room is small, and people carry in it at half their walking pace.

## What two do together

Two who were captured at once are two takes in one space and one time. Each has its stretches in the set as any take has, by which one
body alone moves as either of them did; and an act names the two takes that go together:

| Field | What it says |
| --- | --- |
| `name` | What a game asks for it by. Several acts of one name are several captures of it. |
| `takes` | The take of the one who does it to the other, where one does, and the other's. |
| `touch` | Which hands touch the other, each as whose it is (`first`, `second`), which (`left`, `right`) and at what (a part of the body; left out: whatever it comes nearest to). When and where is found from the takes (`together.mjs`). |
| `thing` | Something goes from one to the other: `thrown` (found as the throws that fly as thrown things do from hand to hand) or `handed` (where the hands are nearest). |
| `begins` | The way each is in before it, if that is not on the feet with nothing in the hands: `["free", "seat"]`. |
| `handed` | It is done with the right hand by everybody, and never mirrored. |
| `on` | It can be gone on with for as long as one likes. |

The stretches that an act names are kept whole from their first sound frame to their last. A partner's that shows no way of moving worth having for
one alone has `"as": {}`.

## Takes of another kind

`take.mjs` reads skeletons in `.bvh`. What is published otherwise is written as one first, by the Python of `convert/` (it needs
numpy; each file's header says how it finds the joints). All write the same skeleton (`convert/bvh.py`), every joint of
which lies along the world's axes in the T pose.

| Source | What it is | How |
| --- | --- | --- |
| `rocketbox` | `.fbx` of a character's bones | `blender -b -P tools/motion/convert/fbx-dump.py -- <dumps> <fbx>...`, then `python3 tools/motion/convert/biped.py <dumps> artifacts/motion-takes/rocketbox` |
| `pushes` | `.c3d`, the places of markers | `python3 tools/motion/convert/pushes.py <folder of the .c3d> artifacts/motion-takes/pushes` |
| `karate` | `.c3d`, joints and axes solved beside the markers | `python3 tools/motion/convert/karate.py <folder of the .c3d> artifacts/motion-takes/karate` |
| `kickcap`, `emokine` | `.mvnx` and `.xlsx` of a suit of sensors | `python3 tools/motion/convert/xsens.py <folder> artifacts/motion-takes/<source>` |
| `emm-upc` | `.bvh` with other rests | `python3 tools/motion/convert/emm-upc.py <DataEMM> artifacts/motion-takes/emm-upc` |
| `lanna` | `.fbx` | `fbx-dump.py` as above, then `python3 tools/motion/convert/lanna.py <dumps> artifacts/motion-takes/lanna` |
| `course` | `.glb` of a character's bones | `python3 tools/motion/convert/course.py artifacts/motion-takes/course <glb>...` |
| `mixamo` | `.fbx` | `fbx-dump.py` as above, then `python3 tools/motion/convert/mixamo.py <dumps> artifacts/motion-takes/mixamo` (its header says how the files are named) |
| `jbear`, `rapa`, `rapa-mage`, `backalley` | `.fbx` | `fbx-dump.py` as above, then `python3 tools/motion/convert/vendors.py <dumps> <out>` |

## From a take to the library

A take is a skeleton that its publisher fitted to markers, each bone as long as its performer's. The library
keeps what the performer did, on one standard body (`packages/motion/Skeleton.ts` `STANDARD`). `take.mjs` goes
from the one to the other in this order:

1. **How each bone is turned.** Markers tell a bone's direction well and its turn about its own length badly. So
   the directions are kept and the turns are found: an elbow and a knee are hinges, a foot turned over is turned
   back, and the spine shares what the chest is turned by.
   A T pose is its solver's drawing, and some have the shoulders higher in it than people do. Whoever was captured on
   such a one has his turned down for good, and the skin of a figure's neck and back is dragged with them. So a take whose
   shoulders are mostly far from where a person's are has the drawing put right, not the motion.
2. **The hands.** How far a palm is turned over is one angle for all of the arm below the elbow, less than half
   round either way from how palms mostly face. Half of it is the forearm's and half the wrist's, and an arm held
   straight turns from the shoulder on. A hand bent as no person's is has had its markers lost, or taken for
   one another: it passes from its last sound pose to the next, and lies at ease in between where that is long. (A
   suit of sensors, `take.mjs` `SOURCES` `suit`, has no markers to lose.)
3. **The noise**: the source's low-pass, forward and backward, so that nothing comes late.
4. **The floor** (`floor.mjs`). A room's floor is up to a degree off level in the axes of its capture, and a
   solver's foot is tipped a little against the person's, by the same the whole take long. Both are read from the
   feet as they stand: the take is turned until that floor is level, and each foot until it lies on it. A foot that
   somebody walks or runs by stands at each step, for as short a time as that takes, however high the solver has it:
   a step that is not marked would be carried through the air.
5. **The standard body** (`standard.mjs`). The same turns on bones of other lengths are another pose: palms that
   held one handle are in each other, and a hand by the ear is in the head. So what touches what is read from the
   performer on his own bones, and the standard body is fitted to that as a figure is to the library
   ([The fit](../../packages/motion/README.md#the-fit)). A leg is as long as the performer's, read from how far it
   ever stretches, and no straighter than one is in a body that moves (`packages/motion/Feet.ts` `REACHES`).

6. **The fingers**, where the take has them (`SOURCES` `fingers`: the names of their joints). Each is read as how far it leans aside and
   how far it is bent at each joint (`packages/motion/Fingers.ts` `Shape`), from where its bones point. Many a skeleton
   has finger joints that nothing ever moved: a hand counts as captured only where one of them really turns. The library
   keeps the fingers of the stretches that have them and no others; everywhere else a figure's hands are as at rest.

What none of this mends is left out of the manifest.

Last, the build writes what it costs to leave each frame (`leaving.mjs`): how far the best other moment is from it for a
body that is to go on as it went. Somebody who brakes from a run to turn round is like nobody else until he walks. A body
that weighs this does not get into such a moment by the way.

## Adding motion

1. Find a take, first by the set's own performer. Its licence must let it be sold inside a game, even if
   its own files may not be handed on; read its own text, and credit it in `CREDITS.md`.
2. Look at it: `node tools/motion/sticks.mjs <take.bvh> <out.png>` draws it as stick figures, and
   `node tools/motion/stance.mjs <source> <skeleton.bvh|-> <take.bvh>` prints its stances with their seconds.
3. Add its stretch, from standing to standing, so that the way in and the way out are the performer's
   own. Build with `--report`: the build fails where a stretch does not show what it says, or where a
   joint of it is turned as no person's is or jerks, or a step of it is not marked (`sound.mjs`), and names
   the second.
4. Read the way on the figures: `node tools/motion/verify-moves.mjs --all --table` prints the worst moment of
   every way and names its second; `node tools/motion/motion-sheet.mjs <way> 0 14 --every 6` shows it. Then run
   `node tools/motion/verify-holds.mjs` and `node tools/motion/verify-parts.mjs`.
