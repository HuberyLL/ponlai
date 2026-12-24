# The library of motion

People's captured motion, cut, cleaned and marked for [the motion package](../../packages/motion/README.md):
`library.json` says which stretches of which takes, `build-library.mjs` writes
`public/characters/motions/<set>.motion`, assets of the release (`tools/repo/assets.mjs`).

```sh
node tools/motion/build-library.mjs --report             # every set
node tools/motion/build-library.mjs --set man --report   # one
```

It runs in Node.js alone, some ten seconds a set, and downloads the takes it lacks from their
publishers; where one refuses a script, it says where the file goes once it is downloaded by hand.
The same manifest gives the same files. The takes' terms and credits are in
[CREDITS.md](../../CREDITS.md).

## The sets

A set is one performer's, so that all of a figure's motion has one body's weight and pace: `man`, `woman`,
and `work`, the work with tools, most of the low work and a log's lifting, which both share, by other
performers. A figure is given its own set and `work` together (`packages/island/characters/Motions.ts`).

`man.more` and `woman.more` hold the ways no job of the game asks for yet (running, a load shared by two,
kneeling, dancing). The motion preview shows them, and the game does not load them. A job that comes to
need one moves its stretches to the performer's own set.

## The manifest

- `sources`: where a take is downloaded from (`url`, or the one `archive` that holds every take), what was
  tracked beside it (`things`), and the low-pass its motion is given (Hz). How a source writes its
  takes, its joints' names and its T pose, is `take.mjs` `SOURCES`.
- `ways`: the ways of moving, each with what the body does in it. A way says how a body moves, never
  what for: the test of a new one is that two unlike jobs could use it.
- `resting`: the ways a body stays in as long as asked, to and fro through the capture. In any other
  made on the spot it does something, and goes on to another stretch of it.
- `handed`: the ways one hand leads in, mirrored for the left-handed alone; any other is mirrored
  freely.
- `holds`: the ways in which something is held, and by what: both `hands`, a `shoulder` (and the other hand,
  where the build finds it raised to that), a hand at the `side`, a `hip`, one `hand` that goes down to it.
- `keeps`: the ways in which one hand may keep what it holds.
- `arms`: how the right arm is held by one that carries something in that hand, as the mean of a captured
  moment (`source`, `take`, `cut`): `level`, before the body, and `hang`, down at the side. It is laid over
  whatever the body does.
- `sets`: each with its `source`, the `skeleton` (the take whose fitted skeleton its takes are read
  with: the same performer's fits differ by a few millimetres) and its `stretches`.

A stretch:

| Field | What it says |
| --- | --- |
| `take` | The take, by its publisher's name. |
| `cut` | From and to (s). |
| `as` | The way of moving: one for the whole stretch, or one for each stance the body is in (`stance.mjs` `STANCES`; `upright` stands for all those on the feet that are not named). A list for `upright` is taken in turn, passing on each time the body has been down: hands empty, then loaded, then empty. `held` is the way of a body on its feet whose hands hold what was tracked. A stance not named, or `null`, lies between two ways and is played only on the way from one to another. `touch` is the way of the moment the field below names. |
| `things` | The hands hold what was tracked beside the performer, from when it first stirs in them until it lies again. Without it, a load is taken and let go of where the hands are lowest between a way that holds one and one that does not. |
| `touch` | About when (s) one hand goes down to something low and touches it. The build finds the hand and the moment, and mirrors the stretch where it is the left one. |
| `uneven` | The ground it was captured on rises and falls (a slope, steps): its height is read from the feet that stand. |
| `source` | Another source than the set's, for a take lent to it. |
| `within` | With one way: the seconds that show it; what is round them is on the feet with the hands empty. |
| `close` | The longest gap in a way that is still part of it (s; 0.4). |
| `cutoff` | A low-pass of its own (Hz), for a blow or a throw. |
| `skeleton` | Another performer's skeleton, for a take lent to a set. |
| `arms` | `take`, `cut` and perhaps `arm` (one side alone): the arms are held as in that other take. |

Standing still for long is cut out of a stretch by itself, but for a take of nothing else. A body runs
where both its feet are off the ground for some frames at each stride, however quick it goes.

A stretch's `arms` is for loads that take both. A capture's room is small, and people carry in it at half their walking pace;
sped up, that would read as hurry. The steps are the same performer's ordinary walk; the arms, which a
load holds still, are the carrying's, and so is how the trunk is held against the load.

## What a solver gets wrong

A take is a skeleton that its publisher fitted to markers, and markers tell a bone's direction well and
its turn about its own length badly. `take.mjs` therefore keeps the directions and finds the turns
itself: an elbow and a knee are hinges, a hand and a foot turned over are turned back, the spine shares
what the chest is turned by, and a foot that stands is flat. A leg is as long as the performer's, read
from how far it ever stretches, so a knee is as straight as theirs was. What no such rule mends is left
out of the manifest.

## Adding motion

1. Find a take, first by the set's own performer. Its licence must allow a public repository and a
   commercial game; read its own text, and credit it in `CREDITS.md`.
2. Look at it: `node tools/motion/sticks.mjs <take.bvh> <out.png>` draws it as stick figures, and
   `node tools/motion/stance.mjs <source> <skeleton.bvh|-> <take.bvh>` prints its stances with their seconds.
3. Add its stretch, from standing to standing, so that the way in and the way out are the performer's
   own. Build with `--report`: the build fails where a stretch does not show what it says, or where a
   joint of it is turned as no person's is or jerks (`sound.mjs`), and names the second.
4. Look at the way on an islander: `node tools/island/motion-sheet.mjs <way> 0 14 --every 6`, and
   run `node tools/game/verify-bodies.mjs` and `node tools/motion/verify-holds.mjs`.
