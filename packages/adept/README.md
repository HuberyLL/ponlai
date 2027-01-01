# The adept package

How someone moves who walks, runs, leaps, flies, rides a sword, sits in meditation, greets, lets spells go and is
struck, whoever steers them: a player's keys and an NPC's mind say the same few things. It is made for a game that is played, so the
word comes first: the body answers in the step it is told, and is never made to wait for a movement to end. Who is sent another way
comes round to it as he goes, his eyes first.

How somebody stands, walks and runs, and what he does with his whole body at once, a cut of a sword, a great spell, a fall, is
captured motion, borne as an adept bears himself. All else no recording is played for: a few poses say where the hands and the legs are to be, and everything between is worked out from how a
body with a weight gets there. So what
the body can do is the product of its parts, and not a list of clips: any of the casts, drawn together in any of the
ways, by either hand or both, on foot, in the air, on a sword or seated.

It knows nothing of a game: which spell sends what, how it flies and whom it hits is the caller's. It imports
the motion package and nothing else, and has no clock and no chance of its own.

## Its use

```ts
const adept = new Adept( figure.rig.body, { seed: 1, manner: WOMAN } );   // MAN, if nothing is said
adept.place( at, heading, surroundings );

// STEP seconds at a time, whatever the frame rate
adept.step( { ...newCommand(), go: { x: 0, y: 0, z: 1 }, look: { yaw, pitch }, aim, spell }, surroundings );
if ( adept.release ) send( adept.release );   // in the very step the spell leaves the hand

// as often as a frame is drawn, that far between the last two steps
figure.rig.pose( adept.show( share ) );
```

- `Command` ([Command.ts](Command.ts)) is all that is asked of a body: a way to go, a look, an aim, and what is
  held or asked for once. `fast` is a run on the ground and the fast flight in the air, which goes any way it is sent, back
  and aside too; only `go.y` takes it off the ground. `act` is something to do on its feet: a greeting, a bow, a herb to gather, a pill to swallow.
- `move` is something done with the whole body (`MOVES`), on the ground, in the air or on a sword, and `armed` a sword in the right hand:
  spells are let go with the left then. `guard` has who stands hold up his sword, or both his arms, with all his weight behind it; who walks, flies or sits holds up his hands. One that is asked for while another is under way follows it as soon as that `opens`, which is how a row of cuts is made. `blow` says in
  which step one falls, and `grip` and `tip` where the sword is.
- `dodge` is a way out, toward where `go` says and back where it says nothing: it breaks off whatever he does but the blow itself, and nothing hits him for its first part (`untouched`).
- `charge` holds a spell back before the blow for as long as it is said, and it grows (`Casting.charged`, `strongly`).
- `faces` keeps his chest and his eyes on what he looks at whichever way he goes: who goes aside turns his hips toward the way he goes, and nothing above them.
- What is asked for a little too early is not lost ([Asked.ts](Asked.ts)): the last thing asked is done as soon as the one before it gives way (`Moves.gives`).
- `Solids` ([Flight.ts](Flight.ts)) is all it asks of a world: how high the ground is, and a place out of
  what is solid.
- `strike( push )` is what a blow does. A light one shakes it and it goes on; a harder one has who stands step back; a heavy one fells him, and he lies, and gets up, or throws who
  flies or is struck from below.
- `hurt` is how badly it is hurt (0 to 1), set by the caller. Who sits down badly hurt leans on his knees with his head
  bowed and breathes fast; as he mends he sits up. `ease` is how the hands are when there is nothing to do, if not as
  the manner has them: held behind the back, for one, which is the bearing of somebody of rank.
- `manner` is how somebody bears himself in all of it. A man's hands hang and his steps are long. A woman's are folded
  before her and her feet come down close to one line; she is a little slower, greets at her side, and casts with her arms curved and the
  other hand at her breast.
- `mount` and `mounted` say how what it rides lies, `guarded` how far a guard is up, `palm` and `tips` where a
  hand is: what a caller hangs its swords, shields and lights on.

[demos/adept/](../../demos/adept/) uses all of it: `Duel.ts` is the little that a game adds, and `Mind.ts` an
NPC's side of the keys.

## How a step is made

1. **Where it is** ([Flight.ts](Flight.ts); on its feet, [Walk.ts](Walk.ts)). The only thing that is steered. The
   faster it flies, the more it lies along its way.
2. **What it is like** ([Adept.ts](Adept.ts)). Read off the first: legs that step, hang, trail, stand on a blade or
   are crossed; the hands at rest, at a guard, at a spell ([Casting.ts](Casting.ts)) or at what he does on his feet
   ([Acts.ts](Acts.ts)); breath, the look, what a blow leaves. The legs know nothing of the hands. The poses are in
   [Poses.ts](Poses.ts), in the words one would use to a person.
3. **How it gets there** ([Flow.ts](Flow.ts)). The one place where anything passes into anything else. It keeps
   the speed every part has, so nothing has to be over before the next begins. What a limb has of speed that does
   not take it to where it is to be, it stops first, as quickly as a limb can. An arm goes joint by
   joint: the shoulder first, then the elbow, then the wrist.
4. **Where he looks**. The head comes last, when the trunk is where it is: it is on what he looks at, whatever the
   trunk does under it, and level but in a bend, into which it lies with the trunk. Who is sent another way turns his
   head there first; his chest and his hips follow, and none of them goes past it.
5. **What is in the way**. Feet stay out of the ground ([Tread.ts](Tread.ts)); arms go round the trunk and lie on it
   ([Clear.ts](Clear.ts)).

**He goes about** by three loops ([Walk.ts](Walk.ts)): how he stands, one stride of a walk and one of a run. Each is told with the pace it is
at. So the pace is what he is asked for, and the legs follow from it: he sets off by passing from the first loop to the second, and runs by passing on to
the third, both at the same moment of their stride. What of a foot is on the ground goes back under him exactly as fast as he goes on, which is
what a stride without a sliding foot is.

What tells an adept from the performer is how he holds himself, not how he moves, and the two come apart: the mean of a stride is the
bearing, and what goes on about it is the movement. `tools/adept/make-strides.mjs` keeps the performer's movement, at a grown person's pace and
length of step, and puts the adept's mean in place of his: upright, the chest open, the shoulders low, a woman's steps shorter and
closer to one line. The bearing is told there, in degrees.

Who looks at something as he goes does not turn from it: his feet go to and fro along the way he goes, by shorter steps. A
foot that is to stand elsewhere, because he has turned over it or come to a halt, or what he does asks for it, takes one step there.

**He drives what he lets go** ([Drive.ts](Drive.ts)): his hips turn away and into it, his chest comes after them and he sinks onto the foot he goes over, and only then is it the arm's turn. That is a
captured striker's, and nothing else of him is. How much of it is seen goes by how great the spell is (`POWER` scales all of it).

**What he does with his whole body** ([Moves.ts](Moves.ts)) is a captured person's from the hips to the hands: where the weight goes and which foot steps cannot be written by hand. What is taken out of it is how the performer
holds himself, as in the strides; what is added is what the moment asks for. His feet step to where the performer's stood, he goes as far as it takes to have whom he aims at where his sword gets to, a
thrust points at them, and his eyes stay on them. Every one of them begins and ends near how he stands ready (`STANCES`), so that any may follow any other: he comes back to that, one foot after the
other, and the next begins there. In the air his legs only go along; on a sword all below the waist is the rider's.

**He takes off and comes down** by his legs ([Leap.ts](Leap.ts)): he bends his knees and is thrown, one knee drawn up and the other leg left
behind, and the way up is the same for a leap and a flight. If the word to go up is over as his toes leave the ground, it was a leap. He comes down
onto the step he goes on with, and his knees take what speed he has left.

[Stance.ts](Stance.ts) holds the numbers a stance is made of, which are chosen so that half way between two
stances is a stance. They say nothing of lengths: any figure takes any of them. The way a hand points is told from the
chest, and its forearm lies as the figure's arm has it; so a hand gives way to its forearm ([Hands.ts](Hands.ts)) before its wrist is
bent farther than one that does nothing is.

## More of it

The motion is no better than its poses, and a pose cannot be judged from its numbers: draw it from all sides and look
at it beside a picture of what is meant before it is kept.

- **A spell** is a sentence (`Spell`): how it is drawn together, how it is let go, by which hand, how long and
  how big. It needs no code.
- **A way to let one go** is a row of `CASTS` in `Poses.ts`, a way to draw it together a row of `DRAWS`. Two
  fingers held out are the hand's usual shape; `shape` gives it another.
- **Something to do on his feet** is a row of `ACTS`: the moments it goes through, each a pose of the hands and the
  trunk, how low he is and where his feet are, and how long he takes to it.
- **Something done with the whole body** is a row of `tools/adept/moves.json`: a take, from when to when, when the blow falls and from when on another may begin. Take the whole of it, from a stance to a
  stance: one that is cut short where a limb still goes reads as one move that turns into another. `within` says how soon after the word the blow falls. `tools/adept/make-moves.mjs` says what else it may
  tell, and prints when the hands are fastest, which is where the blow belongs.
- **A way to stand, walk or run** is an entry of `PEOPLE` in `tools/adept/make-strides.mjs`: a take, a bearing, a pace.
- **Somebody else's bearing** is a `Manner`: his carriage, his strides, how his hands rest, and any of the rows above that are his own.
  It is data and names nothing of the code; `WOMAN` in [Women.ts](Women.ts) is one, and what it does not say is `MAN`'s.
- **A way to rest the hands** is a row of `EASES`, **a way to sit** one of `SEATS`, **a way to breathe** one of `BREATHS`.
- **Something else to be carried by** (a beast, a cloud) is a pose of the legs in `Adept.ts`, where the sword's is.

After a change run `node tools/adept/verify-adept.mjs`, which reads every frame of two people doing all of it
and of the same two told at random; then look at it moving on `adept.html`.
