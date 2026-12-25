---
name: building-motion-libraries
description: Makes characters move as people do from a library of captured human motion, by motion matching, inertialization and one fit of the whole body, and finds what is wrong when a figure's hands go through its body or are twisted, its feet slide or hover, its pose pops or quickens for a moment, it marks time in half steps, glides to its place, falls behind, works or sits a metre off, or walks at a hurried pace. Sorts the motion by how the body moves rather than by what the game does, chooses takes by performer, licence and speed, cuts and marks them from a manifest, keeps every transition in one place, never plays a capture faster to go faster, and reads every joint of a played day before a sheet of stills is looked at. Use whenever human characters are animated in a real-time game or renderer (three.js first), when motion capture is chosen, cut or added, when hand-joined animation clips or state machines are to be replaced, or when a character's movement is said to be stiff, sliding, jumpy or unnatural.
---

# Building motion libraries

A figure looks alive when every moment of it follows from the last as a person's would. Clips
joined by hand get there one join at a time and break with each new action. The method here: a large
library of what people did, a search that goes on from the nearest moment of it, one place where
motions pass into each other, and one fit of the whole body to its own proportions, the ground and what
it holds.

## Rules for the whole task

- The game says where a body is to be, which way it faces and how it moves there; it never names a
  capture. The test: a new job in the game changes no line of the motion code.
- Ways of moving are classes of the body's movement (walking with a load before it, both hands low),
  never of the job (cooking, felling). Two unlike jobs must be able to use a way.
- Real time is the captured time. A body that must go faster gets a faster capture. Changing a
  playback rate, sliding a figure to its place or stretching a step hides a missing capture, and
  is read as hurry or as ice.
- A change of motion happens in one place, which keeps the body's pose and its speed and lets the
  difference die away. A second blend anywhere else is a defect.
- One performer for one figure. Two people's gaits joined read as two people, however smooth the
  join.
- A pose is not its joint angles. Copied to a body with shorter arms they put its hands in its thighs, and
  each limb put right afterwards puts another wrong. A pose is also what touches what: read that from the
  captured body, and fit the whole figure to it at once. This holds twice, as a take comes on to the
  library's body and as the library comes on to a figure.
- Coming to a place is captured motion too. Standing still, sitting down, lying down, bending for a load
  and letting go of it are one thing: a moment a body comes to, with the way there before it. One search
  finds them all; a state or a rule for each is the thing that breaks.
- What hands hold is the motion's business, from the ground to the ground. The game says what is carried
  and where it lies in the world, and draws it where the hands have it.
- Prefer a missing capture found to a rule added. A special case in the search or the fit is
  usually a stretch the library lacks: a start, a stop, a turn, a stand, a way down.
- Read numbers over a whole played day, then look. Every measure below can pass on a figure that
  does the wrong thing, and a sheet of stills can look right on feet that slide.

## The project's facts: the binding

Steps marked "(binding: X)" need facts about the project: where the library, its manifest and its
build are, the performers and their licences, the code that chooses and fits, the checks and the
preview. Read section X of `docs/bindings/building-motion-libraries.md` when you reach the step. If
the project's `AGENTS.md` or `CLAUDE.md` names another file for this skill, that file wins.

No binding: find what the characters' motion loads from and the code that plays it, list what the
characters must be seen doing, and offer to write what you found as the binding when the work ends.

## Workflow

### 1. List how bodies move (binding: Ways)

Take every action of the game and write how the body makes it: on the feet or down, what the hands
do and at what height, what is carried. Merge those that a stranger could not tell apart without the
props. A few dozen ways cover a game of hundreds of actions.

### 2. Choose the takes (binding: Takes)

- The licence first, from its own text: commercial use, redistribution in the project's form, and
  the credit it asks for. A dataset for research alone is out, however good.
- Then one performer who has most of the ways, for a figure's own set. Optical capture before inertial or
  video-based: planted feet stay planted in it.
- For walking, continuous takes with starts, stops, turns on the spot and in motion, curves, and
  slow to quick, some minutes in all. Measure the ground speed each way of travelling reaches over a
  second, in leg lengths, against the speeds the game asks for, before anything is built.
- For an action on the spot, takes that begin and end standing: the way in and the way out are the
  performer's.
- For each way of travelling, a stretch of standing still in it, or a body that stops will hold the
  middle of a step.

A load is often captured only at a stroll, which reads as hurry when it is played quicker. Let a body go
by the same captures whether it carries something or not, and take from the carrying how the arms and the
back are held, which hardly changes with the steps. The captured load is for taking up and setting down.

A room lets a person run for a second or two. Carry such a take on by its last stride gone through again,
so that who runs on does not change captures at every other step; by a single step and its mirror image
only where the performer goes straight, or the body runs to and fro.

### 3. Clean, cut and mark (binding: Build)

- Low-pass at the capture's rate, forward and backward, on each joint's turn as a quaternion, before
  frames are thinned: 6 Hz for everyday motion, 10 to 12 for blows and throws.
- Find what the capture's solver has wrong before anything is built on it. Markers say where a bone points and
  hardly how it is turned about its length: take the hinge of an elbow and a knee from the bones'
  directions; read a palm's turn as one angle of the whole forearm, and share it with the wrist last of
  all; take a hand bent past a person's range for one whose markers were lost.
- Read the floor from the feet that stand on it, and each foot from how it stands. A room's floor is often
  a degree off level in the capture's axes, which is centimetres a few metres on: one height for a whole take
  leaves feet hovering.
- Bring every take onto one body by the fit of step 4, with the performer on his own bones as the captured
  person, and to one unit: lengths in leg lengths, time in the performer's own seconds. A smaller body then
  runs its time quicker by the root of the ratio of legs.
- The root is the hips' place on the ground and the way they face, both smoothed over a stride.
- Mark each frame with its way from the body's own stance, not by hand; frames between two ways are
  ways in and out. Fail the build when a stretch does not show what the manifest says.
- Mark a foot planted when its toes are low and slow. A runner's is so for two or three frames, and may
  be drawn some centimetres up: take where it is slowest against how fast he goes. Fail the build when a
  foot is unmarked for longer than a step takes, for that step is carried through the air.
- End a stretch where the performer is at nothing. A body that follows it to its end leaves it there.
- Mark the frames in which hands hold something, from the thing itself where it was tracked, else from
  where the hands are lowest between a way that holds one and one that does not.
- Mark where a captured body comes to something (its arrivals), and store for every frame how far the root
  still moves until then.

### 4. Choose, pass, fit (binding: Runtime)

- Compare the place of the root and its facing over the next second, the feet, the hands and the
  head, and the speeds of the feet, the hands and the hips. Divide each group by its own spread.
- Have the body follow a place that goes as a person does, gathering speed and cutting corners, and never
  the game's own point, which starts, stops and turns at once.
- Search a few times a second and leave the present capture only for a clearly nearer one, and at the end
  of the stroke the limbs are at. A limb caught halfway jerks.
- Whatever keeps a body where it is while it is to go costs alike, staying and any other moment that would
  not set it off. Charge the first alone and it hops from one such moment to the next.
- Limit what is wished for to what the way's captures reach. A wish beyond them makes the search
  return to the same quick half step again and again.
- Ask the search two things at once, and go on from the nearer: the moment whose next second goes where
  the body's own is to, and the one that leads to an arrival nearest to the place it is to be at, facing
  as asked. For the second, what the arrival would end off the place by is a cost beside the pose's.
- An arrival is a matter of when, too: charge one that is there sooner than the body is to be. The cheapest
  is else the shortest, so the quickest, and the body hurries ahead and waits.
- An arrival for hands is where the load is, not where the feet are: the captured hands' spot, moved ahead
  by the load's own depth, so that it is never taken from or laid on the feet.
- Weigh a moment by what follows from it, not by its next second alone: how far off its way the body gets by it, and
  what it costs to leave it there for another. Find that for every frame as the library is built, by a search from
  each, in two or three rounds. A runner else slips into the capture of one who brakes to turn round, and stands.
- Leave no gap between a body that waits where it is to begin and one that is on its way there. One that is a step
  off and driven by neither stands there for ever: have bodies take a thing up from all round it, and time them.
- Pass by inertialization: the offset in pose and in speed at the change, dying away with the least jerk, the
  longer the further it is. A spring is quickest at its start, and that is seen as a twitch.
- What is asked of a hand (where it goes, how it is turned, how near it is to have come) passes likewise from
  what was asked of it before when the next capture asks another thing.
- Keep the root's whole speed through the change: the captures' own and what the body makes up beside them, taken
  together, and let the second change only as fast as a push would. Pass on the difference of the captures' speeds while
  what is made up is worked out anew, and the same difference is put right twice: the whole body is shoved.
- Tell what differs at a change by each bone's turn from the middle of its joint's range, not by the shortest arc from the
  one pose to the other: that leads a hand from before the body to behind it through the trunk.
- What our hands have further to go than the captured ones goes along with those hands' own way to the touch. Laid over how
  near the thing is instead, it has the body stoop while the captured one still walks up to it.
- Lock a planted foot where it was put down and let it go when it is dragged. One in the air goes over a string pulled taut
  over the ground's edges and what lies low on its way, no quicker than a person lifts a foot, and waits before an edge
  until it is high enough.
- Make up what an arrival is off by over all that the body still moves until then, never over time alone:
  a body that stands still is not to glide.
- What both hands hold goes a way of its own between the ground and where it is carried, clear of the body by its
  own size, as a person moves a thing (the least jerk, the longer the further); the palms are asked to be on it.
- Where two captures share a body (one's legs, another's arms), let the one hand over to the other along the captured
  movement, from when the captured hands set out until they are there. A fixed time is too short for whoever does it slowly.
- Fit last, in one solve over all joints (damped least squares) that starts from the captured pose and asks for
  all of it together: planted feet, palms on the load, hands at the face or the knee as far from it as the
  captured ones, no part in another, each passing the other on the side the captured one does.
- Average only what the fit changes, over a tenth of a second and more to either side, and pass the captured pose
  through as it is. The body has to be worked out so much ahead of what is drawn; then a correction comes and
  goes unseen.
- Give the fit only what goes smoothly. What can change at once (the ground at a step's edge, the side a thing is
  on) is asked of it, so that it is averaged with the rest.
- Read what is asked from the captured pose, never from the fit's own answer: a body that answers to itself stays
  in a bad pose once it is in one.
- Keep and average the changes as quaternions. An axis times an angle turns into its opposite at half round, and the
  mean of the two is no turn at all.

### 5. Read a day of it (binding: Check)

Play the game with one figure through every way, each with its approach and its leaving, for each
performer. Read every joint every frame, and judge:

| Measure | What it reads | A usual cause |
| --- | --- | --- |
| Jump | A joint's speed changing by several m/s in a frame | A change of capture beside the one place for it |
| Sudden | A joint that quickens more than the captured one does about then | An offset taken in at once; what the fit changes not averaged |
| Twitch | A part of the body turned harder than the captured one is about then (rad/s²), read in the world | A step that is not marked; a stretch that ends in the middle of a movement; a limb put right after the fit |
| Shove | The root's speed, or its turning, changing harder than the captured one's does about then | The speed made up beside the capture worked out anew at a change |
| To and fro | Changes of capture within a second | A cost that the present capture pays and the others do not |
| Through | How deep a part of the skin is in another, in what is held or in the ground | Joint angles copied to other proportions; limbs bent one after another |
| Wrist | How far a hand is bent and turned on its forearm | Markers lost in the take; the palm's turn put on the wrist alone |
| Hover | A standing foot's sole over its ground | The floor of the take taken for level |
| Halt | How much slower than it is sent on the body goes in the middle of its way | A moment chosen by its next second alone |
| Hurry | How much quicker it goes, though it is not behind | An arrival judged by where it ends, not by when |
| Stoop | How much further on its way down the head is than the captured one's | The further way of the hands laid over their distance from the thing |
| Slip | The share of planted frames in which the toes move | A pull toward the place that is no share of the travel; a body asked for more than its captures reach |
| Half steps | A moment played again less than a stride after | A wish the way's captures do not reach |
| Behind | How far the body trails where it should be | The same; or a way down and up longer than the game allows for |
| Arrival | Seconds until it stands there, facing right | No capture of small steps or of turns on the spot |
| Shown | The share of an action's time its way shows, and from when | No captured way into it from where the body stands |
| Seat | How far from the seat it comes to rest, and from how far off it goes down | The way down not corrected; an arrival taken up too far from its place |
| Load | Its speed's change in a frame, how far off the ground it lies, a foot in it, a palm off it | The load fitted apart from the hands; its size left out of where the body stands |

Read them from the skin that is drawn, not from the fit's own idea of how thick a body is, which would hide a
fault in that. Prove each with a planted fault: a figure drawn on its point, one whose inertia is dropped, one whose
feet are left as captured, one given the bare joint angles. Read the root beside the limbs: when the whole body jumps, all its
parts jump alike, and no measure of one against another shows it.

Before a fault is mended, find the step that brings it in: read the same measure of the performer on his own bones,
on the library's body, on the figure with the joint angles alone, after the fit and as drawn. The first that shows it
is the one to change; a mend further on hides it in one motion and leaves it in the others.

### 6. Look (binding: Preview)

Make a sheet of each way from the game's own camera and from near by: the way in, the middle, the way
out. Say what the figure is seen doing. Look at the smallest and the oldest body too, and at hands
against what they hold.

### 7. Report

The ways and the seconds the library shows each; the takes used, their performers' sets and licences;
the measures before and after; what no free capture was found for, and what stands in for it.
