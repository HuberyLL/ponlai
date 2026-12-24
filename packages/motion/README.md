# The motion package

How a figure of a person moves, whatever it moves for. A game says where a body is to be, which way
it faces there, in which way it moves ("walk there", "both hands busy low down") and what it carries;
the package answers one question a frame: from the pose and the speed the body has, how would a person
go on?
It plays people's captured motion and never blends clips by hand-written rules.

It knows nothing of this game: it imports no other package, and three.js only as the type of the
bones it writes to.

## How a frame is made

Four steps, each in one place:

1. **The library** ([Library.ts](Library.ts), its file [Coding.ts](Coding.ts)). Captured motion,
   thirty poses a second. Each frame is marked with the way of moving it shows, the feet that stand
   and the hands that hold something. The ways are classes of how a body moves (on its feet, a load
   before it, both hands low, seated), never of what it does it for. Where a captured body comes to
   something (stands still, sits, is at its work, takes a load, lets go of it) is an *arrival*: how far
   every frame before it still has to go is known from the capture.
   [tools/motion/README.md](../../tools/motion/README.md) says how it is built.
2. **The choice** ([Choice.ts](Choice.ts)). Motion matching, with one question asked in two ways: the
   moment nearest to how the body now is whose next second goes where its own is to, or the one that
   leads to an arrival nearest to the place it is to be at, facing as asked. Whichever is nearer is
   gone on from. What a body did a short while ago lies further off for it, the more so the more
   lately it was, so at its work it goes through what the library has. Walking up, turning, stopping,
   sitting down, lying down and bending for a load are the same search, so there is no state for any
   of them and no table of transitions.
3. **The inertia** ([Inertia.ts](Inertia.ts)). When the body goes on from another moment, what it
   differs by, in pose and in speed, dies away over a few tenths of a second. It is the only place
   where one motion passes into another, so nothing else can make a pose jump.
4. **The fit**, last. The feet ([Feet.ts](Feet.ts)): a foot that stands stays where it was put down, on
   the ground as it lies there, and one that steps comes down where the next stand needs it. The hands and
   what they hold ([Hands.ts](Hands.ts)) are worked out together. Limbs bend to both
   ([Limb.ts](Limb.ts)).

[Performer.ts](Performer.ts) is one body and runs the four. [Rig.ts](Rig.ts) writes its pose onto a
figure's bones, read from the figure's own rest pose.

## What the hands hold

Any thing is held as a person of the body's size would hold it, and none needs a motion of its own. Three
questions are answered apart, each in one place:

1. **How the body moves with it** is captured. The captures say in which frames hands hold something, so a
   thing leaves the ground and comes down to it in a captured lifting and setting down, of both hands
   or of one, and at no other time. A body whose hands are full goes on only to moments whose hands are
   full. What one hand holds changes only that arm, held as a captured one that carries (`arms` in the
   library): the rest of the body goes about its ways, and in those where a hand has something to
   itself (`keeps`: eating, sitting) it keeps it.
2. **How the thing is held** is the thing's own to say ([Load.ts](Load.ts)). It gives its size, its weight,
   its shape, whether it is open and where its handle is, if it has one; `holdOf` reads from these, against
   the body's size, whether it goes in the fingers, in the fist, hanging by its handle, on both palms, between
   them, in the arms or on a shoulder. So a bucket that a grown body carries by its handle a child holds by
   its sides. A thing that is held as nothing of its kind is says so itself (`hold`, `way`).
3. **How the hands lie on it** is worked out, every frame. The arm brings the palm to the thing's surface,
   turned to it, with a real wrist's and forearm's reach ([Arm.ts](Arm.ts)); then each finger bends until it
   touches ([Fingers.ts](Fingers.ts)). Both ask the thing one question, how far a point is from its surface
   (`gapTo`), so any size fits.

What holds all three together ([Hands.ts](Hands.ts)):

- While hands hold it, the thing is where they carry it, clear of the belly, the head, the legs and the feet
  by its own size, and what is open stays upright. The palms are brought to it just before they take hold.
  So neither is ever where the other is not, whatever the captured person held.
- While none do, it lies on the ground, before the body, beside its work or where the game says, and a foot
  that would stand in it steps out of it. How a thing lies on a slope is one rule (`lieOn`), which a game
  that draws its own heaps lays them by too, so nothing moves as it passes from the hands to a heap.
- It passes between the hands and the ground by an offset that dies away, as poses do.

## What holds the pace true

- The captured steps carry the body. Its place is drawn toward where it should be only by a small
  share of the way it goes anyway, so it does not glide; it falls behind and catches up instead. What
  an arrival would end off its place by is made up over all that the body still moves until then.
- Captures play at their own speed. A smaller body moves quicker, by the root of the legs' lengths,
  as gravity has it. A load that goes further than the captured one did, up from the ground or onto a
  shoulder, takes the longer for it: the capture plays as much slower as the hands would else go
  quicker than the captured ones.
- A body asked for more than its captures do goes as quickly as they do. The answer to a body that
  falls behind is a quicker capture, never a quicker playback.

## Using it

```ts
const library = await readLibrary( files ); // one or more files of tools/motion/
const choice = new Choice( library ); // shared by every body that moves by it
const rig = new Rig( figure, names );
const performer = new Performer( choice, rig.body );
performer.put( { x, z, turn }, 'free', pick, null, ground ); // null: the load it carries
// each frame
performer.step( dt, intent, ground );
rig.pose( performer );
```

A load is `{ id, half: [ 0.17, 0.12, 0.14 ], weight: 6 }` and no more; `shape`, `open` and `handle` say what is
not a plain box. The names of a rig's finger bones are optional (`RigNames.fingers`): without them the hands
keep the fingers of its rest pose.

`Intent` ([Performer.ts](Performer.ts)) is all a game says: the way to move in (`way`), the one to get
there in (`by`), where the point it follows will be (`where`), the place and the facing in the end
(`to`), the load (`load`) and where that lies in the world (`lies`). `performer.hands` says where the load is, for the game to draw it there.
A new job of the game picks one of the library's ways, and a new way is a line in the library's
manifest: neither changes a line here.

The same calls give the same motion: no clock and no random number is read.

## Checking it

`tools/game/verify-bodies.mjs` plays the game's day and reads every joint every frame: where it is, how
it is turned and how quickly either changes. `tools/motion/verify-holds.mjs` has bodies of four kinds carry
a general set of things, a nut to a crate, and reads how each is held.
`motions.html` shows any way of moving on an islander
([The motion preview](../../docs/reference/url-options.md#the-motion-preview)).
