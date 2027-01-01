# The motion package

How a figure of a person moves, whatever it moves for. A game says where a body is to be, which way
it faces there, in which way it moves ("walk there", "both hands busy low down") and what it carries;
the package answers one question a frame: from the pose and the speed the body has, how would a person
go on?
It plays people's captured motion and never blends clips by hand-written rules.

It knows nothing of this game: it imports no other package, and three.js only as the type of the
bones it writes to.

## How a body moves

A body is worked out in steps of its own, thirty a second whatever the frame rate, a little ahead of what is
seen of it. A step has five stages, each in one place:

1. **The library** ([Library.ts](Library.ts), its file [Coding.ts](Coding.ts)). Captured motion,
   thirty poses a second. Each frame is marked with the way of moving it shows, the feet that stand
   and the hands that hold something. The ways are classes of how a body moves (on its feet, a load
   before it, both hands low, seated), never of what it does it for. Where a captured body comes to
   something (stands still, sits, is at its work, takes a load, lets go of it) is an *arrival*: how far
   every frame before it still has to go is known from the capture.
   [tools/motion/README.md](../../tools/motion/README.md) says how it is built.
2. **The choice** ([Choice.ts](Choice.ts)). Motion matching, with one question asked in two ways: the
   moment nearest to how the body now is whose next second goes where its own is to, or the one that
   leads to an arrival nearest to the place it is to be at, facing as asked, and no sooner than it is to
   be there: who hurries ahead stands and waits. Whichever is nearer is gone on from. The nearest may be a
   bad one to go by: a runner who passes to one who brakes to turn round soon stands, though he was to run
   on. So a moment is weighed by what follows from it too, as far ahead as the way is seen: how far the
   body gets off its way by it, and what it costs to pass from there to another, which the library has
   for every frame. What a body did a short while ago lies further off for it, the more so the more
   lately it was, so at its work it goes through what the library has. What keeps a body where it is
   lies further off too, the longer it has been to go, be that a long way or the last step to where it is
   to begin. It leaves a capture where what its limbs are at ends, if that is soon: an arm caught in the
   middle of a stroke would jerk. Walking up, turning, stopping, sitting down, lying down and bending for a
   load are the same search, so there is no state for any of them and no table of transitions.
   A body gets to what it is asked for out of what it does now, or on its feet, never through a third thing that nobody
   asked for: the captured person may have lain down before he stood, and the body does not. And an act is begun at its
   beginning, not where its end looks like standing.
   Falling is found by the same search: a fall is an act, gone through from its beginning to its end, and what it leaves the body as is a
   rest like any other. So whoever an act leaves lying goes on to the captured rest nearest to how he then lies, of
   whichever way that is, and stays in it for as long as the act is asked for.
3. **The lead** ([Lead.ts](Lead.ts)). Where a body is to be is a point that sets off, stops and turns
   corners at once, as nobody does. The body follows a place that goes that point's way as a person goes it:
   it gathers speed and loses it as people do, and cuts its corners. The choice looks for captures that go as
   this place will, and what those are off by is made up beside them, in step with the way they go anyway.
4. **The inertia** ([Inertia.ts](Inertia.ts)). When the body goes on from another moment, what it
   differs by, in pose and in speed, dies away as a person moves from one place to another: with the least
   jerk there can be, and the longer the further it is. What differs is kept bone by bone: where it points,
   told from the middle of all the ways its joint lets it, so that an arm goes round the body and never
   through it; and how it is turned about its own length. It is the only place where one motion passes into
   another, so nothing else can make a pose jump.
5. **The fit** ([Fit.ts](Fit.ts)). One solver gives the captured pose to the figure, with all that is to hold
   there asked of the whole body at once.

[Performer.ts](Performer.ts) is one body and runs the five. [Rig.ts](Rig.ts) writes what is seen of it onto a
figure's bones, read from the figure's own rest pose.

### The fit

A figure is not the person who was captured: its arms are shorter, its trunk is thicker, what it lifts is another
thing. Turning its joints as his were turned puts its hands in its thighs. So a pose is read twice: how each
joint is turned, and what touches what. The second is asked of the figure in its own proportions:

- its parts ([Touch.ts](Touch.ts)): none goes through another, and each passes another on the side the captured
  one does, and what lies on the ground over it; a hand at the face, on a knee or on the ground is at the same place
  of the figure's own. How thick each part is comes from the figure's skin ([Volume.ts](Volume.ts));
- its feet ([Feet.ts](Feet.ts)): one that stands stays where it was put down, on the ground as it lies there, and
  one in the air goes as the captured one does, making up what it is off that by in step with the way it still goes.
  It is laid as far aside from the hips as his is, so that legs that pass each other do not meet.
  It goes over an edge, and over what lies low on its way, but is lifted no quicker than people lift a foot: it goes on
  as it gets there. And it comes down beside what lies there;
- its hands and what they hold ([Hands.ts](Hands.ts)), which is fitted along with the body.

The solver finds the pose nearest to the captured one that does all of this, each joint giving way as easily as a
person's does (damped least squares). Nothing is put right after something else, so nothing puts that wrong again.

### What is seen

Each step is fitted by itself, so what the fit changes could come and go in a moment. What is seen
([Shown.ts](Shown.ts)) is the captured pose with the mean of what was changed around then, as many steps after as
before: a change sets in before it is needed and lags behind nothing. That is why a body is worked out ahead. A foot
that stands is then put where it stands to the last bit; the leg bends the little that is missing
([Limb.ts](Limb.ts)). No arm is bent so for a hand: what the hands hold is put where they are seen to have it.

Three rules follow for whoever changes the fit:

- What the fit is *given* (the captured pose, where the body is, a load's own way) must go smoothly. What can change
  at once, as a step's edge under a foot, is *asked* of it, since only what it changes is smoothed.
- What the body does of its own to have something (a hand's way to a load and its turning, a step elsewhere) goes on from
  what was asked before when that is another at once, and gets there as anything does that a body moves (`Passing`,
  [Inertia.ts](Inertia.ts)). So neither taking hold, nor letting go, nor another capture is a jerk.
- What is asked is read from the pose given, never from the fit's own answer. That would answer to itself, and a body
  could stay in a bad pose it once came to be in.

The library's motions are all kept on one standard body, and were given to it by the same fit, with the performer as
the captured person ([tools/motion/standard.mjs](../../tools/motion/standard.mjs)).

## What is done over the hips by itself

People wave, speak and strike as they walk. That is two motions at once, and no library has every pair of them. So a body may be
given a second moment of the library for all that is over its hips (`Intent.upper`, [Above.ts](Above.ts)): the back, the neck, the head
and both arms. The hips and the legs go by the first, as ever.

- **The chest is turned as the captured one's is, seen from the way that body goes**, and not from its pelvis, which sways with
  each step. To that comes what the chest of the walking body itself sways by, so that the two are of one body.
- **It is put together before the fit.** The performer lays the one over the other where it reads the library, and all that
  comes after knows one captured pose: the fit, the feet, what is seen.
- **The legs are chosen by the legs alone** while it lasts, so what the arms do never changes where a body walks. And what
  either half is off by, as it passes to another moment, dies away in a time of its own.
- **Who is at an act and is then sent off goes on with it** over his hips from the moment he is at, and walks. He need not end it first.
- It waits while both hands carry something.

An act (`through` in the library) is done once and gives way to the legs' own motion; `nth`, when it changes, begins it anew. A way that can
be gone on with goes on.

## The fingers

A hand's shape is twenty numbers ([Fingers.ts](Fingers.ts) `Shape`): of each finger how far it leans aside, and how far each of
its three joints is bent. They are read from where the bones point, never from how a skeleton counts its turns, so a shape
means the same on any hand, left or right. Whatever is the first of these to be there says what shape a hand has:

1. what it holds: each finger bends until it touches that;
2. the shape it is asked for (`Intent.shapes`), another for each hand if need be, by its name ([Shapes.ts](Shapes.ts) `SHAPES`: flat, a
   fist, two fingers held out as a sword, a pinch; a new one is a line of twenty numbers there);
3. the captured one, where the performer's fingers were captured;
4. the figure's own at rest.

They pass from one to another as anything else does that a body moves. A thumb turns about its own length as it comes before
the palm; no capture tells that well, so it is worked out from how far it is bent.

## What the hands hold

Any thing is held as a person of the body's size would hold it, and none needs a motion of its own. Three
questions are answered apart, each in one place:

1. **How the body moves with it** is captured. A thing leaves the ground and comes down to it in a captured
   lifting and setting down, of both hands or of one, and at no other time. Between the two the legs go as
   they do without it, by the captures of whoever walks so with empty hands, and the arms are held as those
   hold theirs who carry so: the one that carries something alone (`arms` in the library), or both, and the
   back with them (`bearings`). They go over to how the captured ones set theirs down over all the way that those go
   down, from when they set out (`sets`): some take a second over it and some two. A hand that has something to itself
   keeps it where the other is enough (`keeps`: eating, sitting).
2. **How the thing is held** is the thing's own to say ([Load.ts](Load.ts)). It gives its size, its weight,
   its shape, whether it is open and where its handle is, if it has one; `holdOf` reads from these, against
   the body's size, whether it goes in the fingers, in the fist, hanging by its handle, on both palms, between
   them, in the arms or on a shoulder. So a bucket that a grown body carries by its handle a child holds by
   its sides. A thing that is held as nothing of its kind is says so itself (`hold`, `way`).
3. **How the hands lie on it** is worked out. Each hand has a place on the thing's surface, where the fit brings its
   palm, turned to it, within what a wrist and a forearm can do; then each finger bends until it touches
   ([Fingers.ts](Fingers.ts)). Both ask the thing one question, how far a point is from its surface (`gapTo`), so
   any size fits.

What holds all three together ([Hands.ts](Hands.ts)):

- While hands hold it, the thing is where they carry it, clear of the belly, the head, the legs and the feet
  by its own size, and what is open stays upright. So neither is ever where the other is not, whatever the
  captured person held. Which way a shaft lies in the fist is read from the captured person's thumb, never from the
  figure's own, which is turned by the shaft already. And what both hands have before the body is looked for before
  him, though he may hold nothing there (`before`, [Touch.ts](Touch.ts)): from inside him no side of it is the near one.
- Before they take hold the hands go to it along with the captured ones: of what they have further to go they have
  done as much as those have of their own way (`near`). So a body stoops when the captured one does, and as far as its
  own thing asks. A palm turns to it whichever way round an arm turns about its length.
- While none do, it lies on the ground: where the game says, or where the body chooses, before it or beside its
  work, wherever that is even, and close about it too (`unevenUnder`). A foot that would stand in it steps out of it.
  How a thing lies on a slope is one rule (`lieOn`), which a game that draws its own heaps lays them by too, so nothing
  moves as it passes from the hands to a heap.
- What takes both hands goes a way of its own between the ground and where they carry it, as a person moves a thing,
  and the palms go with it: at its sides until there is room under it, then in under it. It is laid clear of the legs,
  and let go of where it lies, not over it. On the shoulder one hand bears it and the other but steadies it, its palm on
  the inner side; that one takes hold of it anew before the two bear it down.

## What two do together

A handshake, a dance, a thing thrown and caught is one motion of two bodies, and was captured as that: two people at once, each
where he was from the other. So there is nobody here who acts and another who answers him. The act ([Together.ts](Together.ts)) is
one thing in the world, with one clock and one place, and tells either body, at that body's own steps, where it is, in which moment
of the library, and what its hands are at.

- **They meet.** The act is put where the two have the least way to it, and anew as they come. Each walks there as it walks anywhere.
  Who sits stays, and so does who has stood for a while: the other comes to him.
- **They begin at one moment**, by the choice's own question asked of both at once: the moment of the act nearest to how the two are
  and how they stand to each other, with time enough for both to be in their places when the first of them touches the other. So
  they may begin as they still walk. Until then the longer they stand, the less near does. What is done once, as a dance, begins at
  its beginning; what can be gone on with, anywhere in its first third.
- **Each is drawn into its place** with the least jerk, from the speed it has, and in no less time than that takes.
- **What touches, touches.** Hands that meet come to the middle between where the two have theirs, or as near to it as the smaller one's
  arm gets; a hand that lies on the other comes to the same place of the skin that one has. It is one more thing asked of the whole body
  in the fit, and each keeps its arms, its shins and its feet out of the other's body as out of its own, on the side of it the captured one is on, from when
  they come near each other on.
- **Two of unlike size** are as far apart as goes with their mean size, and get as far with each step as the smaller can.
- What can be gone on with (walking arm in arm, talking) goes on from its end by the same question, for as long as it is asked for; two
  who walk so go where they are sent.

A thing that goes from one to the other is where `thing` says: in a hand, going over to the other's, or in the air as a thrown thing flies.

## What holds the pace true

- The captured steps carry the body. Its place is drawn toward where it should be only by a small
  share of the way it goes anyway, so it does not glide; it falls behind and catches up instead. What
  an arrival would end off its place by is made up over all that the body still moves until then.
- What the body goes beside its capture is a speed of its own, which changes no more suddenly than a push would
  change it. As it passes to another capture, one that goes quicker, slower or another way, its whole speed stays what
  it was. Else every part of it would jump alike, which no look at its joints shows.
- What a body adds of its own to the captured motion (passing into another capture, a step to stand elsewhere, a
  load's way to the hands) takes the longer the further it goes, and never pushes harder than a person at ease does.
- Captures play at their own speed. A smaller body moves quicker, by the root of the legs' lengths,
  as gravity has it. A load that goes further than the captured one did, up from the ground or onto a
  shoulder, takes the longer for it: the capture plays as much slower as the hands would else go
  quicker than the captured ones.
- A body asked for more than its captures do goes as quickly as they do. The answer to a body that
  falls behind is a quicker capture, never a quicker playback.

## Using it

```ts
const library = await readLibrary( files ); // one or more files of tools/motion/
const choice = new MotionChoice( library ); // shared by every body that moves by it
const rig = new Rig( figure, names );
const performer = new Performer( choice, rig.body );
performer.put( { x, z, turn }, 'free', pick, null, ground ); // null: the load it carries
// each frame
performer.step( dt, intent, ground );
rig.pose( performer.shown );
```

A load is `{ id, half: [ 0.17, 0.12, 0.14 ], weight: 6 }` and no more; `shape`, `open` and `handle` say what is
not a plain box. The names of a rig's finger bones are optional (`RigNames.fingers`): without them the hands
keep the fingers of its rest pose.

`Intent` ([Performer.ts](Performer.ts)) is all a game says: the way to move in (`way`), the one to get
there in (`by`), what is done over the hips by itself (`upper`), the shapes of the hands (`shapes`), where the point it follows will be (`where`), the place and the facing in the end
(`to`), the load (`load`) and where that lies in the world (`lies`). One who is struck down is asked for `fall`, and one whose
strength goes for `collapse`, with no place to be at (`to: null`), for as long as he is to lie; he gets up when he is asked for
anything else. `put` in such a way lays him down as it would have left him. `performer.shown` ([Shown.ts](Shown.ts)) is all
that is to be drawn: where the body is (`place`, `height`; the rig has it lean with the ground it lies on), its pose, and where its load is (`at`, `turned`).
A new job of the game picks one of the library's ways, and a new way is a line in the library's
manifest: neither changes a line here.

What two do together is one `Together`, which both are given as long as they are to do it:

```ts
const together = new Together( [ a, b ], 'greet' ); // the one who does it, where one does, and the other
// each frame, for each of the two
a.step( dt, { ...intent, with: together }, ground );
```

It brings them to each other, and it is `done` when it is over. What can be gone on with is over when it is no longer given. What
acts there are is in `library.acts`.

The same calls give the same motion: no clock and no random number is read.

## Checking it

`npm run check` runs three, each with planted faults of its own (`--faults`):

- `tools/motion/verify-moves.mjs` plays every way of moving and every thing carried on the figures of `packages/figure`, and
  reads their skin for what no person's body does: a part through another, a foot that stands in the air, a hand
  bent back, a start more sudden than the captured one; and their way for a body that nearly stops on it, hurries
  or stoops before the captured one does. It has two of them do all that two do together, and reads as well whether they
  begin, whether their hands are on each other, and whether one is in the other. `--all --table` prints each motion's worst moment;
- `tools/motion/verify-holds.mjs` has bodies of four kinds carry a general set of things, a nut to a crate, and reads
  how each is held; and has them take a thing up from wherever they stand about it;
- `tools/motion/verify-parts.mjs` has three bodies walk with something else done over their hips, and reads whether the legs
  and the arms each do what they would alone; and reads each named shape of a hand from the bones that are drawn.

`motions.html` shows any way of moving on a figure
([The motion preview](../../docs/reference/url-options.md#the-motion-preview)).
