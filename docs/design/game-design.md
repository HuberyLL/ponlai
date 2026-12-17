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
- [Actions and perception](#actions-and-perception): actions, people, building, items, gathering,
  facilities and fuel, rules and beliefs, perception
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
- They act through five primitive actions of the body ([Actions](#actions)).
- They live a life, and a game day is a year of it. A body is a man's or a woman's at its age, from
  a child of two to the stooped old (`packages/island/characters/Ages.ts`), and it changes smoothly
  as it ages. What it can do changes with it ([The body](#the-body)).
- Each islander dies when their health runs out, of what took the last of it, or of old age at a
  lifespan drawn once, when they arrive, the way lifespans are distributed in a present-day
  population with accidents left out: the life the body was born with
  (`packages/game/sim/life.ts`). The island's record notes the death and its cause.
- A game starts with three grown islanders: a man, a woman and one of either, 20 to 35 years old.
- They live among each other: they hear what is said near them, hand each other things and follow
  one another ([People](#people)).

## The body

Each islander's body is a handful of numbers, and the rules read nothing else: what a person is like
is in their character and memory, what they can do is in these. The numbers are first values, each
written once in the header of the module named, to be tuned together.

### Attributes and abilities

- Four attributes: strength (heavy work), dexterity (fine work), constitution (how fast health is
  lost and comes back) and athletics (walking). Each is the body's peak, drawn once when it arrives
  around its sex's mean, the sexes overlapping widely, and scaled by age, so a child and an old
  person are weaker and slower than they were at their peak (`packages/game/sim/attributes.ts`).
- An ability is what the islander can do now, as a share of an ordinary adult at their peak: its
  attribute as it is now, times the effect of each state it is in. Walking speed is the athletics
  ability, slowed by the load carried ([Items](#items)); each kind of work names the attribute it
  leans on (picking dexterity, building strength), so a deft picker gathers sooner and a strong
  builder builds faster (`packages/game/sim/abilities.ts`).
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

Energy falls while awake. An islander sleeps on the ground wherever they stand, until rested, for
the hours they choose (a night's sleep runs on past rested), or until they do something else.
Nothing makes them sleep: staying up costs slower work, then health
(`packages/game/sim/content/sleep.ts`). A body that sleeps cold rests more slowly: chilled, at
three quarters of the rate; cold, at half (`packages/game/sim/content/condition.ts`).

A bed is a building of four logs and three culms that one islander at a time sleeps in. Off the
ground it gives energy back half as fast again, so its sleeper can rise an hour earlier and still
end the day clear of the critical line (`packages/game/sim/content/bed.ts`). The air alone decides
warmth, so a bed does not change it.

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
- So orders are directions ("get the storehouse up today"), not moment-to-moment control, and the
  islanders need quick reactions of their own between thoughts (fast and slow thinking, System 1
  and System 2).

## Actions and perception

### Actions

An islander acts through five primitive actions of the body, just as an AI agent that uses a
computer gets a browser rather than a "search Twitter" tool. Every task, from fetching water to
building a hut, is composed from them. The actions never change: what using a thing does is defined
by the thing, so new content adds places and items with their own options, never a new action.

| Kind | Action | Its options come from |
|---|---|---|
| The body's own | `go( place )`, `say( words )`, `wait( time )` | fixed, available anywhere |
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
  speech comes from the mind, like thinking, so the islander talks while the body goes on.

### People

The other islanders are part of the world, like places, and have no action of their own. A person
is a place that moves, and offers its options to whoever stands beside them.

- **Talking**: what an islander says is heard by every other islander within earshot (15 m), who
  notices it: who said what, and when. Words are the only way to ask, agree or refuse; nothing else
  needs the other's consent.
- **Giving**: `do( give )` beside someone hands them items from the bag. A giver gives only what
  they carry, and one who cannot carry it all refuses the whole gift, which stays with the giver.
  The one given to notices who gave them what.
- **Following**: `do( follow )` beside someone keeps a step or two behind them wherever they walk,
  until a new action replaces it or the one followed is gone.

### Building

- The player plans, the islanders build. A building the player places is a blueprint: a
  construction site. A kind may need materials (the chest: 20 branches); the site takes them with
  `put`, only what it still needs, and holds what was brought, which lies beside it in sight. Once
  it has them all, its option is `build`. Building takes a while and can be interrupted and
  resumed; the work done stays. When the work is done the materials become part of it, and the site
  is the finished building with its own options (the chest's put and take). The player places a
  blueprint whatever the island holds: the islanders gather what a site lacks.
- The player may place any number of a kind. Each building is a place with an id of its own: its
  kind's name and a count (chest1, chest2), never reused, so the islanders and the saves name it
  the same for good. Perception names each place by its id and kind.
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
  put down falls at the feet, and what that cell cannot take on the nearest cells that can, never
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
  a shrub it picks dry branches, at most six on a shrub. The work takes the islander's strength or
  dexterity. At a palm it picks ripe coconuts, at most six on a palm, each some five minutes of
  climbing. What the bag cannot hold of a piece lies at the islander's feet, and what is heavy all
  lies there.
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
  nothing to take is refused with a reason. A marked clump is felled whole.
- **Heavy and light**: a piece of 8 kg or more (a stone) is heavy. Heavy things stay in piles where
  they were taken and move only for work that needs them (a site's materials, a fire's fuel); light
  things (a branch, a coconut) an islander carries go to a chest with room.
- **What the stand-in does**: until the language model thinks for them, the islanders follow a
  few plain rules, the first that gives something to do: eat or drink when a need has fallen by at
  least what one coconut gives; sleep when tired, in a free bed if there is one, else by a lit fire
  if they feel the cold, else where they stand; feeling the cold, go to a lit fire and wait there;
  then the player's work in its order (bring a site's materials and build it, take from what is
  marked, add fuel to a fire marked for it, the piece that gives the most fuel first); then put a
  light thing they carry into a chest with room, and leave a heavy one where they stand; otherwise
  wait. They fetch what they need from where they stand, else the first pile they see that holds
  it, else a chest, else the first resource they see that gives it. They know no time of day, keep
  no stock, do not divide the work by who is who, and neither talk nor give
  (`packages/game/sim/standin.ts`).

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
- Every islander knows, wherever they are, whether a facility runs, what it holds and the most it
  holds, what it lacks when empty, and whether it warms.
- **The campfire**: a ring of three stones the player places, built empty. It burns 1.5 units of
  fuel a game hour and holds at most 32: a branch keeps it lit forty minutes, a log ten hours and
  more, a full fire about twenty-one hours. While lit it warms the air by 10 °C at its middle, less
  in a straight line to none 4 m away, and lights the ground around it
  (`packages/game/sim/content/campfire.ts`).

### Rules and beliefs

What decides an outcome is a rule with a number: weights and capacities, counts, how long an
action takes, the chance of a catch, walking speed, a need's level. What an islander knows and
believes is not a number: distances, routes, how far or hard something is. Perception shows the
numbers that decide outcomes, such as a site's progress and the body's needs, and never the
positions.

### Perception

An islander perceives what a person would, not the world's state:

- **seen**: the places, people and things in sight, and what shows on them: a site's progress and
  the materials it still needs, a chest's contents and its room while at it, a pile's contents, a
  person's name, age and what they are doing. Never a person's needs or bag, and no positions or
  distances. Of the land's resources, the nearest three of each kind with something to take (and
  any stood at), each with what it gives now in all and by each way of taking. Of the piles
  holding what the work needs, the nearest three wherever they lie. Every building wherever it
  is, with the options it offers and who is on it, one out of sight marked as far. A facility
  shows whether it runs, what it holds and the most, and whether it warms.
- **work**: what everyone knows, wherever they are: the unfinished sites with what each needs and
  what of it is on its way, then the marks with what each gives (a facility marked to be fed: the
  supply it wants and its room), and who is on the way to or at each.
- **supplies**: which items give which supply, and how much a piece.
- **answers**: which items answer which need, and by how much.
- **at hand**: the place they stand at, and so which `do` options are open.
- **noticed**: what others did to them since their last thought: the words heard, what was handed
  to them.
- **the body**: the needs and health as numbers, how warm they feel as a word (freezing, chilly,
  comfortable, warm, overheated), the states they are in, the bag's contents, what it weighs and
  what they can carry (kilograms to a tenth), and what they are doing.
- **the time**: the day and the time of day.

## Not now

- Laws, decrees and other modifiers (Frostpunk's Book of Laws): later, as buffs, if at all.
- Morale or hope meters.
- Any system that does not serve the pressures, the layout or the growth of the island's people.

## Open questions

- How a storm is announced, and how much warning the player gets.
- How a new islander arrives, and births.
- How fast and slow thinking split between the islander's own reactions and the language model.
- An islander's memory (what they saw last, what happened when they acted), how they hear the
  leader, and what starts a thought: designed with the language model.
