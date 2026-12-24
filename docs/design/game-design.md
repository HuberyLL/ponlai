# Game design

What the game (the page at `/`) is, the decisions behind it, and what to avoid. Read this page before
gameplay work; change it when a decision changes. Nothing is built ahead of it. How the code carries
a decision out is in the header comment of the module that owns it; where the code lives is in
[Architecture](../../ARCHITECTURE.md#code-map). What the player sees on screen is in
[Game UI](ui.md).

Contents:

- [The game in one sentence](#the-game-in-one-sentence)
- [Why it should be fun](#why-it-should-be-fun)
- [The player](#the-player)
- [The islanders](#the-islanders)
- [The body](#the-body): attributes and abilities, needs, states, health and death, warmth, sleep
- [Pressure](#pressure)
- [Layout matters](#layout-matters)
- [The long arc](#the-long-arc)
- [The island](#the-island)
- [Time and thinking](#time-and-thinking)
- [Actions and perception](#actions-and-perception): actions, what an islander can do, people,
  building, items, gathering, facilities and fuel, rules and beliefs, perception, what reaches an
  islander, the mind, when the body decides, the brain, the stand-in
- [Not now](#not-now)
- [Open questions](#open-questions)

## The game in one sentence

You lead the people of a small island: you plan its layout and build it, and you direct its
islanders in plain language. Under the pressure of scarce food, scarce fresh water and rough
weather, a few people on a small island grow into many, who are ever harder to lead.

## Why it should be fun

- **You talk to people, you do not press buttons.** Orders are given in natural language to
  islanders driven by a language model. They understand, misunderstand, agree, argue and suggest;
  how you speak to them is part of the play.
- **You decide the layout.** Planning where things go is the heart of a management game
  (Frostpunk, Banished, Islanders). The player plans and places the buildings and the layout. The
  islanders build what the player plans; they do not plan the town, which they would do chaotically.
- **The pressure is plain.** Hunger, thirst and storms need no explanation, and the sea, the sky
  and the weather the player watches are the same ones that threaten the island.
- **Not an "AI town" to watch.** The player acts all the time, and the islanders answer to them.

## The player

- The player is the island's leader, like the Captain in Frostpunk. The islanders know the player
  exists and speak to them directly.
- The player never controls an islander's body. They give orders and directions, and the islanders
  carry them out in their own way, since talking to people is the play (above).

## The islanders

- Each islander is a person with a character, a memory and their own judgement, so that how the
  player speaks to them matters.
- They can trust the leader, push back ("not now, the storm is coming"), ask, or propose a better
  way. Their attitude to the leader follows from what happened when they followed past orders. It
  is held in their memory, never in a morale number.
- They act through four primitive actions of the body ([Actions](#actions)), and choose between
  whole things to do ([What an islander can do](#what-an-islander-can-do)).
- They live a life, and a game day is a year of it. A body is a man's or a woman's at its age, from
  a child of two to the stooped old (`packages/island/characters/Ages.ts`), and it changes smoothly
  as it ages. What it can do changes with it ([The body](#the-body)).
- Each islander dies when their health runs out, of what took the last of it, or of old age at a
  lifespan drawn once, when they arrive, the way lifespans are distributed in a present-day
  population with accidents left out: the life the body was born with
  (`packages/game/sim/life.ts`). The island's record notes the death and its cause.
- A game starts with three grown islanders: a man, a woman and one of either, 20 to 35 years old.
  They wake lying on the island's beach, a few steps apart and within hearing of one another, by
  the coconut palms ([the island's page](island.md) says where). Each lies there, just woken, and
  sees the others lying on the sand. They may talk as they lie; each gets up when they first do
  something else.
- They live among each other: they speak to those near them and to the player, hand each other
  things and follow one another ([People](#people), [Speaking](#speaking)).

## The body

Each islander's body is a handful of numbers, and the rules read nothing else: what a person is like
is in their character and memory, what they can do is in these. The numbers are first values, each
written once in the header of the module named, to be tuned together.

### Attributes and abilities

- Four attributes: strength (heavy work), dexterity (fine work), constitution (how fast health is
  lost and comes back) and athletics (walking, and climbing a palm). Each is the body's peak, drawn
  once when it arrives around its sex's mean, the sexes overlapping widely, and scaled by age, so a
  child and an old person are weaker and slower than they were at their peak
  (`packages/game/sim/attributes.ts`).
- An ability is what the islander can do now, as a share of an ordinary adult at their peak: its
  attribute as it is now, times the effect of each state it is in. Walking speed is the athletics
  ability times an ordinary adult's at their peak, 1.3 m a second on screen at the game's day (a
  usual walking pace, not sped up for the game), slowed by the load carried ([Items](#items)), and
  set in `packages/game/sim/types.ts` (`WALK_SPEED`); each kind of work leans on an
  attribute (gathering branches on dexterity, gathering stones and felling on strength, picking
  coconuts on athletics, building on strength and dexterity both: [Building](#building)), so a deft
  picker gathers sooner and a strong feller fells faster (`packages/game/sim/abilities.ts`).
- What an islander can carry, the load limit, comes from strength: 30 kg for an ordinary adult at
  their peak, times their strength ability, so hunger, tiredness, cold, heat and illness lower it
  as they lower work, and a child carries little.

### Needs

- Satiety, hydration and energy, 0 to 100, fall with time and rise when the islander eats, drinks
  or sleeps. Satiety and hydration are how the pressures of food and fresh water reach each
  islander ([Pressure](#pressure)); energy is the day's own rhythm.
- Hydration falls 96 a day, satiety 72 and energy 120 while awake: someone drinks about every eight
  hours and eats about every twelve. A body asleep loses less water than one awake, but the needs
  fall at one rate asleep or awake: the night costs 40 of hydration, so the islanders drink before
  bed and on rising.
- The sea cannot be drunk: the island's water is its coconuts. A need falls only where something
  answers it. Thirst falls only on a world where a palm the islanders can walk to bears coconuts,
  so on a saved island without one, hydration holds where it is and nobody dies of thirst. The
  interface still shows it (`packages/game/sim/needs.ts`).
- Keeping warm costs satiety and keeping cool costs hydration: in a cold air the stomach empties
  faster, in a hot one thirst grows faster ([Warmth](#warmth)).

### States

A state is a condition the islander is in, read from the body's numbers: hungry, thirsty and tired
when a need is low; chilled, cold, heated and hot from the body temperature; ill when health is
low. Every effect of a need or of the body temperature goes through a state, along one chain: a
number past a line, a state that slows walking and work, then, further on, lost health, then
death. Perception shows the states held (`packages/game/sim/states.ts`, the states in
`packages/game/sim/content/`).

### Health and death

- Health, 0 to 100, is lost only to a state that harms (an empty stomach, no water, no sleep at
  all, a body too cold or too hot) and comes back slowly with nothing harming it. Constitution
  scales both: a hardy body loses it more slowly and regains it sooner.
- At 0 the islander dies, of the harm that took the last of it: starvation, dehydration,
  exhaustion, cold or heat. Old age is a cause of its own (`packages/game/sim/health.ts`).

### Warmth

- The air has a temperature where each islander stands: today the island's, the same everywhere,
  coldest at sunrise and warmest after noon, each day a little different. The sky narrows the
  day's swing: under fair cloud the dawn is a little warmer and the afternoon a little cooler than
  under a clear sky. A lit fire adds to it near the fire
  ([Facilities and fuel](#facilities-and-fuel)); shade, shelter, clothes and wetter weather will
  change it or what a body bears.
- The islanders have nothing on, and a body with nothing on bears 20 °C to 35 °C. The island's
  dawns are 15 °C to 19 °C, so a night in the open is a little cold: chilled, on the coldest clear
  dawns cold, never harmed. Only a lit fire warms.
- Within the range a body bears, its temperature stays normal or goes back to it. Outside it, the
  temperature settles at a balance off normal, further the further out the air is, and stays
  there: a little outside the range is discomfort (chilled or heated, slightly slower work), never
  a slow death; only air far outside it brings a body to the lines where cold or heat harms. Cold
  and heat are the same rule mirrored (`packages/game/sim/warmth.ts`).

### Weather

- The weather is a rule of the game: the sky and the wind change on a seeded chain, each game its
  own, and the save keeps it, so a loaded game goes on with the weather it had and its forecast
  holds (`packages/game/sim/weather.ts`). The island shows what the rules say.
- Today's skies are clear and fair, a sky holding for 1.5 to 4 game hours and changing over half an
  hour to an hour.

### Sleep

Energy falls while awake. An islander sleeps on the ground wherever they stand, at any hour, until
rested or until they do something else. Nothing makes them sleep and no hour is for sleeping: the
rules read energy and how long one has slept, never the clock. Staying up costs slower work, then
health (`packages/game/sim/content/sleep.ts`).

- Only someone sleepy can fall asleep: at 30 energy or below, where the body feels sleepy,
  fourteen hours awake from rested. Above it, sleep is not among what they can do, only rest, as a store
  with no room offers no storing. Once asleep, they sleep on until rested.
- Someone whose sleep ended short of rested (woken by the cold or by thirst, or gone to do something
  else) can fall asleep again for one sleep cycle, ninety minutes, whatever their energy, and feels
  that they could. After that they are wide awake until sleepy. The new sleep starts light like any
  other, so a broken sleep costs a light first cycle each time, and breaking sleep on purpose never
  pays.
- Asleep, energy stops falling, and a sleep gives back more the deeper it is. It starts light and
  deepens evenly over its first ninety minutes, one sleep cycle, then gives about 7.6 an hour on
  the ground. So a short sleep gives little and every sleep pays its first cycle once: one long
  sleep is worth more than the same hours in pieces.
- The rate is set by the day: waking rested, staying up until sleepy and sleeping on the ground
  until rested takes 24 hours, fourteen awake and ten asleep, though nothing reads the clock.
- The best way to sleep under these rules is once or twice a day, for a long time: sleeping four
  times a day or more leaves at least an hour less awake (`tools/game/verify-sleep.mjs`).

A body that sleeps cold rests more slowly: chilled, at three quarters of the rate; cold, at half
(`packages/game/sim/content/condition.ts`). A night on the ground without a fire is chilly, so
the same sleep takes over thirteen hours, and hunger and thirst fall all the while: one may wake
thirsty. Thirst or hunger at its critical line asks the body even asleep, so one is woken by it,
drinks or eats and lies down again while they still can. Sleeping by a lit fire is what keeps the
night at ten hours.

A bed is a building of four logs and three culms that one islander at a time sleeps in. Off the
ground it gives energy back half as fast again, after the same light first cycle, so a night's sleep
takes about seven hours instead of ten (`packages/game/sim/content/bed.ts`).
The air alone decides warmth, so a bed does not change it.

## Pressure

1. **Food**: the island holds little food, and more people need more.
2. **Fresh water**: the sea is all around but cannot be drunk.
3. **Weather**: storms, long rain and fog have to be prepared for. The weather that the scene
   already simulates is the source of this pressure.

Without pressure, orders and layout would not matter. So every core system feeds one of these
pressures or the growth of the island's people; a system that feeds none is left out ([Not now](#not-now)).

## Layout matters

The layout changes outcomes, not just the look. Distances set how long work takes, where a building
stands decides how it fares in a storm, and what stands next to what can help or hinder. Avoid a
layout that is only decoration. In play, the player wants to rebuild after watching their islanders
walk the long way every day.

## The long arc

- Start: a few islanders on a small island.
- Growth: more people arrive on the island, which stays the same size
  ([The island](#the-island)).
- The challenge grows with it. With three people the leader can talk to each one; with thirty they
  cannot, and must delegate: put someone in charge of fishing, have someone lead the roof repairs.
  Leadership structure grows out of play, never from a rule system.

## The island

- **Generated once**: the island is generated whole when a world begins, from its seed and its
  size (small, medium or large: 3,000, 5,000 or 8,000 m² of flat land), and its land never
  changes in play. The player names a world on the create page: its size, and a seed, a number or
  any text, left empty for a random one; the pause menu shows the seed so it can be shared. The
  save keeps the world's name and a record of its island (its land, walkable ground, start and
  resources), and loading builds the island from that record, so a later version of the generator
  never changes a saved game's island, and a save moved to another browser as a file plays on the
  same island. There is one save slot, and a new world replaces it after asking.
  The URL options `seed` and `size` name a world the same way. What the island looks like, its
  coast and the checks every world passes: [The island](island.md).
- **Why**: the game is planning and management. A fixed island lets the player plan the whole
  layout from the start, and the space they have is a limit they plan within.
- **Deterministic**: the same seed always gives the same island, whatever the thread count or the
  order the chunks are built in. The world is built in chunks; what a chunk holds and how far beyond
  its edges it reads the land is in the header of `packages/island/world/Chunks.ts`.
- **Flat and limited**: the land is a near-level plateau with its rises and falls only along the
  coast, so the player plans on flat ground, and its size is the limit they plan within. The coast
  stays irregular and natural, like a real island; avoid a shape drifting toward a square or a
  circle.
- Plants that matter to play are content placed in the world, not part of the terrain.

## Time and thinking

- The world never stops while an islander thinks. A model call takes seconds; meanwhile the
  islander keeps walking, working or idling, as people think while doing other things. Avoid a
  world that pauses for an answer.
- So orders are directions ("get the storehouse up today"), not moment-to-moment control.
- The body and the mind are asked apart. The body picks one action at a time from a list
  ([What an islander can do](#what-an-islander-can-do)); what to say, what it means to do and what
  to remember is the mind's ([The mind](#the-mind)). The mind never moves the body: it writes what
  it means to do, which the body reads at every decision, and it may take rows out of what the body
  can choose from. While the mind thinks, the body goes on with what it has in hand and decides
  nothing new.
- Nothing is asked by the clock. The body decides when something happened to the islander or round
  them that calls for it, and when they have nothing under way ([When the body
  decides](#when-the-body-decides)). An answer that comes late is done if it still can be, else
  refused and asked for again a game minute later.

## Actions and perception

### Actions

An islander acts through four primitive actions of the body, just as an AI agent that uses a
computer gets a browser rather than a "search Twitter" tool. Every task, from fetching water to
building a hut, is composed from them. The actions never change: what using a thing does is defined
by the thing, so new content adds places and items with their own options, never a new action.

| Kind | Action | Its options come from |
|---|---|---|
| The body's own | `go( place )`, `wait( time )` | fixed, available anywhere |
| A place's | `do( action )` | the place or person the islander stands at |
| An item's | `use( item )` | the item, carried in the bag |

- `go` names a place or a person, never a point or a distance: finding the way and walking it is
  the body's job, not the mind's. A person moves, so the body keeps following them until it is
  beside them.
- `do` runs one of the actions the islander's current place offers: put in or take out at the
  chest, put down on the ground wherever one stands, take from a pile on the ground, build at a
  construction site, add fuel at a fire. Gathering is an option of a place, not a verb of the
  islander, so a new kind of place, or a new option at one, is a definition and needs no
  new rule. Where several places are at hand, `do` may name the one it means.
- `use` uses an item the islander carries (drink a coconut), and spends it. A new item is a
  definition too, never a new action.
- A new action replaces the one under way; stopping is not an action. `say` is the exception:
  speech comes from the mind, like thinking. The body finishes what is in its hands and starts
  nothing new until the talk is over ([Talks](#talks)).

### What an islander can do

What an islander's body does is one action at a time: one thing that a content offers, done where
the islander stands (`packages/game/sim/activities.ts`, `packages/game/sim/content/actions.ts`). A
content is a building, a kind of the land's resources, a mark of the player's, the items lying on
the ground, a person, an item carried, or the islander itself. Going to a content is an action of
its own, so the body picks each step and knows what it just did: go to the chest, take out the
coconuts, go to the fire, put in the branches. The game carries each out with the four actions.
The sea is a place as well, the beach along the water (`packages/game/sim/content/sea.ts`): one who
has seen any of it can go down to it from anywhere, and nothing is done there yet.

The actions are: go to a content, down to the sea among them; look round to a side of the island
([Knowing the island](#knowing-the-island)); take from a resource by a way of
taking (gather, fell); put fuel into a building; put an item into a store or take it out; pick up
what lies on the ground; bring an item to a site; build a site that lacks nothing; sit down a while;
sleep, on the ground or in a bed; follow someone; hand them an item; use an item carried (drink a
coconut); put down what one carries.

These rules decide what is among the options, and nothing else:

- What can be done, never what should be: someone who is not thirsty may drink. The options are
  made from what the islander perceives, so a store is offered for what it held when they last
  stood at it, and they find out there if it has been emptied. A place they have never seen is no
  option.
- What a content offers is there only while the islander stands at it; from elsewhere it offers
  the way there.
- Nothing is left out for having failed. What the islander can see is reckoned exactly: a resource
  with nothing left, a store with no room, a bed someone sleeps in, a bag too full for one more and
  sleep for someone not sleepy ([Sleep](#sleep)) are no option. What only the doing finds out
  (someone took the last of it first, the one handed to has no room) fails, and the islander
  remembers why. Sitting down is always there.
- What is under way is on the list, marked: picking it goes on with it.
- Every choice between things that differ is an entry of its own: which fire, which item. The game
  settles only what costs nobody anything: which of several piles of the same thing, the way round.
- A way of taking that is the islanders' own is one entry for the kind, the nearest they know of
  that has any;
  what the player marked is an entry each, and so are the actions at it.

An action ends done, failed with the reason, or interrupted, by another or by the player taking
back the mark it was for. Every kind of action is content, as options and items are, and reads as
the same sentence to the player and to the models.

### People

The other islanders are part of the world, like places, and have no action of their own. A person
is a place that moves, and offers its options to whoever stands beside them.

- **Knowing by name**: nobody knows another islander's name to begin with. Whoever hears someone say
  their own name knows it from then on, and only so: not from what a third says, nor the player. The
  player's name everyone knows. Until then a person is told of by what shows of them, their age and
  their hair or beard: in full the first time ("a man in his thirties with a full beard"), then by
  what tells them apart ("the man with the full beard"), with the darker or lighter skin where two
  would be told alike. Someone never seen, only heard of, is just someone. Once the name is known,
  what happened before is told by it too.
- **Talking**: islanders speak to those who can hear them ([Speaking](#speaking)). Words are the
  only way to ask, agree or refuse; nothing else needs the other's consent.
- **Seeing**: someone near (15 m) shows whether their hands are full, and so what they could take
  one more of.
- **Giving**: `do( give )` beside someone hands them items from the bag. A giver gives only what
  they carry, and one who cannot carry it all refuses the whole gift, which stays with the giver.
  The one given to notices who gave them what. Handing someone an item, as a thing to do, gives as
  many as they can carry, and is offered only where they can take at least one.
- **Following**: `do( follow )` beside someone keeps a step or two behind them wherever they walk,
  for the hours asked, or until a new action replaces it or the one followed is gone. An islander
  who chooses to follow someone does so until that person comes to rest.

### Speaking

The islanders speak out loud, and the player speaks to them from anywhere
(`packages/game/sim/chat.ts`).

- **Who hears an islander**: the other islanders awake within 15 m of it. Nobody farther hears it,
  and nobody asleep. To tell someone far off, an islander walks over or has someone pass it on.
- **Whom it speaks to**: always someone: one or more of those who hear it now, everyone near at
  once, or the player, who hears every word said to them wherever the islander is. There are no
  words to nobody; alone, what an islander says to everyone is said to the player. Someone it names
  who cannot hear it now does not hear the words; words that nobody it named can hear are not said,
  and the islander keeps that it did not say them. A name called out reaches whoever bears it, though
  the one who calls may not know which of those near that is.
- **A line**: said at once. The mind is told that a line is said in one breath, of at most 30
  characters in Chinese, 20 words in English; a longer one is said as it is. The rules refuse one of
  more than 500 characters, 300 words. Lines are numbered in the order said. Everyone in earshot
  hears it, those it was said to and those who only overhear, and each remembers it, with whom it
  was said to.
- **The player's words** go to one or more islanders the player names, or, naming nobody, to
  everyone, wherever they are. A word without words is a nudge. They wait while the player types
  and until three game minutes after the last, then come together, so a burst of lines is heard as
  one. The page says when the player stops typing; ten game minutes after it last said they type
  (ten seconds on screen), the game takes them to have stopped. Each line is heard as said when it
  comes, so the islanders read the player's lines in the order they came.

When an islander knows that someone spoke, and when its mind thinks:

- Words open a talk among the minds of those who hear them ([Talks](#talks)). Where there are no
  minds for it (the stand-in), an islander's words have the bodies of those who hear them decide,
  not the speaker's.
- The player's words open a talk too, and a nudge has the mind of each islander it is for think at
  once, wherever it is; several nudged at once think in an order drawn from the game's seed. An
  islander without a mind has its body decide instead.
- Someone asleep hears nothing, the player's words included, and is not told of them on waking. A
  body asked while asleep (woken by cold or thirst) that chooses to think wakes up to do so.
- One mind at a time thinks among islanders who hear each other, so the next hears what the one
  before said; minds out of each other's earshot think at the same time. Those waiting take turns:
  those the player spoke to first, then the others in the order they began to wait. One whose turn
  came to nothing keeps its place; one who falls asleep waiting leaves the queue. Those in a talk
  answer together instead, and what their minds waited for is answered there. A body whose mind
  waits because the player spoke decides as ever. One that chose to think has decided, and is asked
  again before its mind's turn only when something happens. While its mind thinks, a body makes no
  new choice.
- Words said to a mind while it thinks drop what it thought, and it thinks again for the same
  reasons; words it only overheard drop nothing.
- For each line the game keeps who said it, to whom, when, where and who heard it; the record keeps
  the words too. For each thought it keeps that it thought, and, at the same moment, what came of
  it: its words, its plan, what it wrote of itself and of its dream.

### Talks

What an islander says is answered there and then, mind to mind, with no step of the body in between
(`packages/game/sim/talk.ts`).

- **Who is in it**: whoever speaks and the islanders who hear it, those it was said to and those who
  only overhear. The player's words open a talk with the islanders they are for; those of them who
  do not hear each other each talk with the player alone. Whoever hears a later line and is in no
  talk comes into it, and whoever speaks beside a talk joins it.
- **A beat**: everyone in it is asked at once, from the same moment. To talk is to think: a mind can
  do all it can when it thinks by itself (say a line, write its plan, how it sees itself, its dream),
  and it can say nothing for now, or stop talking and go do something, which may come with a last
  line. One of the lines is said: that of someone the last line was said to, else of any of the
  others, else of whoever spoke last. Where several could, the game's seed draws one. What the
  others would have said was never said; what each wrote of its own stands. The player says what
  they like when they like, and is in no beat.
- **Its end**: a talk ends when nobody has anything to say, or when fewer than two are left, the
  player counted among them once they spoke in it. After fourteen lines it ends by itself, as a
  safeguard. Those left read who walked off.
- **Afterwards**: nobody is made to think it over. What was said is in the memory of those who heard
  it, the plan is as its islander left it, and the body decides what comes next, from both: thinking
  is one of its options, as ever.
- **The body meanwhile**: it stands where it is, finishes what is in its hands and chooses nothing.
  A walk goes on afterwards. A line takes as long as its answer takes to come, and hunger, thirst,
  warmth and health run on. What comes over the body in the talk (it is thirsty, it is cold) the
  mind reads at the next beat, and it is for the mind to go or to stay.
- Words the player says while a beat is being answered void it, what was written in it too: everyone
  is asked again with them. An islander whose mind gave no answer said nothing. One who walked off
  is not brought back by what they still overhear.
- In a pause only the talks the player spoke in go on. A saved game keeps what was said, and not the
  talk: loaded, the bodies of those in one decide. A mind that had not yet answered the player's
  words thinks by itself, however the talk was cut off.

### Building

- The player plans, the islanders build. A building the player places is a blueprint: a
  construction site. A kind may need materials (the chest: 20 branches); the site takes them with
  `put`, only what it still needs, and holds what was brought, which lies beside it in sight. Once
  it has them all, its option is `build`. Building takes a while and can be interrupted and
  resumed; the work done stays. When the work is done the materials become part of it, and the site
  is the finished building with its own options (the chest's put and take). The player places a
  blueprint whatever the island holds: the islanders gather what a site
  lacks, except what only a mark gives (below).
- The player may place any number of a kind. Each building is a place with an id of its own: its
  kind's name and a count (chest1, chest2), never reused, so the islanders and the saves name it
  the same for good. Perception names each place by its id and kind.
- Building is heavy work and fine work, and a building is done when both are. How much there is of
  each is its kind's: a bed is a third heavy and two thirds fine, a chest half and half, a campfire
  four fifths heavy. A builder works at both at once, the heavy part at their strength and the fine
  part at their dexterity, and when one part is done gives all their time to the other. Anyone can
  build anything alone; who is quicker at it follows from what they are good at
  (`packages/game/sim/buildings.ts`). The islanders are told roughly which kind of work a site is,
  or which is left on it, and never who should do it.
- Several islanders may build one site, each adding their work. When it is done, everyone on it
  stops: the one who finished it, and the others when they find it finished.
- Every kind goes through the same stages, shaped by its footprint: planned (marked out), being
  built, built. The site blocks walking from the moment it is placed. Perception shows how far
  along it is as a number.
- A save from before materials keeps its buildings: a chest built stays built, a chest begun is
  given its branches and is finished as the game plays on, and one only placed needs its own.
- A site that needs what only a mark gives (a bed's logs) waits while nothing is marked, showing
  what it lacks; the islanders never fell by themselves.

### Items

Items are things in the world, where they lie, never a count for the whole island: the interface
shows no row of the island's resources.

- Weight is the one measure: each kind of item weighs what its real size does (a branch 1 kg), and
  a bag, a chest and a cell of the ground each hold at most a weight in kilograms, all kinds
  together. A chest holds 100 kg.
- Each islander carries a bag up to their load limit ([Attributes and
  abilities](#attributes-and-abilities)); items of a kind stack. What is caught, taken or given
  goes into the bag only if all of it can be carried; otherwise it is refused whole. When the load
  limit falls below the load (a tired islander), nothing falls out.
- The load slows walking: in a straight line from nothing carried to six tenths of the speed at
  the load limit, and no slower past it.
- A chest is a place that holds more; the islander puts in and takes out there.
- Items can lie on the ground: a pile holds one kind on a half-metre cell, at most 50 kg. What is
  put down lies before the feet, and what that cell cannot take on the nearest cells that can, never
  under a trunk, a stone or a building, so nothing put down is lost. A pile blocks no one, and a
  blueprint cannot be placed over one. A pile is a place, by its id (pile1), seen with what it
  holds from afar; taken empty, it is gone. It shows as a heap of what lies there: on the turf, or
  in a shallow basket for what the grass would hide (a coconut). Touching piles of one kind on the
  turf show as one heap.
- When an islander dies, what they carried falls where they stood.
- A stone weighs 10 kg and a dry branch 1 kg, so an adult at their peak carries three stones or
  thirty branches. A log (two metres of green pine trunk) weighs 16 kg and a
  culm length (four metres of green bamboo) 9 kg: logs and culms are heavy, and an adult carries
  one log at a time. A green coconut in its husk weighs 1.5 kg; drinking it raises hydration by 32
  and satiety by 24, and it is gone: it is the island's food and water, about three a day.

### Gathering

The land's resources (the stone outcrops, the shrubs, the trees and bamboo) are places, each by its
id (stone:2,-1, shrub:510,500). A kind of resource offers the ways of taking from it that are
defined for it; a new way is a definition and needs no new rule. Pines and bamboo offer felling;
the palms offer picking their coconuts.

- **Two amounts**: what a resource is (an outcrop's stones) and what it bears (a shrub's dry
  branches). Taking from the first can take it apart; taking what it bears leaves it standing.
- **By hand**: `do( gather )` at an outcrop takes a loose piece, three stones, never its blocks; at
  a shrub it picks dry branches, at most six on a shrub. Prying a stone loose takes strength,
  picking out a branch dexterity. At a palm it picks ripe coconuts, at most six on a palm, each some
  five minutes of climbing, which takes athletics. What the bag cannot hold of a piece lies at the
  islander's feet, and what is heavy all lies there.
- **Felling**: `do( fell )` at a marked pine fells it whole for logs, by its size (eight at the
  island's full-sized pine, at least one), some half an hour of strength's work a log; at a marked
  clump it fells a culm at a time, each giving as many four-metre lengths as the clump's height
  holds. A tree's logs are a game's abstraction: lengths a person carries, not its whole trunk.
  Felling needs no tool.
- **Growing back**: a shrub bears another branch each day, so a shrub picked bare is whole in
  six days; a palm ripens another coconut every four hours, whole in a day; an outcrop's piece
  weathers out again after three days, one at a time. A game day is a year of an islander's life,
  so a felled pine takes the thirty years a pine takes to reach timber size: a sapling of a fifth
  of its height after seven and a half days, half after fifteen, three quarters after twenty-two
  and a half, grown after thirty. A sapling cannot be felled. A clump puts
  up a new culm every eight hours (three a year). Nothing grows back under a person, a pile or a
  building: it waits until the ground is clear.
- **Marks**: the player marks a resource to be taken ("take all of it") on its card, and clears
  the mark there ([The information card](ui.md#the-information-card)). Every islander knows the
  marks wherever they are. A mark ends by itself when nothing is left to take. A way of taking that
  is not the islanders' own (felling) is taken only where marked; marking a resource that offers
  nothing to take is refused with a reason. Clumps of bamboo that touch are one grove, and are
  marked, cleared and felled as one.
- **Heavy and light**: a piece of 8 kg or more (a stone) is heavy. Heavy things stay in piles where
  they were taken and move only for work that needs them (a site's materials, a fire's fuel); light
  things (a branch, a coconut) an islander carries go to a chest with room.

### Facilities and fuel

A facility is a building that runs on a supply. A supply is a named quantity; today's one is fuel.
An item says what a piece of it gives: a dry branch 1 unit of fuel, a culm length 9, a log 16
(`packages/game/sim/supply.ts`).

- A kind of building says which supply it runs on, how much it uses a game hour while it runs and
  the most it holds. What it holds is saved; whether it runs is read from it: a built facility
  runs while it holds some.
- What it does while it runs is declared by its kind (warmth in the air, light) and happens only
  then.
- `do( feed )` at a facility puts in what the bag carries that gives its supply, a whole piece at a
  time while it has room for it; what does not fit stays in the bag. The player marks a facility on
  its card to be fed, and the mark ends by itself when it is as full as it gets. An option is for
  marking only where its definition says so: feeding a fire is, sleeping in a bed is not.
- A facility that runs out stops, and one fed again starts: each is an event the record keeps.
- A facility whose kind names a number of hours is running low when what it holds lasts less than
  that: an event as it crosses the line, seen by those in sight, and again only after it was filled
  to the line or above and burnt below it again.
- Every islander knows, wherever they are, whether a facility runs, what it holds and the most it
  holds, what it lacks when empty, and whether it warms.
- **The campfire**: a ring of three stones the player places, built empty. It burns 1.5 units of
  fuel a game hour and holds at most 32: a branch keeps it lit forty minutes, a log ten hours and
  more, a full fire about twenty-one hours. While lit it warms the air by 10 °C at its middle, less
  in a straight line to none 4 m away, and lights the ground around it. It runs low with less than
  an hour of fuel left (`packages/game/sim/content/campfire.ts`).

### Rules and beliefs

What decides an outcome is a rule with a number: weights and capacities, counts, how long an
action takes, the chance of a catch, walking speed, a need's level. What an islander knows and
believes is not a number: distances, routes, how far or hard something is. Perception shows the
numbers that decide outcomes, such as a site's progress and the body's needs, and never the
positions.

### Perception

An islander perceives what a person would, not the world's state:

- **seen**: the places, people and things in sight, and what shows on them: a site's progress and
  the materials it still needs, a chest's contents and its room while at it (from elsewhere, as they
  were when last there), a pile's contents, a person's sex, age, hair, beard and skin, what they are
  doing and the place they stand at. Never a person's name ([People](#people)), needs or bag, and no
  positions or distances. Of the land's resources they know of, the nearest three of each kind with
  something to take (and any stood at), each with what it gives now in all and by each way of
  taking. Of the piles they know of holding what the work needs, the nearest three wherever they
  lie: one in sight with how many of each item lie on it, one further off only with which items.
  Every building they know of ([Knowing the island](#knowing-the-island)) wherever it is, with the
  options it offers, one out of sight marked as far. A facility shows whether it runs, what it holds
  and the most, and whether it warms. Who is at a place is seen only of those in sight who stand at
  it, never of one on the way to it.
- **landmarks**: where a thing out in the open is, as people say it: the finished building nearest
  it within sight (20 m), and whether the thing is beside it (within 5 m) or only near it
  (`packages/game/sim/buildings.ts` `landmarkAt`). A resource, a pile, a site, a marked resource
  and the islander have one. A site is no landmark, nor is a building the islander does not know, and
  with no finished building in sight there is
  none.
- **work**: what everyone knows, wherever they are: the unfinished sites with what each needs, then
  the marks with what each gives (a facility marked to be fed: the supply it wants and its room),
  and who is at each, as seen.
- **known**: how many places of each kind they know of, picked bare or not, and to which sides there
  is ground they have not seen.
- **supplies**: which items give which supply, and how much a piece.
- **answers**: which items answer which need, and by how much.
- **at hand**: the place they stand at, and so which `do` options are open.
- **recent**: what happened to them and round them lately, oldest first
  ([What reaches an islander](#what-reaches-an-islander)).
- **can**: what they can do now ([What an islander can do](#what-an-islander-can-do)).
- **themself**: who they are, their attributes as they are now, what their mind keeps
  ([The mind](#the-mind)), and what the islanders call the player and themselves.
- **the body**: the needs and health as numbers, how warm they feel as a word (freezing, chilly,
  comfortable, warm, overheated), the states they are in, the bag's contents, what it weighs and
  what they can carry (kilograms to a tenth), and what they are doing.
- **earshot**: the other islanders who hear it now, those it can speak to beside the player.
- **the time and the weather**: the day, the time of day, the sky and how strong the wind is.

### Knowing the island

Nobody knows the island they wake on. Each islander knows the places they have seen, and finds the
rest by walking (`packages/game/sim/known.ts`).

- **Seeing**: what comes within sight (20 m) while they are awake they know from then on: the ground
  with what grows on it, the buildings, the piles. A building is seen too when someone in sight
  stands at it. A pile that is gone is forgotten.
- **What everyone knows**: the sites the player sets out, which stay known once built, and the marks,
  wherever they are. Someone who comes to the island later sees for themselves what was built before.
- **Being told**: what others say of a place, the player among them, teaches nothing by itself. Whoever
  hears of coconut trees in the north walks there and sees them.
- **Looking round**: one of the actions is a look round to a side: north, northeast and so on, as a
  map of the island with north up has them. Only the sides are offered to which they can walk to
  ground they have not seen, the way round a lagoon included, so never out over open sea. The look
  goes on that way, from one stretch of ground to the next, until something new to them comes in
  sight, there is no more of it, or it has lasted an hour: the stretch under way is walked to its
  end. Nothing says when to look.
- **Telling it**: a look tells of all it found, or that it found nothing new. Any other walk tells only
  of a kind of place they had known none of, or of a building.

What each has seen is saved with them. In a game saved before this, everyone knows the whole island.

### What reaches an islander

What happens reaches an islander by one of five ways (`packages/game/sim/senses.ts`): it is their
own (their body, what they were doing), it is handed to them, they hear it (words:
[Speaking](#speaking)), it happens in sight (20 m), or everyone knows it (what the player places and
marks, and the sky or the wind turning, for those awake). Each is remembered as it happened, until
their mind has told it again ([The mind](#the-mind)). Some have their body decide again ([When the
body decides](#when-the-body-decides)).

- What others did in sight with what is everyone's (a store, a fire, a site, a hand-over) is kept,
  with its numbers.
- Someone who was out of sight for half a day or more and walks back into it has come back.
- An event keeps how its places were told apart when it happened (which of several of a kind,
  whether a site), so what was told of it reads the same later. It keeps its landmark too
  ([Perception](#perception)), as it stood then: where the building or the resource it tells of is,
  where someone died, else where its doer stood.
- A building's end keeps who built it to its end: the one whose work it was, and whoever else was
  at work on it then. A mark that ends with nothing left to take keeps whose take ended it.

- Someone asleep sees and hears nothing, the player's words included; their own body still wakes
  whoever decides for them, and waking is told.
- A need reaches them as it crosses the line where it starts to harm their work, not as it falls.
- Whose death they perceived they know for good. Of one whose death nobody near them saw, they know
  only that they cannot see them.
- The player's words reach those they are for wherever they are ([Speaking](#speaking)). Their mind
  thinks them over until it has answered, whatever else happens.

### The mind

Each islander keeps, and the save with them (`packages/game/sim/mind.ts`):

- What happened to them, a line for each thing with the day and the part of the day, in order
  (`packages/game/brain/Remembering.ts`). Things of one kind done one after another in the same part
  of a day are one line, their numbers added up. Nothing chooses what is worth remembering. A line
  says where, by the landmark kept with what happened: what they took from the land, picked up, laid
  down or brought to a site, where they sat, lay down or caught up with someone, where the player
  set out or marked something, where someone died; things done at different landmarks are different
  lines. What a take from the land left lying there is said. One thing that happened is one line:
  whoever built a building to its end reads that they did, and with whom, in place of the work that
  ended so. A line
  of today or yesterday begins with that word (今天 上午, This morning), an older one with its
  day's number (第3天 上午; Day 3, morning), in what they remember, in what has just happened and
  in what the body reads; what grows old is retold from the days' numbers alone.
- Their days grown old. Once what they remember reaches 6,000 characters in Chinese, 3,600 words in
  English, the oldest half is put to their mind by itself, after what it retold before, and it tells
  them again in at most 600 characters, 360 words. That telling takes their place, so the older a
  day, the shorter it is told. It is a question of its own, asked after a thought, that nothing waits
  for; one that gives nothing of use changes nothing and is asked again a game hour later or more.
- How they see themself: sentences in their own words, none at the start. Their mind adds one, or
  changes one it names word for word; changed for nothing, the sentence is struck out. One that is
  none of them changes nothing.
- Their dream in life, written whole each time.
- Today's plan: up to 300 characters in Chinese, 180 words in English, in their own words, which
  the body reads at every decision.
  Nothing counts or checks it, and nothing starts a new one when a day begins. A plan too long is
  not kept: the old one stands, and the islander knows it.
- A name, given once and never changed or given again, because the language model knows people by
  their names in the text it reads. What the islanders call the player and themselves is fixed when
  the game begins, for the same reason. The player may write the player's name, the island's and
  each first islander's on the create page, which offers ordinary names of the game's language; each
  holds at most twelve characters, and no two people (the player among them) share one.

Nothing chooses what they write down or when, and nobody else writes it. What their body is good
and bad at is told beside how they see themself, from their attributes as they are now; it is no
part of what they wrote, and their mind cannot change it.

Only a mind speaks, plans and writes of itself. The player reads all of it and changes none of it.

### When the body decides

These rules decide when the body is asked which action to do, and nothing else
(`packages/game/sim/senses.ts`, `packages/game/sim/Sim.ts`). Which action it does is never the
rules' to say.

- Anything of the world reaches it ([What reaches an islander](#what-reaches-an-islander)): seen,
  handed to it, heard, or known to everyone while it is awake. Among them: words another islander
  said to it or beside it ([Speaking](#speaking)); its body crossing a line (a state began or ended,
  a need fell to its critical line); the player marking something, taking a mark back or setting out
  a building; a building set up, starting or stopping; someone landing or dying; a building in sight
  running low (a facility whose kind names hours, below them: a fire with less fuel than lasts an
  hour). Running low is told once as it crosses that line, and again only after it was filled to the
  line or above and burnt below it again.
- Its action ended, done or failed (not when it broke it off itself for another).
- Its mind came back from thinking.
- It has nothing under way, unless it chose to think and waits for its mind's turn.

What reaches it and is kept only, never asked about: what others do in sight with what is
everyone's (storing, taking out, adding fuel, delivering, handing to another), the sky and the wind
turning, someone coming back into sight, what its mind did (its own words included), who walked off
from a talk, and the player's words to it, which go to its mind.

It is never asked while its mind thinks. Then it goes on with what it has in hand. An answer that
lands while its mind thinks, begun since it was asked, is dropped, and the body is asked again once
the mind is back. After an action over in an instant, the next is asked a game minute after it
began, so one that picks such things without end is not asked without end. An answer that could
not be done is asked again a game minute later. A mind that gives no answer is asked again a game
minute later, then twice as long each time, at most a game hour apart, and the islander remembers
once for the run that its mind went blank; meanwhile the body decides as usual.

In a talk the body is never asked, and it decides once it is out of it ([Talks](#talks)).

Its mind thinks by itself for two reasons only: the player spoke to it or nudged it, and no talk has
answered that, or the body chose to think.

### The brain

The brain that decides for the islanders (`packages/game/brain/`) is two models. The body is a
decision model: at each decision it is asked one question, which of the actions it can do now, going
on with the one in hand, or thinking it over, and it reads today's plan, everything that happened
since that plan was made and what it perceives now, in the same sentences as the mind. The mind is a
language model, asked when the body chooses to think, when the player nudges the islander, and in a
talk. It reads six things under their titles, with nothing before them: its memory; then itself, its
dream, today's plan, what it can do and what it perceives; and last what has just happened, if
anything has. The memory stands apart, as the system's message, and the rest is the user's: the
memory only grows, until its oldest is retold, so the vendor can keep the beginning, and what the
islander perceives stands next to what has just happened, nearest the answer. A new day rewrites
only the lines of the two days before it, which stand last in the memory; the lines before them read
the same from then on. It answers with calls of its five tools: speak, to one or more of those who
hear it, everyone near or the player; write today's plan; add a sentence to how it sees itself;
change one; write its dream. To speak, it also writes which lines it knows its words from, before
the words. That is for the islander alone: the game drops it, so nobody hears it and nothing
remembers, records or shows it. A call of any other tool, and what it writes outside them, are as if
they had never been.

In a talk the mind reads the same page, its own first words and what it heard among what has just
happened, and after it only what is new: what it wrote there, under its title, and the lines that
came since, so that the vendor can keep the whole of it. Its tools there are the same five and two
more: say nothing for now; stop talking and go do something.

Each islander may have a language model of their own; the others think with the one the player chose
for the island in the settings: by default Claude Sonnet, or DeepSeek Flash where there is no key
for it. All of them read the same words, but for a few of a tool's that one vendor's models need:
DeepSeek's are told to write the plan as one paragraph.

- Nothing in the code prefers one action to another, and no rule chooses for the islander.
- Everything the models read is in the first person, in the islander's own words and the language
  the game began in, a whole sentence for each case. What nobody says aloud (a name, an age, how
  hungry, what is in the hands) is a row with its label, and what it can do now is a list, a line
  for each action. What can be counted by eye is told in
  numbers; what is felt or judged roughly (how heavy, how full) in words, never in kilograms.
  A sentence says where a thing out in the open is, by its landmark ([Perception](#perception)),
  beside it or near it, and names a landmark once. A site is told with all it takes, what of that
  is there and what it still needs, so no number has to be worked out. A store seen earlier is
  told with when: today or yesterday by those words, before that by its day.
  Nothing tells the islander how to speak or what to do. Each need has its own grades of feeling,
  registered with it: energy feels sleepy where sleep can begin, at 30; hunger and thirst feel
  strong from 45 down.
- All the wording is in the catalogues (`packages/game/ui/i18n/`, `islander`).

The brain runs in the play tool ([Play tool](../reference/play-game.md#trying-the-brain)) and on the
game's page, where the server that serves the page asks the models and holds the keys
(`packages/game/LiveMinds.ts`). When the models cannot be reached, a few failed questions in a row
of either model, or the server has spent its limit, the game stops until they answer again: an
islander thinking with the stand-in would be someone else. The test mode and an automated browser
play with the stand-in.

### The stand-in

In the checks, in the test mode and in an automated browser, a few plain rules pick from the same
options for all the islanders (`packages/game/sim/standin.ts`). Each rule takes the action that
does what it wants where the islander stands, else goes to where it can. They go on with what they
are doing, unless it is resting or a need turns critical. Otherwise, the first that finds
something:

1. Eat or drink once a need has fallen by what one piece gives: one carried, else fetched, but not
   fetched while tired enough to sleep unless the need is critical. With no room to carry one, put
   something else down first.
2. Put down a heavy thing no site lacks.
3. Sleep with energy below 30: in a free bed, else by a lit fire when cold, else where they stand.
4. When cold, go to a lit fire and rest there.
5. The player's work: bring what they carry to the site that lacks it, build the site that lacks
   nothing, fetch what a site lacks, feed the marked fire, then the other marks in their order.
6. Put what they carry into a store, else on the ground.
7. Rest.

They know no time of day, keep no stock, and neither write, give, think nor intend.

## Not now

- Laws, decrees and other modifiers (Frostpunk's Book of Laws): later, as buffs, if at all.
- Morale or hope meters.
- Any system that does not serve the pressures, the layout or the growth of the island's people.

## Open questions

- How a storm is announced, and how much warning the player gets.
- How a new islander arrives, and births.
